import type { DatabaseSync } from "node:sqlite";
import { randomInt } from "node:crypto";
import {
  NO_INTEGRITY,
  canShuffleChoices,
  kindOf,
  parseIntegrity,
  type ExamIntegrity,
  type IntegrityFlag,
  type IntegrityReportRow,
  type RunIntegrityView,
} from "../shared/exam-integrity.js";

// Thi thử ("mock") and Kiểm tra online ("online") share these tables. They have
// no foreign keys so deleting an exam or run never fails on them.
export type IntegrityKind = "mock" | "online";
type Row = Record<string, unknown>;
type Question = { id: string; kind?: string; choices: string[] };

export function ensureIntegritySchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS exam_integrity (
      kind TEXT NOT NULL, exam_id TEXT NOT NULL, settings TEXT NOT NULL,
      PRIMARY KEY(kind,exam_id)
    );
    CREATE TABLE IF NOT EXISTS run_integrity (
      kind TEXT NOT NULL, run_id TEXT NOT NULL,
      choice_orders TEXT NOT NULL DEFAULT '{}',
      sequential INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0,
      fullscreen INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(kind,run_id)
    );
    CREATE TABLE IF NOT EXISTS run_integrity_events (
      kind TEXT NOT NULL, run_id TEXT NOT NULL, type TEXT NOT NULL,
      question_id TEXT, at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS run_integrity_event_run
      ON run_integrity_events(kind,run_id,at);
  `);
}

export function examIntegrity(
  db: DatabaseSync,
  kind: IntegrityKind,
  examId: string,
): ExamIntegrity {
  const row = db
    .prepare("SELECT settings FROM exam_integrity WHERE kind=? AND exam_id=?")
    .get(kind, examId);
  if (!row) return { ...NO_INTEGRITY };
  try {
    return parseIntegrity(JSON.parse(String(row.settings)));
  } catch {
    return { ...NO_INTEGRITY };
  }
}

export function saveExamIntegrity(
  db: DatabaseSync,
  kind: IntegrityKind,
  examId: string,
  settings: ExamIntegrity,
) {
  db.prepare(
    `INSERT INTO exam_integrity(kind,exam_id,settings) VALUES(?,?,?)
    ON CONFLICT(kind,exam_id) DO UPDATE SET settings=excluded.settings`,
  ).run(kind, examId, JSON.stringify(settings));
}

function permutation(n: number) {
  const order = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * Cuts an already shuffled paper to the per-student count and picks a choice
 * order per question. The stored run keeps choices in the original order, so
 * grading, answers, exports and explanations ("Chọn B") stay unchanged.
 */
export function prepareRunQuestions<T extends Question>(
  shuffled: T[],
  settings: ExamIntegrity,
) {
  const taken: Record<string, number> = {};
  let questions = settings.drawCounts
    ? shuffled.filter((q) => {
        const kind = kindOf(q),
          limit = settings.drawCounts![kind];
        taken[kind] = (taken[kind] ?? 0) + 1;
        return limit == null || taken[kind] <= limit;
      })
    : shuffled;
  if (settings.drawCount && settings.drawCount < questions.length)
    questions = questions.slice(0, settings.drawCount);
  const orders: Record<string, number[]> = {};
  if (settings.shuffleChoices)
    for (const q of questions)
      if (canShuffleChoices(q)) orders[q.id] = permutation(q.choices.length);
  return { questions, orders };
}

export function createRunIntegrity(
  db: DatabaseSync,
  kind: IntegrityKind,
  runId: string,
  settings: ExamIntegrity,
  orders: Record<string, number[]>,
) {
  if (
    !settings.sequential &&
    !settings.fullscreen &&
    !Object.keys(orders).length
  )
    return;
  db.prepare(
    "INSERT OR IGNORE INTO run_integrity(kind,run_id,choice_orders,sequential,position,fullscreen) VALUES(?,?,?,?,0,?)",
  ).run(
    kind,
    runId,
    JSON.stringify(orders),
    settings.sequential ? 1 : 0,
    settings.fullscreen ? 1 : 0,
  );
}

export type RunIntegrity = {
  orders: Record<string, number[]>;
  sequential: boolean;
  position: number;
  fullscreen: boolean;
};

export function runIntegrity(
  db: DatabaseSync,
  kind: IntegrityKind,
  runId: string,
): RunIntegrity {
  const row = db
    .prepare("SELECT * FROM run_integrity WHERE kind=? AND run_id=?")
    .get(kind, runId);
  if (!row)
    return { orders: {}, sequential: false, position: 0, fullscreen: false };
  return {
    orders: JSON.parse(String(row.choice_orders)),
    sequential: Boolean(row.sequential),
    position: Number(row.position),
    fullscreen: Boolean(row.fullscreen),
  };
}

const validOrder = (order: number[] | undefined, n: number) =>
  Array.isArray(order) && order.length === n;

/** The question as the student sees it during the run. */
export function displayQuestion<T extends Question>(q: T, order?: number[]): T {
  if (!validOrder(order, q.choices.length)) return q;
  return { ...q, choices: order!.map((i) => q.choices[i]) };
}

/** Stored (original) answer → the index the student sees. */
export function answerToDisplay(
  q: Question,
  order: number[] | undefined,
  value: unknown,
) {
  if (!validOrder(order, q.choices.length) || typeof value !== "number")
    return value;
  const shown = order!.indexOf(value);
  return shown < 0 ? value : shown;
}

/** Index the student picked → stored (original) answer. */
export function answerFromDisplay(
  q: Question,
  order: number[] | undefined,
  value: unknown,
) {
  if (
    !validOrder(order, q.choices.length) ||
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0 ||
    value >= order!.length
  )
    return value;
  return order![value];
}

/**
 * Student view of a run's questions and answers. Sequential runs hide the
 * wording of questions not reached yet.
 */
export function studentPaper<T extends Question & { text: string }>(
  questions: T[],
  answers: Record<string, unknown>,
  integrity: RunIntegrity,
) {
  return {
    questions: questions.map((q, i) => {
      const shown = displayQuestion(q, integrity.orders[q.id]);
      return integrity.sequential && i > integrity.position
        ? { ...shown, text: "", choices: shown.choices.map(() => "") }
        : shown;
    }),
    answers: Object.fromEntries(
      Object.entries(answers).map(([id, value]) => {
        const q = questions.find((question) => question.id === id);
        return [id, q ? answerToDisplay(q, integrity.orders[id], value) : value];
      }),
    ),
  };
}

export function integrityView(
  db: DatabaseSync,
  integrity: RunIntegrity,
  studentId: string,
): RunIntegrityView {
  const user = db
    .prepare("SELECT name,email FROM users WHERE id=?")
    .get(studentId);
  return {
    sequential: integrity.sequential,
    position: integrity.position,
    fullscreen: integrity.fullscreen,
    watermark: user ? `${user.name} · ${user.email}` : "",
  };
}

/** Moves a sequential run forward once; `from` makes retries harmless. */
export function advanceRun(
  db: DatabaseSync,
  kind: IntegrityKind,
  runId: string,
  from: number,
  total: number,
  at: number,
) {
  const changed = db
    .prepare(
      "UPDATE run_integrity SET position=position+1 WHERE kind=? AND run_id=? AND sequential=1 AND position=? AND position<?",
    )
    .run(kind, runId, from, total - 1).changes;
  if (changed) recordIntegrityEvent(db, kind, runId, "advance", null, at);
}

export function recordIntegrityEvent(
  db: DatabaseSync,
  kind: IntegrityKind,
  runId: string,
  type: "answer" | "advance" | "fullscreen-exit",
  questionId: string | null,
  at: number,
) {
  db.prepare(
    "INSERT INTO run_integrity_events(kind,run_id,type,question_id,at) VALUES(?,?,?,?,?)",
  ).run(kind, runId, type, questionId, at);
}

export function fullscreenExits(
  db: DatabaseSync,
  kind: IntegrityKind,
  runId: string,
) {
  return Number(
    db
      .prepare(
        "SELECT COUNT(*) n FROM run_integrity_events WHERE kind=? AND run_id=? AND type='fullscreen-exit'",
      )
      .get(kind, runId)?.n ?? 0,
  );
}

export function deleteRunIntegrity(
  db: DatabaseSync,
  kind: IntegrityKind,
  runId: string,
) {
  db.prepare("DELETE FROM run_integrity WHERE kind=? AND run_id=?").run(
    kind,
    runId,
  );
  db.prepare("DELETE FROM run_integrity_events WHERE kind=? AND run_id=?").run(
    kind,
    runId,
  );
}

/** Practice answers of a student in one class: how many, how many right. */
export function practiceRecord(
  db: DatabaseSync,
  studentId: string,
  classroomId: string,
) {
  const row = db
    .prepare(
      `SELECT COUNT(*) n, COALESCE(SUM(a.correct),0) ok FROM attempts a
      JOIN questions q ON q.id=a.question_id JOIN chapters ch ON ch.id=q.chapter_id
      WHERE a.student_id=? AND ch.classroom_id=? AND a.mode='practice'`,
    )
    .get(studentId, classroomId);
  return { answers: Number(row?.n ?? 0), correct: Number(row?.ok ?? 0) };
}

export type IntegrityRunInput = {
  runId: string;
  studentName: string;
  status: string;
  score: number | null;
  correctCount: number | null;
  total: number;
  startedAt: number;
  submittedAt: number | null;
  /** Times of answer changes as {questionId, at}. */
  answerEvents: { questionId: string; at: number }[];
  practice: { answers: number; correct: number };
  tabWarnings: number;
  fullscreenExits: number;
};

const median = (values: number[]) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b),
    mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const minutes = (seconds: number) =>
  seconds < 90
    ? `${Math.round(seconds)} giây`
    : `${Math.round(seconds / 6) / 10} phút`.replace(".", ",");
const percent = (n: number) => `${Math.round(n * 100)}%`;

/**
 * Signals worth a teacher's second look. They are hints, not proof: a strong
 * student can be fast, so the report always shows the numbers behind a flag.
 */
export function analyzeIntegrity(runs: IntegrityRunInput[]) {
  const durations = runs
    .filter((r) => r.status === "submitted" && r.submittedAt != null)
    .map((r) => (Number(r.submittedAt) - r.startedAt) / 1000);
  const classMedian = durations.length >= 3 ? median(durations) : null;
  const rows: IntegrityReportRow[] = runs.map((run) => {
    const flags: IntegrityFlag[] = [];
    let weight = 0;
    const duration =
      run.submittedAt != null ? (run.submittedAt - run.startedAt) / 1000 : null;
    const accuracy =
      run.correctCount != null && run.total
        ? run.correctCount / run.total
        : null;
    const highScore = run.score != null && run.score >= 8;
    if (
      classMedian &&
      duration != null &&
      highScore &&
      duration < classMedian * 0.4
    ) {
      flags.push({
        code: "fast",
        label: `Làm nhanh bất thường: ${minutes(duration)} so với trung vị lớp ${minutes(classMedian)}, đạt ${run.score!.toLocaleString("vi-VN")} điểm`,
      });
      weight += 2;
    }
    const practiceAccuracy = run.practice.answers
      ? run.practice.correct / run.practice.answers
      : null;
    if (
      accuracy != null &&
      practiceAccuracy != null &&
      run.practice.answers >= 20 &&
      accuracy >= 0.7 &&
      accuracy - practiceAccuracy >= 0.35
    ) {
      flags.push({
        code: "gap",
        label: `Điểm vượt xa luyện tập: bài này đúng ${percent(accuracy)}, luyện tập đúng ${percent(practiceAccuracy)} (${run.practice.answers} câu)`,
      });
      weight += 2;
    }
    // First answer of each question, in time order.
    const first = new Map<string, number>();
    for (const e of [...run.answerEvents].sort((a, b) => a.at - b.at))
      if (!first.has(e.questionId)) first.set(e.questionId, e.at);
    const times = [...first.values()].sort((a, b) => a - b);
    const gaps = times.map((t, i) => (t - (i ? times[i - 1] : run.startedAt)) / 1000);
    const medianGap = median(gaps);
    if (medianGap != null && gaps.length >= 5 && medianGap < 6 && accuracy != null && accuracy >= 0.7) {
      flags.push({
        code: "quick",
        label: `Trả lời rất nhanh mà vẫn đúng nhiều: khoảng ${Math.round(medianGap)} giây/câu`,
      });
      weight += 2;
    }
    if (gaps.length >= 8 && medianGap != null && medianGap >= 15) {
      const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      const sd = Math.sqrt(
        gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length,
      );
      if (sd / mean < 0.3) {
        flags.push({
          code: "steady",
          label: `Nhịp trả lời đều bất thường: câu dễ hay khó đều khoảng ${Math.round(mean)} giây`,
        });
        weight += 1;
      }
    }
    for (let i = 0; i < times.length; i++) {
      const pause = (times[i] - (i ? times[i - 1] : run.startedAt)) / 1000;
      if (pause < 90) continue;
      let burst = 1;
      while (i + burst < times.length && times[i + burst] - times[i] <= 30000)
        burst++;
      if (burst >= 5) {
        flags.push({
          code: "burst",
          label: `Dừng ${minutes(pause)} rồi điền liền ${burst} câu trong 30 giây`,
        });
        weight += 2;
        break;
      }
    }
    if (run.tabWarnings > 0) {
      flags.push({ code: "tabs", label: `Rời tab ${run.tabWarnings} lần` });
      weight += 1;
    }
    if (run.fullscreenExits > 0) {
      flags.push({
        code: "fullscreen",
        label: `Thoát toàn màn hình ${run.fullscreenExits} lần`,
      });
      weight += 1;
    }
    return {
      runId: run.runId,
      studentName: run.studentName,
      status: run.status,
      score: run.score,
      correctCount: run.correctCount,
      total: run.total,
      durationSeconds: duration == null ? null : Math.round(duration),
      medianAnswerSeconds: medianGap == null ? null : Math.round(medianGap),
      practiceAnswers: run.practice.answers,
      practiceAccuracy,
      tabWarnings: run.tabWarnings,
      fullscreenExits: run.fullscreenExits,
      level: weight >= 3 ? "high" : weight >= 1 ? "watch" : "ok",
      flags,
    };
  });
  const rank = { high: 0, watch: 1, ok: 2 } as const;
  rows.sort(
    (a, b) =>
      rank[a.level] - rank[b.level] ||
      b.flags.length - a.flags.length ||
      a.studentName.localeCompare(b.studentName, "vi"),
  );
  return {
    classMedianSeconds: classMedian == null ? null : Math.round(classMedian),
    rows,
  };
}
