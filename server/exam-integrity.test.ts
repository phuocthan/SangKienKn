import { DatabaseSync } from "node:sqlite";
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
  firstAttemptPractice,
  studentHistory,
} from "./integrity-report.js";
import {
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

type Input = Parameters<typeof analyzeIntegrity>[0][number];
const qs = Array.from({ length: 10 }, (_, i) => ({ id: `q${i}`, text: `Câu ${i}` }));
function input(
  name: string,
  opts: Partial<Input> & { minutes?: number; right?: number[]; gaps?: number[] },
): Input {
  const start = 1_000_000;
  const right = new Set(opts.right ?? [0, 1, 2, 3, 4, 5, 6]);
  let at = start;
  return {
    runId: name,
    studentId: name,
    studentName: name,
    status: "submitted",
    score: right.size,
    correctCount: right.size,
    total: 10,
    startedAt: start,
    submittedAt: start + (opts.minutes ?? 25) * 60000,
    questions: qs,
    correct: Object.fromEntries(qs.map((q, i) => [q.id, right.has(i)])),
    answers: Object.fromEntries(qs.map((q, i) => [q.id, right.has(i) ? 0 : 1])),
    answerEvents: (opts.gaps ?? []).map((gap, i) => ({
      questionId: `q${i}`,
      at: (at += gap * 1000),
    })),
    practice: { answers: 40, correct: 28 },
    history: { count: 0, average: null },
    tabWarnings: 0,
    fullscreenExits: 0,
    client: null,
    ...opts,
  };
}

test("integrity report: fast, steady, beyond practice and history", () => {
  const varied = [40, 90, 20, 150, 60, 30, 200, 45, 70, 25];
  const report = analyzeIntegrity([
    input("A", { minutes: 25, gaps: varied, answers: { q7: 1 }, right: [0, 1, 2, 3, 4, 5, 6] }),
    input("B", { minutes: 27, gaps: varied, answers: { q8: 2 }, right: [0, 1, 2, 3, 4, 5, 7] }),
    input("C", { minutes: 30, gaps: varied, answers: { q9: 3 }, right: [0, 1, 2, 3, 4, 6, 7] }),
    input("Nhanh đều", {
      minutes: 6,
      right: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      gaps: Array(10).fill(35),
      practice: { answers: 40, correct: 16 },
      history: { count: 3, average: 4.5 },
      fullscreenExits: 2,
      answers: {},
    }),
  ]);
  assert.equal(report.hasTiming, true);
  const top = report.rows[0];
  assert.equal(top.studentName, "Nhanh đều");
  assert.equal(top.level, "high");
  assert.deepEqual(
    top.flags.map((f) => f.code).sort(),
    ["fast", "fullscreen", "gap", "history", "steady"],
  );
  assert.ok(report.rows.slice(1).every((row) => row.level === "ok"));
});

test("integrity report: one tab leave is only a note", () => {
  const report = analyzeIntegrity([
    input("A", { tabWarnings: 1 }),
    input("B", { tabWarnings: 3, reason: "tabs" }),
  ]);
  const a = report.rows.find((r) => r.studentName === "A")!;
  assert.equal(a.level, "ok");
  assert.equal(a.flags[0].weight, 0);
  const b = report.rows.find((r) => r.studentName === "B")!;
  assert.equal(b.level, "watch");
  assert.match(b.flags[0].label, /Rời bài 3 lần, bị tự nộp/);
});

test("integrity report: identical wrong answers, shared browser, hard right easy wrong", () => {
  const wrong = { q5: 3, q6: 3, q7: 2, q8: 1, q9: 2 };
  const crowd = ["P", "Q", "R", "S"].map((name, i) =>
    input(name, {
      right: [0, 1, 2, 3, 4, 5, 6],
      answers: { q7: i, q8: i, q9: i },
      client: { ip: `10.0.0.${i}`, device: "Windows · Chrome", deviceId: `d-${i}` },
    }),
  );
  const report = analyzeIntegrity([
    ...crowd,
    input("Chép 1", {
      right: [0, 1, 2, 3, 4],
      answers: wrong,
      client: { ip: "1.1.1.1", device: "Android · Zalo", deviceId: "same" },
    }),
    input("Chép 2", {
      right: [0, 1, 2, 3, 4],
      answers: wrong,
      client: { ip: "1.1.1.1", device: "Android · Zalo", deviceId: "same" },
    }),
    // Right on q7–q9 (most miss them), wrong on q0–q2 (most get them).
    input("Lạ", { right: [3, 4, 5, 6, 7, 8, 9] }),
  ]);
  const copy = report.rows.find((r) => r.studentName === "Chép 1")!;
  assert.equal(copy.level, "high");
  assert.ok(copy.flags.some((f) => f.code === "copy" && /Chép 2: 5 câu sai/.test(f.label)));
  assert.ok(copy.flags.some((f) => f.code === "device"));
  const odd = report.rows.find((r) => r.studentName === "Lạ")!;
  assert.ok(odd.flags.some((f) => f.code === "difficulty"), JSON.stringify(odd.flags));
  assert.equal(odd.askAbout.length, 3);
  assert.equal(odd.details.length, 10);
  assert.ok(report.rows.filter((r) => ["P", "Q", "R", "S"].includes(r.studentName)).every((r) => r.level === "ok"));
});

const codes = (report: ReturnType<typeof analyzeIntegrity>, name: string) =>
  Object.fromEntries(
    report.rows
      .find((r) => r.studentName === name)!
      .flags.map((f) => [f.code, f.weight]),
  );

test("integrity report: lost connection and guessing are not suspicious bursts", () => {
  const all = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const practice = { answers: 40, correct: 36 };
  const report = analyzeIntegrity([
    // Ten answers sent within milliseconds after the network came back.
    input("Mất mạng", { right: all, practice, gaps: [400, ...Array(9).fill(0.01)] }),
    input("Đánh bừa", { right: [0, 1], gaps: [30, 300, 3, 3, 3, 3, 3, 3, 3, 3] }),
    input("Điền dồn", { right: all, practice, gaps: [30, 300, 3, 3, 3, 3, 3, 3, 3, 3] }),
  ]);
  assert.deepEqual(codes(report, "Mất mạng"), {});
  assert.equal(codes(report, "Đánh bừa").burst, undefined);
  assert.equal(codes(report, "Điền dồn").burst, 2);
  // Fast and burst share one cause: speed alone never reaches "high".
  assert.equal(
    report.rows.find((r) => r.studentName === "Điền dồn")!.level,
    "watch",
  );
});

test("integrity report: leaving counts once, matters only when it helped", () => {
  const start = 1_000_000;
  const gaps = [60, 60, 60, 60, 60, 60, 60, 60, 60, 60];
  const leaveTimes = [2, 3, 4].map((i) => start + i * 60000 + 20000);
  const report = analyzeIntegrity([
    input("Alt Tab", { tabWarnings: 3, fullscreenExits: 3 }),
    input("Sai nhiều", {
      right: [0, 1, 2],
      tabWarnings: 3,
      fullscreenExits: 3,
    }),
    input("Tra cứu", { right: [2, 3, 4, 5, 6], gaps, leaveTimes, tabWarnings: 3 }),
    input("Giỏi sẵn", {
      right: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      gaps,
      leaveTimes,
      tabWarnings: 1,
    }),
  ]);
  const alt = report.rows.find((r) => r.studentName === "Alt Tab")!;
  assert.equal(alt.weight, 2);
  assert.equal(alt.flags.length, 1);
  assert.equal(alt.level, "watch");
  assert.equal(report.rows.find((r) => r.studentName === "Sai nhiều")!.level, "ok");
  assert.equal(codes(report, "Tra cứu").lookup, 2);
  assert.equal(codes(report, "Giỏi sẵn").lookup, undefined);
});

test("integrity report: easy papers and shared machines do not raise everyone", () => {
  const strong = { right: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], practice: { answers: 40, correct: 20 }, history: { count: 3, average: 5 } };
  const report = analyzeIntegrity(
    ["A", "B", "C", "D", "E", "F"].map((name) =>
      input(name, {
        ...strong,
        client: { ip: "1.1.1.1", device: "Windows · Chrome", deviceId: "lab" },
      }),
    ),
  );
  for (const row of report.rows) {
    assert.deepEqual(row.flags.map((f) => [f.code, f.weight]), [["device", 1]]);
    assert.equal(row.level, "ok");
  }
});

test("integrity report: retakes, blank first tries and the submit box", () => {
  const all = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const later = (run: Input): Input => ({
    ...run,
    startedAt: run.startedAt + 60 * 60000,
    submittedAt: run.submittedAt! + 60 * 60000,
    answerEvents: run.answerEvents.map((e) => ({ ...e, at: e.at + 60 * 60000 })),
  });
  const quick = (runId: string, studentId: string) =>
    later(input(studentId, { runId, minutes: 2, right: all, gaps: Array(10).fill(4) }));
  const report = analyzeIntegrity([
    input("Làm lại", { runId: "first" }),
    quick("again", "Làm lại"),
    input("Mở xem", { runId: "blank", right: [], answers: {}, minutes: 45 }),
    quick("peeked", "Mở xem"),
    ...["A", "B", "C"].map((name) => input(name, {})),
    input("Nộp thường", {
      fullscreenExits: 1,
      leaveTimes: [1_000_000 + 25 * 60000 - 3000],
    }),
  ]);
  const row = (id: string) => report.rows.find((r) => r.runId === id)!;
  assert.deepEqual(row("again").flags.map((f) => [f.code, f.weight]), [["retake", 0]]);
  assert.equal(row("again").level, "ok");
  assert.deepEqual(row("peeked").flags.map((f) => [f.code, f.weight]), [["peek", 2]]);
  assert.deepEqual(row("Nộp thường").flags, []);
  // Neither the blank paper nor the retakes make q0 look hard.
  assert.equal(row("first").details[0].classRate, 1);
  assert.equal(report.classMedianSeconds, 25 * 60);
});

test("integrity report: time per question kind, four ý counted whole, and the time limit", () => {
  // 6 trắc nghiệm, 2 Đúng/Sai, 4 trả lời ngắn in 45 minutes.
  const kinds = [
    ...Array(6).fill("multiple-choice"),
    ...Array(2).fill("true-false"),
    ...Array(4).fill("short-answer"),
  ] as string[];
  const questions = kinds.map((kind, i) => ({ id: `q${i}`, text: `Câu ${i}`, kind }));
  const start = 1_000_000;
  const paper = (
    name: string,
    seconds: number[],
    right: number[],
    minutes: number,
    extra: Partial<Input> = {},
  ) => {
    let at = start;
    return input(name, {
      minutes,
      total: 12,
      questions,
      score: Math.round((right.length / 12) * 100) / 10,
      correctCount: right.length,
      deadlineAt: start + 45 * 60000,
      correct: Object.fromEntries(questions.map((q, i) => [q.id, right.includes(i)])),
      answers: Object.fromEntries(questions.map((q, i) => [q.id, right.includes(i) ? "1" : `${name}${i}`])),
      // Each ý of Đúng/Sai is saved on its own.
      answerEvents: seconds.flatMap((s, i) => {
        const steps = kinds[i] === "true-false" ? 4 : 1;
        return Array.from({ length: steps }, () => ({
          questionId: `q${i}`,
          at: (at += (s / steps) * 1000),
        }));
      }),
      practice: { answers: 40, correct: 32 },
      ...extra,
    });
  };
  const all = kinds.map((_, i) => i);
  const usual = [30, 45, 25, 60, 35, 50, 160, 200, 120, 90, 150, 110];
  const report = analyzeIntegrity([
    ...["A", "B", "C", "D", "E", "F"].map((name) =>
      paper(name, usual, [0, 1, 2, 3, 4, 6, 8, 9], 25),
    ),
    // Easy A–D fast but honest calculations.
    paper("Giỏi", [6, 7, 20, 25, 7, 30, 90, 110, 70, 60, 80, 75], all, 20),
    // Calculations and four ý in seconds.
    paper("Chép máy", [20, 25, 18, 30, 22, 26, 12, 16, 9, 11, 8, 10], all, 15),
    paper("Nộp sớm", [40, 20, 35, 25, 30, 38, 45, 50, 31, 42, 28, 36], all, 6),
    paper("Ngược lớp", usual, [0, 1, 6, 7, 8, 9, 10, 11], 25),
  ]);
  const row = (name: string) => report.rows.find((r) => r.studentName === name)!;
  // 200 seconds over four ý, not the 50 of the first one.
  assert.equal(row("A").details[7].seconds, 200);
  assert.equal(row("A").details[8].seconds, 120);
  assert.deepEqual(
    row("A").kinds!.map((k) => [k.kind, k.correct, k.total, k.seconds, k.expectedSeconds]),
    [
      ["multiple-choice", 5, 6, 40, 135],
      ["true-false", 1, 2, 180, 405],
      ["short-answer", 2, 4, 115, 270],
    ],
  );
  assert.deepEqual(row("A").flags, []);
  assert.deepEqual(row("Giỏi").flags, []);
  const machine = codes(report, "Chép máy");
  assert.equal(machine.quick, 3, JSON.stringify(row("Chép máy").flags));
  assert.equal(machine.flat, 1);
  assert.match(
    row("Chép máy").flags.find((f) => f.code === "quick")!.label,
    /2 câu Đúng\/Sai dưới 30 giây, 4 câu trả lời ngắn dưới 20 giây/,
  );
  assert.equal(row("Chép máy").details.filter((d) => d.tooFast).length, 6);
  assert.match(
    row("Nộp sớm").flags.find((f) => f.code === "fast")!.label,
    /chỉ 13% thời gian cho phép \(45 phút\)/,
  );
  assert.equal(codes(report, "Ngược lớp").profile, 2);
});

test("integrity report: a class that hurries together is still held against the time limit", () => {
  const run = (name: string, minutes: number) =>
    input(name, {
      minutes,
      right: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      practice: { answers: 40, correct: 36 },
      deadlineAt: 1_000_000 + 45 * 60000,
    });
  const report = analyzeIntegrity([
    run("A", 5),
    run("B", 6),
    run("C", 7),
    run("D", 4),
    run("E", 20),
  ]);
  assert.equal(codes(report, "A").fast, 2);
  assert.equal(codes(report, "D").fast, 3);
  assert.equal(codes(report, "E").fast, undefined);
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

test("online exam: leaves caused by the browser's own question box are discounted", async (t) => {
  const f = await fixture(t);
  const created = await f.request(
    "/classrooms/class-demo/exams",
    {
      title: "Hộp hỏi",
      delivery: "online",
      source: "upload",
      chapterIds: ["chapter-1"],
      preparationMinutes: 0,
      durationMinutes: 10,
      integrity: { ...NO_INTEGRITY, sequential: true },
      questions: paper.map(([text, choices, correctIndex]) => ({
        chapterId: "chapter-1",
        question: { text, lesson: "Dao động", choices: [...choices], correctIndex, explanation: "Đọc." },
      })),
    },
    f.teacher,
  );
  const id = created.data.id;
  await f.request(`/learning/exams/${id}/open`, {}, f.teacher);
  const started = (
    await f.request(
      "/classrooms/class-demo/exam-runs",
      { examId: id, requestId: randomUUID() },
      f.student,
    )
  ).data;
  const url = `/learning/exam-runs/${started.id}`;
  const run = (await f.request(url, undefined, f.student)).data;
  const leave = () => f.request(`${url}/tab`, { eventId: randomUUID() }, f.student);
  await f.request(
    `${url}/answers`,
    { revision: run.revision, answers: { [run.questions[0].id]: 0 } },
    f.student,
  );
  f.advance(20000);
  // Really left an answered question, then went on.
  await leave();
  f.advance(1000);
  await f.request(`${url}/advance`, { from: 0 }, f.student);
  f.advance(20000);
  // "Bạn chưa trả lời câu này" counted itself, then the blank question passed.
  await leave();
  f.advance(1000);
  await f.request(`${url}/advance`, { from: 1 }, f.student);
  f.advance(30000);
  await f.request(`${url}/submit`, {}, f.student);
  f.advance(11 * 60000);
  const row = (
    await f.request(`/learning/exams/${id}/integrity-report`, undefined, f.teacher)
  ).data.rows[0];
  assert.equal(row.tabWarnings, 1);
  assert.ok(
    row.flags.some(
      (flag: { code: string; label: string }) =>
        flag.code === "falseleave" && /^1 lần app tính nhầm/.test(flag.label),
    ),
    JSON.stringify(row.flags),
  );
});

test("report compares a run only with practice and exams from before it started", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE chapters(id,classroom_id);
    CREATE TABLE questions(id,chapter_id);
    CREATE TABLE attempts(id,student_id,question_id,correct,mode,created_at);
    CREATE TABLE exam_runs(id,student_id,classroom_id,status,score,submitted_at,questions DEFAULT '[1,2]',answers DEFAULT '{"a":0,"b":1}');
    CREATE TABLE mock_exam_runs(id,student_id,classroom_id,status,score,submitted_at,questions DEFAULT '[1,2]',answers DEFAULT '{"a":0,"b":1}');
    INSERT INTO chapters VALUES('ch','c');
    INSERT INTO questions VALUES('q1','ch'),('q2','ch'),('q3','ch');
    INSERT INTO attempts VALUES
      ('1','s','q1',0,'practice',100),('2','s','q2',1,'practice',200),
      ('3','s','q1',1,'practice',1100),('4','s','q3',1,'practice',1200);
    INSERT INTO exam_runs(id,student_id,classroom_id,status,score,submitted_at) VALUES
      ('old','s','c','submitted',4,500),('this','s','c','submitted',9,1050),
      ('new','s','c','submitted',10,2000);
    INSERT INTO mock_exam_runs(id,student_id,classroom_id,status,score,submitted_at) VALUES
      ('m1','s','c','submitted',6,900),('m2','s','c','submitted',10,3000);
    INSERT INTO mock_exam_runs VALUES('blank','s','c','submitted',0,800,'[1,2]','{}');
  `);
  assert.deepEqual(firstAttemptPractice(db, "s", "c", 1000), {
    answers: 2,
    correct: 1,
  });
  assert.deepEqual(studentHistory(db, "s", "c", new Set(["this"]), 1000), {
    count: 2,
    average: 5,
  });
});
