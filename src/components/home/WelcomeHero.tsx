import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type TouchEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, CalendarHeart, ClipboardCheck, Compass, Megaphone, Sparkles, Ticket, Video } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { useSelectors } from '../../hooks/useSelectors';
import { ClubLogo } from '../ui/Display';
import { cn, interviewDate } from '../../lib/utils';
import type { Club } from '../../types';

type Phase = 'morning' | 'afternoon' | 'evening' | 'night';

function phaseOf(d: Date): Phase {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

const PHASE: Record<Phase, { hello: string; bg: string; line: string }> = {
  morning: { hello: 'Good morning', bg: 'from-[#0891B2] via-[#22B8D6] to-[#7EEBC0]', line: 'A fresh day on campus.' },
  afternoon: { hello: 'Good afternoon', bg: 'from-[#0E7490] via-[#0891B2] to-[#0EA5A4]', line: 'Plenty of day left to get involved.' },
  evening: { hello: 'Good evening', bg: 'from-[#164E63] via-[#0E7490] to-[#0891B2]', line: 'Winding down? Here’s what’s ahead.' },
  night: { hello: 'Still up', bg: 'from-[#0D3341] via-[#164E63] to-[#1C5E77]', line: 'Campus is quiet. Plan tomorrow in peace.' },
};

/** "today", "tomorrow", "on Thursday", "on 24 October" */
function whenWords(target: Date): string {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(target) - start(new Date())) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === 2) return 'the day after tomorrow';
  if (days < 7) return `on ${target.toLocaleDateString('en-GB', { weekday: 'long' })}`;
  return `on ${target.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
}
const timeWords = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

interface Slide {
  id: string;
  kicker: string;
  title: string;
  body: string;
  to: string;
  cta: string;
  icon: typeof Sparkles;
  club?: Club;
}

/** Scene art for the current time of day: drifting sun or moon, clouds or twinkling stars. */
function Sky({ phase }: { phase: Phase }) {
  const night = phase === 'night';
  const low = phase === 'evening' || phase === 'morning';
  return (
    <svg className="pointer-events-none absolute inset-x-0 top-0 h-[150px] w-full opacity-80 sm:inset-0 sm:h-full sm:opacity-100" viewBox="0 0 800 300" preserveAspectRatio="xMaxYMid slice" aria-hidden>
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={night ? '#CFFAFE' : '#A7F3D0'} stopOpacity=".55" />
          <stop offset="1" stopColor={night ? '#CFFAFE' : '#A7F3D0'} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="animate-drift" style={{ transformOrigin: '660px 110px' }}>
        <circle cx="660" cy={low ? 150 : 95} r="120" fill="url(#glow)" />
        {night ? (
          <>
            <circle cx="660" cy="95" r="34" fill="#ECFEFF" />
            <circle cx="676" cy="84" r="30" fill="#164E63" />
          </>
        ) : (
          <circle cx="660" cy={low ? 150 : 95} r="38" fill="#ECFEFF" fillOpacity=".92" />
        )}
      </g>
      {night ? (
        [
          [520, 40, 2],
          [580, 120, 1.6],
          [720, 50, 2.2],
          [760, 170, 1.4],
          [470, 150, 1.8],
          [610, 210, 1.5],
          [700, 230, 2],
        ].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" className="animate-twinkle" style={{ animationDelay: `${i * 0.45}s` }} />)
      ) : (
        <g fill="#fff" fillOpacity=".22">
          <g className="animate-cloud">
            <ellipse cx="520" cy="70" rx="46" ry="14" />
            <ellipse cx="548" cy="60" rx="28" ry="14" />
          </g>
          <g className="animate-cloud" style={{ animationDelay: '-9s', animationDuration: '34s' }}>
            <ellipse cx="740" cy="215" rx="54" ry="15" />
            <ellipse cx="770" cy="204" rx="30" ry="14" />
          </g>
        </g>
      )}
      {/* campus skyline */}
      <path
        d="M400 300V262h26v-18h22v18h18v-30h30v30h20v-14h28v14h22v-40h14l12-14 12 14h14v40h24v-22h32v22h20v-34h36v34h30v-16h28v16h52v38z"
        fill="#0D3341"
        fillOpacity={night ? 0.55 : 0.18}
      />
    </svg>
  );
}


const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Types each line out, holds it, erases it, then moves to the next. */
function Typewriter({ lines }: { lines: string[] }) {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState('');
  const [phase, setPhase] = useState<'typing' | 'hold' | 'erasing'>('typing');
  const key = lines.join('|');

  useEffect(() => {
    setI(0);
    setShown('');
    setPhase('typing');
  }, [key]);

  useEffect(() => {
    const line = lines[i % lines.length] ?? '';
    if (reducedMotion()) {
      setShown(line);
      const t = setTimeout(() => setI((x) => (x + 1) % lines.length), 5000);
      return () => clearTimeout(t);
    }
    let t: ReturnType<typeof setTimeout>;
    if (phase === 'typing') {
      if (shown.length < line.length) t = setTimeout(() => setShown(line.slice(0, shown.length + 1)), 28);
      else t = setTimeout(() => setPhase(lines.length > 1 ? 'hold' : 'hold'), 10);
    } else if (phase === 'hold') {
      if (lines.length < 2) return;
      t = setTimeout(() => setPhase('erasing'), 3800);
    } else {
      if (shown.length > 0) t = setTimeout(() => setShown(shown.slice(0, -2)), 12);
      else {
        setI((x) => (x + 1) % lines.length);
        setPhase('typing');
      }
    }
    return () => clearTimeout(t);
  }, [shown, phase, i, lines]);

  return (
    <p className="mt-2 min-h-[3.2em] max-w-md text-[15px] leading-relaxed text-white/90" aria-live="polite">
      <span className="sr-only">{lines[i % lines.length]}</span>
      <span aria-hidden>
        {shown}
        <span className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] bg-gold-100 motion-safe:animate-caret" />
      </span>
    </p>
  );
}

/** Club logos drifting up through the background like bubbles. */
function FloatingLogos({ clubs }: { clubs: Club[] }) {
  if (clubs.length === 0) return null;
  const spots = [
    { left: '6%', size: 30, dur: 17, delay: 0 },
    { left: '22%', size: 24, dur: 21, delay: -6 },
    { left: '38%', size: 34, dur: 19, delay: -11 },
    { left: '52%', size: 26, dur: 23, delay: -3 },
    { left: '64%', size: 30, dur: 18, delay: -14 },
    { left: '84%', size: 24, dur: 22, delay: -8 },
    { left: '94%', size: 28, dur: 20, delay: -16 },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 hidden overflow-hidden motion-safe:block" aria-hidden>
      {spots.map((s, i) => (
        <div key={i} className="absolute bottom-[-48px] animate-bubble opacity-0" style={{ left: s.left, animationDuration: `${s.dur}s`, animationDelay: `${s.delay}s` }}>
          <ClubLogo club={clubs[i % clubs.length]} size={s.size} className="ring-0 opacity-90 shadow-none" />
        </div>
      ))}
    </div>
  );
}

export function WelcomeHero() {
  const { user, data } = useStore();
  const { upcomingInterviews, myEvents, myClubIds, myAppByClub, clubById, suggestedClubs } = useSelectors();
  const [now, setNow] = useState(() => new Date());
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const phase = phaseOf(now);
  const p = PHASE[phase];
  const firstName = user!.name.replace(/^Dr\.\s*/, '').split(' ')[0];

  const slides = useMemo<Slide[]>(() => {
    const out: Slide[] = [];
    const nowMs = Date.now();

    if (user!.role === 'club_admin' && user!.managedClubId) {
      const club = clubById.get(user!.managedClubId)!;
      if (data.applications.some((a) => a.clubId === club.id && a.status === 'under_review'))
        out.push({ id: 'review', kicker: 'Waiting on you', title: 'New applications to review', body: `Students are hoping to join ${club.shortName}. Shortlist them or set up interviews.`, to: '/club-admin?tab=applications', cta: 'Review applications', icon: ClipboardCheck, club });
    }
    if (user!.role === 'platform_admin' && (data.clubs.some((c) => c.approval === 'pending') || data.events.some((e) => e.approval === 'pending')))
      out.push({ id: 'approvals', kicker: 'Waiting on you', title: 'Clubs and events need approval', body: 'New submissions are in the queue for the Student Activities Office.', to: '/admin', cta: 'Open approval queue', icon: ClipboardCheck });

    const iv = upcomingInterviews.find((a) => interviewDate(a.interview!.date, a.interview!.startTime).getTime() > nowMs);
    if (iv) {
      const club = clubById.get(iv.clubId)!;
      const when = interviewDate(iv.interview!.date, iv.interview!.startTime);
      out.push({
        id: 'iv',
        kicker: 'Your next step',
        title: `${club.shortName} interview ${whenWords(when)}`,
        body: `${timeWords(when)} · ${iv.interview!.mode === 'online' ? 'online' : iv.interview!.location}. ${iv.interview!.instructions.split('.')[0]}.`,
        to: '/applications',
        cta: 'See interview details',
        icon: Video,
        club,
      });
    }

    const nextEvent = myEvents.filter((e) => +new Date(e.start) > nowMs).sort((a, b) => +new Date(a.start) - +new Date(b.start))[0];
    if (nextEvent) {
      const club = clubById.get(nextEvent.clubId)!;
      out.push({ id: 'ev', kicker: 'You’re going', title: nextEvent.title, body: `${whenWords(new Date(nextEvent.start)).replace(/^./, (c) => c.toUpperCase())} at ${timeWords(new Date(nextEvent.start))}, ${nextEvent.location}.`, to: `/events/${nextEvent.id}`, cta: 'View event', icon: Ticket, club });
    }

    if (user!.role !== 'platform_admin') {
      const closing = data.clubs
        .filter((c) => c.approval === 'approved' && c.joinMode === 'application' && c.recruitment.status === 'open' && c.recruitment.deadline && +new Date(c.recruitment.deadline) > nowMs && !myClubIds.has(c.id) && !myAppByClub.has(c.id))
        .sort((a, b) => Number(user!.interests.includes(b.category)) - Number(user!.interests.includes(a.category)) || +new Date(a.recruitment.deadline!) - +new Date(b.recruitment.deadline!))[0];
      if (closing)
        out.push({ id: 'closing', kicker: 'Closing soon', title: `${closing.shortName} is recruiting`, body: `Applications close ${whenWords(new Date(closing.recruitment.deadline!))}. ${closing.tagline}`, to: `/clubs/${closing.id}?tab=recruitment`, cta: 'See requirements', icon: Megaphone, club: closing });
    }

    const fresh = data.posts.filter((x) => myClubIds.has(x.clubId)).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0];
    if (fresh) {
      const club = clubById.get(fresh.clubId)!;
      out.push({ id: 'post', kicker: 'From your clubs', title: `${club.shortName} just shared something`, body: fresh.text.split(/(?<=[.!?])\s/)[0], to: `/posts/${fresh.id}`, cta: 'Read the post', icon: CalendarHeart, club });
    }

    const pick = suggestedClubs.find((c) => user!.interests.includes(c.category)) ?? suggestedClubs[0];
    if (pick && user!.role !== 'platform_admin')
      out.push({ id: 'suggest', kicker: 'You might like', title: pick.name, body: pick.tagline, to: `/clubs/${pick.id}`, cta: 'Take a look', icon: Sparkles, club: pick });

    if (out.length === 0) out.push({ id: 'explore', kicker: 'Get started', title: 'Find your first club', body: 'Tech, art, sport, volunteering. There’s a community for you.', to: '/explore', cta: 'Explore clubs', icon: Compass });
    return out;
  }, [data, user, upcomingInterviews, myEvents, myClubIds, myAppByClub, clubById, suggestedClubs]);

  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [slides.length, index]);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const t = setTimeout(() => go(1), 6000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, paused, slides.length]);

  const [dir, setDir] = useState<1 | -1>(1);
  const go = (d: 1 | -1) => {
    setDir(d);
    setIndex((i) => (i + d + slides.length) % slides.length);
  };

  // Gentle parallax: the scene and the card follow the pointer.
  const heroRef = useRef<HTMLElement>(null);
  const onMove = (e: MouseEvent<HTMLElement>) => {
    if (reducedMotion() || !heroRef.current) return;
    const r = heroRef.current.getBoundingClientRect();
    heroRef.current.style.setProperty('--mx', String(((e.clientX - r.left) / r.width - 0.5) * 2));
    heroRef.current.style.setProperty('--my', String(((e.clientY - r.top) / r.height - 0.5) * 2));
  };
  const onLeave = () => {
    heroRef.current?.style.setProperty('--mx', '0');
    heroRef.current?.style.setProperty('--my', '0');
  };

  // Swipe between highlights on touch screens.
  const touchX = useRef<number | null>(null);
  const onTouchStart = (e: TouchEvent) => (touchX.current = e.touches[0].clientX);
  const onTouchEnd = (e: TouchEvent) => {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    touchX.current = null;
  };

  // Several personal lines, built from what is going on for this student.
  const lines = useMemo(() => {
    const out: string[] = [];
    for (const s of slides) {
      if (s.id === 'iv') out.push(`Your ${s.club!.shortName} interview is ${s.title.split(' interview ')[1]}. You’ve got this.`);
      if (s.id === 'ev') out.push(`You’re all set for ${s.title}.`);
      if (s.id === 'review') out.push('Students are waiting to hear back from your club.');
      if (s.id === 'approvals') out.push('New clubs and events are waiting for your decision.');
      if (s.id === 'closing') out.push(`${s.club!.shortName} is looking for new members. Don’t miss the deadline.`);
      if (s.id === 'post') out.push(`${s.club!.shortName} has something new for you.`);
      if (s.id === 'suggest') out.push(`Have you met ${s.club!.name.replace(/^MIU /, '')} yet?`);
    }
    out.push(p.line);
    return out.slice(0, 5);
  }, [slides, p.line]);

  const floaters = useMemo(() => {
    const mine = data.clubs.filter((c) => myClubIds.has(c.id));
    const rest = suggestedClubs.filter((c) => !myClubIds.has(c.id));
    return [...mine, ...rest].slice(0, 7);
  }, [data.clubs, myClubIds, suggestedClubs]);

  const slide = slides[Math.min(index, slides.length - 1)];
  const quick =
    user!.role === 'platform_admin'
      ? [
          { to: '/admin', label: 'Approvals' },
          { to: '/events', label: 'Browse events' },
          { to: '/analytics', label: 'Analytics' },
        ]
      : [
          { to: '/explore', label: 'Find a club' },
          { to: '/events', label: 'What’s on' },
          { to: user!.role === 'club_admin' ? '/club-admin' : '/applications', label: user!.role === 'club_admin' ? 'My club' : 'My applications' },
        ];

  const par = (k: number): CSSProperties => ({ transform: `translate3d(calc(var(--mx, 0) * ${k}px), calc(var(--my, 0) * ${k * 0.6}px), 0)`, transition: 'transform .35s ease-out' });

  return (
    <section
      ref={heroRef}
      aria-label="Welcome"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className={cn('relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br text-white shadow-card motion-safe:animate-hue', p.bg)}
      style={{ backgroundSize: '200% 200%' }}
    >
      <div className="absolute inset-0" style={par(-14)}>
        <Sky phase={phase} />
      </div>
      <FloatingLogos clubs={floaters} />
      {phase === 'night' && <span className="pointer-events-none absolute left-[55%] top-[12%] hidden h-[2px] w-24 rotate-[-18deg] rounded-full bg-gradient-to-r from-white to-transparent motion-safe:block motion-safe:animate-shoot" aria-hidden />}

      <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center">
        <div className="min-w-0">
          <p className="motion-safe:animate-rise text-[13px] font-medium text-white/80">
            {now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} · {timeWords(now)}
          </p>
          <h1 className="mt-1 flex flex-wrap items-center gap-x-3 font-display text-[30px] font-bold leading-tight motion-safe:animate-rise sm:text-[36px]" style={{ animationDelay: '80ms' }}>
            <span>
              {p.hello}, {firstName}
              {phase === 'night' ? '?' : ''}
            </span>
            <span className="inline-block origin-[70%_80%] motion-safe:animate-wave" aria-hidden>
              <svg viewBox="0 0 24 24" className="h-8 w-8 sm:h-9 sm:w-9" fill="none" stroke="#A7F3D0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 11V6a2 2 0 0 0-4 0v1M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8" />
                <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
              </svg>
            </span>
          </h1>
          <Typewriter lines={lines} />
          <div className="mt-4 flex flex-wrap gap-2">
            {quick.map((a, i) => (
              <Link
                key={a.to}
                to={a.to}
                style={{ animationDelay: `${200 + i * 90}ms` }}
                className="rounded-lg bg-white/15 px-3 py-1.5 text-[13px] font-semibold text-white ring-1 ring-white/25 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-white/25 motion-safe:animate-rise"
              >
                {a.label}
              </Link>
            ))}
          </div>
        </div>

        <div
          className="min-w-0 [perspective:1000px]"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          aria-roledescription="carousel"
          aria-label="Things for you"
        >
          <div
            className="relative overflow-hidden rounded-2xl bg-white/95 p-4 text-ink shadow-lift ring-1 ring-white/60 motion-safe:animate-rise sm:p-5"
            style={{ transform: 'rotateY(calc(var(--mx, 0) * 4deg)) rotateX(calc(var(--my, 0) * -4deg))', transition: 'transform .35s ease-out', animationDelay: '150ms' }}
          >
            {slides.length > 1 && (
              <div className="absolute right-3 top-3 z-10 flex gap-1">
                <button onClick={() => go(-1)} aria-label="Previous highlight" className="rounded-md p-1 text-ink-faint transition-colors hover:bg-surface hover:text-ink">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button onClick={() => go(1)} aria-label="Next highlight" className="rounded-md p-1 text-ink-faint transition-colors hover:bg-surface hover:text-ink">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
            <div key={slide.id} className={cn('flex h-[158px] gap-4', dir === 1 ? 'motion-safe:animate-slide-next' : 'motion-safe:animate-slide-prev')} aria-live={paused ? 'polite' : 'off'}>
              {slide.club ? (
                <span className="motion-safe:animate-pop">
                  <ClubLogo club={slide.club} size={52} className="ring-0" />
                </span>
              ) : (
                <span className="inline-flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl bg-royal-50 text-royal-600 motion-safe:animate-pop">
                  <slide.icon className="h-6 w-6" />
                </span>
              )}
              <div className="min-w-0 flex-1 pr-12">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-royal-700">
                  <slide.icon className="h-3.5 w-3.5" /> {slide.kicker}
                </p>
                <h2 className="mt-1 line-clamp-2 font-display text-[18px] font-semibold leading-snug text-ink">{slide.title}</h2>
                <p className="mt-1 line-clamp-2 text-[14px] text-ink-muted">{slide.body}</p>
                <Link to={slide.to} className="group mt-3 inline-flex items-center gap-1 text-[14px] font-semibold text-royal-600 hover:text-royal-700">
                  {slide.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
            {slides.length > 1 && (
              <div className="mt-4 flex items-center gap-1.5" role="tablist" aria-label="Choose highlight">
                {slides.map((s, i) => (
                  <button
                    key={s.id}
                    role="tab"
                    aria-selected={i === index}
                    aria-label={s.kicker}
                    onClick={() => {
                      setDir(i >= index ? 1 : -1);
                      setIndex(i);
                    }}
                    className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-line"
                  >
                    {i === index && <span key={`${s.id}-${paused}`} className={cn('absolute inset-y-0 left-0 rounded-full bg-royal-600', paused ? 'w-full' : 'animate-progress')} />}
                    {i < index && <span className="absolute inset-0 rounded-full bg-royal-200" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
