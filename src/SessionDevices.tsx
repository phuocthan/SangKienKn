import { useEffect, useState } from "react";
import { api, ApiError, errorMessage } from "./api";

type SessionRow = {
  at: number;
  chapter: string;
  ip: string;
  device: string;
  deviceKey: string | null;
  sharedDevice: string[];
  sharedIp: string[];
};
type SharedGroup = {
  kind: "device" | "ip";
  key: string;
  device?: string;
  students: string[];
  sessions: number;
  lastAt: number;
};

// "08/12 22:03" in Vietnam time.
const when = (at: number) => {
  const d = new Date(at + 7 * 3600000);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
};

// 08/12/2026: IP and device of practice sessions (kept 90 days), class owners only.
export function SessionDevices({
  classroomId,
  studentId,
}: {
  classroomId: string;
  studentId: string;
}) {
  const [data, setData] = useState<{
    sessions?: SessionRow[];
    groups?: SharedGroup[];
  }>();
  const [error, setError] = useState("");
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let alive = true;
    setData(undefined);
    setError("");
    api<{ sessions?: SessionRow[]; groups?: SharedGroup[] }>(
      `/classrooms/${classroomId}/session-clients${studentId ? `?student=${encodeURIComponent(studentId)}` : ""}`,
    )
      .then((r) => alive && setData(r))
      .catch((e) => {
        if (!alive) return;
        // Read-only viewers and older servers: the section simply stays hidden.
        if (e instanceof ApiError && [403, 404].includes(e.status))
          setHidden(true);
        else setError(errorMessage(e));
      });
    return () => {
      alive = false;
    };
  }, [classroomId, studentId]);
  if (hidden) return null;
  return (
    <section
      className="session-devices"
      aria-labelledby="session-devices-title"
    >
      <h3 id="session-devices-title">
        {studentId ? "IP và thiết bị khi luyện tập" : "Thiết bị/IP dùng chung"}
      </h3>
      <p className="session-devices-note">
        Ghi khi học sinh bắt đầu luyện tập, giữ 90 ngày. Cùng IP có thể chỉ là
        chung wifi trường/nhà hoặc mạng 4G; cùng mã thiết bị nghĩa là cùng một
        trình duyệt trên một máy.
      </p>
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      {!data && !error && <p className="muted">Đang tải…</p>}
      {data?.sessions &&
        (data.sessions.length ? (
          <ul className="session-devices-list">
            {data.sessions.map((s) => (
              <li key={s.at + s.chapter}>
                <strong>
                  {when(s.at)} · {s.chapter}
                </strong>
                <span>
                  {s.device}
                  {s.deviceKey && ` · mã ${s.deviceKey}`} · IP {s.ip || "—"}
                </span>
                {s.sharedDevice.length > 0 && (
                  <span className="session-devices-flag device">
                    Cùng thiết bị: {s.sharedDevice.join(", ")}
                  </span>
                )}
                {s.sharedIp.length > 0 && (
                  <span className="session-devices-flag">
                    Cùng IP: {s.sharedIp.join(", ")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">
            Chưa có phiên luyện tập nào được ghi thiết bị.
          </p>
        ))}
      {data?.groups &&
        (data.groups.length ? (
          <ul className="session-devices-groups">
            {data.groups.map((g) => (
              <li key={g.kind + g.key} className={g.kind}>
                <strong>
                  {g.kind === "device"
                    ? `Cùng thiết bị (${g.device}, mã ${g.key})`
                    : `Cùng IP ${g.key}`}
                </strong>
                <span>
                  {g.students.length} học sinh: {g.students.join(", ")}
                </span>
                <small className="muted">
                  {g.sessions} phiên · gần nhất {when(g.lastAt)}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Chưa thấy thiết bị hoặc IP dùng chung.</p>
        ))}
    </section>
  );
}
