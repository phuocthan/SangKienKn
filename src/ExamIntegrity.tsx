import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "./api";
import {
  QUESTION_PARTS,
  drawPlanError,
  drawnCount,
  type ExamIntegrity,
  type IntegrityReport,
  type IntegrityReportRow,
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

export const duration = (seconds: number | null) =>
  seconds == null
    ? "—"
    : seconds < 60
      ? `${seconds} giây`
      : `${Math.floor(seconds / 60)} phút ${String(seconds % 60).padStart(2, "0")} giây`;
const pct = (n: number | null) => (n == null ? "—" : `${Math.round(n * 100)}%`);
const num = (n: number) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
const LEVEL = {
  high: "Nghi vấn cao",
  watch: "Cần xem",
  ok: "Bình thường",
} as const;

function RowDetails({ row }: { row: IntegrityReportRow }) {
  return (
    <div className="integrity-details">
      {row.askAbout.length > 0 && (
        <div>
          <strong>Gợi ý hỏi lại</strong> (câu em làm đúng nhưng phần lớn lớp
          làm sai):
          <ol>
            {row.askAbout.map((text, i) => (
              <li key={i}>{text}</li>
            ))}
          </ol>
        </div>
      )}
      <p className="muted">
        {row.device ? `Thiết bị: ${row.device}. ` : ""}
        {row.historyCount
          ? `Điểm trung bình ${row.historyCount} bài khác trong lớp: ${num(row.historyAverage ?? 0)}. `
          : "Chưa có bài kiểm tra khác để so sánh. "}
        {row.practiceAnswers
          ? `Luyện tập: ${row.practiceAnswers} câu, lần đầu làm đúng ${pct(row.practiceAccuracy)}.`
          : "Chưa luyện tập trong lớp này."}
      </p>
      <table className="integrity-question-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Câu hỏi</th>
            <th>Kết quả</th>
            <th>Lớp làm đúng</th>
            <th>Thời gian</th>
          </tr>
        </thead>
        <tbody>
          {row.details.map((q, i) => (
            <tr
              key={i}
              className={
                q.correct && q.classRate != null && q.classRate < 0.4
                  ? "integrity-hard-right"
                  : undefined
              }
            >
              <td>{i + 1}</td>
              <td>{q.text}</td>
              <td>{q.correct ? "Đúng" : "Sai/bỏ trống"}</td>
              <td>{pct(q.classRate)}</td>
              <td>{q.seconds == null ? "—" : `${q.seconds} giây`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Săn thưởng names each run "… · Đề 1"; older single papers have no number. */
const paperSlot = (title?: string) =>
  Number(/· Đề ([1-3])$/.exec(title ?? "")?.[1] ?? 0);
const middle = (values: number[]) => {
  if (values.length < 3) return null;
  const s = [...values].sort((a, b) => a - b),
    m = Math.floor(s.length / 2);
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
};

/**
 * Teacher report of runs that deserve a second look. `huntSlots` (Săn thưởng)
 * lists the uploaded papers, so the report is read one paper at a time.
 */
export function IntegrityReportView({
  url,
  huntSlots,
}: {
  url: string;
  huntSlots?: number[];
}) {
  const [slot, setSlot] = useState<number | null>(null);
  const [report, setReport] = useState<IntegrityReport | null>(null);
  const [error, setError] = useState("");
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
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
  const slots = huntSlots
    ? [1, 2, 3, 0].map((n) => ({
        slot: n,
        rows: report.rows.filter((row) => paperSlot(row.paperTitle) === n),
      }))
    : null;
  const current =
    slot ?? slots?.find((paper) => paper.rows.length)?.slot ?? 1;
  const rows = slots
    ? slots.find((paper) => paper.slot === current)!.rows
    : report.rows;
  const flagged = rows.filter((row) => row.level !== "ok");
  const shown = all ? rows : flagged;
  // A chapter reopened with another paper set can hold two "Đề 1".
  const papers = new Set(rows.map((row) => row.paperTitle)).size > 1;
  const medianSeconds = slots
    ? middle(
        rows.flatMap((row) =>
          row.durationSeconds == null ? [] : [row.durationSeconds],
        ),
      )
    : report.classMedianSeconds;
  return (
    <div className="integrity-report">
      {slots && (
        <div
          className="integrity-papers"
          role="group"
          aria-label="Chọn đề săn thưởng"
        >
          {slots
            .filter((paper) => paper.slot || paper.rows.length)
            .map((paper) => (
              <button
                key={paper.slot}
                type="button"
                aria-pressed={paper.slot === current}
                onClick={() => {
                  setSlot(paper.slot);
                  setOpen(null);
                }}
              >
                <strong>{paper.slot ? `Đề ${paper.slot}` : "Đề cũ"}</strong>
                <span>
                  {paper.rows.length
                    ? `${paper.rows.length} bài nộp · ${paper.rows.filter((row) => row.level !== "ok").length} nghi vấn`
                    : !paper.slot || huntSlots!.includes(paper.slot)
                      ? "Chưa có bài nộp"
                      : "Chưa tải đề"}
                </span>
              </button>
            ))}
        </div>
      )}
      <p>
        <strong>{rows.filter((r) => r.level === "high").length}</strong> bài
        nghi vấn cao ·{" "}
        <strong>{rows.filter((r) => r.level === "watch").length}</strong> bài
        cần xem · {rows.length} bài đã nộp. Trung vị thời gian làm bài:{" "}
        <strong>{duration(medianSeconds)}</strong>.
      </p>
      <p className="muted">
        Đây là dấu hiệu để thầy cô cân nhắc và hỏi lại, không phải kết luận gian
        lận. Một em học tốt vẫn có thể làm nhanh. Cách kiểm chứng tốt nhất: gọi
        em giải lại 1–2 câu trong mục “Gợi ý hỏi lại”.
      </p>
      {!report.hasTiming && (
        <p className="learning-notice">
          Bài này chưa có giờ trả lời từng câu (bài làm trước 18/12/2026), nên
          chưa phân tích được tốc độ và nhịp trả lời.
        </p>
      )}
      <details className="integrity-help">
        <summary>Cách tính mức nghi vấn</summary>
        <ul>
          <li>
            Mỗi dấu hiệu có số điểm (ghi trong ngoặc). Tổng từ 2 là “Cần xem”,
            từ 4 là “Nghi vấn cao”. Dấu hiệu 0 điểm chỉ để ghi chú.
          </li>
          <li>
            <strong>Giống bài bạn (3):</strong> nhiều câu sai chọn y hệt một bạn,
            đã trừ phần trùng do cả lớp hay chọn cùng một phương án nhiễu.
          </li>
          <li>
            <strong>Cùng trình duyệt (3):</strong> hai tài khoản làm bài trên cùng
            một trình duyệt.
          </li>
          <li>
            <strong>Làm quá nhanh (2–3), điểm vượt luyện tập (2), vượt các bài
            trước (2):</strong> điểm cao nhưng thời gian quá ngắn so với lớp,
            hoặc cao hơn hẳn năng lực khi luyện tập (lần đầu làm mỗi câu) và các
            bài kiểm tra trước.
          </li>
          <li>
            Luyện tập và các bài khác chỉ tính đến lúc em bắt đầu làm bài này,
            nên học thêm về sau không làm mất dấu hiệu.
          </li>
          <li>
            <strong>Đúng câu khó, sai câu dễ (2):</strong> đúng phần lớn câu mà
            lớp ít người đúng nhưng lại sai nhiều câu cả lớp làm đúng.
          </li>
          <li>
            <strong>Nhịp trả lời (1–2):</strong> mỗi câu khoảng vài giây mà vẫn
            đúng nhiều, nhịp đều như chụp đề chờ kết quả, hoặc dừng lâu rồi điền
            dồn nhiều câu.
          </li>
          <li>
            <strong>Rời tab, thoát toàn màn hình:</strong> 1 lần chỉ ghi chú vì
            thường do vô tình; từ 2 lần mới tính điểm.
          </li>
        </ul>
      </details>
      <label className="integrity-all">
        <input
          type="checkbox"
          checked={all}
          onChange={(e) => setAll(e.target.checked)}
        />
        Hiện cả bài không có dấu hiệu ({rows.length - flagged.length})
      </label>
      {!shown.length ? (
        <p className="muted">
          {rows.length || !slots
            ? "Không có bài nào có dấu hiệu bất thường."
            : `Chưa có em nào nộp Đề ${current}. Đề này dành cho vé cấp ${current + 2}.`}
        </p>
      ) : (
        <div className="mock-results-table">
          <table className="integrity-table">
            <thead>
              <tr>
                <th>Học sinh</th>
                {papers && <th>Đề</th>}
                <th>Mức</th>
                <th>Dấu hiệu</th>
                <th>Điểm</th>
                <th>Thời gian</th>
                <th title="Tỉ lệ đúng khi luyện tập, tính lần đầu làm mỗi câu">
                  Luyện tập
                </th>
                <th title="Điểm trung bình các bài khác trong lớp">Bài khác</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <Fragment key={row.runId}>
                  <tr className={`integrity-${row.level}`}>
                    <td>{row.studentName}</td>
                    {papers && <td>{row.paperTitle}</td>}
                    <td>
                      <span className={`integrity-level ${row.level}`}>
                        {LEVEL[row.level]}
                      </span>
                      <small> ({row.weight} điểm)</small>
                    </td>
                    <td className="integrity-signs">
                      {row.flags.length ? (
                        <ul className="integrity-flags">
                          {row.flags.map((flag, i) => (
                            <li
                              key={i}
                              className={flag.weight ? undefined : "integrity-note"}
                            >
                              {flag.label}{" "}
                              <small>({flag.weight})</small>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td data-label="Điểm">
                      {row.score == null ? "—" : num(row.score)}
                      {row.correctCount != null && (
                        <small>
                          {" "}
                          ({row.correctCount}/{row.total})
                        </small>
                      )}
                    </td>
                    <td data-label="Thời gian">
                      {duration(row.durationSeconds)}
                      {row.medianAnswerSeconds != null && (
                        <small> ({row.medianAnswerSeconds} giây/câu)</small>
                      )}
                    </td>
                    <td data-label="Luyện tập">
                      {pct(row.practiceAccuracy)}
                      {row.practiceAnswers > 0 && (
                        <small> ({row.practiceAnswers} câu)</small>
                      )}
                    </td>
                    <td data-label="Bài khác">
                      {row.historyAverage == null ? "—" : num(row.historyAverage)}
                      {row.historyCount > 0 && (
                        <small> ({row.historyCount} bài)</small>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="text-button"
                        aria-expanded={open === row.runId}
                        onClick={() =>
                          setOpen(open === row.runId ? null : row.runId)
                        }
                      >
                        {open === row.runId ? "Thu gọn" : "Chi tiết"}
                      </button>
                    </td>
                  </tr>
                  {open === row.runId && (
                    <tr className="integrity-detail-row">
                      <td colSpan={papers ? 9 : 8}>
                        <RowDetails row={row} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
