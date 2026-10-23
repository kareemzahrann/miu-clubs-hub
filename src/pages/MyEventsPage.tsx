import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, CalendarDays, MapPin, Ticket } from 'lucide-react';
import { useSelectors } from '../hooks/useSelectors';
import { useStore } from '../store/AppStore';
import { EventRegisterButton } from '../components/events/EventRegisterButton';
import { Badge, Card, EmptyState, PageHeader, SafeImage, Tabs } from '../components/ui/Display';
import { ButtonLink } from '../components/ui/Button';
import { daysUntil, formatDate, formatTime } from '../lib/utils';

export function MyEventsPage() {
  const { myEvents, clubById } = useSelectors();
  const { user } = useStore();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const now = Date.now();
  const upcoming = myEvents.filter((e) => +new Date(e.end) >= now).sort((a, b) => +new Date(a.start) - +new Date(b.start));
  const past = myEvents.filter((e) => +new Date(e.end) < now).sort((a, b) => +new Date(b.start) - +new Date(a.start));
  const list = tab === 'upcoming' ? upcoming : past;

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="My Events" subtitle="Events you registered for or are waiting for. Confirm you’ll attend, or cancel to free your spot." action={<ButtonLink to="/events" variant="secondary">Find events</ButtonLink>} />
      <Tabs
        className="mb-5"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'upcoming', label: 'Upcoming', count: upcoming.length },
          { id: 'past', label: 'Past', count: past.length },
        ]}
      />
      {list.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={tab === 'upcoming' ? 'No upcoming registrations' : 'No past events yet'}
          body={tab === 'upcoming' ? 'Register for a workshop or competition and it will show up here.' : 'Events you attended will be listed here.'}
          action={tab === 'upcoming' && <ButtonLink to="/events">Browse events</ButtonLink>}
        />
      ) : (
        <div className="space-y-3">
          {list.map((e) => {
            const d = daysUntil(e.start);
            const club = clubById.get(e.clubId)!;
            return (
              <Card key={e.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                <SafeImage src={e.image} alt="" seed={e.id} className="h-28 w-full shrink-0 rounded-xl sm:h-24 sm:w-36" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{e.type}</Badge>
                    {e.status === 'cancelled' && <Badge tone="red">Cancelled</Badge>}
                    {tab === 'upcoming' && e.status !== 'cancelled' && <Badge tone={d <= 1 ? 'gold' : 'blue'}>{d <= 0 ? 'Today' : d === 1 ? 'Tomorrow' : `In ${d} days`}</Badge>}
                    {e.waitlist.includes(user!.id) && <Badge tone="gold">Waiting list #{e.waitlist.indexOf(user!.id) + 1}</Badge>}
                    {e.confirmed.includes(user!.id) && tab === 'upcoming' && <Badge tone="green">Attendance confirmed</Badge>}
                    {tab === 'past' && (e.attended.includes(user!.id) ? <Badge tone="green" icon={CalendarCheck}>Attended</Badge> : <Badge>Registered</Badge>)}
                  </div>
                  <Link to={`/events/${e.id}`} className="mt-1.5 block font-display text-[17px] font-semibold text-ink hover:text-royal-700">
                    {e.title}
                  </Link>
                  <p className="text-[13px] text-ink-muted">{club.name}</p>
                  <p className="mt-1 flex flex-wrap gap-x-4 text-[13px] text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5" /> {formatDate(e.start)} · {formatTime(e.start)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {e.location}
                    </span>
                  </p>
                </div>
                {tab === 'upcoming' && (
                  <div className="flex gap-2 sm:flex-col">
                    <ButtonLink to={`/events/${e.id}`} size="sm" variant="secondary">
                      Details
                    </ButtonLink>
                    <EventRegisterButton event={e} size="sm" showConfirm />
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
