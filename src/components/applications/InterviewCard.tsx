import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, MapPin, Video, UserRound, ExternalLink, Info } from 'lucide-react';
import type { Application, Club } from '../../types';
import { cn, interviewDate } from '../../lib/utils';
import { ClubLogo } from '../ui/Display';

function useCountdown(target: Date) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const ms = target.getTime() - now;
  if (ms <= 0) return null;
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return { d, h, m };
}

export function InterviewCard({ app, club, variant = 'full' }: { app: Application; club: Club; variant?: 'full' | 'compact' }) {
  const iv = app.interview!;
  const when = interviewDate(iv.date, iv.startTime);
  const cd = useCountdown(when);
  const dateStr = when.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  if (variant === 'compact') {
    return (
      <Link to="/applications" className="block rounded-2xl bg-navy-900 p-4 text-white transition-colors hover:bg-navy-800">
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-gold-200">Upcoming interview</p>
        <div className="mt-2.5 flex items-center gap-3">
          <ClubLogo club={club} size={38} className="ring-navy-900" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{club.name}</p>
            <p className="text-[13px] text-white/70">
              {dateStr.split(',')[0]}, {when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · {iv.startTime}
            </p>
          </div>
        </div>
        {cd && (
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[
              ['days', cd.d],
              ['hrs', cd.h],
              ['min', cd.m],
            ].map(([l, v]) => (
              <div key={l} className="rounded-lg bg-white/10 py-1.5">
                <p className="font-display text-lg font-bold tabular-nums leading-none">{v}</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wider text-white/60">{l}</p>
              </div>
            ))}
          </div>
        )}
      </Link>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-gold-100 bg-gradient-to-br from-gold-50 to-white">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
        <div className="flex shrink-0 flex-col items-center justify-center rounded-xl bg-navy-900 px-4 py-3 text-white sm:w-[104px]">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-200">{when.toLocaleDateString('en-GB', { month: 'short' })}</span>
          <span className="font-display text-3xl font-bold leading-none">{when.getDate()}</span>
          <span className="mt-1 text-[12px] text-white/70">{iv.startTime}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-[17px] font-semibold text-ink">
              {club.name} · {app.department}
            </h3>
          </div>
          <p className="mt-0.5 text-sm text-ink-muted">{dateStr} at {iv.startTime}</p>
          {cd ? (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-white px-2 py-1 text-[13px] font-semibold text-gold-700 ring-1 ring-gold-100">
              <CalendarClock className="h-4 w-4" />
              Starts in {cd.d > 0 && `${cd.d}d `}
              {cd.h}h {cd.m}m
            </p>
          ) : (
            <p className="mt-2 text-[13px] font-semibold text-ink-muted">This interview time has passed.</p>
          )}
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div className="flex gap-2">
              {iv.mode === 'online' ? <Video className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" /> : <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" />}
              <div className="min-w-0">
                <dt className="text-[12px] text-ink-faint">{iv.mode === 'online' ? 'Online meeting' : 'Location'}</dt>
                <dd className="font-medium text-ink">
                  {iv.location}
                  {iv.meetingLink && (
                    <a href={iv.meetingLink} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 text-royal-600 hover:underline">
                      Join link <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </dd>
              </div>
            </div>
            <div className="flex gap-2">
              <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" />
              <div className="min-w-0">
                <dt className="text-[12px] text-ink-faint">Contact person</dt>
                <dd className="font-medium text-ink">{iv.contactPerson}</dd>
                <dd className="select-all break-all text-[13px] text-ink-muted">{iv.contactEmail}</dd>
              </div>
            </div>
          </dl>
          {iv.instructions && (
            <div className={cn('mt-4 flex gap-2 rounded-lg bg-white p-3 text-[13px] leading-relaxed text-ink-muted ring-1 ring-line')}>
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-royal-600" />
              <p>{iv.instructions}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Shown wherever an interview would appear but none has been scheduled. Never invents a date. */
export function InterviewNotAnnounced() {
  return (
    <p className="inline-flex items-center gap-1.5 text-[13px] text-ink-muted">
      <CalendarClock className="h-4 w-4 text-ink-faint" />
      Interview date not announced yet
    </p>
  );
}
