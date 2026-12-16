import { useState } from 'react';
import { CalendarCheck, MapPin, Video } from 'lucide-react';
import type { Application } from '../../types';
import { useStore } from '../../store/AppStore';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { cn, interviewDate } from '../../lib/utils';

/** SR-15: the student books one free interview time. Booked times aren't offered to anyone else. */
export function SlotPicker({ app, onDone }: { app: Application; onDone?: () => void }) {
  const { data, bookSlot } = useStore();
  const toast = useToast();
  const now = new Date();
  const slots = data.interviewSlots
    .filter((s) => s.clubId === app.clubId && (!s.bookedBy || s.bookedBy === app.id) && interviewDate(s.date, s.startTime) > now)
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  const [pick, setPick] = useState<string | undefined>(app.slotId);

  if (!slots.length) return <p className="rounded-lg bg-surface px-3 py-2.5 text-sm text-ink-muted">No free times are left right now. The club has been told and will add more.</p>;

  const days = [...new Set(slots.map((s) => s.date))];
  return (
    <div className="space-y-3">
      {days.map((d) => (
        <div key={d}>
          <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
            {interviewDate(d, '12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Times on ${d}`}>
            {slots
              .filter((s) => s.date === d)
              .map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={pick === s.id}
                  onClick={() => setPick(s.id)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition',
                    pick === s.id ? 'border-royal-600 bg-royal-600 text-white' : 'border-line bg-white text-ink hover:border-royal-400',
                  )}
                >
                  {s.mode === 'online' ? <Video className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
                  {s.startTime}
                  <span className={cn('text-[11px] font-medium', pick === s.id ? 'text-white/80' : 'text-ink-faint')}>{s.durationMin} min</span>
                </button>
              ))}
          </div>
        </div>
      ))}
      {pick && (
        <p className="text-[13px] text-ink-muted">
          {(() => {
            const s = slots.find((x) => x.id === pick)!;
            return s.mode === 'online' ? 'Online meeting (link shared after booking)' : s.location;
          })()}
        </p>
      )}
      <Button
        disabled={!pick || pick === app.slotId}
        onClick={async () => {
          const r = await bookSlot(app.id, pick!);
          if (!r.ok) return toast.error('Couldn’t book', r.error);
          toast.success(app.slotId ? 'Interview time changed' : 'Interview booked', 'The club has been notified.');
          onDone?.();
        }}
      >
        <CalendarCheck className="h-4 w-4" /> {app.slotId ? 'Change to this time' : 'Book this time'}
      </Button>
    </div>
  );
}
