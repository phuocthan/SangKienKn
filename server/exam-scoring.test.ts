import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { openDatabase, seedDemo } from "./db.js";
import { createApp } from "./app.js";
import {
  DEFAULT_EXAM_POINTS,
  gradeWithPoints,
  parseExamPoints,
  questionPoints,
} from "../shared/exam-scoring.js";
import type { QuestionInput } from "../shared/questions.js";

const mc: QuestionInput = {
  text: "Đơn vị của lực là gì?",
  lesson: "Lực",
  choices: ["N", "J", "W", "Pa"],
  correctIndex: 0,
  explanation: "Niutơn.",
};
const tf: QuestionInput = {
  kind: "true-false",
  text: "Xét các phát biểu về chuyển động thẳng đều.",
  lesson: "Động học",
  choices: ["Vận tốc không đổi", "Gia tốc bằng 0", "Quỹ đạo cong", "Quãng đường tỉ lệ thời gian"],
  correctIndex: 0,
  correctAnswer: "1101",
  explanation: "a, b, d đúng; c sai.",
};
const sa: QuestionInput = {
  kind: "short-answer",
  text: "Xe đi 120 km trong 2 giờ. Tốc độ trung bình (km/h)?",
  lesson: "Động học",
  choices: [],
  correctIndex: 0,
  correctAnswer: "60",
  explanation: "120/2 = 60.",
};

test("true/false earns partial credit by correct statements; score scales to 10", () => {
  const points = { ...DEFAULT_EXAM_POINTS };
  const q = { ...tf, id: "tf" };
  assert.equal(questionPoints(q, "1101", points), 1);
  assert.equal(questionPoints(q, "1100", points), 0.5);
  assert.equal(questionPoints(q, "1000", points), 0.25);
  assert.equal(questionPoints(q, "0000", points), 0.1);
  assert.equal(questionPoints(q, "0010", points), 0);
  assert.equal(questionPoints(q, "11?1", points), 0.5);
  assert.equal(questionPoints(q, undefined, points), 0);
  const graded = gradeWithPoints(
    [
      { ...mc, id: "mc" },
      q,
      { ...sa, id: "sa" },
    ],
    { mc: 0, tf: "1100", sa: "60" },
    points,
    (x) => (x as unknown as { id: string }).id,
  );
  assert.deepEqual(graded, { earned: 1, max: 1.5, score: 6.67 });
  assert.throws(() => parseExamPoints({ ...points, "true-false": -1 }));
  assert.throws(() => parseExamPoints({ ...points, "short-answer": 0.125 }));
  assert.deepEqual(parseExamPoints({ ...points, "true-false": 0.29 })["true-false"], 0.29);
});

async function fixture(t: TestContext) {
  const db = openDatabase(":memory:");
  seedDemo(db);
  let clock = Date.now();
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
  return {
    request,
    advance: (ms: number) => (clock += ms),
    teacher: await login("giaovien@greenedu.nk"),
    student: await login("hocsinh@greenedu.nk"),
  };
}

const upload = [mc, tf, sa].map((question) => ({
  chapterId: "chapter-1",
  question,
}));
const answersFor = (questions: { id: string; text: string }[]) =>
  Object.fromEntries(
    questions.map((q) => [
      q.id,
      q.text === mc.text ? 1 : q.text === tf.text ? "1100" : "60",
    ]),
  );

test("mock exam uses teacher points per kind and reports raw points", async (t) => {
  const f = await fixture(t);
  const points = {
    "multiple-choice": 0.5,
    "true-false": 2,
    "short-answer": 0.5,
  };
  assert.equal(
    (
      await f.request(
        "/classrooms/class-demo/mock-exams",
        {
          title: "Sai điểm",
          questions: upload,
          points: { ...points, "true-false": 11 },
        },
        f.teacher,
      )
    ).status,
    400,
  );
  const created = await f.request(
    "/classrooms/class-demo/mock-exams",
    { title: "Thi thử có điểm", questions: upload, points, requestId: randomUUID() },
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
  const result = (
    await f.request(
      `/mock-exam-runs/${run.id}/submit`,
      { answers: answersFor(run.questions) },
      f.student,
    )
  ).data;
  // MC wrong 0, TF 1 statement wrong → 50% of 2 = 1, SA right 0.5 → 1.5/3.
  assert.equal(result.pointsEarned, 1.5);
  assert.equal(result.pointsMax, 3);
  assert.equal(result.score, 5);
  const tfResult = result.results.find(
    (r: { max: number }) => r.max === 2,
  );
  assert.equal(tfResult.earned, 1);
});

test("online exam stores points, returns them for editing and grades with them", async (t) => {
  const f = await fixture(t);
  const points = { ...DEFAULT_EXAM_POINTS };
  const body = {
    title: "Online có điểm",
    delivery: "online",
    source: "upload",
    chapterIds: ["chapter-1"],
    preparationMinutes: 0,
    durationMinutes: 10,
    questions: upload,
    points,
  };
  const created = await f.request("/classrooms/class-demo/exams", body, f.teacher);
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const id = created.data.id;
  assert.deepEqual(
    (await f.request(`/learning/exams/${id}/edit`, undefined, f.teacher)).data
      .points,
    points,
  );
  assert.equal(
    (await f.request(`/learning/exams/${id}/open`, {}, f.teacher)).status,
    200,
  );
  const run = (
    await f.request(
      "/classrooms/class-demo/exam-runs",
      { examId: id, requestId: randomUUID() },
      f.student,
    )
  ).data;
  assert.ok(run.id, JSON.stringify(run));
  const active = (
    await f.request(`/learning/exam-runs/${run.id}`, undefined, f.student)
  ).data;
  const saved = await f.request(
    `/learning/exam-runs/${run.id}/answers`,
    { revision: active.revision, answers: answersFor(active.questions) },
    f.student,
  );
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  await f.request(`/learning/exam-runs/${run.id}/submit`, {}, f.student);
  f.advance(11 * 60000);
  const room = (
    await f.request(`/learning/exam-runs/${run.id}`, undefined, f.student)
  ).data;
  // MC wrong 0, TF 1 statement wrong → 0.5, SA right 0.25 → 0.75/1.5 = 5.
  assert.equal(room.pointsEarned, 0.75);
  assert.equal(room.pointsMax, 1.5);
  assert.equal(room.score, 5);
});

test("uploads without a chapter: mock keeps none, online stores under the credit chapter without opening it", async (t) => {
  const f = await fixture(t);
  const noChapter = [mc, tf, sa].map((question) => ({
    chapterId: "",
    question,
  }));
  const mock = await f.request(
    "/classrooms/class-demo/mock-exams",
    { title: "Không chương", questions: noChapter, timeCredit: "chapter-2" },
    f.teacher,
  );
  assert.equal(mock.status, 201, JSON.stringify(mock.data));
  const list = await f.request(
    "/classrooms/class-demo/mock-exams",
    undefined,
    f.teacher,
  );
  assert.deepEqual(list.data.exams[0].chapterTitles, []);

  const created = await f.request(
    "/classrooms/class-demo/exams",
    {
      title: "Online không chương",
      delivery: "online",
      source: "upload",
      chapterIds: [""],
      preparationMinutes: 0,
      durationMinutes: 10,
      progressChapterId: "chapter-3",
      questions: noChapter,
    },
    f.teacher,
  );
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const edit = (
    await f.request(`/learning/exams/${created.data.id}/edit`, undefined, f.teacher)
  ).data;
  assert.deepEqual(
    edit.questions.map((row: { chapterId: string }) => row.chapterId),
    ["", "", ""],
  );
  assert.equal(
    (await f.request(`/learning/exams/${created.data.id}/open`, {}, f.teacher))
      .status,
    200,
  );
  const run = (
    await f.request(
      "/classrooms/class-demo/exam-runs",
      { examId: created.data.id, requestId: randomUUID() },
      f.student,
    )
  ).data;
  const room = (
    await f.request(`/learning/exam-runs/${run.id}`, undefined, f.student)
  ).data;
  assert.ok(room.questions.every((q: { chapterTitle: string }) => q.chapterTitle === ""));
});
