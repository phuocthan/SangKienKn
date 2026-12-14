import {
  answerCorrect,
  questionKind,
  type AnswerQuestion,
  type QuestionKind,
} from "./question-types.js";

/** Points per question of each kind, set by the teacher for one exam. */
export type ExamPoints = Record<QuestionKind, number>;

export const EXAM_POINT_KINDS: { kind: QuestionKind; label: string }[] = [
  { kind: "multiple-choice", label: "TN nhiều phương án" },
  { kind: "true-false", label: "TN đúng/sai" },
  { kind: "short-answer", label: "TN trả lời ngắn" },
];

// Thang điểm theo cấu trúc đề của Bộ GD&ĐT từ 2025.
export const DEFAULT_EXAM_POINTS: ExamPoints = {
  "multiple-choice": 0.25,
  "true-false": 1,
  "short-answer": 0.25,
};

/** Share of a true/false question's points by number of wrong statements. */
const TRUE_FALSE_SHARE = [1, 0.5, 0.25, 0.1];

export function parseExamPoints(value: unknown): ExamPoints {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Điểm từng loại câu không hợp lệ.");
  const points = {} as ExamPoints;
  for (const { kind, label } of EXAM_POINT_KINDS) {
    const n = (value as Record<string, unknown>)[kind];
    if (
      typeof n !== "number" ||
      !Number.isFinite(n) ||
      n < 0 ||
      n > 10 ||
      Math.abs(Math.round(n * 100) - n * 100) > 1e-6
    )
      throw new Error(
        `Điểm mỗi câu ${label} cần từ 0 đến 10, tối đa 2 chữ số thập phân.`,
      );
    points[kind] = n;
  }
  return points;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Points one answer earns. True/false questions earn partial credit. */
export function questionPoints(
  q: AnswerQuestion,
  answer: unknown,
  points: ExamPoints,
  allowUnits = true,
) {
  const kind = questionKind(q);
  const full = points[kind];
  if (kind !== "true-false")
    return answerCorrect(q, answer, allowUnits) ? full : 0;
  const expected = q.correctAnswer ?? "";
  const given = typeof answer === "string" ? answer : "";
  const wrong = q.choices.filter((_, i) => given[i] !== expected[i]).length;
  if (wrong >= q.choices.length) return 0;
  return round2(full * (TRUE_FALSE_SHARE[wrong] ?? 0));
}

/** Total earned, maximum, and the score on a 10-point scale (2 decimals). */
export function gradeWithPoints(
  questions: AnswerQuestion[],
  answers: Record<string, unknown>,
  points: ExamPoints,
  idOf: (q: AnswerQuestion) => string,
  allowUnitsOf: (q: AnswerQuestion) => boolean = () => true,
) {
  let earned = 0,
    max = 0;
  for (const q of questions) {
    max += points[questionKind(q)];
    earned += questionPoints(q, answers[idOf(q)], points, allowUnitsOf(q));
  }
  earned = round2(earned);
  max = round2(max);
  return { earned, max, score: max ? round2((earned / max) * 10) : 0 };
}

/** Max points per kind for the given questions, for the form summary. */
export function pointsSummary(
  questions: AnswerQuestion[],
  points: ExamPoints,
) {
  const counts = Object.fromEntries(
    EXAM_POINT_KINDS.map(({ kind }) => [kind, 0]),
  ) as Record<QuestionKind, number>;
  for (const q of questions) counts[questionKind(q)]++;
  const max = round2(
    EXAM_POINT_KINDS.reduce(
      (sum, { kind }) => sum + counts[kind] * points[kind],
      0,
    ),
  );
  return { counts, max };
}
