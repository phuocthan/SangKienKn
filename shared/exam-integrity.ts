// Integrity options for Thi thử and Kiểm tra online (18/12/2026).
// Watermark is always shown; the other options are chosen per exam.

export type ExamIntegrity = {
  /** Shuffle A–D of multiple-choice questions for every student. */
  shuffleChoices: boolean;
  /** One question at a time; passed questions cannot be reopened. */
  sequential: boolean;
  /** Ask the student to work in full screen; exits are reported. */
  fullscreen: boolean;
  /** Each student gets this many random questions of the paper (null = all). */
  drawCount: number | null;
};

export const NO_INTEGRITY: ExamIntegrity = {
  shuffleChoices: false,
  sequential: false,
  fullscreen: false,
  drawCount: null,
};

/** Defaults offered when a teacher creates a new exam. */
export const DEFAULT_INTEGRITY: ExamIntegrity = {
  shuffleChoices: true,
  sequential: false,
  fullscreen: true,
  drawCount: null,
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
  return {
    shuffleChoices: flag("shuffleChoices"),
    sequential: flag("sequential"),
    fullscreen: flag("fullscreen"),
    drawCount,
  };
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

export type IntegrityFlag = { code: string; label: string };
export type IntegrityReportRow = {
  runId: string;
  studentName: string;
  status: string;
  score: number | null;
  correctCount: number | null;
  total: number;
  durationSeconds: number | null;
  medianAnswerSeconds: number | null;
  practiceAnswers: number;
  practiceAccuracy: number | null;
  tabWarnings: number;
  fullscreenExits: number;
  level: "high" | "watch" | "ok";
  flags: IntegrityFlag[];
};
export type IntegrityReport = {
  classMedianSeconds: number | null;
  settings: ExamIntegrity;
  rows: IntegrityReportRow[];
};
