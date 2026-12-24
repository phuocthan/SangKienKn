// Integrity options for Thi thử and Kiểm tra online (18/12/2026).
// Watermark is always shown; the other options are chosen per exam.
import type { QuestionKind } from "./question-types";

/** Parts of a paper in the 2018 format, in display order. */
export const QUESTION_PARTS: readonly [QuestionKind, string][] = [
  ["multiple-choice", "Phần I · Nhiều phương án"],
  ["true-false", "Phần II · Đúng/Sai"],
  ["short-answer", "Phần III · Trả lời ngắn"],
];
/** Questions drawn per part; a missing part keeps all its questions. */
export type DrawCounts = Partial<Record<QuestionKind, number>>;
export const kindOf = (q: { kind?: string }) =>
  (q.kind ?? "multiple-choice") as QuestionKind;
export function kindCounts(questions: { kind?: string }[]) {
  const counts: Record<QuestionKind, number> = {
    "multiple-choice": 0,
    "true-false": 0,
    "short-answer": 0,
  };
  for (const q of questions) counts[kindOf(q)]++;
  return counts;
}

export type ExamIntegrity = {
  /** Shuffle A–D of multiple-choice questions for every student. */
  shuffleChoices: boolean;
  /** One question at a time; passed questions cannot be reopened. */
  sequential: boolean;
  /** Ask the student to work in full screen; exits are reported. */
  fullscreen: boolean;
  /** Legacy (18/12 morning): random questions of the whole paper. */
  drawCount: number | null;
  /** Random questions per part, e.g. 10 of 20 in Phần I (null = all). */
  drawCounts: DrawCounts | null;
};

export const NO_INTEGRITY: ExamIntegrity = {
  shuffleChoices: false,
  sequential: false,
  fullscreen: false,
  drawCount: null,
  drawCounts: null,
};

/** Defaults offered when a teacher creates a new exam. */
export const DEFAULT_INTEGRITY: ExamIntegrity = {
  shuffleChoices: true,
  sequential: false,
  fullscreen: true,
  drawCount: null,
  drawCounts: null,
};

export function parseIntegrity(value: unknown): ExamIntegrity {
  if (value === undefined || value === null) return { ...NO_INTEGRITY };
  if (typeof value !== "object" || Array.isArray(value))
    throw new Error("Tùy chọn chống gian lận không hợp lệ.");
  const v = value as Record<string, unknown>;
  const flag = (key: string) => {
    if (v[key] === undefined) return false;
    if (typeof v[key] !== "boolean")
      throw new Error("Tùy chọn chống gian lận không hợp lệ.");
    return v[key] as boolean;
  };
  let drawCount: number | null = null;
  if (v.drawCount !== undefined && v.drawCount !== null) {
    if (
      typeof v.drawCount !== "number" ||
      !Number.isInteger(v.drawCount) ||
      v.drawCount < 1 ||
      v.drawCount > 100
    )
      throw new Error("Số câu mỗi học sinh phải là số nguyên từ 1 đến 100.");
    drawCount = v.drawCount;
  }
  let drawCounts: DrawCounts | null = null;
  if (v.drawCounts !== undefined && v.drawCounts !== null) {
    if (typeof v.drawCounts !== "object" || Array.isArray(v.drawCounts))
      throw new Error("Số câu rút theo phần không hợp lệ.");
    drawCounts = {};
    for (const [kind, n] of Object.entries(v.drawCounts)) {
      if (!QUESTION_PARTS.some(([k]) => k === kind))
        throw new Error("Số câu rút theo phần không hợp lệ.");
      if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 100)
        throw new Error("Số câu rút mỗi phần phải là số nguyên từ 1 đến 100.");
      drawCounts[kind as QuestionKind] = n;
    }
    if (!Object.keys(drawCounts).length) drawCounts = null;
  }
  return {
    shuffleChoices: flag("shuffleChoices"),
    sequential: flag("sequential"),
    fullscreen: flag("fullscreen"),
    drawCount,
    drawCounts,
  };
}

/** Questions each student gets from a paper with these part sizes. */
export function drawnCount(
  settings: ExamIntegrity,
  counts: Record<QuestionKind, number>,
) {
  let total = 0;
  for (const [kind] of QUESTION_PARTS)
    total += Math.min(counts[kind], settings.drawCounts?.[kind] ?? counts[kind]);
  return settings.drawCount ? Math.min(total, settings.drawCount) : total;
}

/** Why the draw cannot be taken from this paper, or "". */
export function drawPlanError(
  settings: ExamIntegrity,
  counts: Record<QuestionKind, number>,
) {
  const total = counts["multiple-choice"] + counts["true-false"] + counts["short-answer"];
  if (settings.drawCount && settings.drawCount > total)
    return "Số câu mỗi học sinh không được nhiều hơn số câu của đề.";
  for (const [kind, label] of QUESTION_PARTS) {
    const n = settings.drawCounts?.[kind];
    if (n != null && n > counts[kind])
      return `${label}: đề chỉ có ${counts[kind]} câu, không rút được ${n} câu.`;
  }
  return "";
}

// Choices that point at other choices ("Cả A và B", "Tất cả đều đúng")
// lose their meaning when reordered, so such questions keep A–D.
const RELATIVE_CHOICE =
  /tất cả|cả hai|cả ba|cả [abcd]\b|\b[abcd]\s*(và|,|hoặc)\s*[abcd]\b|đều đúng|đều sai|các (đáp án|phương án|ý|câu) trên|không có (đáp án|phương án|câu) nào|\bphương án [abcd]\b|\bđáp án [abcd]\b/i;

export function canShuffleChoices(q: { kind?: string; choices: string[] }) {
  return (
    (q.kind === undefined || q.kind === "multiple-choice") &&
    q.choices.length >= 2 &&
    !q.choices.some((c) => RELATIVE_CHOICE.test(c))
  );
}

export type RunIntegrityView = {
  sequential: boolean;
  /** Index of the question the student may answer now (sequential only). */
  position: number;
  fullscreen: boolean;
  /** Name and account shown faintly over the paper. */
  watermark: string;
};

/** One reason a run deserves a second look; weight 0 is only a note. */
export type IntegrityFlagGroup = "copy" | "ability" | "speed" | "leave";
export type IntegrityFlag = {
  code: string;
  label: string;
  weight: number;
  group: IntegrityFlagGroup;
};
export type IntegrityQuestionDetail = {
  text: string;
  correct: boolean;
  /** Share of the class (same paper) that got it right, if enough did it. */
  classRate: number | null;
  /** Time spent on it, all four ý of Đúng/Sai and later changes included. */
  seconds: number | null;
  kind?: QuestionKind;
  /** Right in less time than reading and working it out normally takes. */
  tooFast?: boolean;
};
/** One part of the paper (24/12/2026): the kinds take different times. */
export type IntegrityKindStat = {
  kind: QuestionKind;
  total: number;
  correct: number;
  classRate: number | null;
  /** Median seconds per question, for the student and for the class. */
  seconds: number | null;
  classSeconds: number | null;
  /** Share of the teacher's time limit for one question of this kind. */
  expectedSeconds: number | null;
  tooFast: number;
};
export type IntegrityReportRow = {
  runId: string;
  studentName: string;
  /** Săn thưởng: which paper the run used. */
  paperTitle?: string;
  status: string;
  score: number | null;
  correctCount: number | null;
  total: number;
  durationSeconds: number | null;
  /** Time the teacher allowed for this run. */
  timeLimitSeconds?: number | null;
  kinds?: IntegrityKindStat[];
  medianAnswerSeconds: number | null;
  /** First try of each practice question in this class. */
  practiceAnswers: number;
  practiceAccuracy: number | null;
  /** Other Thi thử, Kiểm tra online and Săn thưởng runs in the class. */
  historyCount: number;
  historyAverage: number | null;
  tabWarnings: number;
  fullscreenExits: number;
  /** First time on this paper, mostly answered: used for class figures. */
  counted?: boolean;
  device: string | null;
  level: "high" | "watch" | "ok";
  weight: number;
  flags: IntegrityFlag[];
  /** Questions to ask the student again: right here, missed by most. */
  askAbout: string[];
  details: IntegrityQuestionDetail[];
};
export type IntegrityReport = {
  classMedianSeconds: number | null;
  /** False when no run has answer times (exams before 18/12/2026). */
  hasTiming: boolean;
  settings: ExamIntegrity;
  rows: IntegrityReportRow[];
};
