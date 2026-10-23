import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  AnswerValue,
  AppNotification,
  Application,
  ApplicationStatus,
  Club,
  ClubEvent,
  Comment,
  EmailMessage,
  InterviewSlot,
  NotificationKind,
  Post,
  QuizResult,
  Recruitment,
  User,
} from '../types';
import { APPLICATION_STATUS_LABEL } from '../types';
import { createSeed, DATA_VERSION, type DataState } from './seed';
import { readJSON, removeKey, writeJSON } from '../lib/storage';
import { interviewDate, isMiuEmail, uid } from '../lib/utils';
import { hashPassword } from '../lib/hash';
import { canManageClub, isPlatformAdmin } from '../lib/permissions';

const DATA_KEY = 'miu-clubs-hub:data';
const SESSION_KEY = 'miu-clubs-hub:session';

export type Result<T = undefined> = { ok: true; value?: T } | { ok: false; error: string };
const ok = <T,>(value?: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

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

export type PostInput = Pick<Post, 'clubId' | 'type' | 'text' | 'images' | 'pinned'> & { eventId?: string };
export type EventInput = Omit<ClubEvent, 'id' | 'registrations' | 'attended' | 'approval' | 'createdAt' | 'status' | 'waitlist' | 'confirmed'>;

function loadData(): DataState {
  const saved = readJSON<DataState>('local', DATA_KEY);
  if (saved && saved.version === DATA_VERSION) return saved;
  return createSeed();
}

function loadSession(): string | null {
  return readJSON<string>('local', SESSION_KEY) ?? readJSON<string>('session', SESSION_KEY);
}

function useStoreValue() {
  const [data, setData] = useState<DataState>(loadData);
  const [userId, setUserId] = useState<string | null>(loadSession);
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    writeJSON('local', DATA_KEY, data);
  }, [data]);

  const user = useMemo(() => data.users.find((u) => u.id === userId) ?? null, [data.users, userId]);

  /** In-app notification, also copied to e-mail when the user keeps e-mail notifications on (UR-03). */
  const notify = (d: DataState, userIds: string[], kind: NotificationKind, title: string, body: string, link: string): AppNotification[] => [
    ...userIds.map((id) => ({
      id: uid('n'),
      userId: id,
      kind,
      title,
      body,
      link,
      createdAt: new Date().toISOString(),
      read: false,
      emailed: d.users.find((u) => u.id === id)?.emailNotifications ?? true,
    })),
    ...d.notifications,
  ];

  /** Account e-mails (activation, password reset). Simulated outbox: a real system sends them through a mail server. */
  const email = (d: DataState, u: Pick<User, 'id' | 'email'>, subject: string, body: string, link?: string): EmailMessage[] => [
    { id: uid('mail'), to: u.email, userId: u.id, subject, body, link, sentAt: new Date().toISOString() },
    ...d.emails,
  ];

  const managersOf = (d: DataState, clubId: string) => d.users.filter((u) => u.role === 'club_admin' && u.managedClubId === clubId).map((u) => u.id);

  const log = (d: DataState, text: string) => [{ id: uid('act'), text, at: new Date().toISOString() }, ...d.activity].slice(0, 50);

  const clubName = (d: DataState, id: string) => d.clubs.find((c) => c.id === id)?.name ?? 'A club';

  // ---------- Auth (demo only) ----------
  const persistSession = (id: string, remember: boolean) => {
    removeKey('local', SESSION_KEY);
    removeKey('session', SESSION_KEY);
    writeJSON(remember ? 'local' : 'session', SESSION_KEY, id);
    setUserId(id);
  };

  const login = useCallback((emailAddr: string, password: string, remember: boolean): Result => {
    const u = dataRef.current.users.find((x) => x.email.toLowerCase() === emailAddr.trim().toLowerCase());
    if (!u || u.password !== hashPassword(u.email, password)) return fail('That email and password combination doesn’t match an account. Check for typos and try again.');
    if (u.status === 'suspended') return fail('This account is deactivated. Contact the Student Activities Office.');
    if (!u.activated) return fail('NOT_ACTIVATED');
    persistSession(u.id, remember);
    return ok();
  }, []);

  const demoLogin = useCallback((id: string) => persistSession(id, true), []);

  /** SR-01: students sign up with name, university e-mail and password; the account is activated from an e-mailed link. */
  const register = useCallback((input: RegisterInput): Result<string> => {
    const d = dataRef.current;
    if (!isMiuEmail(input.email)) return fail('Use your MIU email ending in @miuegypt.edu.eg.');
    if (d.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) return fail('An account with this email already exists. Try logging in instead.');
    if (input.studentId && d.users.some((u) => u.studentId === input.studentId)) return fail('This student ID is already registered.');
    const token = uid('act');
    const mail = input.email.trim().toLowerCase();
    const u: User = {
      id: uid('u'),
      name: input.name.trim(),
      email: mail,
      studentId: input.studentId.trim(),
      faculty: input.faculty,
      year: input.year,
      role: 'student',
      bio: '',
      skills: [],
      interests: [],
      joinedAt: new Date().toISOString(),
      password: hashPassword(mail, input.password),
      status: 'active',
      activated: false,
      activationToken: token,
      emailNotifications: true,
    };
    setData((prev) => ({
      ...prev,
      users: [...prev.users, u],
      emails: email(prev, u, 'Activate your MIU Clubs Hub account', `Hi ${u.name.split(' ')[0]}, confirm your e-mail address to activate your student account.`, `/activate/${token}`),
      activity: log(prev, `${u.name} created a student account`),
    }));
    return ok(mail);
  }, []);

  const resendActivation = useCallback((emailAddr: string): Result => {
    const u = dataRef.current.users.find((x) => x.email.toLowerCase() === emailAddr.trim().toLowerCase());
    if (!u || u.activated) return fail('There is no inactive account with that e-mail.');
    const token = uid('act');
    setData((prev) => ({
      ...prev,
      users: prev.users.map((x) => (x.id === u.id ? { ...x, activationToken: token } : x)),
      emails: email(prev, u, 'Activate your MIU Clubs Hub account', 'Here is a new activation link for your student account.', `/activate/${token}`),
    }));
    return ok();
  }, []);

  const activateAccount = useCallback((token: string): Result => {
    const u = dataRef.current.users.find((x) => x.activationToken === token);
    if (!u) return fail('This activation link is invalid or has already been used.');
    setData((prev) => ({
      ...prev,
      users: prev.users.map((x) => (x.id === u.id ? { ...x, activated: true, activationToken: undefined } : x)),
      notifications: notify(prev, [u.id], 'system', 'Welcome to MIU Clubs Hub', 'Your account is active. Explore clubs, register for events, or take the club quiz.', '/quiz'),
    }));
    persistSession(u.id, true);
    return ok();
  }, []);

  /** UR-01: reset a forgotten password through an e-mailed link. */
  const requestPasswordReset = useCallback((emailAddr: string): Result => {
    const u = dataRef.current.users.find((x) => x.email.toLowerCase() === emailAddr.trim().toLowerCase());
    // Same answer whether or not the account exists, so the form can't be used to check e-mails.
    if (!u) return ok();
    const token = uid('rst');
    setData((prev) => ({
      ...prev,
      users: prev.users.map((x) => (x.id === u.id ? { ...x, activationToken: x.activated ? token : x.activationToken } : x)),
      emails: email(prev, u, 'Reset your MIU Clubs Hub password', 'Use this link to choose a new password. If you didn’t ask for this, ignore this e-mail.', `/reset/${token}`),
    }));
    return ok();
  }, []);

  const resetPassword = useCallback((token: string, password: string): Result => {
    const u = dataRef.current.users.find((x) => x.activated && x.activationToken === token);
    if (!u) return fail('This reset link is invalid or has already been used.');
    setData((prev) => ({ ...prev, users: prev.users.map((x) => (x.id === u.id ? { ...x, password: hashPassword(x.email, password), activationToken: undefined } : x)) }));
    return ok();
  }, []);

  /** SR-02: every user (including ready-made club and admin accounts) can change their password. */
  const changePassword = useCallback(
    (current: string, next: string): Result => {
      if (!user) return fail('Log in first.');
      if (user.password !== hashPassword(user.email, current)) return fail('Your current password is incorrect.');
      setData((prev) => ({ ...prev, users: prev.users.map((x) => (x.id === user.id ? { ...x, password: hashPassword(x.email, next) } : x)) }));
      return ok();
    },
    [user],
  );

  const setEmailNotifications = useCallback(
    (on: boolean) => {
      if (!user) return;
      setData((prev) => ({ ...prev, users: prev.users.map((x) => (x.id === user.id ? { ...x, emailNotifications: on } : x)) }));
    },
    [user],
  );

  /** SR-20: keep the last quiz result on the profile. */
  const saveQuizResult = useCallback(
    (result: QuizResult) => {
      if (!user) return;
      setData((prev) => ({ ...prev, users: prev.users.map((x) => (x.id === user.id ? { ...x, quizResult: result } : x)) }));
    },
    [user],
  );

  const logout = useCallback(() => {
    removeKey('local', SESSION_KEY);
    removeKey('session', SESSION_KEY);
    setUserId(null);
  }, []);

  const updateProfile = useCallback(
    (patch: Partial<Pick<User, 'name' | 'faculty' | 'year' | 'bio' | 'skills' | 'interests' | 'avatar'>>) => {
      if (!userId) return;
      setData((prev) => ({ ...prev, users: prev.users.map((u) => (u.id === userId ? { ...u, ...patch } : u)) }));
    },
    [userId],
  );

  // ---------- Posts ----------
  const patchPost = (id: string, fn: (p: Post) => Post) =>
    setData((prev) => ({ ...prev, posts: prev.posts.map((p) => (p.id === id ? fn(p) : p)) }));

  const toggleLike = useCallback(
    (postId: string) => {
      if (!userId) return;
      patchPost(postId, (p) => {
        const liked = p.likedBy.includes(userId);
        return { ...p, likedBy: liked ? p.likedBy.filter((x) => x !== userId) : [...p.likedBy, userId], likes: p.likes + (liked ? -1 : 1) };
      });
    },
    [userId],
  );

  const toggleSave = useCallback(
    (postId: string) => {
      if (!userId) return;
      patchPost(postId, (p) => ({ ...p, savedBy: p.savedBy.includes(userId) ? p.savedBy.filter((x) => x !== userId) : [...p.savedBy, userId] }));
    },
    [userId],
  );

  const addComment = useCallback(
    (postId: string, text: string): Result => {
      if (!user) return fail('Log in to comment.');
      const t = text.trim();
      if (!t) return fail('Write something before posting.');
      if (t.length > 500) return fail('Comments can be up to 500 characters.');
      const c: Comment = { id: uid('c'), authorId: user.id, authorName: user.name, text: t, createdAt: new Date().toISOString() };
      patchPost(postId, (p) => ({ ...p, comments: [...p.comments, c] }));
      return ok();
    },
    [user],
  );

  const createPost = useCallback(
    (input: PostInput): Result => {
      if (!canManageClub(user, input.clubId)) return fail('You can only post for the club you manage.');
      if (input.text.trim().length < 10) return fail('Posts need at least 10 characters.');
      const d = dataRef.current;
      const club = d.clubs.find((c) => c.id === input.clubId)!;
      const post: Post = {
        id: uid('p'),
        ...input,
        text: input.text.trim(),
        createdAt: new Date().toISOString(),
        likes: 0,
        likedBy: [],
        savedBy: [],
        comments: [],
        authorName: club.name.replace(/^MIU\s+/, ''),
      };
      const memberIds = d.memberships.filter((m) => m.clubId === club.id && m.userId !== user!.id).map((m) => m.userId);
      setData((prev) => ({
        ...prev,
        posts: [post, ...prev.posts],
        notifications: notify(prev, memberIds, 'post', `New ${input.type === 'announcement' ? 'announcement' : 'post'} from ${club.name}`, post.text.slice(0, 90), `/clubs/${club.id}?tab=posts`),
        activity: log(prev, `${club.name} published a new ${input.type} post`),
      }));
      return ok();
    },
    [user],
  );

  const updatePost = useCallback(
    (id: string, patch: Partial<Pick<Post, 'text' | 'type' | 'images' | 'pinned' | 'eventId'>>): Result => {
      const p = dataRef.current.posts.find((x) => x.id === id);
      if (!p || !canManageClub(user, p.clubId)) return fail('You can’t edit this post.');
      patchPost(id, (x) => ({ ...x, ...patch }));
      return ok();
    },
    [user],
  );

  const deletePost = useCallback(
    (id: string): Result => {
      const p = dataRef.current.posts.find((x) => x.id === id);
      if (!p || !canManageClub(user, p.clubId)) return fail('You can’t delete this post.');
      setData((prev) => ({ ...prev, posts: prev.posts.filter((x) => x.id !== id) }));
      return ok();
    },
    [user],
  );

  // ---------- Clubs & membership ----------
  const joinClub = useCallback(
    (clubId: string): Result => {
      if (!user) return fail('Log in to join clubs.');
      const d = dataRef.current;
      const club = d.clubs.find((c) => c.id === clubId);
      if (!club) return fail('Club not found.');
      if (club.joinMode !== 'open') return fail('This club requires an application.');
      if (d.memberships.some((m) => m.userId === user.id && m.clubId === clubId)) return fail('You’re already a member.');
      setData((prev) => ({
        ...prev,
        memberships: [...prev.memberships, { userId: user.id, clubId, joinedAt: new Date().toISOString() }],
        clubs: prev.clubs.map((c) => (c.id === clubId ? { ...c, memberCount: c.memberCount + 1 } : c)),
        notifications: notify(prev, [user.id], 'system', `You joined ${club.name}`, 'Their posts now appear in your Following feed.', `/clubs/${clubId}`),
        activity: log(prev, `${user.name} joined ${club.name}`),
      }));
      return ok();
    },
    [user],
  );

  const leaveClub = useCallback(
    (clubId: string) => {
      if (!user) return;
      setData((prev) => ({
        ...prev,
        memberships: prev.memberships.filter((m) => !(m.userId === user.id && m.clubId === clubId)),
        clubs: prev.clubs.map((c) => (c.id === clubId ? { ...c, memberCount: Math.max(0, c.memberCount - 1) } : c)),
      }));
    },
    [user],
  );

  const updateClub = useCallback(
    (clubId: string, patch: Partial<Pick<Club, 'tagline' | 'description' | 'mission'>> & { recruitment?: Partial<Recruitment> }): Result => {
      if (!canManageClub(user, clubId)) return fail('You can only manage your own club.');
      const before = dataRef.current.clubs.find((c) => c.id === clubId)!;
      const openingNow = patch.recruitment?.status === 'open' && before.recruitment.status !== 'open';
      setData((prev) => {
        const interested = openingNow
          ? prev.users.filter((u) => u.role === 'student' && u.interests.includes(before.category) && !prev.memberships.some((m) => m.userId === u.id && m.clubId === clubId)).map((u) => u.id)
          : [];
        return {
          ...prev,
          clubs: prev.clubs.map((c) => (c.id === clubId ? { ...c, ...patch, recruitment: { ...c.recruitment, ...patch.recruitment } } : c)),
          notifications: openingNow ? notify(prev, interested, 'recruitment', `${before.name} recruitment is open`, `A club matching your ${before.category} interest is now recruiting.`, `/clubs/${clubId}?tab=recruitment`) : prev.notifications,
          activity: openingNow ? log(prev, `${before.name} opened recruitment`) : prev.activity,
        };
      });
      return ok();
    },
    [user],
  );

  const setClubApproval = useCallback(
    (clubId: string, approval: Club['approval']) => {
      if (!isPlatformAdmin(user)) return;
      setData((prev) => ({
        ...prev,
        clubs: prev.clubs.map((c) => (c.id === clubId ? { ...c, approval } : c)),
        activity: log(prev, `${clubName(prev, clubId)} was ${approval === 'approved' ? 'approved' : 'rejected'} by the Student Activities Office`),
      }));
    },
    [user],
  );

  // ---------- Applications (SR-11 … SR-16) ----------
  const recruitmentWindow = (club: Club): string | null => {
    const r = club.recruitment;
    const now = Date.now();
    if (r.status !== 'open') return 'Recruitment for this club isn’t open right now.';
    if (r.startDate && new Date(r.startDate).getTime() > now) return 'This recruitment period hasn’t started yet.';
    if (r.deadline && new Date(r.deadline).getTime() < now) return 'The recruitment period has ended, so new applications aren’t accepted.';
    return null;
  };

  /** SR-13: save the form and finish it later. */
  const saveDraft = useCallback(
    (clubId: string, department: string, answers: Record<string, AnswerValue>): Result => {
      if (!user) return fail('Log in first.');
      const now = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        drafts: [{ userId: user.id, clubId, department, answers, updatedAt: now }, ...prev.drafts.filter((x) => !(x.userId === user.id && x.clubId === clubId))],
      }));
      return ok();
    },
    [user],
  );

  const deleteDraft = useCallback(
    (clubId: string) => {
      if (!user) return;
      setData((prev) => ({ ...prev, drafts: prev.drafts.filter((x) => !(x.userId === user.id && x.clubId === clubId)) }));
    },
    [user],
  );

  const submitApplication = useCallback(
    (input: ApplicationInput): Result<string> => {
      if (!user) return fail('Log in to apply.');
      const d = dataRef.current;
      const club = d.clubs.find((c) => c.id === input.clubId);
      if (!club) return fail('Club not found.');
      const closed = recruitmentWindow(club);
      if (closed) return fail(closed);
      if (d.applications.some((a) => a.userId === user.id && a.clubId === input.clubId && a.status !== 'rejected'))
        return fail('You already have an application with this club. Track it on My Applications.');
      if (d.memberships.some((m) => m.userId === user.id && m.clubId === input.clubId)) return fail('You’re already a member of this club.');
      const missing = club.recruitment.form.find((f) => f.required && (input.answers[f.id] === undefined || input.answers[f.id] === ''));
      if (missing) return fail(`Please answer “${missing.label}”.`);
      const now = new Date().toISOString();
      const a: Application = {
        id: uid('a'),
        userId: user.id,
        ...input,
        motivation: '',
        experience: '',
        availability: [],
        status: 'submitted',
        submittedAt: now,
        updatedAt: now,
        history: [{ status: 'submitted', at: now }],
      };
      setData((prev) => ({
        ...prev,
        applications: [a, ...prev.applications.filter((x) => !(x.userId === user.id && x.clubId === club.id))],
        drafts: prev.drafts.filter((x) => !(x.userId === user.id && x.clubId === club.id)),
        notifications: notify(
          { ...prev, notifications: notify(prev, managersOf(prev, club.id), 'application', `New application to ${club.shortName}`, `${a.name} applied for ${a.department}.`, '/club-admin?tab=applications') },
          [user.id],
          'application',
          `Application sent to ${club.name}`,
          'Your application status is Submitted. We’ll notify you whenever it changes.',
          '/applications',
        ),
        activity: log(prev, `${a.name} applied to ${club.name}`),
      }));
      return ok(a.id);
    },
    [user],
  );

  const withdrawApplication = useCallback(
    (id: string) => {
      if (!user) return;
      setData((prev) => ({
        ...prev,
        applications: prev.applications.filter((a) => !(a.id === id && a.userId === user.id && a.status !== 'accepted')),
        interviewSlots: prev.interviewSlots.map((s) => (s.bookedBy === id ? { ...s, bookedBy: undefined } : s)),
      }));
    },
    [user],
  );

  const finalise = (prev: DataState, a: Application, club: Club, status: ApplicationStatus, extra: Partial<Application>, body: string) => {
    const now = new Date().toISOString();
    const becomesMember = status === 'accepted' && !prev.memberships.some((m) => m.userId === a.userId && m.clubId === a.clubId);
    return {
      ...prev,
      applications: prev.applications.map((x) => (x.id === a.id ? { ...x, ...extra, status, updatedAt: now, history: [...x.history, { status, at: now }] } : x)),
      memberships: becomesMember ? [...prev.memberships, { userId: a.userId, clubId: a.clubId, joinedAt: now, department: a.department }] : prev.memberships,
      clubs: becomesMember ? prev.clubs.map((c) => (c.id === a.clubId ? { ...c, memberCount: c.memberCount + 1 } : c)) : prev.clubs,
      notifications: notify(prev, [a.userId], 'application', `${club.name} updated your application`, body, '/applications'),
      activity: log(prev, `${club.name} moved ${a.name} to ${APPLICATION_STATUS_LABEL[status]}`),
    };
  };

  /** SR-14 status changes: Under review / Shortlisted / Accepted / Rejected. Interview goes through inviteToInterview. */
  const updateApplicationStatus = useCallback(
    (id: string, status: ApplicationStatus): Result => {
      const d = dataRef.current;
      const a = d.applications.find((x) => x.id === id);
      if (!a || !canManageClub(user, a.clubId)) return fail('You can only review applications for your own club.');
      if (status === 'interview_scheduled') return fail('Use “Invite to interview” so the student can book a time.');
      const club = d.clubs.find((c) => c.id === a.clubId)!;
      const body =
        status === 'accepted'
          ? `Congratulations! You’re now a member of ${club.name}.`
          : status === 'rejected'
            ? `${club.name} reviewed your application. Unfortunately it wasn’t accepted this time.`
            : `Your application status is now ${APPLICATION_STATUS_LABEL[status]}.`;
      setData((prev) => ({
        ...finalise(prev, a, club, status, {}, body),
        interviewSlots: status === 'rejected' ? prev.interviewSlots.map((s) => (s.bookedBy === a.id && interviewDate(s.date, s.startTime) > new Date() ? { ...s, bookedBy: undefined } : s)) : prev.interviewSlots,
      }));
      return ok();
    },
    [user],
  );

  /** SR-15: club creates interview times. Times never overlap an existing slot of the same club. */
  const createSlots = useCallback(
    (input: SlotInput): Result<number> => {
      if (!canManageClub(user, input.clubId)) return fail('You can only create interview times for your own club.');
      const [h, m] = input.startTime.split(':').map(Number);
      const first = interviewDate(input.date, input.startTime);
      if (first < new Date()) return fail('Interview times must be in the future.');
      const existing = new Set(dataRef.current.interviewSlots.filter((s) => s.clubId === input.clubId).map((s) => `${s.date} ${s.startTime}`));
      const made: InterviewSlot[] = [];
      for (let i = 0; i < input.count; i++) {
        const mins = h * 60 + m + i * (input.durationMin + input.gapMin);
        if (mins >= 24 * 60) break;
        const t = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
        if (existing.has(`${input.date} ${t}`)) continue;
        const { count: _c, gapMin: _g, ...rest } = input;
        made.push({ ...rest, id: uid('slot'), startTime: t });
      }
      if (!made.length) return fail('Those times already exist.');
      setData((prev) => ({ ...prev, interviewSlots: [...prev.interviewSlots, ...made] }));
      return ok(made.length);
    },
    [user],
  );

  const deleteSlot = useCallback(
    (slotId: string): Result => {
      const s = dataRef.current.interviewSlots.find((x) => x.id === slotId);
      if (!s || !canManageClub(user, s.clubId)) return fail('You can only remove your own club’s times.');
      if (s.bookedBy) return fail('This time is already booked by a student.');
      setData((prev) => ({ ...prev, interviewSlots: prev.interviewSlots.filter((x) => x.id !== slotId) }));
      return ok();
    },
    [user],
  );

  /** SR-15: invite an applicant; they then book one free time themselves. */
  const inviteToInterview = useCallback(
    (id: string): Result => {
      const d = dataRef.current;
      const a = d.applications.find((x) => x.id === id);
      if (!a || !canManageClub(user, a.clubId)) return fail('You can only invite applicants to your own club.');
      if (a.status === 'accepted' || a.status === 'rejected') return fail('This application already has a final decision.');
      const free = d.interviewSlots.filter((s) => s.clubId === a.clubId && !s.bookedBy && interviewDate(s.date, s.startTime) > new Date());
      if (!free.length) return fail('Create some free interview times first (Interviews tab).');
      const club = d.clubs.find((c) => c.id === a.clubId)!;
      const now = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        applications: prev.applications.map((x) =>
          x.id === id ? { ...x, status: 'interview_scheduled', invitedAt: now, updatedAt: now, history: [...x.history, { status: 'interview_scheduled', at: now }] } : x,
        ),
        notifications: notify(prev, [a.userId], 'interview', `${club.name} invited you to an interview`, `Choose a free interview time for your ${a.department} application.`, '/applications'),
        activity: log(prev, `${club.name} invited ${a.name} to an interview`),
      }));
      return ok();
    },
    [user],
  );

  /** SR-15: the student books one free time. A time can never be booked twice. */
  const bookSlot = useCallback(
    (appId: string, slotId: string): Result => {
      if (!user) return fail('Log in first.');
      const d = dataRef.current;
      const a = d.applications.find((x) => x.id === appId && x.userId === user.id);
      if (!a || a.status !== 'interview_scheduled' || !a.invitedAt) return fail('You can book a time once the club invites you.');
      const s = d.interviewSlots.find((x) => x.id === slotId);
      if (!s || s.clubId !== a.clubId) return fail('That time isn’t available.');
      if (s.bookedBy && s.bookedBy !== appId) return fail('Someone just booked that time. Please pick another one.');
      if (interviewDate(s.date, s.startTime) < new Date()) return fail('That time has already passed.');
      const club = d.clubs.find((c) => c.id === a.clubId)!;
      const interview = { date: s.date, startTime: s.startTime, mode: s.mode, location: s.location, meetingLink: s.meetingLink, instructions: s.instructions, contactPerson: s.contactPerson, contactEmail: s.contactEmail };
      setData((prev) => ({
        ...prev,
        interviewSlots: prev.interviewSlots.map((x) => (x.id === slotId ? { ...x, bookedBy: appId } : x.bookedBy === appId ? { ...x, bookedBy: undefined } : x)),
        applications: prev.applications.map((x) => (x.id === appId ? { ...x, slotId, interview, updatedAt: new Date().toISOString() } : x)),
        notifications: notify(
          { ...prev, notifications: notify(prev, managersOf(prev, club.id), 'interview', `${a.name} booked an interview`, `${s.date} at ${s.startTime} · ${a.department}`, '/club-admin?tab=interviews') },
          [user.id],
          'interview',
          `Interview booked with ${club.name}`,
          `${s.date} at ${s.startTime} · ${s.mode === 'online' ? 'Online' : s.location}`,
          '/applications',
        ),
        activity: log(prev, `${a.name} booked a ${club.shortName} interview time`),
      }));
      return ok();
    },
    [user],
  );

  /** SR-16: after the interview, record a score and the final decision. */
  const recordInterviewResult = useCallback(
    (id: string, score: number, decision: 'accepted' | 'rejected', note: string): Result => {
      const d = dataRef.current;
      const a = d.applications.find((x) => x.id === id);
      if (!a || !canManageClub(user, a.clubId)) return fail('You can only record results for your own club.');
      if (!(score >= 0 && score <= 10)) return fail('Score must be between 0 and 10.');
      const club = d.clubs.find((c) => c.id === a.clubId)!;
      const body = decision === 'accepted' ? `Congratulations! You’re now a member of ${club.name}.` : `${club.name} reviewed your interview. Unfortunately it wasn’t successful this time.`;
      setData((prev) => finalise(prev, a, club, decision, { interviewScore: score, decisionNote: note.trim() || undefined }, body));
      return ok();
    },
    [user],
  );

  // ---------- Events (SR-05 … SR-10) ----------
  /** Moves students from the waiting list into free spots, in order (SR-09). */
  const promoteWaitlist = (prev: DataState, ev: ClubEvent): { event: ClubEvent; notifications: AppNotification[] } => {
    const free = ev.capacity - ev.registrations.length;
    if (free <= 0 || ev.waitlist.length === 0) return { event: ev, notifications: prev.notifications };
    const moved = ev.waitlist.slice(0, free);
    return {
      event: { ...ev, registrations: [...ev.registrations, ...moved], waitlist: ev.waitlist.slice(moved.length) },
      notifications: notify(prev, moved, 'event', `You got a spot: ${ev.title}`, 'A spot opened up and you were next on the waiting list. You’re now registered.', `/events/${ev.id}`),
    };
  };

  const registerEvent = useCallback(
    (eventId: string): Result => {
      if (!user) return fail('Log in to register.');
      const d = dataRef.current;
      const ev = d.events.find((e) => e.id === eventId);
      if (!ev) return fail('Event not found.');
      if (ev.status === 'cancelled') return fail('This event has been cancelled.');
      if (ev.registrations.includes(user.id)) return fail('You’re already registered for this event.');
      if (new Date(ev.registrationDeadline) < new Date()) return fail('Registration for this event has closed.');
      if (ev.registrations.length >= ev.capacity) return fail('This event is full. Join the waiting list to get the next free spot.');
      setData((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === eventId ? { ...e, registrations: [...e.registrations, user.id], waitlist: e.waitlist.filter((x) => x !== user.id) } : e)),
        notifications: notify(prev, [user.id], 'event', `You’re registered: ${ev.title}`, 'We’ll remind you the day before. Find it under My Events.', `/events/${ev.id}`),
        activity: log(prev, `${user.name} registered for ${ev.title}`),
      }));
      return ok();
    },
    [user],
  );

  /** SR-09: join the waiting list of a full event. */
  const joinWaitlist = useCallback(
    (eventId: string): Result<number> => {
      if (!user) return fail('Log in first.');
      const ev = dataRef.current.events.find((e) => e.id === eventId);
      if (!ev || ev.status === 'cancelled') return fail('This event isn’t available.');
      if (ev.registrations.includes(user.id)) return fail('You’re already registered.');
      if (ev.waitlist.includes(user.id)) return fail('You’re already on the waiting list.');
      if (ev.registrations.length < ev.capacity) return fail('There are still free spots. Register instead.');
      setData((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === eventId ? { ...e, waitlist: [...e.waitlist, user.id] } : e)),
        notifications: notify(prev, [user.id], 'event', `You’re on the waiting list: ${ev.title}`, `You’re number ${ev.waitlist.length + 1}. If someone cancels, you get their spot automatically.`, `/events/${ev.id}`),
      }));
      return ok(ev.waitlist.length + 1);
    },
    [user],
  );

  const leaveWaitlist = useCallback(
    (eventId: string) => {
      if (!user) return;
      setData((prev) => ({ ...prev, events: prev.events.map((e) => (e.id === eventId ? { ...e, waitlist: e.waitlist.filter((x) => x !== user.id) } : e)) }));
    },
    [user],
  );

  const cancelRegistration = useCallback(
    (eventId: string): Result => {
      if (!user) return fail('Log in first.');
      const ev = dataRef.current.events.find((e) => e.id === eventId);
      if (!ev) return fail('Event not found.');
      if (!ev.allowCancel) return fail('The organizer doesn’t allow cancellations for this event. Contact the club directly.');
      if (new Date(ev.start) < new Date()) return fail('This event has already started.');
      setData((prev) => {
        const cur = prev.events.find((e) => e.id === eventId)!;
        const freed = { ...cur, registrations: cur.registrations.filter((x) => x !== user.id), confirmed: cur.confirmed.filter((x) => x !== user.id) };
        const { event, notifications } = promoteWaitlist(prev, freed);
        return { ...prev, events: prev.events.map((e) => (e.id === eventId ? event : e)), notifications };
      });
      return ok();
    },
    [user],
  );

  /** UR-05: a registered student confirms they will attend. */
  const confirmAttendance = useCallback(
    (eventId: string): Result => {
      if (!user) return fail('Log in first.');
      const ev = dataRef.current.events.find((e) => e.id === eventId);
      if (!ev || !ev.registrations.includes(user.id)) return fail('Register for the event first.');
      setData((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === eventId ? { ...e, confirmed: e.confirmed.includes(user.id) ? e.confirmed.filter((x) => x !== user.id) : [...e.confirmed, user.id] } : e)),
      }));
      return ok();
    },
    [user],
  );

  /** UR-10 / SR-06: events are published as soon as the club manager saves them. */
  const createEvent = useCallback(
    (input: EventInput): Result => {
      if (!canManageClub(user, input.clubId)) return fail('You can only create events for your own club.');
      const ev: ClubEvent = {
        ...input,
        id: uid('ev'),
        registrations: [],
        attended: [],
        waitlist: [],
        confirmed: [],
        status: 'active',
        approval: 'approved',
        createdAt: new Date().toISOString(),
      };
      const members = dataRef.current.memberships.filter((m) => m.clubId === ev.clubId).map((m) => m.userId);
      setData((prev) => ({
        ...prev,
        events: [ev, ...prev.events],
        notifications: notify(prev, members, 'event', `New event from ${clubName(prev, ev.clubId)}`, ev.title, `/events/${ev.id}`),
        activity: log(prev, `${clubName(prev, ev.clubId)} published “${ev.title}”`),
      }));
      return ok();
    },
    [user],
  );

  /** SR-21: registered and waiting students are told when an event changes. */
  const updateEvent = useCallback(
    (id: string, patch: Partial<EventInput>): Result => {
      const ev = dataRef.current.events.find((e) => e.id === id);
      if (!ev || !canManageClub(user, ev.clubId)) return fail('You can only edit your own club’s events.');
      if (ev.status === 'cancelled') return fail('This event was cancelled and can’t be edited.');
      if (patch.capacity !== undefined && patch.capacity < ev.registrations.length)
        return fail(`Capacity can’t be lower than the ${ev.registrations.length} students already registered.`);
      const keyChange = (['title', 'start', 'end', 'location'] as const).some((k) => patch[k] !== undefined && patch[k] !== ev[k]);
      setData((prev) => {
        const merged = { ...ev, ...patch };
        const { event, notifications } = promoteWaitlist(prev, merged);
        const people = [...ev.registrations, ...ev.waitlist];
        return {
          ...prev,
          events: prev.events.map((e) => (e.id === id ? event : e)),
          notifications: keyChange ? notify({ ...prev, notifications }, people, 'event', `Event updated: ${merged.title}`, 'The date, time, place or title changed. Check the latest details.', `/events/${id}`) : notifications,
        };
      });
      return ok();
    },
    [user],
  );

  /** UR-10: cancel an event; everyone registered or waiting is notified (SR-21). */
  const cancelEvent = useCallback(
    (id: string): Result => {
      const ev = dataRef.current.events.find((e) => e.id === id);
      if (!ev || !canManageClub(user, ev.clubId)) return fail('You can only cancel your own club’s events.');
      setData((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === id ? { ...e, status: 'cancelled' } : e)),
        notifications: notify(prev, [...ev.registrations, ...ev.waitlist], 'event', `Event cancelled: ${ev.title}`, `${clubName(prev, ev.clubId)} cancelled this event.`, `/events/${id}`),
        activity: log(prev, `${clubName(prev, ev.clubId)} cancelled “${ev.title}”`),
      }));
      return ok();
    },
    [user],
  );

  const setEventApproval = useCallback(
    (id: string, approval: ClubEvent['approval']) => {
      if (!isPlatformAdmin(user)) return;
      setData((prev) => ({ ...prev, events: prev.events.map((e) => (e.id === id ? { ...e, approval } : e)) }));
    },
    [user],
  );

  const toggleAttendance = useCallback(
    (eventId: string, studentId: string) => {
      const ev = dataRef.current.events.find((e) => e.id === eventId);
      if (!ev || !canManageClub(user, ev.clubId)) return;
      setData((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId ? { ...e, attended: e.attended.includes(studentId) ? e.attended.filter((x) => x !== studentId) : [...e.attended, studentId] } : e,
        ),
      }));
    },
    [user],
  );

  // ---------- Reminders (SR-21) ----------
  // One day before an event or a booked interview, each person gets one reminder.
  useEffect(() => {
    const run = () => {
      const d = dataRef.current;
      const now = Date.now();
      const soon = now + 24 * 3_600_000;
      const due: { key: string; userId: string; title: string; body: string; link: string; kind: NotificationKind }[] = [];
      for (const e of d.events) {
        const t = new Date(e.start).getTime();
        if (e.status === 'cancelled' || t < now || t > soon) continue;
        for (const u of e.registrations) {
          const key = `ev:${e.id}:${u}`;
          if (!d.remindersSent.includes(key)) due.push({ key, userId: u, kind: 'event', title: `Tomorrow: ${e.title}`, body: `${new Date(e.start).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · ${e.location}`, link: `/events/${e.id}` });
        }
      }
      for (const a of d.applications) {
        if (!a.interview || a.status !== 'interview_scheduled') continue;
        const t = interviewDate(a.interview.date, a.interview.startTime).getTime();
        if (t < now || t > soon) continue;
        const key = `iv:${a.id}`;
        if (!d.remindersSent.includes(key)) due.push({ key, userId: a.userId, kind: 'interview', title: `Interview reminder: ${clubName(d, a.clubId)}`, body: `${a.interview.date} at ${a.interview.startTime}`, link: '/applications' });
      }
      if (!due.length) return;
      setData((prev) => {
        let notifications = prev.notifications;
        for (const r of due) notifications = notify({ ...prev, notifications }, [r.userId], r.kind, r.title, r.body, r.link);
        return { ...prev, notifications, remindersSent: [...prev.remindersSent, ...due.map((r) => r.key)] };
      });
    };
    run();
    const t = setInterval(run, 60_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.events, data.applications]);

  // ---------- Notifications ----------
  const markRead = useCallback((id: string) => setData((p) => ({ ...p, notifications: p.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })), []);
  const markUnread = useCallback((id: string) => setData((p) => ({ ...p, notifications: p.notifications.map((n) => (n.id === id ? { ...n, read: false } : n)) })), []);
  const markAllRead = useCallback(() => {
    if (!userId) return;
    setData((p) => ({ ...p, notifications: p.notifications.map((n) => (n.userId === userId ? { ...n, read: true } : n)) }));
  }, [userId]);
  const deleteNotification = useCallback((id: string) => setData((p) => ({ ...p, notifications: p.notifications.filter((n) => n.id !== id) })), []);

  // ---------- Platform admin ----------
  const setUserStatus = useCallback(
    (id: string, status: User['status']) => {
      if (!isPlatformAdmin(user)) return;
      setData((p) => ({ ...p, users: p.users.map((u) => (u.id === id ? { ...u, status } : u)) }));
    },
    [user],
  );

  const resetDemo = useCallback(() => {
    setData(createSeed());
  }, []);

  return {
    data,
    user,
    login,
    demoLogin,
    register,
    resendActivation,
    activateAccount,
    requestPasswordReset,
    resetPassword,
    changePassword,
    setEmailNotifications,
    saveQuizResult,
    logout,
    updateProfile,
    toggleLike,
    toggleSave,
    addComment,
    createPost,
    updatePost,
    deletePost,
    joinClub,
    leaveClub,
    updateClub,
    setClubApproval,
    saveDraft,
    deleteDraft,
    submitApplication,
    withdrawApplication,
    updateApplicationStatus,
    createSlots,
    deleteSlot,
    inviteToInterview,
    bookSlot,
    recordInterviewResult,
    registerEvent,
    joinWaitlist,
    leaveWaitlist,
    cancelRegistration,
    confirmAttendance,
    createEvent,
    updateEvent,
    cancelEvent,
    setEventApproval,
    toggleAttendance,
    markRead,
    markUnread,
    markAllRead,
    deleteNotification,
    setUserStatus,
    resetDemo,
  };
}

export type Store = ReturnType<typeof useStoreValue>;
const StoreContext = createContext<Store | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore must be used inside AppStoreProvider');
  return s;
}
