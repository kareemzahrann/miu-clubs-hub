import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, FileQuestion, SearchX } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useSelectors } from '../hooks/useSelectors';
import { PostCard } from '../components/feed/PostCard';
import { ClubCard } from '../components/clubs/ClubCard';
import { EventCard } from '../components/events/EventCard';
import { EmptyState, PageHeader } from '../components/ui/Display';
import { ButtonLink } from '../components/ui/Button';
import { WithRightRail } from '../components/layout/RightRail';

export function SavedPage() {
  const { data, user } = useStore();
  const saved = data.posts.filter((p) => p.savedBy.includes(user!.id));
  return (
    <WithRightRail>
      <PageHeader title="Saved Posts" subtitle="Posts you bookmarked for later." />
      {saved.length === 0 ? (
        <EmptyState icon={Bookmark} title="Nothing saved yet" body="Tap the bookmark icon on any post to keep it here." action={<ButtonLink to="/">Go to feed</ButtonLink>} />
      ) : (
        <div className="space-y-4">
          {saved.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </div>
      )}
    </WithRightRail>
  );
}

export function PostDetailPage() {
  const { id } = useParams();
  const { data } = useStore();
  const post = data.posts.find((p) => p.id === id);
  return (
    <WithRightRail>
      <Link to="/" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Back to feed
      </Link>
      {post ? <PostCard post={post} defaultOpenComments /> : <EmptyState icon={FileQuestion} title="Post not found" body="It may have been deleted by the club." action={<ButtonLink to="/">Go to feed</ButtonLink>} />}
    </WithRightRail>
  );
}

export function SearchPage() {
  const [params] = useSearchParams();
  const q = (params.get('q') ?? '').trim();
  const { data } = useStore();
  const { approvedClubs, upcomingEvents, clubById } = useSelectors();
  const n = q.toLowerCase();
  const res = useMemo(() => {
    if (!n) return { clubs: [], events: [], posts: [] };
    return {
      clubs: approvedClubs.filter((c) => [c.name, c.shortName, c.category, c.tagline, c.description].some((t) => t.toLowerCase().includes(n))),
      events: upcomingEvents.filter((e) => [e.title, e.summary, e.location, e.type].some((t) => t.toLowerCase().includes(n))),
      posts: data.posts.filter((p) => clubById.get(p.clubId)?.approval === 'approved' && (p.text.toLowerCase().includes(n) || clubById.get(p.clubId)!.name.toLowerCase().includes(n))),
    };
  }, [n, approvedClubs, upcomingEvents, data.posts, clubById]);
  const total = res.clubs.length + res.events.length + res.posts.length;

  return (
    <div>
      <PageHeader eyebrow="Search" title={q ? `Results for “${q}”` : 'Search'} subtitle={q ? `${total} result${total === 1 ? '' : 's'} across clubs, events, and posts.` : 'Use the search bar above to find clubs, events, and posts.'} />
      {q && total === 0 && <EmptyState icon={SearchX} title="No results" body="Check the spelling or try a broader word like “workshop” or “robotics”." />}
      {res.clubs.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 font-display text-lg font-semibold">Clubs ({res.clubs.length})</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {res.clubs.map((c) => (
              <ClubCard key={c.id} club={c} />
            ))}
          </div>
        </section>
      )}
      {res.events.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 font-display text-lg font-semibold">Events ({res.events.length})</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {res.events.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </div>
        </section>
      )}
      {res.posts.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold">Posts ({res.posts.length})</h2>
          <div className="max-w-2xl space-y-4">
            {res.posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function NotFoundPage() {
  return <EmptyState icon={FileQuestion} title="Page not found" body="The page you’re looking for doesn’t exist or has moved." action={<ButtonLink to="/">Back to Home</ButtonLink>} />;
}
