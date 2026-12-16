import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useStore } from '../../store/AppStore';
import { TopBar } from './TopBar';
import { MobileTabBar } from './MobileTabBar';
import type { Role } from '../../types';
import { EmptyState } from '../ui/Display';
import { ShieldAlert } from 'lucide-react';
import { ButtonLink } from '../ui/Button';

export function AppLayout() {
  const { user } = useStore();
  const loc = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);

  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-white">
      <TopBar />
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
        <Outlet />
      </main>
      <MobileTabBar />
    </div>
  );
}

/** Hides a page from roles that shouldn't see it. UI-only; not a security boundary. */
export function RoleGate({ roles, children }: { roles: Role[]; children: JSX.Element }) {
  const { user } = useStore();
  if (!user || !roles.includes(user.role))
    return (
      <EmptyState
        icon={ShieldAlert}
        title="You don’t have access to this page"
        body={
          roles.length === 1 && roles[0] === 'student'
            ? 'This page is for students. Club managers and the administrator use their dashboard instead.'
            : 'This area is for club or platform administrators. Switch to a demo admin account from your account menu at the top right.'
        }
        action={<ButtonLink to="/">Back to Home</ButtonLink>}
      />
    );
  return children;
}
