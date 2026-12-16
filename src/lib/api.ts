import type { DataState } from '../store/seed';

/**
 * Thin client for the PHP API (backend/api/index.php).
 * The path is relative so the app works from any folder (e.g. http://localhost/miu-clubs-hub/dist/).
 * In development Vite forwards /api to the PHP server (see vite.config.ts).
 */
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? 'api';

export interface ApiResponse<T = unknown> {
  ok: boolean;
  error?: string;
  value?: T;
  userId?: string | null;
  demoMode?: boolean;
  /** Real e-mails are sent (SMTP is set up on the server). */
  mailEnabled?: boolean;
  data?: DataState;
  status: number;
}

async function request<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/${path}`, { credentials: 'same-origin', ...init });
  } catch {
    return { ok: false, status: 0, error: 'Can’t reach the server. Check your connection and that the PHP server is running.' };
  }
  try {
    const json = (await res.json()) as Omit<ApiResponse<T>, 'status'>;
    return { ...json, status: res.status };
  } catch {
    return { ok: false, status: res.status, error: `The server sent an unexpected response (HTTP ${res.status}). Is the PHP API running?` };
  }
}

export const apiGet = <T = unknown>(path: string) => request<T>(path);

export const apiPost = <T = unknown>(action: string, body: object = {}) =>
  request<T>(action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'MIUClubsHub' },
    body: JSON.stringify(body),
  });
