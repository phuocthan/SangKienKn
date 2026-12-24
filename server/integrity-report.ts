import type { DatabaseSync } from "node:sqlite";
import { deviceLabel } from "./session-clients.js";
import { QUESTION_PARTS, kindOf } from "../shared/exam-integrity.js";
import type { QuestionKind } from "../shared/question-types.js";
import type {
  IntegrityFlag,
  IntegrityFlagGroup,
  IntegrityKindStat,
  IntegrityQuestionDetail,
  IntegrityReportRow,
} from "../shared/exam-integrity.js";
import type { IntegrityKind } from "./exam-integrity.js";

/**
 * Báo cáo nghi vấn (18/12/2026) for Thi thử, Kiểm tra online and Săn thưởng.
 * Every signal is a reason to ask the student again, never proof: the report
 * shows the numbers behind each one and how much it weighs.
 */

/**
 * First try of each practice question in this class: honest ability. Only
 * practice before the run started counts (24/12/2026), so studying afterwards
 * never makes an old sign disappear.
 */
export function firstAttemptPractice(
  db: DatabaseSync,
  studentId: string,
  classroomId: string,
  before: number,
) {
  const row = db
    .prepare(
      `SELECT COUNT(*) n, COALESCE(SUM(correct),0) ok FROM (
        SELECT a.correct, ROW_NUMBER() OVER (PARTITION BY a.question_id ORDER BY a.created_at, a.id) rn
        FROM attempts a JOIN questions q ON q.id=a.question_id JOIN chapters ch ON ch.id=q.chapter_id
        WHERE a.student_id=? AND ch.classroom_id=? AND a.mode='practice' AND a.created_at<?
      ) WHERE rn=1`,
    )
    .get(studentId, classroomId, before);
  return { answers: Number(row?.n ?? 0), correct: Number(row?.ok ?? 0) };
}

/**
 * Average score of the student's other exams submitted before this run. Papers
 * opened and left mostly blank say nothing about ability.
 */
export function studentHistory(
  db: DatabaseSync,
  studentId: string,
  classroomId: string,
  excludeRunIds: Set<string>,
  before: number,
) {
  const scores = [
    ...db
      .prepare(
        "SELECT id,score,questions,answers FROM exam_runs WHERE student_id=? AND classroom_id=? AND status='submitted' AND score IS NOT NULL AND submitted_at<=?",
      )
      .all(studentId, classroomId, before),
    ...db
      .prepare(
        "SELECT id,score,questions,answers FROM mock_exam_runs WHERE student_id=? AND classroom_id=? AND status='submitted' AND score IS NOT NULL AND submitted_at<=?",
      )
      .all(studentId, classroomId, before),
  ]
    .filter((r) => !excludeRunIds.has(String(r.id)))
    .filter(
      (r) =>
        Object.values(JSON.parse(String(r.answers))).filter((v) => v != null)
          .length >=
        JSON.parse(String(r.questions)).length * FULL_SHARE,
    )
    .map((r) => Number(r.score));
  return {
    count: scores.length,
    average: scores.length
      ? scores.reduce((a, b) => a + b, 0) / scores.length
      : null,
  };
}

/**
 * Until 25/12/2026 the browser's "Bạn chưa trả lời câu này" box itself counted
 * as leaving. It opened only when "Câu tiếp theo" was pressed on a question
 * left unanswered, so a leave right before such an advance is the app's.
 */
export function withoutFalseLeaves(
  leaves: number[],
  /** Whether each advance passed an unanswered question. */
  advances: { at: number; blank: boolean }[],
) {
  const real = leaves.filter(
    (at) =>
      !advances.some((a) => a.blank && a.at >= at && a.at - at <= 5000),
  );
  return { leaveTimes: real, falseLeaves: leaves.length - real.length };
}

/** A paper answered at least this far counts as really done. */
const FULL_SHARE = 0.7;

export type RunClientInfo = { ip: string; device: string; deviceId: string | null };
export function runClientInfo(
  db: DatabaseSync,
  kind: IntegrityKind,
  runId: string,
): RunClientInfo | null {
  const row = db
    .prepare("SELECT * FROM run_clients WHERE kind=? AND run_id=?")
    .get(kind, runId);
  return row
    ? {
        ip: String(row.ip),
        device: deviceLabel(String(row.user_agent)),
        deviceId: row.device_id == null ? null : String(row.device_id),
      }
    : null;
}

export type IntegrityRunInput = {
  runId: string;
  studentId: string;
  studentName: string;
  /** Runs are compared only with runs of the same paper. */
  group?: string;
  paperTitle?: string;
  status: string;
  reason?: string | null;
  score: number | null;
  correctCount: number | null;
  total: number;
  startedAt: number;
  submittedAt: number | null;
  /** When the time the teacher allowed runs out. */
  deadlineAt?: number;
  /** Questions in the order the run holds them. */
  questions: { id: string; text: string; kind?: string }[];
  correct: Record<string, boolean>;
  answers: Record<string, unknown>;
  answerEvents: { questionId: string; at: number }[];
  practice: { answers: number; correct: number };
  history: { count: number; average: number | null };
  tabWarnings: number;
  fullscreenExits: number;
  /** When the student left the paper (tab or full screen). */
  leaveTimes?: number[];
  /** Leaves the app counted by mistake, already taken out of leaveTimes. */
  falseLeaves?: number;
  client: RunClientInfo | null;
};

/**
 * Signs of one group usually share one cause (Alt+Tab leaves both the tab and
 * full screen), so a group adds at most this much. "Nghi vấn cao" (4) then
 * needs two different kinds of evidence.
 */
const GROUP_CAP: Record<IntegrityFlagGroup, number> = {
  copy: 6,
  ability: 3,
  speed: 3,
  leave: 3,
};
/** The browser leaves full screen by itself when it asks "Nộp bài?". */
const SUBMIT_MS = 15000;
/**
 * The three kinds take different times: Đúng/Sai has four ý to judge and a
 * short answer has to be worked out. TIME_SHARE splits the time limit between
 * them; nobody reads and works a question out in under FAST_SECONDS.
 */
const TIME_SHARE: Record<QuestionKind, number> = {
  "multiple-choice": 1,
  "short-answer": 2,
  "true-false": 3,
};
const FAST_SECONDS: Record<QuestionKind, number> = {
  "multiple-choice": 8,
  "short-answer": 20,
  "true-false": 30,
};
const KIND_NAME: Record<QuestionKind, string> = {
  "multiple-choice": "trắc nghiệm",
  "true-false": "Đúng/Sai",
  "short-answer": "trả lời ngắn",
};
/** Answers this close together were sent at once after a lost connection. */
const SYNC_MS = 1500;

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
const point = (n: number) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
const short = (text: string) => {
  const plain = text.replace(/\s+/g, " ").trim();
  return plain.length > 120 ? `${plain.slice(0, 117)}…` : plain;
};
const answeredCount = (run: IntegrityRunInput) =>
  Math.max(
    run.correctCount ?? 0,
    run.questions.filter((q) => run.answers[q.id] != null).length,
  );
/** Chance of at least k hits among independent events. */
function atLeast(chances: number[], k: number) {
  let dist = [1];
  for (const p of chances) {
    const next = Array(dist.length + 1).fill(0) as number[];
    dist.forEach((v, i) => {
      next[i] += v * (1 - p);
      next[i + 1] += v * p;
    });
    dist = next;
  }
  return dist.slice(k).reduce((a, b) => a + b, 0);
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** First time on this paper and most of it answered. */
const measures = (run: IntegrityRunInput, before: IntegrityRunInput[]) =>
  run.status === "submitted" &&
  run.submittedAt != null &&
  !before.length &&
  answeredCount(run) >= run.total * FULL_SHARE;

/**
 * Time spent per question. Every answer event closes a stretch of work on its
 * question, so the four ý of Đúng/Sai and later changes all add up; the first
 * ý alone would push the other three onto the next question.
 */
function timing(run: IntegrityRunInput) {
  const events = [...run.answerEvents].sort((a, b) => a.at - b.at);
  const first = new Map<string, number>(),
    /** Wait before the first touch of a question. */
    pauseOf = new Map<string, number>(),
    gapOf = new Map<string, number>();
  let last = run.startedAt;
  for (const e of events) {
    const gap = (e.at - last) / 1000;
    if (!first.has(e.questionId)) {
      first.set(e.questionId, e.at);
      pauseOf.set(e.questionId, gap);
    }
    gapOf.set(e.questionId, (gapOf.get(e.questionId) ?? 0) + gap);
    last = e.at;
  }
  // Answers sent together after a lost connection carry no time of their own.
  const all = [...first.entries()].sort((a, b) => a[1] - b[1]);
  const synced = new Set<string>();
  for (let i = 0; i < all.length; ) {
    let j = i + 1;
    while (j < all.length && all[j][1] - all[j - 1][1] < SYNC_MS) j++;
    if (j - i > 1) for (let k = i; k < j; k++) synced.add(all[k][0]);
    i = j;
  }
  for (const id of synced) gapOf.delete(id);
  return { gapOf, pauseOf, ordered: all.filter(([id]) => !synced.has(id)) };
}
const timeLimit = (run: IntegrityRunInput) =>
  run.deadlineAt != null && run.deadlineAt > run.startedAt
    ? (run.deadlineAt - run.startedAt) / 1000
    : null;

function analyzeGroup(runs: IntegrityRunInput[]) {
  // Thi thử can be taken again after the answers were shown: only the first
  // time measures the student or the class.
  const earlier = new Map<string, IntegrityRunInput[]>();
  for (const run of runs)
    earlier.set(
      run.runId,
      runs
        .filter(
          (r) =>
            r.studentId === run.studentId &&
            r.runId !== run.runId &&
            r.submittedAt != null &&
            r.submittedAt <= run.startedAt,
        )
        .sort((a, b) => a.startedAt - b.startedAt),
    );
  const submitted = runs.filter((r) => measures(r, earlier.get(r.runId)!));
  const durations = submitted.map(
    (r) => (Number(r.submittedAt) - r.startedAt) / 1000,
  );
  const classMedian = durations.length >= 3 ? median(durations) : null;
  // An easy paper lifts everybody: compare a student's jump with the class.
  const scores = submitted.flatMap((r) => (r.score == null ? [] : [r.score]));
  const medianScore = scores.length >= 5 ? median(scores)! : null;
  const jumps = submitted.flatMap((r) =>
    r.correctCount != null && r.total && r.practice.answers >= 20
      ? [r.correctCount / r.total - r.practice.correct / r.practice.answers]
      : [],
  );
  const medianJump = jumps.length >= 5 ? median(jumps)! : 0;

  // How many of those who got a question answered it right.
  const tally = new Map<string, { n: number; ok: number }>();
  for (const run of submitted)
    for (const q of run.questions) {
      const t = tally.get(q.id) ?? { n: 0, ok: 0 };
      t.n++;
      if (run.correct[q.id]) t.ok++;
      tally.set(q.id, t);
    }
  const classRate = (id: string) => {
    const t = tally.get(id);
    return t && t.n >= 5 ? t.ok / t.n : null;
  };

  const times = new Map(runs.map((run) => [run.runId, timing(run)]));
  /** One run on one part of the paper. */
  const part = (run: IntegrityRunInput, kind: QuestionKind) => {
    const list = run.questions.filter((q) => kindOf(q) === kind);
    const gapOf = times.get(run.runId)!.gapOf;
    return {
      total: list.length,
      correct: list.filter((q) => run.correct[q.id]).length,
      seconds: median(
        list.flatMap((q) => (gapOf.has(q.id) ? [gapOf.get(q.id)!] : [])),
      ),
    };
  };
  const classPart = new Map(
    QUESTION_PARTS.map(([kind]) => {
      const parts = submitted
        .map((run) => part(run, kind))
        .filter((p) => p.total);
      const total = parts.reduce((n, p) => n + p.total, 0);
      const seconds = parts.flatMap((p) =>
        p.seconds == null ? [] : [p.seconds],
      );
      return [
        kind,
        {
          rate:
            parts.length >= 5
              ? parts.reduce((n, p) => n + p.correct, 0) / total
              : null,
          seconds: seconds.length >= 5 ? median(seconds) : null,
        },
      ] as const;
    }),
  );
  const questionSeconds = new Map<string, number>();
  for (const id of tally.keys()) {
    const seen = submitted.flatMap((run) => {
      const s = times.get(run.runId)!.gapOf.get(id);
      return s == null ? [] : [s];
    });
    if (seen.length >= 5) questionSeconds.set(id, median(seen)!);
  }

  // Identical wrong answers between two students of the same paper.
  const wrongs = new Map(
    runs.map((run) => [
      run.runId,
      run.questions.filter(
        (q) => run.answers[q.id] != null && !run.correct[q.id],
      ),
    ]),
  );
  // Chance that two students who both missed a question picked the same wrong
  // answer: from what the REST of the class picked, smoothed toward an even
  // split over three distractors (free-text answers rarely match by chance).
  const matchChance = (id: string, a: IntegrityRunInput, b: IntegrityRunInput) => {
    if (typeof a.answers[id] === "string") return 0.1;
    const counts = new Map<string, number>();
    let n = 0;
    for (const run of runs)
      if (
        run.studentId !== a.studentId &&
        run.studentId !== b.studentId &&
        run.answers[id] != null &&
        !run.correct[id]
      ) {
        const key = JSON.stringify(run.answers[id]);
        counts.set(key, (counts.get(key) ?? 0) + 1);
        n++;
      }
    const seen = [...counts.values()];
    return (
      seen.reduce((sum, c) => sum + ((c + 2 / 3) / (n + 2)) ** 2, 0) +
      Math.max(0, 3 - seen.length) * (2 / 3 / (n + 2)) ** 2
    );
  };
  const copies = new Map<string, { note: string; strong: boolean }[]>();
  for (let i = 0; i < runs.length; i++)
    for (let j = i + 1; j < runs.length; j++) {
      const a = runs[i],
        b = runs[j];
      if (a.studentId === b.studentId) continue;
      if (earlier.get(a.runId)!.length || earlier.get(b.runId)!.length) continue;
      const bothWrong = wrongs
        .get(a.runId)!
        .filter((q) => b.answers[q.id] != null && !b.correct[q.id]);
      const shared = bothWrong.filter((q) =>
        same(a.answers[q.id], b.answers[q.id]),
      ).length;
      const fewer = Math.min(
        wrongs.get(a.runId)!.length,
        wrongs.get(b.runId)!.length,
      );
      if (shared < 4 || shared < fewer * 0.7) continue;
      const luck = atLeast(
        bothWrong.map((q) => Math.min(1, matchChance(q.id, a, b))),
        shared,
      );
      if (luck >= 0.03) continue;
      const strong = luck < 0.005;
      const gap =
        a.submittedAt != null && b.submittedAt != null
          ? Math.abs(a.submittedAt - b.submittedAt) / 60000
          : null;
      const note = (other: IntegrityRunInput) =>
        `${other.studentName}: ${shared} câu sai chọn giống hệt nhau${gap != null && gap <= 5 ? `, nộp cách nhau ${Math.round(gap)} phút` : ""}`;
      for (const [one, other] of [
        [a, b],
        [b, a],
      ])
        copies.set(one.runId, [
          ...(copies.get(one.runId) ?? []),
          { note: note(other), strong },
        ]);
    }

  // The same browser used by two accounts on this paper.
  const devices = new Map<string, string[]>();
  const ips = new Map<string, string[]>();
  for (const run of runs) {
    const c = run.client;
    if (!c) continue;
    if (c.deviceId)
      devices.set(c.deviceId, [...(devices.get(c.deviceId) ?? []), run.runId]);
    const ipKey = `${c.ip}|${c.device}`;
    ips.set(ipKey, [...(ips.get(ipKey) ?? []), run.runId]);
  }
  const byRun = new Map(runs.map((r) => [r.runId, r]));
  const others = (ids: string[], run: IntegrityRunInput) => [
    ...new Set(
      ids
        .map((id) => byRun.get(id)!)
        .filter((r) => r.studentId !== run.studentId)
        .map((r) => r.studentName),
    ),
  ];

  return runs.map((run): IntegrityReportRow => {
    const flags: IntegrityFlag[] = [];
    const add = (
      group: IntegrityFlagGroup,
      code: string,
      weight: number,
      label: string,
    ) => flags.push({ group, code, weight, label });
    const duration =
      run.submittedAt != null ? (run.submittedAt - run.startedAt) / 1000 : null;
    const accuracy =
      run.correctCount != null && run.total
        ? run.correctCount / run.total
        : null;
    const highScore = run.score != null && run.score >= 8;
    const before = earlier.get(run.runId)!;
    const retake = before.length > 0;
    const answered = answeredCount(run);
    // Leaving the paper or hurrying brought nothing to someone who still got
    // most answers wrong: keep it as a note.
    const gained =
      run.correctCount == null ||
      (answered >= run.total * 0.3 && run.correctCount / answered >= 0.5);
    if (retake) {
      const blank = before.every((r) => answeredCount(r) < r.total * 0.3);
      const previous = before[before.length - 1];
      const quick =
        duration != null && classMedian != null && duration < classMedian * 0.6;
      if (blank && highScore)
        add(
          "ability",
          "peek",
          quick ? 2 : 1,
          `Lần đầu mở đề mà gần như bỏ trống (${answeredCount(previous)}/${previous.total} câu), xem được đáp án rồi làm lại đạt ${point(run.score!)} điểm`,
        );
      else
        add(
          "ability",
          "retake",
          0,
          `Làm lại lần ${before.length + 1} sau khi đã xem đáp án${previous.score == null ? "" : ` (lần trước ${point(previous.score)} điểm)`}`,
        );
    }

    // Against the class and against the time the teacher allowed: when the
    // whole class hurries, only the second one still shows it.
    const limit = timeLimit(run);
    if (!retake && duration != null && highScore) {
      const ofClass = classMedian ? duration / classMedian : null,
        ofLimit = limit ? duration / limit : null;
      const weight = Math.max(
        ofClass == null ? 0 : ofClass < 0.25 ? 3 : ofClass < 0.4 ? 2 : 0,
        ofLimit == null
          ? 0
          : ofLimit < 0.1
            ? 3
            : ofLimit < 0.15
              ? 2
              : ofLimit < 0.25 && (ofClass ?? 0) < 0.7
                ? 1
                : 0,
      );
      if (weight)
        add(
          "speed",
          "fast",
          weight,
          `${weight === 3 ? "Làm cực nhanh" : weight === 2 ? "Làm nhanh bất thường" : "Làm khá nhanh"}: ${minutes(duration)}${ofLimit == null ? "" : `, chỉ ${percent(ofLimit)} thời gian cho phép (${minutes(limit!)})`}${classMedian ? `, trung vị lớp ${minutes(classMedian)}` : ""}, vẫn đạt ${point(run.score!)} điểm`,
        );
    }
    const practiceAccuracy = run.practice.answers
      ? run.practice.correct / run.practice.answers
      : null;
    if (
      !retake &&
      accuracy != null &&
      practiceAccuracy != null &&
      run.practice.answers >= 20 &&
      accuracy >= 0.7 &&
      accuracy - practiceAccuracy >= 0.3 &&
      accuracy - practiceAccuracy - medianJump >= 0.2
    )
      add(
        "ability",
        "gap",
        2,
        `Bài này đúng ${percent(accuracy)}, cao hơn hẳn luyện tập (lần đầu làm mỗi câu chỉ đúng ${percent(practiceAccuracy)}, ${run.practice.answers} câu)`,
      );
    if (
      !retake &&
      run.score != null &&
      run.history.average != null &&
      run.history.count >= 2 &&
      run.score >= 8 &&
      run.score - run.history.average >= 3 &&
      (medianScore == null || run.score - medianScore >= 1)
    )
      add(
        "ability",
        "history",
        2,
        `Điểm cao vượt các bài trước: ${point(run.score)} so với trung bình ${point(run.history.average)} (${run.history.count} bài)`,
      );

    // Right on what the class finds hard, wrong on what it finds easy.
    let hard = 0,
      hardRight = 0,
      easy = 0,
      easyWrong = 0;
    for (const q of run.questions) {
      const rate = classRate(q.id);
      if (rate == null) continue;
      if (rate < 0.4) {
        hard++;
        if (run.correct[q.id]) hardRight++;
      } else if (rate >= 0.75) {
        easy++;
        if (!run.correct[q.id]) easyWrong++;
      }
    }
    if (!retake && hard >= 3 && hardRight / hard >= 0.7 && easy >= 3 && easyWrong / easy >= 0.3)
      add(
        "ability",
        "difficulty",
        2,
        `Đúng ${hardRight}/${hard} câu khó (lớp ít người đúng) nhưng sai ${easyWrong}/${easy} câu dễ`,
      );

    if (
      !retake &&
      classMedian &&
      duration != null &&
      highScore &&
      duration < classMedian * 0.6
    ) {
      const done = new Set(
        runs
          .filter(
            (r) =>
              r.studentId !== run.studentId &&
              r.submittedAt != null &&
              r.submittedAt < run.startedAt,
          )
          .map((r) => r.studentId),
      ).size;
      if (done >= 5)
        add(
          "copy",
          "late",
          1,
          `Làm sau khi ${done} bạn đã nộp cùng đề, nhanh hơn hẳn lớp và đạt ${point(run.score!)} điểm (đề có thể đã lộ)`,
        );
    }

    // Right on the parts that must be worked out, weak on the easier one.
    const parts = Object.fromEntries(
      QUESTION_PARTS.map(([kind]) => [kind, part(run, kind)]),
    ) as Record<QuestionKind, ReturnType<typeof part>>;
    const choice = parts["multiple-choice"];
    const long = {
      total: parts["true-false"].total + parts["short-answer"].total,
      correct: parts["true-false"].correct + parts["short-answer"].correct,
    };
    const lead = (p: { correct: number; total: number }) => {
      let expected = 0;
      for (const kind of ["true-false", "short-answer"] as const)
        expected += (classPart.get(kind)!.rate ?? 0) * parts[kind].total;
      return (
        p.correct / p.total -
        expected / p.total -
        (choice.correct / choice.total -
          (classPart.get("multiple-choice")!.rate ?? 0))
      );
    };
    if (
      !retake &&
      choice.total >= 5 &&
      long.total >= 4 &&
      classPart.get("multiple-choice")!.rate != null &&
      long.correct / long.total >= 0.75 &&
      long.correct / long.total - choice.correct / choice.total >= 0.25 &&
      lead(long) >= 0.35
    )
      add(
        "ability",
        "profile",
        2,
        `Đúng ${long.correct}/${long.total} câu Đúng/Sai và trả lời ngắn (khó đoán mò) nhưng trắc nghiệm chỉ đúng ${choice.correct}/${choice.total}, ngược với cả lớp`,
      );

    const { gapOf, pauseOf, ordered } = times.get(run.runId)!;
    // How little time counts as too fast for a question: by its kind, less
    // when the teacher gave little time or the class also found it quick.
    const shares = run.questions.reduce(
      (n, q) => n + TIME_SHARE[kindOf(q)],
      0,
    );
    const expected = (kind: QuestionKind) =>
      limit ? (limit / shares) * TIME_SHARE[kind] : null;
    const kindLimit = (kind: QuestionKind) =>
      Math.min(FAST_SECONDS[kind], (expected(kind) ?? Infinity) * 0.15);
    const tooFast = (q: { id: string; kind?: string }) =>
      gapOf.has(q.id) &&
      gapOf.get(q.id)! <
        Math.min(
          kindLimit(kindOf(q)),
          (questionSeconds.get(q.id) ?? Infinity) * 0.5,
        );
    const gaps = [...gapOf.values()];
    const medianGap = median(gaps);
    const rushed = run.questions.filter(tooFast);
    const rushedRight = rushed.filter((q) => run.correct[q.id]);
    const rushedLong = rushed.filter((q) => kindOf(q) !== "multiple-choice");
    const longRight = rushedLong.filter((q) => run.correct[q.id]).length;
    // Mostly right although there was no time to work it out. A short answer
    // or four ý are hardly right by luck, so three of them are enough.
    const many =
      gaps.length >= 5 &&
      rushedRight.length >= Math.max(4, gaps.length * 0.4) &&
      rushedRight.length / rushed.length >= 0.7;
    const manyLong = longRight >= 3 && longRight / rushedLong.length >= 0.7;
    if (!retake && (many || manyLong))
      add(
        "speed",
        "quick",
        many && manyLong ? 3 : 2,
        `Đúng quá nhanh so với loại câu: ${QUESTION_PARTS.flatMap(([kind]) => {
          const n = rushedRight.filter((q) => kindOf(q) === kind).length;
          return n
            ? [
                `${n} câu ${KIND_NAME[kind]} dưới ${Math.ceil(kindLimit(kind))} giây`,
              ]
            : [];
        }).join(", ")}`,
      );
    const quickHard = run.questions.filter(
      (q) =>
        run.correct[q.id] &&
        (classRate(q.id) ?? 1) < 0.5 &&
        (gapOf.get(q.id) ?? Infinity) < 10,
    ).length;
    if (!retake && quickHard >= 3)
      add(
        "speed",
        "hardquick",
        2,
        `Đúng ${quickHard} câu khó (dưới nửa lớp làm được), mỗi câu chưa đến 10 giây`,
      );
    if (
      !retake &&
      gaps.length >= 8 &&
      medianGap != null &&
      medianGap >= 15 &&
      accuracy != null &&
      accuracy >= 0.7
    ) {
      const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      const sd = Math.sqrt(
        gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length,
      );
      if (sd / mean < 0.3)
        add(
          "speed",
          "steady",
          1,
          `Nhịp trả lời đều bất thường: câu dễ hay khó, loại câu nào cũng khoảng ${Math.round(mean)} giây (giống chụp đề rồi chờ kết quả)`,
        );
    }
    // Four ý and calculations took no longer than picking A–D, though they
    // clearly did for the class.
    const longSeconds = (["true-false", "short-answer"] as const).flatMap(
      (kind) =>
        run.questions.flatMap((q) =>
          kindOf(q) === kind && gapOf.has(q.id) ? [gapOf.get(q.id)!] : [],
        ),
    );
    const classLong = (["true-false", "short-answer"] as const).flatMap(
      (kind) => classPart.get(kind)!.seconds ?? [],
    );
    const classChoice = classPart.get("multiple-choice")!.seconds;
    if (
      !retake &&
      !flags.some((f) => f.code === "steady") &&
      choice.total >= 5 &&
      choice.seconds != null &&
      longSeconds.length >= 4 &&
      long.correct / long.total >= 0.75 &&
      median(longSeconds)! < choice.seconds &&
      classChoice != null &&
      classLong.length > 0 &&
      Math.min(...classLong) >= classChoice * 1.3
    )
      add(
        "speed",
        "flat",
        1,
        `Câu Đúng/Sai và trả lời ngắn làm nhanh hơn cả trắc nghiệm (${Math.round(median(longSeconds)!)} so với ${Math.round(choice.seconds)} giây/câu) mà vẫn đúng ${long.correct}/${long.total}, trong khi lớp cần lâu hơn`,
      );
    // Only a pause well beyond the student's own pace, in a paper done well.
    for (
      let i = 0;
      !retake && accuracy != null && accuracy >= 0.7 && i < ordered.length;
      i++
    ) {
      const pause = pauseOf.get(ordered[i][0])!;
      if (pause < Math.max(120, 4 * (medianGap ?? 0))) continue;
      let burst = 1;
      while (
        i + burst < ordered.length &&
        ordered[i + burst][1] - ordered[i][1] <= 30000
      )
        burst++;
      const right = ordered
        .slice(i, i + burst)
        .filter(([id]) => run.correct[id]).length;
      // A burst of mostly wrong answers is guessing before time runs out.
      if (burst >= 5 && right / burst >= 0.7) {
        add(
          "speed",
          "burst",
          2,
          `Dừng ${minutes(pause)} rồi điền liền ${burst} câu trong 30 giây, đúng ${right}/${burst}`,
        );
        break;
      }
    }

    const twins = copies.get(run.runId) ?? [];
    if (twins.length)
      add(
        "copy",
        "copy",
        twins.length > 1 || twins[0].strong ? 3 : 1,
        `Giống bài của ${twins
          .slice(0, 3)
          .map((t) => t.note)
          .join("; ")}${twins.length > 3 ? ` và ${twins.length - 3} bạn khác` : ""}`,
      );
    if (run.client?.deviceId) {
      const names = others(devices.get(run.client.deviceId) ?? [], run);
      if (names.length)
        add(
          "copy",
          "device",
          names.length >= 3 ? 1 : 2,
          names.length >= 3
            ? `Cùng một trình duyệt với ${names.length} bạn (giống máy dùng chung)`
            : `Cùng một trình duyệt với ${names.join(", ")} (làm hộ hoặc dùng chung máy)`,
        );
    }
    if (run.client) {
      const names = others(
        ips.get(`${run.client.ip}|${run.client.device}`) ?? [],
        run,
      );
      // Many students on one IP is the school network, not a signal.
      if (names.length && names.length <= 2)
        add(
          "copy",
          "network",
          0,
          `Cùng mạng và loại máy (${run.client.device}) với ${names.join(", ")}`,
        );
    }

    // Alt+Tab leaves the tab and full screen at once: one absence.
    const forced = run.reason === "tabs";
    const absences: number[] = [];
    for (const at of [...(run.leaveTimes ?? [])].sort((a, b) => a - b))
      if (
        (forced ||
          run.submittedAt == null ||
          at <= run.submittedAt - SUBMIT_MS) &&
        !(at - (absences.at(-1) ?? -Infinity) < 5000)
      )
        absences.push(at);
    const away = run.leaveTimes
      ? absences.length
      : Math.max(run.tabWarnings, run.fullscreenExits);
    if (away)
      add(
        "leave",
        run.tabWarnings ? "tabs" : "fullscreen",
        !gained ? 0 : away >= 3 ? 2 : away === 2 || forced ? 1 : 0,
        `${run.tabWarnings ? "Rời bài" : "Thoát toàn màn hình"} ${away} lần${forced ? ", bị tự nộp" : ""}${!gained ? " nhưng phần đã làm ít hoặc sai nhiều" : away === 1 && !forced ? " (có thể do vô tình)" : ""}`,
      );
    if (run.falseLeaves)
      add(
        "leave",
        "falseleave",
        0,
        `${run.falseLeaves} lần app tính nhầm là rời bài khi em bấm sang câu lúc chưa trả lời (lỗi đã sửa 25/12/2026)${forced ? ", nên có thể em bị tự nộp oan" : ""}`,
      );
    // Left the paper, came back and got the next question right.
    const after = new Set<string>();
    let returns = 0;
    for (const at of absences) {
      const next = ordered.find(([, t]) => t > at);
      if (!next || next[1] - at > 90000 || after.has(next[0])) continue;
      returns++;
      after.add(next[0]);
    }
    const rightAfter = [...after].filter((id) => run.correct[id]);
    const rest = run.questions.filter(
      (q) => !after.has(q.id) && run.answers[q.id] != null,
    );
    const restRate = rest.length
      ? rest.filter((q) => run.correct[q.id]).length / rest.length
      : 1;
    // For someone right almost everywhere this shows nothing.
    if (
      !retake &&
      rightAfter.length >= 2 &&
      rightAfter.length / returns >= 0.75 &&
      (restRate <= 0.7 || rightAfter.some((id) => (classRate(id) ?? 1) < 0.5))
    )
      add(
        "leave",
        "lookup",
        2,
        `Rời bài rồi quay lại trả lời đúng ngay câu kế tiếp: ${rightAfter.length}/${returns} lần`,
      );

    const weight = (Object.keys(GROUP_CAP) as IntegrityFlagGroup[]).reduce(
      (sum, group) =>
        sum +
        Math.min(
          GROUP_CAP[group],
          flags
            .filter((f) => f.group === group)
            .reduce((n, f) => n + f.weight, 0),
        ),
      0,
    );
    const level = weight >= 4 ? "high" : weight >= 2 ? "watch" : "ok";
    const details: IntegrityQuestionDetail[] = run.questions.map((q) => ({
      text: short(q.text),
      correct: !!run.correct[q.id],
      classRate: classRate(q.id),
      seconds: gapOf.has(q.id) ? Math.round(gapOf.get(q.id)!) : null,
      kind: kindOf(q),
      tooFast: !!run.correct[q.id] && tooFast(q),
    }));
    const kinds = QUESTION_PARTS.flatMap(([kind]): IntegrityKindStat[] => {
      const own = parts[kind],
        other = classPart.get(kind)!;
      const whole = (n: number | null) => (n == null ? null : Math.round(n));
      return own.total
        ? [
            {
              kind,
              total: own.total,
              correct: own.correct,
              classRate: other.rate,
              seconds: whole(own.seconds),
              classSeconds: whole(other.seconds),
              expectedSeconds: whole(expected(kind)),
              tooFast: rushedRight.filter((q) => kindOf(q) === kind).length,
            },
          ]
        : [];
    });
    const askAbout =
      level === "ok"
        ? []
        : run.questions
            .filter((q) => run.correct[q.id] && (classRate(q.id) ?? 1) < 0.6)
            .sort((a, b) => classRate(a.id)! - classRate(b.id)!)
            .slice(0, 3)
            .map((q) => short(q.text));
    flags.sort((a, b) => b.weight - a.weight);
    return {
      runId: run.runId,
      studentName: run.studentName,
      ...(run.paperTitle ? { paperTitle: run.paperTitle } : {}),
      status: run.status,
      score: run.score,
      correctCount: run.correctCount,
      total: run.total,
      durationSeconds: duration == null ? null : Math.round(duration),
      timeLimitSeconds: limit == null ? null : Math.round(limit),
      kinds,
      medianAnswerSeconds: medianGap == null ? null : Math.round(medianGap),
      practiceAnswers: run.practice.answers,
      practiceAccuracy,
      historyCount: run.history.count,
      historyAverage:
        run.history.average == null
          ? null
          : Math.round(run.history.average * 10) / 10,
      tabWarnings: run.tabWarnings,
      fullscreenExits: run.fullscreenExits,
      counted: measures(run, before),
      device: run.client?.device ?? null,
      level,
      weight,
      flags,
      askAbout,
      details,
    };
  });
}

export function analyzeIntegrity(runs: IntegrityRunInput[]) {
  const groups = new Map<string, IntegrityRunInput[]>();
  for (const run of runs)
    groups.set(run.group ?? "", [...(groups.get(run.group ?? "") ?? []), run]);
  const rows = [...groups.values()].flatMap(analyzeGroup);
  rows.sort(
    (a, b) =>
      b.weight - a.weight || a.studentName.localeCompare(b.studentName, "vi"),
  );
  const durations = rows.flatMap((r) =>
    r.counted && r.durationSeconds != null ? [r.durationSeconds] : [],
  );
  const classMedian = durations.length >= 3 ? median(durations) : null;
  return {
    classMedianSeconds: classMedian == null ? null : Math.round(classMedian),
    hasTiming: runs.some((r) => r.answerEvents.length > 0),
    rows,
  };
}
