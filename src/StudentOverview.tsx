import { useEffect, useState, type ReactNode } from "react";
import { api, duration } from "./api";
import { StudentLevelIcon } from "./StudentLevel";
import { STUDENT_LEVEL_NAMES, studentLevel } from "../shared/student-levels";
import {
  CauCanSua,
  CayRaHoa,
  DiTiep,
  DiemCong,
  LuyenTap,
  MatTroi,
  SanThuong,
  SoCauDaLam,
  ThoiGianHoc,
  Top10,
  TyLeDung,
  VuonCuaLop,
  VuonCuaToi,
} from "./green-icons";
import type { Chapter, Classroom } from "./types";

type Page = "practice" | "corrections" | "hunt" | "garden";

/** Student overview after the "nhiều icon, ít chữ" mock: tree hero, four numbers,
    today's shortcuts and the student's standing in class. All values are real. */
export function StudentOverview({
  classroom,
  userId,
  onNavigate,
  onPractice,
  children,
}: {
  classroom: Classroom;
  userId: string;
  onNavigate: (page: Page) => void;
  onPractice: (chapter: Chapter) => void;
  children?: ReactNode;
}) {
  const chapters = classroom.chapters;
  const week = classroom.studyWeek;
  const seconds = chapters.reduce((n, c) => n + c.seconds, 0);
  const total = chapters.reduce((n, c) => n + c.total, 0);
  const correct = chapters.reduce((n, c) => n + c.correct, 0);
  const open = chapters.reduce((n, c) => n + c.openCorrections, 0);
  // Same choice as the former goal card: the open chapter closest to its next level.
  const next = chapters
    .filter((c) => c.questionCount > 0 && c.practiceAllowed !== false)
    .sort((a, b) => {
      const left = studentLevel(a.seconds, a.levelMinutes),
        right = studentLevel(b.seconds, b.levelMinutes);
      return (
        Number(left.level === 5) - Number(right.level === 5) ||
        left.remainingSeconds - right.remainingSeconds
      );
    })[0];
  const tree = next ?? chapters[0];
  const stage = studentLevel(tree?.seconds ?? 0, tree?.levelMinutes);
  const level = stage.level;
  const percent = level >= 5 ? 100 : stage.progressPercent;
  const remaining = stage.remainingSeconds;

  const [standing, setStanding] = useState<{
    rank: number | null;
    points: number | null;
    bloomed: number | null;
  }>({ rank: null, points: null, bloomed: null });
  useEffect(() => {
    let alive = true;
    void Promise.allSettled([
      api<{ id: string; position?: number }[]>(
        `/classrooms/${classroom.id}/honors`,
      ),
      api<{ rewards: { points: number; status: string }[] }>(
        `/classrooms/${classroom.id}/learning`,
      ),
      api<{ bloomedTrees: number }>(`/classrooms/${classroom.id}/leaderboard`),
    ]).then(([honors, learning, board]) => {
      if (!alive) return;
      const own =
        honors.status === "fulfilled" && Array.isArray(honors.value)
          ? honors.value.findIndex((row) => row.id === userId)
          : -1;
      setStanding({
        rank:
          own >= 0 && honors.status === "fulfilled"
            ? (honors.value[own].position ?? own + 1)
            : null,
        points:
          learning.status === "fulfilled" &&
          Array.isArray(learning.value?.rewards)
            ? learning.value.rewards
                .filter((r) => r.status === "approved")
                .reduce((n, r) => n + r.points, 0)
            : null,
        bloomed:
          board.status === "fulfilled" &&
          typeof board.value?.bloomedTrees === "number"
            ? board.value.bloomedTrees
            : null,
      });
    });
    return () => {
      alive = false;
    };
  }, [classroom.id, userId]);

  return (
    <div className="student-overview">
      <section
        className="mk-hero student-welcome-hero"
        aria-label="Cây của em"
      >
        <div className="mk-hero-tree">
          <StudentLevelIcon level={level} className="mk-lv mk-lv--hero" />
        </div>
        <div className="mk-hero-body">
          <p className="mk-kicker">
            <VuonCuaToi size={18} /> Cấp {level}
            {tree ? ` · ${tree.title.split(" · ")[0]}` : ""}
          </p>
          <h2>{STUDENT_LEVEL_NAMES[level - 1]}</h2>
          <div
            className="mk-progress"
            role="progressbar"
            aria-label={
              level >= 5
                ? "Đã đạt cấp cao nhất"
                : `Tới ${STUDENT_LEVEL_NAMES[level]}`
            }
            aria-valuenow={Math.round(percent)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <i style={{ width: `${percent}%` }} />
          </div>
          <p className="mk-progress-cap">
            {level >= 5 ? (
              <>Đã Kết Trái</>
            ) : (
              <>
                <ThoiGianHoc size={16} /> còn {duration(remaining)}
                <DiTiep size={16} />
                <StudentLevelIcon level={level + 1} className="mk-lv mk-lv--xs" />
                {STUDENT_LEVEL_NAMES[level]}
              </>
            )}
          </p>
          <p className="mk-progress-cap student-study-week">
            <ThoiGianHoc size={16} />
            <span>
              Tuần này:{" "}
              <strong>
                {week
                  ? week.seconds === null
                    ? "Chưa có lịch sử"
                    : `${duration(week.seconds)}${week.seconds % 60 ? ` ${week.seconds % 60} giây` : ""}`
                  : "Chưa có dữ liệu tuần"}
              </strong>
              {week?.coverage === "partial" && (
                <small> · Chưa đủ lịch sử cả tuần</small>
              )}
            </span>
          </p>
        </div>
        <button
          type="button"
          className="mk-btn mk-btn--primary mk-btn--lg"
          disabled={!next}
          onClick={() => (next ? onPractice(next) : onNavigate("practice"))}
        >
          <DiTiep size={22} /> Học tiếp
        </button>
      </section>

      <div className="mk-stats" role="list" aria-label="Số liệu của em">
        <div className="mk-stat" role="listitem">
          <ThoiGianHoc size={28} />
          <b>{duration(seconds)}</b>
          <span>Học</span>
        </div>
        <div className="mk-stat" role="listitem">
          <SoCauDaLam size={28} />
          <b>{total}</b>
          <span>Đã làm</span>
        </div>
        <div className="mk-stat" role="listitem">
          <TyLeDung size={28} />
          <b>
            {total ? Math.round((correct / total) * 100) : "—"}
            {total ? <small>%</small> : null}
          </b>
          <span>Đúng</span>
        </div>
        <div className="mk-stat mk-stat--warn" role="listitem">
          <CauCanSua size={28} />
          <b>{open}</b>
          <span>Cần sửa</span>
        </div>
      </div>

      <div className="mk-cols">
        <section className="mk-card" aria-labelledby="overview-today">
          <h2 className="mk-h2" id="overview-today">
            <MatTroi size={22} /> Hôm nay
          </h2>
          <div className="mk-tiles">
            <button
              type="button"
              className="mk-tile"
              disabled={!next}
              onClick={() => next && onPractice(next)}
            >
              <LuyenTap size={40} />
              <b>{next ? next.title.split(" · ")[0] : "Luyện tập"}</b>
              {next && (
                <span className="mk-meter" aria-hidden="true">
                  <i style={{ width: `${(next.level / 5) * 100}%` }} />
                </span>
              )}
              <small>{next ? `Cấp ${next.level}/5` : "Chưa có chương"}</small>
            </button>
            <button
              type="button"
              className={`mk-tile ${open ? "mk-tile--warn" : ""}`}
              onClick={() => onNavigate("corrections")}
            >
              <CauCanSua size={40} />
              <b>Sửa sai</b>
              <small>{open} câu</small>
            </button>
            <button
              type="button"
              className="mk-tile"
              onClick={() => onNavigate("hunt")}
            >
              <SanThuong size={40} />
              <b>Săn thưởng</b>
              <small>Xem</small>
            </button>
          </div>
        </section>
        <section className="mk-card" aria-labelledby="overview-class">
          <h2 className="mk-h2" id="overview-class">
            <VuonCuaLop size={22} /> Trong lớp
          </h2>
          <ul className="mk-badges">
            <li>
              <button type="button" onClick={() => onNavigate("garden")}>
                <Top10 size={40} />
                <b>{standing.rank ? `#${standing.rank}` : "—"}</b>
                <small>Top 10</small>
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate("hunt")}>
                <DiemCong size={40} />
                <b>{standing.points == null ? "—" : `+${standing.points}`}</b>
                <small>Điểm cộng</small>
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate("garden")}>
                <CayRaHoa size={40} />
                <b>{standing.bloomed ?? "—"}</b>
                <small>Ra hoa</small>
              </button>
            </li>
          </ul>
        </section>
      </div>
      {children}
    </div>
  );
}
