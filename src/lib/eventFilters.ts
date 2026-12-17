import type { ClubEvent, EventType } from '../types';
import { dateKey, isSameWeek } from './utils';

export type EventTab = 'upcoming' | 'week' | EventType;

export interface EventFilters {
  tab: EventTab;
  /** Club id, or '' for all clubs. */
  club: string;
  /** Dates as YYYY-MM-DD, or '' for no limit. */
  from: string;
  to: string;
  /** Only events with free spots that still take registrations. */
  availableOnly: boolean;
  /** Text searched in the title, summary and location. */
  q: string;
}

/** Does an event belong to a tab ("Upcoming", "This week" or an event type)? */
export const inTab = (e: ClubEvent, tab: EventTab) => tab === 'upcoming' || (tab === 'week' ? isSameWeek(e.start) : e.type === tab);

/** SR-05: the event search — by type, club, date range, free spots and text. */
export function filterEvents(events: ClubEvent[], f: EventFilters, now = new Date()): ClubEvent[] {
  const n = f.q.trim().toLowerCase();
  return events.filter(
    (e) =>
      inTab(e, f.tab) &&
      (!f.club || e.clubId === f.club) &&
      (!f.from || dateKey(e.start) >= f.from) &&
      (!f.to || dateKey(e.start) <= f.to) &&
      (!f.availableOnly || (e.registrations.length < e.capacity && new Date(e.registrationDeadline) > now)) &&
      (!n || [e.title, e.summary, e.location].some((t) => t.toLowerCase().includes(n))),
  );
}
