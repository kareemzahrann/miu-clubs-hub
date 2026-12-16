import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Ban, CalendarClock, CalendarDays, CalendarPlus, ClipboardList, Eye, FileText, Heart, MessageCircle, Pencil, PenSquare, Pin, Trash2, UserCheck, Users } from 'lucide-react';
import { ReportsPanel } from '../../components/admin/ReportsPanel';
import { FormBuilder } from '../../components/admin/FormBuilder';
import { InterviewSlots } from '../../components/admin/InterviewSlots';
import { useStore } from '../../store/AppStore';
import { useSelectors } from '../../hooks/useSelectors';
import { PostEditor } from '../../components/feed/PostEditor';
import { EventEditor } from '../../components/events/EventEditor';
import { ApplicationReview } from '../../components/applications/ApplicationReview';
import { ClubDialog } from '../../components/admin/ClubDialog';
import { AnalyticsDashboard } from '../AnalyticsPage';
import { Avatar, Badge, Card, ClubLogo, EmptyState, PageHeader, StatCard, StatusBadge, Tabs } from '../../components/ui/Display';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Field, Input, SearchInput, Select, Textarea } from '../../components/ui/Form';
import { ConfirmDialog } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { APPLICATION_STATUS_LABEL, POST_TYPE_LABEL, type ApplicationStatus, type ClubEvent, type Post, type RecruitmentStatus } from '../../types';
import { cn, dateKey, formatDate, formatTime, timeAgo } from '../../lib/utils';

type Tab = 'overview' | 'applications' | 'interviews' | 'recruitment' | 'posts' | 'events' | 'participants' | 'analytics';

function RecruitmentSettings({ clubId }: { clubId: string }) {
  const { data, updateClub } = useStore();
  const toast = useToast();
  const club = data.clubs.find((c) => c.id === clubId)!;
  const r = club.recruitment;
  const lines = (a: string[]) => a.join('\n');
  const [f, setF] = useState({
    status: r.status,
    startDate: r.startDate ? dateKey(r.startDate) : '',
    deadline: r.deadline ? dateKey(r.deadline) : '',
    departments: lines(r.departments),
    requiredSkills: lines(r.requiredSkills),
    preferredExperience: lines(r.preferredExperience),
    eligibility: lines(r.eligibility),
    documents: lines(r.documents),
    portfolioRequired: r.portfolioRequired,
  });
  const [form, setForm] = useState(r.form);
  const [err, setErr] = useState<string>();
  const split = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

  const save = async () => {
    if (split(f.departments).length === 0) return setErr('List at least one open position.');
    if (f.status === 'open' && !f.startDate) return setErr('Set the date recruitment starts.');
    if (f.startDate && f.deadline && f.deadline < f.startDate) return setErr('The end date must be after the start date.');
    if (form.some((q) => !q.label.trim())) return setErr('Every question in the form needs a text.');
    if (form.some((q) => q.type === 'choice' && (q.options ?? []).filter((o) => o.trim()).length < 2)) return setErr('Choice questions need at least two choices.');
    if (f.status === 'open' && club.joinMode === 'application' && !f.deadline) return setErr('Set an application deadline when recruitment is open.');
    if (f.deadline && new Date(f.deadline) < new Date(dateKey(new Date()))) return setErr('The deadline can’t be in the past.');
    setErr(undefined);
    const res = await updateClub(clubId, {
      recruitment: {
        ...r,
        status: f.status,
        startDate: f.startDate ? new Date(`${f.startDate}T00:00`).toISOString() : undefined,
        deadline: f.deadline ? new Date(`${f.deadline}T23:59`).toISOString() : undefined,
        form: form.map((q) => ({ ...q, label: q.label.trim(), options: q.options?.map((o) => o.trim()).filter(Boolean) })),
        departments: split(f.departments),
        requiredSkills: split(f.requiredSkills),
        preferredExperience: split(f.preferredExperience),
        eligibility: split(f.eligibility),
        documents: split(f.documents),
        portfolioRequired: f.portfolioRequired,
      },
    });
    res.ok ? toast.success('Recruitment settings saved', f.status === 'open' && r.status !== 'open' ? 'Interested students have been notified.' : undefined) : toast.error(res.error);
  };

  const ta = (k: keyof typeof f, label: string, hint = 'One item per line') => (
    <Field label={label} htmlFor={`rs-${k}`} hint={hint}>
      <Textarea id={`rs-${k}`} value={f[k] as string} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="min-h-[88px]" />
    </Field>
  );

  return (
    <Card className="p-6">
      <div className="grid gap-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Recruitment status" htmlFor="rs-status">
            <Select id="rs-status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as RecruitmentStatus })}>
              <option value="open">Open</option>
              <option value="soon">Opening soon</option>
              <option value="closed">Closed</option>
            </Select>
          </Field>
          <Field label="Recruitment starts" htmlFor="rs-start">
            <Input id="rs-start" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
          </Field>
          <Field label="Recruitment ends" htmlFor="rs-deadline">
            <Input id="rs-deadline" type="date" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} />
          </Field>
          <Field label="Portfolio" htmlFor="rs-portfolio">
            <Select id="rs-portfolio" value={f.portfolioRequired ? 'yes' : 'no'} onChange={(e) => setF({ ...f, portfolioRequired: e.target.value === 'yes' })}>
              <option value="no">Optional</option>
              <option value="yes">Required</option>
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {ta('departments', 'Open positions')}
          {ta('requiredSkills', 'Required skills')}
          {ta('preferredExperience', 'Preferred experience')}
          {ta('eligibility', 'Minimum eligibility')}
          {ta('documents', 'Required documents')}
        </div>
        <div className="border-t border-line pt-5">
          <h3 className="font-display text-[15px] font-semibold text-ink">Application form</h3>
          <p className="mb-3 text-sm text-ink-muted">Students answer these questions when they apply. Name, e-mail and student ID are added automatically.</p>
          <FormBuilder fields={form} onChange={setForm} />
        </div>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <div className="flex justify-end gap-2">
          <ButtonLink to={`/clubs/${clubId}?tab=recruitment`} variant="secondary">
            <Eye className="h-4 w-4" /> Preview public page
          </ButtonLink>
          <Button onClick={save}>Save settings</Button>
        </div>
      </div>
    </Card>
  );
}

export function ClubAdminPage() {
  const { user, data, deletePost, toggleAttendance, cancelEvent } = useStore();
  const [cancelling, setCancelling] = useState<ClubEvent | undefined>();
  const { clubById } = useSelectors();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'overview';
  const setTab = (t: Tab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true });

  const clubId = user?.managedClubId ?? '';
  const club = clubById.get(clubId);

  const [composer, setComposer] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | undefined>();
  const [deleting, setDeleting] = useState<Post | undefined>();
  const [eventEditor, setEventEditor] = useState<{ open: boolean; event?: ClubEvent }>({ open: false });
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [appQ, setAppQ] = useState('');
  const [appStatus, setAppStatus] = useState<ApplicationStatus | ''>('');
  const [appDept, setAppDept] = useState('');
  const [partEvent, setPartEvent] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);

  const apps = useMemo(() => data.applications.filter((a) => a.clubId === clubId).sort((a, b) => +new Date(b.submittedAt) - +new Date(a.submittedAt)), [data.applications, clubId]);
  const posts = data.posts.filter((p) => p.clubId === clubId).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const events = data.events.filter((e) => e.clubId === clubId).sort((a, b) => +new Date(b.start) - +new Date(a.start));
  const usersById = useMemo(() => new Map(data.users.map((u) => [u.id, u])), [data.users]);

  if (!club) return <EmptyState icon={Users} title="No club assigned" body="This account doesn’t manage a club yet." />;

  const filteredApps = apps.filter(
    (a) => (!appStatus || a.status === appStatus) && (!appDept || a.department === appDept) && (!appQ || `${a.name} ${a.email} ${a.studentId}`.toLowerCase().includes(appQ.toLowerCase())),
  );
  const pending = apps.filter((a) => a.status === 'submitted' || a.status === 'under_review').length;
  const upcoming = events.filter((e) => e.status === 'active' && new Date(e.end) > new Date());
  const regs = events.reduce((s, e) => s + e.registrations.length, 0);
  const selectedEvent = events.find((e) => e.id === (partEvent || events[0]?.id));
  const reviewing = reviewId ? data.applications.find((a) => a.id === reviewId) ?? null : null;

  return (
    <div>
      <PageHeader
        eyebrow="Club Manager"
        title={club.name}
        subtitle="Manage posts, events, recruitment, and applications for your club."
        action={
          <>
            <Button variant="ghost" onClick={() => setEditingProfile(true)}>
              <Pencil className="h-4 w-4" /> Edit club profile
            </Button>
            <Button variant="secondary" onClick={() => setEventEditor({ open: true })}>
              <CalendarPlus className="h-4 w-4" /> New event
            </Button>
            <Button onClick={() => setComposer(true)}>
              <PenSquare className="h-4 w-4" /> New post
            </Button>
          </>
        }
      />
      <ClubDialog mode="manager" open={editingProfile} club={club} onClose={() => setEditingProfile(false)} />
      <Tabs<Tab>
        className="mb-6"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'applications', label: 'Applications', count: pending },
          { id: 'interviews', label: 'Interviews' },
          { id: 'recruitment', label: 'Recruitment' },
          { id: 'posts', label: 'Posts', count: posts.length },
          { id: 'events', label: 'Events', count: events.length },
          { id: 'participants', label: 'Participants' },
          { id: 'analytics', label: 'Reports' },
        ]}
      />

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Members" value={club.memberCount.toLocaleString()} icon={Users} tone="navy" />
            <StatCard label="Applications to review" value={pending} icon={ClipboardList} tone="gold" hint={`${apps.length} received in total`} />
            <StatCard label="Upcoming events" value={upcoming.length} icon={CalendarDays} hint={`${upcoming.reduce((s, e) => s + e.waitlist.length, 0)} on waiting lists`} />
            <StatCard label="Event registrations" value={regs} icon={UserCheck} tone="green" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <h3 className="font-display text-[15px] font-semibold">Latest applications</h3>
                <button onClick={() => setTab('applications')} className="text-[13px] font-semibold text-royal-600 hover:underline">
                  Review all
                </button>
              </div>
              <ul className="divide-y divide-line">
                {apps.slice(0, 5).map((a) => (
                  <li key={a.id}>
                    <button onClick={() => setReviewId(a.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-surface">
                      <Avatar name={a.name} size={34} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{a.name}</span>
                        <span className="block truncate text-[12px] text-ink-faint">
                          {a.department} · {timeAgo(a.submittedAt)}
                        </span>
                      </span>
                      <StatusBadge status={a.status} />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                <h3 className="font-display text-[15px] font-semibold">Upcoming events</h3>
                <button onClick={() => setTab('events')} className="text-[13px] font-semibold text-royal-600 hover:underline">
                  Manage
                </button>
              </div>
              <ul className="divide-y divide-line">
                {events
                  .filter((e) => new Date(e.end) > new Date())
                  .map((e) => (
                    <li key={e.id} className="flex items-center gap-3 px-5 py-3">
                      <div className="flex w-11 shrink-0 flex-col items-center rounded-lg bg-surface py-1">
                        <span className="text-[10px] font-bold uppercase text-royal-600">{formatDate(e.start, { month: 'short' })}</span>
                        <span className="font-display font-bold leading-none">{new Date(e.start).getDate()}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{e.title}</p>
                        <p className="text-[12px] text-ink-faint tabular-nums">
                          {e.registrations.length}/{e.capacity} registered
                        </p>
                      </div>
                      {e.status === 'cancelled' ? <Badge tone="red">Cancelled</Badge> : e.registrations.length >= e.capacity ? <Badge tone="gold">Full</Badge> : <Badge tone="green">Live</Badge>}
                    </li>
                  ))}
              </ul>
            </Card>
          </div>
        </div>
      )}

      {tab === 'applications' && (
        <Card className="overflow-hidden">
          <div className="grid gap-2 border-b border-line p-4 md:grid-cols-[1fr_200px_220px]">
            <SearchInput id="ca-app-q" value={appQ} onChange={setAppQ} placeholder="Search by name, email, or student ID" />
            <Select id="ca-app-status" value={appStatus} onChange={(e) => setAppStatus(e.target.value as ApplicationStatus | '')} aria-label="Filter by status">
              <option value="">All statuses</option>
              {(['submitted', 'under_review', 'shortlisted', 'interview_scheduled', 'accepted', 'rejected'] as ApplicationStatus[]).map((s) => (
                <option key={s} value={s}>
                  {APPLICATION_STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
            <Select id="ca-app-dept" value={appDept} onChange={(e) => setAppDept(e.target.value)} aria-label="Filter by department">
              <option value="">All departments</option>
              {club.recruitment.departments.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          </div>
          {filteredApps.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={FileText} title="No applications match" body="Change the filters or wait for new applications to arrive." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-surface text-left text-[12px] uppercase tracking-wider text-ink-faint">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">Applicant</th>
                    <th className="px-3 py-2.5 font-semibold">Department</th>
                    <th className="px-3 py-2.5 font-semibold">Submitted</th>
                    <th className="px-3 py-2.5 font-semibold">Interview</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredApps.map((a) => (
                    <tr key={a.id} className="hover:bg-surface/60">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={a.name} size={32} />
                          <div className="min-w-0">
                            <p className="font-semibold text-ink">{a.name}</p>
                            <p className="text-[12px] text-ink-faint">
                              {a.faculty} · {a.year.split(' ')[0]}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-ink-muted">{a.department}</td>
                      <td className="px-3 py-3 text-ink-muted">{formatDate(a.submittedAt, { day: 'numeric', month: 'short' })}</td>
                      <td className="px-3 py-3 text-[13px]">
                        {a.interview ? `${formatDate(a.interview.date + 'T00:00', { day: 'numeric', month: 'short' })}, ${a.interview.startTime}` : a.invitedAt ? <span className="text-gold-700">Invited, not booked</span> : <span className="text-ink-faint">Not invited</span>}
                        {a.interviewScore !== undefined && <span className="block text-[12px] text-ink-faint">Score {a.interviewScore}/10</span>}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button size="sm" variant="secondary" onClick={() => setReviewId(a.id)}>
                          Review
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'interviews' && <InterviewSlots clubId={clubId} onOpenApp={setReviewId} />}

      {tab === 'recruitment' && <RecruitmentSettings clubId={clubId} />}

      {tab === 'posts' && (
        <div className="space-y-3">
          {posts.length === 0 && <EmptyState icon={PenSquare} title="No posts yet" body="Share your first update with students." action={<Button onClick={() => setComposer(true)}>Create a post</Button>} />}
          {posts.map((p) => (
            <Card key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={p.type === 'recruitment' ? 'gold' : 'blue'}>{POST_TYPE_LABEL[p.type]}</Badge>
                  {p.pinned && (
                    <Badge icon={Pin} tone="neutral">
                      Pinned
                    </Badge>
                  )}
                  <span className="text-[12px] text-ink-faint">{timeAgo(p.createdAt)}</span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-sm text-ink">{p.text}</p>
                <p className="mt-1 flex gap-3 text-[12px] text-ink-faint">
                  <span className="inline-flex items-center gap-1">
                    <Heart className="h-3.5 w-3.5" /> {p.likes}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="h-3.5 w-3.5" /> {p.comments.length}
                  </span>
                </p>
              </div>
              <div className="flex gap-2">
                <ButtonLink to={`/posts/${p.id}`} size="sm" variant="ghost">
                  View
                </ButtonLink>
                <Button size="sm" variant="secondary" onClick={() => setEditingPost(p)}>
                  <Pencil className="h-4 w-4" /> Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setDeleting(p)} aria-label="Delete post" className="text-red-600">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'events' && (
        <div className="space-y-3">
          {events.map((e) => {
            const ended = new Date(e.end) < new Date();
            return (
              <Card key={e.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{e.type}</Badge>
                    {e.status === 'cancelled' ? <Badge tone="red">Cancelled</Badge> : ended ? <Badge>Ended</Badge> : <Badge tone="green">Published</Badge>}
                    {e.waitlist.length > 0 && <Badge tone="gold">{e.waitlist.length} waiting</Badge>}
                  </div>
                  <Link to={`/events/${e.id}`} className="mt-1.5 block font-semibold text-ink hover:text-royal-700">
                    {e.title}
                  </Link>
                  <p className="text-[13px] text-ink-muted">
                    {formatDate(e.start)} · {formatTime(e.start)} · {e.location}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm tabular-nums sm:gap-4">
                  <div className="text-right">
                    <p className="font-semibold text-ink">
                      {e.registrations.length}/{e.capacity}
                    </p>
                    <p className="text-[12px] text-ink-faint">registered</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => (setPartEvent(e.id), setTab('participants'))}>
                    <Users className="h-4 w-4" /> Participants
                  </Button>
                  {!ended && e.status === 'active' && (
                    <>
                      <Button size="sm" variant="secondary" onClick={() => setEventEditor({ open: true, event: e })}>
                        <Pencil className="h-4 w-4" /> Edit
                      </Button>
                      <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setCancelling(e)}>
                        <Ban className="h-4 w-4" /> Cancel
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'participants' && (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
            <Select id="ca-part-event" value={selectedEvent?.id ?? ''} onChange={(e) => setPartEvent(e.target.value)} aria-label="Event" className="sm:w-96">
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title} · {formatDate(e.start, { day: 'numeric', month: 'short' })}
                </option>
              ))}
            </Select>
            {selectedEvent && (
              <p className="text-sm text-ink-muted tabular-nums">
                <strong className="text-ink">{selectedEvent.attended.length}</strong> attended of {selectedEvent.registrations.length} registered
                {selectedEvent.registrations.length > 0 && ` (${Math.round((selectedEvent.attended.length / selectedEvent.registrations.length) * 100)}%)`}
              </p>
            )}
          </div>
          {!selectedEvent || selectedEvent.registrations.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={Users} title="No registrations yet" body="Participants will appear here as students register." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead className="bg-surface text-left text-[12px] uppercase tracking-wider text-ink-faint">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">Student</th>
                    <th className="px-3 py-2.5 font-semibold">Student ID</th>
                    <th className="px-3 py-2.5 font-semibold">Faculty</th>
                    <th className="px-3 py-2.5 font-semibold">Confirmed</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {selectedEvent.registrations.map((uid) => {
                    const u = usersById.get(uid);
                    if (!u) return null;
                    const present = selectedEvent.attended.includes(uid);
                    const started = new Date(selectedEvent.start) <= new Date();
                    return (
                      <tr key={uid}>
                        <td className="px-5 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={u.name} size={28} />
                            <span className="font-medium">{u.name}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-ink-muted">{u.studentId}</td>
                        <td className="px-3 py-2.5 text-ink-muted">{u.faculty}</td>
                        <td className="px-3 py-2.5">{selectedEvent.confirmed.includes(uid) ? <Badge tone="green">Will attend</Badge> : <span className="text-[12px] text-ink-faint">Not yet</span>}</td>
                        <td className="px-5 py-2.5 text-right">
                          <button
                            onClick={() => toggleAttendance(selectedEvent.id, uid)}
                            disabled={!started}
                            title={started ? undefined : 'Attendance can be marked once the event starts'}
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-semibold disabled:opacity-50',
                              present ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-line bg-white text-ink-muted hover:text-ink',
                            )}
                          >
                            <UserCheck className="h-3.5 w-3.5" /> {present ? 'Present' : 'Mark present'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {selectedEvent && selectedEvent.waitlist.length > 0 && (
            <div className="border-t border-line px-5 py-3 text-sm">
              <p className="mb-1 flex items-center gap-1.5 font-semibold text-ink">
                <CalendarClock className="h-4 w-4 text-gold-700" /> Waiting list ({selectedEvent.waitlist.length})
              </p>
              <ol className="list-inside list-decimal text-ink-muted">
                {selectedEvent.waitlist.map((id) => (
                  <li key={id}>{usersById.get(id)?.name ?? id}</li>
                ))}
              </ol>
            </div>
          )}
        </Card>
      )}

      {tab === 'analytics' && (
        <div className="space-y-6">
          <ReportsPanel lockClubId={clubId} />
          <AnalyticsDashboard clubId={clubId} compact />
        </div>
      )}

      <div className="mt-8 flex items-center gap-2 text-[12px] text-ink-faint">
        <ClubLogo club={club} size={20} className="rounded ring-0" /> You manage {club.shortName}. Other clubs’ data can’t be changed from this account.
      </div>

      <PostEditor open={composer} onClose={() => setComposer(false)} defaultClubId={clubId} />
      <PostEditor open={!!editingPost} onClose={() => setEditingPost(undefined)} post={editingPost} />
      <EventEditor open={eventEditor.open} onClose={() => setEventEditor({ open: false })} clubId={clubId} event={eventEditor.event} />
      <ApplicationReview app={reviewing} onClose={() => setReviewId(null)} />
      <ConfirmDialog
        open={!!cancelling}
        onClose={() => setCancelling(undefined)}
        onConfirm={async () => {
          if (!cancelling) return;
          const r = await cancelEvent(cancelling.id);
          r.ok ? toast.success('Event cancelled', `${cancelling.registrations.length + cancelling.waitlist.length} students were notified.`) : toast.error(r.error);
        }}
        title="Cancel this event?"
        body={`Everyone registered or on the waiting list for “${cancelling?.title ?? ''}” will get a notification and an e-mail. This can’t be undone.`}
        confirmLabel="Cancel event"
        danger
      />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(undefined)}
        onConfirm={async () => {
          if (deleting) {
            const r = await deletePost(deleting.id);
            r.ok ? toast.success('Post deleted') : toast.error(r.error);
          }
        }}
        title="Delete this post?"
        body="The post and its comments will be removed for everyone. This can’t be undone."
        confirmLabel="Delete post"
        danger
      />
    </div>
  );
}
