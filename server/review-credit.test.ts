import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { openDatabase, seedDemo } from "./db.js";
import { createApp } from "./app.js";
import { studyRangeReport } from "./study-history.js";
import { studyDate } from "../shared/study-statistics.js";

// 15/12/2026: review papers upload without choosing a chapter and credit all
// study time to the chapter the teacher picks; statistics list it as Ôn tập.
test("chapterless review paper credits its study time to the chosen chapter", async (t) => {
  const db = openDatabase(":memory:");
  seedDemo(db);
  let clock = Date.parse("2026-12-15T09:00:00+07:00");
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
    const res = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: res.status,
      data: await res.json(),
      cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "",
    };
  }
  const login = async (email: string) =>
    (await request("/auth/login", { email, password: "GreenEdu123!" })).cookie;
  const teacher = await login("giaovien@greenedu.nk"),
    student = await login("hocsinh@greenedu.nk");
  const post = async (path: string, body: unknown, cookie: string) => {
    const r = await request(path, body, cookie);
    assert.ok([200, 201].includes(r.status), JSON.stringify(r));
    return r.data;
  };
  const question = (text: string) => ({
    text,
    choices: ["4 cm", "2 cm", "8 cm", "1 cm"],
    correctIndex: 0,
    explanation: "Biên độ là 4 cm.",
  });
  const { id: paperId } = await post(
    "/classrooms/class-demo/review-papers",
    {
      title: "Ôn không chọn chương",
      creditChapterId: "chapter-2",
      requestId: randomUUID(),
      questions: [
        { chapterId: "", question: question("Câu ôn một?") },
        { chapterId: "", question: question("Câu ôn hai?") },
      ],
    },
    teacher,
  );
  const overview = await request("/classrooms/class-demo/learning", undefined, student);
  assert.equal(
    overview.data.blueprints.find((b: { id: string }) => b.id === paperId)
      .creditChapterId,
    "chapter-2",
  );
  const { id: reviewId } = await post(
    "/classrooms/class-demo/reviews",
    { blueprintId: paperId, requestId: randomUUID() },
    student,
  );
  const reviewData = (await request(`/learning/reviews/${reviewId}`, undefined, student)).data;
  assert.equal(reviewData.creditChapterId, "chapter-2");
  const before = Number(
    db
      .prepare(
        "SELECT COALESCE(SUM(seconds),0) s FROM progress WHERE student_id='student-demo' AND chapter_id='chapter-2'",
      )
      .get()!.s,
  );
  const { sessionId } = await post(
    "/study/start",
    { chapterId: "chapter-2", reviewId },
    student,
  );
  clock += 10000;
  await post(
    `/learning/reviews/${reviewId}/answer`,
    {
      questionId: reviewData.questions[reviewData.currentIndex].id,
      selected: 0,
      studySessionId: sessionId,
    },
    student,
  );
  clock += 20000;
  await post(
    "/study/heartbeat",
    { sessionId, active: true, interacted: true },
    student,
  );
  const after = Number(
    db
      .prepare(
        "SELECT SUM(seconds) s FROM progress WHERE student_id='student-demo' AND chapter_id='chapter-2'",
      )
      .get()!.s,
  );
  assert.equal(after - before, 30);
  assert.deepEqual(
    { ...db.prepare("SELECT chapter_id,credited_ms FROM review_study_credit WHERE review_id=?").get(reviewId) },
    { chapter_id: "chapter-2", credited_ms: 30000 },
  );
  const day = studyDate(clock);
  const report = studyRangeReport(db, "class-demo", "student-demo", day, day);
  const review = report.members[0].examTime?.find((e) => e.kind === "review");
  assert.equal(review?.seconds, 30);
  assert.equal(review?.title, "Ôn không chọn chương");
});
