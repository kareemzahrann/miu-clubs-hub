import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Card } from '../ui/Display';
import { Button } from '../ui/Button';
import { Field, Input, Select } from '../ui/Form';
import { dateKey, formatDate } from '../../lib/utils';

const csv = (rows: (string | number)[][]) => rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * SR-22 / SR-23: reports per club and per event (registrations, attendance, applications),
 * filtered by club and date range, and downloadable as CSV (opens in Excel).
 */
export function ReportsPanel({ lockClubId }: { lockClubId?: string }) {
  const { data } = useStore();
  const [clubId, setClubId] = useState(lockClubId ?? '');
  const [from, setFrom] = useState(dateKey(new Date(Date.now() - 60 * 86_400_000)));
  const [to, setTo] = useState(dateKey(new Date(Date.now() + 60 * 86_400_000)));
  const clubs = data.clubs.filter((c) => c.approval === 'approved' && (!lockClubId || c.id === lockClubId));
  const inRange = (iso: string) => (!from || dateKey(iso) >= from) && (!to || dateKey(iso) <= to);

  const { clubRows, eventRows } = useMemo(() => {
    const scope = clubs.filter((c) => !clubId || c.id === clubId);
    const eventRows = data.events
      .filter((e) => scope.some((c) => c.id === e.clubId) && inRange(e.start))
      .sort((a, b) => +new Date(a.start) - +new Date(b.start))
      .map((e) => ({ e, club: scope.find((c) => c.id === e.clubId)! }));
    const clubRows = scope.map((c) => {
      const ev = eventRows.filter((r) => r.e.clubId === c.id).map((r) => r.e);
      const ap = data.applications.filter((a) => a.clubId === c.id && inRange(a.submittedAt));
      return {
        c,
        events: ev.length,
        registrations: ev.reduce((s, e) => s + e.registrations.length, 0),
        attended: ev.reduce((s, e) => s + e.attended.length, 0),
        applications: ap.length,
        accepted: ap.filter((a) => a.status === 'accepted').length,
        rejected: ap.filter((a) => a.status === 'rejected').length,
      };
    });
    return { clubRows, eventRows };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, clubId, from, to, lockClubId]);

  const period = `${from || 'start'}_to_${to || 'now'}`;
  const tag = clubId || 'all-clubs';
  const tot = clubRows.reduce((s, r) => ({ events: s.events + r.events, registrations: s.registrations + r.registrations, attended: s.attended + r.attended, applications: s.applications + r.applications }), { events: 0, registrations: 0, attended: 0, applications: 0 });

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_170px_170px_auto] lg:items-end">
          <Field label="Club" htmlFor="rp-club">
            <Select id="rp-club" value={clubId} disabled={!!lockClubId} onChange={(e) => setClubId(e.target.value)}>
              {!lockClubId && <option value="">All clubs</option>}
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="From" htmlFor="rp-from">
            <Input id="rp-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To" htmlFor="rp-to">
            <Input id="rp-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() =>
                download(
                  `club-report_${tag}_${period}.csv`,
                  csv([
                    ['Club', 'Category', 'Events', 'Registrations', 'Attended', 'Attendance %', 'Applications', 'Accepted', 'Rejected'],
                    ...clubRows.map((r) => [r.c.name, r.c.category, r.events, r.registrations, r.attended, r.registrations ? Math.round((r.attended / r.registrations) * 100) : 0, r.applications, r.accepted, r.rejected]),
                  ]),
                )
              }
            >
              <Download className="h-4 w-4" /> Clubs CSV
            </Button>
            <Button
              onClick={() =>
                download(
                  `event-report_${tag}_${period}.csv`,
                  csv([
                    ['Event', 'Club', 'Date', 'Status', 'Capacity', 'Registrations', 'Confirmed', 'Attended', 'Waiting list'],
                    ...eventRows.map(({ e, club }) => [e.title, club.name, dateKey(e.start), e.status, e.capacity, e.registrations.length, e.confirmed.length, e.attended.length, e.waitlist.length]),
                  ]),
                )
              }
            >
              <Download className="h-4 w-4" /> Events CSV
            </Button>
          </div>
        </div>
        <p className="mt-3 text-[13px] text-ink-muted">
          {tot.events} events · {tot.registrations} registrations · {tot.attended} attended · {tot.applications} applications in this period. CSV files open directly in Excel.
        </p>
      </Card>

      {!lockClubId && (
        <Card className="overflow-hidden">
          <h3 className="border-b border-line px-5 py-3.5 font-display text-[15px] font-semibold">Per club</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-surface text-left text-[12px] uppercase tracking-wider text-ink-faint">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Club</th>
                  {['Events', 'Registrations', 'Attended', 'Applications', 'Accepted'].map((h) => (
                    <th key={h} className="px-3 py-2.5 text-right font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line tabular-nums">
                {clubRows.map((r) => (
                  <tr key={r.c.id}>
                    <td className="px-5 py-2.5 font-semibold text-ink">{r.c.name}</td>
                    <td className="px-3 py-2.5 text-right">{r.events}</td>
                    <td className="px-3 py-2.5 text-right">{r.registrations}</td>
                    <td className="px-3 py-2.5 text-right">{r.attended}</td>
                    <td className="px-3 py-2.5 text-right">{r.applications}</td>
                    <td className="px-3 py-2.5 text-right">{r.accepted}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        <h3 className="border-b border-line px-5 py-3.5 font-display text-[15px] font-semibold">Per event</h3>
        {eventRows.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink-muted">No events in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-surface text-left text-[12px] uppercase tracking-wider text-ink-faint">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Event</th>
                  <th className="px-3 py-2.5 font-semibold">Club</th>
                  <th className="px-3 py-2.5 font-semibold">Date</th>
                  {['Registered', 'Confirmed', 'Attended', 'Waiting'].map((h) => (
                    <th key={h} className="px-3 py-2.5 text-right font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line tabular-nums">
                {eventRows.map(({ e, club }) => (
                  <tr key={e.id} className={e.status === 'cancelled' ? 'text-ink-faint line-through' : ''}>
                    <td className="px-5 py-2.5 font-semibold">{e.title}</td>
                    <td className="px-3 py-2.5">{club.shortName}</td>
                    <td className="px-3 py-2.5">{formatDate(e.start, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="px-3 py-2.5 text-right">
                      {e.registrations.length}/{e.capacity}
                    </td>
                    <td className="px-3 py-2.5 text-right">{e.confirmed.length}</td>
                    <td className="px-3 py-2.5 text-right">{e.attended.length}</td>
                    <td className="px-3 py-2.5 text-right">{e.waitlist.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
