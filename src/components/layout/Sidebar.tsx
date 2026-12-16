// Account menu shared by the top navbar (desktop) and the mobile drawer.
// (The file keeps its old name so existing imports keep working.)
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Bookmark, ChevronDown, ChevronsUpDown, LogOut, RotateCcw, UserRound, Repeat2 } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Avatar } from '../ui/Display';
import { ConfirmDialog } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { ROLE_LABEL } from '../../lib/permissions';
import { cn } from '../../lib/utils';

/**
 * variant="bar": compact avatar button for the top navbar, menu opens downward on the right.
 * variant="full": wide row with name and role (mobile drawer), menu opens upward.
 */
export function UserMenu({ variant = 'full', onPhoto }: { variant?: 'bar' | 'full'; onPhoto?: boolean }) {
  const { user, logout, demoLogin, resetDemo, data } = useStore();
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  const toast = useToast();

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (!user) return null;
  const demoAccounts = data.users.filter((u) => ['u_student', 'u_clubadmin', 'u_admin'].includes(u.id));
  const go = (to: string) => {
    setOpen(false);
    nav(to);
  };

  return (
    <div ref={ref} className="relative">
      {variant === 'bar' ? (
        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label="Account menu"
          className={cn('flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 transition-colors', onPhoto ? 'text-navy-900 hover:bg-white/30' : 'text-white hover:bg-white/10')}
        >
          <Avatar name={user.name} src={user.avatar} size={34} className={onPhoto ? 'ring-2 ring-white' : 'ring-2 ring-white/25'} />
          <span className="hidden max-w-[120px] truncate text-sm font-semibold 2xl:block">{user.name.split(' ')[0]}</span>
          <ChevronDown className={cn('h-4 w-4', onPhoto ? 'text-navy-900' : 'text-white/70')} />
        </button>
      ) : (
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-white/5">
          <Avatar name={user.name} src={user.avatar} size={36} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-white">{user.name}</span>
            <span className="block truncate text-[12px] text-white/55">{ROLE_LABEL[user.role]}</span>
          </span>
          <ChevronsUpDown className="h-4 w-4 text-white/50" />
        </button>
      )}

      {open && (
        <div
          className={cn(
            'absolute z-50 animate-fade-in overflow-hidden rounded-xl border border-line bg-white py-1.5 text-ink shadow-lift',
            variant === 'bar' ? 'right-0 top-full mt-2 w-72' : 'bottom-full left-0 right-0 mb-2',
          )}
        >
          {variant === 'bar' && (
            <div className="flex items-center gap-3 border-b border-line px-3 pb-2.5 pt-1.5">
              <Avatar name={user.name} src={user.avatar} size={36} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className="truncate text-[12px] text-ink-faint">{ROLE_LABEL[user.role]}</p>
              </div>
            </div>
          )}
          <button className="flex w-full items-center gap-2.5 px-3 py-2 text-sm hover:bg-surface" onClick={() => go('/profile')}>
            <UserRound className="h-4 w-4 text-ink-faint" /> My profile
          </button>
          <button className="flex w-full items-center gap-2.5 px-3 py-2 text-sm hover:bg-surface" onClick={() => go('/saved')}>
            <Bookmark className="h-4 w-4 text-ink-faint" /> Saved posts
          </button>
          <button className="flex w-full items-center gap-2.5 px-3 py-2 text-sm hover:bg-surface" onClick={() => go('/notifications')}>
            <Bell className="h-4 w-4 text-ink-faint" /> Notifications
          </button>
          <div className="my-1 border-t border-line" />
          <p className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Switch demo account</p>
          {demoAccounts.map((u) => (
            <button
              key={u.id}
              disabled={u.id === user.id}
              onClick={async () => {
                setOpen(false);
                if (!(await demoLogin(u.id))) return;
                nav(u.role === 'platform_admin' ? '/admin' : u.role === 'club_admin' ? '/club-admin' : '/');
                toast.info(`Signed in as ${u.name}`, ROLE_LABEL[u.role]);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-surface disabled:opacity-50"
            >
              <Repeat2 className="h-4 w-4 text-ink-faint" />
              <span className="flex-1 truncate">{u.name}</span>
              <span className="text-[11px] text-ink-faint">{ROLE_LABEL[u.role]}</span>
            </button>
          ))}
          <div className="my-1 border-t border-line" />
          {user?.role === 'platform_admin' && (
            <button className="flex w-full items-center gap-2.5 px-3 py-2 text-sm hover:bg-surface" onClick={() => (setOpen(false), setConfirmReset(true))}>
              <RotateCcw className="h-4 w-4 text-ink-faint" /> Reset demo data
            </button>
          )}
          <button
            className="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
            onClick={async () => {
              await logout();
              nav('/login');
            }}
          >
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </div>
      )}
      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={async () => {
          if (!(await resetDemo())) return;
          toast.success('Demo data reset', 'The sample clubs, posts, events and applications are back. Signed-up accounts were kept.');
        }}
        title="Reset demo data?"
        body="This restores the original sample clubs, posts, events and applications, and clears every like, comment, application and registration made since. Accounts people signed up with, and clubs you added, are kept."
        confirmLabel="Reset data"
        danger
      />
    </div>
  );
}
