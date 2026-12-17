import { CalendarDays, ClipboardList, UserCheck, Users } from 'lucide-react';
import type { Application, Club, ClubEvent } from '../../types';
import { Avatar, Badge, Card, StatCard, StatusBadge } from '../ui/Display';
import { formatDate, timeAgo } from '../../lib/utils';
import type { ClubAdminTab } from './tabs';

/** Club Manager Dashboard, Overview tab: key numbers, the latest applications and upcoming events. */
export function OverviewTab({ club, apps, events, setTab, setReviewId }: {
  club: Club;
  apps: Application[];
  events: ClubEvent[];
  setTab: (t: ClubAdminTab) => void;
  setReviewId: (id: string) => void;
}) {
  const pending = apps.filter((a) => a.status === 'submitted' || a.status === 'under_review').length;
  const upcoming = events.filter((e) => e.status === 'active' && new Date(e.end) > new Date());
  const regs = events.reduce((s, e) => s + e.registrations.length, 0);
  return (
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
  );
}
