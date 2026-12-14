import {
  DEFAULT_EXAM_POINTS,
  EXAM_POINT_KINDS,
  pointsSummary,
  type ExamPoints,
} from "../shared/exam-scoring";
import "./exam-points.css";
import type { AnswerQuestion } from "../shared/question-types";

const format = (n: number) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

/** Teacher sets points per question kind; the score is scaled to 10. */
export function ExamPointsFields({
  value,
  onChange,
  questions,
  disabled = false,
}: {
  value: ExamPoints;
  onChange: (points: ExamPoints) => void;
  /** Questions already in the paper; omit when they are drawn later. */
  questions?: AnswerQuestion[];
  disabled?: boolean;
}) {
  const summary = questions ? pointsSummary(questions, value) : null;
  return (
    <fieldset className="exam-points" disabled={disabled}>
      <legend>Tính điểm theo loại câu</legend>
      <p className="muted">
        Điểm cho mỗi câu. Câu đúng/sai chấm theo số ý đúng: đúng 1 ý được 10%,
        2 ý 25%, 3 ý 50%, đủ 4 ý 100% điểm câu. Điểm bài được quy về thang 10.
      </p>
      <div className="exam-points-grid">
        {EXAM_POINT_KINDS.map(({ kind, label }) => (
          <label key={kind}>
            {label}
            <input
              type="number"
              inputMode="decimal"
              min={0}
              max={10}
              step={0.05}
              required
              aria-label={`Điểm mỗi câu ${label}`}
              value={Number.isNaN(value[kind]) ? "" : value[kind]}
              onChange={(e) =>
                onChange({ ...value, [kind]: e.target.valueAsNumber })
              }
            />
            {summary && (
              <small>
                {summary.counts[kind]} câu ·{" "}
                {format(summary.counts[kind] * (value[kind] || 0))} điểm
              </small>
            )}
          </label>
        ))}
      </div>
      <p className="exam-points-total">
        {summary
          ? summary.counts["multiple-choice"] +
              summary.counts["true-false"] +
              summary.counts["short-answer"] >
            0
            ? `Tổng điểm tối đa của đề: ${format(summary.max)} (quy về thang 10 khi chấm).`
            : "Tải đề để xem tổng điểm tối đa."
          : "Tổng điểm tối đa được tính khi chốt đề; điểm bài quy về thang 10."}
      </p>
      <button
        type="button"
        className="text-button"
        onClick={() => onChange({ ...DEFAULT_EXAM_POINTS })}
      >
        Dùng mặc định (0,25 · 1 · 0,25)
      </button>
    </fieldset>
  );
}

/** Rejects empty or out-of-range inputs before sending. */
export function examPointsError(points: ExamPoints) {
  for (const { kind, label } of EXAM_POINT_KINDS) {
    const n = points[kind];
    if (!Number.isFinite(n) || n < 0 || n > 10)
      return `Nhập điểm mỗi câu ${label} từ 0 đến 10.`;
  }
  return "";
}

/** Rounds to 2 decimals so 0.1 + float noise passes server validation. */
export const cleanExamPoints = (points: ExamPoints): ExamPoints =>
  Object.fromEntries(
    Object.entries(points).map(([k, n]) => [k, Math.round(n * 100) / 100]),
  ) as ExamPoints;
