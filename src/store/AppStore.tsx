import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AnswerValue, Application, Club, ClubEvent, InterviewSlot, Post, QuizResult, Recruitment, UploadedFile, User } from '../types';
import type { DataState } from './seed';
import { apiGet, apiPost, type ApiResponse } from '../lib/api';
import { useToast } from '../components/ui/Toast';

/**
 * App state backed by the PHP + MySQL API.
 *
 * The server owns the data and enforces every rule (validation, permissions, capacity,
 * deadlines, notifications). Each action sends one request; the server answers with the
 * refreshed data the current user may see, which replaces the local copy.
 */

export type Result<T = undefined> = { ok: true; value?: T } | { ok: false; error: string };

export interface RegisterInput {
  name: string;
  email: string;
  studentId: string;
  faculty: string;
  year: string;
  password: string;
}

export type ApplicationInput = Pick<Application, 'clubId' | 'name' | 'email' | 'studentId' | 'faculty' | 'year' | 'department'> & {
  answers: Record<string, AnswerValue>;
};

export type SlotInput = Omit<InterviewSlot, 'id' | 'bookedBy' | 'startTime'> & { startTime: string; count: number; gapMin: number };

export type NewManagerInput = { name: string; email: string; password: string };
export type NewClubInput = Pick<Club, 'name' | 'shortName' | 'category' | 'tagline' | 'description' | 'mission' | 'joinMode' | 'founded' | 'quizTags' | 'quizReason'> & {
  logo: string;
  cover: string;
  manager: NewManagerInput;
};

export type PostInput = Pick<Post, 'clubId' | 'type' | 'text' | 'images' | 'pinned'> & { eventId?: string };
export type EventInput = Omit<ClubEvent, 'id' | 'registrations' | 'attended' | 'approval' | 'createdAt' | 'status' | 'waitlist' | 'confirmed'>;

/** How often the app re-reads the data (new notifications, reminders, other users' changes). */
const REFRESH_MS = 60_000;

function useStoreValue(initial: { data: DataState; userId: string | null; demoMode: boolean; mailEnabled: boolean }) {
  const toast = useToast();
  const [data, setData] = useState<DataState>(initial.data);
  const [userId, setUserId] = useState<string | null>(initial.userId);
  const [demoMode, setDemoMode] = useState(initial.demoMode);
  const mailEnabled = initial.mailEnabled;
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const user = useMemo<User | null>(() => data.users.find((u) => u.id === userId) ?? null, [data.users, userId]);

  const apply = (res: ApiResponse) => {
    if (res.data) setData(res.data);
    if (res.userId !== undefined) setUserId(res.userId ?? null);
    if (res.demoMode !== undefined) setDemoMode(res.demoMode);
  };

  const refresh = useCallback(async () => {
    const res = await apiGet('state');
    if (res.ok) apply(res);
    return res.ok;
  }, []);

  /** Calls an action and returns its result; the caller shows any error. */
  const call = useCallback(async <T = undefined,>(action: string, body: object = {}): Promise<Result<T>> => {
    const res = await apiPost<T>(action, body);
    if (res.ok) {
      apply(res);
      return { ok: true, value: res.value as T };
    }
    // Session expired or account suspended: reload so the app shows the login page.
    if (res.status === 401) void refresh();
    return { ok: false, error: res.error ?? 'Something went wrong. Please try again.' };
  }, [refresh]);

  /** For quick actions with no result handling in the UI (like, save, mark read...): errors become a toast. */
  const fire = useCallback(
    async (action: string, body: object = {}): Promise<boolean> => {
      const r = await call(action, body);
      if (!r.ok) toastRef.current.error('That didn’t work', r.error);
      return r.ok;
    },
    [call],
  );

  // Keep data fresh while the app is open (and when the tab becomes visible again).
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, REFRESH_MS);
    const onVisible = () => document.visibilityState === 'visible' && void refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  return {
    data,
    user,
    demoMode,
    mailEnabled,
    refresh,

    // ---------- Accounts ----------
    login: (email: string, password: string, remember: boolean) => call('login', { email, password, remember }),
    demoLogin: (id: string) => fire('demoLogin', { userId: id }),
    register: (input: RegisterInput) => call<string>('register', input),
    resendActivation: (email: string) => call('resendActivation', { email }),
    activateAccount: (token: string) => call('activateAccount', { token }),
    requestPasswordReset: (email: string) => call('requestPasswordReset', { email }),
    resetPassword: (token: string, password: string) => call('resetPassword', { token, password }),
    changePassword: (current: string, next: string) => call('changePassword', { current, next }),
    setEmailNotifications: (on: boolean) => fire('setEmailNotifications', { on }),
    /** Sends the quiz answers; the server calculates and saves the result (SR-19, SR-20) and returns it. */
    saveQuizResult: (answers: number[]) => call<QuizResult>('saveQuizResult', { answers }),
    logout: () => fire('logout'),
    updateProfile: (patch: Partial<Pick<User, 'name' | 'faculty' | 'year' | 'bio' | 'skills' | 'interests' | 'avatar'>>) =>
      call('updateProfile', { patch: { ...patch, avatar: 'avatar' in patch ? (patch.avatar ?? '') : undefined } }),

    // ---------- Posts ----------
    toggleLike: (postId: string) => fire('toggleLike', { postId }),
    toggleSave: (postId: string) => fire('toggleSave', { postId }),
    addComment: (postId: string, text: string) => call('addComment', { postId, text }),
    updateComment: (commentId: string, text: string) => call('updateComment', { commentId, text }),
    deleteComment: (commentId: string) => call('deleteComment', { commentId }),
    createPost: (input: PostInput) => call<string>('createPost', { input }),
    updatePost: (id: string, patch: Partial<Pick<Post, 'text' | 'type' | 'images' | 'pinned' | 'eventId'>>) => call('updatePost', { id, patch }),
    deletePost: (id: string) => call('deletePost', { id }),

    // ---------- Clubs & membership ----------
    joinClub: (clubId: string) => call('joinClub', { clubId }),
    leaveClub: (clubId: string) => fire('leaveClub', { clubId }),
    updateClub: (
      clubId: string,
      patch: Partial<Pick<Club, 'tagline' | 'description' | 'mission' | 'logo' | 'cover' | 'quizTags' | 'quizReason' | 'name' | 'shortName' | 'category' | 'joinMode'>> & { recruitment?: Partial<Recruitment> },
    ) => call('updateClub', { clubId, patch }),
    addClubManager: (clubId: string, manager: NewManagerInput) => call('addClubManager', { clubId, manager }),
    setClubApproval: (clubId: string, approval: Club['approval']) => fire('setClubApproval', { clubId, approval }),
    createClub: (input: NewClubInput) => call<string>('createClub', { input }),
    /** Uploads a picture (as a data: URL) and returns the URL to use in posts or as a club logo. */
    uploadImage: (data: string) => call<string>('uploadImage', { data }),
    /** Students: uploads a file for an application question; returns the stored file's details. */
    uploadAttachment: (data: string, name: string) => call<UploadedFile>('uploadAttachment', { data, name }),

    // ---------- Applications (SR-11 … SR-16) ----------
    saveDraft: (clubId: string, department: string, answers: Record<string, AnswerValue>) => call('saveDraft', { clubId, department, answers }),
    deleteDraft: (clubId: string) => fire('deleteDraft', { clubId }),
    submitApplication: (input: ApplicationInput) => call<string>('submitApplication', { input }),
    withdrawApplication: (id: string) => fire('withdrawApplication', { id }),
    updateApplicationStatus: (id: string, status: Application['status']) => call('updateApplicationStatus', { id, status }),
    createSlots: (input: SlotInput) => call<number>('createSlots', { input }),
    deleteSlot: (slotId: string) => call('deleteSlot', { slotId }),
    inviteToInterview: (id: string) => call('inviteToInterview', { id }),
    bookSlot: (appId: string, slotId: string) => call('bookSlot', { appId, slotId }),
    recordInterviewResult: (id: string, score: number, decision: 'accepted' | 'rejected', note: string) => call('recordInterviewResult', { id, score, decision, note }),

    // ---------- Events (SR-05 … SR-10) ----------
    registerEvent: (eventId: string) => call('registerEvent', { eventId }),
    joinWaitlist: (eventId: string) => call<number>('joinWaitlist', { eventId }),
    leaveWaitlist: (eventId: string) => fire('leaveWaitlist', { eventId }),
    cancelRegistration: (eventId: string) => call('cancelRegistration', { eventId }),
    confirmAttendance: (eventId: string) => call('confirmAttendance', { eventId }),
    createEvent: (input: EventInput) => call<string>('createEvent', { input }),
    updateEvent: (id: string, patch: Partial<EventInput>) => call('updateEvent', { id, patch }),
    cancelEvent: (id: string) => call('cancelEvent', { id }),
    setEventApproval: (id: string, approval: ClubEvent['approval']) => fire('setEventApproval', { id, approval }),
    toggleAttendance: (eventId: string, studentId: string) => fire('toggleAttendance', { eventId, studentId }),

    // ---------- Notifications ----------
    markRead: (id: string) => fire('markRead', { id }),
    markUnread: (id: string) => fire('markUnread', { id }),
    markAllRead: () => fire('markAllRead'),
    deleteNotification: (id: string) => fire('deleteNotification', { id }),

    // ---------- Platform admin ----------
    setUserStatus: (id: string, status: User['status']) => fire('setUserStatus', { id, status }),
    resetDemo: () => fire('resetDemo'),
  };
}

export type Store = ReturnType<typeof useStoreValue>;
const StoreContext = createContext<Store | null>(null);

function StoreReady({ initial, children }: { initial: Parameters<typeof useStoreValue>[0]; children: ReactNode }) {
  const value = useStoreValue(initial);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/** Loads the data from the API once, then provides the store. Shows a loading / error screen meanwhile. */
export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [initial, setInitial] = useState<Parameters<typeof useStoreValue>[0] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await apiGet('state');
    if (res.ok && res.data) setInitial({ data: res.data, userId: res.userId ?? null, demoMode: !!res.demoMode, mailEnabled: !!res.mailEnabled });
    else setError(res.error ?? 'Could not load the app data.');
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (initial) return <StoreReady initial={initial}>{children}</StoreReady>;
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-6 text-center">
      {error ? (
        <div className="max-w-md rounded-2xl border border-line bg-white p-8 shadow-card">
          <p className="font-display text-xl font-bold text-ink">MIU Clubs Hub can’t connect</p>
          <p className="mt-2 text-sm text-ink-muted">{error}</p>
          <p className="mt-2 text-[13px] text-ink-faint">
            Make sure MySQL is running and the PHP server is started (<code>php -S localhost:8000 backend/server.php</code>).
          </p>
          <button onClick={() => void load()} className="mt-5 rounded-xl bg-royal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-royal-700">
            Try again
          </button>
        </div>
      ) : (
        <div role="status" aria-live="polite" className="flex flex-col items-center gap-3 text-sm text-ink-muted">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-royal-200 border-t-royal-600" />
          Loading MIU Clubs Hub…
        </div>
      )}
    </div>
  );
}

export function useStore() {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore must be used inside AppStoreProvider');
  return s;
}
