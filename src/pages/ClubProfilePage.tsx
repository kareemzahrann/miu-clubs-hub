import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Facebook, Globe, Instagram, Linkedin, Newspaper, Target, Users, CalendarX, Clock } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useSelectors } from '../hooks/useSelectors';
import { ClubActionButton } from '../components/clubs/ClubActionButton';
import { PostCard } from '../components/feed/PostCard';
import { EventCard } from '../components/events/EventCard';
import { RequirementsPanel } from '../components/applications/RequirementsPanel';
import { InterviewCard, InterviewNotAnnounced } from '../components/applications/InterviewCard';
import { Avatar, Badge, CategoryBadge, Card, ClubLogo, EmptyState, RecruitmentBadge, SafeImage, StatusBadge, Tabs, VerifiedBadge } from '../components/ui/Display';
import { ButtonLink } from '../components/ui/Button';
import { compactNumber, formatDate } from '../lib/utils';

type Tab = 'overview' | 'posts' | 'events' | 'recruitment' | 'members';

export function ClubProfilePage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, user } = useStore();
  const { clubById, myAppByClub, myClubIds } = useSelectors();
  const club = clubById.get(id!);
  const tab = (params.get('tab') as Tab) || 'overview';
  const setTab = (t: Tab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true });

  const posts = useMemo(() => data.posts.filter((p) => p.clubId === id).sort((a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.createdAt) - +new Date(a.createdAt)), [data.posts, id]);
  const events = data.events.filter((e) => e.clubId === id && e.approval === 'approved');
  const upcoming = events.filter((e) => new Date(e.end) >= new Date()).sort((a, b) => +new Date(a.start) - +new Date(b.start));
  const past = events.filter((e) => new Date(e.end) < new Date()).sort((a, b) => +new Date(b.start) - +new Date(a.start));
  const members = data.memberships.filter((m) => m.clubId === id).map((m) => ({ m, u: data.users.find((u) => u.id === m.userId) })).filter((x) => x.u);

  if (!club || (club.approval !== 'approved' && user?.role !== 'platform_admin'))
    return <EmptyState icon={Users} title="Club not found" body="This club doesn’t exist or isn’t public yet." action={<ButtonLink to="/explore">Explore clubs</ButtonLink>} />;

  const app = myAppByClub.get(club.id);
  const socials = [
    { k: 'instagram', icon: Instagram, label: 'Instagram' },
    { k: 'facebook', icon: Facebook, label: 'Facebook' },
    { k: 'linkedin', icon: Linkedin, label: 'LinkedIn' },
    { k: 'website', icon: Globe, label: 'Website' },
  ] as const;

  return (
    <div>
      <Link to="/explore" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-ink-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All clubs
      </Link>

      <Card className="overflow-hidden">
        <SafeImage src={club.cover} alt={`${club.name} cover`} seed={club.id} label={club.shortName} className="h-44 w-full sm:h-64" />
        <div className="px-5 pb-5 sm:px-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <ClubLogo club={club} size={96} className="-mt-12 rounded-2xl ring-4 shadow-card" />
              <div className="min-w-0 pb-1">
                <h1 className="flex flex-wrap items-center gap-2 font-display text-[24px] font-bold leading-tight text-ink sm:text-[28px]">
                  {club.name} {club.verified && <VerifiedBadge className="h-5 w-5" />}
                </h1>
                <p className="mt-0.5 text-[15px] text-ink-muted">{club.tagline}</p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2 pb-1">
              <ClubActionButton club={club} allowLeave />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-muted">
            <CategoryBadge category={club.category} />
            <RecruitmentBadge status={club.recruitment.status} />
            {club.approval === 'pending' && <Badge tone="gold">Pending approval</Badge>}
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4" /> <strong className="text-ink tabular-nums">{club.memberCount.toLocaleString()}</strong> members
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4" /> Since {club.founded}
            </span>
            <span className="flex items-center gap-1">
              {socials.map(({ k, icon: Icon, label }) =>
                club.socials[k] ? (
                  <a key={k} href={club.socials[k]} target="_blank" rel="noreferrer" aria-label={label} className="rounded-lg p-1.5 text-ink-faint hover:bg-surface hover:text-royal-600">
                    <Icon className="h-4 w-4" />
                  </a>
                ) : null,
              )}
            </span>
          </div>
          {app && !myClubIds.has(club.id) && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-surface px-4 py-3 text-sm">
              <span className="font-medium text-ink">Your application:</span>
              <StatusBadge status={app.status} />
              <span className="text-ink-muted">{app.department}</span>
              <Link to="/applications" className="ml-auto font-semibold text-royal-600 hover:underline">
                Track it
              </Link>
            </div>
          )}
        </div>
        <Tabs<Tab>
          className="px-3 sm:px-5"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'overview', label: 'Overview' },
            { id: 'posts', label: 'Posts', count: posts.length },
            { id: 'events', label: 'Events', count: upcoming.length },
            { id: 'recruitment', label: 'Recruitment' },
            { id: 'members', label: 'Members' },
          ]}
        />
      </Card>

      <div className="mt-6">
        {tab === 'overview' && (
          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <div className="space-y-6">
              <Card className="p-6">
                <h2 className="font-display text-lg font-semibold">About</h2>
                <p className="mt-2 max-w-[68ch] text-[15px] leading-relaxed text-ink-muted">{club.description}</p>
                {club.mission && (
                  <div className="mt-5 flex gap-3 rounded-xl border border-royal-100 bg-royal-50 p-4">
                    <Target className="mt-0.5 h-5 w-5 shrink-0 text-royal-600" />
                    <div>
                      <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-royal-700">Mission</p>
                      <p className="mt-1 text-[15px] text-ink">{club.mission}</p>
                    </div>
                  </div>
                )}
              </Card>
              <Card className="p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold">Membership requirements</h2>
                  <button onClick={() => setTab('recruitment')} className="text-sm font-semibold text-royal-600 hover:underline">
                    Full details
                  </button>
                </div>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {[...club.recruitment.eligibility, ...club.recruitment.requiredSkills].slice(0, 6).map((x) => (
                    <li key={x} className="rounded-lg bg-surface px-3 py-2 text-sm text-ink">
                      {x}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-sm text-ink-muted">
                  {club.joinMode === 'open' ? 'This club has open membership: join instantly with one click.' : 'Joining requires an application, reviewed by the club’s HR team.'}
                </p>
              </Card>
              {posts[0] && (
                <div>
                  <h2 className="mb-3 font-display text-lg font-semibold">Latest post</h2>
                  <PostCard post={posts[0]} />
                </div>
              )}
            </div>
            <div className="space-y-6">
              {club.board.length > 0 && (
              <Card className="p-5">
                <h2 className="mb-3 font-display text-[15px] font-semibold">Board</h2>
                <ul className="space-y-3">
                  {club.board.map((b) => (
                    <li key={b.name} className="flex items-center gap-3">
                      <Avatar name={b.name} size={36} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{b.name}</p>
                        <p className="truncate text-[12px] text-ink-muted">
                          {b.role} · {b.faculty}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
              )}
              <Card className="p-5">
                <h2 className="mb-3 font-display text-[15px] font-semibold">Upcoming events</h2>
                {upcoming.length === 0 ? (
                  <p className="text-sm text-ink-muted">No upcoming events right now.</p>
                ) : (
                  <ul className="space-y-3">
                    {upcoming.slice(0, 3).map((e) => (
                      <li key={e.id}>
                        <Link to={`/events/${e.id}`} className="flex gap-3 rounded-lg hover:bg-surface">
                          <div className="flex w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-navy-900 py-1.5 text-white">
                            <span className="text-[10px] font-bold uppercase text-gold-500">{formatDate(e.start, { month: 'short' })}</span>
                            <span className="font-display text-lg font-bold leading-none">{new Date(e.start).getDate()}</span>
                          </div>
                          <div className="min-w-0 py-0.5">
                            <p className="line-clamp-2 text-sm font-semibold text-ink">{e.title}</p>
                            <p className="truncate text-[12px] text-ink-muted">{e.location}</p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        )}

        {tab === 'posts' && (
          <div className="mx-auto max-w-2xl space-y-4">
            {posts.length === 0 ? <EmptyState icon={Newspaper} title="No posts yet" body="This club hasn’t published anything yet." /> : posts.map((p) => <PostCard key={p.id} post={p} />)}
          </div>
        )}

        {tab === 'events' && (
          <div className="space-y-8">
            <section>
              <h2 className="mb-3 font-display text-lg font-semibold">Upcoming</h2>
              {upcoming.length === 0 ? (
                <EmptyState icon={CalendarDays} title="No upcoming events" body="Check back soon. Members get notified as soon as a new event is published." />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {upcoming.map((e) => (
                    <EventCard key={e.id} event={e} />
                  ))}
                </div>
              )}
            </section>
            <section>
              <h2 className="mb-3 font-display text-lg font-semibold">Previous events</h2>
              {past.length === 0 ? (
                <EmptyState icon={CalendarX} title="No past events recorded" body="Past events will be listed here with attendance numbers." />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {past.map((e) => (
                    <Link key={e.id} to={`/events/${e.id}`} className="flex gap-3 rounded-2xl border border-line bg-white p-3 shadow-card hover:shadow-lift">
                      <SafeImage src={e.image} alt="" seed={e.id} className="h-20 w-28 shrink-0 rounded-xl grayscale-[35%]" />
                      <div className="min-w-0">
                        <p className="font-semibold text-ink">{e.title}</p>
                        <p className="text-[13px] text-ink-muted">{formatDate(e.start, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                        <p className="mt-1 text-[12px] text-ink-faint">
                          {e.attended.length} attended of {e.registrations.length} registered
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'recruitment' && (
          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <Card className="p-6">
              <h2 className="mb-5 font-display text-lg font-semibold">Recruitment {new Date().getFullYear()}/{(new Date().getFullYear() + 1) % 100}</h2>
              <RequirementsPanel club={club} />
            </Card>
            <div className="space-y-4">
              {user?.role === 'student' && (
              <Card className="p-5">
                <h3 className="font-display text-[15px] font-semibold">Your status</h3>
                <div className="mt-3">
                  {myClubIds.has(club.id) ? <Badge tone="green">Member</Badge> : <StatusBadge status={app?.status ?? 'not_applied'} />}
                </div>
                {app && !myClubIds.has(club.id) && (
                  <div className="mt-3 border-t border-line pt-3">{app.interview ? <p className="text-sm text-ink">Interview on {formatDate(app.interview.date + 'T00:00')} at {app.interview.startTime}</p> : <InterviewNotAnnounced />}</div>
                )}
                <div className="mt-4">
                  <ClubActionButton club={club} fullWidth />
                </div>
              </Card>
              )}
              {app?.interview && app.status === 'interview_scheduled' && <InterviewCard app={app} club={club} variant="compact" />}
            </div>
          </div>
        )}

        {tab === 'members' && (
          <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
            <Card className="p-6">
              <h2 className="mb-4 font-display text-lg font-semibold">Leadership & board</h2>
              <ul className="divide-y divide-line">
                {club.board.map((b) => (
                  <li key={b.name} className="flex items-center gap-3 py-3">
                    <Avatar name={b.name} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink">{b.name}</p>
                      <p className="text-[13px] text-ink-muted">{b.faculty}</p>
                    </div>
                    <Badge tone="blue">{b.role}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="p-6">
              <h2 className="font-display text-lg font-semibold">Members</h2>
              <p className="mb-4 text-sm text-ink-muted">{compactNumber(club.memberCount)} members in total. Members who joined through the hub are shown below.</p>
              {members.length === 0 ? (
                <p className="text-sm text-ink-faint">No hub members yet.</p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {members.map(({ m, u }) => (
                    <li key={u!.id} className="flex items-center gap-2.5">
                      <Avatar name={u!.name} src={u!.avatar} size={34} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{u!.name}</p>
                        <p className="truncate text-[12px] text-ink-faint">{m.department ?? u!.faculty}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
