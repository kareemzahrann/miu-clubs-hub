import type { Club, Role, User } from '../types';

/**
 * UI-level permission checks for the demo.
 * These only decide what the interface shows. They are NOT security: anyone can
 * edit localStorage. A production build must enforce every rule on the server.
 */
export const isPlatformAdmin = (u?: User | null) => u?.role === 'platform_admin';
export const isClubAdmin = (u?: User | null) => u?.role === 'club_admin';

export function canManageClub(u: User | null | undefined, clubId: string) {
  if (!u) return false;
  if (u.role === 'platform_admin') return true;
  return u.role === 'club_admin' && u.managedClubId === clubId;
}

/** Clubs whose content the user may post on behalf of. */
export function postableClubs(u: User | null | undefined, clubs: Club[]) {
  if (!u) return [];
  if (u.role === 'platform_admin') return clubs.filter((c) => c.approval === 'approved');
  if (u.role === 'club_admin') return clubs.filter((c) => c.id === u.managedClubId);
  return [];
}

export const ROLE_LABEL: Record<Role, string> = {
  student: 'Student',
  club_admin: 'Club Manager',
  platform_admin: 'Administrator',
};
