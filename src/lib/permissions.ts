import type { Club, Role, User } from '../types';

/**
 * UI-level permission checks: they only decide which buttons the interface shows.
 * The real checks run on the PHP server (backend/src/Security/Auth.php) for every request.
 */
export const isPlatformAdmin = (u?: User | null) => u?.role === 'platform_admin';
export const isClubAdmin = (u?: User | null) => u?.role === 'club_admin';
/** Applying, the quiz and event registration are for students only. */
export const isStudent = (u?: User | null) => u?.role === 'student';

export function canManageClub(u: User | null | undefined, clubId: string) {
  if (!u) return false;
  if (u.role === 'platform_admin') return true;
  return u.role === 'club_admin' && u.managedClubId === clubId;
}

/** Clubs whose content the user may post on behalf of. Only a club's own manager posts; the administrator doesn't. */
export function postableClubs(u: User | null | undefined, clubs: Club[]) {
  if (!u) return [];
  if (u.role === 'club_admin') return clubs.filter((c) => c.id === u.managedClubId);
  return [];
}

export const ROLE_LABEL: Record<Role, string> = {
  student: 'Student',
  club_admin: 'Club Manager',
  platform_admin: 'Administrator',
};
