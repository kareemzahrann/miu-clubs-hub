import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BellOff, CheckCheck, Mail, MailOpen, Trash2 } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useSelectors } from '../hooks/useSelectors';
import { NotificationRow } from '../components/notifications/NotificationItem';
import { Card, EmptyState, PageHeader, Tabs } from '../components/ui/Display';
import { Button } from '../components/ui/Button';
import type { NotificationKind } from '../types';

type Filter = 'all' | 'unread' | NotificationKind;

export function NotificationsPage() {
  const { markRead, markUnread, markAllRead, deleteNotification, user, demoMode, mailEnabled } = useStore();
  const { myNotifications, unreadCount } = useSelectors();
  const nav = useNavigate();
  const [filter, setFilter] = useState<Filter>('all');
  const list = myNotifications.filter((n) => (filter === 'all' ? true : filter === 'unread' ? !n.read : n.kind === filter));

  const today = new Date().toDateString();
  const groups = [
    { label: 'Today', items: list.filter((n) => new Date(n.createdAt).toDateString() === today) },
    { label: 'Earlier', items: list.filter((n) => new Date(n.createdAt).toDateString() !== today) },
  ].filter((g) => g.items.length);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications"
        subtitle={unreadCount ? `You have ${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}.` : 'You’re all caught up.'}
        action={
          <Button variant="secondary" onClick={markAllRead} disabled={!unreadCount}>
            <CheckCheck className="h-4 w-4" /> Mark all as read
          </Button>
        }
      />
      <Tabs<Filter>
        className="mb-5"
        value={filter}
        onChange={setFilter}
        tabs={[
          { id: 'all', label: 'All', count: myNotifications.length },
          { id: 'unread', label: 'Unread', count: unreadCount },
          { id: 'application', label: 'Applications' },
          { id: 'interview', label: 'Interviews' },
          { id: 'event', label: 'Events' },
          { id: 'post', label: 'Club posts' },
        ]}
      />
      {user && (
        <p className="mb-4 text-[13px] text-ink-muted">
          {user.emailNotifications ? 'Copies are also sent to your university e-mail. ' : 'E-mail copies are off. '}
          <Link to="/profile" className="font-semibold text-royal-600 hover:underline">
            Change in profile
          </Link>
          {demoMode && (!mailEnabled || user.demoAccount) && (
            <>
              {' · '}
              <Link to={`/inbox?to=${encodeURIComponent(user.email)}`} className="font-semibold text-royal-600 hover:underline">
                Open demo inbox
              </Link>
            </>
          )}
        </p>
      )}
      {groups.length === 0 ? (
        <EmptyState icon={BellOff} title="No notifications here" body="Application updates, interview invites, and event reminders will appear here." />
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.label}>
              <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-faint">{g.label}</h2>
              <Card className="divide-y divide-line overflow-hidden">
                {g.items.map((n) => (
                  <div key={n.id} className="group relative">
                    <NotificationRow
                      n={n}
                      className="pr-24 sm:pr-5"
                      onOpen={() => {
                        markRead(n.id);
                        nav(n.link);
                      }}
                    />
                    <div className="absolute right-3 top-3 flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                      <button
                        onClick={() => (n.read ? markUnread(n.id) : markRead(n.id))}
                        aria-label={n.read ? 'Mark as unread' : 'Mark as read'}
                        title={n.read ? 'Mark as unread' : 'Mark as read'}
                        className="rounded-lg bg-white p-1.5 text-ink-faint shadow-card ring-1 ring-line hover:text-ink"
                      >
                        {n.read ? <Mail className="h-4 w-4" /> : <MailOpen className="h-4 w-4" />}
                      </button>
                      <button onClick={() => deleteNotification(n.id)} aria-label="Delete notification" title="Delete" className="rounded-lg bg-white p-1.5 text-ink-faint shadow-card ring-1 ring-line hover:text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </Card>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
