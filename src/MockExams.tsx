import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Plus,
  X,
} from "./icons";
import { api, errorMessage } from "./api";
import { browserDeviceId } from "./device-id";
import { Modal } from "./components";
import { WorkspaceHeading } from "./WorkspaceHeading";
import { AnswerFields } from "./AnswerFields";
import { QuestionText } from "./QuestionText";
import { ExamUpload, type UploadedExamQuestion } from "./ExamUpload";
import {
  answerComplete,
  type AnswerQuestion,
  type QuestionAnswer,
} from "../shared/question-types";
import type { Classroom, User } from "./types";
import {
  ExamPointsFields,
  cleanExamPoints,
  examPointsError,
} from "./ExamPoints";
import { DEFAULT_EXAM_POINTS, type ExamPoints } from "../shared/exam-scoring";
import {
  DEFAULT_INTEGRITY,
  kindCounts,
  type ExamIntegrity,
  type RunIntegrityView,
} from "../shared/exam-integrity";
import {
  confirmInExam,
  ExamWatermark,
  FullscreenGate,
  IntegrityFields,
  IntegrityReportView,
  duration as workTime,
  integrityError,
} from "./ExamIntegrity";
import "./learning.css";
import "./review-library.css";
import "./mock-exams.css";

type Attempt = {
  id: string;
  score: number;
  correctCount: number;
  total: number;
  pointsEarned?: number | null;
  pointsMax?: number | null;
  submittedAt: number;
};
type MockExam = {
  id: string;
  title: string;
  questionCount: number;
  durationMinutes: number;
  enabled: boolean;
  createdAt: number;
  chapterTitles: string[];
  timeCredit?: string;
  timeCreditChapterTitle?: string | null;
  attempts?: number | Attempt[];
  students?: number;
  averageScore?: number | null;
  activeRunId?: string | null;
};
type MockRun = {
  id: string;
  title: string;
  status: "active" | "submitted";
  deadlineAt: number;
  submittedAt: number | null;
  serverNow: number;
  reason: string | null;
  integrity?: RunIntegrityView;
  questions: (AnswerQuestion & {
    id: string;
    chapterTitle: string;
    text: string;
  })[];
  answers: Record<string, QuestionAnswer>;
  score: number | null;
  correctCount: number | null;
  pointsEarned?: number | null;
  pointsMax?: number | null;
  results?: {
    questionId: string;
    correct: boolean;
    answered: boolean;
    statementCorrectness?: boolean[];
    correctIndex: number;
    correctAnswer?: string;
    explanation: string;
    earned?: number;
    max?: number;
  }[];
};
type TeacherRun = {
  id: string;
  studentName: string;
  status: string;
  score: number | null;
  correctCount: number | null;
  total: number;
  pointsEarned?: number | null;
  pointsMax?: number | null;
  startedAt: number;
  submittedAt: number | null;
};

const date = (n: number) => new Date(n).toLocaleString("vi-VN");
const score = (n: number) =>
  n.toLocaleString("vi-VN", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
const points = (n: number) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

export function MockExams({
  classroom,
  user,
}: {
  classroom: Classroom;
  user: User;
}) {
  const teacher = user.role === "teacher";
  const [exams, setExams] = useState<MockExam[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [runId, setRunId] = useState("");
  const [creating, setCreating] = useState(false);
  const [results, setResults] = useState<MockExam | null>(null);
  const [removing, setRemoving] = useState<MockExam | null>(null);
  const refresh = useCallback(async () => {
    try {
      const data = await api<{ exams: MockExam[] }>(
        `/classrooms/${classroom.id}/mock-exams`,
      );
      setExams(data.exams);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [classroom.id]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function act(action: () => Promise<unknown>, message = "") {
    setBusy(true);
    setNotice("");
    try {
      await action();
      if (message) setNotice(message);
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function start(exam: MockExam) {
    setBusy(true);
    try {
      const run = await api<MockRun>(`/mock-exams/${exam.id}/start`, {
        requestId: crypto.randomUUID(),
        deviceId: browserDeviceId(),
      });
      setRunId(run.id);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (runId)
    return (
      <MockRoom
        id={runId}
        teacher={teacher}
        onClose={() => {
          setRunId("");
          void refresh();
        }}
      />
    );

  return (
    <div className="learning-workspace review-library mock-exams">
      <WorkspaceHeading>
        <h1>Thi thử</h1>
      </WorkspaceHeading>
      {teacher && (
        <div className="review-library-actions">
          <button
            className="button primary"
            disabled={!exams || busy}
            aria-haspopup="dialog"
            onClick={() => setCreating(true)}
          >
            <Plus size={19} aria-hidden="true" /> Tạo bài thi thử
          </button>
        </div>
      )}
      {error && (
        <div className="error-banner" role="alert">
          {error}
          <button type="button" onClick={() => void refresh()}>
            Thử lại
          </button>
        </div>
      )}
      {notice && (
        <p className="learning-notice" role="status">
          {notice}
        </p>
      )}
      {!exams ? (
        <div className="loading-panel" role="status">
          Đang tải bài thi thử…
        </div>
      ) : (
        <section
          className="card learning-section"
          aria-labelledby="mock-exam-list"
        >
          <h2 id="mock-exam-list">
            <ClipboardList size={21} aria-hidden="true" /> Bài thi thử của lớp
          </h2>
          <p className="muted">
            {teacher
              ? "Học sinh tự vào làm khi bài đang mở, có thể làm lại nhiều lần. Nộp xong được xem ngay điểm, câu sai và đáp án. Có thể chọn chương nhận giờ học khi tạo bài; không cộng điểm thưởng."
              : "Làm bài trong thời gian quy định. Nộp xong xem ngay điểm, câu sai và đáp án đúng. Có thể làm lại để luyện thêm. Thời gian làm bài được cộng vào giờ học như Luyện tập (tối đa 5 phút cho mỗi lần trả lời) nếu giáo viên bật."}
          </p>
          {!exams.length ? (
            <p className="muted">
              {teacher
                ? "Chưa có bài thi thử. Bấm Tạo bài thi thử và tải đề Word/CSV."
                : "Giáo viên chưa mở bài thi thử nào."}
            </p>
          ) : (
            <div className="learning-list">
              {exams.map((exam) => {
                const attempts = Array.isArray(exam.attempts)
                  ? exam.attempts
                  : [];
                const best = attempts.length
                  ? Math.max(...attempts.map((a) => a.score))
                  : null;
                return (
                  <article className="learning-row mock-exam-row" key={exam.id}>
                    <div>
                      <h3>{exam.title}</h3>
                      <p>
                        {exam.questionCount} câu · {exam.durationMinutes} phút
                        {exam.chapterTitles.length
                          ? ` · ${exam.chapterTitles.join(", ")}`
                          : ""}
                      </p>
                      <p className="muted">
                        {exam.timeCredit === "none"
                          ? "Không cộng giờ học"
                          : exam.timeCreditChapterTitle
                            ? `Cộng giờ học vào ${exam.timeCreditChapterTitle}`
                            : "Cộng giờ học theo chương của từng câu"}
                      </p>
                      {teacher ? (
                        <p>
                          <span
                            className={`mock-state ${exam.enabled ? "open" : ""}`}
                          >
                            {exam.enabled ? "Đang mở" : "Đã đóng"}
                          </span>{" "}
                          {exam.students ?? 0} học sinh ·{" "}
                          {typeof exam.attempts === "number" ? exam.attempts : 0}{" "}
                          lượt nộp
                          {exam.averageScore != null &&
                            ` · Điểm TB ${score(exam.averageScore)}`}
                        </p>
                      ) : (
                        attempts.length > 0 && (
                          <p>
                            Đã làm {attempts.length} lần · Cao nhất{" "}
                            <strong>{score(best!)}</strong>/10
                          </p>
                        )
                      )}
                      {!teacher && attempts.length > 0 && (
                        <ul className="mock-attempts" aria-label="Các lần làm">
                          {attempts.map((a, i) => (
                            <li key={a.id}>
                              <button
                                type="button"
                                className="text-button"
                                onClick={() => setRunId(a.id)}
                              >
                                Lần {attempts.length - i}: {score(a.score)} điểm
                                ({a.correctCount}/{a.total} câu đúng) · Xem lại
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="mock-actions">
                      {teacher ? (
                        <>
                          <button
                            className="button secondary small"
                            disabled={busy}
                            onClick={() => setResults(exam)}
                          >
                            Xem kết quả
                          </button>
                          <button
                            className="button outline small"
                            disabled={busy}
                            onClick={() =>
                              void act(
                                () =>
                                  api(`/mock-exams/${exam.id}/state`, {
                                    enabled: !exam.enabled,
                                  }),
                                exam.enabled
                                  ? "Đã đóng bài thi thử."
                                  : "Đã mở bài thi thử.",
                              )
                            }
                          >
                            {exam.enabled ? "Đóng bài" : "Mở bài"}
                          </button>
                          <button
                            className="button danger-outline small"
                            disabled={busy}
                            onClick={() => setRemoving(exam)}
                          >
                            Xóa
                          </button>
                        </>
                      ) : (
                        <button
                          className="button primary small"
                          disabled={busy}
                          onClick={() => void start(exam)}
                        >
                          {exam.activeRunId
                            ? "Tiếp tục làm bài"
                            : attempts.length
                              ? "Làm lại"
                              : "Bắt đầu thi thử"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
      {creating && teacher && (
        <CreateMockExam
          classroom={classroom}
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            setNotice("Đã tạo bài thi thử. Học sinh có thể vào làm ngay.");
            void refresh();
          }}
        />
      )}
      {results && (
        <MockResults
          exam={results}
          onClose={() => setResults(null)}
          onOpen={(id) => {
            setResults(null);
            setRunId(id);
          }}
        />
      )}
      {removing && (
        <Modal
          title="Xóa bài thi thử"
          dismissible={!busy}
          onClose={() => setRemoving(null)}
        >
          <p>
            Xóa “{removing.title}” cùng toàn bộ lượt làm và điểm thi thử của học
            sinh? Không thể hoàn tác.
          </p>
          <div className="modal-actions">
            <button
              className="button outline"
              disabled={busy}
              onClick={() => setRemoving(null)}
            >
              Hủy
            </button>
            <button
              className="button danger"
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  await api(`/mock-exams/${removing.id}/delete`, {});
                  setRemoving(null);
                }, "Đã xóa bài thi thử.")
              }
            >
              Xóa bài
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function CreateMockExam({
  classroom,
  onClose,
  onCreated,
}: {
  classroom: Classroom;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState(45);
  const [timeCredit, setTimeCredit] = useState(
    classroom.chapters[0]?.id ?? "none",
  );
  const [examPoints, setExamPoints] = useState<ExamPoints>({
    ...DEFAULT_EXAM_POINTS,
  });
  const [uploaded, setUploaded] = useState<UploadedExamQuestion[]>([]);
  const [integrity, setIntegrity] = useState<ExamIntegrity>({
    ...DEFAULT_INTEGRITY,
  });
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(crypto.randomUUID());
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!uploaded.length) {
      setError("Tải ít nhất một file đề Word/CSV.");
      return;
    }
    const pointsError =
      examPointsError(examPoints) ||
      integrityError(
        integrity,
        kindCounts(uploaded.map((row) => row.question)),
      );
    if (pointsError) {
      setError(pointsError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api(`/classrooms/${classroom.id}/mock-exams`, {
        title: title.trim(),
        durationMinutes: minutes,
        questions: uploaded,
        points: cleanExamPoints(examPoints),
        timeCredit,
        integrity,
        requestId: requestId.current,
      });
      onCreated();
    } catch (err) {
      setError(errorMessage(err));
      requestId.current = crypto.randomUUID();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Tạo bài thi thử"
      className="online-exam-create-modal"
      dismissible={!busy && !reading}
      onClose={onClose}
    >
      <form className="learning-form" onSubmit={save}>
        <fieldset className="review-create-fields" disabled={busy || reading}>
          <legend className="sr-only">Thông tin bài thi thử</legend>
          <label>
            Tên bài thi thử
            <input
              required
              autoComplete="off"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Thi thử giữa học kỳ I…"
            />
          </label>
          <label>
            Thời gian làm bài (phút)
            <input
              type="number"
              required
              min={1}
              max={180}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            />
          </label>
          <label>
            Cộng thời gian làm bài vào chương
            <select
              value={timeCredit}
              onChange={(e) => setTimeCredit(e.target.value)}
            >
              {classroom.chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.title}
                </option>
              ))}
              <option value="none">Không cộng</option>
            </select>
            <small>
              Tính như Luyện tập: mỗi lần trả lời được cộng thời gian kể từ lần
              trả lời trước, tối đa 5 phút; cộng khi học sinh nộp bài.
            </small>
          </label>
        </fieldset>
        <p className="muted">
          Tải đề giống Kiểm tra online (Word .docx hoặc CSV theo mẫu, tối đa 100
          câu). Câu hỏi chỉ dùng cho bài thi thử này, không đưa vào luyện tập.
        </p>
        <fieldset disabled={busy}>
          <legend className="sr-only">Đề thi thử tải lên</legend>
          <ExamUpload
            chapters={classroom.chapters}
            questions={uploaded}
            onChange={setUploaded}
            onReadingChange={setReading}
            chapterless
          />
        </fieldset>
        <ExamPointsFields
          value={examPoints}
          onChange={setExamPoints}
          questions={uploaded.map((row) => row.question)}
          disabled={busy || reading}
        />
        <IntegrityFields
          value={integrity}
          onChange={setIntegrity}
          parts={kindCounts(uploaded.map((row) => row.question))}
          disabled={busy || reading}
        />
        {error && (
          <p className="error-banner" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="button outline"
            disabled={busy || reading}
            onClick={onClose}
          >
            Hủy
          </button>
          <button className="button primary" disabled={busy || reading}>
            {busy ? "Đang lưu…" : "Lưu bài thi thử"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function MockResults({
  exam,
  onClose,
  onOpen,
}: {
  exam: MockExam;
  onClose: () => void;
  onOpen: (runId: string) => void;
}) {
  const [runs, setRuns] = useState<TeacherRun[] | null>(null);
  const [error, setError] = useState("");
  const [report, setReport] = useState(false);
  useEffect(() => {
    api<{ runs: TeacherRun[] }>(`/mock-exams/${exam.id}/results`)
      .then((data) => setRuns(data.runs))
      .catch((e) => setError(errorMessage(e)));
  }, [exam.id]);
  return (
    <Modal
      title={`Kết quả · ${exam.title}`}
      className="integrity-report-modal"
      onClose={onClose}
    >
      <div className="mock-review-toolbar">
        <button
          type="button"
          className="button secondary small"
          onClick={() => setReport((value) => !value)}
        >
          {report ? "Xem bảng điểm" : "Báo cáo nghi vấn"}
        </button>
      </div>
      {report ? (
        <IntegrityReportView url={`/mock-exams/${exam.id}/integrity-report`} />
      ) : (
        <>
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {!runs ? (
        !error && <p role="status">Đang tải kết quả…</p>
      ) : !runs.length ? (
        <p className="muted">Chưa có học sinh làm bài.</p>
      ) : (
        <div className="mock-results-table">
          <table>
            <thead>
              <tr>
                <th>Học sinh</th>
                <th>Điểm</th>
                <th>Câu đúng</th>
                <th>Điểm thô</th>
                <th>Thời gian làm</th>
                <th>Nộp lúc</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id}>
                  <td>{run.studentName}</td>
                  <td>
                    {run.score == null ? "Đang làm" : score(run.score)}
                  </td>
                  <td>
                    {run.correctCount == null
                      ? "—"
                      : `${run.correctCount}/${run.total}`}
                  </td>
                  <td>
                    {run.pointsEarned == null || run.pointsMax == null
                      ? "—"
                      : `${points(run.pointsEarned)}/${points(run.pointsMax)}`}
                  </td>
                  <td>
                    {run.submittedAt
                      ? workTime(
                          Math.max(
                            0,
                            Math.round((run.submittedAt - run.startedAt) / 1000),
                          ),
                        )
                      : "—"}
                  </td>
                  <td>{run.submittedAt ? date(run.submittedAt) : "—"}</td>
                  <td>
                    {run.status === "submitted" && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => onOpen(run.id)}
                      >
                        Xem bài
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
        </>
      )}
    </Modal>
  );
}

function MockRoom({
  id,
  teacher,
  onClose,
}: {
  id: string;
  teacher: boolean;
  onClose: () => void;
}) {
  const [run, setRun] = useState<MockRun | null>(null);
  const [answers, setAnswers] = useState<Record<string, QuestionAnswer>>({});
  const [index, setIndex] = useState(0);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const offset = useRef(0);
  const dirty = useRef<Record<string, QuestionAnswer>>({});
  const saveTimer = useRef<number | undefined>(undefined);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const accept = useCallback((next: MockRun) => {
    offset.current = next.serverNow - Date.now();
    setRun(next);
    setAnswers(next.answers);
  }, []);
  useEffect(() => {
    api<MockRun>(`/mock-exam-runs/${id}`)
      .then(accept)
      .catch((e) => setError(errorMessage(e)));
  }, [id, accept]);
  useEffect(() => {
    if (run?.status !== "active") return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [run?.status]);

  const flush = useCallback(async () => {
    window.clearTimeout(saveTimer.current);
    const pending = dirty.current;
    if (!Object.keys(pending).length) return;
    dirty.current = {};
    try {
      await api(`/mock-exam-runs/${id}/answers`, { answers: pending });
    } catch (e) {
      dirty.current = { ...pending, ...dirty.current };
      setError(errorMessage(e));
    }
  }, [id]);
  useEffect(() => () => void flush(), [flush]);

  const submit = useCallback(async () => {
    window.clearTimeout(saveTimer.current);
    dirty.current = {};
    setSubmitting(true);
    try {
      const next = await api<MockRun>(`/mock-exam-runs/${id}/submit`, {
        answers: answersRef.current,
      });
      accept(next);
      setIndex(0);
      setError("");
      window.scrollTo(0, 0);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }, [id, accept]);

  const active = run?.status === "active";
  const seconds = run
    ? Math.max(
        0,
        Math.ceil((run.deadlineAt - (clock + offset.current)) / 1000),
      )
    : 0;
  const autoSubmitted = useRef(false);
  useEffect(() => {
    if (active && !teacher && seconds === 0 && !autoSubmitted.current) {
      autoSubmitted.current = true;
      void submit();
    }
  }, [active, teacher, seconds, submit]);

  function choose(questionId: string, value: QuestionAnswer) {
    if (!active || teacher || submitting) return;
    dirty.current[questionId] = value;
    setAnswers((old) => ({ ...old, [questionId]: value }));
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void flush(), 800);
  }

  if (!run)
    return (
      <div className="card learning-section">
        <button className="text-button" onClick={onClose}>
          <ArrowLeft size={16} /> Về danh sách
        </button>
        {error ? (
          <p className="error-banner" role="alert">
            {error}
          </p>
        ) : (
          <p role="status">Đang mở bài thi thử…</p>
        )}
      </div>
    );

  const answered = run.questions.filter((q) =>
    answerComplete(q, answers[q.id]),
  ).length;

  if (!active && run.results) {
    const results = new Map(run.results.map((r) => [r.questionId, r]));
    const wrong = run.questions
      .map((q, i) => ({ q, i }))
      .filter(({ q }) => !results.get(q.id)?.correct);
    const shown = run.questions
      .map((q, i) => ({ q, i }))
      .filter(({ q }) => !onlyWrong || !results.get(q.id)?.correct);
    return (
      <div className="exam-room mock-result">
        <WorkspaceHeading className="learning-heading">
          <div>
            <span className="eyebrow">KẾT QUẢ THI THỬ</span>
            <h1>{run.title}</h1>
          </div>
        </WorkspaceHeading>
        <section className="card mock-score" aria-label="Điểm số">
          <div className="mock-score-value">
            <strong>{score(run.score ?? 0)}</strong>
            <span>/10 điểm</span>
          </div>
          <div>
            <p>
              <CheckCircle2 size={18} aria-hidden="true" /> Đúng{" "}
              <strong>
                {run.correctCount}/{run.questions.length}
              </strong>{" "}
              câu · Sai hoặc bỏ trống <strong>{wrong.length}</strong> câu
            </p>
            {run.pointsEarned != null && run.pointsMax != null && (
              <p>
                Đạt{" "}
                <strong>
                  {points(run.pointsEarned)}/{points(run.pointsMax)}
                </strong>{" "}
                điểm theo thang điểm của đề, quy về thang 10.
              </p>
            )}
            <p className="muted">
              {run.reason === "deadline"
                ? "Bài tự nộp khi hết giờ."
                : "Đã nộp bài."}
              {run.submittedAt ? ` ${date(run.submittedAt)}.` : ""}
            </p>
            {wrong.length > 0 && (
              <div className="mock-wrong-list">
                <span>Câu sai:</span>
                {wrong.map(({ q, i }) => (
                  <button
                    type="button"
                    key={q.id}
                    aria-label={`Đến câu ${i + 1}`}
                    onClick={() =>
                      document
                        .getElementById(`mock-q-${q.id}`)
                        ?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
        <div className="mock-review-toolbar">
          <label>
            <input
              type="checkbox"
              checked={onlyWrong}
              onChange={(e) => setOnlyWrong(e.target.checked)}
            />
            Chỉ xem câu sai
          </label>
        </div>
        <div className="mock-review-list">
          {shown.map(({ q, i }) => {
            const r = results.get(q.id)!;
            return (
              <article
                className={`card question-card mock-review ${r.correct ? "is-correct" : "is-wrong"}`}
                key={q.id}
                id={`mock-q-${q.id}`}
              >
                <span className="eyebrow">
                  CÂU {i + 1}
                  {q.chapterTitle ? ` · ${q.chapterTitle}` : ""}
                  <span className={`mock-mark ${r.correct ? "ok" : "bad"}`}>
                    {r.correct ? (
                      <>
                        <CheckCircle2 size={15} aria-hidden="true" /> Đúng
                      </>
                    ) : (
                      <>
                        <X size={15} aria-hidden="true" />{" "}
                        {r.answered
                          ? r.earned
                            ? "Đúng một phần"
                            : "Sai"
                          : "Bỏ trống"}
                      </>
                    )}
                    {r.max != null && (
                      <span className="mock-points-earned">
                        {points(r.earned ?? 0)}/{points(r.max)} đ
                      </span>
                    )}
                  </span>
                </span>
                <h2>
                  <QuestionText>{q.text}</QuestionText>
                </h2>
                <AnswerFields
                  question={q}
                  value={run.answers[q.id]}
                  disabled
                  result={r}
                  onChange={() => undefined}
                />
                {!r.correct && (
                  <p className="mock-correct-answer">
                    <strong>Đáp án đúng:</strong>{" "}
                    {correctText(q, r.correctIndex, r.correctAnswer)}
                  </p>
                )}
                {r.explanation && (
                  <div className="explanation">
                    <strong>Lời giải</strong>
                    <p>
                      <QuestionText>{r.explanation}</QuestionText>
                    </p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
        <div className="exam-footer">
          <button className="button primary" onClick={onClose}>
            <ArrowLeft size={17} /> Về danh sách
          </button>
        </div>
      </div>
    );
  }

  const sequential = !!run.integrity?.sequential && !teacher;
  const position = run.integrity?.position ?? 0;
  const shownIndex = sequential ? position : index;
  const q = run.questions[shownIndex];
  async function next() {
    if (!run || advancing) return;
    if (
      !answerComplete(q, answers[q.id]) &&
      !confirmInExam(
        "Bạn chưa trả lời câu này. Sang câu tiếp theo sẽ không quay lại được. Tiếp tục?",
      )
    )
      return;
    window.clearTimeout(saveTimer.current);
    const pending = dirty.current;
    dirty.current = {};
    setAdvancing(true);
    try {
      accept(
        await api<MockRun>(`/mock-exam-runs/${id}/advance`, {
          from: position,
          answers: pending,
        }),
      );
      setError("");
    } catch (e) {
      dirty.current = { ...pending, ...dirty.current };
      setError(errorMessage(e));
    } finally {
      setAdvancing(false);
    }
  }
  return (
    <div className="exam-room">
      <FullscreenGate
        active={active && !teacher && !!run.integrity?.fullscreen}
        onExit={() =>
          void api(`/mock-exam-runs/${id}/fullscreen`, {}).catch(
            () => undefined,
          )
        }
      />
      <WorkspaceHeading className="learning-heading">
        <div>
          <span className="eyebrow">THI THỬ</span>
          <h1>{run.title}</h1>
        </div>
        <span className={`pill ${seconds < 60 && active ? "amber" : ""}`}>
          <Clock3 size={17} />
          {`${Math.floor(seconds / 60)
            .toString()
            .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`}
        </span>
      </WorkspaceHeading>
      {error && (
        <div className="error-banner" role="alert">
          {error}
          <button type="button" onClick={() => void flush()}>
            Thử lưu lại
          </button>
        </div>
      )}
      <div className="info-panel">
        <p>
          {answered}/{run.questions.length} câu đã làm · Đáp án tự lưu. Nộp bài
          xong sẽ thấy ngay điểm, câu sai và đáp án. Giờ học (nếu bật) được cộng khi nộp bài, tính theo các lần trả lời.
          {sequential && " Làm từng câu: đã sang câu sau thì không quay lại câu trước."}
        </p>
      </div>
      <div className="exam-columns">
        <aside className="card exam-map">
          <h2>Danh sách câu</h2>
          <div className="exam-numbers">
            {run.questions.map((question, i) => (
              <button
                key={question.id}
                aria-label={`Đến câu ${i + 1}`}
                aria-current={shownIndex === i ? "true" : undefined}
                className={`${shownIndex === i ? "current" : ""} ${answerComplete(question, answers[question.id]) ? "answered" : ""}`}
                disabled={sequential}
                onClick={() => setIndex(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </aside>
        <article className="card question-card">
          <ExamWatermark text={run.integrity?.watermark} />
          <span className="eyebrow">
            CÂU {shownIndex + 1}/{run.questions.length}
            {q.chapterTitle ? ` · ${q.chapterTitle}` : ""}
          </span>
          <h2>
            <QuestionText>{q.text}</QuestionText>
          </h2>
          <AnswerFields
            question={q}
            value={answers[q.id]}
            disabled={teacher || submitting || advancing || seconds === 0}
            onChange={(value) => choose(q.id, value)}
          />
          {sequential ? (
            <div className="learning-actions">
              {shownIndex < run.questions.length - 1 ? (
                <button
                  className="button secondary"
                  disabled={advancing || submitting}
                  onClick={() => void next()}
                >
                  {advancing ? "Đang chuyển…" : "Câu tiếp theo"}
                </button>
              ) : (
                <p className="sequential-note">
                  Đây là câu cuối. Bấm Nộp bài khi làm xong.
                </p>
              )}
            </div>
          ) : (
          <div className="learning-actions">
            <button
              className="button secondary"
              disabled={!index}
              onClick={() => setIndex((i) => i - 1)}
            >
              Câu trước
            </button>
            <button
              className="button secondary"
              disabled={index === run.questions.length - 1}
              onClick={() => setIndex((i) => i + 1)}
            >
              Câu sau
            </button>
          </div>
          )}
        </article>
      </div>
      <div className="exam-footer">
        <button className="button outline" onClick={onClose}>
          <ArrowLeft size={17} /> Để sau
        </button>
        {!teacher && (
          <button
            className="button primary"
            disabled={submitting}
            onClick={() => {
              if (
                confirmInExam(
                  `Nộp bài với ${answered}/${run.questions.length} câu đã làm?`,
                )
              )
                void submit();
            }}
          >
            {submitting ? "Đang nộp…" : "Nộp bài"}
          </button>
        )}
      </div>
    </div>
  );
}

function correctText(
  q: AnswerQuestion & { choices: string[] },
  correctIndex: number,
  correctAnswer?: string,
) {
  if (q.kind === "short-answer") return correctAnswer ?? "";
  if (q.kind === "true-false")
    return (correctAnswer ?? "")
      .split("")
      .map((v, i) => `${"abcd"[i]}) ${v === "1" ? "Đúng" : "Sai"}`)
      .join(" · ");
  return (
    <>
      {"ABCD"[correctIndex]}. <QuestionText>{q.choices[correctIndex]}</QuestionText>
    </>
  );
}
