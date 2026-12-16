import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, Pin, ArrowRight } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { useSelectors } from '../../hooks/useSelectors';
import { Card, ClubLogo, RecruitmentBadge, SafeImage, VerifiedBadge } from '../ui/Display';
import { ClubActionButton } from '../clubs/ClubActionButton';
import { InterviewCard } from '../applications/InterviewCard';
import { compactNumber, formatDate, formatTime } from '../../lib/utils';

function RailSection({ title, link, children }: { title: string; link?: { to: string; label: string }; children: ReactNode }) {
  return (
    <Card as="section" className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-[15px] font-semibold text-ink">{title}</h2>
        {link && (
          <Link to={link.to} className="inline-flex items-center gap-0.5 text-[13px] font-semibold text-royal-600 hover:text-royal-700">
            {link.label} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      {children}
    </Card>
  );
}

export function RightRail() {
  const { data } = useStore();
  const { upcomingEvents, suggestedClubs, clubById, upcomingInterviews } = useSelectors();
  const nextInterview = upcomingInterviews[0];
  const pinned = data.posts.filter((p) => p.pinned).slice(0, 3);

  return (
    <aside className="hidden w-[320px] shrink-0 space-y-4 xl:block" aria-label="Highlights">
      {nextInterview && <InterviewCard app={nextInterview} club={clubById.get(nextInterview.clubId)!} variant="compact" />}

      <RailSection title="Upcoming events" link={{ to: '/events', label: 'All' }}>
        <ul className="space-y-3">
          {upcomingEvents.slice(0, 3).map((e) => (
            <li key={e.id}>
              <Link to={`/events/${e.id}`} className="group flex gap-3">
                <SafeImage src={e.image} alt="" seed={e.id} className="h-14 w-14 shrink-0 rounded-lg" />
                <div className="min-w-0">
                  <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-ink group-hover:text-royal-700">{e.title}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[12px] text-ink-muted">
                    <CalendarDays className="h-3.5 w-3.5" /> {formatDate(e.start)} · {formatTime(e.start)}
                  </p>
                  <p className="flex items-center gap-1 truncate text-[12px] text-ink-faint">
                    <MapPin className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{e.location}</span>
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </RailSection>

      <RailSection title="Suggested clubs" link={{ to: '/explore', label: 'Explore' }}>
        <ul className="space-y-3.5">
          {suggestedClubs.slice(0, 3).map((c) => (
            <li key={c.id} className="flex items-center gap-3">
              <Link to={`/clubs/${c.id}`}>
                <ClubLogo club={c} size={40} />
              </Link>
              <div className="min-w-0 flex-1">
                <Link to={`/clubs/${c.id}`} className="flex items-center gap-1 text-[13px] font-semibold text-ink hover:text-royal-700">
                  <span className="truncate">{c.name.replace(/^MIU /, '')}</span>
                  {c.verified && <VerifiedBadge className="h-3.5 w-3.5" />}
                </Link>
                <p className="text-[12px] text-ink-faint">{compactNumber(c.memberCount)} members</p>
              </div>
              <ClubActionButton club={c} size="sm" showView />
            </li>
          ))}
        </ul>
      </RailSection>

      {pinned.length > 0 && (
        <RailSection title="Important announcements">
          <ul className="space-y-3">
            {pinned.map((p) => {
              const c = clubById.get(p.clubId)!;
              return (
                <li key={p.id} className="flex gap-2.5">
                  <Pin className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                  <div className="min-w-0">
                    <Link to={`/posts/${p.id}`} className="line-clamp-2 text-[13px] leading-snug text-ink hover:text-royal-700">
                      {p.text}
                    </Link>
                    <p className="mt-0.5 text-[12px] text-ink-faint">{c.name}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </RailSection>
      )}

      <RailSection title="Now recruiting">
        <div className="flex flex-wrap gap-2">
          {data.clubs
            .filter((c) => c.approval === 'approved' && c.recruitment.status === 'open' && c.joinMode === 'application')
            .slice(0, 5)
            .map((c) => (
              <Link key={c.id} to={`/clubs/${c.id}?tab=recruitment`} className="rounded-lg border border-line px-2.5 py-1.5 text-[12px] font-semibold text-ink-muted hover:border-gold-500 hover:text-ink">
                {c.shortName}
              </Link>
            ))}
        </div>
        <div className="mt-3">
          <RecruitmentBadge status="open" />
        </div>
      </RailSection>
    </aside>
  );
}

/** Main column + right rail used by feed-style pages. */
export function WithRightRail({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-6">
      <div className="min-w-0 flex-1">{children}</div>
      <RightRail />
    </div>
  );
}
