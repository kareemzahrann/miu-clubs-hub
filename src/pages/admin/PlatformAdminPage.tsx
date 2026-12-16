import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Activity, Building2, CalendarClock, Check, ClipboardCheck, GraduationCap, Ticket, X, Ban, RotateCcw, Plus, Pencil, UserPlus } from 'lucide-react';
import { ReportsPanel } from '../../components/admin/ReportsPanel';
import { AddManagerDialog, ClubDialog } from '../../components/admin/ClubDialog';
import { useStore } from '../../store/AppStore';
import { AnalyticsDashboard } from '../AnalyticsPage';
import { ChartCard, HBar } from '../../components/charts/Charts';
import { Avatar, Badge, Card, ClubLogo, EmptyState, PageHeader, StatCard, Tabs } from '../../components/ui/Display';
import { Button } from '../../components/ui/Button';
import { SearchInput, Select } from '../../components/ui/Form';
import { ConfirmDialog } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { CLUB_CATEGORIES, FACULTIES, type ApprovalStatus, type Club, type User } from '../../types';
import { formatDate, formatTime, timeAgo } from '../../lib/utils';

type Tab = 'overview' | 'clubs' | 'students' | 'events' | 'reports';

const approvalBadge = (s: ApprovalStatus) => (s === 'approved' ? <Badge tone="green">Approved</Badge> : s === 'pending' ? <Badge tone="gold">Pending</Badge> : <Badge tone="red">Rejected</Badge>);

export function PlatformAdminPage() {
  const { data, setClubApproval, setUserStatus } = useStore();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'overview';
  const setTab = (t: Tab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true });

  const [clubQ, setClubQ] = useState('');
  const [clubStatus, setClubStatus] = useState<ApprovalStatus | ''>('');
  const [clubCat, setClubCat] = useState('');
  const [stuQ, setStuQ] = useState('');
  const [stuFac, setStuFac] = useState('');
  const [stuStatus, setStuStatus] = useState('');
  const [evQ, setEvQ] = useState('');
  const [evStatus, setEvStatus] = useState<'' | 'active' | 'cancelled'>('');
  const [suspending, setSuspending] = useState<User | null>(null);
  const [addingClub, setAddingClub] = useState(false);
  const [editingClub, setEditingClub] = useState<Club>();
  const [managerFor, setManagerFor] = useState<Club>();
  const managersOf = (clubId: string) => data.users.filter((u) => u.role === 'club_admin' && u.managedClubId === clubId);

  const students = data.users.filter((u) => u.role !== 'platform_admin');
  const clubById = useMemo(() => new Map(data.clubs.map((c) => [c.id, c])), [data.clubs]);
  const pendingClubs = data.clubs.filter((c) => c.approval === 'pending');
  const totalRegs = data.events.reduce((s, e) => s + e.registrations.length, 0);
  const membershipsByUser = (id: string) => data.memberships.filter((m) => m.userId === id).length;

  const clubs = data.clubs.filter((c) => (!clubStatus || c.approval === clubStatus) && (!clubCat || c.category === clubCat) && (!clubQ || c.name.toLowerCase().includes(clubQ.toLowerCase())));
  const stuList = students.filter(
    (u) => (!stuFac || u.faculty === stuFac) && (!stuStatus || u.status === stuStatus) && (!stuQ || `${u.name} ${u.email} ${u.studentId}`.toLowerCase().includes(stuQ.toLowerCase())),
  );
  const evList = data.events
    .filter((e) => (!evStatus || e.status === evStatus) && (!evQ || e.title.toLowerCase().includes(evQ.toLowerCase())))
    .sort((a, b) => +new Date(b.start) - +new Date(a.start));

  const participation = data.clubs
    .filter((c) => c.approval === 'approved')
    .map((c) => ({ club: c.shortName, registrations: data.events.filter((e) => e.clubId === c.id).reduce((s, e) => s + e.registrations.length, 0) }))
    .sort((a, b) => b.registrations - a.registrations);

  return (
    <div>
      <PageHeader eyebrow="Administrator" title="Student Activities dashboard" subtitle="Manage clubs and accounts, and download participation reports across MIU." />
      <Tabs<Tab>
        className="mb-6"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'clubs', label: 'Clubs', count: pendingClubs.length || undefined },
          { id: 'students', label: 'Students' },
          { id: 'events', label: 'Events' },
          { id: 'reports', label: 'Reports' },
        ]}
      />

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Total students" value={students.length} icon={GraduationCap} tone="navy" hint="Accounts in this demo" />
            <StatCard label="Active clubs" value={data.clubs.filter((c) => c.approval === 'approved').length} icon={Building2} />
            <StatCard label="Pending club approvals" value={pendingClubs.length} icon={ClipboardCheck} tone="gold" />
            <StatCard label="Upcoming events" value={data.events.filter((e) => e.status === 'active' && new Date(e.end) > new Date()).length} icon={CalendarClock} />
            <StatCard label="Event registrations" value={totalRegs} icon={Ticket} tone="green" />
          </div>
          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <Card className="overflow-hidden">
              <div className="border-b border-line px-5 py-3.5">
                <h3 className="font-display text-[15px] font-semibold">Club registration requests</h3>
              </div>
              {pendingClubs.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-ink-muted">Nothing waiting for approval.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {pendingClubs.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                      <ClubLogo club={c} size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{c.name}</p>
                        <p className="text-[12px] text-ink-faint">
                          New club · {c.category} · submitted {timeAgo(c.createdAt)}
                        </p>
                      </div>
                      <Button size="sm" variant="secondary" onClick={async () => (await setClubApproval(c.id, 'rejected')) && toast.info(`${c.name} rejected`)}>
                        Reject
                      </Button>
                      <Button size="sm" onClick={async () => (await setClubApproval(c.id, 'approved')) && toast.success(`${c.name} approved`, 'It’s now visible on Explore.')}>
                        Approve
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-line px-5 py-3.5">
                <Activity className="h-4 w-4 text-royal-600" />
                <h3 className="font-display text-[15px] font-semibold">Recent activity</h3>
              </div>
              <ul className="max-h-[360px] divide-y divide-line overflow-y-auto">
                {data.activity.slice(0, 12).map((a) => (
                  <li key={a.id} className="px-5 py-2.5">
                    <p className="text-sm text-ink">{a.text}</p>
                    <p className="text-[12px] text-ink-faint">{timeAgo(a.at)}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <ChartCard title="Participation by club" subtitle="Event registrations, all time">
            <HBar data={participation.slice(0, 8)} x="club" y="registrations" name="Registrations" />
          </ChartCard>
        </div>
      )}

      {tab === 'clubs' && (
        <Card className="overflow-hidden">
          <div className="grid gap-2 border-b border-line p-4 md:grid-cols-[1fr_180px_220px_auto]">
            <SearchInput id="pa-club-q" value={clubQ} onChange={setClubQ} placeholder="Search clubs" />
            <Select id="pa-club-status" value={clubStatus} onChange={(e) => setClubStatus(e.target.value as ApprovalStatus | '')} aria-label="Status">
              <option value="">All statuses</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </Select>
            <Select id="pa-club-cat" value={clubCat} onChange={(e) => setClubCat(e.target.value)} aria-label="Category">
              <option value="">All categories</option>
              {CLUB_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
            <Button onClick={() => setAddingClub(true)}>
              <Plus className="h-4 w-4" /> Add club
            </Button>
          </div>
          <ClubDialog mode="create" open={addingClub} onClose={() => setAddingClub(false)} />
          <ClubDialog mode="admin" open={!!editingClub} club={editingClub} onClose={() => setEditingClub(undefined)} />
          <AddManagerDialog open={!!managerFor} club={managerFor} onClose={() => setManagerFor(undefined)} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead className="bg-surface text-left text-[12px] uppercase tracking-wider text-ink-faint">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Club</th>
                  <th className="px-3 py-2.5 font-semibold">Category</th>
                  <th className="px-3 py-2.5 font-semibold">Manager</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Members</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Events</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {clubs.map((c) => (
                  <tr key={c.id} className="hover:bg-surface/60">
                    <td className="px-5 py-3">
                      <Link to={`/clubs/${c.id}`} className="flex items-center gap-2.5 font-semibold hover:text-royal-700">
                        <ClubLogo club={c} size={30} className="rounded-lg ring-0" /> {c.name}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-ink-muted">{c.category}</td>
                    <td className="px-3 py-3">
                      {managersOf(c.id).length ? (
                        <span className="text-ink">{managersOf(c.id).map((m) => m.name).join(', ')}</span>
                      ) : (
                        <Badge tone="red">No manager</Badge>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{c.memberCount}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{data.events.filter((e) => e.clubId === c.id).length}</td>
                    <td className="px-3 py-3">{approvalBadge(c.approval)}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="ghost" onClick={() => setEditingClub(c)}>
                          <Pencil className="h-4 w-4" /> Edit
                        </Button>
                        {managersOf(c.id).length === 0 && (
                          <Button size="sm" variant="secondary" onClick={() => setManagerFor(c)}>
                            <UserPlus className="h-4 w-4" /> Add manager
                          </Button>
                        )}
                        {c.approval !== 'approved' && (
                          <Button size="sm" onClick={async () => (await setClubApproval(c.id, 'approved')) && toast.success(`${c.name} approved`)}>
                            <Check className="h-4 w-4" /> Approve
                          </Button>
                        )}
                        {c.approval !== 'rejected' && (
                          <Button size="sm" variant="secondary" onClick={async () => (await setClubApproval(c.id, 'rejected')) && toast.info(`${c.name} ${c.approval === 'approved' ? 'deactivated' : 'rejected'}`)}>
                            <X className="h-4 w-4" /> {c.approval === 'approved' ? 'Deactivate' : 'Reject'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {clubs.length === 0 && <p className="px-5 py-10 text-center text-sm text-ink-muted">No clubs match these filters.</p>}
        </Card>
      )}

      {tab === 'students' && (
        <Card className="overflow-hidden">
          <div className="grid gap-2 border-b border-line p-4 md:grid-cols-[1fr_240px_160px]">
            <SearchInput id="pa-stu-q" value={stuQ} onChange={setStuQ} placeholder="Search by name, email, or ID" />
            <Select id="pa-stu-fac" value={stuFac} onChange={(e) => setStuFac(e.target.value)} aria-label="Faculty">
              <option value="">All faculties</option>
              {FACULTIES.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
            <Select id="pa-stu-status" value={stuStatus} onChange={(e) => setStuStatus(e.target.value)} aria-label="Status">
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </Select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-surface text-left text-[12px] uppercase tracking-wider text-ink-faint">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Student</th>
                  <th className="px-3 py-2.5 font-semibold">Student ID</th>
                  <th className="px-3 py-2.5 font-semibold">Faculty</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Clubs</th>
                  <th className="px-3 py-2.5 font-semibold">Role</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {stuList.map((u) => (
                  <tr key={u.id} className="hover:bg-surface/60">
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={u.name} src={u.avatar} size={30} />
                        <div className="min-w-0">
                          <p className="font-semibold">{u.name}</p>
                          <p className="truncate text-[12px] text-ink-faint">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-ink-muted">{u.studentId}</td>
                    <td className="px-3 py-2.5 text-ink-muted">{u.faculty}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{membershipsByUser(u.id)}</td>
                    <td className="px-3 py-2.5">{u.role === 'club_admin' ? <Badge tone="blue">Club Manager</Badge> : <Badge>Student</Badge>}</td>
                    <td className="px-3 py-2.5">{u.status === 'active' ? <Badge tone="green">Active</Badge> : <Badge tone="red">Suspended</Badge>}</td>
                    <td className="px-5 py-2.5 text-right">
                      {u.status === 'active' ? (
                        <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setSuspending(u)}>
                          <Ban className="h-4 w-4" /> Suspend
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" onClick={async () => (await setUserStatus(u.id, 'active')) && toast.success(`${u.name} reactivated`)}>
                          <RotateCcw className="h-4 w-4" /> Reactivate
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-line px-5 py-3 text-[12px] text-ink-faint">
            Showing {stuList.length} of {students.length} accounts
          </p>
        </Card>
      )}

      {tab === 'events' && (
        <Card className="overflow-hidden">
          <div className="grid gap-2 border-b border-line p-4 md:grid-cols-[1fr_200px]">
            <SearchInput id="pa-ev-q" value={evQ} onChange={setEvQ} placeholder="Search events" />
            <Select id="pa-ev-status" value={evStatus} onChange={(e) => setEvStatus(e.target.value as '' | 'active' | 'cancelled')} aria-label="Status">
              <option value="">All events</option>
              <option value="active">Active</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </div>
          {evList.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={CalendarClock} title="No events match" body="Try a different status or keyword." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="bg-surface text-left text-[12px] uppercase tracking-wider text-ink-faint">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">Event</th>
                    <th className="px-3 py-2.5 font-semibold">Club</th>
                    <th className="px-3 py-2.5 font-semibold">Date</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Registered</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Attended</th>
                    <th className="px-5 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {evList.map((e) => (
                    <tr key={e.id} className="hover:bg-surface/60">
                      <td className="px-5 py-3">
                        <Link to={`/events/${e.id}`} className="font-semibold hover:text-royal-700">
                          {e.title}
                        </Link>
                        <p className="text-[12px] text-ink-faint">{e.type}</p>
                      </td>
                      <td className="px-3 py-3 text-ink-muted">{clubById.get(e.clubId)?.shortName}</td>
                      <td className="px-3 py-3 text-ink-muted">
                        {formatDate(e.start, { day: 'numeric', month: 'short' })}, {formatTime(e.start)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {e.registrations.length}/{e.capacity}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{e.attended.length}</td>
                      <td className="px-5 py-3">{e.status === 'cancelled' ? <Badge tone="red">Cancelled</Badge> : new Date(e.end) < new Date() ? <Badge>Ended</Badge> : <Badge tone="green">Published</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'reports' && (
        <div className="space-y-6">
          <ReportsPanel />
          <AnalyticsDashboard />
        </div>
      )}

      <ConfirmDialog
        open={!!suspending}
        onClose={() => setSuspending(null)}
        onConfirm={async () => {
          if (suspending) {
            if (!(await setUserStatus(suspending.id, 'suspended'))) return;
            toast.info(`${suspending.name} suspended`, 'They can no longer log in.');
          }
        }}
        title={`Suspend ${suspending?.name}?`}
        body="Suspended students can’t log in, join clubs, or register for events until you reactivate them."
        confirmLabel="Suspend account"
        danger
      />
    </div>
  );
}
