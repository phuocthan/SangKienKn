import { updateQuestionSources } from "./question-updates.js";
import { rankClassHonors } from "../shared/class-honors.js";
import { deleteStudentAccount, studentGroupWork } from "./student-deletion.js";
import {
  questionMistakes,
  mistakeWorkbook,
  mistakeDocument,
} from "./question-mistakes.js";
import {
  answerComplete,
  answerCorrect,
  statementCorrectness,
  storedAnswer,
  validateQuestionAnswer,
  type AnswerQuestion,
  type QuestionAnswer,
} from "../shared/question-types.js";
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import type { DatabaseSync } from "node:sqlite";
import { createHash, randomUUID, randomBytes, randomInt } from "node:crypto";
import { hashPassword, verifyPassword } from "./db.js";
import {
  ClassManagementError,
  practiceAllowed,
  requirePractice,
  chapterPolicy,
  guardStudy,
  terminateStudy,
  expireStudySessions,
} from "./class-management.js";
import {
  questionInput,
  questionContentKey,
  type QuestionInput,
} from "../shared/questions.js";
import { sampleByTopic } from "../shared/question-topics.js";
import { matchingLessonTitle } from "../shared/lesson-titles.js";
import { isGroupUploadPath, registerGroupRoutes } from "./group-activities.js";
import {
  grantLearningMilestones,
  learningAnswersLocked,
  registerLearningRoutes,
} from "./learning.js";
import { findAvatar, avatarCollectionsFor } from "../shared/avatars.js";
import { registerAvatarUploads } from "./avatar-uploads.js";
import { studentLevel, levelStepSeconds } from "../shared/student-levels.js";
import {
  classroomLevelMinutes,
  chapterLevelMinutes,
} from "./level-settings.js";
import { enqueueWelcome } from "./welcome-email.js";
import {
  chapterLessons,
  addLesson,
  archiveLesson,
  lessonIsArchived,
  resolveQuestionLesson,
  LessonError,
} from "./lesson-catalog.js";
import { loginEmail } from "../shared/login-email.js";
import {
  startWeeklyPractice,
  sweepWeeklyPractice,
  saveWeeklyMinimum,
  weeklyPracticeReport,
} from "./weekly-practice.js";
import { registerFeedbackRoutes } from "./feedback.js";
import { registerMockExamRoutes } from "./mock-exams.js";
import { archiveChapter, chapterIsArchived } from "./chapter-archive.js";
import { activeChapterIds } from "./chapter-order.js";
import {
  creditStudyInterval,
  startStudyHistory,
  studentStudyStatistics,
  classroomStudyStatistics,
  studyRangeReport,
} from "./study-history.js";
import { answerBackedEnd } from "./answer-credit.js";
import {
  clientIp,
  recordSessionClient,
  sessionClientReport,
  SESSION_CLIENT_RETENTION_MS,
} from "./session-clients.js";
import {
  studyDate,
  validStudyDate,
  type StudyPeriod,
} from "../shared/study-statistics.js";

export type Row = Record<string, any>;
export type AppRequest = Request & { user?: Row; tokenHash?: string };
const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export const treeLevel = (seconds: number) => studentLevel(seconds).level;

class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function fail(status: number, message: string): never {
  throw new ApiError(status, message);
}
function text(value: unknown, label: string, max = 200) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    fail(400, `${label} không hợp lệ (tối đa ${max} ký tự).`);
  return (value as string).trim();
}
function password(value: unknown) {
  if (typeof value !== "string" || value.length < 8 || value.length > 128)
    fail(400, "Mật khẩu phải có từ 8 đến 128 ký tự.");
  return value as string;
}

export function createApp(
  db: DatabaseSync,
  options: {
    now?: () => number;
    production?: boolean;
    demo?: boolean;
    quickLogin?: boolean;
    welcomeEmail?: boolean;
    // Tests of session mechanics may turn off the answer-backed credit rule.
    answerBackedStudy?: boolean;
  } = {},
) {
  const now = options.now ?? Date.now;
  const creditedEnd = (
    studentId: string,
    chapterId: string,
    start: number,
    end: number,
  ) =>
    options.answerBackedStudy === false
      ? end
      : answerBackedEnd(db, studentId, chapterId, start, end);
  startStudyHistory(db, now());
  startWeeklyPractice(db, now());
  // Runs inside creditStudyInterval's transaction: time of a study session
  // opened for a review is also kept per review for the statistics.
  const recordReviewCredit = (
    studySessionId: string,
    studentId: string,
    chapterId: string,
    ms: number,
    at: number,
  ) => {
    if (ms <= 0) return;
    const link = db
      .prepare(
        "SELECT review_id FROM study_session_reviews WHERE study_session_id=?",
      )
      .get(studySessionId);
    if (!link) return;
    db.prepare(
      `INSERT INTO review_study_credit VALUES(?,?,?,?,?) ON CONFLICT(review_id,chapter_id)
      DO UPDATE SET credited_ms=credited_ms+excluded.credited_ms,updated_at=excluded.updated_at`,
    ).run(link.review_id, studentId, chapterId, Math.round(ms), at);
  };
  const publicUser = (u: Row) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    role: db.prepare("SELECT 1 FROM teacher_viewers WHERE user_id=?").get(u.id)
      ? "teacher"
      : u.role,
    readOnly: !!db
      .prepare("SELECT 1 FROM teacher_viewers WHERE user_id=?")
      .get(u.id),
    mustChange: !!u.must_change,
    uploadedAvatarId:
      db.prepare("SELECT id FROM avatar_uploads WHERE user_id=?").get(u.id)
        ?.id ?? null,
    avatarId:
      db
        .prepare("SELECT avatar_id FROM user_avatars WHERE user_id = ?")
        .get(u.id)?.avatar_id ?? null,
  });
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "DENY");
    next();
  });
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use("/api/chapters/:id/questions/import", express.json({ limit: "1mb" }));
  app.use("/api/chapters/:id/questions/delete", express.json({ limit: "1mb" }));
  app.use("/api/chapters/:id/hunt-access", express.json({ limit: "12mb" }));
  app.use("/api/classrooms/:id/exams", express.json({ limit: "4mb" }));
  app.use("/api/classrooms/:id/review-papers", express.json({ limit: "4mb" }));
  app.use(express.json({ limit: "100kb" }));
  app.use("/api", (req, _res, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      if (
        !req.is("application/json") &&
        !(
          req.method === "POST" &&
          (isGroupUploadPath(req.path) || req.path === "/auth/avatar/upload") &&
          req.is("multipart/form-data")
        )
      )
        return next(
          new ApiError(
            415,
            "Yêu cầu phải dùng JSON hoặc file tại chức năng hỗ trợ.",
          ),
        );
      if (req.headers["sec-fetch-site"] === "cross-site")
        return next(new ApiError(403, "Yêu cầu khác nguồn bị từ chối."));
      if (req.headers.origin) {
        let host: string;
        try {
          host = new URL(req.headers.origin).host;
        } catch {
          return next(new ApiError(403, "Nguồn yêu cầu không hợp lệ."));
        }
        if (host !== req.headers.host)
          return next(new ApiError(403, "Yêu cầu khác nguồn bị từ chối."));
      }
    }
    next();
  });
  function allowQuickLogin(req: Request) {
    const loopback = (value: string | undefined) =>
      ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(value ?? "");
    return (
      !!options.quickLogin &&
      !options.production &&
      loopback(req.ip) &&
      ["localhost", "127.0.0.1", "[::1]", "::1"].includes(req.hostname)
    );
  }
  function defaultAccount(role: "teacher" | "student") {
    return db
      .prepare("SELECT * FROM users WHERE role = ? ORDER BY rowid LIMIT 1")
      .get(role) as Row | undefined;
  }
  app.get("/api/health", (req, res) => {
    db.prepare("SELECT 1").get();
    const quickLogin = allowQuickLogin(req);
    const quickAccounts = quickLogin
      ? (["teacher", "student"] as const).flatMap((role) => {
          const user = defaultAccount(role);
          return user ? [{ role, name: user.name }] : [];
        })
      : [];
    res.json({
      ok: true,
      demo: !!options.demo,
      quickLogin,
      quickAccounts,
      questionTypes: true,
      studyIdleSeconds: 120,
      studyExitMode: "home",
      notebookWrongHistory: true,
      notebookQuestionEditing: true,
    });
  });

  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: !!options.production,
    path: "/",
    maxAge: 7 * 86400000,
  };
  function issueSession(user: Row, res: Response) {
    const token = randomBytes(32).toString("hex");
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now());
    db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(
      tokenHash(token),
      user.id,
      now() + 7 * 86400000,
    );
    res.cookie("greenedu_session", token, cookieOptions).json(publicUser(user));
  }
  app.post("/api/auth/quick-login", (req, res) => {
    if (!allowQuickLogin(req))
      fail(404, "Đăng nhập nhanh chưa được bật tại địa chỉ này.");
    const role = req.body?.role;
    if (role !== "teacher" && role !== "student")
      fail(400, "Chọn tài khoản giáo viên hoặc học sinh.");
    const user = defaultAccount(role);
    if (!user)
      fail(
        404,
        role === "teacher"
          ? "Chưa có tài khoản giáo viên trong database."
          : "Chưa có tài khoản học sinh trong database.",
      );
    issueSession(user, res);
  });
  const loginAttempts = new Map<string, { count: number; until: number }>();
  app.post("/api/auth/login", (req, res) => {
    const email = text(
      loginEmail(text(req.body?.email, "Email", 254)),
      "Email",
      254,
    ).toLowerCase();
    const pw = password(req.body?.password);
    const key = req.ip ?? "unknown";
    if (loginAttempts.size > 1000)
      for (const [k, v] of loginAttempts)
        if (v.until <= now()) loginAttempts.delete(k);
    let attempt = loginAttempts.get(key);
    if (!attempt || attempt.until <= now()) {
      attempt = { count: 0, until: now() + 15 * 60000 };
      loginAttempts.set(key, attempt);
    }
    if (attempt.count >= 20)
      fail(429, "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 15 phút.");
    const user = db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(email) as Row | undefined;
    if (!user || !verifyPassword(pw, user.password)) {
      attempt.count++;
      fail(401, "Email hoặc mật khẩu chưa đúng.");
    }
    loginAttempts.delete(key);
    issueSession(user, res);
  });
  app.use("/api", (req: AppRequest, _res, next) => {
    const token = req.headers.cookie
      ?.split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith("greenedu_session="))
      ?.split("=")[1];
    if (token) {
      req.tokenHash = tokenHash(token);
      req.user = db
        .prepare(
          "SELECT u.* FROM users u JOIN sessions s ON s.user_id = u.id WHERE s.token_hash = ? AND s.expires_at > ?",
        )
        .get(req.tokenHash, now()) as Row | undefined;
    }
    if (!req.user)
      return next(new ApiError(401, "Vui lòng đăng nhập để tiếp tục."));
    const viewer = db
      .prepare("SELECT teacher_id FROM teacher_viewers WHERE user_id=?")
      .get(req.user.id);
    if (viewer) {
      if (
        !db
          .prepare("SELECT 1 FROM users WHERE id=? AND role='teacher'")
          .get(viewer.teacher_id)
      )
        return next(
          new ApiError(
            403,
            "Quyền xem của tài khoản chưa có giáo viên phụ trách hợp lệ.",
          ),
        );
      if (
        !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
        !["/auth/logout", "/auth/password"].includes(req.path)
      )
        return next(
          new ApiError(
            403,
            "Tài khoản này chỉ có quyền xem, không được chỉnh sửa dữ liệu.",
          ),
        );
      // Auth/profile retain the real identity. Resource reads use the owner's
      // existing scope checks; all resource writes have already been denied.
      req.user = {
        ...req.user,
        role: "teacher",
        readOnly: true,
        ...(!req.path.startsWith("/auth/") ? { id: viewer.teacher_id } : {}),
      };
    }
    expireStudySessions(db, now());
    sweepWeeklyPractice(db, now());
    if (
      req.user.must_change &&
      !["/auth/me", "/auth/password", "/auth/logout"].includes(req.path)
    )
      return next(
        new ApiError(403, "Bạn cần đổi mật khẩu trước khi tiếp tục."),
      );
    next();
  });
  app.get("/api/auth/me", (req: AppRequest, res) =>
    res.json(publicUser(req.user!)),
  );
  app.post("/api/auth/avatar", (req: AppRequest, res) => {
    const avatarId = req.body?.avatarId;
    const avatar = findAvatar(avatarId);
    if (
      avatar &&
      !avatarCollectionsFor(req.user!.role).includes(avatar.collection)
    )
      fail(403, "Học sinh không được chọn avatar giáo viên.");
    if (
      avatarId !== null &&
      !avatar &&
      !(
        typeof avatarId === "string" &&
        db
          .prepare("SELECT 1 FROM avatar_uploads WHERE id=? AND user_id=?")
          .get(avatarId, req.user!.id)
      )
    )
      fail(400, "Vui lòng chọn avatar trong bộ sưu tập.");
    if (avatarId === null) {
      db.prepare("DELETE FROM user_avatars WHERE user_id = ?").run(
        req.user!.id,
      );
    } else {
      db.prepare(
        "INSERT INTO user_avatars (user_id,avatar_id) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET avatar_id = excluded.avatar_id",
      ).run(req.user!.id, avatarId);
    }
    res.json(publicUser(req.user!));
  });
  registerAvatarUploads(app, db, publicUser, fail);
  app.post("/api/auth/logout", (req: AppRequest, res) => {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(req.tokenHash!);
    db.prepare("DELETE FROM study_sessions WHERE student_id = ?").run(
      req.user!.id,
    );
    res
      .clearCookie("greenedu_session", { ...cookieOptions, maxAge: undefined })
      .json({ ok: true });
  });
  app.post("/api/auth/password", (req: AppRequest, res) => {
    const old = password(req.body?.currentPassword),
      next = password(req.body?.newPassword);
    if (!verifyPassword(old, req.user!.password))
      fail(400, "Mật khẩu hiện tại chưa đúng.");
    if (old === next) fail(400, "Hãy chọn mật khẩu khác mật khẩu hiện tại.");
    db.prepare(
      "UPDATE users SET password = ?, must_change = 0 WHERE id = ?",
    ).run(hashPassword(next), req.user!.id);
    db.prepare(
      "DELETE FROM sessions WHERE user_id = ? AND token_hash != ?",
    ).run(req.user!.id, req.tokenHash!);
    res.json(publicUser({ ...req.user!, must_change: 0 }));
  });

  function teacher(req: AppRequest) {
    if (req.user!.role !== "teacher")
      fail(403, "Chỉ giáo viên được thực hiện thao tác này.");
  }
  function student(req: AppRequest) {
    if (req.user!.role !== "student")
      fail(403, "Chỉ học sinh được thực hiện thao tác này.");
  }
  function admin(req: AppRequest) {
    if (req.user!.role !== "admin")
      fail(403, "Chỉ Admin được quản lý tài khoản toàn trường.");
  }
  app.get("/api/accounts", (req: AppRequest, res) => {
    admin(req);
    res.json(
      db
        .prepare(
          `SELECT u.id,u.name,u.email,u.role,u.must_change,
      (SELECT COUNT(*) FROM memberships m WHERE m.student_id = u.id) AS classCount
      FROM users u ORDER BY u.rowid DESC`,
        )
        .all()
        .map((u) => ({ ...publicUser(u), classCount: u.classCount })),
    );
  });
  app.get("/api/accounts/classrooms", (req: AppRequest, res) => {
    admin(req);
    res.json(
      db
        .prepare(
          `SELECT c.id,c.name,c.subject,u.name AS teacherName
      FROM classrooms c JOIN users u ON u.id = c.teacher_id WHERE c.id NOT IN (SELECT classroom_id FROM archived_classrooms) ORDER BY c.name`,
        )
        .all(),
    );
  });
  app.post("/api/accounts", (req: AppRequest, res) => {
    admin(req);
    const role = req.body?.role;
    if (!["teacher", "student"].includes(role))
      fail(400, "Chọn vai trò giáo viên hoặc học sinh.");
    const email = text(req.body?.email, "Email", 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      fail(400, "Email không hợp lệ.");
    const name = text(req.body?.name, "Họ tên", 100),
      pw = password(req.body?.password);
    if (db.prepare("SELECT id FROM users WHERE email = ?").get(email))
      fail(409, "Email đã tồn tại. Hãy dùng email khác.");
    const classId = req.body?.classroomId;
    if (
      classId &&
      (role !== "student" ||
        typeof classId !== "string" ||
        !db
          .prepare(
            "SELECT id FROM classrooms WHERE id = ? AND id NOT IN (SELECT classroom_id FROM archived_classrooms)",
          )
          .get(classId))
    )
      fail(400, "Lớp học không hợp lệ; chỉ học sinh được thêm vào lớp.");
    const id = randomUUID();
    db.exec("BEGIN");
    try {
      db.prepare("INSERT INTO users VALUES (?,?,?,?,?,1)").run(
        id,
        email,
        name,
        hashPassword(pw),
        role,
      );
      if (classId)
        db.prepare("INSERT INTO memberships VALUES (?,?)").run(classId, id);
      if (options.welcomeEmail) enqueueWelcome(db, id, now());
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    res.status(201).json({ id, name, email, role, mustChange: true });
  });
  app.post("/api/accounts/:id/password", (req: AppRequest, res) => {
    admin(req);
    const id = String(req.params.id);
    const target = db.prepare("SELECT role FROM users WHERE id = ?").get(id);
    if (!target) fail(404, "Không tìm thấy tài khoản.");
    if (target.role === "admin")
      fail(403, "Admin đổi mật khẩu cá nhân trong phần Tài khoản.");
    const pw = password(req.body?.password);
    db.prepare(
      "UPDATE users SET password = ?, must_change = 1 WHERE id = ?",
    ).run(hashPassword(pw), id);
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
    db.prepare("DELETE FROM study_sessions WHERE student_id = ?").run(id);
    res.json({ ok: true });
  });
  function classroom(req: AppRequest, id: string) {
    const row = db.prepare("SELECT * FROM classrooms WHERE id = ?").get(id) as
      Row | undefined;
    if (
      !row ||
      db
        .prepare("SELECT 1 FROM archived_classrooms WHERE classroom_id=?")
        .get(id)
    )
      fail(404, "Không tìm thấy lớp học.");
    if (
      req.user!.role === "teacher"
        ? row.teacher_id !== req.user!.id
        : !db
            .prepare(
              "SELECT 1 FROM memberships WHERE classroom_id = ? AND student_id = ?",
            )
            .get(id, req.user!.id)
    )
      fail(403, "Bạn không có quyền truy cập lớp học này.");
    return row;
  }
  function chapter(req: AppRequest, id: string, historical = false) {
    const row = db.prepare("SELECT * FROM chapters WHERE id = ?").get(id) as
      Row | undefined;
    if (!row) fail(404, "Không tìm thấy chương.");
    classroom(req, row.classroom_id);
    if (!historical && chapterIsArchived(db, id))
      fail(409, "Chương đã được xóa khỏi danh sách đang dùng.");
    return row;
  }
  function summary(chapterId: string, userId: string) {
    const seconds = Math.floor(
      Number(
        (
          db
            .prepare(
              "SELECT seconds FROM progress WHERE chapter_id = ? AND student_id = ?",
            )
            .get(chapterId, userId) as Row | undefined
        )?.seconds ?? 0,
      ),
    );
    const a = db
      .prepare(
        `SELECT COUNT(*) AS total, COALESCE(SUM(a.correct),0) AS correct FROM attempts a JOIN questions q ON q.id = a.question_id WHERE q.chapter_id = ? AND a.student_id = ?`,
      )
      .get(chapterId, userId) as Row;
    const c = db
      .prepare(
        "SELECT COUNT(*) AS count FROM corrections c JOIN questions q ON q.id = c.question_id WHERE q.chapter_id = ? AND c.student_id = ? AND c.resolved = 0",
      )
      .get(chapterId, userId) as Row;
    return {
      seconds,
      levelMinutes: chapterLevelMinutes(db, chapterId),
      level: studentLevel(seconds, chapterLevelMinutes(db, chapterId)).level,
      total: Number(a.total),
      correct: Number(a.correct),
      openCorrections: Number(c.count),
    };
  }
  app.get("/api/classrooms", (req: AppRequest, res) => {
    const rows = db
      .prepare(
        req.user!.role === "teacher"
          ? "SELECT c.*, u.name AS teacherName FROM classrooms c JOIN users u ON u.id = c.teacher_id WHERE c.teacher_id = ? AND c.id NOT IN (SELECT classroom_id FROM archived_classrooms) ORDER BY c.rowid"
          : "SELECT c.*, u.name AS teacherName FROM classrooms c JOIN users u ON u.id = c.teacher_id JOIN memberships m ON m.classroom_id = c.id WHERE m.student_id = ? AND c.id NOT IN (SELECT classroom_id FROM archived_classrooms) ORDER BY c.rowid",
      )
      .all(req.user!.id) as Row[];
    res.json(
      rows.map((c) => ({
        id: c.id,
        name: c.name,
        subject: c.subject,
        grade: c.grade,
        teacherName: c.teacherName,
        canManageClass: req.user!.role === "teacher" && !req.user!.readOnly,
        ...(req.user!.role === "student"
          ? {
              studyWeek: studentStudyStatistics(
                db,
                c.id,
                req.user!.id,
                "week",
                studyDate(now()),
              ).summaries.week,
            }
          : {}),
        levelMinutes: classroomLevelMinutes(db, c.id),
        studentLevel:
          req.user!.role === "student"
            ? studentLevel(
                Number(
                  db
                    .prepare(
                      "SELECT COALESCE(SUM(CAST(p.seconds AS INTEGER)),0) AS seconds FROM progress p JOIN chapters ch ON ch.id=p.chapter_id WHERE p.student_id=? AND ch.classroom_id=?",
                    )
                    .get(req.user!.id, c.id)!.seconds,
                ),
                classroomLevelMinutes(db, c.id),
              )
            : null,
        studentCount: (
          db
            .prepare(
              "SELECT COUNT(*) AS count FROM memberships WHERE classroom_id = ?",
            )
            .get(c.id) as Row
        ).count,
        chapters: (
          db
            .prepare(
              "SELECT ch.id,ch.title FROM chapters ch JOIN chapter_display_order o ON o.chapter_id=ch.id WHERE ch.classroom_id = ? AND ch.id NOT IN (SELECT chapter_id FROM archived_chapters) ORDER BY o.position,ch.rowid",
            )
            .all(c.id) as Row[]
        ).map((ch) => ({
          ...ch,
          lessons: chapterLessons(db, ch.id),
          canManageLessons: req.user!.role === "teacher" && !req.user!.readOnly,
          canDeleteChapter: req.user!.role === "teacher" && !req.user!.readOnly,
          canReorderChapter:
            req.user!.role === "teacher" && !req.user!.readOnly,
          practiceAllowed: practiceAllowed(db, String(ch.id)),
          canDeleteQuestions:
            req.user!.role === "teacher" && !req.user!.readOnly,
          canExportMistakeReport: req.user!.role === "teacher",
          canTagQuestions: true,
          questionCount: (
            db
              .prepare(
                "SELECT COUNT(*) AS count FROM questions WHERE chapter_id = ? AND active = 1 AND is_current = 1",
              )
              .get(ch.id) as Row
          ).count,
          ...summary(ch.id, req.user!.id),
        })),
      })),
    );
  });
  app.post("/api/classrooms", (req: AppRequest, res) => {
    teacher(req);
    const source = req.body?.sourceClassroomId
      ? classroom(req, text(req.body.sourceClassroomId, "Lớp nguồn", 100))
      : null;
    const name = text(req.body?.name, "Tên lớp", 80),
      subject = text(req.body?.subject, "Môn học", 80),
      grade = source
        ? String(source.grade)
        : text(req.body?.grade, "Khối lớp", 20);
    const id = randomUUID();
    const key = (value: string) =>
      value
        .normalize("NFC")
        .trim()
        .replace(/\s+/g, " ")
        .toLocaleLowerCase("vi");
    // Keep existing classes intact; serialize the check/insert across DB writers.
    db.exec("BEGIN IMMEDIATE");
    try {
      const existing = db
        .prepare(
          "SELECT name,subject,grade FROM classrooms WHERE teacher_id = ? AND id NOT IN (SELECT classroom_id FROM archived_classrooms)",
        )
        .all(req.user!.id);
      if (
        existing.some(
          (c) =>
            key(String(c.name)) === key(name) &&
            key(String(c.subject)) === key(subject) &&
            key(String(c.grade)) === key(grade),
        )
      )
        fail(
          409,
          "Lớp học đã tồn tại với cùng tên, môn học và khối. Hãy chọn lớp có sẵn.",
        );
      db.prepare("INSERT INTO classrooms VALUES (?,?,?,?,?)").run(
        id,
        name,
        subject,
        grade,
        req.user!.id,
      );
      if (source)
        db.prepare(
          "INSERT INTO memberships(classroom_id,student_id) SELECT ?,student_id FROM memberships WHERE classroom_id=?",
        ).run(id, source.id);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    res.status(201).json({ id });
  });
  app.post("/api/classrooms/:id/delete", (req: AppRequest, res) => {
    teacher(req);
    const c = classroom(req, String(req.params.id));
    if (req.body?.confirmName !== c.name)
      fail(400, "Nhập đúng tên lớp để xác nhận xóa.");
    if (
      db
        .prepare(
          "SELECT 1 FROM exam_runs WHERE classroom_id=? AND status='active'",
        )
        .get(c.id)
    )
      fail(409, "Hãy đóng các bài kiểm tra đang làm trước khi xóa lớp.");
    db.exec("BEGIN IMMEDIATE");
    try {
      // Logical deletion keeps dependent learning records and uploaded files safe.
      db.prepare("INSERT INTO archived_classrooms VALUES(?,?)").run(
        c.id,
        now(),
      );
      db.prepare(
        "UPDATE exam_definitions SET enabled=0 WHERE classroom_id=?",
      ).run(c.id);
      db.prepare(
        "UPDATE study_session_controls SET closed_reason='class-deleted' WHERE closed_reason IS NULL AND chapter_id IN (SELECT id FROM chapters WHERE classroom_id=?)",
      ).run(c.id);
      db.prepare(
        "DELETE FROM study_sessions WHERE chapter_id IN (SELECT id FROM chapters WHERE classroom_id=?)",
      ).run(c.id);
      db.prepare("DELETE FROM memberships WHERE classroom_id=?").run(c.id);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    res.json({ ok: true });
  });
  app.get("/api/chapters/:id", (req: AppRequest, res) => {
    const ch = chapter(req, String(req.params.id), true);
    res.json({
      id: ch.id,
      title: ch.title,
      lessons: chapterLessons(db, ch.id),
      questionCount: Number(
        db
          .prepare(
            "SELECT COUNT(*) AS n FROM questions WHERE chapter_id=? AND active=1 AND is_current=1",
          )
          .get(ch.id)!.n,
      ),
      ...summary(ch.id, req.user!.id),
    });
  });
  app.post("/api/chapters/:id/lessons", (req: AppRequest, res) => {
    teacher(req);
    const ch = chapter(req, String(req.params.id));
    try {
      res
        .status(201)
        .json(
          addLesson(db, String(ch.id), text(req.body?.title, "Tên bài", 120)),
        );
    } catch (error) {
      if (error instanceof LessonError) fail(error.status, error.message);
      throw error;
    }
  });
  app.post("/api/chapters/:id/lessons/delete", (req: AppRequest, res) => {
    teacher(req);
    const ch = chapter(req, String(req.params.id));
    try {
      res.json(
        archiveLesson(
          db,
          String(ch.id),
          text(req.body?.title, "Tên bài", 120),
          req.user!.id,
          now(),
        ),
      );
    } catch (error) {
      if (error instanceof LessonError) fail(error.status, error.message);
      throw error;
    }
  });
  app.post("/api/chapters/:id/delete", (req: AppRequest, res) => {
    teacher(req);
    const ch = chapter(req, String(req.params.id), true);
    if (req.body?.confirm !== true) fail(400, "Vui lòng xác nhận xóa chương.");
    res.json(archiveChapter(db, ch.id, req.user!.id, now()));
  });
  app.post("/api/classrooms/:id/chapters/order", (req: AppRequest, res) => {
    teacher(req);
    const classId = String(req.params.id);
    classroom(req, classId);
    const ids: unknown = req.body?.chapterIds;
    if (
      !Array.isArray(ids) ||
      ids.some((id) => typeof id !== "string") ||
      new Set(ids).size !== ids.length
    )
      fail(400, "Danh sách thứ tự chương không hợp lệ.");
    db.exec("BEGIN IMMEDIATE");
    try {
      const current = activeChapterIds(db, classId);
      if (
        ids.length !== current.length ||
        ids.some((id) => !current.includes(id))
      )
        fail(
          409,
          "Danh sách chương đã thay đổi. Tải lại trang rồi sắp xếp lại.",
        );
      const update = db.prepare(
        "UPDATE chapter_display_order SET position=? WHERE chapter_id=?",
      );
      ids.forEach((id, index) => update.run(index + 1, id));
      db.exec("COMMIT");
      res.json({ chapterIds: ids });
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  });
  app.post("/api/classrooms/:id/chapters", (req: AppRequest, res) => {
    teacher(req);
    classroom(req, String(req.params.id));
    const title = text(req.body?.title, "Tên chương", 120),
      id = randomUUID();
    db.prepare("INSERT INTO chapters VALUES (?,?,?)").run(
      id,
      String(req.params.id),
      title,
    );
    res.status(201).json({ id });
  });

  app.get("/api/classrooms/:id/garden", (req: AppRequest, res) => {
    const classId = String(req.params.id);
    classroom(req, classId);
    const trees = db
      .prepare(
        `
      SELECT u.id AS studentId, u.name AS studentName,
             ch.id AS chapterId, ch.title AS chapterTitle
      FROM progress p
      JOIN users u ON u.id = p.student_id
      JOIN chapters ch ON ch.id = p.chapter_id
      JOIN memberships m ON m.student_id = p.student_id AND m.classroom_id = ch.classroom_id
      WHERE ch.classroom_id = ? AND p.seconds >= ?
      ORDER BY u.name, ch.rowid, u.id
    `,
      )
      .all(classId, 4 * levelStepSeconds(classroomLevelMinutes(db, classId)));
    const members = (
      db
        .prepare(
          `
      SELECT u.id AS studentId,u.name AS studentName,a.avatar_id AS avatarId,
        COALESCE((SELECT MAX(CAST(p.seconds AS INTEGER)) FROM progress p
          JOIN chapters ch ON ch.id=p.chapter_id
          WHERE p.student_id=u.id AND ch.classroom_id=?),0) AS highestSeconds
      FROM memberships m JOIN users u ON u.id=m.student_id
      LEFT JOIN user_avatars a ON a.user_id=u.id
      WHERE m.classroom_id=?
    `,
        )
        .all(classId, classId) as Row[]
    )
      .map((member) => ({
        studentId: String(member.studentId),
        studentName: String(member.studentName),
        avatarId: member.avatarId ?? null,
        level: studentLevel(
          Number(member.highestSeconds),
          classroomLevelMinutes(db, classId),
        ).level,
      }))
      .sort(
        (a, b) =>
          b.level - a.level ||
          a.studentName.localeCompare(b.studentName, "vi") ||
          a.studentId.localeCompare(b.studentId),
      );
    const teacher = db
      .prepare(
        `SELECT u.name,a.avatar_id AS avatarId
      FROM classrooms c JOIN users u ON u.id=c.teacher_id
      LEFT JOIN user_avatars a ON a.user_id=u.id WHERE c.id=?`,
      )
      .get(classId) as Row;
    res.json({
      trees,
      members,
      teacher: {
        name: String(teacher.name),
        avatarId: teacher.avatarId ?? null,
      },
    });
  });

  app.get("/api/classrooms/:id/leaderboard", (req: AppRequest, res) => {
    const classId = String(req.params.id);
    classroom(req, classId);
    const rows = db
      .prepare(
        `
      SELECT u.id, u.name,
        COALESCE((SELECT SUM(CAST(p.seconds AS INTEGER)) FROM progress p
          JOIN chapters ch ON ch.id = p.chapter_id
          WHERE p.student_id = u.id AND ch.classroom_id = ?), 0) AS seconds,
        (SELECT COUNT(*) FROM progress p JOIN chapters ch ON ch.id = p.chapter_id
          WHERE p.student_id = u.id AND ch.classroom_id = ? AND p.seconds >= ?) AS bloomedTrees,
        (SELECT COUNT(*) FROM corrections cr JOIN questions q ON q.id = cr.question_id
          JOIN chapters ch ON ch.id = q.chapter_id
          WHERE cr.student_id = u.id AND ch.classroom_id = ? AND cr.resolved = 1) AS resolvedCorrections
      FROM users u JOIN memberships m ON m.student_id = u.id
      WHERE m.classroom_id = ?
    `,
      )
      .all(
        classId,
        classId,
        4 * levelStepSeconds(classroomLevelMinutes(db, classId)),
        classId,
        classId,
      ) as Row[];
    const members = rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      seconds: Number(r.seconds),
      studentLevel: studentLevel(
        Number(r.seconds),
        classroomLevelMinutes(db, classId),
      ),
      chapterLevels: chapterLevels(classId, String(r.id)),
      bloomedTrees: Number(r.bloomedTrees),
      resolvedCorrections: Number(r.resolvedCorrections),
    }));
    function rank(
      compare: (
        a: (typeof members)[number],
        b: (typeof members)[number],
      ) => number,
      eligible: (r: (typeof members)[number]) => boolean,
    ) {
      let previous: (typeof members)[number] | undefined;
      let position = 0;
      return members
        .filter(eligible)
        .sort(
          (a, b) =>
            compare(a, b) ||
            a.name.localeCompare(b.name, "vi") ||
            a.id.localeCompare(b.id),
        )
        .map((member, index) => {
          if (!previous || compare(previous, member) !== 0)
            position = index + 1;
          previous = member;
          return { ...member, rank: position };
        });
    }
    res.json({
      participantCount: members.length,
      activeStudents: members.filter(
        (m) => m.seconds > 0 || m.resolvedCorrections > 0,
      ).length,
      totalSeconds: members.reduce((n, m) => n + m.seconds, 0),
      bloomedTrees: members.reduce((n, m) => n + m.bloomedTrees, 0),
      effort: rank(
        (a, b) => b.seconds - a.seconds || b.bloomedTrees - a.bloomedTrees,
        (m) => m.seconds > 0,
      ),
      repairs: rank(
        (a, b) => b.resolvedCorrections - a.resolvedCorrections,
        (m) => m.resolvedCorrections > 0,
      ),
    });
  });

  function chapterLevels(classId: string, studentId: string) {
    return (
      db
        .prepare(
          "SELECT ch.id,ch.title,COALESCE(p.seconds,0) AS seconds FROM chapters ch JOIN chapter_display_order o ON o.chapter_id=ch.id LEFT JOIN progress p ON p.chapter_id=ch.id AND p.student_id=? WHERE ch.classroom_id=? ORDER BY o.position,ch.rowid",
        )
        .all(studentId, classId) as Row[]
    ).map((ch) => ({
      chapterId: String(ch.id),
      chapterTitle: String(ch.title),
      levelMinutes: classroomLevelMinutes(db, classId),
      ...studentLevel(Number(ch.seconds), classroomLevelMinutes(db, classId)),
    }));
  }
  function roster(classId: string) {
    return (
      db
        .prepare(
          "SELECT u.id,u.name,u.email,a.avatar_id AS avatarId FROM users u JOIN memberships m ON m.student_id = u.id LEFT JOIN user_avatars a ON a.user_id = u.id WHERE m.classroom_id = ? ORDER BY u.name",
        )
        .all(classId) as Row[]
    ).map((u) => {
      const chapters = db
        .prepare("SELECT id FROM chapters WHERE classroom_id = ?")
        .all(classId) as Row[];
      const summaries = chapters.map((c) => summary(c.id, u.id));
      return {
        id: String(u.id),
        name: String(u.name),
        email: String(u.email),
        avatarId: u.avatarId ?? null,
        chapterLevels: chapterLevels(classId, String(u.id)),
        seconds: summaries.reduce((n, s) => n + s.seconds, 0),
        studentLevel: studentLevel(
          summaries.reduce((n, s) => n + s.seconds, 0),
          classroomLevelMinutes(db, classId),
        ),
        answeredQuestions: Number(
          db
            .prepare(
              "SELECT COUNT(DISTINCT a.question_id) AS n FROM attempts a JOIN questions q ON q.id=a.question_id JOIN chapters ch ON ch.id=q.chapter_id WHERE a.student_id=? AND ch.classroom_id=? AND a.mode='practice'",
            )
            .get(u.id, classId)!.n,
        ),
        total: summaries.reduce((n, s) => n + s.total, 0),
        correct: summaries.reduce((n, s) => n + s.correct, 0),
        openCorrections: summaries.reduce((n, s) => n + s.openCorrections, 0),
        trees: summaries.filter((s) => s.level === 5).length,
      };
    });
  }
  app.get("/api/classrooms/:id/honors", (req: AppRequest, res) => {
    const classId = String(req.params.id);
    classroom(req, classId);
    const members = roster(classId);
    if (req.user!.role === "student") {
      const repairs = db
        .prepare(
          `SELECT cr.student_id AS id,COUNT(*) AS n FROM corrections cr
        JOIN questions q ON q.id=cr.question_id JOIN chapters ch ON ch.id=q.chapter_id
        WHERE ch.classroom_id=? AND cr.resolved=1 GROUP BY cr.student_id`,
        )
        .all(classId);
      const ranked = rankClassHonors(
        members,
        new Map(repairs.map((row) => [String(row.id), Number(row.n)])),
      );
      return res.json(
        ranked.map(
          ({
            id,
            name,
            avatarId,
            position,
            treeLevel,
            answeredCount,
            resolvedCount,
            correct,
            total,
            accuracy,
          }) => ({
            id,
            name,
            avatarId,
            position,
            treeLevel,
            answeredCount,
            resolvedCount,
            ...(id === req.user!.id ? { correct, total, accuracy } : {}),
          }),
        ),
      );
    }
    res.json(
      members.map((member) => ({
        id: member.id,
        name: member.name,
        avatarId: member.avatarId,
        chapterLevels: member.chapterLevels.map(({ level }) => ({ level })),
        answeredQuestions: member.answeredQuestions,
        correct: member.correct,
        total: member.total,
      })),
    );
  });
  // Chapter-scoped Top 10: same comparator as class honors, metrics limited to one chapter.
  app.get("/api/classrooms/:id/chapter-honors", (req: AppRequest, res) => {
    const classId = String(req.params.id);
    classroom(req, classId);
    const chapters = (
      db
        .prepare(
          "SELECT ch.id,ch.title FROM chapters ch JOIN chapter_display_order o ON o.chapter_id=ch.id WHERE ch.classroom_id=? AND ch.id NOT IN (SELECT chapter_id FROM archived_chapters) ORDER BY o.position,ch.rowid",
        )
        .all(classId) as Row[]
    ).map((ch) => ({ id: String(ch.id), title: String(ch.title) }));
    const chapterId =
      typeof req.query.chapter === "string" ? req.query.chapter : "";
    if (!chapterId)
      return res.json({ chapters, chapterId: null, honorees: [] });
    if (!chapters.some((ch) => ch.id === chapterId))
      fail(404, "Không tìm thấy chương trong lớp này.");
    const students = (
      db
        .prepare(
          "SELECT u.id,u.name,a.avatar_id AS avatarId FROM users u JOIN memberships m ON m.student_id=u.id LEFT JOIN user_avatars a ON a.user_id=u.id WHERE m.classroom_id=? ORDER BY u.name",
        )
        .all(classId) as Row[]
    ).map((u) => {
      const s = summary(chapterId, String(u.id));
      return {
        id: String(u.id),
        name: String(u.name),
        avatarId: (u.avatarId as string | null) ?? null,
        chapterLevels: [{ level: s.level }],
        answeredQuestions: Number(
          db
            .prepare(
              "SELECT COUNT(DISTINCT a.question_id) AS n FROM attempts a JOIN questions q ON q.id=a.question_id WHERE a.student_id=? AND q.chapter_id=? AND a.mode='practice'",
            )
            .get(u.id, chapterId)!.n,
        ),
        correct: s.correct,
        total: s.total,
      };
    });
    const repairs = db
      .prepare(
        `SELECT cr.student_id AS id,COUNT(*) AS n FROM corrections cr
        JOIN questions q ON q.id=cr.question_id
        WHERE q.chapter_id=? AND cr.resolved=1 GROUP BY cr.student_id`,
      )
      .all(chapterId);
    const isStudent = req.user!.role === "student";
    res.json({
      chapters,
      chapterId,
      // Every member's level in this chapter: honorees stop at the top 10,
      // so the chapter garden must not read levels from them (14/12/2026).
      levels: Object.fromEntries(
        students.map((s) => [s.id, s.chapterLevels[0].level]),
      ),
      honorees: rankClassHonors(
        students,
        new Map(repairs.map((row) => [String(row.id), Number(row.n)])),
      ).map(
        ({
          id,
          name,
          avatarId,
          position,
          treeLevel,
          answeredCount,
          resolvedCount,
          correct,
          total,
          accuracy,
        }) => ({
          id,
          name,
          avatarId,
          position,
          treeLevel,
          answeredCount,
          resolvedCount,
          ...(!isStudent || id === req.user!.id
            ? { correct, total, accuracy }
            : {}),
        }),
      ),
    });
  });
  app.get("/api/classrooms/:id/students", (req: AppRequest, res) => {
    teacher(req);
    classroom(req, String(req.params.id));
    res.json(roster(String(req.params.id)));
  });
  app.get("/api/classrooms/:id/student-activity", (req: AppRequest, res) => {
    teacher(req);
    const classId = String(req.params.id);
    classroom(req, classId);
    const timestamp = now();
    const members = db
      .prepare(
        `
      SELECT m.student_id AS id,
        COALESCE((SELECT SUM(CAST(p.seconds AS INTEGER)) FROM progress p
          JOIN chapters c ON c.id=p.chapter_id
          WHERE p.student_id=m.student_id AND c.classroom_id=?),0) AS seconds,
        s.active, s.last_received, s.last_activity
      FROM memberships m
      LEFT JOIN study_sessions s ON s.student_id=m.student_id
        AND s.chapter_id IN (SELECT id FROM chapters WHERE classroom_id=?)
      WHERE m.classroom_id=?
    `,
      )
      .all(classId, classId, classId) as Row[];
    res.set("Cache-Control", "no-store").json(
      members.map((member) => ({
        id: String(member.id),
        seconds: Number(member.seconds),
        // Presence never credits time. Expire disconnected/idle sessions even
        // when no subsequent heartbeat arrives to delete the database row.
        activeForMs:
          member.active === 1
            ? Math.max(
                0,
                Math.min(
                  30000 - (timestamp - member.last_received),
                  120000 - (timestamp - member.last_activity),
                  30000,
                ),
              )
            : 0,
      })),
    );
  });
  function rangeReport(req: AppRequest, classId: string, studentId?: string) {
    if (req.query.from === undefined && req.query.to === undefined) return {};
    const { from, to } = req.query;
    if (
      typeof from !== "string" ||
      typeof to !== "string" ||
      !validStudyDate(from) ||
      !validStudyDate(to) ||
      from > to ||
      to > studyDate(now())
    )
      fail(
        400,
        "Chọn khoảng từ ngày đến ngày hợp lệ, không vượt ngày hiện tại.",
      );
    return {
      report: studyRangeReport(
        db,
        classId,
        studentId,
        from as string,
        to as string,
      ),
    };
  }
  app.get(
    "/api/classrooms/:id/students/:studentId/study-statistics",
    (req: AppRequest, res) => {
      teacher(req);
      const classId = String(req.params.id),
        studentId = String(req.params.studentId);
      classroom(req, classId);
      if (
        !db
          .prepare(
            "SELECT 1 FROM memberships WHERE classroom_id=? AND student_id=?",
          )
          .get(classId, studentId)
      )
        fail(404, "Học sinh không thuộc lớp này.");
      const period = req.query.period ?? "day";
      if (!["day", "week", "month"].includes(period as string))
        fail(400, "Khoảng thống kê không hợp lệ.");
      const date = req.query.date ?? studyDate(now());
      if (
        typeof date !== "string" ||
        !validStudyDate(date) ||
        date > studyDate(now())
      )
        fail(400, "Ngày thống kê không hợp lệ.");
      res.json({
        ...studentStudyStatistics(
          db,
          classId,
          studentId,
          period as StudyPeriod,
          date,
        ),
        ...rangeReport(req, classId, studentId),
      });
    },
  );
  // IP/device of practice sessions: class owner only, never read-only viewers.
  app.get("/api/classrooms/:id/session-clients", (req: AppRequest, res) => {
    teacher(req);
    if (req.user!.readOnly)
      fail(403, "Tài khoản chỉ xem không được xem IP và thiết bị.");
    const classId = String(req.params.id);
    classroom(req, classId);
    const studentId =
      typeof req.query.student === "string" && req.query.student
        ? req.query.student
        : null;
    if (
      studentId &&
      !db
        .prepare(
          "SELECT 1 FROM memberships WHERE classroom_id=? AND student_id=?",
        )
        .get(classId, studentId)
    )
      fail(404, "Học sinh không thuộc lớp này.");
    res.json(
      sessionClientReport(
        db,
        classId,
        studentId,
        now() - SESSION_CLIENT_RETENTION_MS,
      ),
    );
  });
  app.get("/api/classrooms/:id/study-statistics", (req: AppRequest, res) => {
    teacher(req);
    const classId = String(req.params.id);
    classroom(req, classId);
    const period = req.query.period ?? "day";
    if (!["day", "week", "month"].includes(period as string))
      fail(400, "Khoảng thống kê không hợp lệ.");
    const date = req.query.date ?? studyDate(now());
    if (
      typeof date !== "string" ||
      !validStudyDate(date) ||
      date > studyDate(now())
    )
      fail(400, "Ngày thống kê không hợp lệ.");
    res.json({
      ...classroomStudyStatistics(db, classId, period as StudyPeriod, date),
      ...rangeReport(req, classId),
    });
  });
  app.get("/api/classrooms/:id/weekly-practice", (req: AppRequest, res) => {
    teacher(req);
    const id = String(req.params.id);
    classroom(req, id);
    const week = req.query.week;
    if (
      week !== undefined &&
      (typeof week !== "string" || !validStudyDate(week))
    )
      fail(400, "Tuần không hợp lệ.");
    const data = weeklyPracticeReport(
      db,
      id,
      now(),
      week as string | undefined,
    );
    if (week && !data.report) fail(404, "Chưa có báo cáo cho tuần này.");
    res.json(data);
  });
  app.post("/api/classrooms/:id/weekly-practice", (req: AppRequest, res) => {
    teacher(req);
    const id = String(req.params.id);
    classroom(req, id);
    const minutes = req.body?.minutes;
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 9360)
      fail(400, "Nhập số phút nguyên từ 0 đến 9360.");
    saveWeeklyMinimum(db, id, minutes, now());
    res.json(weeklyPracticeReport(db, id, now()));
  });
  app.post("/api/classrooms/:id/students", (req: AppRequest, res) => {
    teacher(req);
    const c = classroom(req, String(req.params.id));
    const email = text(req.body?.email, "Email", 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      fail(400, "Email không hợp lệ.");
    const name = text(req.body?.name, "Họ tên", 100),
      pw = password(req.body?.password);
    if (db.prepare("SELECT id FROM users WHERE email = ?").get(email))
      fail(
        409,
        "Email đã tồn tại. Chọn ‘Tài khoản có sẵn’ để thêm học sinh vào lớp.",
      );
    const id = randomUUID();
    db.exec("BEGIN");
    try {
      db.prepare("INSERT INTO users VALUES (?,?,?,?,?,1)").run(
        id,
        email,
        name,
        hashPassword(pw),
        "student",
      );
      db.prepare("INSERT INTO memberships VALUES (?,?)").run(c.id, id);
      if (options.welcomeEmail) enqueueWelcome(db, id, now());
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    res.status(201).json({ id });
  });
  app.post("/api/classrooms/:id/memberships", (req: AppRequest, res) => {
    teacher(req);
    const c = classroom(req, String(req.params.id));
    const email = text(req.body?.email, "Email", 254).toLowerCase();
    const target = db
      .prepare("SELECT id,role FROM users WHERE email = ?")
      .get(email);
    if (!target || target.role !== "student")
      fail(404, "Không tìm thấy tài khoản học sinh với email này.");
    if (
      db
        .prepare(
          "SELECT 1 FROM memberships WHERE classroom_id = ? AND student_id = ?",
        )
        .get(c.id, target.id)
    )
      fail(409, "Học sinh đã có trong lớp.");
    db.prepare("INSERT INTO memberships VALUES (?,?)").run(c.id, target.id);
    res.status(201).json({ id: target.id });
  });
  app.post(
    "/api/classrooms/:id/students/:studentId/password",
    (req: AppRequest, res) => {
      teacher(req);
      classroom(req, String(req.params.id));
      const id = String(req.params.studentId);
      if (
        !db
          .prepare(
            "SELECT 1 FROM memberships WHERE classroom_id = ? AND student_id = ?",
          )
          .get(String(req.params.id), id)
      )
        fail(404, "Học sinh không thuộc lớp này.");
      // Prevent a teacher from resetting shared accounts managed by another teacher.
      if (
        db
          .prepare(
            "SELECT 1 FROM memberships m JOIN classrooms c ON c.id = m.classroom_id WHERE m.student_id = ? AND c.teacher_id != ?",
          )
          .get(id, req.user!.id)
      )
        fail(
          403,
          "Tài khoản có lớp do giáo viên khác quản lý. Cần quản trị viên hỗ trợ.",
        );
      const pw = password(req.body?.password);
      db.prepare(
        "UPDATE users SET password = ?, must_change = 1 WHERE id = ?",
      ).run(hashPassword(pw), id);
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM study_sessions WHERE student_id = ?").run(id);
      res.json({ ok: true });
    },
  );
  // Sửa tên hiển thị và tài khoản đăng nhập của học sinh (21/12/2026).
  app.post(
    "/api/classrooms/:id/students/:studentId/profile",
    (req: AppRequest, res) => {
      teacher(req);
      const c = classroom(req, String(req.params.id));
      const id = String(req.params.studentId);
      if (
        !db
          .prepare(
            "SELECT 1 FROM memberships m JOIN users u ON u.id=m.student_id WHERE m.classroom_id=? AND m.student_id=? AND u.role='student'",
          )
          .get(c.id, id)
      )
        fail(404, "Học sinh không thuộc lớp này.");
      if (
        db
          .prepare(
            "SELECT 1 FROM memberships m JOIN classrooms c ON c.id = m.classroom_id WHERE m.student_id = ? AND c.teacher_id != ?",
          )
          .get(id, req.user!.id)
      )
        fail(
          403,
          "Tài khoản có lớp do giáo viên khác quản lý. Cần quản trị viên hỗ trợ.",
        );
      const name = text(req.body?.name, "Họ tên", 100);
      const email = text(req.body?.email, "Email", 254).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        fail(400, "Email không hợp lệ.");
      if (
        db
          .prepare("SELECT 1 FROM users WHERE email = ? AND id != ?")
          .get(email, id)
      )
        fail(409, "Tài khoản này đã có người dùng. Chọn tên tài khoản khác.");
      db.prepare("UPDATE users SET name = ?, email = ? WHERE id = ?").run(
        name,
        email,
        id,
      );
      res.json({ id, name, email });
    },
  );
  // Xóa hẳn tài khoản học sinh (21/12/2026): cannot be undone, so the
  // teacher must type the account email to confirm.
  app.post(
    "/api/classrooms/:id/students/:studentId/delete",
    (req: AppRequest, res) => {
      teacher(req);
      const c = classroom(req, String(req.params.id));
      const id = String(req.params.studentId);
      const target = db
        .prepare(
          "SELECT u.id,u.email,u.name FROM users u JOIN memberships m ON m.student_id=u.id WHERE m.classroom_id=? AND u.id=? AND u.role='student'",
        )
        .get(c.id, id);
      if (!target) fail(404, "Học sinh không thuộc lớp này.");
      if (
        db
          .prepare(
            "SELECT 1 FROM memberships m JOIN classrooms c ON c.id = m.classroom_id WHERE m.student_id = ? AND c.teacher_id != ?",
          )
          .get(id, req.user!.id)
      )
        fail(
          403,
          "Tài khoản có lớp do giáo viên khác quản lý. Cần quản trị viên hỗ trợ.",
        );
      if (
        String(req.body?.confirmEmail ?? "").trim().toLowerCase() !==
        String(target.email).toLowerCase()
      )
        fail(400, "Nhập đúng tài khoản của học sinh để xác nhận xóa.");
      if (studentGroupWork(db, id))
        fail(
          409,
          "Học sinh là nhóm trưởng hoặc đã nộp file/bài/thảo luận trong hoạt động nhóm. Đổi nhóm trưởng hoặc xử lý sản phẩm nhóm trước khi xóa.",
        );
      db.exec("BEGIN IMMEDIATE");
      try {
        deleteStudentAccount(db, id);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      res.json({ ok: true, name: String(target.name) });
    },
  );
  app.get("/api/classrooms/:id/export", (req: AppRequest, res) => {
    teacher(req);
    const c = classroom(req, String(req.params.id));
    const cell = (v: unknown) => {
      const s = String(v);
      return `"${(/^[=+@\-\t\r]/.test(s) ? "'" + s : s).replaceAll('"', '""')}"`;
    };
    const rows = [
      [
        "Họ tên",
        "Email",
        "Phút học có hoạt động",
        "Số câu đã làm",
        "Tỷ lệ đúng (%)",
        "Câu cần sửa",
        "Cây cấp 5",
      ],
      ...roster(c.id).map((u) => [
        u.name,
        u.email,
        Math.floor(u.seconds / 60),
        u.answeredQuestions,
        u.total ? Math.round((u.correct / u.total) * 100) : "",
        u.openCorrections,
        u.trees,
      ]),
    ];
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="greenedu-tien-do.csv"',
    );
    res
      .type("text/csv")
      .send("\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n"));
  });
  function questionPayload(value: unknown) {
    try {
      return questionInput(value);
    } catch (e) {
      return fail(
        400,
        e instanceof Error ? e.message : "Câu hỏi không hợp lệ.",
      );
    }
  }
  function questionContent(q: Row): QuestionInput {
    return {
      text: q.text,
      lesson: q.lesson,
      choices: JSON.parse(q.choices),
      correctIndex: q.correct_index,
      ...(q.kind && q.kind !== "multiple-choice"
        ? { kind: q.kind, correctAnswer: q.correct_answer }
        : {}),
      explanation: q.explanation,
      ...(q.topic ? { topic: String(q.topic) } : {}),
    };
  }
  function insertQuestion(
    chapterId: string,
    content: QuestionInput,
    metadata?: { familyId: string; version: number; active: boolean },
  ) {
    content = {
      ...content,
      lesson: resolveQuestionLesson(db, chapterId, content.lesson),
    };
    if (lessonIsArchived(db, chapterId, content.lesson))
      fail(409, "Bài đã bị xóa. Thêm lại bài trước khi thêm hoặc sửa câu hỏi.");
    const id = randomUUID();
    db.prepare(
      `INSERT INTO questions
      (id,chapter_id,text,choices,correct_index,explanation,lesson,active,is_current,version,family_id,changed_at,topic,kind,correct_answer)
      VALUES (?,?,?,?,?,?,?,?,1,?,?,?,?,?,?)`,
    ).run(
      id,
      chapterId,
      content.text,
      JSON.stringify(content.choices),
      content.correctIndex,
      content.explanation,
      content.lesson,
      metadata ? Number(metadata.active) : 1,
      metadata?.version ?? 1,
      metadata?.familyId ?? null,
      now(),
      content.topic ?? "",
      content.kind ?? "multiple-choice",
      content.correctAnswer ?? null,
    );
    return id;
  }
  function ownedQuestion(req: AppRequest, historical = false) {
    teacher(req);
    const q = db
      .prepare("SELECT * FROM questions WHERE id = ?")
      .get(String(req.params.id)) as Row | undefined;
    if (!q) fail(404, "Không tìm thấy câu hỏi.");
    chapter(req, q.chapter_id, historical);
    return q;
  }
  function questionView(q: Row, req: AppRequest) {
    return {
      id: q.id,
      chapterId: q.chapter_id,
      lesson: q.lesson,
      text: q.text,
      ...(q.topic ? { topic: String(q.topic) } : {}),
      choices: JSON.parse(q.choices),
      kind: q.kind ?? "multiple-choice",
      active: !!q.active,
      isCurrent: !!q.is_current,
      version: Number(q.version),
      changedAt: q.changed_at,
      correction: !!db
        .prepare(
          "SELECT 1 FROM corrections WHERE question_id = ? AND student_id = ? AND resolved = 0",
        )
        .get(q.id, req.user!.id),
      ...(req.user!.role === "teacher"
        ? {
            correctIndex: q.correct_index,
            correctAnswer: q.correct_answer ?? undefined,
            explanation: q.explanation,
          }
        : {}),
    };
  }
  app.get("/api/chapters/:id/mistakes.:format", (req: AppRequest, res) => {
    teacher(req);
    const ch = chapter(req, String(req.params.id), true);
    const format = String(req.params.format);
    if (format !== "xlsx" && format !== "docx")
      fail(400, "Chọn định dạng Word hoặc Excel.");
    const c = classroom(req, String(ch.classroom_id));
    const rows = questionMistakes(db, String(ch.id), String(c.id));
    const filename = `${c.name} - ${ch.title} - cau-hoi-thuong-sai.${format}`;
    res.set(
      "Content-Disposition",
      `attachment; filename="greenedu-cau-hoi-thuong-sai.${format}"; filename*=UTF-8''${encodeURIComponent(filename).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
    );
    res.type(
      format === "xlsx"
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    res.send(
      format === "xlsx"
        ? mistakeWorkbook(String(c.name), String(ch.title), rows)
        : mistakeDocument(String(c.name), String(ch.title), rows),
    );
  });
  app.get("/api/chapters/:id/questions", (req: AppRequest, res) => {
    if (req.user!.role === "student")
      requirePractice(db, String(req.params.id));
    chapter(
      req,
      String(req.params.id),
      req.query.mode === "correction" ||
        (req.user!.role === "teacher" && req.query.showHidden === "1"),
    );
    const lesson =
      req.query.lesson === undefined
        ? undefined
        : text(req.query.lesson, "Bài học", 120);
    if (req.query.mode !== undefined && req.query.mode !== "correction")
      fail(400, "Chế độ câu hỏi không hợp lệ.");
    if (req.query.showHidden !== undefined && req.query.showHidden !== "1")
      fail(400, "Bộ lọc câu hỏi không hợp lệ.");
    if (req.query.showHidden === "1") teacher(req);
    const params: (string | number)[] = [String(req.params.id)];
    let scope = "q.is_current = 1";
    if (req.query.mode === "correction") {
      student(req);
      scope =
        "EXISTS (SELECT 1 FROM corrections cr WHERE cr.question_id = q.id AND cr.student_id = ? AND cr.resolved = 0)";
      params.push(req.user!.id);
    } else if (req.query.showHidden !== "1") scope += " AND q.active = 1";
    if (lesson) {
      scope += " AND q.lesson = ?";
      params.push(lesson);
    }
    const rows = db
      .prepare(
        `SELECT q.* FROM questions q WHERE q.chapter_id = ? AND ${scope} ORDER BY q.rowid`,
      )
      .all(...params) as Row[];
    const ordered =
      req.user!.role === "student" &&
      req.query.mode !== "correction" &&
      rows.some((q) => q.topic)
        ? sampleByTopic(
            rows,
            rows.length,
            (q) => ({
              chapterId: String(q.chapter_id),
              lesson: String(q.lesson),
              topic: String(q.topic ?? ""),
            }),
            randomInt,
          )
        : rows;
    res.json(
      ordered.map((q) =>
        req.query.mode === "correction"
          ? correctionQuestionView(q, req)
          : questionView(q, req),
      ),
    );
  });
  app.post("/api/chapters/:id/questions", (req: AppRequest, res) => {
    teacher(req);
    chapter(req, String(req.params.id));
    const id = insertQuestion(String(req.params.id), questionPayload(req.body));
    res.status(201).json({ id });
  });
  app.post("/api/chapters/:id/questions/delete", (req: AppRequest, res) => {
    teacher(req);
    const chapterId = String(req.params.id);
    chapter(req, chapterId);
    const ids = req.body?.questionIds;
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 5000 ||
      ids.some(
        (id: unknown) =>
          typeof id !== "string" || !id.trim() || id.length > 100,
      )
    )
      fail(400, "Chọn từ 1 đến 5000 câu hỏi hợp lệ.");
    const selected = [...new Set(ids)] as string[];
    db.exec("BEGIN IMMEDIATE");
    try {
      const questions = db
        .prepare(
          `SELECT id,chapter_id,is_current FROM questions
        WHERE id IN (SELECT value FROM json_each(?))`,
        )
        .all(JSON.stringify(selected));
      if (
        questions.length !== selected.length ||
        questions.some((q) => q.chapter_id !== chapterId)
      )
        fail(
          404,
          "Có câu hỏi không tồn tại hoặc không thuộc chương đang chọn.",
        );
      if (questions.some((q) => !q.is_current))
        fail(
          409,
          "Có câu hỏi đã có phiên bản mới. Tải lại ngân hàng và chọn lại.",
        );
      const result = db
        .prepare(
          `UPDATE questions SET active=0 WHERE chapter_id=? AND active=1
        AND id IN (SELECT value FROM json_each(?))`,
        )
        .run(chapterId, JSON.stringify(selected));
      db.exec("COMMIT");
      res.json({ ok: true, hiddenQuestions: Number(result.changes) });
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  });
  function latestQuestion(q: Row) {
    return db
      .prepare(
        "SELECT * FROM questions WHERE COALESCE(family_id,id)=? ORDER BY version DESC LIMIT 1",
      )
      .get(q.family_id ?? q.id) as Row;
  }
  function correctionQuestionView(original: Row, req: AppRequest) {
    const current = latestQuestion(original);
    return {
      ...questionView(current, req),
      id: original.id,
      sourceQuestionId: current.id,
      correction: true,
    };
  }
  app.get("/api/questions/:id/edit-source", (req: AppRequest, res) => {
    const original = ownedQuestion(req);
    const current = latestQuestion(original);
    res.json({
      question: questionView(current, req),
      privateQuestion: !current.is_current,
      lessons: chapterLessons(db, current.chapter_id).map(
        (lesson) => lesson.title,
      ),
    });
  });
  function saveQuestionVersion(
    req: AppRequest,
    res: Response,
    q: Row,
    privateQuestion = false,
  ) {
    const input = questionPayload({
      ...req.body,
      ...(req.body?.topic === undefined && q.topic ? { topic: q.topic } : {}),
    });
    const content = {
      ...input,
      lesson: resolveQuestionLesson(db, String(q.chapter_id), input.lesson),
    };
    if (JSON.stringify(content) === JSON.stringify(questionContent(q)))
      return res.json({ id: q.id, version: q.version });
    let id: string;
    db.exec("BEGIN");
    try {
      id = insertQuestion(q.chapter_id, content, {
        familyId: q.family_id ?? q.id,
        version: q.version + 1,
        active: !!q.active,
      });
      db.prepare(
        "UPDATE questions SET active = 0, is_current = 0 WHERE id = ?",
      ).run(q.id);
      if (privateQuestion)
        db.prepare("UPDATE questions SET is_current=0 WHERE id=?").run(id);
      updateQuestionSources(
        db,
        String(q.chapter_id),
        String(q.family_id ?? q.id),
        id,
        content,
        now(),
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    res.json({ id, version: q.version + 1 });
  }
  app.post("/api/questions/:id/edit", (req: AppRequest, res) => {
    const q = ownedQuestion(req);
    if (!q.is_current)
      fail(409, "Câu hỏi đã có phiên bản mới. Hãy tải lại ngân hàng câu hỏi.");
    saveQuestionVersion(req, res, q);
  });
  app.post("/api/questions/:id/notebook-edit", (req: AppRequest, res) => {
    const original = ownedQuestion(req);
    const current = latestQuestion(original);
    if (req.body?.expectedId !== current.id)
      fail(
        409,
        "Câu hỏi vừa được sửa ở nơi khác. Đóng hộp và mở lại để xem bản mới nhất.",
      );
    saveQuestionVersion(req, res, current, !current.is_current);
  });
  app.post("/api/questions/:id/visibility", (req: AppRequest, res) => {
    const q = ownedQuestion(req);
    if (!q.is_current)
      fail(409, "Chỉ thay đổi trạng thái của phiên bản hiện tại.");
    if (typeof req.body?.active !== "boolean")
      fail(400, "Trạng thái câu hỏi không hợp lệ.");
    if (
      req.body.active &&
      lessonIsArchived(db, String(q.chapter_id), String(q.lesson))
    )
      fail(409, "Bài đã bị xóa. Thêm lại bài trước khi hiện câu hỏi.");
    db.prepare("UPDATE questions SET active = ? WHERE id = ?").run(
      Number(req.body.active),
      q.id,
    );
    res.json({ ok: true, active: req.body.active });
  });
  app.get("/api/questions/:id/history", (req: AppRequest, res) => {
    const q = ownedQuestion(req, true);
    const rows = db
      .prepare(
        "SELECT * FROM questions WHERE COALESCE(family_id,id) = ? ORDER BY version DESC",
      )
      .all(q.family_id ?? q.id) as Row[];
    res.json(rows.map((row) => questionView(row, req)));
  });
  app.post("/api/chapters/:id/questions/import", (req: AppRequest, res) => {
    teacher(req);
    const chapterId = String(req.params.id);
    chapter(req, chapterId);
    const requestId = text(req.body?.requestId, "Mã nhập câu hỏi", 100);
    if (
      !Array.isArray(req.body?.questions) ||
      req.body.questions.length < 1 ||
      req.body.questions.length > 100
    )
      fail(400, "Mỗi lần nhập cần từ 1 đến 100 câu hỏi.");
    const input = req.body.questions.map((row: unknown, index: number) => {
      try {
        return questionInput(row);
      } catch (e) {
        return fail(
          400,
          `Câu ${index + 1}: ${e instanceof Error ? e.message : "Dữ liệu không hợp lệ."}`,
        );
      }
    }) as QuestionInput[];
    const fingerprint = createHash("sha256")
      .update(JSON.stringify(input))
      .digest("hex");
    const existing = db
      .prepare("SELECT * FROM question_imports WHERE id = ?")
      .get(requestId) as Row | undefined;
    if (existing) {
      if (
        existing.chapter_id !== chapterId ||
        existing.teacher_id !== req.user!.id ||
        existing.fingerprint !== fingerprint
      )
        fail(409, "Mã nhập đã được dùng cho bộ câu hỏi khác.");
      return res.json({ ids: JSON.parse(existing.question_ids) });
    }
    const content: QuestionInput[] = [];
    for (const row of input)
      content.push({
        ...row,
        lesson: matchingLessonTitle(
          resolveQuestionLesson(db, chapterId, row.lesson),
          content.map((q) => q.lesson),
        ),
      });
    const fingerprints = content.map(questionContentKey);
    if (new Set(fingerprints).size !== content.length)
      fail(400, "File có câu hỏi trùng nhau.");
    const stored = db
      .prepare(
        "SELECT * FROM questions WHERE chapter_id = ? AND is_current = 1",
      )
      .all(chapterId) as Row[];
    const currentKeys = new Set(
      stored.map((q) => questionContentKey(questionContent(q))),
    );
    const duplicate = fingerprints.findIndex((key) => currentKeys.has(key));
    if (duplicate !== -1)
      fail(
        409,
        `Câu ${duplicate + 1} đã có trong ngân hàng. Bỏ dòng trùng trước khi nhập lại.`,
      );
    let ids: string[];
    db.exec("BEGIN");
    try {
      ids = content.map((row) => insertQuestion(chapterId, row));
      db.prepare("INSERT INTO question_imports VALUES (?,?,?,?,?)").run(
        requestId,
        chapterId,
        req.user!.id,
        fingerprint,
        JSON.stringify(ids),
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    res.status(201).json({ ids });
  });
  app.post("/api/attempts", (req: AppRequest, res) => {
    student(req);
    if (learningAnswersLocked(db, req.user!.id, now()))
      fail(
        409,
        "Bạn đang làm bài thi. Hãy nộp bài trước khi luyện tập hoặc sửa sai.",
      );
    const questionId = text(req.body?.questionId, "Câu hỏi"),
      id = text(req.body?.requestId, "Mã lượt làm", 100);
    const q = db
      .prepare("SELECT * FROM questions WHERE id = ?")
      .get(questionId) as Row | undefined;
    if (!q) fail(404, "Không tìm thấy câu hỏi.");
    chapter(req, q.chapter_id, true);
    guardStudy(
      db,
      req.user!.id,
      String(q.chapter_id),
      now(),
      req.body?.studySessionId,
    );
    const mode = req.body?.mode;
    if (!["practice", "correction"].includes(mode))
      fail(400, "Câu trả lời không hợp lệ.");
    const existing = db
      .prepare("SELECT * FROM attempts WHERE id = ?")
      .get(id) as Row | undefined;
    let gradingQuestion = q;
    if (mode === "correction") {
      const sourceId = req.body?.sourceQuestionId ?? questionId;
      const source = existing
        ? (db
            .prepare(
              "SELECT * FROM questions WHERE id=COALESCE((SELECT source_question_id FROM attempt_question_versions WHERE attempt_id=?),?)",
            )
            .get(existing.id, existing.question_id) as Row | undefined)
        : latestQuestion(q);
      if (
        !source ||
        sourceId !== source.id ||
        (source.family_id ?? source.id) !== (q.family_id ?? q.id)
      )
        fail(
          409,
          "Giáo viên đã cập nhật câu hỏi. Quay lại sổ tay và mở lại để làm bản mới nhất.",
        );
      gradingQuestion = source;
    }
    const content = questionContent(gradingQuestion);
    let selected;
    try {
      selected = validateQuestionAnswer(content, req.body?.selected);
    } catch (e) {
      fail(400, (e as Error).message);
    }
    const selectedStored = storedAnswer(selected!);
    if (
      existing &&
      (existing.student_id !== req.user!.id ||
        existing.question_id !== questionId ||
        existing.selected !== selectedStored ||
        existing.mode !== mode)
    )
      fail(409, "Mã lượt làm đã được sử dụng.");
    if (!existing) {
      if (mode === "practice" && (!q.active || !q.is_current))
        fail(
          409,
          "Giáo viên đã ẩn hoặc cập nhật câu hỏi. Hãy kết thúc phiên và mở lại bài luyện tập.",
        );
      if (
        mode === "correction" &&
        !db
          .prepare(
            "SELECT 1 FROM corrections WHERE question_id = ? AND student_id = ? AND resolved = 0",
          )
          .get(questionId, req.user!.id)
      )
        fail(409, "Câu hỏi này không còn nằm trong danh sách cần sửa.");
      const correct = answerCorrect(content, selected);
      db.exec("BEGIN");
      try {
        db.prepare("INSERT INTO attempts VALUES (?,?,?,?,?,?,?)").run(
          id,
          req.user!.id,
          questionId,
          selectedStored,
          Number(correct),
          mode,
          now(),
        );
        if (gradingQuestion.id !== questionId)
          db.prepare("INSERT INTO attempt_question_versions VALUES(?,?)").run(
            id,
            gradingQuestion.id,
          );
        if (!correct)
          db.prepare(
            "INSERT INTO corrections VALUES (?,?,0,?) ON CONFLICT(student_id,question_id) DO UPDATE SET resolved = 0, updated_at = excluded.updated_at",
          ).run(req.user!.id, questionId, now());
        else if (mode === "correction")
          db.prepare(
            "UPDATE corrections SET resolved = 1, updated_at = ? WHERE student_id = ? AND question_id = ?",
          ).run(now(), req.user!.id, questionId);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    }
    res.json({
      correct: answerCorrect(content, selected),
      statementCorrectness: statementCorrectness(content, selected!),
      ...(!answerCorrect(content, selected)
        ? { explanation: "Hãy xem lại kiến thức và tự làm lại câu này." }
        : {
            correctIndex: gradingQuestion.correct_index,
            correctAnswer: gradingQuestion.correct_answer ?? undefined,
            explanation: gradingQuestion.explanation,
          }),
      resolved: mode === "correction" && answerCorrect(content, selected),
    });
  });
  app.get(
    "/api/classrooms/:id/students/:studentId/notebook",
    (req: AppRequest, res) => {
      teacher(req);
      const classId = String(req.params.id),
        studentId = String(req.params.studentId);
      classroom(req, classId);
      if (
        !db
          .prepare(
            "SELECT 1 FROM memberships WHERE classroom_id=? AND student_id=?",
          )
          .get(classId, studentId)
      )
        fail(404, "Học sinh không thuộc lớp.");
      const items = db
        .prepare(
          "SELECT q.*,ch.title AS chapterTitle,cr.resolved,cr.updated_at AS updatedAt FROM corrections cr JOIN questions q ON q.id=cr.question_id JOIN chapters ch ON ch.id=q.chapter_id WHERE cr.student_id=? AND ch.classroom_id=? ORDER BY cr.resolved,cr.updated_at DESC",
        )
        .all(studentId, classId) as Row[];
      const history = new Map<
        string,
        {
          selected: QuestionAnswer;
          at: number;
          source: string;
          question: AnswerQuestion;
        }[]
      >();
      const addWrong = (
        questionId: string,
        selected: QuestionAnswer,
        at: number,
        source: string,
        question: AnswerQuestion,
      ) => {
        const entries = history.get(questionId) ?? [];
        entries.push({ selected, at, source, question });
        history.set(questionId, entries);
      };
      const attempts = db
        .prepare(
          `SELECT a.question_id,a.selected,a.created_at,a.mode,q.version,q.kind,q.choices,q.correct_index,q.correct_answer
       FROM attempts a LEFT JOIN attempt_question_versions av ON av.attempt_id=a.id
       JOIN questions q ON q.id=COALESCE(av.source_question_id,a.question_id) JOIN chapters ch ON ch.id=q.chapter_id
       WHERE a.student_id=? AND ch.classroom_id=? AND a.correct=0 ORDER BY a.created_at,a.id`,
        )
        .all(studentId, classId) as Row[];
      for (const attempt of attempts) {
        let selected: QuestionAnswer;
        try {
          selected =
            typeof attempt.selected === "number"
              ? attempt.selected
              : JSON.parse(String(attempt.selected));
        } catch {
          continue;
        }
        addWrong(
          String(attempt.question_id),
          selected,
          Number(attempt.created_at),
          attempt.mode === "correction"
            ? `Sửa sai · Phiên bản ${attempt.version}`
            : "Luyện tập",
          {
            kind: attempt.kind,
            choices: JSON.parse(attempt.choices),
            correctIndex: attempt.correct_index,
            correctAnswer: attempt.correct_answer,
          },
        );
      }
      const examRuns = db
        .prepare(
          "SELECT questions,answers,submitted_at FROM exam_runs WHERE student_id=? AND classroom_id=? AND released=1 AND status='submitted'",
        )
        .all(studentId, classId) as Row[];
      for (const run of examRuns) {
        const questions = JSON.parse(run.questions) as (AnswerQuestion & {
          id: string;
          gradingVersion?: 2;
        })[];
        const answers = JSON.parse(run.answers) as Record<
          string,
          QuestionAnswer
        >;
        for (const question of questions) {
          const selected = answers[question.id];
          if (
            answerComplete(question, selected) &&
            !answerCorrect(question, selected, question.gradingVersion === 2)
          )
            addWrong(
              question.id,
              selected,
              Number(run.submitted_at),
              "Kiểm tra",
              question,
            );
        }
      }
      res.json(
        items.map((q) => ({
          ...questionView(q, req),
          sourceQuestion: questionView(latestQuestion(q), req),
          chapterTitle: q.chapterTitle,
          resolved: !!q.resolved,
          updatedAt: q.updatedAt,
          canEditSource:
            !req.user!.readOnly && !chapterIsArchived(db, String(q.chapter_id)),
          wrongAnswers: (history.get(String(q.id)) ?? []).sort(
            (a, b) => a.at - b.at,
          ),
          attempts: Number(
            db
              .prepare(
                "SELECT COUNT(*) AS n FROM attempts WHERE student_id=? AND question_id=?",
              )
              .get(studentId, q.id)!.n,
          ),
        })),
      );
    },
  );
  app.get("/api/corrections", (req: AppRequest, res) => {
    student(req);
    res.json(
      db
        .prepare(
          `SELECT q.*,q.chapter_id AS chapterId,ch.title AS chapterTitle,c.name AS className,cr.updated_at AS updatedAt
      FROM corrections cr JOIN questions q ON q.id = cr.question_id JOIN chapters ch ON ch.id = q.chapter_id
      JOIN classrooms c ON c.id = ch.classroom_id JOIN memberships m ON m.classroom_id = c.id AND m.student_id = cr.student_id
      WHERE cr.student_id = ? AND cr.resolved = 0 ORDER BY cr.updated_at DESC`,
        )
        .all(req.user!.id)
        .map((raw) => {
          const r = raw as Row;
          return {
            ...correctionQuestionView(r, req),
            chapterTitle: r.chapterTitle,
            className: r.className,
            updatedAt: r.updatedAt,
          };
        }),
    );
  });
  app.post("/api/study/start", (req: AppRequest, res) => {
    student(req);
    if (learningAnswersLocked(db, req.user!.id, now()))
      fail(409, "Thời gian thi không tính vào thời gian chăm cây.");
    const id = text(req.body?.chapterId, "Chương");
    chapter(req, id, true);
    requirePractice(db, id);
    if (req.body?.questionId !== undefined) {
      const q = db
        .prepare("SELECT * FROM questions WHERE id=? AND chapter_id=?")
        .get(text(req.body.questionId, "Câu hỏi"), id) as Row | undefined;
      if (!q) fail(400, "Câu hỏi không thuộc chương đang học.");
    }
    const sessionId = randomUUID();
    db.prepare(
      "INSERT INTO study_sessions VALUES (?,?,?,?,?,1) ON CONFLICT(student_id) DO UPDATE SET id = excluded.id, chapter_id = excluded.chapter_id, last_received = excluded.last_received, last_activity = excluded.last_activity, active = 1",
    ).run(sessionId, req.user!.id, id, now(), now());
    db.prepare(
      "INSERT INTO study_session_controls(session_id,student_id,chapter_id,created_at) VALUES(?,?,?,?)",
    ).run(sessionId, req.user!.id, id, now());
    recordSessionClient(db, {
      sessionId,
      studentId: req.user!.id,
      chapterId: id,
      at: now(),
      ip: clientIp(
        req.headers,
        req.socket.remoteAddress,
        !!options.production,
      ),
      userAgent: String(req.headers["user-agent"] ?? ""),
      deviceId: req.body?.deviceId,
    });
    if (typeof req.body?.reviewId === "string") {
      const owned = db
        .prepare("SELECT 1 FROM review_sessions WHERE id=? AND student_id=?")
        .get(req.body.reviewId, req.user!.id);
      if (owned)
        db.prepare("INSERT OR REPLACE INTO study_session_reviews VALUES(?,?)").run(
          sessionId,
          req.body.reviewId,
        );
    }
    res.json({ sessionId, policy: chapterPolicy(db, id) });
  });
  app.post("/api/study/:id/tab", (req: AppRequest, res) => {
    student(req);
    const id = String(req.params.id);
    const c = db
      .prepare(
        "SELECT * FROM study_session_controls WHERE session_id=? AND student_id=?",
      )
      .get(id, req.user!.id);
    if (!c) fail(404, "Không tìm thấy phiên học.");
    chapter(req, String(c.chapter_id), true);
    const policy = chapterPolicy(db, String(c.chapter_id));
    if (
      !c.closed_reason &&
      db.prepare("SELECT 1 FROM study_sessions WHERE id=?").get(id)
    ) {
      const inserted = db
        .prepare("INSERT OR IGNORE INTO study_tab_events VALUES(?,?)")
        .run(id, text(req.body?.eventId, "Mã rời tab", 100));
      if (inserted.changes)
        db.prepare(
          "UPDATE study_session_controls SET tabs=tabs+1 WHERE session_id=?",
        ).run(id);
      db.prepare("UPDATE study_sessions SET active=0 WHERE id=?").run(id);
      const count = Number(
        db
          .prepare("SELECT tabs FROM study_session_controls WHERE session_id=?")
          .get(id)!.tabs,
      );
      if (count >= policy.closeTabs) terminateStudy(db, id, "tabs");
    }
    const fresh = db
      .prepare("SELECT * FROM study_session_controls WHERE session_id=?")
      .get(id)!;
    res.json({
      tabs: Number(fresh.tabs),
      closed: !!fresh.closed_reason,
      policy,
    });
  });
  app.post("/api/study/heartbeat", (req: AppRequest, res) => {
    student(req);
    if (
      typeof req.body?.active !== "boolean" ||
      typeof req.body?.interacted !== "boolean"
    )
      fail(400, "Trạng thái học không hợp lệ.");
    const s = db
      .prepare("SELECT * FROM study_sessions WHERE id = ? AND student_id = ?")
      .get(text(req.body?.sessionId, "Phiên học"), req.user!.id) as
      Row | undefined;
    if (!s) fail(409, "Phiên học đã kết thúc hoặc đang mở ở cửa sổ khác.");
    chapter(req, s.chapter_id, true);
    if (!practiceAllowed(db, String(s.chapter_id))) {
      terminateStudy(db, String(s.id), "locked");
      fail(403, "Giáo viên đã khóa luyện tập chương này.");
    }
    guardStudy(db, req.user!.id, String(s.chapter_id), now(), String(s.id));
    const policy = chapterPolicy(db, String(s.chapter_id));
    const timestamp = now();
    const delta = Math.max(0, timestamp - s.last_received);
    if (timestamp - s.last_activity >= policy.closeIdleSeconds * 1000) {
      // A suspended or closed page cannot prove activity after its last
      // heartbeat. Ending an expired session must never add idle time.
      db.prepare("DELETE FROM study_sessions WHERE id=?").run(s.id);
      fail(409, "Phiên học đã kết thúc sau 2 phút không tương tác.");
    }
    // Server time only. Do not credit disconnection gaps, hidden tabs, or stale activity.
    const end = Math.min(
      timestamp,
      s.last_activity + policy.closeIdleSeconds * 1000,
    );
    const eligible =
      req.body.active && s.active && delta <= 30000
        ? Math.max(0, end - s.last_received)
        : 0;
    // Only time near a submitted answer grows the tree.
    const seconds =
      (creditedEnd(
        req.user!.id,
        String(s.chapter_id),
        s.last_received,
        s.last_received + eligible,
      ) -
        s.last_received) /
      1000;
    creditStudyInterval(
      db,
      req.user!.id,
      s.chapter_id,
      s.last_received,
      s.last_received + seconds * 1000,
      () => {
        db.prepare(
          "UPDATE study_sessions SET last_received = ?, last_activity = ?, active = ? WHERE id = ?",
        ).run(
          timestamp,
          req.body.interacted && req.body.active ? timestamp : s.last_activity,
          Number(req.body.active),
          s.id,
        );
        recordReviewCredit(
          String(s.id),
          req.user!.id,
          String(s.chapter_id),
          seconds * 1000,
          timestamp,
        );
      },
    );
    grantLearningMilestones(db, req.user!.id, now());
    res.json({
      ...summary(s.chapter_id, req.user!.id),
      creditedSeconds: seconds,
      awaitingAnswer: eligible > 0 && seconds * 1000 < eligible,
      policy,
    });
  });
  app.post("/api/study/stop", (req: AppRequest, res) => {
    student(req);
    const id = text(req.body?.sessionId, "Phiên học");
    const s = db
      .prepare("SELECT * FROM study_sessions WHERE id = ? AND student_id = ?")
      .get(id, req.user!.id) as Row | undefined;
    if (req.body?.violation === "idle" || req.body?.violation === "tabs") {
      const owned = db
        .prepare(
          "SELECT 1 FROM study_session_controls WHERE session_id=? AND student_id=?",
        )
        .get(id, req.user!.id);
      if (owned || s) terminateStudy(db, id, String(req.body.violation));
      return res.json({ ok: true });
    }
    if (s) {
      if (!practiceAllowed(db, String(s.chapter_id))) {
        terminateStudy(db, id, "locked");
        return res.json({ ok: true });
      }
      const idleSeconds = chapterPolicy(
        db,
        String(s.chapter_id),
      ).closeIdleSeconds;
      if (now() - Number(s.last_activity) >= idleSeconds * 1000) {
        terminateStudy(db, id, "idle");
        return res.json({ ok: true });
      }
      const timestamp = now(),
        delta = Math.max(0, timestamp - s.last_received);
      const eligible =
        req.body?.active !== false && s.active && delta <= 30000
          ? Math.max(
              0,
              Math.min(timestamp, s.last_activity + idleSeconds * 1000) -
                s.last_received,
            )
          : 0;
      const seconds =
        (creditedEnd(
          req.user!.id,
          String(s.chapter_id),
          s.last_received,
          s.last_received + eligible,
        ) -
          s.last_received) /
        1000;
      creditStudyInterval(
        db,
        req.user!.id,
        s.chapter_id,
        s.last_received,
        s.last_received + seconds * 1000,
        () => {
          db.prepare(
            "DELETE FROM study_sessions WHERE id = ? AND student_id = ?",
          ).run(id, req.user!.id);
          recordReviewCredit(
            id,
            req.user!.id,
            String(s.chapter_id),
            seconds * 1000,
            timestamp,
          );
        },
      );
    }
    grantLearningMilestones(db, req.user!.id, now());
    res.json({ ok: true });
  });
  registerLearningRoutes(app, db, {
    now,
    text,
    fail,
    teacher,
    student,
    classroom,
    clientOf: (req) => ({
      ip: clientIp(req.headers, req.socket.remoteAddress, !!options.production),
      userAgent: String(req.headers["user-agent"] ?? ""),
    }),
  });
  registerGroupRoutes(app, db, {
    now,
    text,
    fail,
    teacher,
    student,
    classroom,
  });
  registerMockExamRoutes(app, db, {
    now,
    text,
    fail,
    teacher,
    student,
    classroom,
    clientOf: (req) => ({
      ip: clientIp(req.headers, req.socket.remoteAddress, !!options.production),
      userAgent: String(req.headers["user-agent"] ?? ""),
    }),
  });
  registerFeedbackRoutes(app, db, {
    now,
    text,
    fail,
    teacher,
    student,
    classroom,
  });
  app.use("/api", (_req, _res, next) =>
    next(new ApiError(404, "Không tìm thấy chức năng.")),
  );
  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      if (
        error instanceof ApiError ||
        error instanceof LessonError ||
        error instanceof ClassManagementError
      )
        return res.status(error.status).json({ error: error.message });
      if (error instanceof SyntaxError && "body" in error)
        return res.status(400).json({ error: "Dữ liệu JSON không hợp lệ." });
      if (
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        error.status === 413
      )
        return res
          .status(413)
          .json({ error: "Dữ liệu vượt quá giới hạn cho phép." });
      console.error(error);
      res.status(500).json({ error: "Có lỗi hệ thống. Vui lòng thử lại." });
    },
  );
  return app;
}
