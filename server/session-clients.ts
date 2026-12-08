import { isIP } from "node:net";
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

// Behind Railway the socket address is the platform proxy. Railway documents
// X-Real-IP as the client's address; production data on 08/12/2026 showed the
// right-most public X-Forwarded-For hop was an edge node, not the student.
// Fall back to that walk only when X-Real-IP is missing or not an IP.
export function clientIp(
  headers: IncomingHttpHeaders,
  socketAddress: string | undefined,
  trustForwarded: boolean,
): string {
  const socket = normalize(socketAddress ?? "");
  if (!trustForwarded) return socket;
  const real = normalize(String(headers["x-real-ip"] ?? ""));
  if (isIP(real)) return real;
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
};
export type SharedGroup = {
  key: string;
  ip: string;
  device: string;
  students: string[];
  sessions: number;
  lastAt: number;
};

// Only classmates' names are revealed, never other classes' students.
// Flag only same device AND same IP (user's choice 08/12/2026): IP alone is
// common (one home, school wifi).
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
  const pairKey = (r: Record<string, unknown>) =>
    r.device_id && r.ip ? `${r.device_id}|${r.ip}` : null;
  const byPair = new Map<string, Set<string>>();
  for (const r of rows) {
    const key = pairKey(r);
    if (!key) continue;
    const set = byPair.get(key) ?? new Set();
    byPair.set(key, set.add(String(r.student_id)));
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
          sharedDevice: others(byPair.get(pairKey(r) ?? ""), studentId),
        })),
    };
  }
  const groups: SharedGroup[] = [];
  for (const [key, set] of byPair) {
    if (set.size < 2) continue;
    const matching = rows.filter((r) => pairKey(r) === key);
    groups.push({
      key: shortKey(key),
      ip: String(matching[0].ip),
      device: deviceLabel(String(matching[0].user_agent)),
      students: [...set]
        .map((id) => members.get(id)!)
        .sort((a, b) => a.localeCompare(b, "vi")),
      sessions: matching.length,
      lastAt: Number(matching[0].created_at),
    });
  }
  groups.sort(
    (a, b) => a.students.length - b.students.length || b.lastAt - a.lastAt,
  );
  return { groups };
}
