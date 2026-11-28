import { WorkspaceHeading } from "./WorkspaceHeading";
import { useEffect, useState } from "react";
import { Clock3, Users } from "./icons";
import { api, duration, errorMessage } from "./api";
import { BloomingTreeIcon } from "./StudentLevel";
import { ClassHonors } from "./ClassHonors";
import { Motto } from "./components";
import type {
  HonorsStudent,
  VisibleClassHonoree,
} from "../shared/class-honors";
import { StudentGarden } from "./StudentGarden";
import { ChapterChips } from "./ChapterChips";
import type {
  ClassLeaderboard,
  Classroom,
  ClassTree,
  ClassGardenMember,
} from "./types";

type ChapterHonors = {
  chapters: { id: string; title: string }[];
  chapterId: string | null;
  honorees: VisibleClassHonoree[];
};

const studyTime = (seconds: number) =>
  seconds < 60 ? `${seconds} giây` : duration(seconds);

export function ClassCommunity({
  classroom,
  revision,
  userId,
  teacherAvatarId,
  isTeacher = false,
  embedded = false,
}: {
  classroom: Classroom;
  revision: number;
  userId: string;
  teacherAvatarId?: string | null;
  isTeacher?: boolean;
  embedded?: boolean;
}) {
  const [data, setData] = useState<{
    trees: ClassTree[];
    members?: ClassGardenMember[];
    teacher?: { name: string; avatarId: string | null };
    board: ClassLeaderboard;
    honorStudents: (HonorsStudent | VisibleClassHonoree)[];
    honorsError: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  // Chapter filter for the rankings; "" keeps the whole-class view.
  const [chapters, setChapters] = useState<{ id: string; title: string }[]>([]);
  const [chapterId, setChapterId] = useState("");
  const [chapterHonors, setChapterHonors] = useState<{
    chapterId: string;
    honorees: VisibleClassHonoree[];
  } | null>(null);
  const [chapterError, setChapterError] = useState("");
  useEffect(() => {
    let alive = true;
    api<ChapterHonors>(`/classrooms/${classroom.id}/chapter-honors`)
      .then((result) => {
        // Older backends have no chapter rankings: keep the class view only.
        if (alive && Array.isArray(result?.chapters))
          setChapters(result.chapters);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [classroom.id, revision]);
  useEffect(() => {
    if (!chapterId) return;
    let alive = true;
    setChapterError("");
    const load = () =>
      api<ChapterHonors>(
        `/classrooms/${classroom.id}/chapter-honors?chapter=${encodeURIComponent(chapterId)}`,
      )
        .then((result) => {
          if (!alive) return;
          if (!Array.isArray(result?.honorees))
            throw new Error("Chưa tải được xếp hạng theo chương.");
          setChapterError("");
          setChapterHonors({ chapterId, honorees: result.honorees });
        })
        .catch((e) => {
          if (alive) setChapterError(errorMessage(e));
        });
    void load();
    const update = () => {
      if (document.visibilityState === "visible" && navigator.onLine)
        void load();
    };
    const timer = window.setInterval(update, 30000);
    window.addEventListener("focus", update);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [classroom.id, chapterId, revision, retry]);
  const chapter = chapters.find((item) => item.id === chapterId);
  const chapterReady = chapterHonors?.chapterId === chapterId;
  // In a chapter view each garden tree shows that chapter's level, not the best one.
  const chapterLevels =
    chapter && chapterReady
      ? new Map(chapterHonors!.honorees.map((row) => [row.id, row.treeLevel]))
      : null;
  useEffect(() => {
    let alive = true;
    let inFlight = false;
    setLoading(true);
    setError("");
    const refresh = () => {
      if (!alive || inFlight) return;
      inFlight = true;
      Promise.allSettled([
        api<{
          trees: ClassTree[];
          members?: ClassGardenMember[];
          teacher?: { name: string; avatarId: string | null };
        }>(`/classrooms/${classroom.id}/garden`),
        api<ClassLeaderboard>(`/classrooms/${classroom.id}/leaderboard`),
        api<(HonorsStudent | VisibleClassHonoree)[]>(
          `/classrooms/${classroom.id}/honors`,
        ),
      ])
        .then(([gardenResult, boardResult, honorsResult]) => {
          if (gardenResult.status === "rejected") throw gardenResult.reason;
          if (boardResult.status === "rejected") throw boardResult.reason;
          const garden = gardenResult.value,
            board = boardResult.value;
          if (alive) {
            setError("");
            setData({
              trees: garden.trees,
              members: garden.members,
              teacher: garden.teacher,
              board,
              honorStudents:
                honorsResult.status === "fulfilled" &&
                Array.isArray(honorsResult.value)
                  ? honorsResult.value
                  : [],
              honorsError:
                honorsResult.status === "rejected"
                  ? honorsResult.reason instanceof SyntaxError
                    ? "Bảng vinh danh đang chờ cập nhật hệ thống."
                    : errorMessage(honorsResult.reason)
                  : !Array.isArray(honorsResult.value)
                    ? "Chưa tải được thành tích của lớp."
                    : "",
            });
          }
        })
        .catch((e) => {
          if (alive) setError(errorMessage(e));
        })
        .finally(() => {
          inFlight = false;
          if (alive) setLoading(false);
        });
    };
    const update = () => {
      if (document.visibilityState === "visible" && navigator.onLine) refresh();
    };
    refresh();
    const timer = window.setInterval(update, 30000);
    window.addEventListener("focus", update);
    window.addEventListener("online", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
      window.removeEventListener("online", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [classroom.id, revision, retry]);

  return (
    <>
      {!embedded && (
        <WorkspaceHeading className="page-heading">
          <div>
            <h1>Khu vườn của lớp</h1>
          </div>
        </WorkspaceHeading>
      )}
      {error ? (
        <div className="error-banner" role="alert">
          {error}
          <button onClick={() => setRetry((n) => n + 1)}>Thử lại</button>
        </div>
      ) : loading || !data ? (
        <div className="loading-panel" role="status">
          Đang tải hoạt động của lớp…
        </div>
      ) : (
        <>
          <div className="mk-row-between community-toolbar">
            {chapters.length > 0 ? (
              <div className="ranking-scope">
                <ChapterChips
                  id="ranking-scope-select"
                  label="Phạm vi xếp hạng"
                  allLabel="Cả lớp"
                  chapters={chapters}
                  value={chapter ? chapterId : ""}
                  onChange={setChapterId}
                />
              </div>
            ) : (
              <span />
            )}
            <div
              className="mk-mini-stats community-stats"
              role="list"
              aria-label="Số liệu của lớp"
            >
              <span
                role="listitem"
                title="Thành viên có hoạt động"
                aria-label={`Thành viên có hoạt động: ${data.board.activeStudents}/${data.board.participantCount}`}
              >
                <Users size={20} />
                <b>{data.board.activeStudents}</b>/{data.board.participantCount}
              </span>
              <span
                role="listitem"
                title="Cây đã ra hoa"
                aria-label={`Cây đã ra hoa: ${data.board.bloomedTrees}`}
              >
                <BloomingTreeIcon />
                <b>{data.board.bloomedTrees}</b>
              </span>
              <span
                role="listitem"
                title="Thời gian học của lớp"
                aria-label={`Thời gian học của lớp: ${studyTime(data.board.totalSeconds)}`}
              >
                <Clock3 size={20} />
                <b>{studyTime(data.board.totalSeconds)}</b>
              </span>
            </div>
          </div>
          <div className="mk-cols mk-cols--honor community-columns">
          <ClassHonors
            students={
              chapter ? (chapterHonors?.honorees ?? []) : data.honorStudents
            }
            leaderboard={data.board}
            loading={!!chapter && !chapterReady && !chapterError}
            error={chapter ? chapterError : data.honorsError}
            onRetry={() => setRetry((n) => n + 1)}
            viewerId={userId}
            isTeacher={isTeacher}
            scopeLabel={chapter?.title}
          />
          <StudentGarden
            chapter={chapter}
            members={
              chapterLevels && data.members
                ? data.members.map((member) => ({
                    ...member,
                    level: chapterLevels.get(member.studentId) ?? 1,
                  }))
                : data.members
            }
            trees={data.trees}
            userId={userId}
            subject={classroom.subject}
            classroomName={classroom.name}
            teacherName={data.teacher?.name ?? classroom.teacherName}
            teacherAvatarId={
              teacherAvatarId !== undefined
                ? teacherAvatarId
                : data.teacher?.avatarId
            }
          />
          </div>
        </>
      )}
    </>
  );
}
