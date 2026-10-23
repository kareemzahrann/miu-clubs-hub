import { useMemo, useState } from 'react';
import { CalendarCheck, Percent, Ticket, TrendingUp, Users } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { buildAnalytics, RANGE_LABEL, type Range } from '../data/analytics';
import { ChartCard, HBar, MultiLine, TrendArea, VBar } from '../components/charts/Charts';
import { Card, PageHeader, StatCard } from '../components/ui/Display';
import { Select } from '../components/ui/Form';
import { cn } from '../lib/utils';

export function AnalyticsDashboard({ clubId, compact }: { clubId?: string; compact?: boolean }) {
  const { data } = useStore();
  const [range, setRange] = useState<Range>('30d');
  const a = useMemo(() => buildAnalytics(data, range, clubId), [data, range, clubId]);
  const clubName = clubId ? data.clubs.find((c) => c.id === clubId)?.shortName : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Date range">
        {(Object.keys(RANGE_LABEL) as Range[]).map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            aria-pressed={range === r}
            className={cn('rounded-lg border px-3 py-1.5 text-[13px] font-semibold', range === r ? 'border-navy-900 bg-navy-900 text-white' : 'border-line bg-white text-ink-muted hover:text-ink')}
          >
            {RANGE_LABEL[r]}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Event registrations" value={a.totals.registrations.toLocaleString()} icon={Ticket} hint={`${RANGE_LABEL[range].toLowerCase()} · ${a.totals.liveRegistrations} on open events now`} />
        <StatCard label="Attendance rate" value={`${a.totals.attendanceRate}%`} icon={CalendarCheck} tone="green" hint="Attended ÷ registered, past events" />
        <StatCard label={clubName ? 'Club members' : 'Total memberships'} value={a.totals.members.toLocaleString()} icon={Users} tone="navy" hint={`+${a.totals.newMembers.toLocaleString()} in this period`} />
        <StatCard label="Application conversion" value={`${a.totals.conversion}%`} icon={Percent} tone="gold" hint={`${a.totals.applications} applications received`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Event registrations over time" subtitle={RANGE_LABEL[range]}>
          <TrendArea data={a.registrationsOverTime} x="label" y="registrations" name="Registrations" />
        </ChartCard>
        <ChartCard title="Membership growth" subtitle="Total members at end of each period">
          <MultiLine data={a.membershipGrowth} x="label" series={[{ key: 'members', name: 'Members' }]} />
        </ChartCard>
        {!clubId && (
          <ChartCard title="Most popular clubs" subtitle="By member count">
            <HBar data={a.popularClubs} x="name" y="members" name="Members" />
          </ChartCard>
        )}
        <ChartCard title="Engagement by post type" subtitle="Likes and weighted comments">
          <VBar data={a.engagementByType} x="type" bars={[{ key: 'likes', name: 'Likes' }, { key: 'comments', name: 'Comments ×12' }]} />
        </ChartCard>
        <ChartCard title="Recruitment conversion" subtitle="Applicants reaching each stage">
          <HBar data={a.funnel} x="stage" y="count" name="Applicants" />
        </ChartCard>
      </div>

      {!compact && (
        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h3 className="font-display text-[15px] font-semibold">Event participation</h3>
            <p className="text-[13px] text-ink-muted">Table view of registrations and attendance per event.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-surface text-left text-[12px] uppercase tracking-wider text-ink-faint">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Event</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Registered</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Capacity</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Fill</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Attended</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line tabular-nums">
                {a.eventRows.map((e) => (
                  <tr key={e.title}>
                    <td className="px-5 py-2.5 font-medium text-ink">{e.title}</td>
                    <td className="px-3 py-2.5 text-right">{e.registered}</td>
                    <td className="px-3 py-2.5 text-right text-ink-muted">{e.capacity}</td>
                    <td className="px-3 py-2.5 text-right">{Math.round((e.registered / e.capacity) * 100)}%</td>
                    <td className="px-5 py-2.5 text-right">{e.past ? `${e.attended} (${e.registered ? Math.round((e.attended / e.registered) * 100) : 0}%)` : <span className="text-ink-faint">Upcoming</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <p className="flex items-center gap-1.5 text-[12px] text-ink-faint">
        <TrendingUp className="h-3.5 w-3.5" /> Totals come from current demo data; historical trend lines are simulated for the prototype.
      </p>
    </div>
  );
}

export function AnalyticsPage() {
  const { user, data } = useStore();
  const isPlatform = user?.role === 'platform_admin';
  const [club, setClub] = useState(isPlatform ? '' : user?.managedClubId ?? '');
  const clubs = data.clubs.filter((c) => c.approval === 'approved');

  return (
    <div>
      <PageHeader
        eyebrow="Analytics"
        title={isPlatform ? 'Platform analytics' : `${data.clubs.find((c) => c.id === club)?.name ?? 'Club'} analytics`}
        subtitle="Participation, membership, engagement, and recruitment at a glance."
        action={
          isPlatform && (
            <Select id="an-club" value={club} onChange={(e) => setClub(e.target.value)} aria-label="Club" className="w-56">
              <option value="">All clubs</option>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )
        }
      />
      <AnalyticsDashboard clubId={club || undefined} />
    </div>
  );
}
