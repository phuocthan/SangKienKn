import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "./api";
import {
  QUESTION_PARTS,
  drawPlanError,
  drawnCount,
  type ExamIntegrity,
  type IntegrityFlagGroup,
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

/** The browser's own question box drops full screen; that is not an exit. */
let ignoreExitUntil = 0;
export function confirmInExam(message: string) {
  const ok = confirm(message);
  ignoreExitUntil = Date.now() + 1500;
  return ok;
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
      if (wasInside.current && !now && Date.now() > ignoreExitUntil)
        exitRef.current();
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

const GROUPS: { id: IntegrityFlagGroup; name: string; rules: string[] }[] = [
  {
    id: "copy",
    name: "Giống bài, chung máy",
    rules: [
      "Mạnh: từ 4 câu sai chọn y hệt một bạn, khó trùng ngẫu nhiên khi so với cách cả lớp chọn sai.",
      "Vừa: hai tài khoản làm trên cùng một trình duyệt (nhẹ nếu là máy nhiều bạn dùng chung).",
      "Nhẹ: làm sau khi từ 5 bạn đã nộp cùng đề, nhanh hẳn và đạt từ 8 điểm.",
    ],
  },
  {
    id: "ability",
    name: "Kết quả khác năng lực",
    rules: [
      "Vừa: đúng cao hơn luyện tập từ 30%, đã trừ phần cả lớp cùng tăng do đề dễ.",
      "Vừa: từ 8 điểm và cao hơn trung bình các bài trước ít nhất 3 điểm.",
      "Vừa: đúng phần lớn câu khó nhưng sai nhiều câu dễ.",
      "Vừa: câu Đúng/Sai và trả lời ngắn đúng từ 75% nhưng trắc nghiệm kém hơn hẳn, ngược với cả lớp.",
      "Nhẹ đến vừa (Thi thử): mở đề bỏ trống để xem đáp án rồi làm lại điểm cao.",
      "Luyện tập và các bài khác chỉ tính đến lúc em bắt đầu làm bài này.",
    ],
  },
  {
    id: "speed",
    name: "Tốc độ trả lời",
    rules: [
      "Đạt từ 8 điểm mà xong quá sớm. Vừa: dưới 15% thời gian giáo viên cho, hoặc dưới 40% trung vị của lớp. Mạnh: dưới 10%, hoặc dưới 25% trung vị. Nhẹ: dưới 25% thời gian cho phép và nhanh hơn lớp.",
      "Vừa đến mạnh: đúng nhiều câu quá nhanh so với loại câu: trắc nghiệm dưới 8 giây, trả lời ngắn dưới 20 giây, Đúng/Sai (tính đủ các ý) dưới 30 giây. Đề ít thời gian hoặc câu cả lớp làm nhanh thì mức này thấp hơn.",
      "Vừa: đúng từ 3 câu khó, mỗi câu chưa đến 10 giây.",
      "Vừa: dừng từ 2 phút rồi điền liền từ 5 câu, đúng phần lớn, cả bài đúng từ 70%.",
      "Nhẹ: câu dễ hay khó, loại câu nào cũng mất thời gian như nhau; hoặc câu Đúng/Sai, trả lời ngắn làm nhanh hơn cả trắc nghiệm mà vẫn đúng.",
    ],
  },
  {
    id: "leave",
    name: "Rời bài làm",
    rules: [
      "Vừa: rời bài rồi quay lại trả lời đúng ngay câu kế tiếp, từ 2 lần.",
      "Nhẹ đến vừa: rời tab hoặc thoát toàn màn hình từ 2 lần (cùng lúc chỉ tính một lần).",
    ],
  },
];
const GROUP_NAME = Object.fromEntries(
  GROUPS.map((group) => [group.id, group.name]),
) as Record<IntegrityFlagGroup, string>;
const KIND_NAME: Record<QuestionKind, string> = {
  "multiple-choice": "Trắc nghiệm",
  "true-false": "Đúng/Sai",
  "short-answer": "Trả lời ngắn",
};
const STRENGTH = ["ghi chú", "nhẹ", "vừa", "mạnh"];
/** Harmless reasons and a way to check, per sign. */
const ADVICE: Record<string, { maybe: string; check: string }> = {
  copy: {
    maybe: "hai em học chung nên sai giống nhau",
    check: "hỏi riêng từng em cách làm một câu cả hai cùng sai",
  },
  device: {
    maybe: "anh chị em hoặc bạn mượn chung máy",
    check: "hỏi em làm bài trên máy của ai",
  },
  late: {
    maybe: "em đã ôn kỹ trước khi làm",
    check: "cho em làm một câu cùng dạng nhưng đổi số",
  },
  gap: {
    maybe: "em luyện tập qua loa nhưng làm bài nghiêm túc",
    check: "cho em giải lại 1–2 câu khó",
  },
  history: {
    maybe: "em vừa tiến bộ hoặc đề đúng phần em chắc",
    check: "cho em giải lại 1–2 câu khó",
  },
  peek: {
    maybe: "lần đầu em bận hoặc mất mạng nên bỏ dở",
    check: "không dùng điểm lần này để đánh giá, cho em làm đề khác",
  },
  profile: {
    maybe: "em chắc phần tính toán nhưng cẩu thả ở trắc nghiệm",
    check: "cho em trình bày lại một câu trả lời ngắn đã đúng",
  },
  flat: {
    maybe: "em làm ra nháp trước rồi mới nhập đáp án",
    check: "xem nháp các câu trả lời ngắn",
  },
  difficulty: {
    maybe: "em cẩu thả ở câu dễ",
    check: "hỏi cách làm câu khó em đã đúng",
  },
  fast: {
    maybe: "em đã thạo dạng bài",
    check: "xem nháp và cho em giải lại một câu trả lời ngắn",
  },
  quick: {
    maybe: "em làm ra nháp trước rồi mới chọn đáp án",
    check: "xem nháp của em",
  },
  hardquick: {
    maybe: "em làm ra nháp trước, hoặc từng gặp câu này",
    check: "cho em giải lại đúng các câu khó đó",
  },
  burst: {
    maybe: "em làm ra nháp rồi điền một lượt",
    check: "xem nháp của em",
  },
  steady: {
    maybe: "em làm đều tay",
    check: "chỉ nên xét khi có thêm dấu hiệu khác",
  },
  tabs: {
    maybe: "có thông báo, cuộc gọi hoặc bấm nhầm",
    check: "hỏi em đã mở gì khi rời bài",
  },
  fullscreen: {
    maybe: "bấm nhầm phím Esc hoặc máy tự thoát",
    check: "hỏi em lý do thoát",
  },
  lookup: {
    maybe: "em tính ở ứng dụng máy tính cầm tay",
    check: "hỏi lại đúng các câu em trả lời sau khi quay lại",
  },
};

function RowDetails({ row }: { row: IntegrityReportRow }) {
  const advice = row.flags.filter((flag) => flag.weight && ADVICE[flag.code]);
  return (
    <div className="integrity-details">
      {advice.length > 0 && (
        <div>
          <strong>Cân nhắc và kiểm chứng</strong>
          <ul>
            {advice.map((flag) => (
              <li key={flag.code}>
                {flag.label}. <em>Có thể do {ADVICE[flag.code].maybe}.</em>{" "}
                Nên {ADVICE[flag.code].check}.
              </li>
            ))}
          </ul>
        </div>
      )}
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
      {!!row.kinds?.length && (
        <table className="integrity-question-table integrity-kind-table">
          <caption>Theo loại câu hỏi</caption>
          <thead>
            <tr>
              <th>Loại câu</th>
              <th>Đúng</th>
              <th>Lớp đúng</th>
              <th>Thời gian mỗi câu</th>
              <th>Lớp làm</th>
              <th title="Chia thời gian làm bài: một câu Đúng/Sai bằng 3 câu trắc nghiệm, một câu trả lời ngắn bằng 2">
                Mức chia theo giờ cho phép
              </th>
              <th>Đúng quá nhanh</th>
            </tr>
          </thead>
          <tbody>
            {row.kinds.map((part) => (
              <tr key={part.kind}>
                <td>{KIND_NAME[part.kind]}</td>
                <td>
                  {part.correct}/{part.total} ({pct(part.correct / part.total)})
                </td>
                <td>{pct(part.classRate)}</td>
                <td>{duration(part.seconds)}</td>
                <td>{duration(part.classSeconds)}</td>
                <td>{duration(part.expectedSeconds)}</td>
                <td>{part.tooFast ? `${part.tooFast} câu` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <table className="integrity-question-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Loại</th>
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
              <td>{q.kind ? KIND_NAME[q.kind] : "—"}</td>
              <td>{q.text}</td>
              <td>{q.correct ? "Đúng" : "Sai/bỏ trống"}</td>
              <td>{pct(q.classRate)}</td>
              <td>
                {q.seconds == null ? "—" : `${q.seconds} giây`}
                {q.tooFast && <strong> · quá nhanh</strong>}
              </td>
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
          row.durationSeconds == null || row.counted === false ? [] : [row.durationSeconds],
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
        <p>
          Dấu hiệu chia thành 4 nhóm. <strong>Cần xem</strong>: có ít nhất một
          dấu hiệu vừa hoặc mạnh, hay từ hai dấu hiệu nhẹ.{" "}
          <strong>Nghi vấn cao</strong>: có dấu hiệu rõ ở nhiều nhóm. Riêng
          nhóm đầu có thể tự lên mức cao khi vừa giống bài bạn vừa có thêm dấu
          hiệu khác trong nhóm.
        </p>
        <div className="integrity-groups">
          {GROUPS.map((group) => (
            <section key={group.id}>
              <strong>{group.name}</strong>
              <ul>
                {group.rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <p className="muted">
          Không tính: làm lại đề đã xem đáp án (chỉ ghi chú), đáp án gửi dồn do
          mất mạng, đánh nhanh cuối giờ mà sai nhiều, rời bài 1 lần, rời bài
          nhưng làm ít hoặc sai nhiều. Số liệu của lớp chỉ lấy lần làm đầu và
          bài trả lời từ 70% số câu.
        </p>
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
                      {row.level !== "ok" && (
                        <small>
                          {[
                            ...new Set(
                              row.flags
                                .filter((flag) => flag.weight && flag.group)
                                .map((flag) => GROUP_NAME[flag.group]),
                            ),
                          ].join(" · ")}
                        </small>
                      )}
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
                              <small>
                                ({STRENGTH[Math.min(3, flag.weight)]})
                              </small>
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
                      {!!row.timeLimitSeconds && row.durationSeconds != null && (
                        <small>
                          {" "}
                          ({pct(row.durationSeconds / row.timeLimitSeconds)} của{" "}
                          {Math.round(row.timeLimitSeconds / 60)} phút)
                        </small>
                      )}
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
