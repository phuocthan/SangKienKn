import type { Express } from "express";
import type { DatabaseSync } from "node:sqlite";
import { createHash, randomInt, randomUUID } from "node:crypto";
import type { AppRequest, Row } from "./app.js";
import { questionInput } from "../shared/questions.js";
import {
  answerCorrect,
  statementCorrectness,
  validateQuestionAnswer,
  type QuestionAnswer,
  type QuestionKind,
} from "../shared/question-types.js";
import {
  gradeWithPoints,
  parseExamPoints,
  questionPoints,
  type ExamPoints,
} from "../shared/exam-scoring.js";
import { ANSWER_CREDIT_WINDOW_SECONDS } from "../shared/session-policy.js";
import {
  drawPlanError,
  drawnCount,
  kindCounts,
  parseIntegrity,
} from "../shared/exam-integrity.js";
import {
  advanceRun,
  answerFromDisplay,
  createRunIntegrity,
  deleteRunIntegrity,
  examIntegrity,
  fullscreenExits,
  integrityView,
  prepareRunQuestions,
  recordIntegrityEvent,
  recordRunClient,
  runIntegrity,
  saveExamIntegrity,
  studentPaper,
} from "./exam-integrity.js";
import {
  analyzeIntegrity,
  firstAttemptPractice,
  runClientInfo,
  studentHistory,
} from "./integrity-report.js";
import {
  STUDY_DAY_MS,
  studyDate,
  studyDayStart,
} from "../shared/study-statistics.js";

/**
 * Thi thử (mock exams): the teacher uploads a paper like an online exam, each
 * student starts whenever the paper is open, gets their own timer and may
 * retake it. Every attempt is graded on submit and immediately shows the score,
 * the wrong questions, the correct answers and explanations. Stored in its own
 * tables so it never touches official exam runs, rewards or study time.
 */

type Context = {
  now: () => number;
  text: (value: unknown, label: string, max?: number) => string;
  fail: (status: number, message: string) => never;
  teacher: (req: AppRequest) => void;
  student: (req: AppRequest) => void;
  classroom: (req: AppRequest, id: string) => Row;
  /** IP and browser of a request, recorded when a run starts. */
  clientOf?: (req: AppRequest) => { ip: string; userAgent: string };
};
type Snapshot = {
  id: string;
  chapterId: string;
  chapterTitle: string;
  kind?: QuestionKind;
  text: string;
  choices: string[];
  correctIndex: number;
  correctAnswer?: string;
  explanation: string;
  lesson: string;
  topic?: string;
};

const json = <T>(value: unknown): T => JSON.parse(String(value));
const shuffle = <T>(values: T[]) => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
const scoreOf = (correct: number, total: number) =>
  total ? Math.round((correct / total) * 100) / 10 : 0;

export function ensureMockExamSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS mock_exams (
      id TEXT PRIMARY KEY, classroom_id TEXT NOT NULL REFERENCES classrooms(id),
      teacher_id TEXT NOT NULL REFERENCES users(id), title TEXT NOT NULL,
      questions TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL CHECK(duration_minutes BETWEEN 1 AND 180),
      enabled INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL,
      request_id TEXT UNIQUE, fingerprint TEXT
    );
    CREATE TABLE IF NOT EXISTS mock_exam_runs (
      id TEXT PRIMARY KEY, mock_exam_id TEXT NOT NULL REFERENCES mock_exams(id),
      student_id TEXT NOT NULL REFERENCES users(id), classroom_id TEXT NOT NULL REFERENCES classrooms(id),
      questions TEXT NOT NULL, answers TEXT NOT NULL DEFAULT '{}',
      started_at INTEGER NOT NULL, deadline_at INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','submitted')),
      reason TEXT, score REAL, correct_count INTEGER, submitted_at INTEGER,
      request_id TEXT UNIQUE NOT NULL
    );
    CREATE INDEX IF NOT EXISTS mock_exam_class ON mock_exams(classroom_id,created_at);
    CREATE INDEX IF NOT EXISTS mock_exam_run_exam ON mock_exam_runs(mock_exam_id,student_id);
    CREATE UNIQUE INDEX IF NOT EXISTS one_active_mock_run
      ON mock_exam_runs(mock_exam_id,student_id) WHERE status='active';
  `);
  // Points per question kind (JSON). NULL keeps the original equal scoring.
  const add = (table: string, column: string, type: string) => {
    if (
      !db
        .prepare(`PRAGMA table_info(${table})`)
        .all()
        .some((c) => c.name === column)
    )
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  };
  add("mock_exams", "points", "TEXT");
  add("mock_exam_runs", "points", "TEXT");
  add("mock_exam_runs", "points_earned", "REAL");
  add("mock_exam_runs", "points_max", "REAL");
  // Where study time goes: NULL/'questions' = chapter of each answered
  // question, 'none' = not credited, otherwise one chapter id of the class.
  add("mock_exams", "time_credit", "TEXT");
  // When each answer was changed, so study time follows the practice rule.
  db.exec(`
    CREATE TABLE IF NOT EXISTS mock_exam_answer_events (
      run_id TEXT NOT NULL REFERENCES mock_exam_runs(id),
      question_id TEXT NOT NULL, at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS mock_exam_answer_run ON mock_exam_answer_events(run_id,at);
    CREATE TABLE IF NOT EXISTS mock_exam_study_credit (
      run_id TEXT NOT NULL, student_id TEXT NOT NULL REFERENCES users(id),
      chapter_id TEXT NOT NULL REFERENCES chapters(id),
      credited_ms INTEGER NOT NULL CHECK(credited_ms>=0),
      PRIMARY KEY(run_id,chapter_id)
    );
  `);
}

/**
 * Study time for a submitted mock exam, credited like practice (08/12/2026
 * rule): each answer earns the time since the previous answer (or the start),
 * at most ANSWER_CREDIT_WINDOW_SECONDS, plus up to that window after the last
 * answer. Time goes to the chapter of the answered question. A receipt per
 * run/chapter keeps retries from crediting twice.
 */
export function creditMockExamTime(
  db: DatabaseSync,
  run: Record<string, any>,
  end: number,
) {
  if (
    db
      .prepare("SELECT 1 FROM mock_exam_study_credit WHERE run_id=?")
      .get(run.id)
  )
    return;
  const mode = String(
    db
      .prepare("SELECT time_credit FROM mock_exams WHERE id=?")
      .get(run.mock_exam_id)?.time_credit ?? "questions",
  );
  if (mode === "none") return;
  const fixedChapter = mode === "questions" ? "" : mode;
  const questions = new Map(
    json<Snapshot[]>(run.questions).map((q) => [q.id, q.chapterId]),
  );
  const window = ANSWER_CREDIT_WINDOW_SECONDS * 1000;
  const start = Number(run.started_at);
  end = Math.min(end, Number(run.deadline_at));
  const events = db
    .prepare(
      "SELECT question_id,at FROM mock_exam_answer_events WHERE run_id=? AND at>=? AND at<=? ORDER BY at,rowid",
    )
    .all(run.id, start, end);
  const segments: { chapterId: string; from: number; to: number }[] = [];
  let previous = start,
    lastChapter = "";
  for (const event of events) {
    const chapterId =
      fixedChapter || questions.get(String(event.question_id));
    if (!chapterId) continue;
    const at = Number(event.at);
    segments.push({
      chapterId,
      from: Math.max(previous, at - window),
      to: at,
    });
    previous = at;
    lastChapter = chapterId;
  }
  if (lastChapter)
    segments.push({
      chapterId: lastChapter,
      from: previous,
      to: Math.min(end, previous + window),
    });
  const valid = new Set(
    db
      .prepare(
        "SELECT id FROM chapters WHERE classroom_id=? AND id NOT IN (SELECT chapter_id FROM archived_chapters)",
      )
      .all(run.classroom_id)
      .map((ch) => String(ch.id)),
  );
  const totals = new Map<string, number>();
  for (const { chapterId, from, to } of segments) {
    const ms = Math.round(to - from);
    if (ms <= 0 || !valid.has(chapterId)) continue;
    totals.set(chapterId, (totals.get(chapterId) ?? 0) + ms);
    for (let cursor = Math.round(from); cursor < Math.round(to); ) {
      const day = studyDate(cursor),
        next = Math.min(Math.round(to), studyDayStart(day) + STUDY_DAY_MS);
      db.prepare(
        "INSERT INTO study_daily_time VALUES(?,?,?,?) ON CONFLICT(student_id,chapter_id,day) DO UPDATE SET credited_ms=credited_ms+excluded.credited_ms",
      ).run(run.student_id, chapterId, day, next - cursor);
      cursor = next;
    }
  }
  for (const [chapterId, ms] of totals) {
    db.prepare(
      "INSERT INTO mock_exam_study_credit(run_id,student_id,chapter_id,credited_ms) VALUES(?,?,?,?)",
    ).run(run.id, run.student_id, chapterId, ms);
    db.prepare(
      "INSERT INTO progress VALUES(?,?,?) ON CONFLICT(student_id,chapter_id) DO UPDATE SET seconds=seconds+excluded.seconds",
    ).run(run.student_id, chapterId, ms / 1000);
  }
  return totals;
}

export function registerMockExamRoutes(
  app: Express,
  db: DatabaseSync,
  context: Context,
) {
  const { now, text, teacher, student, classroom } = context;
  const fail: Context["fail"] = context.fail;

  function finalize(run: Row, reason: string, timestamp: number) {
    if (run.status !== "active") return;
    const questions = json<Snapshot[]>(run.questions),
      answers = json<Record<string, QuestionAnswer>>(run.answers);
    const correct = questions.filter((q) =>
      answerCorrect(q, answers[q.id]),
    ).length;
    const points = run.points ? json<ExamPoints>(run.points) : null;
    const graded = points
      ? gradeWithPoints(questions, answers, points, (q) => (q as Snapshot).id)
      : null;
    db.exec("BEGIN IMMEDIATE");
    try {
      const updated = db.prepare(
      "UPDATE mock_exam_runs SET status='submitted',reason=?,score=?,correct_count=?,points_earned=?,points_max=?,submitted_at=? WHERE id=? AND status='active'",
    ).run(
      reason,
      graded ? graded.score : scoreOf(correct, questions.length),
      correct,
      graded?.earned ?? null,
      graded?.max ?? null,
      Math.min(timestamp, Number(run.deadline_at)),
      run.id,
    );
      if (updated.changes) creditMockExamTime(db, run, timestamp);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  function sweep(where: string, ...args: (string | number)[]) {
    const timestamp = now();
    for (const run of db
      .prepare(
        `SELECT * FROM mock_exam_runs WHERE status='active' AND deadline_at<=? AND ${where}`,
      )
      .all(timestamp, ...args))
      finalize(run, "deadline", timestamp);
  }
  function ownedExam(req: AppRequest) {
    const exam = db
      .prepare("SELECT * FROM mock_exams WHERE id=?")
      .get(String(req.params.id));
    if (!exam) fail(404, "Không tìm thấy bài thi thử.");
    classroom(req, String(exam.classroom_id));
    return exam;
  }
  // graceMs lets a submit sent right at the deadline keep its last answers.
  function ownedRun(req: AppRequest, graceMs = 0) {
    let run = db
      .prepare("SELECT * FROM mock_exam_runs WHERE id=?")
      .get(String(req.params.id));
    if (!run) fail(404, "Không tìm thấy lượt thi thử.");
    classroom(req, String(run.classroom_id));
    if (req.user!.role !== "teacher" && run.student_id !== req.user!.id)
      fail(403, "Bạn không có quyền xem lượt thi thử này.");
    if (run.status === "active" && Number(run.deadline_at) + graceMs <= now()) {
      finalize(run, "deadline", now());
      run = db.prepare("SELECT * FROM mock_exam_runs WHERE id=?").get(run.id)!;
    }
    return run;
  }
  function viewRun(run: Row) {
    const exam = db
      .prepare("SELECT title FROM mock_exams WHERE id=?")
      .get(run.mock_exam_id);
    const questions = json<Snapshot[]>(run.questions),
      answers = json<Record<string, QuestionAnswer>>(run.answers);
    const submitted = run.status === "submitted";
    const points = run.points ? json<ExamPoints>(run.points) : null;
    const integrity = runIntegrity(db, "mock", String(run.id));
    const paper = submitted
      ? { questions, answers }
      : studentPaper(questions, answers, integrity);
    return {
      integrity: integrityView(db, integrity, String(run.student_id)),
      points,
      id: run.id,
      mockExamId: run.mock_exam_id,
      title: exam?.title ?? "Thi thử",
      status: run.status,
      startedAt: run.started_at,
      deadlineAt: run.deadline_at,
      submittedAt: run.submitted_at ?? null,
      serverNow: now(),
      reason: run.reason ?? null,
      questions: paper.questions.map(
        ({ correctIndex: _c, correctAnswer: _a, explanation: _e, ...q }) => q,
      ),
      answers: paper.answers,
      score: submitted ? Number(run.score) : null,
      correctCount: submitted ? Number(run.correct_count) : null,
      pointsEarned:
        submitted && run.points_earned != null
          ? Number(run.points_earned)
          : null,
      pointsMax:
        submitted && run.points_max != null ? Number(run.points_max) : null,
      ...(submitted
        ? {
            results: questions.map((q) => ({
              questionId: q.id,
              correct: answerCorrect(q, answers[q.id]),
              answered: answers[q.id] !== undefined,
              statementCorrectness:
                answers[q.id] === undefined
                  ? undefined
                  : statementCorrectness(q, answers[q.id]),
              correctIndex: q.correctIndex,
              correctAnswer: q.correctAnswer,
              explanation: q.explanation,
              ...(points
                ? {
                    earned: questionPoints(q, answers[q.id], points),
                    max: points[q.kind ?? "multiple-choice"],
                  }
                : {}),
            })),
          }
        : {}),
    };
  }
  function saveAnswers(run: Row, incoming: unknown) {
    if (incoming === undefined) return;
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming))
      fail(400, "Đáp án không hợp lệ.");
    const questions = json<Snapshot[]>(run.questions),
      answers = json<Record<string, QuestionAnswer>>(run.answers);
    const changed: string[] = [];
    const integrity = runIntegrity(db, "mock", String(run.id));
    for (const [id, shown] of Object.entries(incoming as object)) {
      const index = questions.findIndex((question) => question.id === id);
      if (index < 0) fail(400, "Câu không thuộc đề thi thử.");
      const q = questions[index];
      // Làm từng câu: only the current question can still change.
      if (integrity.sequential && index !== integrity.position) continue;
      const value = answerFromDisplay(q, integrity.orders[id], shown);
      const before = JSON.stringify(answers[id] ?? null);
      if (value === null) delete answers[id];
      else
        try {
          answers[id] = validateQuestionAnswer(q, value, true);
        } catch (error) {
          fail(400, (error as Error).message);
        }
      if (JSON.stringify(answers[id] ?? null) !== before) changed.push(id);
    }
    db.prepare("UPDATE mock_exam_runs SET answers=? WHERE id=?").run(
      JSON.stringify(answers),
      run.id,
    );
    const at = now();
    for (const id of changed)
      db.prepare(
        "INSERT INTO mock_exam_answer_events(run_id,question_id,at) VALUES(?,?,?)",
      ).run(run.id, id, at);
  }

  app.get("/api/classrooms/:id/mock-exams", (req: AppRequest, res) => {
    const c = classroom(req, String(req.params.id));
    const isTeacher = req.user!.role === "teacher";
    sweep("classroom_id=?", String(c.id));
    const exams = db
      .prepare(
        `SELECT * FROM mock_exams WHERE classroom_id=?${isTeacher ? "" : " AND enabled=1"}
        ORDER BY created_at DESC,rowid DESC`,
      )
      .all(c.id);
    res.json({
      serverNow: now(),
      exams: exams.map((e) => {
        const questions = json<Snapshot[]>(e.questions);
        const base = {
          id: e.id,
          title: e.title,
          questionCount: drawnCount(
            examIntegrity(db, "mock", String(e.id)),
            kindCounts(questions),
          ),
          poolCount: questions.length,
          integrity: examIntegrity(db, "mock", String(e.id)),
          durationMinutes: e.duration_minutes,
          enabled: !!e.enabled,
          createdAt: e.created_at,
          chapterTitles: [
            ...new Set(questions.map((q) => q.chapterTitle).filter(Boolean)),
          ],
          points: e.points ? json<ExamPoints>(e.points) : null,
          timeCredit: String(e.time_credit ?? "questions"),
          timeCreditChapterTitle:
            e.time_credit && !["questions", "none"].includes(String(e.time_credit))
              ? (db
                  .prepare("SELECT title FROM chapters WHERE id=?")
                  .get(e.time_credit)?.title ?? null)
              : null,
        };
        if (isTeacher) {
          const stats = db
            .prepare(
              `SELECT COUNT(*) AS attempts,COUNT(DISTINCT student_id) AS students,AVG(score) AS average
              FROM mock_exam_runs WHERE mock_exam_id=? AND status='submitted'`,
            )
            .get(e.id)!;
          return {
            ...base,
            attempts: Number(stats.attempts),
            students: Number(stats.students),
            averageScore:
              stats.average == null
                ? null
                : Math.round(Number(stats.average) * 10) / 10,
          };
        }
        const runs = db
          .prepare(
            "SELECT * FROM mock_exam_runs WHERE mock_exam_id=? AND student_id=? ORDER BY started_at DESC",
          )
          .all(e.id, req.user!.id);
        const active = runs.find((r) => r.status === "active");
        return {
          ...base,
          activeRunId: active ? String(active.id) : null,
          attempts: runs
            .filter((r) => r.status === "submitted")
            .map((r) => ({
              id: r.id,
              score: Number(r.score),
              correctCount: Number(r.correct_count),
              total: json<unknown[]>(r.questions).length,
              pointsEarned:
                r.points_earned == null ? null : Number(r.points_earned),
              pointsMax: r.points_max == null ? null : Number(r.points_max),
              submittedAt: r.submitted_at,
            })),
        };
      }),
    });
  });

  app.post("/api/classrooms/:id/mock-exams", (req: AppRequest, res) => {
    teacher(req);
    const c = classroom(req, String(req.params.id));
    const title = text(req.body?.title, "Tên bài thi thử", 120);
    const durationMinutes = req.body?.durationMinutes ?? 45;
    if (
      !Number.isSafeInteger(durationMinutes) ||
      durationMinutes < 1 ||
      durationMinutes > 180
    )
      fail(400, "Thời gian làm bài cần từ 1 đến 180 phút.");
    const requestId =
      req.body?.requestId === undefined
        ? null
        : text(req.body.requestId, "Mã tạo bài thi thử", 100);
    const fingerprint = createHash("sha256")
      .update(JSON.stringify(req.body))
      .digest("hex");
    if (requestId) {
      const existing = db
        .prepare("SELECT * FROM mock_exams WHERE request_id=?")
        .get(requestId);
      if (existing) {
        if (
          existing.teacher_id !== req.user!.id ||
          existing.classroom_id !== c.id ||
          existing.fingerprint !== fingerprint
        )
          fail(409, "Mã tạo bài thi thử đã dùng cho nội dung khác.");
        return res.json({ id: existing.id });
      }
    }
    const rows = req.body?.questions;
    if (!Array.isArray(rows) || !rows.length || rows.length > 100)
      fail(400, "Đề thi thử cần 1–100 câu hợp lệ.");
    const timeCredit = req.body?.timeCredit ?? "questions";
    if (typeof timeCredit !== "string")
      fail(400, "Chọn cách cộng thời gian làm bài.");
    let points: ExamPoints | null = null;
    if (req.body?.points !== undefined && req.body.points !== null)
      try {
        points = parseExamPoints(req.body.points);
      } catch (error) {
        fail(400, (error as Error).message);
      }
    const chapters = new Map(
      db
        .prepare(
          "SELECT id,title FROM chapters WHERE classroom_id=? AND id NOT IN (SELECT chapter_id FROM archived_chapters)",
        )
        .all(c.id)
        .map((ch) => [String(ch.id), String(ch.title)]),
    );
    const seen = new Set<string>();
    const questions: Snapshot[] = rows.map((row: any) => {
      // chapterId "" = uploaded without choosing a chapter (14/12/2026).
      if (!row || (row.chapterId !== "" && !chapters.has(row.chapterId)))
        fail(403, "Câu tải lên phải thuộc chương của lớp.");
      let content: ReturnType<typeof questionInput>;
      try {
        content = questionInput(row.question);
      } catch (error) {
        fail(
          400,
          error instanceof Error ? error.message : "Câu tải lên không hợp lệ.",
        );
      }
      const key = JSON.stringify([
        row.chapterId,
        content.text.normalize("NFC").toLowerCase().replace(/\s+/g, " "),
      ]);
      if (seen.has(key)) fail(400, "Đề tải lên có câu trùng trong cùng chương.");
      seen.add(key);
      return {
        ...content,
        id: randomUUID(),
        chapterId: row.chapterId,
        chapterTitle: row.chapterId ? chapters.get(row.chapterId)! : "",
      };
    });
    let integrity;
    try {
      integrity = parseIntegrity(req.body?.integrity);
    } catch (error) {
      fail(400, (error as Error).message);
    }
    const drawError = drawPlanError(integrity, kindCounts(questions));
    if (drawError) fail(400, drawError);
    if (!["questions", "none"].includes(timeCredit) && !chapters.has(timeCredit))
      fail(400, "Chọn chương nhận thời gian trong lớp hiện tại.");
    if (
      points &&
      !questions.some((q) => points![q.kind ?? "multiple-choice"] > 0)
    )
      fail(400, "Tổng điểm của đề phải lớn hơn 0.");
    const id = randomUUID();
    db.prepare(
      `INSERT INTO mock_exams(id,classroom_id,teacher_id,title,questions,duration_minutes,enabled,created_at,request_id,fingerprint,points,time_credit)
      VALUES(?,?,?,?,?,?,1,?,?,?,?,?)`,
    ).run(
      id,
      c.id,
      req.user!.id,
      title,
      JSON.stringify(questions),
      durationMinutes,
      now(),
      requestId,
      fingerprint,
      points ? JSON.stringify(points) : null,
      timeCredit,
    );
    saveExamIntegrity(db, "mock", id, integrity);
    res.status(201).json({ id });
  });

  app.post("/api/mock-exams/:id/state", (req: AppRequest, res) => {
    teacher(req);
    const exam = ownedExam(req);
    if (typeof req.body?.enabled !== "boolean")
      fail(400, "Trạng thái không hợp lệ.");
    db.prepare("UPDATE mock_exams SET enabled=? WHERE id=?").run(
      req.body.enabled ? 1 : 0,
      exam.id,
    );
    res.json({ ok: true });
  });

  app.post("/api/mock-exams/:id/delete", (req: AppRequest, res) => {
    teacher(req);
    const exam = ownedExam(req);
    db.exec("BEGIN IMMEDIATE");
    try {
      for (const run of db
        .prepare("SELECT id FROM mock_exam_runs WHERE mock_exam_id=?")
        .all(exam.id)) {
        db.prepare("DELETE FROM mock_exam_answer_events WHERE run_id=?").run(
          run.id,
        );
        deleteRunIntegrity(db, "mock", String(run.id));
      }
      db.prepare("DELETE FROM mock_exam_runs WHERE mock_exam_id=?").run(exam.id);
      db.prepare("DELETE FROM exam_integrity WHERE kind='mock' AND exam_id=?").run(
        exam.id,
      );
      db.prepare("DELETE FROM mock_exams WHERE id=?").run(exam.id);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    res.json({ ok: true });
  });

  app.get("/api/mock-exams/:id/results", (req: AppRequest, res) => {
    teacher(req);
    const exam = ownedExam(req);
    sweep("mock_exam_id=?", String(exam.id));
    const rows = db
      .prepare(
        `SELECT r.*,u.name AS studentName FROM mock_exam_runs r JOIN users u ON u.id=r.student_id
        WHERE r.mock_exam_id=? ORDER BY u.name,r.started_at`,
      )
      .all(exam.id);
    res.json({
      runs: rows.map((r) => ({
        id: r.id,
        studentName: r.studentName,
        status: r.status,
        score: r.status === "submitted" ? Number(r.score) : null,
        correctCount:
          r.status === "submitted" ? Number(r.correct_count) : null,
        total: json<unknown[]>(r.questions).length,
        pointsEarned: r.points_earned == null ? null : Number(r.points_earned),
        pointsMax: r.points_max == null ? null : Number(r.points_max),
        startedAt: r.started_at,
        submittedAt: r.submitted_at ?? null,
      })),
    });
  });

  app.post("/api/mock-exams/:id/start", (req: AppRequest, res) => {
    student(req);
    const exam = ownedExam(req);
    sweep("mock_exam_id=? AND student_id=?", String(exam.id), req.user!.id);
    const active = db
      .prepare(
        "SELECT * FROM mock_exam_runs WHERE mock_exam_id=? AND student_id=? AND status='active'",
      )
      .get(exam.id, req.user!.id);
    if (active) return res.json(viewRun(active));
    if (!exam.enabled) fail(409, "Giáo viên đã đóng bài thi thử này.");
    if (
      db
        .prepare(
          "SELECT 1 FROM exam_runs WHERE student_id=? AND status='active'",
        )
        .get(req.user!.id)
    )
      fail(409, "Bạn đang có bài kiểm tra chính thức; hãy nộp bài đó trước.");
    const requestId = text(req.body?.requestId, "Mã bắt đầu", 100);
    const previous = db
      .prepare("SELECT * FROM mock_exam_runs WHERE request_id=?")
      .get(requestId);
    if (previous) {
      if (previous.student_id !== req.user!.id) fail(409, "Mã đã được dùng.");
      return res.json(viewRun(previous));
    }
    const id = randomUUID(),
      started = now();
    const settings = examIntegrity(db, "mock", String(exam.id));
    const paper = prepareRunQuestions(
      shuffle(json<Snapshot[]>(exam.questions)),
      settings,
    );
    db.prepare(
      `INSERT INTO mock_exam_runs(id,mock_exam_id,student_id,classroom_id,questions,answers,started_at,deadline_at,status,request_id,points)
      VALUES(?,?,?,?,?,'{}',?,?,'active',?,?)`,
    ).run(
      id,
      exam.id,
      req.user!.id,
      exam.classroom_id,
      JSON.stringify(paper.questions),
      started,
      started + Number(exam.duration_minutes) * 60000,
      requestId,
      exam.points ?? null,
    );
    createRunIntegrity(db, "mock", id, settings, paper.orders);
    recordRunClient(
      db,
      "mock",
      id,
      context.clientOf?.(req),
      req.body?.deviceId,
      started,
    );
    res
      .status(201)
      .json(
        viewRun(db.prepare("SELECT * FROM mock_exam_runs WHERE id=?").get(id)!),
      );
  });

  app.get("/api/mock-exam-runs/:id", (req: AppRequest, res) => {
    res.json(viewRun(ownedRun(req)));
  });

  app.post("/api/mock-exam-runs/:id/answers", (req: AppRequest, res) => {
    student(req);
    const run = ownedRun(req);
    if (run.status !== "active") return res.json(viewRun(run));
    saveAnswers(run, req.body?.answers);
    res.json({ ok: true });
  });

  app.post("/api/mock-exam-runs/:id/advance", (req: AppRequest, res) => {
    student(req);
    const run = ownedRun(req);
    if (run.status === "active") {
      saveAnswers(run, req.body?.answers);
      advanceRun(
        db,
        "mock",
        String(run.id),
        Number(req.body?.from),
        json<unknown[]>(run.questions).length,
        now(),
      );
    }
    res.json(
      viewRun(db.prepare("SELECT * FROM mock_exam_runs WHERE id=?").get(run.id)!),
    );
  });

  app.post("/api/mock-exam-runs/:id/fullscreen", (req: AppRequest, res) => {
    student(req);
    const run = ownedRun(req);
    if (run.status === "active")
      recordIntegrityEvent(db, "mock", String(run.id), "fullscreen-exit", null, now());
    res.json({ ok: true });
  });

  app.get("/api/mock-exams/:id/integrity-report", (req: AppRequest, res) => {
    teacher(req);
    const exam = ownedExam(req);
    sweep("mock_exam_id=?", String(exam.id));
    const runs = db
      .prepare(
        `SELECT r.*,u.name AS studentName FROM mock_exam_runs r JOIN users u ON u.id=r.student_id
        WHERE r.mock_exam_id=? AND r.status='submitted' ORDER BY u.name,r.started_at`,
      )
      .all(exam.id);
    const ids = new Set(runs.map((r) => String(r.id)));
    const classroomId = String(exam.classroom_id);
    const report = analyzeIntegrity(
      runs.map((r) => {
        const student = String(r.student_id);
        const questions = json<Snapshot[]>(r.questions),
          answers = json<Record<string, QuestionAnswer>>(r.answers);
        return {
          runId: String(r.id),
          studentId: student,
          studentName: String(r.studentName),
          status: String(r.status),
          reason: r.reason == null ? null : String(r.reason),
          score: r.score == null ? null : Number(r.score),
          correctCount: r.correct_count == null ? null : Number(r.correct_count),
          total: questions.length,
          startedAt: Number(r.started_at),
          submittedAt: r.submitted_at == null ? null : Number(r.submitted_at),
          deadlineAt: Number(r.deadline_at),
          questions: questions.map((q) => ({
            id: q.id,
            text: q.text,
            kind: q.kind,
          })),
          correct: Object.fromEntries(
            questions.map((q) => [q.id, answerCorrect(q, answers[q.id])]),
          ),
          answers,
          answerEvents: db
            .prepare(
              "SELECT question_id,at FROM mock_exam_answer_events WHERE run_id=? ORDER BY at",
            )
            .all(r.id)
            .map((e) => ({ questionId: String(e.question_id), at: Number(e.at) })),
          practice: firstAttemptPractice(
            db,
            student,
            classroomId,
            Number(r.started_at),
          ),
          history: studentHistory(
            db,
            student,
            classroomId,
            ids,
            Number(r.started_at),
          ),
          tabWarnings: 0,
          fullscreenExits: fullscreenExits(db, "mock", String(r.id)),
          leaveTimes: db
            .prepare(
              "SELECT at FROM run_integrity_events WHERE kind='mock' AND run_id=? AND type='fullscreen-exit'",
            )
            .all(r.id)
            .map((e) => Number(e.at)),
          client: runClientInfo(db, "mock", String(r.id)),
        };
      }),
    );
    res.json({
      ...report,
      settings: examIntegrity(db, "mock", String(exam.id)),
    });
  });

  app.post("/api/mock-exam-runs/:id/submit", (req: AppRequest, res) => {
    student(req);
    let run = ownedRun(req, 30000);
    if (run.status === "active") {
      saveAnswers(run, req.body?.answers);
      run = db.prepare("SELECT * FROM mock_exam_runs WHERE id=?").get(run.id)!;
      finalize(
        run,
        Number(run.deadline_at) <= now() ? "deadline" : "submitted",
        now(),
      );
      run = db.prepare("SELECT * FROM mock_exam_runs WHERE id=?").get(run.id)!;
    }
    res.json(viewRun(run));
  });
}
