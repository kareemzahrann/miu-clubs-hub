import { Link } from 'react-router-dom';
import { CalendarDays, Users } from 'lucide-react';
import type { Club } from '../../types';
import { useSelectors } from '../../hooks/useSelectors';
import { CategoryBadge, Card, ClubLogo, RecruitmentBadge, SafeImage, VerifiedBadge } from '../ui/Display';
import { ButtonLink } from '../ui/Button';
import { ClubActionButton } from './ClubActionButton';
import { cn, compactNumber, formatDate } from '../../lib/utils';
import { useStore } from '../../store/AppStore';
import { canManageClub } from '../../lib/permissions';

export function ClubCard({ club }: { club: Club }) {
  const { nextEventFor } = useSelectors();
  const { user } = useStore();
  // Students get Join/Apply; a club's own manager gets Manage club. Everyone else just has View Club.
  const hasAction = user?.role === 'student' || (user?.role === 'club_admin' && canManageClub(user, club.id));
  const next = nextEventFor(club.id);
  return (
    <Card as="article" className="group flex flex-col overflow-hidden transition-shadow duration-200 hover:shadow-lift">
      <Link to={`/clubs/${club.id}`} className="relative block" tabIndex={-1} aria-hidden>
        <SafeImage src={club.cover} alt="" seed={club.id} label={club.shortName} className="aspect-[16/8] w-full transition-transform duration-500 group-hover:scale-[1.03]" />
        <div className="absolute left-3 top-3">
          <RecruitmentBadge status={club.recruitment.status} />
        </div>
      </Link>
      <div className="relative flex flex-1 flex-col px-4 pb-4">
        <ClubLogo club={club} size={52} className="-mt-7 shadow-card" />
        <div className="mt-2.5 flex items-center gap-1.5">
          <Link to={`/clubs/${club.id}`} className="truncate font-display text-[17px] font-semibold text-ink hover:text-royal-700">
            {club.name}
          </Link>
          {club.verified && <VerifiedBadge />}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <CategoryBadge category={club.category} />
          <span className="inline-flex items-center gap-1 text-[12px] text-ink-muted">
            <Users className="h-3.5 w-3.5" /> {compactNumber(club.memberCount)} members
          </span>
        </div>
        <p className="mt-2.5 line-clamp-2 text-sm text-ink-muted">{club.tagline} {club.description}</p>
        <div className="mt-3 min-h-[20px] text-[12px]">
          {next ? (
            <Link to={`/events/${next.id}`} className="inline-flex max-w-full items-center gap-1.5 text-ink-muted hover:text-royal-700">
              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-royal-600" />
              <span className="truncate">
                Next: <span className="font-semibold text-ink">{next.title}</span> · {formatDate(next.start, { day: 'numeric', month: 'short' })}
              </span>
            </Link>
          ) : (
            <span className="text-ink-faint">No upcoming events</span>
          )}
        </div>
        <div className={cn('mt-auto grid gap-2 pt-4', hasAction ? 'grid-cols-2' : 'grid-cols-1')}>
          <ButtonLink to={`/clubs/${club.id}`} variant="secondary" size="sm">
            View Club
          </ButtonLink>
          <ClubActionButton club={club} size="sm" />
        </div>
      </div>
    </Card>
  );
}
