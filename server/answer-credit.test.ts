import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { openDatabase, seedDemo } from "./db.js";
import { createApp } from "./app.js";
import { ANSWER_CREDIT_WINDOW_SECONDS } from "../shared/session-policy.js";

// 08/12/2026: practice time grows the tree only near submitted answers.
async function fixture(t: TestContext) {
  const db = openDatabase(":memory:");
  seedDemo(db);
  let clock = 1_000_000;
  const server = createApp(db, { now: () => clock }).listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api`;
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  });
  async function request(path: string, body?: unknown, cookie = "") {
    const response = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        Cookie: cookie,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: response.status,
      data: await response.json(),
      cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "",
    };
  }
  const login = await request("/auth/login", {
    email: "hocsinh@greenedu.nk",
    password: "GreenEdu123!",
  });
  assert.equal(login.status, 200);
  const cookie = login.cookie;
  const session = await request(
    "/study/start",
    { chapterId: "chapter-1" },
    cookie,
  );
  assert.equal(session.status, 200);
  const sessionId = session.data.sessionId as string;
  const progress = () =>
    Number(
      db
        .prepare(
          "SELECT COALESCE(SUM(seconds),0) AS s FROM progress WHERE student_id='student-demo' AND chapter_id='chapter-1'",
        )
        .get()!.s,
    );
  return {
    db,
    progress,
    advance: (ms: number) => {
      clock += ms;
    },
    pulse: () =>
      request(
        "/study/heartbeat",
        { sessionId, active: true, interacted: true },
        cookie,
      ),
    answer: (questionId = "question-1") =>
      request(
        "/attempts",
        {
          questionId,
          selected: 0,
          mode: "practice",
          requestId: randomUUID(),
          studySessionId: sessionId,
        },
        cookie,
      ),
    stop: () => request("/study/stop", { sessionId }, cookie),
  };
}

test("scrolling and clicking without answering keeps the session open but earns no time", async (t) => {
  const f = await fixture(t);
  for (let i = 0; i < 20; i++) {
    f.advance(15000);
    const r = await f.pulse();
    assert.equal(r.status, 200);
    assert.equal(r.data.creditedSeconds, 0);
    assert.equal(r.data.awaitingAnswer, true);
  }
  f.advance(10000);
  await f.stop();
  assert.equal(f.progress(), 0);
});

test("time counts only within the answer window, then pauses until the next answer", async (t) => {
  const f = await fixture(t);
  f.advance(10000);
  assert.equal((await f.answer()).status, 200);
  const windowMs = ANSWER_CREDIT_WINDOW_SECONDS * 1000;
  let credited = 0;
  // Keep interacting for window + 2 minutes with no further answer.
  for (let elapsed = 15000; elapsed <= windowMs + 120000; elapsed += 15000) {
    f.advance(15000);
    const r = await f.pulse();
    assert.equal(r.status, 200);
    credited += r.data.creditedSeconds;
  }
  // 10 s before the answer were inside the window of that answer's heartbeat
  // interval; afterwards exactly the window counts, nothing beyond it.
  assert.equal(credited, ANSWER_CREDIT_WINDOW_SECONDS + 10);
  const before = f.progress();
  f.advance(15000);
  assert.equal((await f.pulse()).data.creditedSeconds, 0);
  assert.equal((await f.answer("question-2")).status, 200);
  f.advance(15000);
  const resumed = await f.pulse();
  assert.equal(resumed.data.creditedSeconds, 15);
  assert.equal(resumed.data.awaitingAnswer, false);
  assert.equal(f.progress(), before + 15);
});

test("stop credits the final stretch only while it is near an answer", async (t) => {
  const f = await fixture(t);
  await f.answer();
  f.advance(15000);
  assert.equal((await f.pulse()).data.creditedSeconds, 15);
  f.advance(10000);
  await f.stop();
  assert.equal(f.progress(), 25);
});

test("an answer in another chapter does not unlock time in this chapter", async (t) => {
  const f = await fixture(t);
  const other = f.db
    .prepare(
      "SELECT q.id FROM questions q WHERE q.chapter_id<>'chapter-1' LIMIT 1",
    )
    .get();
  assert.ok(other);
  f.db
    .prepare(
      "INSERT INTO attempts VALUES (?, 'student-demo', ?, 0, 1, 'practice', ?)",
    )
    .run(randomUUID(), other.id, 1_000_000);
  f.advance(15000);
  assert.equal((await f.pulse()).data.creditedSeconds, 0);
});
