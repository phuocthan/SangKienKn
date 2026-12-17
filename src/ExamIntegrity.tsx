import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "./api";
import {
  QUESTION_PARTS,
  drawPlanError,
  drawnCount,
  type ExamIntegrity,
  type IntegrityReport,
  type RunIntegrityView,
} from "../shared/exam-integrity";
import type { QuestionKind } from "../shared/question-types";
import "./exam-integrity.css";

/** Options a teacher sets when creating Thi thử or Kiểm tra online. */
export function IntegrityFields({
  value,
  onChange,
  parts,
  disabled,
}: {
  value: ExamIntegrity;
  onChange: (value: ExamIntegrity) => void;
  /** Questions per part of the uploaded paper; null for bank papers. */
  parts: Record<QuestionKind, number> | null;
  disabled?: boolean;
}) {
  const total = parts
    ? parts["multiple-choice"] + parts["true-false"] + parts["short-answer"]
    : 0;
  const drawing = value.drawCounts != null || value.drawCount != null;
  const set = (patch: Partial<ExamIntegrity>) => onChange({ ...value, ...patch });
  return (
    <fieldset className="integrity-fields" disabled={disabled}>
      <legend>Hạn chế gian lận</legend>
      <label>
        <input
          type="checkbox"
          checked={value.shuffleChoices}
          onChange={(e) => set({ shuffleChoices: e.target.checked })}
        />
        Đảo thứ tự đáp án A–D cho từng học sinh
      </label>
      <div className="integrity-draw-block">
        <label>
          <input
            type="checkbox"
            checked={drawing}
            disabled={!parts || !total}
            onChange={(e) =>
              set({
                drawCount: null,
                drawCounts:
                  e.target.checked && parts
                    ? Object.fromEntries(
                        QUESTION_PARTS.filter(([kind]) => parts[kind] > 0).map(
                          ([kind]) => [kind, Math.ceil(parts[kind] / 2)],
                        ),
                      )
                    : null,
              })
            }
          />
          Mỗi em một đề: rút ngẫu nhiên số câu theo từng phần
        </label>
        {!parts ? (
          <small>Chỉ dùng khi tải đề từ file.</small>
        ) : !total ? (
          <small>Tải đề lên để chọn số câu rút ở mỗi phần.</small>
        ) : (
          drawing && (
            <div className="integrity-parts">
              {QUESTION_PARTS.filter(([kind]) => parts[kind] > 0).map(
                ([kind, label]) => (
                  <label key={kind}>
                    <span>{label}</span>
                    <span className="integrity-part-input">
                      rút
                      <input
                        type="number"
                        aria-label={`Số câu rút ở ${label}`}
                        min={1}
                        max={parts[kind]}
                        value={value.drawCounts?.[kind] ?? parts[kind]}
                        onChange={(e) =>
                          set({
                            drawCount: null,
                            drawCounts: {
                              ...value.drawCounts,
                              [kind]: Number(e.target.value),
                            },
                          })
                        }
                      />
                      / {parts[kind]} câu
                    </span>
                  </label>
                ),
              )}
              <small>
                Mỗi em làm {drawnCount(value, parts)}/{total} câu, rút ngẫu
                nhiên riêng cho từng em.
              </small>
            </div>
          )
        )}
      </div>
      <label>
        <input
          type="checkbox"
          checked={value.sequential}
          onChange={(e) => set({ sequential: e.target.checked })}
        />
        Làm từng câu, không quay lại câu trước
      </label>
      <label>
        <input
          type="checkbox"
          checked={value.fullscreen}
          onChange={(e) => set({ fullscreen: e.target.checked })}
        />
        Làm bài ở chế độ toàn màn hình (ghi lại số lần thoát)
      </label>
      <small>
        Tên và tài khoản học sinh luôn hiện mờ trên bài thi. Câu có đáp án kiểu
        “Cả A và B”, “Tất cả đều đúng” giữ nguyên thứ tự.
      </small>
    </fieldset>
  );
}

export function integrityError(
  value: ExamIntegrity,
  parts: Record<QuestionKind, number> | null,
) {
  if (!parts) return "";
  for (const [kind, label] of QUESTION_PARTS) {
    const n = value.drawCounts?.[kind];
    if (n != null && (!Number.isInteger(n) || n < 1))
      return `${label}: số câu rút phải là số nguyên từ 1.`;
  }
  return drawPlanError(value, parts);
}

/** Faint repeated name and account over the paper. */
export function ExamWatermark({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <div className="exam-watermark" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <span key={i}>{text}</span>
      ))}
    </div>
  );
}

const fullscreenSupported = () =>
  typeof document !== "undefined" &&
  document.fullscreenEnabled &&
  typeof document.documentElement.requestFullscreen === "function";

/**
 * Covers the paper until the student enters full screen. Devices without the
 * Fullscreen API (iPhone Safari) are never blocked. Exits are reported once
 * each through onExit.
 */
export function FullscreenGate({
  active,
  onExit,
}: {
  active: boolean;
  onExit: () => void;
}) {
  const supported = fullscreenSupported();
  const [inside, setInside] = useState(() =>
    Boolean(typeof document !== "undefined" && document.fullscreenElement),
  );
  const [error, setError] = useState("");
  const exitRef = useRef(onExit);
  exitRef.current = onExit;
  const wasInside = useRef(inside);
  useEffect(() => {
    if (!active || !supported) return;
    const change = () => {
      const now = Boolean(document.fullscreenElement);
      if (wasInside.current && !now) exitRef.current();
      wasInside.current = now;
      setInside(now);
    };
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, [active, supported]);
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    },
    [],
  );
  const enter = useCallback(() => {
    setError("");
    document.documentElement
      .requestFullscreen()
      .catch(() =>
        setError("Trình duyệt không cho vào toàn màn hình. Hãy thử lại."),
      );
  }, []);
  if (!active || !supported || inside) return null;
  return (
    <div className="fullscreen-gate" role="dialog" aria-modal="true" aria-labelledby="fullscreen-gate-title">
      <div className="card">
        <h2 id="fullscreen-gate-title">Làm bài ở chế độ toàn màn hình</h2>
        <p>
          Bài này cần làm ở toàn màn hình. Mỗi lần thoát toàn màn hình sẽ được ghi
          lại cho giáo viên. Đồng hồ làm bài vẫn chạy.
        </p>
        {error && (
          <p className="error-banner" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="button primary" onClick={enter}>
          Vào toàn màn hình
        </button>
      </div>
    </div>
  );
}

export type { RunIntegrityView };

const duration = (seconds: number | null) =>
  seconds == null
    ? "—"
    : seconds < 60
      ? `${seconds} giây`
      : `${Math.floor(seconds / 60)} phút ${String(seconds % 60).padStart(2, "0")} giây`;
const pct = (n: number | null) => (n == null ? "—" : `${Math.round(n * 100)}%`);

/** Teacher report of runs that deserve a second look. */
export function IntegrityReportView({ url }: { url: string }) {
  const [report, setReport] = useState<IntegrityReport | null>(null);
  const [error, setError] = useState("");
  const [all, setAll] = useState(false);
  useEffect(() => {
    api<IntegrityReport>(url)
      .then(setReport)
      .catch((e) => setError(errorMessage(e)));
  }, [url]);
  if (error)
    return (
      <p className="error-banner" role="alert">
        {error}
      </p>
    );
  if (!report) return <p role="status">Đang phân tích bài làm…</p>;
  const flagged = report.rows.filter((row) => row.level !== "ok");
  const shown = all ? report.rows : flagged;
  return (
    <div className="integrity-report">
      <p className="muted">
        Đây là dấu hiệu để giáo viên hỏi lại, không phải kết luận gian lận. Một em
        học tốt vẫn có thể làm nhanh. Trung vị thời gian làm bài của lớp:{" "}
        <strong>{duration(report.classMedianSeconds)}</strong>.
      </p>
      <p>
        <strong>{report.rows.filter((r) => r.level === "high").length}</strong>{" "}
        bài nghi vấn cao ·{" "}
        <strong>{report.rows.filter((r) => r.level === "watch").length}</strong>{" "}
        bài cần xem · {report.rows.length} bài đã nộp.
      </p>
      <label className="integrity-all">
        <input
          type="checkbox"
          checked={all}
          onChange={(e) => setAll(e.target.checked)}
        />
        Hiện cả bài không có dấu hiệu
      </label>
      {!shown.length ? (
        <p className="muted">Không có bài nào có dấu hiệu bất thường.</p>
      ) : (
        <div className="mock-results-table">
          <table>
            <thead>
              <tr>
                <th>Học sinh</th>
                <th>Mức</th>
                <th>Điểm</th>
                <th>Thời gian</th>
                <th>Giây/câu</th>
                <th>Đúng luyện tập</th>
                <th>Dấu hiệu</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.runId} className={`integrity-${row.level}`}>
                  <td>{row.studentName}</td>
                  <td>
                    <span className={`integrity-level ${row.level}`}>
                      {row.level === "high"
                        ? "Nghi vấn cao"
                        : row.level === "watch"
                          ? "Cần xem"
                          : "Bình thường"}
                    </span>
                  </td>
                  <td>
                    {row.score == null
                      ? "—"
                      : row.score.toLocaleString("vi-VN", {
                          maximumFractionDigits: 2,
                        })}
                    {row.correctCount != null && (
                      <small>
                        {" "}
                        ({row.correctCount}/{row.total})
                      </small>
                    )}
                  </td>
                  <td>{duration(row.durationSeconds)}</td>
                  <td>{row.medianAnswerSeconds ?? "—"}</td>
                  <td>
                    {pct(row.practiceAccuracy)}
                    {row.practiceAnswers > 0 && (
                      <small> ({row.practiceAnswers} câu)</small>
                    )}
                  </td>
                  <td>
                    {row.flags.length ? (
                      <ul className="integrity-flags">
                        {row.flags.map((flag) => (
                          <li key={flag.code}>{flag.label}</li>
                        ))}
                      </ul>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
