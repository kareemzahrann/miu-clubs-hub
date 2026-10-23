import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, Users } from 'lucide-react';
import type { ClubEvent } from '../../types';
import { useSelectors } from '../../hooks/useSelectors';
import { useStore } from '../../store/AppStore';
import { Badge, Card, ClubLogo, SafeImage } from '../ui/Display';
import { ButtonLink } from '../ui/Button';
import { EventRegisterButton } from './EventRegisterButton';
import { formatDate, formatTime } from '../../lib/utils';
import { eventState } from '../../lib/eventState';
export { eventState };

export function EventCard({ event }: { event: ClubEvent }) {
  const { clubById } = useSelectors();
  const { user } = useStore();
  const club = clubById.get(event.clubId)!;
  const s = eventState(event, user?.id);
  const pct = Math.min(100, Math.round((event.registrations.length / event.capacity) * 100));

  return (
    <Card as="article" className="group flex flex-col overflow-hidden transition-shadow hover:shadow-lift">
      <Link to={`/events/${event.id}`} className="relative block" tabIndex={-1} aria-hidden>
        <SafeImage src={event.image} alt="" seed={event.id} label={event.type} className="aspect-[16/9] w-full transition-transform duration-500 group-hover:scale-[1.03]" />
        <div className="absolute left-3 top-3 flex gap-1.5">
          <Badge tone="navy">{event.type}</Badge>
        </div>
        <div className="absolute bottom-3 left-3 rounded-lg bg-white px-2.5 py-1 text-center shadow-card">
          <p className="text-[10px] font-bold uppercase text-royal-600">{formatDate(event.start, { month: 'short' })}</p>
          <p className="font-display text-lg font-bold leading-none text-ink">{new Date(event.start).getDate()}</p>
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2">
          <ClubLogo club={club} size={22} className="rounded-md ring-0" />
          <Link to={`/clubs/${club.id}`} className="truncate text-[12px] font-semibold text-ink-muted hover:text-royal-700">
            {club.name}
          </Link>
        </div>
        <Link to={`/events/${event.id}`} className="mt-2 line-clamp-2 font-display text-[17px] font-semibold leading-snug text-ink hover:text-royal-700">
          {event.title}
        </Link>
        <ul className="mt-2.5 space-y-1 text-[13px] text-ink-muted">
          <li className="flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 shrink-0 text-ink-faint" /> {formatDate(event.start)} · {formatTime(event.start)}–{formatTime(event.end)}
          </li>
          <li className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 shrink-0 text-ink-faint" /> <span className="truncate">{event.location}</span>
          </li>
          <li className="flex items-center gap-1.5">
            <Users className="h-4 w-4 shrink-0 text-ink-faint" />
            <span className="tabular-nums">
              {s.left} of {event.capacity} seats available
            </span>
          </li>
        </ul>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-surface" aria-hidden>
          <div className={pct >= 100 ? 'h-full bg-red-500' : pct > 80 ? 'h-full bg-gold-500' : 'h-full bg-royal-500'} style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3">
          <Badge tone={s.tone}>{s.label}</Badge>
        </div>
        <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
          <ButtonLink to={`/events/${event.id}`} size="sm" variant="secondary">
            View Details
          </ButtonLink>
          <EventRegisterButton event={event} size="sm" />
        </div>
      </div>
    </Card>
  );
}
