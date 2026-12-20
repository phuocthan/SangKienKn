import type { DatabaseSync } from "node:sqlite";

/**
 * Permanently delete a student account and everything recorded for it
 * (21/12/2026, teacher request). Children go before parents so foreign keys
 * hold; the caller wraps this in a transaction.
 */
export function studentGroupWork(db: DatabaseSync, studentId: string) {
  const count = (sql: string) =>
    Number(db.prepare(sql).get(studentId, studentId, studentId, studentId)?.n ?? 0);
  // Representatives, files, submissions and posts belong to the whole group: deleting the
  // author would remove classmates' work, so the teacher must decide first.
  return count(
    `SELECT
      (SELECT COUNT(*) FROM activity_files WHERE uploaded_by=?) +
      (SELECT COUNT(*) FROM group_submissions WHERE submitted_by=?) +
      (SELECT COUNT(*) FROM group_discussion_posts WHERE author_id=?) +
      (SELECT COUNT(*) FROM activity_groups WHERE representative_id=?) AS n`,
  );
}

const STEPS: [table: string, where: string][] = [
  // Exam runs (Kiểm tra online, Săn thưởng) and what hangs off them.
  ["exam_activity", "run_id IN (SELECT id FROM exam_runs WHERE student_id=$id)"],
  ["exam_tab_events", "run_id IN (SELECT id FROM exam_runs WHERE student_id=$id)"],
  ["run_integrity", "kind='online' AND run_id IN (SELECT id FROM exam_runs WHERE student_id=$id)"],
  ["run_integrity_events", "kind='online' AND run_id IN (SELECT id FROM exam_runs WHERE student_id=$id)"],
  ["run_clients", "kind='online' AND run_id IN (SELECT id FROM exam_runs WHERE student_id=$id)"],
  ["hunt_run_papers", "student_id=$id"],
  ["exam_study_credit", "student_id=$id"],
  ["exam_runs", "student_id=$id"],
  // Thi thử.
  ["mock_exam_answer_events", "run_id IN (SELECT id FROM mock_exam_runs WHERE student_id=$id)"],
  ["run_integrity", "kind='mock' AND run_id IN (SELECT id FROM mock_exam_runs WHERE student_id=$id)"],
  ["run_integrity_events", "kind='mock' AND run_id IN (SELECT id FROM mock_exam_runs WHERE student_id=$id)"],
  ["run_clients", "kind='mock' AND run_id IN (SELECT id FROM mock_exam_runs WHERE student_id=$id)"],
  ["mock_exam_study_credit", "student_id=$id"],
  ["mock_exam_runs", "student_id=$id"],
  // Bài ôn.
  ["review_paper_sessions", "session_id IN (SELECT id FROM review_sessions WHERE student_id=$id)"],
  ["review_session_credit", "session_id IN (SELECT id FROM review_sessions WHERE student_id=$id)"],
  ["study_session_reviews", "review_id IN (SELECT id FROM review_sessions WHERE student_id=$id)"],
  ["review_study_credit", "student_id=$id"],
  ["review_sessions", "student_id=$id"],
  // Luyện tập, giờ học, thưởng.
  ["attempt_question_versions", "attempt_id IN (SELECT id FROM attempts WHERE student_id=$id)"],
  ["attempts", "student_id=$id"],
  ["corrections", "student_id=$id"],
  ["progress", "student_id=$id"],
  ["learning_rewards", "student_id=$id"],
  ["learning_tickets", "student_id=$id"],
  ["study_tab_events", "session_id IN (SELECT session_id FROM study_session_controls WHERE student_id=$id)"],
  ["study_session_controls", "student_id=$id"],
  ["study_session_clients", "student_id=$id"],
  ["study_sessions", "student_id=$id"],
  ["study_daily_time", "student_id=$id"],
  ["weekly_practice_credit", "student_id=$id"],
  ["weekly_practice_members", "student_id=$id"],
  ["weekly_practice_preliminary", "student_id=$id"],
  // Góp ý riêng, nhóm, lớp, tài khoản.
  ["feedback_messages", "thread_id IN (SELECT id FROM feedback_threads WHERE student_id=$id) OR author_id=$id"],
  ["feedback_threads", "student_id=$id"],
  ["activity_group_members", "student_id=$id"],
  ["memberships", "student_id=$id"],
  ["teacher_viewers", "user_id=$id"],
  ["sessions", "user_id=$id"],
  ["user_avatars", "user_id=$id"],
  ["avatar_uploads", "user_id=$id"],
  ["welcome_emails", "user_id=$id"],
  ["users", "id=$id AND role='student'"],
];

export function deleteStudentAccount(db: DatabaseSync, studentId: string) {
  const tables = new Set(
    db
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all()
      .map((row) => String(row.name)),
  );
  let removed = 0;
  for (const [table, where] of STEPS) {
    if (!tables.has(table)) continue;
    removed += Number(
      db
        .prepare(`DELETE FROM ${table} WHERE ${where}`)
        .run({ $id: studentId }).changes,
    );
  }
  return removed;
}
