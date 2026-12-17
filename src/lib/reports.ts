import type { Application, Club, ClubEvent } from '../types';
import { dateKey } from './utils';

/** SR-23: participation per club and per event, for a club (or all clubs) and a date range (SR-24). */
export function buildReport(input: { clubs: Club[]; events: ClubEvent[]; applications: Application[]; clubId: string; from: string; to: string }) {
  const { clubs, events, applications, clubId, from, to } = input;
  const inRange = (iso: string) => (!from || dateKey(iso) >= from) && (!to || dateKey(iso) <= to);
  const scope = clubs.filter((c) => !clubId || c.id === clubId);
  const eventRows = events
    .filter((e) => scope.some((c) => c.id === e.clubId) && inRange(e.start))
    .sort((a, b) => +new Date(a.start) - +new Date(b.start))
    .map((e) => ({ e, club: scope.find((c) => c.id === e.clubId)! }));
  const clubRows = scope.map((c) => {
    const ev = eventRows.filter((r) => r.e.clubId === c.id).map((r) => r.e);
    const ap = applications.filter((a) => a.clubId === c.id && inRange(a.submittedAt));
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
}

/** SR-24: rows as CSV text that opens in Excel (every value quoted, quotes doubled). */
export const toCsv = (rows: (string | number)[][]) => rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');

/** The rows of the "Clubs CSV" download. */
export const clubCsvRows = (clubRows: ReturnType<typeof buildReport>['clubRows']) => [
  ['Club', 'Category', 'Events', 'Registrations', 'Attended', 'Attendance %', 'Applications', 'Accepted', 'Rejected'],
  ...clubRows.map((r) => [r.c.name, r.c.category, r.events, r.registrations, r.attended, r.registrations ? Math.round((r.attended / r.registrations) * 100) : 0, r.applications, r.accepted, r.rejected]),
];

/** The rows of the "Events CSV" download. */
export const eventCsvRows = (eventRows: ReturnType<typeof buildReport>['eventRows']) => [
  ['Event', 'Club', 'Date', 'Status', 'Capacity', 'Registrations', 'Confirmed', 'Attended', 'Waiting list'],
  ...eventRows.map(({ e, club }) => [e.title, club.name, dateKey(e.start), e.status, e.capacity, e.registrations.length, e.confirmed.length, e.attended.length, e.waitlist.length]),
];
