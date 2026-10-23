import { Bell, CalendarCheck, FileText, Mail, Megaphone, Sparkles, Video } from 'lucide-react';
import type { AppNotification, NotificationKind } from '../../types';
import { cn, timeAgo } from '../../lib/utils';

const ICON: Record<NotificationKind, typeof Bell> = {
  application: FileText,
  interview: Video,
  post: Megaphone,
  event: CalendarCheck,
  recruitment: Sparkles,
  system: Bell,
};

const TONE: Record<NotificationKind, string> = {
  application: 'bg-royal-50 text-royal-600',
  interview: 'bg-gold-50 text-gold-600',
  post: 'bg-violet-50 text-violet-600',
  event: 'bg-emerald-50 text-emerald-600',
  recruitment: 'bg-gold-50 text-gold-600',
  system: 'bg-surface text-ink-muted',
};

export function NotificationIcon({ kind }: { kind: NotificationKind }) {
  const I = ICON[kind];
  return (
    <span className={cn('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full', TONE[kind])}>
      <I className="h-4 w-4" />
    </span>
  );
}

export function NotificationRow({ n, onOpen, compact, className }: { n: AppNotification; onOpen: () => void; compact?: boolean; className?: string }) {
  return (
    <button onClick={onOpen} className={cn('flex w-full items-start gap-3 text-left transition-colors hover:bg-surface', compact ? 'px-4 py-3' : 'px-5 py-4', !n.read && 'bg-royal-50/40', className)}>
      <NotificationIcon kind={n.kind} />
      <span className="min-w-0 flex-1">
        <span className={cn('block text-sm', n.read ? 'font-medium text-ink' : 'font-semibold text-ink')}>{n.title}</span>
        <span className={cn('mt-0.5 block text-[13px] text-ink-muted', compact && 'line-clamp-2')}>{n.body}</span>
        <span className="mt-1 flex items-center gap-2 text-[12px] text-ink-faint">
          {timeAgo(n.createdAt)}
          {n.emailed && !compact && (
            <span className="inline-flex items-center gap-1" title="A copy was sent by e-mail">
              <Mail className="h-3 w-3" /> Also e-mailed
            </span>
          )}
        </span>
      </span>
      {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-royal-600" aria-label="Unread" />}
    </button>
  );
}
