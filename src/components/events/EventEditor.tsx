import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ClubEvent, EventType, ScheduleItem } from '../../types';
import { EVENT_TYPES } from '../../types';
import { useStore } from '../../store/AppStore';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Checkbox, Field, Input, Select, Textarea } from '../ui/Form';
import { useToast } from '../ui/Toast';
import { PHOTOS, unsplash } from '../../lib/images';
import { dateKey } from '../../lib/utils';

const COVERS = [
  { label: 'Conference', url: unsplash(PHOTOS.conference) },
  { label: 'Workshop', url: unsplash(PHOTOS.teamLaptop) },
  { label: 'Stage', url: unsplash(PHOTOS.stage) },
  { label: 'Audience', url: unsplash(PHOTOS.audience) },
  { label: 'Circuits', url: unsplash(PHOTOS.circuit) },
  { label: 'Classroom', url: unsplash(PHOTOS.classroom) },
];

const hhmm = (iso: string) => new Date(iso).toTimeString().slice(0, 5);
const combine = (date: string, time: string) => {
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi).toISOString();
};

export function EventEditor({ open, onClose, clubId, event }: { open: boolean; onClose: () => void; clubId: string; event?: ClubEvent }) {
  const { createEvent, updateEvent, user } = useStore();
  const toast = useToast();
  const blank = () => {
    const d = new Date(Date.now() + 10 * 86_400_000);
    return {
      title: '',
      type: 'Workshop' as EventType,
      summary: '',
      description: '',
      image: COVERS[1].url,
      date: dateKey(d),
      startTime: '14:00',
      endTime: '16:00',
      location: '',
      capacity: '50',
      deadlineDate: dateKey(new Date(d.getTime() - 86_400_000)),
      allowCancel: true,
      schedule: [] as ScheduleItem[],
    };
  };
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (event)
      setF({
        title: event.title,
        type: event.type,
        summary: event.summary,
        description: event.description,
        image: event.image,
        date: dateKey(event.start),
        startTime: hhmm(event.start),
        endTime: hhmm(event.end),
        location: event.location,
        capacity: String(event.capacity),
        deadlineDate: dateKey(event.registrationDeadline),
        allowCancel: event.allowCancel,
        schedule: event.schedule,
      });
    else setF(blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?.id]);

  const save = () => {
    const e: Record<string, string> = {};
    if (f.title.trim().length < 5) e.title = 'Give the event a clear title (at least 5 characters).';
    if (f.summary.trim().length < 10) e.summary = 'Add a one-line summary.';
    if (f.description.trim().length < 30) e.description = 'Describe the event in at least 30 characters.';
    if (!f.location.trim()) e.location = 'Where is it happening?';
    const cap = Number(f.capacity);
    if (!Number.isInteger(cap) || cap < 1 || cap > 2000) e.capacity = 'Capacity must be a whole number between 1 and 2000.';
    // When editing, a date that was not touched keeps its saved value, so a past event's text can still be fixed.
    const startChanged = !event || f.date !== dateKey(event.start) || f.startTime !== hhmm(event.start);
    const endChanged = !event || f.date !== dateKey(event.end) || f.endTime !== hhmm(event.end);
    const deadlineChanged = !event || f.deadlineDate !== dateKey(event.registrationDeadline);
    const start = startChanged ? combine(f.date, f.startTime) : event!.start;
    const end = endChanged ? combine(f.date, f.endTime) : event!.end;
    const now = new Date();
    if (startChanged && new Date(start) < now) e.date = event ? 'The new date and start time can’t be in the past.' : 'The event must be in the future.';
    else if (endChanged && new Date(end) < now) e.endTime = 'The end time can’t be in the past.';
    if (new Date(end) <= new Date(start)) e.endTime = 'End time must be after the start time.';
    const deadline = combine(f.deadlineDate, '23:59');
    if (!f.deadlineDate) e.deadlineDate = 'Choose when registration closes.';
    else if (deadlineChanged && f.deadlineDate < dateKey(now)) e.deadlineDate = 'Registration must close today or later.';
    else if (f.deadlineDate > f.date) e.deadlineDate = 'Registration must close on or before the event date.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    setTimeout(async () => {
      const payload = {
        clubId,
        title: f.title.trim(),
        type: f.type,
        summary: f.summary.trim(),
        description: f.description.trim(),
        image: f.image,
        start,
        end,
        location: f.location.trim(),
        capacity: cap,
        registrationDeadline: !deadlineChanged && !startChanged ? event!.registrationDeadline : new Date(deadline) > new Date(start) ? start : deadline,
        allowCancel: f.allowCancel,
        schedule: f.schedule.filter((s) => s.time && s.title),
      };
      const r = await (event ? updateEvent(event.id, payload) : createEvent(payload));
      setSaving(false);
      if (!r.ok) return toast.error('Couldn’t save the event', r.error);
      toast.success(event ? 'Event updated' : 'Event published', event ? 'Registered students were told about any change to the date, time or place.' : 'Students can see it and register now.');
      onClose();
    }, 450);
  };

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={event ? 'Edit event' : 'Create an event'}
      description={event ? 'Registered and waiting students are notified if the date, time, place or title changes.' : 'The event is published as soon as you save it.'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving}>
            {event ? 'Save changes' : 'Submit event'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <Field label="Title" htmlFor="ee-title" error={errors.title} required>
            <Input id="ee-title" value={f.title} onChange={set('title')} invalid={!!errors.title} />
          </Field>
          <Field label="Type" htmlFor="ee-type">
            <Select id="ee-type" value={f.type} onChange={set('type')}>
              {EVENT_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Summary" htmlFor="ee-summary" error={errors.summary} required>
          <Input id="ee-summary" value={f.summary} onChange={set('summary')} maxLength={140} invalid={!!errors.summary} placeholder="One line shown on event cards" />
        </Field>
        <Field label="Full description" htmlFor="ee-desc" error={errors.description} required>
          <Textarea id="ee-desc" value={f.description} onChange={set('description')} invalid={!!errors.description} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date" htmlFor="ee-date" error={errors.date} required>
            <Input id="ee-date" type="date" value={f.date} onChange={set('date')} invalid={!!errors.date} />
          </Field>
          <Field label="Starts" htmlFor="ee-start" required>
            <Input id="ee-start" type="time" value={f.startTime} onChange={set('startTime')} />
          </Field>
          <Field label="Ends" htmlFor="ee-end" error={errors.endTime} required>
            <Input id="ee-end" type="time" value={f.endTime} onChange={set('endTime')} invalid={!!errors.endTime} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Venue" htmlFor="ee-loc" error={errors.location} required className="sm:col-span-1">
            <Input id="ee-loc" value={f.location} onChange={set('location')} invalid={!!errors.location} placeholder="Building A, Room 101" />
          </Field>
          <Field label="Capacity" htmlFor="ee-cap" error={errors.capacity} required>
            <Input id="ee-cap" type="number" min={1} value={f.capacity} onChange={set('capacity')} invalid={!!errors.capacity} />
          </Field>
          <Field label="Registration closes" htmlFor="ee-deadline" error={errors.deadlineDate} required>
            <Input id="ee-deadline" type="date" value={f.deadlineDate} onChange={set('deadlineDate')} invalid={!!errors.deadlineDate} />
          </Field>
        </div>
        <Field label="Cover image" htmlFor="ee-image">
          <Select id="ee-image" value={f.image} onChange={set('image')}>
            {[...new Set([f.image, ...COVERS.map((c) => c.url)])].map((u) => (
              <option key={u} value={u}>
                {COVERS.find((c) => c.url === u)?.label ?? 'Current image'}
              </option>
            ))}
          </Select>
        </Field>
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink">Schedule (optional)</p>
          <div className="space-y-2">
            {f.schedule.map((s, i) => (
              <div key={i} className="flex gap-2">
                <Input aria-label="Time" id={`ee-s-t-${i}`} className="w-28" value={s.time} placeholder="10:00" onChange={(e) => setF((x) => ({ ...x, schedule: x.schedule.map((y, j) => (j === i ? { ...y, time: e.target.value } : y)) }))} />
                <Input aria-label="Session" id={`ee-s-n-${i}`} value={s.title} placeholder="Session title" onChange={(e) => setF((x) => ({ ...x, schedule: x.schedule.map((y, j) => (j === i ? { ...y, title: e.target.value } : y)) }))} />
                <Button variant="ghost" aria-label="Remove session" onClick={() => setF((x) => ({ ...x, schedule: x.schedule.filter((_, j) => j !== i) }))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
          <Button variant="secondary" size="sm" className="mt-2" onClick={() => setF((x) => ({ ...x, schedule: [...x.schedule, { time: '', title: '' }] }))}>
            <Plus className="h-4 w-4" /> Add session
          </Button>
        </div>
        <Checkbox id="ee-cancel" label="Allow students to cancel their registration" checked={f.allowCancel} onChange={(v) => setF((x) => ({ ...x, allowCancel: v }))} />
      </div>
    </Modal>
  );
}
