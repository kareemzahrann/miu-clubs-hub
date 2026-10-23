import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Clock, Hourglass, MapPin, Share2, Users, CalendarX, Ban } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useSelectors } from '../hooks/useSelectors';
import { EventRegisterButton } from '../components/events/EventRegisterButton';
import { Badge, Card, ClubLogo, EmptyState, SafeImage, VerifiedBadge } from '../components/ui/Display';
import { Button, ButtonLink } from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';
import { eventState } from '../lib/eventState';
import { copyText, formatDate, formatDateTime, formatTime } from '../lib/utils';

export function EventDetailsPage() {
  const { id } = useParams();
  const { data, user } = useStore();
  const { clubById } = useSelectors();
  const toast = useToast();
  const event = data.events.find((e) => e.id === id);
  if (!event || (event.approval !== 'approved' && user?.role === 'student'))
    return <EmptyState icon={CalendarX} title="Event not found" body="It may have been removed or isn’t published yet." action={<ButtonLink to="/events">Browse events</ButtonLink>} />;

  const club = clubById.get(event.clubId)!;
  const s = eventState(event, user?.id);
  const pct = Math.min(100, Math.round((event.registrations.length / event.capacity) * 100));

  return (
    <div>
      <Link to="/events" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All events
      </Link>
      <div className="relative overflow-hidden rounded-2xl bg-navy-900">
        <SafeImage src={event.image} alt={event.title} seed={event.id} label={event.type} className="h-56 w-full opacity-80 sm:h-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-8">
          <div className="mb-3 flex flex-wrap gap-2">
            <Badge tone="navy" className="border-white/20 bg-white/10">{event.type}</Badge>
            {event.status === 'cancelled' && <Badge tone="red">Cancelled</Badge>}
          </div>
          <h1 className="max-w-3xl text-balance font-display text-[26px] font-bold leading-tight sm:text-[36px]">{event.title}</h1>
          <p className="mt-2 max-w-2xl text-[15px] text-white/80">{event.summary}</p>
        </div>
      </div>

      {event.status === 'cancelled' && (
        <p role="status" className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          <Ban className="h-4 w-4" /> {club.name} cancelled this event. Everyone who registered was notified.
        </p>
      )}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="font-display text-lg font-semibold">About this event</h2>
            <p className="mt-2 max-w-[68ch] text-[15px] leading-relaxed text-ink-muted">{event.description}</p>
          </Card>
          {event.schedule.length > 0 && (
            <Card className="p-6">
              <h2 className="mb-4 font-display text-lg font-semibold">Schedule</h2>
              <ol className="relative space-y-4 border-l-2 border-line pl-5">
                {event.schedule.map((it) => (
                  <li key={it.time + it.title} className="relative">
                    <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-royal-600" />
                    <p className="text-[13px] font-semibold tabular-nums text-royal-700">{it.time}</p>
                    <p className="text-sm text-ink">{it.title}</p>
                  </li>
                ))}
              </ol>
            </Card>
          )}
          <Card className="p-6">
            <h2 className="mb-4 font-display text-lg font-semibold">Organizer</h2>
            <div className="flex items-center gap-4">
              <ClubLogo club={club} size={56} />
              <div className="min-w-0 flex-1">
                <Link to={`/clubs/${club.id}`} className="flex items-center gap-1.5 font-semibold text-ink hover:text-royal-700">
                  {club.name} {club.verified && <VerifiedBadge />}
                </Link>
                <p className="text-sm text-ink-muted">{club.tagline}</p>
                <p className="mt-1 text-[13px] text-ink-faint">
                  Contact: {club.board[0]?.name} ({club.board[0]?.role})
                </p>
              </div>
              <ButtonLink to={`/clubs/${club.id}`} variant="secondary" size="sm" className="hidden sm:inline-flex">
                View club
              </ButtonLink>
            </div>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5">
            <dl className="space-y-3.5 text-sm">
              <div className="flex gap-3">
                <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-royal-600" />
                <div>
                  <dt className="text-[12px] text-ink-faint">Date</dt>
                  <dd className="font-semibold text-ink">{formatDate(event.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</dd>
                </div>
              </div>
              <div className="flex gap-3">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-royal-600" />
                <div>
                  <dt className="text-[12px] text-ink-faint">Time</dt>
                  <dd className="font-semibold text-ink">
                    {formatTime(event.start)} – {formatTime(event.end)}
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-royal-600" />
                <div>
                  <dt className="text-[12px] text-ink-faint">Venue</dt>
                  <dd className="font-semibold text-ink">{event.location}</dd>
                  <dd className="text-[13px] text-ink-muted">Misr International University, Cairo–Ismailia Road</dd>
                </div>
              </div>
              <div className="flex gap-3">
                <Hourglass className="mt-0.5 h-5 w-5 shrink-0 text-royal-600" />
                <div>
                  <dt className="text-[12px] text-ink-faint">Registration deadline</dt>
                  <dd className="font-semibold text-ink">{formatDateTime(event.registrationDeadline)}</dd>
                </div>
              </div>
            </dl>
            <div className="mt-5 border-t border-line pt-4">
              <div className="flex items-baseline justify-between">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <Users className="h-4 w-4 text-ink-faint" /> {s.left} seats remaining
                </p>
                <p className="text-[12px] tabular-nums text-ink-faint">
                  {event.registrations.length}/{event.capacity}
                </p>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface">
                <div className={pct >= 100 ? 'h-full bg-red-500' : pct > 80 ? 'h-full bg-gold-500' : 'h-full bg-royal-500'} style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-3">
                <Badge tone={s.tone}>{s.label}</Badge>
              </div>
            </div>
            <div className="mt-5 grid gap-2">
              <EventRegisterButton event={event} size="lg" fullWidth showConfirm />
              {event.waitlist.length > 0 && !s.cancelled && (
                <p className="text-[12px] text-ink-muted">
                  {event.waitlist.length} student{event.waitlist.length === 1 ? ' is' : 's are'} on the waiting list. Spots go to them in order when someone cancels.
                </p>
              )}
              {s.registered && !event.allowCancel && (
                <p className="flex items-center gap-1.5 text-[12px] text-ink-muted">
                  <Ban className="h-3.5 w-3.5" /> The organizer doesn’t allow cancellations for this event.
                </p>
              )}
              <Button
                variant="ghost"
                onClick={async () => {
                  const okCopy = await copyText(`${event.title} · ${formatDateTime(event.start)} · ${event.location}\n${window.location.href}`);
                  okCopy ? toast.success('Event details copied') : toast.error('Couldn’t copy');
                }}
              >
                <Share2 className="h-4 w-4" /> Share event
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
