import type { DatabaseSync } from "node:sqlite";
import { ANSWER_CREDIT_WINDOW_SECONDS } from "../shared/session-policy.js";

// 08/12/2026: practice time only grows the tree while the student is answering.
// An interval is credited up to ANSWER_CREDIT_WINDOW_SECONDS after the latest
// answer (practice, notebook or review) in the same chapter; scrolling or
// clicking without submitting answers keeps the session open but earns nothing.
export function answerBackedEnd(
  db: DatabaseSync,
  studentId: string,
  chapterId: string,
  start: number,
  end: number,
): number {
  if (end <= start) return start;
  // Answers of a review paper that credits one chapter count for that chapter
  // (attempt ids are "review:<session uuid>:<question id>").
  const last = db
    .prepare(
      `SELECT MAX(at) AS at FROM (
        SELECT a.created_at AS at FROM attempts a JOIN questions q ON q.id=a.question_id
        WHERE a.student_id=? AND q.chapter_id=? AND a.created_at<=?
        UNION ALL
        SELECT a.created_at FROM attempts a JOIN review_session_credit k ON k.session_id=substr(a.id,8,36)
        WHERE a.student_id=? AND k.chapter_id=? AND a.id LIKE 'review:%' AND a.created_at<=?
      )`,
    )
    .get(studentId, chapterId, end, studentId, chapterId, end)?.at;
  if (last === null || last === undefined) return start;
  return Math.max(
    start,
    Math.min(end, Number(last) + ANSWER_CREDIT_WINDOW_SECONDS * 1000),
  );
}
