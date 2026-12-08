import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { openDatabase, seedDemo, hashPassword } from "./db.js";
import { createApp } from "./app.js";
import {
  clientIp,
  deviceLabel,
  recordSessionClient,
  SESSION_CLIENT_RETENTION_MS,
} from "./session-clients.js";

test("client IP takes the nearest public forwarded hop only behind the platform proxy", () => {
  const h = (xff: string) => ({ "x-forwarded-for": xff });
  assert.equal(clientIp(h("1.2.3.4"), "10.0.0.5", true), "1.2.3.4");
  // A client-supplied prefix cannot replace the address appended by the proxy.
  assert.equal(
    clientIp(h("127.0.0.1, 203.0.113.9"), "10.0.0.5", true),
    "203.0.113.9",
  );
  // Internal platform hops on the right are skipped.
  assert.equal(
    clientIp(h("203.0.113.9, 100.64.0.2, 10.1.2.3"), "10.0.0.5", true),
    "203.0.113.9",
  );
  assert.equal(clientIp({}, "::ffff:127.0.0.1", true), "127.0.0.1");
  // Railway's documented X-Real-IP wins over the forwarded chain.
  assert.equal(
    clientIp(
      {
        "x-real-ip": "14.161.2.3",
        "x-forwarded-for": "14.161.2.3, 152.233.33.4",
      },
      "10.0.0.5",
      true,
    ),
    "14.161.2.3",
  );
  assert.equal(
    clientIp({ "x-real-ip": "junk", ...h("203.0.113.9") }, "10.0.0.5", true),
    "203.0.113.9",
  );
  // Not behind the platform: X-Real-IP is ignored too.
  assert.equal(
    clientIp({ "x-real-ip": "14.161.2.3" }, "::ffff:127.0.0.1", false),
    "127.0.0.1",
  );
  // Without a trusted proxy the header is ignored entirely.
  assert.equal(
    clientIp(h("203.0.113.9"), "::ffff:127.0.0.1", false),
    "127.0.0.1",
  );
  assert.equal(
    deviceLabel(
      "Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
    ),
    "Android · Chrome",
  );
  assert.equal(
    deviceLabel(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0",
    ),
    "Windows · Edge",
  );
});

async function fixture(t: TestContext) {
  const db = openDatabase(":memory:");
  seedDemo(db);
  db.prepare("INSERT INTO users VALUES(?,?,?,?,?,0)").run(
    "viewer-ip",
    "viewer-ip@greenedu.test",
    "Giáo viên chỉ xem",
    hashPassword("ViewerTest123!"),
    "student",
  );
  db.prepare(
    "INSERT INTO teacher_viewers VALUES('viewer-ip','teacher-demo')",
  ).run();
  let clock = 5_000_000_000;
  const server = createApp(db, { now: () => clock }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api`;
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  });
  async function request(
    path: string,
    body?: unknown,
    cookie = "",
    headers: Record<string, string> = {},
  ) {
    const response = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        Cookie: cookie,
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: response.status,
      data: await response.json(),
      cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "",
    };
  }
  const login = async (email: string, password = "GreenEdu123!") =>
    (await request("/auth/login", { email, password })).cookie;
  return {
    db,
    request,
    login,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

test("study start records device; teachers see shared devices, students and viewers cannot", async (t) => {
  const f = await fixture(t);
  const device = randomUUID();
  const ua = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/131.0" };
  const linh = await f.login("hocsinh@greenedu.nk");
  const khoi = await f.login("minhkhoi@greenedu.nk");
  const ngan = await f.login("baongan@greenedu.nk");
  for (const [cookie, deviceId] of [
    [linh, device],
    [khoi, device],
    [ngan, randomUUID()],
  ])
    assert.equal(
      (
        await f.request(
          "/study/start",
          { chapterId: "chapter-1", deviceId },
          cookie,
          ua,
        )
      ).status,
      200,
    );
  const stored = f.db
    .prepare("SELECT ip,user_agent,device_id FROM study_session_clients")
    .all();
  assert.equal(stored.length, 3);
  assert.equal(stored[0].ip, "127.0.0.1");
  assert.match(String(stored[0].user_agent), /Windows/);
  // Same device but another IP (e.g. a phone used at school and at home) is not flagged.
  const nganId = String(
    f.db
      .prepare("SELECT id FROM users WHERE email=?")
      .get("baongan@greenedu.nk")!.id,
  );
  recordSessionClient(f.db, {
    sessionId: randomUUID(),
    studentId: nganId,
    chapterId: "chapter-1",
    at: Number(
      f.db
        .prepare("SELECT MAX(created_at) AS at FROM study_session_clients")
        .get()!.at,
    ),
    ip: "203.0.113.9",
    userAgent: ua["User-Agent"],
    deviceId: device,
  });

  const teacher = await f.login("giaovien@greenedu.nk");
  const classId = "class-demo";
  const whole = await f.request(
    `/classrooms/${classId}/session-clients`,
    undefined,
    teacher,
  );
  assert.equal(whole.status, 200);
  assert.equal(
    whole.data.groups.length,
    1,
    "only same device and same IP is flagged",
  );
  const deviceGroup = whole.data.groups[0];
  assert.deepEqual(deviceGroup.students, ["Lê Minh Khôi", "Trần Hà Linh"]);
  assert.equal(deviceGroup.device, "Windows · Chrome");
  assert.equal(deviceGroup.ip, "127.0.0.1");

  const one = await f.request(
    `/classrooms/${classId}/session-clients?student=student-demo`,
    undefined,
    teacher,
  );
  assert.equal(one.status, 200);
  assert.equal(one.data.sessions.length, 1);
  assert.deepEqual(one.data.sessions[0].sharedDevice, ["Lê Minh Khôi"]);
  assert.equal(one.data.sessions[0].sharedIp, undefined);
  assert.equal(one.data.sessions[0].deviceKey, device.slice(0, 8));

  assert.equal(
    (await f.request(`/classrooms/${classId}/session-clients`, undefined, linh))
      .status,
    403,
  );
  const viewer = await f.login("viewer-ip@greenedu.test", "ViewerTest123!");
  assert.equal(
    (
      await f.request(
        `/classrooms/${classId}/session-clients`,
        undefined,
        viewer,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await f.request(
        `/classrooms/${classId}/session-clients?student=not-a-member`,
        undefined,
        teacher,
      )
    ).status,
    404,
  );
});

test("invalid device ids are dropped and records older than 90 days are purged", async (t) => {
  const f = await fixture(t);
  const linh = await f.login("hocsinh@greenedu.nk");
  await f.request(
    "/study/start",
    { chapterId: "chapter-1", deviceId: "<script>" },
    linh,
  );
  assert.equal(
    f.db.prepare("SELECT device_id FROM study_session_clients").get()!
      .device_id,
    null,
  );
  f.advance(SESSION_CLIENT_RETENTION_MS + 1000);
  await f.request("/study/start", { chapterId: "chapter-1" }, linh);
  assert.equal(
    Number(
      f.db.prepare("SELECT COUNT(*) n FROM study_session_clients").get()!.n,
    ),
    1,
  );
});
