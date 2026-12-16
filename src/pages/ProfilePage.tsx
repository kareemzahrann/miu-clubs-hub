import { useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, GraduationCap, IdCard, KeyRound, Mail, MailCheck, Pencil, Sparkles, X } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useSelectors } from '../hooks/useSelectors';
import { Avatar, Badge, Card, ClubLogo, PageHeader, StatusBadge } from '../components/ui/Display';
import { Button, ButtonLink } from '../components/ui/Button';
import { ChipToggle, Field, Input, Select, Textarea } from '../components/ui/Form';
import { Modal } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';
import { ACADEMIC_YEARS, CLUB_CATEGORIES, FACULTIES, type ClubCategory } from '../types';
import { ROLE_LABEL } from '../lib/permissions';
import { formatDate, formatDateTime, formatTime } from '../lib/utils';

/** SR-02: every user can change their password, including ready-made club and admin accounts. */
function SecurityCard() {
  const { user, changePassword, setEmailNotifications, demoMode, mailEnabled } = useStore();
  const toast = useToast();
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [err, setErr] = useState('');
  if (!user) return null;
  const save = async () => {
    if (!f.current) return setErr('Enter your current password.');
    if (f.next.length < 8 || !/\d/.test(f.next) || !/[A-Za-z]/.test(f.next)) return setErr('New password: at least 8 characters with letters and numbers.');
    if (f.next !== f.confirm) return setErr('The new passwords don’t match.');
    if (f.next === f.current) return setErr('Choose a password different from the current one.');
    const r = await changePassword(f.current, f.next);
    if (!r.ok) return setErr(r.error);
    setErr('');
    setF({ current: '', next: '', confirm: '' });
    toast.success('Password changed', 'Use the new password next time you log in.');
  };
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <Card className="p-5">
        <h3 className="mb-1 flex items-center gap-2 font-display text-[15px] font-semibold">
          <KeyRound className="h-4 w-4 text-royal-600" /> Change password
        </h3>
        <p className="mb-4 text-sm text-ink-muted">Passwords are stored only as a secure hash.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Current password" htmlFor="sec-cur">
            <Input id="sec-cur" type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} />
          </Field>
          <Field label="New password" htmlFor="sec-new">
            <Input id="sec-new" type="password" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} />
          </Field>
          <Field label="Confirm new password" htmlFor="sec-confirm">
            <Input id="sec-confirm" type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} />
          </Field>
        </div>
        {err && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <div className="mt-4 flex justify-end">
          <Button onClick={save}>Update password</Button>
        </div>
      </Card>
      <Card className="p-5">
        <h3 className="mb-1 flex items-center gap-2 font-display text-[15px] font-semibold">
          <MailCheck className="h-4 w-4 text-royal-600" /> E-mail notifications
        </h3>
        <p className="mb-4 text-sm text-ink-muted">Get a copy of application updates, interview invites, event changes and reminders at {user.email}.</p>
        <label htmlFor="sec-mail" className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-sm font-medium text-ink">
          <input id="sec-mail" type="checkbox" className="h-4 w-4 accent-royal-600" checked={user.emailNotifications} onChange={async (e) => {
              const on = e.target.checked;
              if (await setEmailNotifications(on)) toast.info(on ? 'E-mail notifications on' : 'E-mail notifications off');
            }} />
          Send me e-mails too
        </label>
        {demoMode && (!mailEnabled || user.demoAccount) && (
          <Link to={`/inbox?to=${encodeURIComponent(user.email)}`} className="mt-3 inline-block text-[13px] font-semibold text-royal-600 hover:underline">
            Open the demo inbox
          </Link>
        )}
      </Card>
    </div>
  );
}

function EditProfile({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, updateProfile } = useStore();
  const toast = useToast();
  const [f, setF] = useState(() => ({ name: user!.name, faculty: user!.faculty, year: user!.year, bio: user!.bio, avatar: user!.avatar ?? '', skills: user!.skills, interests: user!.interests }));
  const [skill, setSkill] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const addSkill = () => {
    const s = skill.trim();
    if (!s) return;
    if (f.skills.length >= 12) return setErrors((e) => ({ ...e, skills: 'You can list up to 12 skills.' }));
    if (!f.skills.some((x) => x.toLowerCase() === s.toLowerCase())) setF((x) => ({ ...x, skills: [...x.skills, s] }));
    setSkill('');
  };

  const save = () => {
    const e: Record<string, string> = {};
    if (f.name.trim().split(/\s+/).length < 2) e.name = 'Enter your first and last name.';
    if (f.bio.length > 280) e.bio = 'Keep your bio under 280 characters.';
    if (f.avatar && !/^https?:\/\/\S+$/.test(f.avatar)) e.avatar = 'Photo link must start with https://';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    setTimeout(async () => {
      const r = await updateProfile({ ...f, name: f.name.trim(), avatar: f.avatar.trim() || undefined });
      setSaving(false);
      if (!r.ok) return toast.error('Couldn’t save your profile', r.error);
      toast.success('Profile updated');
      onClose();
    }, 400);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit profile"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="pf-name" error={errors.name} required>
            <Input id="pf-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} invalid={!!errors.name} />
          </Field>
          <Field label="Profile photo URL" htmlFor="pf-avatar" error={errors.avatar} hint="Optional. Leave empty to use your initials.">
            <Input id="pf-avatar" value={f.avatar} onChange={(e) => setF({ ...f, avatar: e.target.value })} invalid={!!errors.avatar} placeholder="https://…" />
          </Field>
          <Field label="Faculty" htmlFor="pf-faculty">
            <Select id="pf-faculty" value={f.faculty} onChange={(e) => setF({ ...f, faculty: e.target.value })}>
              {[...new Set([f.faculty, ...FACULTIES])].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </Field>
          <Field label="Academic year" htmlFor="pf-year">
            <Select id="pf-year" value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })}>
              {[...new Set([f.year, ...ACADEMIC_YEARS])].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Short bio" htmlFor="pf-bio" error={errors.bio} hint={`${f.bio.length}/280`}>
          <Textarea id="pf-bio" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} invalid={!!errors.bio} placeholder="A sentence or two about you and what you’re looking for." />
        </Field>
        <Field label="Skills" htmlFor="pf-skill" error={errors.skills} hint="Press Enter to add a skill.">
          <div className="flex flex-wrap gap-1.5">
            {f.skills.map((s) => (
              <span key={s} className="inline-flex items-center gap-1 rounded-md bg-royal-50 px-2 py-1 text-[13px] font-medium text-royal-700">
                {s}
                <button onClick={() => setF({ ...f, skills: f.skills.filter((x) => x !== s) })} aria-label={`Remove ${s}`}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              id="pf-skill"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              onKeyDown={(e: KeyboardEvent) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
              placeholder="e.g. Figma, Public speaking"
            />
            <Button variant="secondary" onClick={addSkill}>
              Add
            </Button>
          </div>
        </Field>
        <Field label="Interests" htmlFor="pf-interests" hint="Used to suggest clubs and rank your For You feed.">
          <ChipToggle idPrefix="pf-int" options={CLUB_CATEGORIES} value={f.interests} onChange={(v) => setF({ ...f, interests: v as ClubCategory[] })} />
        </Field>
      </div>
    </Modal>
  );
}

export function ProfilePage() {
  const { user } = useStore();
  const { myMemberships, clubById, myEvents, myApplications } = useSelectors();
  const [editing, setEditing] = useState(false);
  if (!user) return null;
  const upcoming = myEvents.filter((e) => new Date(e.end) >= new Date()).sort((a, b) => +new Date(a.start) - +new Date(b.start));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="My Profile" />
      <Card className="overflow-hidden">
        <div className="relative h-28 bg-navy-900"><div className="absolute inset-0 bg-sunny" /></div>
        <div className="px-6 pb-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <Avatar name={user.name} src={user.avatar} size={96} className="relative z-10 -mt-12 ring-4 ring-white" />
              <div className="pb-1">
                <h2 className="font-display text-2xl font-bold text-ink">{user.name}</h2>
                <p className="text-sm text-ink-muted">
                  {user.faculty} · {user.year}
                </p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit profile
            </Button>
          </div>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-ink">{user.bio || <span className="text-ink-faint">Add a short bio so clubs know who you are.</span>}</p>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-4 w-4" /> {user.email}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <IdCard className="h-4 w-4" /> {user.studentId}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <GraduationCap className="h-4 w-4" /> {ROLE_LABEL[user.role]}
            </span>
          </dl>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-faint">Skills</p>
              <div className="flex flex-wrap gap-1.5">{user.skills.length ? user.skills.map((s) => <Badge key={s} tone="blue">{s}</Badge>) : <span className="text-sm text-ink-faint">No skills added</span>}</div>
            </div>
            <div>
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-faint">Interests</p>
              <div className="flex flex-wrap gap-1.5">{user.interests.length ? user.interests.map((s) => <Badge key={s}>{s}</Badge>) : <span className="text-sm text-ink-faint">Pick interests for better suggestions</span>}</div>
            </div>
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="mb-3 font-display text-[15px] font-semibold">Joined clubs ({myMemberships.length})</h3>
          {myMemberships.length === 0 ? (
            <p className="text-sm text-ink-muted">
              None yet. <Link to="/explore" className="font-semibold text-royal-600">Explore clubs</Link>
            </p>
          ) : (
            <ul className="space-y-3">
              {myMemberships.map((m) => {
                const c = clubById.get(m.clubId)!;
                return (
                  <li key={c.id}>
                    <Link to={`/clubs/${c.id}`} className="flex items-center gap-3 hover:text-royal-700">
                      <ClubLogo club={c} size={34} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{c.name}</span>
                        <span className="block text-[12px] text-ink-faint">Since {formatDate(m.joinedAt, { month: 'short', year: 'numeric' })}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-display text-[15px] font-semibold">Upcoming events ({upcoming.length})</h3>
          {upcoming.length === 0 ? (
            <p className="text-sm text-ink-muted">No upcoming registrations.</p>
          ) : (
            <ul className="space-y-3">
              {upcoming.map((e) => (
                <li key={e.id}>
                  <Link to={`/events/${e.id}`} className="block hover:text-royal-700">
                    <p className="text-sm font-semibold">{e.title}</p>
                    <p className="flex items-center gap-1 text-[12px] text-ink-faint">
                      <CalendarDays className="h-3.5 w-3.5" /> {formatDate(e.start)} · {formatTime(e.start)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-display text-[15px] font-semibold">Application history</h3>
          {myApplications.length === 0 ? (
            <p className="text-sm text-ink-muted">No applications yet.</p>
          ) : (
            <ul className="space-y-3">
              {myApplications.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{clubById.get(a.clubId)?.shortName}</span>
                    <span className="block truncate text-[12px] text-ink-faint">{a.department}</span>
                  </span>
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          )}
          {myApplications.length > 0 && (
            <ButtonLink to="/applications" variant="ghost" size="sm" className="mt-3 w-full">
              View all applications
            </ButtonLink>
          )}
        </Card>
      </div>
      {user.role === 'student' && (
        <Card className="mt-6 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold">
              <Sparkles className="h-4 w-4 text-royal-600" /> Club quiz result
            </h3>
            <ButtonLink to="/quiz" size="sm" variant="secondary">
              {user.quizResult ? 'Retake the quiz' : 'Take the quiz'}
            </ButtonLink>
          </div>
          {user.quizResult ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {user.quizResult.clubIds.map((id) => {
                const c = clubById.get(id);
                return c ? (
                  <Link key={id} to={`/clubs/${id}`} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 hover:border-royal-300">
                    <ClubLogo club={c} size={30} />
                    <span className="text-sm font-semibold text-ink">{c.name}</span>
                  </Link>
                ) : null;
              })}
              <span className="text-[12px] text-ink-faint">Taken {formatDateTime(user.quizResult.takenAt)}</span>
            </div>
          ) : (
            <p className="mt-2 text-sm text-ink-muted">Not taken yet. Answer 8 quick questions to find the club that fits you.</p>
          )}
        </Card>
      )}
      <SecurityCard />
      {editing && <EditProfile open={editing} onClose={() => setEditing(false)} />}
    </div>
  );
}
