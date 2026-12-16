import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SearchX, Sparkles, Star, Users } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useSelectors } from '../hooks/useSelectors';
import { useDebounced, useFakeLoading } from '../hooks/useFakeLoading';
import { ClubCard } from '../components/clubs/ClubCard';
import { ClubActionButton } from '../components/clubs/ClubActionButton';
import { Badge, CATEGORY_STYLE, ClubLogo, EmptyState, PageHeader, RecruitmentBadge, SafeImage, Skeleton, VerifiedBadge } from '../components/ui/Display';
import { SearchInput, Select } from '../components/ui/Form';
import { Button } from '../components/ui/Button';
import { CLUB_CATEGORIES, type ClubCategory } from '../types';
import { cn, compactNumber } from '../lib/utils';

type Sort = 'popular' | 'az' | 'newest' | 'recruiting';

export function ExplorePage() {
  const { user } = useStore();
  const { approvedClubs, suggestedClubs } = useSelectors();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('popular');
  const [params] = useSearchParams();
  const [cat, setCat] = useState<ClubCategory | 'All'>(() => (CLUB_CATEGORIES as string[]).includes(params.get('category') ?? '') ? (params.get('category') as ClubCategory) : 'All');
  const [recruitingOnly, setRecruitingOnly] = useState(params.get('recruiting') === '1');
  const dq = useDebounced(q);
  const loading = useFakeLoading([], 400);

  const filtered = useMemo(() => {
    const n = dq.trim().toLowerCase();
    let list = approvedClubs.filter(
      (c) =>
        (cat === 'All' || c.category === cat) &&
        (!recruitingOnly || c.recruitment.status === 'open') &&
        (!n || [c.name, c.shortName, c.tagline, c.description, c.category].some((t) => t.toLowerCase().includes(n))),
    );
    list = [...list].sort((a, b) => {
      if (sort === 'az') return a.name.localeCompare(b.name);
      if (sort === 'newest') return b.founded - a.founded;
      if (sort === 'recruiting') return Number(b.recruitment.status === 'open') - Number(a.recruitment.status === 'open') || b.memberCount - a.memberCount;
      return b.memberCount - a.memberCount;
    });
    return list;
  }, [approvedClubs, dq, cat, sort, recruitingOnly]);

  const featured = approvedClubs.filter((c) => c.featured);
  const hero = featured[0];
  const filtersActive = q || cat !== 'All' || recruitingOnly;
  const suggestions = suggestedClubs.filter((c) => user?.interests.includes(c.category)).slice(0, 4);

  return (
    <div>
      <PageHeader eyebrow="Explore" title="Discover MIU clubs" subtitle="Find communities that match your interests, see who’s recruiting, and join in a couple of clicks." />

      <div className="mb-6 grid gap-3 rounded-2xl border border-line bg-white p-3 shadow-card md:grid-cols-[1fr_190px_auto]">
        <SearchInput id="club-search" value={q} onChange={setQ} placeholder="Search by name, interest, or keyword" />
        <Select id="club-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort clubs">
          <option value="popular">Most members</option>
          <option value="recruiting">Recruiting first</option>
          <option value="az">Name A–Z</option>
          <option value="newest">Newest clubs</option>
        </Select>
        <label htmlFor="recruit-only" className="flex h-10 cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 text-sm font-medium text-ink-muted">
          <span className={cn('relative h-5 w-9 rounded-full transition-colors', recruitingOnly ? 'bg-gold-500' : 'bg-line')}>
            <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform', recruitingOnly ? 'translate-x-[18px]' : 'translate-x-0.5')} />
          </span>
          <input id="recruit-only" type="checkbox" className="sr-only" checked={recruitingOnly} onChange={(e) => setRecruitingOnly(e.target.checked)} />
          Recruitment open
        </label>
      </div>

      <div className="-mx-4 mb-7 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {(['All', ...CLUB_CATEGORIES.filter((k) => approvedClubs.some((c) => c.category === k))] as const).map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            aria-pressed={cat === c}
            className={cn(
              'shrink-0 rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition-colors',
              cat === c ? (c === 'All' ? 'border-navy-900 bg-navy-900 text-white' : CATEGORY_STYLE[c].chip) : 'border-line bg-white text-ink-muted hover:border-royal-200 hover:text-ink',
            )}
          >
            {c !== 'All' && <span className={cn('mr-1.5 inline-block h-2 w-2 rounded-full', cat === c ? 'bg-white' : CATEGORY_STYLE[c].dot)} />}
            {c}
          </button>
        ))}
      </div>

      {!filtersActive && hero && (
        <section className="mb-10" aria-labelledby="featured-h">
          <h2 id="featured-h" className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-ink">
            <Star className="h-5 w-5 text-gold-600" /> Featured clubs
          </h2>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Link to={`/clubs/${hero.id}`} className="group relative block min-h-[300px] overflow-hidden rounded-2xl bg-navy-900">
              <SafeImage src={hero.cover} alt="" seed={hero.id} label={hero.shortName} className="absolute inset-0 h-full w-full opacity-70 transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/50 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                <div className="mb-3 flex gap-2">
                  <RecruitmentBadge status={hero.recruitment.status} />
                  <Badge tone="navy" className="border-white/20 bg-white/10">{hero.category}</Badge>
                </div>
                <div className="flex items-center gap-3">
                  <ClubLogo club={hero} size={52} className="ring-white/30" />
                  <div>
                    <p className="flex items-center gap-1.5 font-display text-2xl font-bold">
                      {hero.name} {hero.verified && <VerifiedBadge className="h-5 w-5" />}
                    </p>
                    <p className="text-sm text-white/75">{hero.tagline}</p>
                  </div>
                </div>
                <p className="mt-3 flex items-center gap-1.5 text-[13px] text-white/70">
                  <Users className="h-4 w-4" /> {compactNumber(hero.memberCount)} members · Founded {hero.founded}
                </p>
              </div>
            </Link>
            <div className="grid gap-3">
              {featured.slice(1, 4).map((c) => (
                <div key={c.id} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-card">
                  <SafeImage src={c.cover} alt="" seed={c.id} className="h-20 w-24 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/clubs/${c.id}`} className="flex items-center gap-1 font-semibold text-ink hover:text-royal-700">
                      <span className="truncate">{c.name}</span>
                      {c.verified && <VerifiedBadge />}
                    </Link>
                    <p className="line-clamp-1 text-[13px] text-ink-muted">{c.tagline}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <RecruitmentBadge status={c.recruitment.status} />
                    </div>
                  </div>
                  <div className="hidden sm:block">
                    <ClubActionButton club={c} size="sm" showView />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {!filtersActive && suggestions.length > 0 && (
        <section className="mb-10" aria-labelledby="suggested-h">
          <h2 id="suggested-h" className="mb-1 flex items-center gap-2 font-display text-lg font-semibold text-ink">
            <Sparkles className="h-5 w-5 text-royal-600" /> Suggested for you
          </h2>
          <p className="mb-3 text-sm text-ink-muted">Based on your interests: {user!.interests.join(', ')}.</p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {suggestions.map((c) => (
              <div key={c.id} className="rounded-2xl border border-line bg-white p-4 shadow-card">
                <div className="flex items-center gap-3">
                  <ClubLogo club={c} size={44} />
                  <div className="min-w-0">
                    <Link to={`/clubs/${c.id}`} className="block truncate font-semibold text-ink hover:text-royal-700">
                      {c.name.replace(/^MIU /, '')}
                    </Link>
                    <p className="text-[12px] text-ink-faint">{c.category}</p>
                  </div>
                </div>
                <p className="mt-3 line-clamp-2 text-[13px] text-ink-muted">{c.tagline}</p>
                <div className="mt-3">
                  <ClubActionButton club={c} size="sm" fullWidth showView />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="all-h">
        <div className="mb-3 flex items-end justify-between">
          <h2 id="all-h" className="font-display text-lg font-semibold text-ink">
            {filtersActive ? 'Results' : 'All clubs'} <span className="text-ink-faint">({filtered.length})</span>
          </h2>
          {filtersActive && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQ('');
                setCat('All');
                setRecruitingOnly(false);
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[380px] rounded-2xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={SearchX} title="No clubs match your search" body="Try another keyword, or clear the category and recruitment filters." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((c) => (
              <ClubCard key={c.id} club={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
