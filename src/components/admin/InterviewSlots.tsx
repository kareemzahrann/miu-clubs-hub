import { useMemo, useState } from 'react';
import { CalendarPlus, MapPin, Trash2, Video } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { Badge, Card, EmptyState } from '../ui/Display';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Form';
import { useToast } from '../ui/Toast';
import { dateKey, interviewDate } from '../../lib/utils';

/** SR-15: the club creates interview times; students pick one, and a time can't be booked twice. */
export function InterviewSlots({ clubId, onOpenApp }: { clubId: string; onOpenApp: (id: string) => void }) {
  const { data, user, createSlots, deleteSlot } = useStore();
  const toast = useToast();
  const [f, setF] = useState({
    date: dateKey(new Date(Date.now() + 3 * 86_400_000)),
    startTime: '13:00',
    count: '4',
    durationMin: '20',
    gapMin: '5',
    mode: 'in_person' as 'in_person' | 'online',
    location: '',
    meetingLink: '',
    instructions: 'Please arrive 5 minutes early and bring your student ID.',
  });
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const slots = useMemo(() => data.interviewSlots.filter((s) => s.clubId === clubId).sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime)), [data.interviewSlots, clubId]);
  const appById = new Map(data.applications.map((a) => [a.id, a]));
  const waiting = data.applications.filter((a) => a.clubId === clubId && a.status === 'interview_scheduled' && !a.slotId);

  const create = async () => {
    if (f.mode === 'in_person' && !f.location.trim()) return setErr('Add a room or meeting point.');
    if (f.mode === 'online' && !/^https?:\/\/\S+/.test(f.meetingLink)) return setErr('Add a meeting link starting with https://');
    setErr('');
    const r = await createSlots({
      clubId,
      date: f.date,
      startTime: f.startTime,
      count: Math.max(1, Math.min(20, Number(f.count) || 1)),
      durationMin: Math.max(5, Number(f.durationMin) || 20),
      gapMin: Math.max(0, Number(f.gapMin) || 0),
      mode: f.mode,
      location: f.mode === 'online' ? 'Online meeting' : f.location.trim(),
      meetingLink: f.mode === 'online' ? f.meetingLink : undefined,
      instructions: f.instructions,
      contactPerson: user?.name ?? '',
      contactEmail: user?.email ?? '',
    });
    r.ok ? toast.success(`${r.value} interview time${r.value === 1 ? '' : 's'} added`, 'Invited applicants can book them now.') : toast.error(r.error);
  };

  const days = [...new Set(slots.map((s) => s.date))];
  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <Card className="h-fit p-5">
        <h3 className="mb-4 font-display text-[15px] font-semibold">Add interview times</h3>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date" htmlFor="sl-date">
              <Input id="sl-date" type="date" value={f.date} onChange={set('date')} />
            </Field>
            <Field label="First time" htmlFor="sl-time">
              <Input id="sl-time" type="time" value={f.startTime} onChange={set('startTime')} />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="How many" htmlFor="sl-count">
              <Input id="sl-count" type="number" min={1} max={20} value={f.count} onChange={set('count')} />
            </Field>
            <Field label="Length (min)" htmlFor="sl-dur">
              <Input id="sl-dur" type="number" min={5} value={f.durationMin} onChange={set('durationMin')} />
            </Field>
            <Field label="Break (min)" htmlFor="sl-gap">
              <Input id="sl-gap" type="number" min={0} value={f.gapMin} onChange={set('gapMin')} />
            </Field>
          </div>
          <Field label="Format" htmlFor="sl-mode">
            <Select id="sl-mode" value={f.mode} onChange={set('mode')}>
              <option value="in_person">In person</option>
              <option value="online">Online</option>
            </Select>
          </Field>
          {f.mode === 'in_person' ? (
            <Field label="Room" htmlFor="sl-loc">
              <Input id="sl-loc" value={f.location} onChange={set('location')} placeholder="Room 204, Building A" />
            </Field>
          ) : (
            <Field label="Meeting link" htmlFor="sl-link">
              <Input id="sl-link" value={f.meetingLink} onChange={set('meetingLink')} placeholder="https://meet.google.com/…" />
            </Field>
          )}
          <Field label="Instructions" htmlFor="sl-ins">
            <Textarea id="sl-ins" value={f.instructions} onChange={set('instructions')} className="min-h-[64px]" />
          </Field>
          {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
          <Button onClick={create}>
            <CalendarPlus className="h-4 w-4" /> Add times
          </Button>
        </div>
      </Card>

      <div className="space-y-4">
        {waiting.length > 0 && (
          <p className="rounded-xl bg-gold-50 px-4 py-3 text-sm text-gold-700">
            {waiting.length} invited applicant{waiting.length === 1 ? ' hasn’t' : 's haven’t'} booked a time yet: {waiting.map((a) => a.name).join(', ')}.
          </p>
        )}
        {slots.length === 0 ? (
          <EmptyState icon={CalendarPlus} title="No interview times yet" body="Add times on the left, then invite applicants from the Applications tab." />
        ) : (
          days.map((d) => (
            <Card key={d} className="overflow-hidden">
              <div className="border-b border-line bg-surface px-5 py-2.5 text-[13px] font-semibold text-ink">
                {interviewDate(d, '12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
              </div>
              <ul className="divide-y divide-line">
                {slots
                  .filter((s) => s.date === d)
                  .map((s) => {
                    const a = s.bookedBy ? appById.get(s.bookedBy) : undefined;
                    const past = interviewDate(s.date, s.startTime) < new Date();
                    return (
                      <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5 text-sm">
                        <span className="w-14 font-semibold tabular-nums text-ink">{s.startTime}</span>
                        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-ink-muted">
                          {s.mode === 'online' ? <Video className="h-4 w-4 shrink-0" /> : <MapPin className="h-4 w-4 shrink-0" />}
                          <span className="truncate">{s.location}</span> · {s.durationMin} min
                        </span>
                        {a ? (
                          <button onClick={() => onOpenApp(a.id)} className="font-semibold text-royal-700 hover:underline">
                            {a.name}
                          </button>
                        ) : past ? (
                          <Badge>Passed</Badge>
                        ) : (
                          <Badge tone="green">Free</Badge>
                        )}
                        {!a && !past && (
                          <button
                            aria-label={`Remove ${s.startTime}`}
                            onClick={async () => {
                              const r = await deleteSlot(s.id);
                              if (!r.ok) toast.error(r.error);
                            }}
                            className="rounded-lg p-1.5 text-ink-faint hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </li>
                    );
                  })}
              </ul>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
