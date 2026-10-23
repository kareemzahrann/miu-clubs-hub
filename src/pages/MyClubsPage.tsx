import { Link } from 'react-router-dom';
import { CalendarDays, Users } from 'lucide-react';
import { useSelectors } from '../hooks/useSelectors';
import { useStore } from '../store/AppStore';
import { ClubActionButton } from '../components/clubs/ClubActionButton';
import { Badge, CategoryBadge, Card, ClubLogo, EmptyState, PageHeader, SafeImage, StatusBadge, VerifiedBadge } from '../components/ui/Display';
import { ButtonLink } from '../components/ui/Button';
import { formatDate } from '../lib/utils';

export function MyClubsPage() {
  const { data } = useStore();
  const { myMemberships, clubById, nextEventFor, myApplications } = useSelectors();
  const pending = myApplications.filter((a) => !['accepted', 'rejected'].includes(a.status));

  return (
    <div>
      <PageHeader title="My Clubs" subtitle="Clubs you’re a member of. Their posts fill your Following feed." action={<ButtonLink to="/explore">Explore more clubs</ButtonLink>} />
      {myMemberships.length === 0 ? (
        <EmptyState icon={Users} title="You haven’t joined any clubs yet" body="Browse clubs by interest and join the ones that fit you." action={<ButtonLink to="/explore">Explore clubs</ButtonLink>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {myMemberships.map((m) => {
            const c = clubById.get(m.clubId)!;
            const next = nextEventFor(c.id);
            const posts = data.posts.filter((p) => p.clubId === c.id).length;
            return (
              <Card key={c.id} className="overflow-hidden">
                <div className="flex gap-4 p-4">
                  <SafeImage src={c.cover} alt="" seed={c.id} className="h-24 w-24 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <ClubLogo club={c} size={24} className="rounded-md ring-0" />
                      <Link to={`/clubs/${c.id}`} className="truncate font-semibold text-ink hover:text-royal-700">
                        {c.name}
                      </Link>
                      {c.verified && <VerifiedBadge />}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <CategoryBadge category={c.category} />
                      {m.department && <Badge tone="blue">{m.department}</Badge>}
                    </div>
                    <p className="mt-2 text-[13px] text-ink-muted">
                      Member since {formatDate(m.joinedAt, { month: 'long', year: 'numeric' })} · {posts} posts
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-line bg-surface/60 px-4 py-3">
                  {next ? (
                    <Link to={`/events/${next.id}`} className="flex min-w-0 items-center gap-1.5 text-[13px] text-ink-muted hover:text-royal-700">
                      <CalendarDays className="h-4 w-4 shrink-0 text-royal-600" />
                      <span className="truncate">
                        {next.title} · {formatDate(next.start, { day: 'numeric', month: 'short' })}
                      </span>
                    </Link>
                  ) : (
                    <span className="text-[13px] text-ink-faint">No upcoming events</span>
                  )}
                  <ClubActionButton club={c} size="sm" allowLeave />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {pending.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-display text-lg font-semibold">Pending applications</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pending.map((a) => {
              const c = clubById.get(a.clubId)!;
              return (
                <Link key={a.id} to="/applications" className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-card hover:shadow-lift">
                  <ClubLogo club={c} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{c.name}</p>
                    <p className="truncate text-[12px] text-ink-faint">{a.department}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
