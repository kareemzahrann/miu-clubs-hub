import { useMemo, useState } from 'react';
import { CalendarSearch } from 'lucide-react';
import { useSelectors } from '../hooks/useSelectors';
import { useStore } from '../store/AppStore';
import { ButtonLink } from '../components/ui/Button';
import { useDebounced, useFakeLoading } from '../hooks/useFakeLoading';
import { EventCard } from '../components/events/EventCard';
import { EmptyState, PageHeader, Skeleton, Tabs } from '../components/ui/Display';
import { Input, SearchInput, Select } from '../components/ui/Form';
import { EVENT_TYPES, type EventType } from '../types';
import { dateKey, isSameWeek } from '../lib/utils';

type Tab = 'upcoming' | 'week' | EventType;

export function EventsPage() {
  const { upcomingEvents: allUpcoming, approvedClubs, clubById } = useSelectors();
  const { user } = useStore();
  // A club manager's Events page lists only their own club's events.
  const ownClub = user?.role === 'club_admin' && user.managedClubId ? clubById.get(user.managedClubId) : undefined;
  const upcomingEvents = useMemo(() => (ownClub ? allUpcoming.filter((e) => e.clubId === ownClub.id) : allUpcoming), [allUpcoming, ownClub]);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [q, setQ] = useState('');
  const [club, setClub] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const dq = useDebounced(q);
  const loading = useFakeLoading([tab], 350);

  const list = useMemo(() => {
    const n = dq.trim().toLowerCase();
    return upcomingEvents.filter(
      (e) =>
        (tab === 'upcoming' || (tab === 'week' ? isSameWeek(e.start) : e.type === tab)) &&
        (!club || e.clubId === club) &&
        (!from || dateKey(e.start) >= from) &&
        (!to || dateKey(e.start) <= to) &&
        (!availableOnly || (e.registrations.length < e.capacity && new Date(e.registrationDeadline) > new Date())) &&
        (!n || [e.title, e.summary, e.location].some((t) => t.toLowerCase().includes(n))),
    );
  }, [upcomingEvents, tab, club, dq, availableOnly, from, to]);

  const count = (t: Tab) => upcomingEvents.filter((e) => (t === 'upcoming' ? true : t === 'week' ? isSameWeek(e.start) : e.type === t)).length;

  return (
    <div>
      {ownClub ? (
        <PageHeader
          eyebrow="Club Events"
          title={`${ownClub.name} events`}
          subtitle="Your club’s upcoming events. Create, edit or cancel them, and take attendance, from your dashboard."
          action={<ButtonLink to="/club-admin?tab=events">Manage events</ButtonLink>}
        />
      ) : (
        <PageHeader eyebrow="Events" title="What’s happening on campus" subtitle="Workshops, competitions, seminars, and socials from MIU clubs. Search by club, keyword or date." />
      )}
      <Tabs<Tab>
        className="mb-4"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'upcoming', label: 'All upcoming', count: count('upcoming') },
          { id: 'week', label: 'This week', count: count('week') },
          ...EVENT_TYPES.map((t) => ({ id: t as Tab, label: t === 'Networking' ? 'Networking' : `${t}s`, count: count(t) })),
        ]}
      />
      <div className="mb-6 grid gap-2 sm:grid-cols-2 xl:grid-cols-[1fr_220px_150px_150px_auto]">
        <SearchInput id="event-search" value={q} onChange={setQ} placeholder="Search events by title or venue" />
        {!ownClub && (
          <Select id="event-club" value={club} onChange={(e) => setClub(e.target.value)} aria-label="Filter by club">
            <option value="">All clubs</option>
            {approvedClubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
        <Input id="ev-from" type="date" aria-label="From date" title="From date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input id="ev-to" type="date" aria-label="To date" title="To date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        <label htmlFor="ev-available" className="flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm text-ink-muted">
          <input id="ev-available" type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} className="h-4 w-4 accent-royal-600" />
          Seats available
        </label>
      </div>
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[420px] rounded-2xl" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyState icon={CalendarSearch} title="No events found" body="Try a different category, club, date, or keyword." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      )}
    </div>
  );
}
