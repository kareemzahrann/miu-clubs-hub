import { Link } from 'react-router-dom';
import { Ban, Pencil, Users } from 'lucide-react';
import type { ClubEvent } from '../../types';
import { Badge, Card } from '../ui/Display';
import { Button } from '../ui/Button';
import { formatDate, formatTime } from '../../lib/utils';
import type { ClubAdminTab } from './tabs';

/** Club Manager Dashboard, Events tab: the club's events with participants, edit and cancel (SR-06, SR-10). */
export function EventsTab({ events, setPartEvent, setTab, setEventEditor, setCancelling }: {
  events: ClubEvent[];
  setPartEvent: (id: string) => void;
  setTab: (t: ClubAdminTab) => void;
  setEventEditor: (s: { open: boolean; event?: ClubEvent }) => void;
  setCancelling: (e: ClubEvent) => void;
}) {
  return (
  <div className="space-y-3">
    {events.map((e) => {
      const ended = new Date(e.end) < new Date();
      return (
        <Card key={e.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{e.type}</Badge>
              {e.status === 'cancelled' ? <Badge tone="red">Cancelled</Badge> : ended ? <Badge>Ended</Badge> : <Badge tone="green">Published</Badge>}
              {e.waitlist.length > 0 && <Badge tone="gold">{e.waitlist.length} waiting</Badge>}
            </div>
            <Link to={`/events/${e.id}`} className="mt-1.5 block font-semibold text-ink hover:text-royal-700">
              {e.title}
            </Link>
            <p className="text-[13px] text-ink-muted">
              {formatDate(e.start)} · {formatTime(e.start)} · {e.location}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm tabular-nums sm:gap-4">
            <div className="text-right">
              <p className="font-semibold text-ink">
                {e.registrations.length}/{e.capacity}
              </p>
              <p className="text-[12px] text-ink-faint">registered</p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => (setPartEvent(e.id), setTab('participants'))}>
              <Users className="h-4 w-4" /> Participants
            </Button>
            {!ended && e.status === 'active' && (
              <>
                <Button size="sm" variant="secondary" onClick={() => setEventEditor({ open: true, event: e })}>
                  <Pencil className="h-4 w-4" /> Edit
                </Button>
                <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setCancelling(e)}>
                  <Ban className="h-4 w-4" /> Cancel
                </Button>
              </>
            )}
          </div>
        </Card>
      );
    })}
  </div>
  );
}
