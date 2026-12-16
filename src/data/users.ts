import type { User } from '../types';
import { fromNow } from '../lib/utils';

export const DEMO_PASSWORD = 'Demo@1234';

type SeedUser = Omit<User, 'password' | 'activated' | 'emailNotifications'> & Partial<Pick<User, 'activated' | 'emailNotifications'>>;

/** Passwords are stored only as hashes (NFR-05). */
// Passwords are hashed on the server (bcrypt) when the demo data is loaded; every demo account uses DEMO_PASSWORD.
const withAuth = (u: SeedUser): User => ({ activated: true, emailNotifications: true, ...u });

/**
 * SR-02: club managers and the administrator have ready-made accounts (no sign-up).
 * One manager account per SRS club.
 */
const MANAGERS: { id: string; club: string; name: string; email: string }[] = [
  { id: 'u_clubadmin', club: 'acpc', name: 'Youssef Hamdy', email: 'acpc@miuegypt.edu.eg' },
  { id: 'u_mgr_utopia', club: 'utopia', name: 'Nour Abdelrahman', email: 'utopia@miuegypt.edu.eg' },
  { id: 'u_mgr_theatre', club: 'theatre', name: 'Yassin Fahmy', email: 'theatre@miuegypt.edu.eg' },
  { id: 'u_mgr_warsha', club: 'warsha', name: 'Farida Mostafa', email: 'warsha@miuegypt.edu.eg' },
  { id: 'u_mgr_tuners', club: 'tuners', name: 'Jana Hesham', email: 'tuners@miuegypt.edu.eg' },
];

export const MANAGER_ACCOUNTS = MANAGERS;

export const seedUsers = (): User[] =>
  (
  [
    {
      id: 'u_student',
      name: 'Laila Ibrahim',
      // Student e-mail = name + 7-digit student ID (2-digit entry year + 5 digits).
      email: 'laila2404517@miuegypt.edu.eg',
      studentId: '2404517',
      faculty: 'Computer Science',
      year: 'Junior (Year 3)',
      role: 'student' as const,
      bio: 'CS junior who likes building small web apps and photographing campus events. Looking for a technical team to grow with.',
      skills: ['React', 'TypeScript', 'Photography', 'Public speaking'],
      interests: ['Technology', 'Art & Design', 'Community Service'],
      joinedAt: fromNow(-400),
      status: 'active' as const,
    },
    ...MANAGERS.map((m) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      studentId: `CLUB-${m.club.toUpperCase()}`,
      faculty: 'Club account',
      year: 'Club Manager',
      role: 'club_admin' as const,
      managedClubId: m.club,
      bio: '',
      skills: [],
      interests: [],
      joinedAt: fromNow(-900),
      status: 'active' as const,
    })),
    {
      id: 'u_admin',
      name: 'Dr. Rania Saleh',
      email: 'student.activities@miuegypt.edu.eg',
      studentId: 'STAFF-0042',
      faculty: 'Student Activities Office',
      year: 'Staff',
      role: 'platform_admin' as const,
      bio: 'Student Activities Office coordinator.',
      skills: [],
      interests: [],
      joinedAt: fromNow(-1500),
      status: 'active' as const,
    },
  ] as SeedUser[]
  ).map(withAuth);

const FIRST = ['Omar', 'Mariam', 'Hassan', 'Nadine', 'Kareem', 'Farah', 'Mostafa', 'Habiba', 'Seif', 'Rawan', 'Ziad', 'Menna', 'Adham', 'Jana', 'Yehia', 'Salma', 'Marwan', 'Lina', 'Tamer', 'Reem', 'Amr', 'Nour', 'Khaled', 'Dalia'];
const LAST = ['Fouad', 'Ashour', 'Hegazy', 'Mansour', 'El-Masry', 'Abdelaziz', 'Shawky', 'Rizk', 'Nassar', 'Badawi', 'Saber', 'Gaber'];
const FAC = ['Computer Science', 'Engineering', 'Business Administration', 'Mass Communication', 'Pharmacy', 'Dentistry'];
const YRS = ['Freshman (Year 1)', 'Sophomore (Year 2)', 'Junior (Year 3)', 'Senior (Year 4)'];
/** Entry year (2 digits) for each academic year in 2026/27: Year 1 joined in 2026, Year 4 in 2023. */
const ENTRY = [26, 25, 24, 23];

/** Background students used to make applications, registrations, and admin tables realistic. */
export const seedRoster = (): User[] =>
  FIRST.map((f, i) => {
    const l = LAST[(i * 5) % LAST.length];
    const studentId = `${ENTRY[i % ENTRY.length]}${String(3000 + i * 37).padStart(5, '0')}`;
    return withAuth({
      id: `s_${100 + i}`,
      name: `${f} ${l}`,
      email: `${f.toLowerCase()}${studentId}@miuegypt.edu.eg`,
      studentId,
      faculty: FAC[i % FAC.length],
      year: YRS[i % YRS.length],
      role: 'student',
      bio: '',
      skills: [],
      interests: [],
      joinedAt: fromNow(-30 - i * 11),
      status: i === 17 ? 'suspended' : 'active',
    });
  });
