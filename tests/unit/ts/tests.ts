/**
 * TypeScript unit tests: functions of the React app that run in the browser (checks shown to the user
 * before anything is sent, role permissions and menus). Run with: npm run test:unit
 */
import { equals, results, unit } from './unit';
import { compactNumber, initials, isMiuEmail, parseStudentEmail, passwordError, studentEmailError } from '../../../src/lib/utils';
import { canManageClub, isStudent, postableClubs } from '../../../src/lib/permissions';
import { navFor } from '../../../src/components/layout/nav';
import { filterEvents } from '../../../src/lib/eventFilters';
import { buildReport, clubCsvRows, toCsv } from '../../../src/lib/reports';
import type { Application, Club, ClubEvent, User } from '../../../src/types';

const user = (role: User['role'], managedClubId?: string) => ({ id: 'u', name: 'Test User', email: 'x@miuegypt.edu.eg', role, managedClubId }) as User;
const club = (id: string) => ({ id }) as Club;
const labels = (role: User['role']) => [...navFor(role).main, ...navFor(role).admin].map((n) => n.label);

console.log('TypeScript unit tests');

unit('UT-24', 'parseStudentEmail', 'SR-01', 'The sign-up form reads the student ID from the e-mail', 'kareem2401469@miuegypt.edu.eg', 'ID 2401469, year 24', () =>
  equals({ name: 'kareem', year: 24, studentId: '2401469' }, parseStudentEmail('kareem2401469@miuegypt.edu.eg')));
unit('UT-25', 'studentEmailError', 'SR-01, NFR-09', 'The sign-up form explains a wrong e-mail before sending it', 'kareem@gmail.com', 'message with the example address', () => {
  const m = studentEmailError('kareem@gmail.com') ?? '';
  if (!m.includes('kareem2401469@miuegypt.edu.eg')) throw new Error(`Unexpected message: ${m}`);
  return m;
});
unit('UT-26', 'studentEmailError', 'SR-01', 'Accepts a valid student e-mail', 'laila2404517@miuegypt.edu.eg', 'null (no error)', () => equals(null, studentEmailError('laila2404517@miuegypt.edu.eg')));
unit('UT-27', 'isMiuEmail', 'SR-01', 'Club-manager logins must be university addresses', 'robotics@miuegypt.edu.eg, robotics@gmail.com', 'true, false', () =>
  equals([true, false], [isMiuEmail('robotics@miuegypt.edu.eg'), isMiuEmail('robotics@gmail.com')]));
unit('UT-28', 'passwordError', 'SR-01, NFR-10', 'Same password rule as the server', 'Ab1 / onlyletters / Manager#123', 'too short / needs a number or symbol / accepted', () =>
  equals(['Use at least 8 characters.', 'Use letters and at least one number or symbol.', undefined], [passwordError('Ab1'), passwordError('onlyletters'), passwordError('Manager#123')]));
unit('UT-29', 'canManageClub', 'SR-03', 'A manager can manage only their own club; the administrator any club', 'manager of acpc → acpc, warsha; admin → warsha', 'true, false, true', () =>
  equals([true, false, true], [canManageClub(user('club_admin', 'acpc'), 'acpc'), canManageClub(user('club_admin', 'acpc'), 'warsha'), canManageClub(user('platform_admin'), 'warsha')]));
unit('UT-30', 'postableClubs', 'SR-03', 'Only a club’s own manager can post for it; students and the administrator cannot', 'manager of acpc, admin, student; clubs acpc and warsha', "['acpc'], [], []", () =>
  equals([['acpc'], [], []], [user('club_admin', 'acpc'), user('platform_admin'), user('student')].map((u) => postableClubs(u, [club('acpc'), club('warsha')]).map((c) => c.id))));
unit('UT-31', 'isStudent', 'SR-02', 'Only students take the quiz, apply and register', 'student, club_admin, platform_admin', 'true, false, false', () =>
  equals([true, false, false], [isStudent(user('student')), isStudent(user('club_admin')), isStudent(user('platform_admin'))]));
unit('UT-32', 'navFor', 'SR-02', 'The student menu has the quiz, My Clubs, My Applications and My Events', "role 'student'", 'Club Quiz, My Clubs, My Applications, My Events present; no dashboards', () => {
  const l = labels('student');
  if (!['Club Quiz', 'My Clubs', 'My Applications', 'My Events'].every((x) => l.includes(x)) || l.some((x) => x.includes('Dashboard'))) throw new Error(l.join(', '));
  return l.join(', ');
});
unit('UT-33', 'navFor', 'SR-02', 'The club-manager menu has Club Events and the dashboard, but no student pages', "role 'club_admin'", 'Club Events + Club Manager Dashboard; no quiz, My Clubs, My Applications or My Events', () => {
  const l = labels('club_admin');
  if (!l.includes('Club Events') || !l.includes('Club Manager Dashboard') || ['Club Quiz', 'My Clubs', 'My Applications', 'My Events'].some((x) => l.includes(x))) throw new Error(l.join(', '));
  return l.join(', ');
});
unit('UT-34', 'navFor', 'SR-02', 'The administrator menu has the Administrator Dashboard and no student pages', "role 'platform_admin'", 'Administrator Dashboard; no quiz or My pages', () => {
  const l = labels('platform_admin');
  if (!l.includes('Administrator Dashboard') || l.some((x) => x === 'Club Quiz' || x.startsWith('My '))) throw new Error(l.join(', '));
  return l.join(', ');
});
unit('UT-35', 'compactNumber / initials', 'NFR-09', 'Numbers and names are shown in a short, readable form', '1500, 980; "Laila Ibrahim"', '1.5K, 980; LI', () =>
  equals(['1.5K', '980', 'LI'], [compactNumber(1500), compactNumber(980), initials('Laila Ibrahim')]));

const day = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
const ev = (id: string, clubId: string, d: number, extra: Partial<ClubEvent> = {}) =>
  ({ id, clubId, title: `Event ${id}`, summary: 'A test event', location: 'Hall A', type: 'Workshop', start: day(d), end: day(d), capacity: 2, registrations: [], attended: [], confirmed: [], waitlist: [], registrationDeadline: day(d), status: 'active', approval: 'approved', ...extra }) as unknown as ClubEvent;
const events = [ev('a', 'acpc', 2), ev('b', 'warsha', 3, { type: 'Concert', registrations: ['x', 'y'] } as Partial<ClubEvent>), ev('c', 'acpc', 20, { location: 'Main Theatre' })];
const all = { tab: 'upcoming' as const, club: '', from: '', to: '', availableOnly: false, q: '' };
const dateOnly = (d: number) => day(d).slice(0, 10);

unit('UT-36', 'filterEvents', 'SR-05', 'Search events by club', "club 'acpc'", 'events a and c', () => equals(['a', 'c'], filterEvents(events, { ...all, club: 'acpc' }).map((e) => e.id)));
unit('UT-37', 'filterEvents', 'SR-05', 'Search events by date range', 'from today to today + 5 days', 'events a and b', () => equals(['a', 'b'], filterEvents(events, { ...all, from: dateOnly(0), to: dateOnly(5) }).map((e) => e.id)));
unit('UT-38', 'filterEvents', 'SR-05', 'Search events by category (event type) and by text', "tab 'Concert'; text 'theatre'", "['b'] and ['c']", () =>
  equals([['b'], ['c']], [filterEvents(events, { ...all, tab: 'Concert' }).map((e) => e.id), filterEvents(events, { ...all, q: 'theatre' }).map((e) => e.id)]));
unit('UT-39', 'filterEvents', 'SR-08', '“Only with free spots” hides full events', 'event b is full (2 of 2)', 'events a and c', () => equals(['a', 'c'], filterEvents(events, { ...all, availableOnly: true }).map((e) => e.id)));
unit('UT-40', 'buildReport', 'SR-23, SR-24', 'Counts events, registrations, attendance and applications per club, filtered by club and dates', 'club acpc; 2 events (3 registrations, 2 attended); 2 applications, 1 accepted', 'events 2, registrations 3, attended 2, applications 2, accepted 1', () => {
  const evs = [ev('a', 'acpc', 2, { registrations: ['x', 'y'], attended: ['x'] } as Partial<ClubEvent>), ev('c', 'acpc', 4, { registrations: ['z'], attended: ['z'] } as Partial<ClubEvent>), ev('b', 'warsha', 3)];
  const apps = [{ clubId: 'acpc', submittedAt: day(1), status: 'accepted' }, { clubId: 'acpc', submittedAt: day(1), status: 'submitted' }, { clubId: 'warsha', submittedAt: day(1), status: 'accepted' }] as Application[];
  const r = buildReport({ clubs: [{ id: 'acpc', name: 'ACPC', category: 'Technology' } as Club, { id: 'warsha', name: 'El-Warsha', category: 'Art & Design' } as Club], events: evs, applications: apps, clubId: 'acpc', from: dateOnly(0), to: dateOnly(10) });
  const row = r.clubRows[0];
  return equals({ rows: 1, events: 2, registrations: 3, attended: 2, applications: 2, accepted: 1 }, { rows: r.clubRows.length, events: row.events, registrations: row.registrations, attended: row.attended, applications: row.applications, accepted: row.accepted });
});
unit('UT-41', 'toCsv / clubCsvRows', 'SR-24', 'The downloaded report is valid CSV (quotes escaped) with the attendance percentage', 'club named Theatre "MIU", 4 registrations, 3 attended', 'quotes doubled in the name; attendance 75 %', () => {
  const text = toCsv(clubCsvRows([{ c: { name: 'Theatre "MIU"', category: 'Art & Design' } as Club, events: 1, registrations: 4, attended: 3, applications: 0, accepted: 0, rejected: 0 }]));
  if (!text.startsWith('"Club","Category"') || !text.includes('"Theatre ""MIU"""') || !text.includes('"75"')) throw new Error(text);
  return text.split('\n')[1];
});

const failed = results.filter((r) => r.status !== 'Pass').length;
console.log(`\nTypeScript unit tests: ${results.length - failed} passed, ${failed} failed`);
export { results, failed };
