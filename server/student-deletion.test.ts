import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createApp } from "./app.js";
import { openDatabase, seedDemo } from "./db.js";

const STUDENT_COLUMNS = ["student_id", "user_id", "author_id"];

function rowsOf(db: ReturnType<typeof openDatabase>, id: string) {
  const found: Record<string, number> = {};
  for (const { name } of db
    .prepare("SELECT name FROM sqlite_master WHERE type='table'")
    .all() as { name: string }[]) {
    const cols = (db.prepare(`PRAGMA table_info("${name}")`).all() as { name: string }[]).map((c) => c.name);
    for (const col of STUDENT_COLUMNS.filter((c) => cols.includes(c))) {
      const n = Number(db.prepare(`SELECT COUNT(*) n FROM "${name}" WHERE ${col}=?`).get(id)!.n);
      if (n) found[`${name}.${col}`] = n;
    }
  }
  return found;
}

test("teacher permanently deletes a student account with all of its data after typing its email", async (t) => {
  const db = openDatabase(":memory:");
  seedDemo(db);
  const server = createApp(db).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api`;
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  });
  const request = async (path: string, body?: unknown, cookie = "") => {
    const r = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: r.status,
      data: await r.json(),
      cookie: r.headers.get("set-cookie")?.split(";")[0] ?? "",
    };
  };
  const login = async (email: string) =>
    (await request("/auth/login", { email, password: "GreenEdu123!" })).cookie;
  const teacher = await login("giaovien@greenedu.nk");
  const student = await login("hocsinh@greenedu.nk");
  const peer = await login("minhkhoi@greenedu.nk");
  const peerId = String(
    db.prepare("SELECT id FROM users WHERE email='minhkhoi@greenedu.nk'").get()!.id,
  );
  for (const [cookie, who] of [
    [student, "student-demo"],
    [peer, peerId],
  ] as const) {
    const r = await request(
      "/attempts",
      { questionId: "question-1", selected: 0, mode: "practice", requestId: randomUUID() },
      cookie,
    );
    assert.ok(r.status < 300, JSON.stringify(r.data));
    db.prepare("INSERT OR REPLACE INTO progress VALUES(?,?,600)").run(who, "chapter-1");
    db.prepare(
      `INSERT INTO exam_runs(id,student_id,classroom_id,exam_id,kind,title,questions,answers,started_at,deadline_at,tab_limit,status,request_id)
       VALUES(?,?,'class-demo',NULL,'hunt','Săn điểm','[]','{}',1,2,4,'submitted',?)`,
    ).run(`run-${who}`, who, randomUUID());
    db.prepare("INSERT INTO exam_tab_events VALUES(?,?,1)").run(`run-${who}`, randomUUID());
    db.prepare(
      "INSERT INTO run_clients(kind,run_id,ip,user_agent,device_id,at) VALUES('online',?,'1.1.1.1','x',NULL,1)",
    ).run(`run-${who}`);
  }
  const url = "/classrooms/class-demo/students/student-demo/delete";
  assert.equal((await request(url, { confirmEmail: "hocsinh@greenedu.nk" }, student)).status, 403);
  const wrong = await request(url, { confirmEmail: "khac@greenedu.nk" }, teacher);
  assert.equal(wrong.status, 400);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM users WHERE id='student-demo'").get()!.n, 1);
  assert.equal(
    (await request("/classrooms/class-demo/students/" + peerId + "x/delete", { confirmEmail: "" }, teacher)).status,
    404,
  );

  const done = await request(url, { confirmEmail: " HocSinh@greenedu.nk " }, teacher);
  assert.equal(done.status, 200, JSON.stringify(done.data));
  assert.deepEqual(rowsOf(db, "student-demo"), {});
  assert.equal(db.prepare("SELECT COUNT(*) n FROM users WHERE id='student-demo'").get()!.n, 0);
  assert.equal(
    db.prepare("SELECT COUNT(*) n FROM run_clients WHERE run_id='run-student-demo'").get()!.n,
    0,
  );
  assert.equal((await request("/auth/me", undefined, student)).status, 401);
  assert.equal(
    (await request("/auth/login", { email: "hocsinh@greenedu.nk", password: "GreenEdu123!" })).status,
    401,
  );
  // Classmates keep everything.
  const kept = rowsOf(db, peerId);
  for (const key of ["attempts.student_id", "progress.student_id", "exam_runs.student_id", "memberships.student_id"])
    assert.ok(kept[key], key);
  const students = await request("/classrooms/class-demo/students", undefined, teacher);
  assert.ok(!students.data.some((s: { id: string }) => s.id === "student-demo"));
});

test("teacher renames a student and changes the login account; duplicates and other roles are refused", async (t) => {
  const db = openDatabase(":memory:");
  seedDemo(db);
  const server = createApp(db).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api`;
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  });
  const request = async (path: string, body?: unknown, cookie = "") => {
    const r = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, data: await r.json(), cookie: r.headers.get("set-cookie")?.split(";")[0] ?? "" };
  };
  const login = async (email: string) =>
    (await request("/auth/login", { email, password: "GreenEdu123!" })).cookie;
  const teacher = await login("giaovien@greenedu.nk");
  const student = await login("hocsinh@greenedu.nk");
  const url = "/classrooms/class-demo/students/student-demo/profile";
  assert.equal((await request(url, { name: "X", email: "x@greenedu.nk" }, student)).status, 403);
  assert.equal((await request(url, { name: "X", email: "minhkhoi@greenedu.nk" }, teacher)).status, 409);
  assert.equal((await request(url, { name: "X", email: "khong-hop-le" }, teacher)).status, 400);
  assert.equal((await request(url, { name: "  ", email: "x@greenedu.nk" }, teacher)).status, 400);
  const done = await request(url, { name: "35 Vy", email: " 116.35VY@greenedu.nk " }, teacher);
  assert.equal(done.status, 200, JSON.stringify(done.data));
  assert.deepEqual(
    { ...db.prepare("SELECT name,email FROM users WHERE id='student-demo'").get() },
    { name: "35 Vy", email: "116.35vy@greenedu.nk" },
  );
  // Same password, new account name; the old one no longer signs in.
  assert.equal((await request("/auth/login", { email: "hocsinh@greenedu.nk", password: "GreenEdu123!" })).status, 401);
  assert.equal((await request("/auth/login", { email: "116.35vy@greenedu.nk", password: "GreenEdu123!" })).status, 200);
  // Unchanged email is fine.
  assert.equal((await request(url, { name: "35 Vy", email: "116.35vy@greenedu.nk" }, teacher)).status, 200);
});
