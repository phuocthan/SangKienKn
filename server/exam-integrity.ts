import type { DatabaseSync } from "node:sqlite";
import { randomInt } from "node:crypto";
import {
  NO_INTEGRITY,
  canShuffleChoices,
  kindOf,
  parseIntegrity,
  type ExamIntegrity,
  type RunIntegrityView,
} from "../shared/exam-integrity.js";

// Thi thử ("mock") and Kiểm tra online ("online") share these tables. They have
// no foreign keys so deleting an exam or run never fails on them.
// "online" covers every exam_runs row (Kiểm tra online and Săn thưởng);
// "hunt" only names a chapter's Săn thưởng settings in exam_integrity.
export type IntegrityKind = "mock" | "online" | "hunt";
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
    CREATE TABLE IF NOT EXISTS run_clients (
      kind TEXT NOT NULL, run_id TEXT NOT NULL, ip TEXT NOT NULL,
      user_agent TEXT NOT NULL, device_id TEXT, at INTEGER NOT NULL,
      PRIMARY KEY(kind,run_id)
    );
    -- A drawn hunt run holds only part of its paper; this keeps the whole
    -- paper's fingerprint so another ticket cannot reopen the same paper.
    CREATE TABLE IF NOT EXISTS hunt_run_papers (
      run_id TEXT PRIMARY KEY, chapter_id TEXT NOT NULL,
      student_id TEXT NOT NULL, fingerprint TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS hunt_run_paper_student
      ON hunt_run_papers(chapter_id,student_id);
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

const DEVICE_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** IP, browser and per-browser id of the device that started a run. */
export function recordRunClient(
  db: DatabaseSync,
  kind: IntegrityKind,
  runId: string,
  client: { ip: string; userAgent: string } | undefined,
  deviceId: unknown,
  at: number,
) {
  if (!client) return;
  db.prepare(
    "INSERT OR IGNORE INTO run_clients(kind,run_id,ip,user_agent,device_id,at) VALUES(?,?,?,?,?,?)",
  ).run(
    kind,
    runId,
    client.ip.slice(0, 64),
    client.userAgent.slice(0, 300),
    typeof deviceId === "string" && DEVICE_ID.test(deviceId)
      ? deviceId.toLowerCase()
      : null,
    at,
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
  db.prepare("DELETE FROM run_clients WHERE kind=? AND run_id=?").run(
    kind,
    runId,
  );
  db.prepare("DELETE FROM hunt_run_papers WHERE run_id=?").run(runId);
}

