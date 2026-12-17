import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { openDatabase, seedDemo } from "./db.js";
import { createApp } from "./app.js";
import {
  NO_INTEGRITY,
  canShuffleChoices,
  drawPlanError,
  drawnCount,
  kindCounts,
} from "../shared/exam-integrity.js";
import {
  analyzeIntegrity,
  answerFromDisplay,
  answerToDisplay,
  prepareRunQuestions,
} from "./exam-integrity.js";

test("choices pointing at other choices keep their order", () => {
  assert.equal(canShuffleChoices({ choices: ["1", "2", "3", "4"] }), true);
  assert.equal(
    canShuffleChoices({ choices: ["1", "2", "Cả A và B", "4"] }),
    false,
  );
  assert.equal(
    canShuffleChoices({ choices: ["1", "2", "3", "Tất cả đều đúng"] }),
    false,
  );
  assert.equal(
    canShuffleChoices({ kind: "true-false", choices: ["a", "b", "c", "d"] }),
    false,
  );
});

test("per-student paper: draw per part, choice order and answer mapping", () => {
  const paper: { id: string; kind?: string; choices: string[] }[] = [
    ...Array.from({ length: 20 }, (_, i) => ({ id: `mc${i}`, choices: ["w", "x", "y", "z"] })),
    ...Array.from({ length: 4 }, (_, i) => ({ id: `tf${i}`, kind: "true-false", choices: ["a", "b", "c", "d"] })),
    ...Array.from({ length: 10 }, (_, i) => ({ id: `sa${i}`, kind: "short-answer", choices: [] as string[] })),
  ];
  const { questions, orders } = prepareRunQuestions(paper, {
    shuffleChoices: true,
    sequential: false,
    fullscreen: false,
    drawCount: null,
    drawCounts: { "multiple-choice": 10, "true-false": 2, "short-answer": 5 },
  });
  assert.equal(questions.length, 17);
  assert.equal(questions.filter((q) => q.id.startsWith("mc")).length, 10);
  assert.equal(questions.filter((q) => q.id.startsWith("tf")).length, 2);
  assert.equal(questions.filter((q) => q.id.startsWith("sa")).length, 5);
  assert.deepEqual(Object.keys(orders).sort(), questions.filter((q) => q.id.startsWith("mc")).map((q) => q.id).sort());
  assert.equal(
    drawnCount(
      { ...NO_INTEGRITY, drawCounts: { "true-false": 2 } },
      kindCounts(paper),
    ),
    32,
  );
  assert.match(
    drawPlanError(
      { ...NO_INTEGRITY, drawCounts: { "true-false": 5 } },
      kindCounts(paper),
    ),
    /Phần II · Đúng\/Sai: đề chỉ có 4 câu/,
  );
  for (const q of questions.filter((q) => orders[q.id])) {
    const order = orders[q.id];
    assert.deepEqual([...order].sort(), [0, 1, 2, 3]);
    for (let shown = 0; shown < 4; shown++) {
      const stored = answerFromDisplay(q, order, shown);
      assert.equal(answerToDisplay(q, order, stored), shown);
    }
  }
});

test("integrity report flags fast, steady and better-than-practice runs", () => {
  const start = 1_000_000;
  const run = (id: string, minutes: number, score: number, gaps: number[]) => {
    let at = start;
    return {
      runId: id,
      studentName: id,
      status: "submitted",
      score,
      correctCount: Math.round(score),
      total: 10,
      startedAt: start,
      submittedAt: start + minutes * 60000,
      answerEvents: gaps.map((gap, i) => ({
        questionId: `q${i}`,
        at: (at += gap * 1000),
      })),
      practice: { answers: 40, correct: 26 },
      tabWarnings: 0,
      fullscreenExits: 0,
    };
  };
  const varied = [40, 90, 20, 150, 60, 30, 200, 45, 70, 25];
  const report = analyzeIntegrity([
    run("Bình thường 1", 25, 7, varied),
    run("Bình thường 2", 27, 6, varied),
    run("Bình thường 3", 30, 7, varied),
    {
      ...run("Nhanh đều", 6, 10, Array(10).fill(35)),
      practice: { answers: 40, correct: 16 },
      fullscreenExits: 2,
    },
  ]);
  assert.equal(report.classMedianSeconds, 26 * 60);
  const top = report.rows[0];
  assert.equal(top.studentName, "Nhanh đều");
  assert.equal(top.level, "high");
  assert.deepEqual(
    top.flags.map((f) => f.code),
    ["fast", "gap", "steady", "fullscreen"],
  );
  assert.ok(report.rows.slice(1).every((row) => row.level === "ok"));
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

const paper = [
  ["Biên độ của x = 4cos(2t) cm?", ["4 cm", "2 cm", "8 cm", "1 cm"], 0],
  ["Tần số góc của x = 4cos(2t) cm?", ["4 rad/s", "2 rad/s", "8 rad/s", "1 rad/s"], 1],
  ["Pha ban đầu của x = 4cos(2t) cm?", ["0", "π", "π/2", "-π/2"], 0],
] as const;

test("mock exam: own paper, shuffled choices, one question at a time", async (t) => {
  const f = await fixture(t);
  const created = await f.request(
    "/classrooms/class-demo/mock-exams",
    {
      title: "Thi thử trung thực",
      durationMinutes: 30,
      requestId: randomUUID(),
      integrity: {
        shuffleChoices: true,
        sequential: true,
        fullscreen: true,
        drawCount: null,
        drawCounts: { "multiple-choice": 2 },
      },
      questions: paper.map(([text, choices, correctIndex]) => ({
        chapterId: "chapter-1",
        question: {
          text,
          lesson: "Dao động",
          choices: [...choices],
          correctIndex,
          explanation: "Đọc từ phương trình.",
        },
      })),
    },
    f.teacher,
  );
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const tooMany = await f.request(
    "/classrooms/class-demo/mock-exams",
    {
      title: "Quá số câu",
      durationMinutes: 30,
      requestId: randomUUID(),
      integrity: { drawCounts: { "multiple-choice": 5 } },
      questions: [
        {
          chapterId: "chapter-1",
          question: {
            text: "Câu duy nhất?",
            lesson: "Dao động",
            choices: ["a", "b", "c", "d"],
            correctIndex: 0,
            explanation: "Chọn a.",
          },
        },
      ],
    },
    f.teacher,
  );
  assert.equal(tooMany.status, 400);
  assert.match(tooMany.data.error, /Phần I · Nhiều phương án: đề chỉ có 1 câu/);

  const list = await f.request(
    "/classrooms/class-demo/mock-exams",
    undefined,
    f.student,
  );
  assert.equal(list.data.exams[0].questionCount, 2);

  let run = (
    await f.request(
      `/mock-exams/${created.data.id}/start`,
      { requestId: randomUUID() },
      f.student,
    )
  ).data;
  assert.equal(run.questions.length, 2);
  assert.equal(run.integrity.sequential, true);
  assert.equal(run.integrity.fullscreen, true);
  assert.match(run.integrity.watermark, /hocsinh@greenedu\.nk/);
  assert.equal(run.questions[1].text, "", "next question stays hidden");

  const right = (q: { text: string; choices: string[] }) => {
    const [, choices, correct] = paper.find(([text]) => text === q.text)!;
    return q.choices.indexOf(choices[correct]);
  };
  const first = run.questions[0];
  await f.request(
    `/mock-exam-runs/${run.id}/answers`,
    { answers: { [first.id]: right(first) } },
    f.student,
  );
  f.advance(20000);
  run = (
    await f.request(`/mock-exam-runs/${run.id}/advance`, { from: 0 }, f.student)
  ).data;
  assert.equal(run.integrity.position, 1);
  // Retrying the same advance does not skip a question.
  run = (
    await f.request(`/mock-exam-runs/${run.id}/advance`, { from: 0 }, f.student)
  ).data;
  assert.equal(run.integrity.position, 1);
  const second = run.questions[1];
  assert.notEqual(second.text, "");
  // The passed question can no longer change.
  await f.request(
    `/mock-exam-runs/${run.id}/answers`,
    { answers: { [first.id]: (right(first) + 1) % 4 } },
    f.student,
  );
  await f.request(
    `/mock-exam-runs/${run.id}/fullscreen`,
    {},
    f.student,
  );
  f.advance(20000);
  const done = (
    await f.request(
      `/mock-exam-runs/${run.id}/submit`,
      { answers: { [second.id]: right(second) } },
      f.student,
    )
  ).data;
  assert.equal(done.correctCount, 2, JSON.stringify(done));
  assert.equal(done.score, 10);

  const report = await f.request(
    `/mock-exams/${created.data.id}/integrity-report`,
    undefined,
    f.teacher,
  );
  assert.equal(report.status, 200);
  assert.equal(report.data.rows.length, 1);
  assert.equal(report.data.rows[0].fullscreenExits, 1);
  assert.ok(
    report.data.rows[0].flags.some((flag: { code: string }) => flag.code === "fullscreen"),
  );
  assert.equal(
    (
      await f.request(
        `/mock-exams/${created.data.id}/integrity-report`,
        undefined,
        f.student,
      )
    ).status,
    403,
  );
});

test("online exam: integrity is saved, applied per student and reported", async (t) => {
  const f = await fixture(t);
  const integrity = {
    shuffleChoices: true,
    sequential: true,
    fullscreen: false,
    drawCount: null,
    drawCounts: { "multiple-choice": 2 },
  };
  const created = await f.request(
    "/classrooms/class-demo/exams",
    {
      title: "Online trung thực",
      delivery: "online",
      source: "upload",
      chapterIds: ["chapter-1"],
      preparationMinutes: 0,
      durationMinutes: 10,
      integrity,
      questions: paper.map(([text, choices, correctIndex]) => ({
        chapterId: "chapter-1",
        question: {
          text,
          lesson: "Dao động",
          choices: [...choices],
          correctIndex,
          explanation: "Đọc từ phương trình.",
        },
      })),
    },
    f.teacher,
  );
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const id = created.data.id;
  assert.deepEqual(
    (await f.request(`/learning/exams/${id}/edit`, undefined, f.teacher)).data
      .integrity,
    integrity,
  );
  await f.request(`/learning/exams/${id}/open`, {}, f.teacher);
  const started = (
    await f.request(
      "/classrooms/class-demo/exam-runs",
      { examId: id, requestId: randomUUID() },
      f.student,
    )
  ).data;
  let run = (
    await f.request(`/learning/exam-runs/${started.id}`, undefined, f.student)
  ).data;
  assert.equal(run.questions.length, 2);
  assert.equal(run.questions[1].text, "");
  const right = (q: { text: string; choices: string[] }) => {
    const [, choices, correct] = paper.find(([text]) => text === q.text)!;
    return q.choices.indexOf(choices[correct]);
  };
  const first = run.questions[0];
  run = (
    await f.request(
      `/learning/exam-runs/${run.id}/answers`,
      { revision: run.revision, answers: { [first.id]: right(first) } },
      f.student,
    )
  ).data;
  assert.equal(run.answers[first.id], right(first), "answer shown as picked");
  f.advance(15000);
  run = (
    await f.request(`/learning/exam-runs/${run.id}/advance`, { from: 0 }, f.student)
  ).data;
  assert.equal(run.integrity.position, 1);
  const second = run.questions[1];
  run = (
    await f.request(
      `/learning/exam-runs/${run.id}/answers`,
      { revision: run.revision, answers: { [second.id]: right(second) } },
      f.student,
    )
  ).data;
  await f.request(`/learning/exam-runs/${run.id}/submit`, {}, f.student);
  f.advance(11 * 60000);
  const released = (
    await f.request(`/learning/exam-runs/${run.id}`, undefined, f.student)
  ).data;
  assert.equal(released.score, 10, JSON.stringify(released));
  const report = await f.request(
    `/learning/exams/${id}/integrity-report`,
    undefined,
    f.teacher,
  );
  assert.equal(report.status, 200, JSON.stringify(report.data));
  assert.equal(report.data.rows[0].correctCount, 2);
  assert.equal(report.data.rows[0].total, 2);
  assert.deepEqual(report.data.settings.drawCounts, { "multiple-choice": 2 });
});
