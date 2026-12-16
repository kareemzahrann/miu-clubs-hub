import type { AppNotification, Application, ApplicationStatus, InterviewSlot, Membership, User } from '../types';
import { dateKey, fromNow, hoursAgo } from '../lib/utils';

type SeedApp = Omit<Application, 'history' | 'updatedAt' | 'motivation' | 'experience' | 'availability'> &
  Partial<Pick<Application, 'history' | 'updatedAt' | 'motivation' | 'experience' | 'availability'>>;

function app(p: SeedApp): Application {
  const flow: ApplicationStatus[] = ['submitted', 'under_review', 'interview_scheduled', 'accepted'];
  const history: Application['history'] =
    p.history ??
    (p.status === 'rejected'
      ? [
          { status: 'submitted', at: p.submittedAt },
          { status: 'rejected', at: p.updatedAt ?? p.submittedAt },
        ]
      : flow.slice(0, Math.max(1, flow.indexOf(p.status) + 1)).map((s, i, arr) => ({ status: s, at: i === arr.length - 1 ? (p.updatedAt ?? p.submittedAt) : p.submittedAt })));
  if (p.status === 'shortlisted' && !p.history) history.push({ status: 'shortlisted', at: p.updatedAt ?? p.submittedAt });
  return { motivation: '', experience: '', availability: [], ...p, history, updatedAt: p.updatedAt ?? p.submittedAt };
}

const IV_CONTACT = { contactPerson: 'Mariam Tarek (Head of Training)', contactEmail: 'acpc@miuegypt.edu.eg' };

/** SR-15: interview times created by clubs. One ACPC slot is already booked by Laila. */
export function seedSlots(): InterviewSlot[] {
  const acpcDay = dateKey(fromNow(2));
  const acpc: InterviewSlot[] = ['13:00', '13:30', '14:00', '14:30', '15:00', '15:30'].map((t, i) => ({
    id: `slot_acpc_${i}`,
    clubId: 'acpc',
    date: acpcDay,
    startTime: t,
    durationMin: 25,
    mode: i % 2 ? 'in_person' : 'online',
    location: i % 2 ? 'CS Lab 2, Building C' : 'Google Meet',
    meetingLink: i % 2 ? undefined : 'https://meet.google.com/',
    instructions: 'Be ready to solve one short problem out loud and talk about how you practise.',
    ...IV_CONTACT,
    bookedBy: t === '14:30' ? 'a_laila_acpc' : t === '13:00' ? 'a_acpc_s_109' : undefined,
  }));
  const warshaDay = dateKey(fromNow(4));
  const warsha: InterviewSlot[] = ['12:00', '12:20', '12:40', '13:00'].map((t, i) => ({
    id: `slot_warsha_${i}`,
    clubId: 'warsha',
    date: warshaDay,
    startTime: t,
    durationMin: 20,
    mode: 'in_person',
    location: 'Art Studio, Building B',
    instructions: 'Bring any sketchbook or photos of your work if you have them. No preparation needed.',
    contactPerson: 'Omar Galal (Workshops Lead)',
    contactEmail: 'warsha@miuegypt.edu.eg',
  }));
  return [...acpc, ...warsha];
}

export function seedApplications(roster: User[]): Application[] {
  const laila = {
    userId: 'u_student',
    name: 'Laila Ibrahim',
    email: 'laila2404517@miuegypt.edu.eg',
    studentId: '2404517',
    faculty: 'Computer Science',
    year: 'Junior (Year 3)',
  };
  const acpcSlot = seedSlots().find((s) => s.bookedBy === 'a_laila_acpc')!;

  const list: Application[] = [
    // Booked interview (shows on the dashboard with a countdown)
    app({
      id: 'a_laila_acpc',
      clubId: 'acpc',
      ...laila,
      department: 'Trainee',
      answers: { why: 'I want to train for the ECPC with a team and get better at algorithms.', lang: 'C++', solved: '140', handle: 'laila_codes', start: '2022-09-01' },
      status: 'interview_scheduled',
      submittedAt: fromNow(-8, 18, 20),
      updatedAt: fromNow(-1, 11, 0),
      invitedAt: fromNow(-2, 10, 0),
      slotId: acpcSlot.id,
      interview: {
        date: acpcSlot.date,
        startTime: acpcSlot.startTime,
        mode: acpcSlot.mode,
        location: acpcSlot.location,
        meetingLink: acpcSlot.meetingLink,
        instructions: acpcSlot.instructions,
        contactPerson: acpcSlot.contactPerson,
        contactEmail: acpcSlot.contactEmail,
      },
    }),
    // Invited, needs to book a time (SR-15)
    app({
      id: 'a_laila_warsha',
      clubId: 'warsha',
      ...laila,
      department: 'Painting & Drawing',
      answers: { why: 'I sketch campus scenes and want to learn watercolour properly.', level: 'Some practice' },
      status: 'interview_scheduled',
      submittedAt: fromNow(-6, 15, 40),
      updatedAt: fromNow(0, 9, 30),
      invitedAt: fromNow(0, 9, 30),
    }),
    // Just submitted
    app({
      id: 'a_laila_tuners',
      clubId: 'tuners',
      ...laila,
      department: 'Vocals',
      answers: { part: 'Sing', years: '3' },
      status: 'submitted',
      submittedAt: fromNow(-1, 21, 5),
    }),
    // Decided
    app({
      id: 'a_laila_theatre',
      clubId: 'theatre',
      ...laila,
      department: 'Lighting & Sound',
      answers: { why: 'I love theatre but prefer working backstage. I want to learn lighting and sound.', role: 'Backstage' },
      status: 'accepted',
      submittedAt: fromNow(-30, 12, 0),
      updatedAt: fromNow(-21, 12, 0),
      interviewScore: 8,
      decisionNote: 'Great attitude and a real interest in the technical side.',
    }),
  ];

  // ACPC review queue for the demo club manager.
  const positions = ['Trainee', 'Trainee', 'Problem Setter', 'Media & Events'];
  const statuses: ApplicationStatus[] = ['submitted', 'submitted', 'under_review', 'interview_scheduled', 'under_review', 'accepted', 'rejected', 'shortlisted', 'submitted'];
  statuses.forEach((status, i) => {
    const s = roster[i * 2 + 1];
    const id = `a_acpc_${s.id}`;
    const booked = seedSlots().find((x) => x.bookedBy === id);
    list.push(
      app({
        id,
        clubId: 'acpc',
        userId: s.id,
        name: s.name,
        email: s.email,
        studentId: s.studentId,
        faculty: s.faculty,
        year: s.year,
        department: positions[i % positions.length],
        answers: {
          why: i % 2 ? 'I loved the problem-solving in my data structures course and want to compete.' : 'I want to get better at algorithms and join an ECPC team.',
          lang: ['C++', 'Python', 'Java'][i % 3],
          solved: String(20 + i * 35),
          handle: i % 3 ? `${s.name.split(' ')[0].toLowerCase()}_${i}` : '',
        },
        status,
        submittedAt: fromNow(-(i + 1), 10 + i, 15),
        updatedAt: fromNow(-Math.max(0, i - 1), 12, 0),
        invitedAt: status === 'interview_scheduled' ? fromNow(-1, 12, 0) : undefined,
        slotId: booked?.id,
        interview: booked
          ? { date: booked.date, startTime: booked.startTime, mode: booked.mode, location: booked.location, meetingLink: booked.meetingLink, instructions: booked.instructions, contactPerson: booked.contactPerson, contactEmail: booked.contactEmail }
          : undefined,
        interviewScore: status === 'accepted' ? 9 : status === 'rejected' ? 4 : undefined,
      }),
    );
  });

  // A few applications to other clubs for the reports.
  ['utopia', 'theatre', 'tuners', 'warsha'].forEach((clubId, ci) => {
    for (let k = 0; k < 3; k++) {
      const s = roster[(ci * 3 + k + 4) % roster.length];
      const st: ApplicationStatus = (['submitted', 'under_review', 'accepted'] as const)[k];
      list.push(
        app({
          id: `a_${clubId}_${s.id}`,
          clubId,
          userId: s.id,
          name: s.name,
          email: s.email,
          studentId: s.studentId,
          faculty: s.faculty,
          year: s.year,
          department: 'General',
          answers: { why: 'I love what the club does and want to be part of it.' },
          status: st,
          submittedAt: fromNow(-(k + ci + 2)),
          interviewScore: st === 'accepted' ? 7 : undefined,
        }),
      );
    }
  });

  return list;
}

/**
 * Memberships: everyone whose application was accepted is a member of that club, plus sample
 * students who joined earlier. A club's member count is the number of its memberships.
 * Students with an open or rejected application to a club are not members of it.
 */
export function seedMemberships(roster: User[], applications: Application[]): Membership[] {
  const out: Membership[] = [];
  const has = (u: string, c: string) => out.some((m) => m.userId === u && m.clubId === c);
  for (const a of applications) {
    if (a.status === 'accepted' && !has(a.userId, a.clubId)) out.push({ userId: a.userId, clubId: a.clubId, joinedAt: a.updatedAt, department: a.department });
  }
  const clubs = ['utopia', 'theatre', 'warsha', 'acpc', 'tuners'];
  const applied = (u: string, c: string) => applications.some((a) => a.userId === u && a.clubId === c);
  roster.forEach((s, i) => {
    const picks = [clubs[i % 5], ...(i % 3 === 0 ? [clubs[(i + 2) % 5]] : [])];
    for (const c of picks) {
      if (!has(s.id, c) && !applied(s.id, c)) out.push({ userId: s.id, clubId: c, joinedAt: fromNow(-(60 + i * 9)), department: 'General' });
    }
  });
  return out;
}

export const seedNotifications = (): AppNotification[] => [
  {
    id: 'n1',
    userId: 'u_student',
    kind: 'interview',
    title: 'El-Warsha invited you to an interview',
    body: 'Choose a free interview time for your Painting & Drawing application.',
    link: '/applications',
    createdAt: hoursAgo(6),
    read: false,
    emailed: true,
  },
  {
    id: 'n2',
    userId: 'u_student',
    kind: 'interview',
    title: 'Interview booked with ACPC Club MIU',
    body: 'Your Trainee interview time is confirmed.',
    link: '/applications',
    createdAt: hoursAgo(25),
    read: false,
    emailed: true,
  },
  {
    id: 'n3',
    userId: 'u_student',
    kind: 'application',
    title: 'Application received by Tuners',
    body: 'Your Vocals application was submitted. Its status is Submitted.',
    link: '/applications',
    createdAt: hoursAgo(20),
    read: true,
    emailed: true,
  },
  {
    id: 'n4',
    userId: 'u_student',
    kind: 'post',
    title: 'New announcement from MIU Theatre',
    body: 'Rehearsals for the autumn play are in full swing.',
    link: '/clubs/theatre',
    createdAt: hoursAgo(5),
    read: true,
  },
  {
    id: 'n6',
    userId: 'u_clubadmin',
    kind: 'application',
    title: 'New applications to review',
    body: 'Students applied to ACPC Club MIU.',
    link: '/club-admin?tab=applications',
    createdAt: hoursAgo(6),
    read: false,
    emailed: true,
  },
  {
    id: 'n8',
    userId: 'u_admin',
    kind: 'system',
    title: 'Weekly participation report ready',
    body: 'Registrations and applications for the five clubs are up to date.',
    link: '/admin?tab=reports',
    createdAt: hoursAgo(10),
    read: false,
  },
];
