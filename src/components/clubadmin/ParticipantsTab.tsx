import { useMemo } from 'react';
import { CalendarClock, UserCheck, Users } from 'lucide-react';
import type { ClubEvent } from '../../types';
import { useStore } from '../../store/AppStore';
import { Avatar, Badge, Card, EmptyState } from '../ui/Display';
import { Select } from '../ui/Form';
import { cn, formatDate } from '../../lib/utils';

/** Club Manager Dashboard, Participants tab: who registered for an event, and attendance marking (SR-10). */
export function ParticipantsTab({ events, partEvent, setPartEvent }: { events: ClubEvent[]; partEvent: string; setPartEvent: (id: string) => void }) {
  const { data, toggleAttendance } = useStore();
  const usersById = useMemo(() => new Map(data.users.map((u) => [u.id, u])), [data.users]);
  const selectedEvent = events.find((e) => e.id === (partEvent || events[0]?.id));
  return (
  <Card className="overflow-hidden">
    <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
      <Select id="ca-part-event" value={selectedEvent?.id ?? ''} onChange={(e) => setPartEvent(e.target.value)} aria-label="Event" className="sm:w-96">
        {events.map((e) => (
          <option key={e.id} value={e.id}>
            {e.title} · {formatDate(e.start, { day: 'numeric', month: 'short' })}
          </option>
        ))}
      </Select>
      {selectedEvent && (
        <p className="text-sm text-ink-muted tabular-nums">
          <strong className="text-ink">{selectedEvent.attended.length}</strong> attended of {selectedEvent.registrations.length} registered
          {selectedEvent.registrations.length > 0 && ` (${Math.round((selectedEvent.attended.length / selectedEvent.registrations.length) * 100)}%)`}
        </p>
      )}
    </div>
    {!selectedEvent || selectedEvent.registrations.length === 0 ? (
      <div className="p-6">
        <EmptyState icon={Users} title="No registrations yet" body="Participants will appear here as students register." />
      </div>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead className="bg-surface text-left text-[12px] uppercase tracking-wider text-ink-faint">
            <tr>
              <th className="px-5 py-2.5 font-semibold">Student</th>
              <th className="px-3 py-2.5 font-semibold">Student ID</th>
              <th className="px-3 py-2.5 font-semibold">Faculty</th>
              <th className="px-3 py-2.5 font-semibold">Confirmed</th>
              <th className="px-5 py-2.5 text-right font-semibold">Attendance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {selectedEvent.registrations.map((uid) => {
              const u = usersById.get(uid);
              if (!u) return null;
              const present = selectedEvent.attended.includes(uid);
              const started = new Date(selectedEvent.start) <= new Date();
              return (
                <tr key={uid}>
                  <td className="px-5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={u.name} size={28} />
                      <span className="font-medium">{u.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 tabular-nums text-ink-muted">{u.studentId}</td>
                  <td className="px-3 py-2.5 text-ink-muted">{u.faculty}</td>
                  <td className="px-3 py-2.5">{selectedEvent.confirmed.includes(uid) ? <Badge tone="green">Will attend</Badge> : <span className="text-[12px] text-ink-faint">Not yet</span>}</td>
                  <td className="px-5 py-2.5 text-right">
                    <button
                      onClick={() => toggleAttendance(selectedEvent.id, uid)}
                      disabled={!started}
                      title={started ? undefined : 'Attendance can be marked once the event starts'}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-semibold disabled:opacity-50',
                        present ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-line bg-white text-ink-muted hover:text-ink',
                      )}
                    >
                      <UserCheck className="h-3.5 w-3.5" /> {present ? 'Present' : 'Mark present'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    )}
    {selectedEvent && selectedEvent.waitlist.length > 0 && (
      <div className="border-t border-line px-5 py-3 text-sm">
        <p className="mb-1 flex items-center gap-1.5 font-semibold text-ink">
          <CalendarClock className="h-4 w-4 text-gold-700" /> Waiting list ({selectedEvent.waitlist.length})
        </p>
        <ol className="list-inside list-decimal text-ink-muted">
          {selectedEvent.waitlist.map((id) => (
            <li key={id}>{usersById.get(id)?.name ?? id}</li>
          ))}
        </ol>
      </div>
    )}
  </Card>
  );
}
