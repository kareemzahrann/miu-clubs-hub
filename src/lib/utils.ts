export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export const uid = (prefix = 'id') => `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;

const DAY = 86_400_000;

/** ISO string for a moment relative to now (used to keep seed data fresh). */
export function fromNow(days: number, hour = 12, minute = 0): string {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3_600_000).toISOString();
}

/** YYYY-MM-DD in local time */
export function dateKey(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.round(diff / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return formatDate(iso, { month: 'short', day: 'numeric' });
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return new Date(iso).toLocaleDateString('en-GB', opts);
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(iso: string) {
  return `${formatDate(iso)} · ${formatTime(iso)}`;
}

/** Combine an interview's date + time fields into a Date */
export function interviewDate(date: string, time: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

export function isSameWeek(iso: string): boolean {
  const t = new Date(iso).getTime();
  const now = Date.now();
  return t >= now && t <= now + 7 * DAY;
}

export function daysUntil(iso: string | Date): number {
  const t = typeof iso === 'string' ? new Date(iso).getTime() : iso.getTime();
  return Math.ceil((t - Date.now()) / DAY);
}

export function compactNumber(n: number) {
  return Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

export function initials(name: string) {
  return name
    .replace(/^MIU\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}

/** Any university address: students and the ready-made staff accounts (acpc@, student.activities@ ...). */
export const isMiuEmail = (email: string) => /^[a-z0-9._%+-]+@miuegypt\.edu\.eg$/i.test(email.trim());

/** Oldest entry year accepted in a student e-mail (must match backend/config.php: min_student_year). */
export const MIN_STUDENT_YEAR = 15;

/**
 * Student e-mails: name + 2-digit entry year + 5-digit number, e.g. kareem2401469@miuegypt.edu.eg.
 * The 7 digits are the student ID (2401469).
 */
export function parseStudentEmail(email: string): { name: string; year: number; studentId: string } | null {
  const m = /^([a-z]+)(\d{2})(\d{5})@miuegypt\.edu\.eg$/i.exec(email.trim());
  return m ? { name: m[1].toLowerCase(), year: Number(m[2]), studentId: m[2] + m[3] } : null;
}

/** Why a student e-mail isn't acceptable, or null when it is. Same rules as the server. */
export function studentEmailError(email: string): string | null {
  const p = parseStudentEmail(email);
  if (!p) return 'Use your MIU student e-mail: your name followed by your 7-digit student ID, for example kareem2401469@miuegypt.edu.eg.';
  const current = new Date().getFullYear() % 100;
  if (p.year < MIN_STUDENT_YEAR || p.year > current)
    return `The year in your e-mail (${String(p.year).padStart(2, '0')}) doesn’t look right. The first two digits of your student ID are the year you joined MIU.`;
  return null;
}

/** Same rule as the server (PasswordPolicy): 8+ characters with letters and a number or symbol. */
export const passwordError = (pw: string): string | undefined =>
  pw.length < 8 ? 'Use at least 8 characters.' : !/[A-Za-z]/.test(pw) || !/[^A-Za-z]/.test(pw) ? 'Use letters and at least one number or symbol.' : undefined;

export function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
