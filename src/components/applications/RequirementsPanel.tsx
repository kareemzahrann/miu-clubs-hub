import { CalendarClock, CheckCircle2, FileText, GraduationCap, Layers, ListChecks, Sparkles } from 'lucide-react';
import type { Club } from '../../types';
import { RecruitmentBadge } from '../ui/Display';
import { daysUntil, formatDate } from '../../lib/utils';
import type { ReactNode } from 'react';

function Block({ icon: Icon, title, items, empty }: { icon: typeof Sparkles; title: string; items: string[]; empty?: string }) {
  return (
    <div>
      <h4 className="mb-2 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
        <Icon className="h-4 w-4 text-royal-600" /> {title}
      </h4>
      {items.length ? (
        <ul className="space-y-1.5">
          {items.map((i) => (
            <li key={i} className="flex gap-2 text-sm text-ink">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              {i}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-faint">{empty ?? 'None'}</p>
      )}
    </div>
  );
}

export function RequirementsPanel({ club, footer }: { club: Club; footer?: ReactNode }) {
  const r = club.recruitment;
  const left = r.deadline ? daysUntil(r.deadline) : null;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-surface p-4">
        <RecruitmentBadge status={r.status} />
        <span className="flex items-center gap-1.5 text-sm text-ink">
          <CalendarClock className="h-4 w-4 text-ink-faint" />
          {r.startDate && new Date(r.startDate) > new Date() ? (
            <>
              Opens <strong>{formatDate(r.startDate, { weekday: 'long', day: 'numeric', month: 'long' })}</strong>
              {r.deadline && <span className="text-ink-muted">· closes {formatDate(r.deadline, { day: 'numeric', month: 'long' })}</span>}
            </>
          ) : r.deadline ? (
            <>
              {r.startDate && <span className="text-ink-muted">Opened {formatDate(r.startDate, { day: 'numeric', month: 'short' })} ·</span>} Apply by <strong>{formatDate(r.deadline, { weekday: 'long', day: 'numeric', month: 'long' })}</strong>
              {left !== null && left >= 0 && <span className="text-ink-muted">({left === 0 ? 'today' : `${left} day${left === 1 ? '' : 's'} left`})</span>}
            </>
          ) : club.joinMode === 'open' ? (
            'Open membership, no deadline'
          ) : (
            'Deadline to be announced'
          )}
        </span>
      </div>

      <div>
        <h4 className="mb-2 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          <Layers className="h-4 w-4 text-royal-600" /> Open positions
        </h4>
        <div className="flex flex-wrap gap-2">
          {r.departments.map((d) => (
            <span key={d} className="rounded-lg border border-line bg-white px-2.5 py-1 text-[13px] font-medium text-ink">
              {d}
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Block icon={Sparkles} title="Required skills" items={r.requiredSkills} empty="No specific skills required" />
        <Block icon={GraduationCap} title="Preferred experience" items={r.preferredExperience} empty="No prior experience needed" />
        <Block icon={ListChecks} title="Eligibility" items={r.eligibility} />
        <Block icon={FileText} title="Documents & portfolio" items={[...r.documents, ...(r.portfolioRequired ? ['A portfolio link is required for this club'] : [])]} empty="No documents needed" />
      </div>

      <div>
        <h4 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.06em] text-ink-muted">Application process</h4>
        <ol className="relative space-y-3 border-l-2 border-line pl-6">
          {r.process.map((step, i) => (
            <li key={step} className="relative">
              <span className="absolute -left-[33px] flex h-6 w-6 items-center justify-center rounded-full bg-navy-900 text-[12px] font-bold text-white">{i + 1}</span>
              <p className="text-sm text-ink">{step}</p>
            </li>
          ))}
        </ol>
      </div>
      {footer}
    </div>
  );
}
