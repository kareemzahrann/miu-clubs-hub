import { NavLink } from 'react-router-dom';
import { Home, Compass, CalendarDays, FileText, UserRound, ShieldCheck, LayoutDashboard } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { cn } from '../../lib/utils';

export function MobileTabBar() {
  const { user } = useStore();
  if (!user) return null;
  const middle =
    user.role === 'platform_admin'
      ? { to: '/admin', label: 'Admin', icon: ShieldCheck }
      : user.role === 'club_admin'
        ? { to: '/club-admin', label: 'My Club', icon: LayoutDashboard }
        : { to: '/applications', label: 'Applications', icon: FileText };
  const items = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/explore', label: 'Clubs', icon: Compass },
    middle,
    { to: '/events', label: 'Events', icon: CalendarDays },
    { to: '/profile', label: 'Profile', icon: UserRound },
  ];
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur lg:hidden">
      <div className="grid grid-cols-5">
        {items.map((i) => (
          <NavLink
            key={i.to}
            to={i.to}
            end={i.to === '/'}
            className={({ isActive }) => cn('flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold', isActive ? 'text-royal-600' : 'text-ink-faint')}
          >
            <i.icon className="h-5 w-5" />
            {i.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
