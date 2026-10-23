import type { ClubEvent } from '../types';

export function eventState(e: ClubEvent, userId?: string) {
  const now = Date.now();
  const registered = !!userId && e.registrations.includes(userId);
  const waitPos = userId ? e.waitlist.indexOf(userId) + 1 : 0;
  const confirmed = !!userId && e.confirmed.includes(userId);
  const left = Math.max(0, e.capacity - e.registrations.length);
  const ended = new Date(e.end).getTime() < now;
  const closed = new Date(e.registrationDeadline).getTime() < now;
  const cancelled = e.status === 'cancelled';
  const label = cancelled
    ? 'Cancelled'
    : ended
      ? 'Ended'
      : registered
        ? confirmed
          ? 'Attendance confirmed'
          : 'Registered'
        : waitPos
          ? `Waiting list #${waitPos}`
          : left === 0
            ? 'Full · waiting list open'
            : closed
              ? 'Registration closed'
              : left <= 5
                ? `Only ${left} left`
                : 'Open';
  const tone = cancelled ? 'red' : ended ? 'neutral' : registered ? 'green' : waitPos || left === 0 ? 'gold' : closed ? 'red' : left <= 5 ? 'gold' : 'blue';
  return { registered, waitPos, confirmed, left, ended, closed, cancelled, label, tone: tone as 'neutral' | 'green' | 'red' | 'gold' | 'blue' };
}
