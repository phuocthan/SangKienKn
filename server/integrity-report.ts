import type { DatabaseSync } from "node:sqlite";
import { deviceLabel } from "./session-clients.js";
import type {
  IntegrityFlag,
  IntegrityFlagGroup,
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

/** Average score of the student's other exams submitted before this run. */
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
        "SELECT id,score FROM exam_runs WHERE student_id=? AND classroom_id=? AND status='submitted' AND score IS NOT NULL AND submitted_at<=?",
      )
      .all(studentId, classroomId, before),
    ...db
      .prepare(
        "SELECT id,score FROM mock_exam_runs WHERE student_id=? AND classroom_id=? AND status='submitted' AND score IS NOT NULL AND submitted_at<=?",
      )
      .all(studentId, classroomId, before),
  ]
    .filter((r) => !excludeRunIds.has(String(r.id)))
    .map((r) => Number(r.score));
  return {
    count: scores.length,
    average: scores.length
      ? scores.reduce((a, b) => a + b, 0) / scores.length
      : null,
  };
}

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
  /** Questions in the order the run holds them. */
  questions: { id: string; text: string }[];
  correct: Record<string, boolean>;
  answers: Record<string, unknown>;
  answerEvents: { questionId: string; at: number }[];
  practice: { answers: number; correct: number };
  history: { count: number; average: number | null };
  tabWarnings: number;
  fullscreenExits: number;
  /** When the student left the paper (tab or full screen). */
  leaveTimes?: number[];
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

function analyzeGroup(runs: IntegrityRunInput[]) {
  const submitted = runs.filter(
    (r) =>
      r.status === "submitted" &&
      r.submittedAt != null &&
      // Papers cut short by tabs or lost time say nothing about pace.
      answeredCount(r) >= r.total * 0.7,
  );
  const durations = submitted.map(
    (r) => (Number(r.submittedAt) - r.startedAt) / 1000,
  );
  const classMedian = durations.length >= 3 ? median(durations) : null;
  // An easy paper lifts everybody: compare a student's jump with the class.
  const scores = runs.flatMap((r) => (r.score == null ? [] : [r.score]));
  const medianScore = scores.length >= 5 ? median(scores)! : null;
  const jumps = runs.flatMap((r) =>
    r.correctCount != null && r.total && r.practice.answers >= 20
      ? [r.correctCount / r.total - r.practice.correct / r.practice.answers]
      : [],
  );
  const medianJump = jumps.length >= 5 ? median(jumps)! : 0;

  // How many of those who got a question answered it right.
  const tally = new Map<string, { n: number; ok: number }>();
  for (const run of runs)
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
    const answered = answeredCount(run);
    // Leaving the paper or hurrying brought nothing to someone who still got
    // most answers wrong: keep it as a note.
    const gained =
      run.correctCount == null ||
      !answered ||
      run.correctCount / answered >= 0.5;

    if (classMedian && duration != null && highScore) {
      if (duration < classMedian * 0.25)
        add(
          "speed",
          "fast",
          3,
          `Làm cực nhanh: ${minutes(duration)}, trung vị lớp ${minutes(classMedian)}, vẫn đạt ${point(run.score!)} điểm`,
        );
      else if (duration < classMedian * 0.4)
        add(
          "speed",
          "fast",
          2,
          `Làm nhanh bất thường: ${minutes(duration)}, trung vị lớp ${minutes(classMedian)}, đạt ${point(run.score!)} điểm`,
        );
    }
    const practiceAccuracy = run.practice.answers
      ? run.practice.correct / run.practice.answers
      : null;
    if (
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
    if (hard >= 3 && hardRight / hard >= 0.7 && easy >= 3 && easyWrong / easy >= 0.3)
      add(
        "ability",
        "difficulty",
        2,
        `Đúng ${hardRight}/${hard} câu khó (lớp ít người đúng) nhưng sai ${easyWrong}/${easy} câu dễ`,
      );

    if (
      classMedian &&
      duration != null &&
      highScore &&
      duration < classMedian * 0.6
    ) {
      const before = new Set(
        runs
          .filter(
            (r) =>
              r.studentId !== run.studentId &&
              r.submittedAt != null &&
              r.submittedAt < run.startedAt,
          )
          .map((r) => r.studentId),
      ).size;
      if (before >= 5)
        add(
          "copy",
          "late",
          1,
          `Làm sau khi ${before} bạn đã nộp cùng đề, nhanh hơn hẳn lớp và đạt ${point(run.score!)} điểm (đề có thể đã lộ)`,
        );
    }

    // Answer timing. Answers sent together after a lost connection carry no
    // time of their own.
    const first = new Map<string, number>();
    for (const e of [...run.answerEvents].sort((a, b) => a.at - b.at))
      if (!first.has(e.questionId)) first.set(e.questionId, e.at);
    const all = [...first.entries()].sort((a, b) => a[1] - b[1]);
    const synced = new Set<string>();
    for (let i = 0; i < all.length; ) {
      let j = i + 1;
      while (j < all.length && all[j][1] - all[j - 1][1] < SYNC_MS) j++;
      if (j - i > 1) for (let k = i; k < j; k++) synced.add(all[k][0]);
      i = j;
    }
    const gapOf = new Map<string, number>();
    all.forEach(([id, at], i) => {
      if (!synced.has(id))
        gapOf.set(id, (at - (i ? all[i - 1][1] : run.startedAt)) / 1000);
    });
    const ordered = all.filter(([id]) => !synced.has(id));
    const gaps = [...gapOf.values()];
    const medianGap = median(gaps);
    if (
      medianGap != null &&
      gaps.length >= 5 &&
      medianGap < 6 &&
      accuracy != null &&
      accuracy >= 0.7
    )
      add(
        "speed",
        "quick",
        2,
        `Trả lời rất nhanh mà vẫn đúng nhiều: khoảng ${Math.round(medianGap)} giây/câu`,
      );
    const quickHard = run.questions.filter(
      (q) =>
        run.correct[q.id] &&
        (classRate(q.id) ?? 1) < 0.5 &&
        (gapOf.get(q.id) ?? Infinity) < 10,
    ).length;
    if (quickHard >= 3)
      add(
        "speed",
        "hardquick",
        2,
        `Đúng ${quickHard} câu khó (dưới nửa lớp làm được), mỗi câu chưa đến 10 giây`,
      );
    if (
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
          `Nhịp trả lời đều bất thường: câu dễ hay khó đều khoảng ${Math.round(mean)} giây (giống chụp đề rồi chờ kết quả)`,
        );
    }
    for (let i = 0; i < ordered.length; i++) {
      const pause = gapOf.get(ordered[i][0])!;
      if (pause < 90) continue;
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

    const forced = run.reason === "tabs";
    if (run.tabWarnings)
      add(
        "leave",
        "tabs",
        !gained
          ? 0
          : run.tabWarnings >= 3
            ? 2
            : run.tabWarnings === 2 || forced
              ? 1
              : 0,
        `Rời tab ${run.tabWarnings} lần${forced ? ", bị tự nộp" : ""}${!gained ? " nhưng phần đã làm vẫn sai nhiều" : run.tabWarnings === 1 && !forced ? " (có thể do vô tình)" : ""}`,
      );
    if (run.fullscreenExits)
      add(
        "leave",
        "fullscreen",
        !gained || run.fullscreenExits < 2
          ? 0
          : run.fullscreenExits >= 3
            ? 2
            : 1,
        `Thoát toàn màn hình ${run.fullscreenExits} lần`,
      );
    // Left the paper, came back and got the next question right.
    const after = new Set<string>();
    let returns = 0,
      last = -Infinity;
    for (const at of [...(run.leaveTimes ?? [])].sort((a, b) => a - b)) {
      if (at - last < 5000) continue;
      last = at;
      const next = ordered.find(([, t]) => t > at);
      if (!next || next[1] - at > 90000 || after.has(next[0])) continue;
      returns++;
      after.add(next[0]);
    }
    const rightAfter = [...after].filter((id) => run.correct[id]);
    const rest = run.questions.filter((q) => !after.has(q.id));
    const restRate = rest.length
      ? rest.filter((q) => run.correct[q.id]).length / rest.length
      : 1;
    // For someone right almost everywhere this shows nothing.
    if (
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
    }));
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
  const durations = runs
    .filter((r) => r.submittedAt != null)
    .map((r) => (Number(r.submittedAt) - r.startedAt) / 1000);
  const classMedian = durations.length >= 3 ? median(durations) : null;
  return {
    classMedianSeconds: classMedian == null ? null : Math.round(classMedian),
    hasTiming: runs.some((r) => r.answerEvents.length > 0),
    rows,
  };
}
