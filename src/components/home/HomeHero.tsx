import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Drama, Laptop, Music2, Palette, Search, Users, type LucideIcon } from 'lucide-react';
import { useSelectors } from '../../hooks/useSelectors';
import { useStore } from '../../store/AppStore';
import { ClubLogo, RecruitmentBadge } from '../ui/Display';
import { CampusScene } from './CampusScene';
import { cn } from '../../lib/utils';
import { CLUB_LOGOS } from '../../lib/clubLogos';
import type { Club } from '../../types';

import campusPhoto from '../../assets/campus.jpg';

/** Hero background: the real MIU campus photo (AI-upscaled, nothing added at the sides). The illustrated scene underneath is a fallback. */
const CAMPUS_PHOTO = campusPhoto;

function HeroBackdrop() {
  const [ok, setOk] = useState(false);
  return (
    <div className="absolute inset-0 -z-10">
      <CampusScene className="absolute inset-0 h-full w-full" />
      <img src={CAMPUS_PHOTO} alt="" onLoad={() => setOk(true)} onError={() => setOk(false)} className={cn('absolute inset-0 h-full w-full object-cover object-[50%_42%] transition-opacity duration-700', ok ? 'opacity-100' : 'opacity-0')} />
      {/* light haze at the top so the navy menu reads on the sky, like the template */}
      <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-white/55 via-white/20 to-transparent" />
      {/* bright and sunny like the template: only a soft shade right behind the white text */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_42%_34%_at_50%_58%,rgba(10,26,51,.45),transparent_75%)]" />
    </div>
  );
}

/** Per-club look for the template-style cards: round icon colour and pastel background. */
const CLUB_LOOK: Record<string, { icon: LucideIcon; circle: string; tint: string }> = {
  acpc: { icon: Laptop, circle: '#6E8EF2', tint: '#EAF0FD' },
  warsha: { icon: Palette, circle: '#F26B6B', tint: '#FDECEC' },
  utopia: { icon: Users, circle: '#52C285', tint: '#E8F6EE' },
  theatre: { icon: Drama, circle: '#A55EF0', tint: '#F3EBFD' },
  tuners: { icon: Music2, circle: '#F6C744', tint: '#FDF6E1' },
};
const DEFAULT_LOOK = { icon: Users, circle: '#3AC2B2', tint: '#E6F7F5' };

/** A club card in the moving loop, styled like the template's category cards. */
function ClubTile({ club }: { club: Club }) {
  const look = CLUB_LOOK[club.id] ?? DEFAULT_LOOK;
  const [imgOk, setImgOk] = useState(true);
  return (
    <Link
      to={`/clubs/${club.id}`}
      className="group relative flex h-[180px] w-[206px] shrink-0 flex-col overflow-hidden rounded-xl border border-white bg-white shadow-[0_6px_18px_rgba(16,40,75,0.08)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(16,40,75,0.14)]"
      style={{ backgroundColor: look.tint }}
    >
      {imgOk && (
        <img
          src={club.cover}
          alt=""
          onError={() => setImgOk(false)}
          className="absolute inset-y-0 right-0 h-full w-[75%] object-cover opacity-90 transition-transform duration-500 [mask-image:linear-gradient(90deg,transparent,#000_65%)] group-hover:scale-105"
        />
      )}
      <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${look.tint} 18%, ${look.tint}cc 45%, transparent 100%)` }} />
      <div className="relative flex h-full flex-col p-5">
        {CLUB_LOGOS[club.id] ? (
          <ClubLogo club={club} size={58} className="shadow-[0_4px_12px_rgba(16,40,75,0.18)] ring-2 ring-white transition-transform duration-300 group-hover:scale-110" />
        ) : (
          <span className="inline-flex h-[54px] w-[54px] items-center justify-center rounded-full shadow-sm" style={{ backgroundColor: look.circle }}>
            <look.icon className="h-6 w-6 text-navy-900" strokeWidth={2.2} />
          </span>
        )}
        <p className="mt-auto font-hero text-[15px] font-semibold leading-snug text-navy-900">{club.name}</p>
        <ArrowRight className="mt-2 h-5 w-5 text-gold-500 transition-transform group-hover:translate-x-1" />
      </div>
    </Link>
  );
}

/** One continuous loop of club cards. The list is drawn twice and slid by half, so it never ends. Pauses on hover. */
function ClubLoop({ clubs }: { clubs: Club[] }) {
  return (
    <div className="group/marquee relative overflow-hidden motion-reduce:overflow-x-auto [mask-image:linear-gradient(90deg,transparent,#000_5%,#000_95%,transparent)]">
      <div className="flex w-max gap-5 py-4 group-hover/marquee:[animation-play-state:paused] motion-safe:animate-marquee" style={{ animationDuration: `${clubs.length * 5}s` }}>
        {[...clubs, ...clubs].map((c, i) => (
          <div key={`${c.id}-${i}`} aria-hidden={i >= clubs.length || undefined} className="flex">
            <ClubTile club={c} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function HomeHero() {
  const { approvedClubs } = useSelectors();
  const { user } = useStore();
  // The quiz is for students choosing a club.
  const isStudentUser = user?.role === 'student';
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => boxRef.current && !boxRef.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const matches = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!n) return [];
    return approvedClubs.filter((c) => [c.name, c.shortName, c.category, c.tagline].some((t) => t.toLowerCase().includes(n))).slice(0, 6);
  }, [q, approvedClubs]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (open && matches[active]) return nav(`/clubs/${matches[active].id}`);
    if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!matches.length) return;
    if (e.key === 'ArrowDown') (e.preventDefault(), setActive((a) => (a + 1) % matches.length));
    if (e.key === 'ArrowUp') (e.preventDefault(), setActive((a) => (a - 1 + matches.length) % matches.length));
    if (e.key === 'Escape') setOpen(false);
  };

  return (
    <section aria-label="Find your community" className="relative -mt-6 mb-10 mx-[calc(50%-50vw)] bg-[#F8F8F9]">
      {/* full-width photo band; the top bar floats over it */}
      <div className="relative isolate z-10 flex min-h-[600px] items-center overflow-x-clip pb-28 pt-28 sm:min-h-[690px] sm:pb-32 sm:pt-28">
        <HeroBackdrop />
        <div className="relative z-20 mx-auto w-full max-w-4xl px-5 text-center text-white">
          <p className="font-hero text-[12px] font-semibold uppercase tracking-[0.38em] text-white drop-shadow-[0_1px_6px_rgba(10,26,51,0.45)] motion-safe:animate-rise sm:text-[14px]">Student Activities &amp; Clubs</p>
          <h1 className="mt-5 font-hero text-[36px] font-bold leading-[1.08] tracking-[-0.01em] drop-shadow-[0_2px_14px_rgba(10,26,51,0.45)] motion-safe:animate-rise sm:text-[56px] lg:text-[64px]" style={{ animationDelay: '80ms' }}>
            Find your community at
            <span className="relative mx-auto block w-fit pb-3">
              <span className="inline-block font-brush text-[68px] font-normal leading-[1.15] text-gold-500 [-webkit-text-stroke:1.5px_#B51224] drop-shadow-[0_2px_10px_rgba(255,255,255,.3)] sm:text-[100px] lg:text-[112px]">MIU</span>
              {/* red brush stroke under MIU */}
              <svg viewBox="0 0 240 26" className="absolute -bottom-1 left-1/2 h-5 w-[125%] -translate-x-[48%] sm:h-7" aria-hidden>
                <path d="M6 20 C 70 8, 160 4, 234 6" fill="none" stroke="#B51224" strokeWidth="7" strokeLinecap="round" className="motion-safe:animate-draw" style={{ strokeDasharray: 240 }} />
              </svg>
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-[520px] font-hero text-[16px] font-medium leading-relaxed text-white drop-shadow-[0_1px_8px_rgba(10,26,51,0.6)] motion-safe:animate-rise sm:text-[18px]" style={{ animationDelay: '160ms' }}>
            Explore student clubs, organizations, and communities on campus — built by students, for students.
          </p>

          <div ref={boxRef} className="relative mx-auto mt-9 max-w-[710px] text-left motion-safe:animate-rise" style={{ animationDelay: '240ms' }}>
            <form onSubmit={submit} role="search">
              <label htmlFor="hero-search" className="sr-only">
                Which club are you interested in?
              </label>
              <Search className="pointer-events-none absolute left-6 top-1/2 h-6 w-6 -translate-y-1/2 text-gold-500" strokeWidth={2.4} />
              <input
                id="hero-search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setOpen(true);
                  setActive(0);
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={onKey}
                autoComplete="off"
                placeholder="Which club are you interested in?"
                role="combobox"
                aria-expanded={open && matches.length > 0}
                aria-controls="hero-search-list"
                className="h-14 w-full rounded-full border border-transparent bg-white pl-16 pr-6 font-hero text-[16px] text-ink shadow-[0_12px_32px_rgba(10,26,51,0.22)] placeholder:text-ink-muted focus:outline-none focus:ring-4 focus:ring-gold-100 sm:h-[62px]"
              />
            </form>
            {open && q.trim() && (
              <ul id="hero-search-list" role="listbox" className="absolute inset-x-0 top-full z-30 mt-2 animate-fade-in overflow-hidden rounded-2xl border border-line bg-white py-1.5 text-ink shadow-lift">
                {matches.length === 0 ? (
                  <li className="px-4 py-3 text-sm text-ink-muted">No clubs match “{q.trim()}”. Press Enter to search posts and events.</li>
                ) : (
                  matches.map((c, i) => (
                    <li key={c.id} role="option" aria-selected={i === active}>
                      <Link to={`/clubs/${c.id}`} onMouseEnter={() => setActive(i)} className={cn('flex items-center gap-3 px-4 py-2.5', i === active && 'bg-royal-50')}>
                        <ClubLogo club={c} size={34} className="ring-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink">{c.name}</span>
                          <span className="block truncate text-[12px] text-ink-faint">{c.category}</span>
                        </span>
                        {c.recruitment.status === 'open' && <RecruitmentBadge status="open" />}
                      </Link>
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>
        </div>

        {/* soft pink-white wave into the page, like the template */}
        <svg className="absolute inset-x-0 bottom-[-1px] h-20 w-full sm:h-28" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="hero-wave" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FBEAEE" />
              <stop offset="1" stopColor="#F8F8F9" />
            </linearGradient>
          </defs>
          <path d="M0 28 C 260 70, 560 92, 820 70 C 1060 50, 1280 40, 1440 70 L1440 120 L0 120 Z" fill="url(#hero-wave)" />
        </svg>
      </div>

      {/* Don't know which club? */}
      <div className="mx-auto max-w-[1320px] px-4 pb-6 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="flex items-center gap-5 font-hero text-[24px] font-bold text-navy-900 sm:text-[28px]">
              <span className="h-[2px] w-8 bg-gold-500" aria-hidden />
              Don’t know which club?
            </h2>
            <p className="mt-2 font-hero text-[15px] text-ink-muted sm:text-[16px]">
              {isStudentUser ? 'Take a short quiz and we’ll match you with a club, or browse them all below.' : 'Browse the clubs on campus.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {isStudentUser && (
            <Link to="/quiz" className="inline-flex h-10 items-center gap-2 rounded-full bg-gold-500 px-5 font-hero text-[14px] font-semibold text-white transition-colors hover:bg-gold-700">
              Take the club quiz
            </Link>
            )}
            <Link to="/explore" className="group inline-flex items-center gap-3 font-hero text-[14px] font-semibold text-gold-500 hover:text-gold-700">
              View all clubs <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
        <div className="mt-5">
          <ClubLoop clubs={approvedClubs} />
        </div>
      </div>
    </section>
  );
}
