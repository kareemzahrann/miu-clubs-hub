import { Check, X } from 'lucide-react';
import type { Application, ApplicationStatus } from '../../types';
import { APPLICATION_STATUS_LABEL } from '../../types';
import { cn, formatDate } from '../../lib/utils';

// SR-14: Submitted → Under review → Interview → Accepted / Rejected. Shortlisted only appears if a club used it.
export function StatusTimeline({ app }: { app: Application }) {
  const FLOW: ApplicationStatus[] = ['submitted', 'under_review', ...(app.history.some((h) => h.status === 'shortlisted') || app.status === 'shortlisted' ? (['shortlisted'] as const) : []), 'interview_scheduled', 'accepted'];
  const rejected = app.status === 'rejected';
  const reachedIdx = rejected
    ? Math.max(...app.history.filter((h) => h.status !== 'rejected').map((h) => FLOW.indexOf(h.status)), 0)
    : FLOW.indexOf(app.status);
  const at = (s: ApplicationStatus) => app.history.find((h) => h.status === s)?.at;
  const steps = rejected ? [...FLOW.slice(0, reachedIdx + 1), 'rejected' as const] : FLOW;

  return (
    <ol className="flex w-full items-start" aria-label="Application progress">
      {steps.map((s, i) => {
        const idx = s === 'rejected' ? reachedIdx + 1 : FLOW.indexOf(s);
        const done = s === 'rejected' ? true : idx <= reachedIdx;
        const current = s === app.status;
        const when = at(s);
        return (
          <li key={s} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && <span className={cn('absolute right-1/2 top-3 h-0.5 w-full -translate-y-1/2', done ? (s === 'rejected' ? 'bg-red-300' : 'bg-royal-500') : 'bg-line')} aria-hidden />}
            <span
              className={cn(
                'relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 text-[11px] font-bold',
                s === 'rejected' ? 'border-red-500 bg-red-500 text-white' : done ? 'border-royal-600 bg-royal-600 text-white' : 'border-line bg-white text-ink-faint',
                current && s !== 'rejected' && 'ring-4 ring-royal-100',
              )}
            >
              {s === 'rejected' ? <X className="h-3.5 w-3.5" /> : done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className={cn('mt-1.5 px-1 text-[11px] font-semibold leading-tight sm:text-[12px]', current ? 'text-ink' : done ? 'text-ink-muted' : 'text-ink-faint')}>{APPLICATION_STATUS_LABEL[s]}</span>
            {when && <span className="hidden text-[11px] text-ink-faint sm:block">{formatDate(when, { day: 'numeric', month: 'short' })}</span>}
          </li>
        );
      })}
    </ol>
  );
}
