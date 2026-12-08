import type { DatabaseSync } from "node:sqlite";
import type { IncomingHttpHeaders } from "node:http";

// 08/12/2026: IP + device of each practice session, for teachers to spot one
// person studying on several accounts. Kept 90 days, shown to class owners only.
export const SESSION_CLIENT_RETENTION_MS = 90 * 24 * 3600 * 1000;

export function ensureSessionClientSchema(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS study_session_clients (
    session_id TEXT PRIMARY KEY, student_id TEXT NOT NULL REFERENCES users(id),
    chapter_id TEXT NOT NULL REFERENCES chapters(id), created_at INTEGER NOT NULL,
    ip TEXT NOT NULL, user_agent TEXT NOT NULL, device_id TEXT
  );
  CREATE INDEX IF NOT EXISTS study_session_clients_student ON study_session_clients(student_id, created_at);
  CREATE INDEX IF NOT EXISTS study_session_clients_device ON study_session_clients(device_id);
  CREATE INDEX IF NOT EXISTS study_session_clients_ip ON study_session_clients(ip);`);
}

const PRIVATE = [
  /^10\./,
  /^127\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, // carrier-grade / platform internal
  /^169\.254\./,
  /^::1$/,
  /^f[cd][0-9a-f]{2}:/i,
  /^fe80:/i,
];
const normalize = (ip: string) => ip.trim().replace(/^::ffff:/, "");
const isPrivate = (ip: string) => PRIVATE.some((r) => r.test(ip));

// Behind Railway the socket address is the platform proxy. Walk the forwarded
// chain from the right (entries appended by trusted hops) and take the first
// public address; a client-supplied prefix cannot override the real hop.
export function clientIp(
  headers: IncomingHttpHeaders,
  socketAddress: string | undefined,
  trustForwarded: boolean,
): string {
  const socket = normalize(socketAddress ?? "");
  if (!trustForwarded) return socket;
  const chain = String(headers["x-forwarded-for"] ?? "")
    .split(",")
    .map(normalize)
    .filter(Boolean);
  for (let i = chain.length - 1; i >= 0; i--)
    if (!isPrivate(chain[i])) return chain[i];
  return chain[0] ?? socket;
}

export function deviceLabel(userAgent: string): string {
  const ua = userAgent;
  const os = /Windows/.test(ua)
    ? "Windows"
    : /iPhone/.test(ua)
      ? "iPhone"
      : /iPad/.test(ua)
        ? "iPad"
        : /Android/.test(ua)
          ? "Android"
          : /CrOS/.test(ua)
            ? "Chromebook"
            : /Mac OS X|Macintosh/.test(ua)
              ? "Mac"
              : /Linux/.test(ua)
                ? "Linux"
                : "Thiết bị khác";
  const browser = /Zalo/i.test(ua)
    ? "Zalo"
    : /coc_coc_browser/i.test(ua)
      ? "Cốc Cốc"
      : /Edg\//.test(ua)
        ? "Edge"
        : /OPR\/|Opera/.test(ua)
          ? "Opera"
          : /Firefox\//.test(ua)
            ? "Firefox"
            : /Chrome\//.test(ua)
              ? "Chrome"
              : /Safari\//.test(ua)
                ? "Safari"
                : "Trình duyệt khác";
  return `${os} · ${browser}`;
}

const DEVICE_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function recordSessionClient(
  db: DatabaseSync,
  entry: {
    sessionId: string;
    studentId: string;
    chapterId: string;
    at: number;
    ip: string;
    userAgent: string;
    deviceId: unknown;
  },
) {
  db.prepare("DELETE FROM study_session_clients WHERE created_at<?").run(
    entry.at - SESSION_CLIENT_RETENTION_MS,
  );
  db.prepare(
    "INSERT OR IGNORE INTO study_session_clients VALUES(?,?,?,?,?,?,?)",
  ).run(
    entry.sessionId,
    entry.studentId,
    entry.chapterId,
    entry.at,
    entry.ip.slice(0, 64),
    entry.userAgent.slice(0, 300),
    typeof entry.deviceId === "string" && DEVICE_ID.test(entry.deviceId)
      ? entry.deviceId.toLowerCase()
      : null,
  );
}

export type SessionClientRow = {
  at: number;
  chapter: string;
  ip: string;
  device: string;
  deviceKey: string | null;
  sharedDevice: string[];
  sharedIp: string[];
};
export type SharedGroup = {
  kind: "device" | "ip";
  key: string;
  device?: string;
  students: string[];
  sessions: number;
  lastAt: number;
};

// Only classmates' names are revealed, never other classes' students.
export function sessionClientReport(
  db: DatabaseSync,
  classroomId: string,
  studentId: string | null,
  since: number,
) {
  const members = new Map(
    db
      .prepare(
        "SELECT u.id,u.name FROM memberships m JOIN users u ON u.id=m.student_id WHERE m.classroom_id=?",
      )
      .all(classroomId)
      .map((r) => [String(r.id), String(r.name)]),
  );
  const rows = db
    .prepare(
      `SELECT c.*, ch.title FROM study_session_clients c JOIN chapters ch ON ch.id=c.chapter_id
      WHERE ch.classroom_id=? AND c.created_at>=? ORDER BY c.created_at DESC`,
    )
    .all(classroomId, since)
    .filter((r) => members.has(String(r.student_id)));
  const byDevice = new Map<string, Set<string>>(),
    byIp = new Map<string, Set<string>>();
  for (const r of rows) {
    const sid = String(r.student_id);
    if (r.device_id) {
      const set = byDevice.get(String(r.device_id)) ?? new Set();
      byDevice.set(String(r.device_id), set.add(sid));
    }
    const set = byIp.get(String(r.ip)) ?? new Set();
    byIp.set(String(r.ip), set.add(sid));
  }
  const others = (set: Set<string> | undefined, self: string) =>
    [...(set ?? [])]
      .filter((id) => id !== self)
      .map((id) => members.get(id)!)
      .sort((a, b) => a.localeCompare(b, "vi"));
  const shortKey = (key: string) => key.slice(0, 8);
  if (studentId) {
    return {
      sessions: rows
        .filter((r) => String(r.student_id) === studentId)
        .slice(0, 30)
        .map((r): SessionClientRow => ({
          at: Number(r.created_at),
          chapter: String(r.title),
          ip: String(r.ip),
          device: deviceLabel(String(r.user_agent)),
          deviceKey: r.device_id ? shortKey(String(r.device_id)) : null,
          sharedDevice: r.device_id
            ? others(byDevice.get(String(r.device_id)), studentId)
            : [],
          sharedIp: others(byIp.get(String(r.ip)), studentId),
        })),
    };
  }
  const groups: SharedGroup[] = [];
  for (const [kind, map] of [
    ["device", byDevice],
    ["ip", byIp],
  ] as const)
    for (const [key, set] of map) {
      if (set.size < 2) continue;
      const matching = rows.filter((r) =>
        kind === "device" ? String(r.device_id) === key : String(r.ip) === key,
      );
      groups.push({
        kind,
        key: kind === "device" ? shortKey(key) : key,
        ...(kind === "device"
          ? { device: deviceLabel(String(matching[0].user_agent)) }
          : {}),
        students: [...set]
          .map((id) => members.get(id)!)
          .sort((a, b) => a.localeCompare(b, "vi")),
        sessions: matching.length,
        lastAt: Number(matching[0].created_at),
      });
    }
  groups.sort(
    (a, b) =>
      (a.kind === "device" ? 0 : 1) - (b.kind === "device" ? 0 : 1) ||
      a.students.length - b.students.length ||
      b.lastAt - a.lastAt,
  );
  return { groups };
}
