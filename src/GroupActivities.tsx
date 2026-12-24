import { WorkspaceHeading } from "./WorkspaceHeading";
import { representativeFirst } from "../shared/group-activities";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowLeft,
  Clock3,
  Download,
  Plus,
  Search,
  CheckCircle2,
  FileText,
  Users,
} from "./icons";
import { api, errorMessage } from "./api";
import { Avatar } from "./Avatars";
import { Empty, Modal, SectionTitle } from "./components";
import { SectionTabs } from "./SectionTabs";
import { GroupDiscussion } from "./GroupDiscussion";
import "./group-activities.css";
import type { Classroom, User } from "./types";
import type {
  ActivityFile,
  ActivityGroup,
  GroupActivity,
  GroupActivitySummary,
} from "../shared/group-activities";

const date = (value: number) =>
  new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
const localInput = (value: number) => {
  const time = new Date(value);
  return new Date(value - time.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
const fileSize = (value: number) =>
  value < 1024 * 1024
    ? `${Math.ceil(value / 1024)} KB`
    : `${(value / (1024 * 1024)).toFixed(1)} MB`;
function FileLink({ file }: { file: ActivityFile }) {
  return (
    <a className="group-file" href={`/api/group-files/${file.id}`}>
      <Download size={16} />
      <span>
        {file.filename} <small>({fileSize(file.size)})</small>
      </span>
    </a>
  );
}

export function GroupActivities({
  classroom,
  user,
}: {
  classroom: Classroom;
  user: User;
}) {
  const teacher = user.role === "teacher";
  const [activities, setActivities] = useState<GroupActivitySummary[]>([]);
  const [selected, setSelected] = useState("");
  const [detail, setDetail] = useState<GroupActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [extending, setExtending] = useState(false);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [groupFilter, setGroupFilter] = useState("all");
  const [submitFor, setSubmitFor] = useState("");
  const [detailSection, setDetailSection] = useState<
    "requirements" | "members" | "submissions" | "discussion"
  >("requirements");
  useEffect(() => {
    setDetailSection("requirements");
    setGroupFilter("all");
    setSubmitFor("");
  }, [selected]);
  const sequence = useRef(0);
  const anchor = useRef({ server: 0, elapsed: performance.now() });
  const [now, setNow] = useState(0);
  const refresh = useCallback(
    async (id: string, silent = false) => {
      const ticket = ++sequence.current;
      if (!silent) setLoading(true);
      try {
        const [list, activity] = await Promise.all([
          api<{ activities: GroupActivitySummary[]; serverNow: number }>(
            `/classrooms/${classroom.id}/group-activities`,
          ),
          id
            ? api<GroupActivity>(`/group-activities/${id}`)
            : Promise.resolve(null),
        ]);
        if (ticket !== sequence.current) return;
        setActivities(list.activities);
        setDetail(activity);
        anchor.current = {
          server: activity?.serverNow ?? list.serverNow,
          elapsed: performance.now(),
        };
        setNow(anchor.current.server);
        setError("");
      } catch (e) {
        if (ticket === sequence.current) setError(errorMessage(e));
      } finally {
        if (ticket === sequence.current) setLoading(false);
      }
    },
    [classroom.id],
  );
  useEffect(() => {
    void refresh(selected);
    const focus = () => {
      if (document.visibilityState === "visible" && navigator.onLine)
        void refresh(selected, true);
    };
    const poll = setInterval(focus, 20000);
    window.addEventListener("focus", focus);
    window.addEventListener("online", focus);
    document.addEventListener("visibilitychange", focus);
    return () => {
      sequence.current++;
      clearInterval(poll);
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", focus);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [refresh, selected]);
  useEffect(() => {
    const timer = setInterval(
      () =>
        setNow(
          anchor.current.server + performance.now() - anchor.current.elapsed,
        ),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  const updated = async (message: string) => {
    setNotice(message);
    await refresh(selected, true);
  };
  const closeCreate = useCallback(() => setCreating(false), []);
  const closeExtend = useCallback(() => setExtending(false), []);
  const visibleActivities = activities.filter(
    (activity) =>
      activity.title
        .toLocaleLowerCase("vi")
        .includes(search.toLocaleLowerCase("vi")) &&
      (filter === "all" ||
        (filter === "open"
          ? now < activity.deadlineAt
          : now >= activity.deadlineAt)),
  );
  const submitted =
    detail?.groups.filter((group) => group.submissions.length).length ?? 0;
  const ownGroup = detail?.groups.find((group) =>
    group.members.some((member) => member.id === user.id),
  );
  const visibleGroups =
    detail?.groups.filter(
      (group) =>
        groupFilter === "all" ||
        (groupFilter === "submitted"
          ? !!group.submissions.length
          : !group.submissions.length),
    ) ?? [];
  const createButton = (
    <button
      className="button primary"
      disabled={!classroom.studentCount}
      onClick={() => setCreating(true)}
    >
      <Plus size={16} />
      Tạo hoạt động
    </button>
  );

  return (
    <div className="group-workspace">
      <WorkspaceHeading className="page-heading group-page-heading">
        <div className="group-heading-copy">
          <h1>Hoạt động nhóm</h1>
        </div>
        <img
          className="group-heading-illustration"
          src="/assets/group-learning-v1.webp"
          alt=""
          width={1536}
          height={1024}
          decoding="async"
        />
      </WorkspaceHeading>
      {error && (
        <div className="error-banner" role="alert">
          {error}
          <button
            type="button"
            disabled={loading}
            onClick={() => void refresh(selected)}
          >
            Thử lại
          </button>
        </div>
      )}
      {notice && (
        <p className="success-banner" role="status">
          <CheckCircle2 size={18} />
          {notice}
        </p>
      )}
      {!selected && (
        <>
          <div className="workspace-stats">
            <div className="card workspace-stat">
              <span>Hoạt động của lớp</span>
              <strong>{loading ? "—" : activities.length}</strong>
              <small>{classroom.name}</small>
            </div>
            <div className="card workspace-stat">
              <span>Đang nhận bài</span>
              <strong>
                {loading
                  ? "—"
                  : activities.filter((a) => now < a.deadlineAt).length}
              </strong>
            </div>
            <div className="card workspace-stat">
              <span>{teacher ? "Nhóm đã nộp" : "Hoạt động đã nộp"}</span>
              <strong>
                {loading
                  ? "—"
                  : activities.reduce(
                      (n, a) =>
                        n +
                        (teacher ? a.submittedGroups : Number(a.hasSubmitted)),
                      0,
                    )}
              </strong>
            </div>
          </div>
          <div className="workspace-filters group-list-filters">
            <label className="search-input">
              <Search size={18} />
              <input
                aria-label="Tìm hoạt động"
                placeholder="Tìm tên hoạt động…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label="Lọc hoạt động"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Tất cả hoạt động</option>
              <option value="open">Đang nhận bài</option>
              <option value="closed">Đã hết hạn</option>
            </select>
            {teacher && !user.readOnly && createButton}
          </div>
        </>
      )}
      {selected && (
        <div className="group-toolbar">
          <button
            className="text-button"
            onClick={() => {
              setSelected("");
              setDetail(null);
              setNotice("");
            }}
          >
            <ArrowLeft size={16} />
            Danh sách hoạt động
          </button>
          {teacher && !user.readOnly && createButton}
        </div>
      )}
      {loading && <p role="status">Đang tải hoạt động…</p>}
      {!selected &&
        !loading &&
        (activities.length ? (
          <div className="group-activity-grid">
            {visibleActivities.map((activity) => (
              <button
                key={activity.id}
                className="card group-activity-card"
                onClick={() => {
                  setSelected(activity.id);
                  setGroupFilter("all");
                  setNotice("");
                }}
              >
                <div className="group-section-head">
                  <span className="group-card-icon">
                    <Users size={22} />
                  </span>
                  <span
                    className={`group-status ${now >= activity.deadlineAt ? "closed" : "open"}`}
                  >
                    {now >= activity.deadlineAt
                      ? "Đã hết hạn"
                      : "Đang nhận bài"}
                  </span>
                </div>
                <h2>{activity.title}</h2>
                <p>
                  <Clock3 size={16} />
                  Hạn nộp: {date(activity.deadlineAt)}
                </p>
                <p>
                  <Users size={16} />
                  {teacher
                    ? `${activity.submittedGroups}/${activity.groupCount} nhóm đã nộp`
                    : activity.myGroupNumber
                      ? `Nhóm ${activity.myGroupNumber} · ${activity.hasSubmitted ? "Đã nộp bài" : "Chưa nộp bài"}`
                      : "Bạn chưa được phân nhóm"}
                </p>
                {teacher && (
                  <div
                    className="group-progress"
                    role="progressbar"
                    aria-label={`Tiến độ ${activity.title}`}
                    aria-valuemin={0}
                    aria-valuemax={activity.groupCount}
                    aria-valuenow={activity.submittedGroups}
                  >
                    <span
                      style={{
                        width: `${(activity.submittedGroups / activity.groupCount) * 100}%`,
                      }}
                    />
                  </div>
                )}
                <span className="group-card-footer">
                  {activity.groupCount} nhóm <span>Xem hoạt động →</span>
                </span>
              </button>
            ))}
            {!visibleActivities.length && (
              <Empty
                title="Không tìm thấy hoạt động"
                text="Thử tên hoặc trạng thái khác."
              />
            )}
          </div>
        ) : (
          <Empty
            title="Chưa có hoạt động nhóm"
            text={
              teacher
                ? "Thêm học sinh vào lớp, rồi tạo hoạt động và số nhóm muốn chia."
                : "Hoạt động sẽ xuất hiện khi giáo viên giao bài cho lớp."
            }
          />
        ))}
      {selected && detail && (
        <>
          <section className="card group-detail-summary">
            <div>
              <span className="eyebrow">
                {detail.classroomName} · {detail.teacherName}
              </span>
              <h2>{detail.title}</h2>
              <span
                className={`group-status ${now >= detail.deadlineAt ? "closed" : "open"}`}
              >
                {now >= detail.deadlineAt ? "Đã hết hạn nộp" : "Đang nhận bài"}
              </span>
            </div>
            <div className="group-deadline-block">
              <span>
                <Clock3 size={17} />
                Hạn nộp sản phẩm
              </span>
              <strong>{date(detail.deadlineAt)}</strong>
              {now >= detail.deadlineAt && (
                <small>
                  {teacher && detail.teacherSubmissions
                    ? "Học sinh cần gia hạn; giáo viên vẫn nộp thay được"
                    : "Cần gia hạn để nộp thêm"}
                </small>
              )}
              {!teacher && ownGroup && now < detail.deadlineAt && (
                <button
                  className="button primary small"
                  onClick={() => setDetailSection("submissions")}
                >
                  Nộp bài
                </button>
              )}
              {teacher && !user.readOnly && (
                <button
                  className="button outline small"
                  onClick={() => setExtending(true)}
                >
                  Gia hạn nộp bài
                </button>
              )}
            </div>
            <div className="group-completion">
              <strong>
                {teacher
                  ? `${submitted}/${detail.groupCount}`
                  : ownGroup?.submissions.length
                    ? "Đã nộp"
                    : "Chưa nộp"}
              </strong>
              <span>
                {teacher ? "nhóm đã nộp sản phẩm" : "trạng thái nhóm của bạn"}
              </span>
              {teacher && (
                <div className="group-progress">
                  <span
                    style={{
                      width: `${(submitted / detail.groupCount) * 100}%`,
                    }}
                  />
                </div>
              )}
            </div>
          </section>
          <SectionTabs
            label="Nội dung hoạt động"
            value={detailSection}
            onChange={setDetailSection}
            items={[
              {
                id: "requirements",
                label: "Yêu cầu",
                content: (
                  <section className="card group-requirements">
                    <h3 className="group-panel-title">
                      <FileText size={20} />
                      Yêu cầu hoạt động
                    </h3>
                    {detail.instructions && (
                      <div className="group-instructions">
                        {detail.instructions}
                      </div>
                    )}
                    {detail.requirementText && (
                      <div className="group-word-text">
                        {detail.requirementText}
                      </div>
                    )}
                    {detail.requirementFile && (
                      <>
                        <FileLink file={detail.requirementFile} />
                        <p className="subtle-note">
                          Tải bản gốc để xem hình ảnh và bố cục đầy đủ.
                        </p>
                      </>
                    )}
                    {!!detail.extensions.length && (
                      <details className="group-extensions">
                        <summary>
                          Lịch sử gia hạn ({detail.extensions.length})
                        </summary>
                        {detail.extensions.map((extension, index) => (
                          <p key={index}>
                            {date(extension.oldDeadlineAt)} →{" "}
                            <strong>{date(extension.deadlineAt)}</strong>
                            <br />
                            <small>
                              {extension.changedBy} ·{" "}
                              {date(extension.changedAt)}
                              {extension.reason && ` · ${extension.reason}`}
                            </small>
                          </p>
                        ))}
                      </details>
                    )}
                  </section>
                ),
              },
              ...(["members", "submissions", "discussion"] as const).map(
                (section) => ({
                  id: section,
                  label:
                    section === "members"
                      ? "Thành viên"
                      : section === "submissions"
                        ? "Bài nộp"
                        : "Trao đổi",
                  content: (
                    <div className="group-products-panel">
                      {section === "discussion" && (
                        <p className="info-panel" role="status">
                          {detail.discussionOpen
                            ? "Xem bài nộp và gửi câu hỏi cho các nhóm."
                            : detail.canDiscuss
                              ? "Phản biện mở khi đã gia hạn ít nhất một lần và hết hạn nộp mới."
                              : "Trao đổi chưa khả dụng. Vui lòng thử lại sau."}
                        </p>
                      )}
                      <SectionTitle
                        title={
                          teacher || detail.discussionOpen
                            ? `Danh sách ${detail.groupCount} nhóm`
                            : "Nhóm của bạn"
                        }
                      />
                      {teacher && section !== "members" && (
                        <div
                          className="group-tabs"
                          aria-label={`Lọc nhóm · ${section === "submissions" ? "Bài nộp" : "Trao đổi"}`}
                        >
                          {[
                            ["all", `Tất cả (${detail.groups.length})`],
                            [
                              "pending",
                              `Chưa nộp (${detail.groups.length - submitted})`,
                            ],
                            ["submitted", `Đã nộp (${submitted})`],
                          ].map(([value, label]) => (
                            <button
                              key={value}
                              type="button"
                              aria-pressed={groupFilter === value}
                              className={groupFilter === value ? "active" : ""}
                              onClick={() => setGroupFilter(value)}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                      {!detail.groups.length && (
                        <Empty
                          title="Bạn chưa được phân nhóm"
                          text="Liên hệ giáo viên nếu bạn vào lớp sau khi chia nhóm."
                        />
                      )}
                      <div className="group-roster-grid">
                        {(section === "members"
                          ? detail.groups
                          : visibleGroups
                        ).map((group) => (
                          <section
                            className={`card ${section === "members" ? "group-member-card" : section === "submissions" ? "group-roster" : "group-discussion-card"} ${group.submissions.length ? "submitted" : "pending"}`}
                            key={group.id}
                          >
                            <div className="group-section-head">
                              <div>
                                <h3>
                                  Nhóm {group.number}
                                  {group.id === ownGroup?.id &&
                                    " · Nhóm của bạn"}
                                </h3>
                                <small>
                                  {
                                    group.members.filter(
                                      (member) => member.active,
                                    ).length
                                  }{" "}
                                  thành viên
                                </small>
                              </div>
                              <span
                                className={`group-status ${group.submissions.length ? "done" : "pending"}`}
                              >
                                {group.submissions.length
                                  ? "Đã nộp bài"
                                  : "Chưa nộp bài"}
                              </span>
                            </div>
                            {section === "members" ? (
                              <>
                                <ul className="group-members">
                                  {representativeFirst(group).map((member) => (
                                    <li key={member.id}>
                                      <Avatar
                                        name={member.name}
                                        avatarId={
                                          member.id === user.id
                                            ? user.avatarId
                                            : member.avatarId
                                        }
                                        className="group-member-avatar"
                                      />
                                      <span>
                                        {member.name}
                                        {!member.active && " · Đã rời lớp"}
                                      </span>
                                      {member.id === group.representativeId && (
                                        <small>Đại diện</small>
                                      )}
                                    </li>
                                  ))}
                                </ul>

                                {teacher && !user.readOnly && (
                                  <Representative
                                    key={group.representativeId}
                                    activity={detail}
                                    group={group}
                                    onUpdate={() =>
                                      updated("Đã cập nhật đại diện nhóm.")
                                    }
                                  />
                                )}
                              </>
                            ) : (
                              <>
                                {section === "submissions" &&
                                  teacher &&
                                  !user.readOnly &&
                                  detail.teacherSubmissions &&
                                  (submitFor === group.id ? (
                                    <SubmissionForm
                                      activity={detail}
                                      group={group}
                                      onCancel={() => setSubmitFor("")}
                                      onUpdate={async () => {
                                        setSubmitFor("");
                                        await updated(
                                          `Đã nộp sản phẩm thay Nhóm ${group.number}.`,
                                        );
                                      }}
                                      onRefresh={() => refresh(selected, true)}
                                    />
                                  ) : (
                                    <button
                                      type="button"
                                      className="button secondary small group-submit-for"
                                      onClick={() => setSubmitFor(group.id)}
                                    >
                                      <Plus size={16} />
                                      Nộp thay Nhóm {group.number}
                                    </button>
                                  ))}
                                {section === "submissions" && !teacher && (
                                  <>
                                    {group.id === ownGroup?.id &&
                                    group.members.some(
                                      (member) =>
                                        member.id === user.id && member.active,
                                    ) ? (
                                      now < detail.deadlineAt ? (
                                        detail.memberSubmissions ||
                                        group.representativeId === user.id ? (
                                          <SubmissionForm
                                            activity={detail}
                                            group={group}
                                            onUpdate={() =>
                                              updated(
                                                "Đã nhận bài nộp của nhóm.",
                                              )
                                            }
                                            onRefresh={() =>
                                              refresh(selected, true)
                                            }
                                          />
                                        ) : (
                                          <p
                                            className="subtle-note"
                                            role="status"
                                          >
                                            Hiện tại chỉ đại diện nộp được.
                                            Quyền nộp cho tất cả thành viên đang
                                            chờ cập nhật hệ thống.
                                          </p>
                                        )
                                      ) : (
                                        <p
                                          className="subtle-note"
                                          role="status"
                                        >
                                          Đã hết hạn nộp bài. Giáo viên cần gia
                                          hạn để nhóm nộp thêm.
                                        </p>
                                      )
                                    ) : null}
                                  </>
                                )}
                                <h4 className="group-products-title">
                                  Sản phẩm đã nộp{" "}
                                  <span>{group.submissions.length}</span>
                                </h4>
                                {!group.submissions.length && (
                                  <div className="group-no-product">
                                    <FileText size={22} />
                                    <p>Chưa có sản phẩm.</p>
                                    <small>
                                      File hoặc link sẽ xuất hiện tại đây khi
                                      nhóm nộp bài.
                                    </small>
                                  </div>
                                )}
                                {group.submissions.map((submission, index) => (
                                  <article
                                    className="group-submission"
                                    key={submission.id}
                                  >
                                    <strong>
                                      Lần {submission.version}
                                      {index === 0 && " · Mới nhất"}
                                    </strong>
                                    <p>
                                      <small>
                                        {submission.submittedBy}
                                        {submission.byTeacher &&
                                          " (giáo viên nộp thay)"}{" "}
                                        ·{" "}
                                        {date(submission.submittedAt)}
                                      </small>
                                    </p>
                                    {submission.file && (
                                      <FileLink file={submission.file} />
                                    )}
                                    {submission.link && (
                                      <a
                                        className="group-product-link"
                                        href={submission.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                      >
                                        Mở sản phẩm: {submission.link}
                                      </a>
                                    )}
                                    {submission.note && (
                                      <p className="group-instructions">
                                        {submission.note}
                                      </p>
                                    )}
                                  </article>
                                ))}

                                {section === "discussion" &&
                                  detail.discussionOpen &&
                                  group.submissions.length > 0 && (
                                    <GroupDiscussion
                                      activity={detail}
                                      group={group}
                                      user={user}
                                    />
                                  )}
                              </>
                            )}
                          </section>
                        ))}
                        {section !== "members" &&
                          !!detail.groups.length &&
                          !visibleGroups.length && (
                            <Empty
                              title="Không có nhóm ở trạng thái này"
                              text="Chọn bộ lọc khác để xem các nhóm."
                            />
                          )}
                      </div>
                    </div>
                  ),
                }),
              ),
            ]}
          />
        </>
      )}
      {creating && (
        <CreateActivity
          classroom={classroom}
          onClose={closeCreate}
          onCreated={(activity) => {
            setCreating(false);
            setSelected(activity.id);
            setNotice("Đã tạo hoạt động và chia nhóm ngẫu nhiên.");
          }}
        />
      )}
      {extending && detail && (
        <ExtendActivity
          activity={detail}
          onClose={closeExtend}
          onUpdated={async () => {
            setExtending(false);
            await updated("Đã gia hạn nộp bài.");
          }}
        />
      )}
    </div>
  );
}

function CreateActivity({
  classroom,
  onClose,
  onCreated,
}: {
  classroom: Classroom;
  onClose: () => void;
  onCreated: (activity: GroupActivity) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(crypto.randomUUID());
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    const file = data.get("requirement") as File;
    if (!file.size) data.delete("requirement");
    if (file.size > 5 * 1024 * 1024) {
      setError("File yêu cầu vượt quá 5 MB.");
      return;
    }
    if (!String(data.get("instructions")).trim() && !file.size) {
      setError("Nhập yêu cầu hoặc tải file Word có nội dung chữ.");
      return;
    }
    data.set(
      "deadlineAt",
      String(new Date(String(data.get("deadlineAt"))).getTime()),
    );
    data.set("requestId", requestId.current);
    setBusy(true);
    try {
      onCreated(
        await api<GroupActivity>(
          `/classrooms/${classroom.id}/group-activities`,
          data,
        ),
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Tạo hoạt động nhóm" onClose={onClose}>
      <form
        onSubmit={(event) => void submit(event)}
        onChange={() => {
          requestId.current = crypto.randomUUID();
        }}
      >
        <fieldset disabled={busy} className="group-fieldset">
          <label>
            Tên hoạt động
            <input
              name="title"
              required
              maxLength={200}
              placeholder="Ví dụ: Thiết kế mô hình tiết kiệm năng lượng"
            />
          </label>
          <label>
            Lớp học
            <input value={classroom.name} readOnly />
          </label>
          <label>
            Yêu cầu hoạt động
            <textarea
              name="instructions"
              rows={5}
              maxLength={20000}
              placeholder="Mục tiêu, nhiệm vụ và tiêu chí sản phẩm…"
            />
          </label>
          <label>
            File yêu cầu Word
            <input name="requirement" type="file" accept=".docx" />
            <small>
              .docx, tối đa 5 MB. Có thể nhập yêu cầu, tải Word hoặc dùng cả
              hai.
            </small>
          </label>
          <div className="form-grid">
            <label>
              Số nhóm
              <input
                name="groupCount"
                type="number"
                min={1}
                max={classroom.studentCount}
                defaultValue={Math.min(4, classroom.studentCount)}
                required
              />
              <small>
                {classroom.studentCount} học sinh; các nhóm được chia cân bằng.
              </small>
            </label>
            <label>
              Hạn nộp
              <input
                name="deadlineAt"
                type="datetime-local"
                defaultValue={localInput(Date.now() + 86400000)}
                required
              />
              <small>Theo múi giờ của thiết bị đang dùng.</small>
            </label>
          </div>
          <p className="subtle-note">
            Thành viên được chọn ngẫu nhiên. Bạn có thể đổi người đại diện sau
            khi tạo.
          </p>
          {error && (
            <div className="error-banner" role="alert">
              {error}
            </div>
          )}
          <div className="modal-actions">
            <button className="button outline" type="button" onClick={onClose}>
              Hủy
            </button>
            <button className="button primary">
              {busy ? "Đang tạo…" : "Tạo và chia nhóm"}
            </button>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}

function Representative({
  activity,
  group,
  onUpdate,
}: {
  activity: GroupActivity;
  group: ActivityGroup;
  onUpdate: () => Promise<void>;
}) {
  const [value, setValue] = useState(group.representativeId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="group-representative"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
          await api(
            `/group-activities/${activity.id}/groups/${group.id}/representative`,
            {
              studentId: value,
              expectedRepresentativeId: group.representativeId,
            },
          );
          await onUpdate();
        } catch (e) {
          setError(errorMessage(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Đại diện · Nhóm {group.number}
        <select
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={busy}
        >
          {!group.members.some(
            (member) => member.id === group.representativeId && member.active,
          ) && (
            <option value={group.representativeId} disabled>
              Đại diện đã rời lớp
            </option>
          )}
          {representativeFirst(group)
            .filter((member) => member.active)
            .map((member) => (
              <option value={member.id} key={member.id}>
                {member.name}
              </option>
            ))}
        </select>
      </label>
      <button
        className="button outline"
        disabled={busy || value === group.representativeId}
      >
        Lưu đại diện
      </button>
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
    </form>
  );
}

function ExtendActivity({
  activity,
  onClose,
  onUpdated,
}: {
  activity: GroupActivity;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal title="Gia hạn nộp bài" onClose={onClose}>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setBusy(true);
          setError("");
          try {
            await api(`/group-activities/${activity.id}/deadline`, {
              deadlineAt: new Date(String(data.get("deadlineAt"))).getTime(),
              expectedDeadlineAt: activity.deadlineAt,
              reason: data.get("reason"),
            });
            await onUpdated();
          } catch (e) {
            setError(errorMessage(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy} className="group-fieldset">
          <p>
            Hạn hiện tại: <strong>{date(activity.deadlineAt)}</strong>
          </p>
          <label>
            Hạn nộp mới
            <input
              name="deadlineAt"
              type="datetime-local"
              defaultValue={localInput(
                Math.max(activity.deadlineAt, activity.serverNow) + 86400000,
              )}
              required
            />
            <small>
              Hạn mới phải muộn hơn hạn hiện tại và thời gian bây giờ.
            </small>
          </label>
          <label>
            Lý do gia hạn
            <textarea name="reason" rows={3} maxLength={1000} />
          </label>
          {error && (
            <div className="error-banner" role="alert">
              {error}
            </div>
          )}
          <div className="modal-actions">
            <button type="button" className="button outline" onClick={onClose}>
              Hủy
            </button>
            <button className="button primary">
              {busy ? "Đang lưu…" : "Lưu hạn mới"}
            </button>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}

function SubmissionForm({
  activity,
  group,
  onCancel,
  onUpdate,
  onRefresh,
}: {
  activity: GroupActivity;
  group: ActivityGroup;
  /** Set when the teacher hands in for this group. */
  onCancel?: () => void;
  onUpdate: () => Promise<void>;
  onRefresh: () => Promise<void>;
}) {
  const [kind, setKind] = useState("file");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(crypto.randomUUID());
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError("");
    const file = data.get("product") as File | null;
    if (file && file.size > 10 * 1024 * 1024) {
      setError("File sản phẩm vượt quá 10 MB.");
      return;
    }
    data.set("requestId", requestId.current);
    if (onCancel) data.set("groupId", group.id);
    setBusy(true);
    try {
      await api(`/group-activities/${activity.id}/submissions`, data);
      form.reset();
      requestId.current = crypto.randomUUID();
      await onUpdate();
    } catch (e) {
      setError(errorMessage(e));
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="group-submit-form"
      onSubmit={(event) => void submit(event)}
      onChange={() => {
        requestId.current = crypto.randomUUID();
      }}
    >
      <fieldset disabled={busy} className="group-fieldset">
        <h3>
          {onCancel
            ? `Nộp thay Nhóm ${group.number}`
            : group.submissions.length
              ? "Nộp phiên bản mới"
              : "Nộp sản phẩm nhóm"}
        </h3>
        <label>
          Hình thức nộp
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option value="file">File Word / PDF / PowerPoint</option>
            <option value="link">Link Canva hoặc sản phẩm trực tuyến</option>
          </select>
        </label>
        {kind === "file" ? (
          <label>
            File sản phẩm
            <input
              name="product"
              type="file"
              accept=".doc,.docx,.pdf,.ppt,.pptx"
              required
            />
            <small>Tối đa 10 MB.</small>
          </label>
        ) : (
          <label>
            Link sản phẩm
            <input
              name="link"
              type="url"
              required
              maxLength={2000}
              placeholder="https://www.canva.com/…"
            />
            <small>Bật quyền xem cho người có link trước khi nộp.</small>
          </label>
        )}
        <label>
          Ghi chú
          <textarea name="note" rows={2} maxLength={3000} />
        </label>
        {error && (
          <div className="error-banner" role="alert">
            {error}
          </div>
        )}
        <p className="subtle-note">
          {onCancel
            ? "Lưu thành phiên bản mới, ghi tên giáo viên. Bài nhóm đã nộp vẫn được giữ."
            : "Mỗi lần nộp được lưu riêng. Nhóm có thể nộp lại trước hạn."}
        </p>
        <div className="group-submit-actions">
          {onCancel && (
            <button type="button" className="button outline" onClick={onCancel}>
              Hủy
            </button>
          )}
          <button className="button primary">
            {busy ? "Đang nộp…" : onCancel ? "Nộp thay nhóm" : "Nộp bài nhóm"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
