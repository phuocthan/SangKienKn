import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { openDatabase, seedDemo, hashPassword } from "./db.js";
import { createApp } from "./app.js";
import type { QuestionInput } from "../shared/questions.js";

async function fixture(t: TestContext) {
  const db = openDatabase(":memory:");
  seedDemo(db);
  db.prepare("INSERT INTO users VALUES(?,?,?,?,?,0)").run(
    "other-teacher",
    "other@mock.test",
    "Giáo viên khác",
    hashPassword("GreenEdu123!"),
    "teacher",
  );
  let clock = Date.now();
  const server = createApp(db, { now: () => clock }).listen(
    0,
    "127.0.0.1",
  );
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
  return {
    db,
    request,
    advance: (ms: number) => (clock += ms),
    teacher: await login("giaovien@greenedu.nk"),
    student: await login("hocsinh@greenedu.nk"),
    other: await login("other@mock.test"),
  };
}

const questions: QuestionInput[] = [
  {
    text: "Biên độ của x = 4cos(2t) cm?",
    lesson: "Dao động",
    choices: ["4 cm", "2 cm", "8 cm", "1 cm"],
    correctIndex: 0,
    explanation: "Biên độ là 4 cm.",
  },
  {
    text: "Tần số góc của x = 4cos(2t) cm?",
    lesson: "Dao động",
    choices: ["4 rad/s", "2 rad/s", "8 rad/s", "1 rad/s"],
    correctIndex: 1,
    explanation: "ω = 2 rad/s.",
  },
];

test("mock exam: teacher uploads, student retakes and sees results immediately", async (t) => {
  const f = await fixture(t);
  const created = await f.request(
    "/classrooms/class-demo/mock-exams",
    {
      title: "Thi thử chương 1",
      durationMinutes: 30,
      requestId: randomUUID(),
      questions: questions.map((question) => ({
        chapterId: "chapter-1",
        question,
      })),
    },
    f.teacher,
  );
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const examId = created.data.id;

  // Students cannot create; other teachers cannot see the class.
  assert.equal(
    (await f.request("/classrooms/class-demo/mock-exams", { title: "x" }, f.student))
      .status,
    403,
  );
  assert.equal(
    (await f.request("/classrooms/class-demo/mock-exams", undefined, f.other))
      .status,
    403,
  );

  const list = await f.request(
    "/classrooms/class-demo/mock-exams",
    undefined,
    f.student,
  );
  assert.equal(list.data.exams.length, 1);
  assert.equal(list.data.exams[0].questionCount, 2);
  assert.equal(JSON.stringify(list.data).includes("Biên độ là 4 cm"), false);

  const requestId = randomUUID();
  const started = await f.request(
    `/mock-exams/${examId}/start`,
    { requestId },
    f.student,
  );
  assert.equal(started.status, 201, JSON.stringify(started.data));
  const run = started.data;
  assert.equal(run.status, "active");
  assert.equal(run.results, undefined);
  assert.equal(run.questions[0].correctIndex, undefined);
  assert.equal(run.questions[0].explanation, undefined);
  // Starting again resumes the same attempt.
  const resumed = await f.request(
    `/mock-exams/${examId}/start`,
    { requestId: randomUUID() },
    f.student,
  );
  assert.equal(resumed.data.id, run.id);

  const amplitude = run.questions.find((q: { text: string }) =>
    q.text.startsWith("Biên độ"),
  );
  const omega = run.questions.find((q: { text: string }) =>
    q.text.startsWith("Tần số"),
  );
  assert.equal(
    (
      await f.request(
        `/mock-exam-runs/${run.id}/answers`,
        { answers: { [amplitude.id]: 0 } },
        f.student,
      )
    ).status,
    200,
  );
  const submitted = await f.request(
    `/mock-exam-runs/${run.id}/submit`,
    { answers: { [omega.id]: 3 } },
    f.student,
  );
  assert.equal(submitted.data.status, "submitted");
  assert.equal(submitted.data.score, 5);
  assert.equal(submitted.data.correctCount, 1);
  const wrong = submitted.data.results.find(
    (r: { questionId: string }) => r.questionId === omega.id,
  );
  assert.equal(wrong.correct, false);
  assert.equal(wrong.correctIndex, 1);
  assert.equal(wrong.explanation, "ω = 2 rad/s.");

  // Retake creates a new attempt and keeps the old one.
  const retake = await f.request(
    `/mock-exams/${examId}/start`,
    { requestId: randomUUID() },
    f.student,
  );
  assert.equal(retake.status, 201);
  assert.notEqual(retake.data.id, run.id);

  // Expired attempts are graded automatically.
  f.advance(31 * 60000);
  const expired = await f.request(
    `/mock-exam-runs/${retake.data.id}`,
    undefined,
    f.student,
  );
  assert.equal(expired.data.status, "submitted");
  assert.equal(expired.data.reason, "deadline");
  assert.equal(expired.data.score, 0);

  const mine = await f.request(
    "/classrooms/class-demo/mock-exams",
    undefined,
    f.student,
  );
  assert.equal(mine.data.exams[0].attempts.length, 2);
  const results = await f.request(
    `/mock-exams/${examId}/results`,
    undefined,
    f.teacher,
  );
  assert.equal(results.data.runs.length, 2);
  const overview = await f.request(
    "/classrooms/class-demo/mock-exams",
    undefined,
    f.teacher,
  );
  assert.equal(overview.data.exams[0].attempts, 2);
  assert.equal(overview.data.exams[0].averageScore, 2.5);

  // Closed papers are hidden from students and cannot be started.
  await f.request(`/mock-exams/${examId}/state`, { enabled: false }, f.teacher);
  assert.equal(
    (await f.request("/classrooms/class-demo/mock-exams", undefined, f.student))
      .data.exams.length,
    0,
  );
  assert.equal(
    (
      await f.request(
        `/mock-exams/${examId}/start`,
        { requestId: randomUUID() },
        f.student,
      )
    ).status,
    409,
  );
  // Mock exams never touch official runs or rewards.
  assert.equal(
    f.db.prepare("SELECT COUNT(*) n FROM exam_runs").get()!.n,
    0,
  );
});

test("mock exam credits study time like practice: per answer, max 5 minutes, once", async (t) => {
  const f = await fixture(t);
  const created = await f.request(
    "/classrooms/class-demo/mock-exams",
    {
      title: "Thi thử cộng giờ",
      durationMinutes: 60,
      questions: [
        { chapterId: "chapter-1", question: questions[0] },
        { chapterId: "chapter-2", question: questions[1] },
      ],
    },
    f.teacher,
  );
  const run = (
    await f.request(
      `/mock-exams/${created.data.id}/start`,
      { requestId: randomUUID() },
      f.student,
    )
  ).data;
  const byChapter = (chapterId: string) =>
    run.questions.find((q: { chapterId: string }) => q.chapterId === chapterId)
      .id;
  const progress = (chapterId: string) =>
    Number(
      f.db
        .prepare(
          "SELECT seconds FROM progress WHERE student_id='student-demo' AND chapter_id=?",
        )
        .get(chapterId)?.seconds ?? 0,
    );
  const before1 = progress("chapter-1"),
    before2 = progress("chapter-2");
  f.advance(2 * 60000); // 2 min reading, then answers chapter 1
  await f.request(
    `/mock-exam-runs/${run.id}/answers`,
    { answers: { [byChapter("chapter-1")]: 0 } },
    f.student,
  );
  f.advance(20 * 60000); // idle 20 min: only 5 min count
  await f.request(
    `/mock-exam-runs/${run.id}/answers`,
    { answers: { [byChapter("chapter-2")]: 1 } },
    f.student,
  );
  f.advance(60000); // submit 1 min later
  const submitted = await f.request(
    `/mock-exam-runs/${run.id}/submit`,
    { answers: { [byChapter("chapter-1")]: 0, [byChapter("chapter-2")]: 1 } },
    f.student,
  );
  assert.equal(submitted.data.status, "submitted");
  assert.equal(progress("chapter-1") - before1, 120);
  assert.equal(progress("chapter-2") - before2, 300 + 60);
  // Re-submitting does not credit again.
  await f.request(`/mock-exam-runs/${run.id}/submit`, {}, f.student);
  assert.equal(progress("chapter-2") - before2, 360);
  // A run with no answers earns nothing.
  const idle = (
    await f.request(
      `/mock-exams/${created.data.id}/start`,
      { requestId: randomUUID() },
      f.student,
    )
  ).data;
  f.advance(10 * 60000);
  await f.request(`/mock-exam-runs/${idle.id}/submit`, {}, f.student);
  assert.equal(progress("chapter-1") - before1, 120);
});

test("mock exam credits a chosen chapter, or nothing when turned off", async (t) => {
  const f = await fixture(t);
  const progress = (chapterId: string) =>
    Number(
      f.db
        .prepare(
          "SELECT seconds FROM progress WHERE student_id='student-demo' AND chapter_id=?",
        )
        .get(chapterId)?.seconds ?? 0,
    );
  const paper = [
    { chapterId: "chapter-1", question: questions[0] },
    { chapterId: "chapter-2", question: questions[1] },
  ];
  assert.equal(
    (
      await f.request(
        "/classrooms/class-demo/mock-exams",
        { title: "Sai chương", questions: paper, timeCredit: "missing" },
        f.teacher,
      )
    ).status,
    400,
  );
  async function take(timeCredit: string) {
    const created = await f.request(
      "/classrooms/class-demo/mock-exams",
      { title: `Giờ ${timeCredit}`, questions: paper, timeCredit },
      f.teacher,
    );
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const run = (
      await f.request(
        `/mock-exams/${created.data.id}/start`,
        { requestId: randomUUID() },
        f.student,
      )
    ).data;
    f.advance(60000);
    await f.request(
      `/mock-exam-runs/${run.id}/submit`,
      {
        answers: Object.fromEntries(
          run.questions.map((q: { id: string }) => [q.id, 0]),
        ),
      },
      f.student,
    );
    return created.data.id;
  }
  const b1 = progress("chapter-1"),
    b3 = progress("chapter-3");
  const id = await take("chapter-3");
  // 1 min before the (simultaneous) answers + nothing after since submit is at the same moment.
  assert.equal(progress("chapter-3") - b3, 60);
  assert.equal(progress("chapter-1"), b1);
  const list = await f.request(
    "/classrooms/class-demo/mock-exams",
    undefined,
    f.teacher,
  );
  assert.equal(
    list.data.exams.find((e: { id: string }) => e.id === id)
      .timeCreditChapterTitle,
    "Chương 3 · Động lực học",
  );
  await take("none");
  assert.equal(progress("chapter-3") - b3, 60);
  assert.equal(progress("chapter-1"), b1);
});
