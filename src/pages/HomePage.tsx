import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, ImagePlus, Megaphone, Newspaper, PenSquare, SlidersHorizontal } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useSelectors } from '../hooks/useSelectors';
import { useDebounced } from '../hooks/useDebounced';
import { WithRightRail } from '../components/layout/RightRail';
import { PostCard } from '../components/feed/PostCard';
import { PostEditor } from '../components/feed/PostEditor';
import { HomeHero } from '../components/home/HomeHero';
import { Avatar, Card, EmptyState, Tabs } from '../components/ui/Display';
import { ButtonLink } from '../components/ui/Button';
import { SearchInput, Select } from '../components/ui/Form';
import { CLUB_CATEGORIES, POST_TYPE_LABEL, type PostType } from '../types';
import { isStudent, postableClubs } from '../lib/permissions';

type Tab = 'foryou' | 'following' | 'latest';

export function HomePage() {
  const { data, user } = useStore();
  const { clubById, myClubIds, upcomingInterviews } = useSelectors();
  const [chosenTab, setTab] = useState<Tab>('foryou');
  // Only students can join clubs, so only they have a Following feed.
  const student = isStudent(user);
  const tab: Tab = !student && chosenTab === 'following' ? 'foryou' : chosenTab;
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [type, setType] = useState<PostType | ''>('');
  const [composer, setComposer] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const dq = useDebounced(q);
  const canPost = postableClubs(user, data.clubs).length > 0;

  const posts = useMemo(() => {
    const needle = dq.trim().toLowerCase();
    let list = data.posts.filter((p) => clubById.get(p.clubId)?.approval === 'approved');
    if (tab === 'following') list = list.filter((p) => myClubIds.has(p.clubId));
    if (category) list = list.filter((p) => clubById.get(p.clubId)?.category === category);
    if (type) list = list.filter((p) => p.type === type);
    if (needle) list = list.filter((p) => p.text.toLowerCase().includes(needle) || clubById.get(p.clubId)!.name.toLowerCase().includes(needle));

    const byDate = (a: (typeof list)[0], b: (typeof list)[0]) => +new Date(b.createdAt) - +new Date(a.createdAt);
    if (tab === 'latest') return [...list].sort(byDate);
    if (tab === 'following') return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || byDate(a, b));
    const score = (p: (typeof list)[0]) => {
      const c = clubById.get(p.clubId)!;
      const ageH = (Date.now() - +new Date(p.createdAt)) / 3_600_000;
      return (user?.interests.includes(c.category) ? 40 : 0) + (myClubIds.has(c.id) ? 25 : 0) + (p.type === 'recruitment' ? 15 : 0) + Math.log10(p.likes + 1) * 10 - ageH * 0.25;
    };
    return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || score(b) - score(a));
  }, [data.posts, tab, category, type, dq, clubById, myClubIds, user]);


  return (
    <>
    <HomeHero />
    <WithRightRail>
      {canPost && (
        <Card className="mb-5 p-4">
          <div className="flex items-center gap-3">
            <Avatar name={user!.name} src={user!.avatar} size={40} />
            <button onClick={() => setComposer(true)} className="h-11 flex-1 rounded-xl border border-line bg-surface px-4 text-left text-sm text-ink-faint transition-colors hover:border-royal-200 hover:bg-white">
              Share an update with your club members…
            </button>
          </div>
          <div className="mt-3 flex gap-1 pl-[52px]">
            {[
              { icon: Megaphone, label: 'Announcement' },
              { icon: ImagePlus, label: 'Photo' },
              { icon: PenSquare, label: 'Recruitment' },
            ].map((b) => (
              <button key={b.label} onClick={() => setComposer(true)} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-ink-muted hover:bg-surface hover:text-ink">
                <b.icon className="h-4 w-4 text-royal-600" /> {b.label}
              </button>
            ))}
          </div>
        </Card>
      )}

      <div className="sticky top-16 z-20 -mx-4 mb-4 bg-surface/95 px-4 pt-1 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-end justify-between gap-3">
          <Tabs<Tab>
            className="flex-1"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'foryou', label: 'For You' },
              ...(student ? [{ id: 'following' as const, label: 'Following' }] : []),
              { id: 'latest', label: 'Latest' },
            ]}
          />
          <button
            onClick={() => setShowFilters((s) => !s)}
            aria-expanded={showFilters}
            className="mb-1.5 inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-[13px] font-semibold text-ink-muted hover:text-ink"
          >
            <SlidersHorizontal className="h-4 w-4" /> Filter
            {(category || type || q) && <span className="h-1.5 w-1.5 rounded-full bg-royal-600" />}
          </button>
        </div>
        {showFilters && (
          <div className="grid animate-fade-in gap-2 py-3 sm:grid-cols-[1fr_200px_180px]">
            <SearchInput id="feed-search" value={q} onChange={setQ} placeholder="Search posts or clubs" />
            <Select id="feed-category" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
              <option value="">All categories</option>
              {CLUB_CATEGORIES.filter((k) => data.clubs.some((c) => c.category === k)).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
            <Select id="feed-type" value={type} onChange={(e) => setType(e.target.value as PostType | '')} aria-label="Filter by post type">
              <option value="">All post types</option>
              {(Object.keys(POST_TYPE_LABEL) as PostType[]).map((t) => (
                <option key={t} value={t}>
                  {POST_TYPE_LABEL[t]}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      <div className="space-y-4">
        {posts.length === 0 ? (
          tab === 'following' && myClubIds.size === 0 ? (
            <EmptyState icon={Compass} title="You’re not following any clubs yet" body="Join a club and its posts and announcements will show up here." action={<ButtonLink to="/explore">Explore clubs</ButtonLink>} />
          ) : (
            <EmptyState icon={Newspaper} title="No posts match your filters" body="Try a different keyword, category, or post type." />
          )
        ) : (
          posts.map((p) => <PostCard key={p.id} post={p} />)
        )}
        {posts.length > 0 && (
          <p className="py-6 text-center text-[13px] text-ink-faint">
            You’re all caught up. <Link to="/events" className="font-semibold text-royal-600 hover:underline">Browse upcoming events</Link>
          </p>
        )}
      </div>

      <PostEditor open={composer} onClose={() => setComposer(false)} />
    </WithRightRail>
    </>
  );
}
