import {
  Home,
  Compass,
  CalendarDays,
  Users,
  FileText,
  Ticket,
  Bell,
  UserRound,
  Bookmark,
  LayoutDashboard,
  BarChart3,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '../../types';

export interface NavItem {
  to: string;
  label: string;
  /** Shorter label used in the top navbar */
  short?: string;
  icon: LucideIcon;
  badge?: 'notifications' | 'applications';
}

/**
 * main  – links shown in the top navbar (and the mobile drawer)
 * extra – personal pages that live in the account menu on desktop, listed in the drawer on mobile
 * admin – management links for admin roles
 */
export function navFor(role: Role): { main: NavItem[]; extra: NavItem[]; admin: NavItem[] } {
  const main: NavItem[] = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/explore', label: 'Explore Clubs', short: 'Explore', icon: Compass },
    { to: '/events', label: 'Events', icon: CalendarDays },
  ];
  if (role === 'student') {
    main.push(
      { to: '/quiz', label: 'Club Quiz', short: 'Quiz', icon: Sparkles },
      { to: '/my-clubs', label: 'My Clubs', icon: Users },
      { to: '/applications', label: 'My Applications', short: 'Applications', icon: FileText, badge: 'applications' },
      { to: '/my-events', label: 'My Events', icon: Ticket },
    );
  }
  // Club managers don't join clubs or register for events: their Events page lists their own club's events.
  if (role === 'club_admin') {
    main[2] = { to: '/events', label: 'Club Events', short: 'Club Events', icon: CalendarDays };
    main.push({ to: '/applications', label: 'My Applications', short: 'Applications', icon: FileText, badge: 'applications' });
  }
  const extra: NavItem[] = [
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
    { to: '/saved', label: 'Saved Posts', icon: Bookmark },
    { to: '/profile', label: 'My Profile', icon: UserRound },
  ];

  const admin: NavItem[] = [];
  if (role === 'club_admin') admin.push({ to: '/club-admin', label: 'Club Manager Dashboard', short: 'Dashboard', icon: LayoutDashboard }, { to: '/analytics', label: 'Analytics', icon: BarChart3 });
  if (role === 'platform_admin') admin.push({ to: '/admin', label: 'Administrator Dashboard', short: 'Admin', icon: ShieldCheck }, { to: '/analytics', label: 'Analytics', icon: BarChart3 });
  return { main, extra, admin };
}
