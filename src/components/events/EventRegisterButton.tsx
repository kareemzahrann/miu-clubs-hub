import { useState } from 'react';
import { Check, Hourglass, ThumbsUp, X } from 'lucide-react';
import type { ClubEvent } from '../../types';
import { useStore } from '../../store/AppStore';
import { Button, ButtonLink } from '../ui/Button';
import { canManageClub } from '../../lib/permissions';
import { ConfirmDialog } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { eventState } from '../../lib/eventState';

export function EventRegisterButton({ event, size = 'md', fullWidth, showConfirm }: { event: ClubEvent; size?: 'sm' | 'md' | 'lg'; fullWidth?: boolean; showConfirm?: boolean }) {
  const { user, registerEvent, cancelRegistration, joinWaitlist, leaveWaitlist, confirmAttendance } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  if (!user) return null;
  const s = eventState(event, user.id);
  const w = fullWidth ? 'w-full' : '';

  if (user.role === 'platform_admin') return <Button size={size} variant="secondary" disabled className={w}>Staff view</Button>;
  // Club managers don't register for events; they manage their own club's events from the dashboard.
  if (user.role === 'club_admin')
    return canManageClub(user, event.clubId) ? (
      <ButtonLink to="/club-admin?tab=events" size={size} variant="dark" className={w}>
        Manage
      </ButtonLink>
    ) : (
      <Button size={size} variant="secondary" disabled className={w}>
        Staff view
      </Button>
    );
  if (s.cancelled) return <Button size={size} variant="secondary" disabled className={w}>Event cancelled</Button>;
  if (s.ended) return <Button size={size} variant="secondary" disabled className={w}>Event ended</Button>;

  if (s.waitPos) {
    return (
      <Button
        size={size}
        variant="secondary"
        className={`${w} group`}
        onClick={() => {
          leaveWaitlist(event.id);
          toast.info('Left the waiting list');
        }}
      >
        <Hourglass className="h-4 w-4 text-gold-700 group-hover:hidden" />
        <X className="hidden h-4 w-4 text-red-600 group-hover:block" />
        <span className="group-hover:hidden">Waiting list #{s.waitPos}</span>
        <span className="hidden group-hover:inline">Leave waiting list</span>
      </Button>
    );
  }

  if (s.registered) {
    return (
      <>
        {showConfirm && (
          <Button
            size={size}
            variant={s.confirmed ? 'secondary' : 'primary'}
            className={w}
            onClick={async () => {
              const r = await confirmAttendance(event.id);
              r.ok ? toast.success(s.confirmed ? 'Confirmation removed' : 'Attendance confirmed', s.confirmed ? undefined : 'Thanks! The organizers know to expect you.') : toast.error(r.error);
            }}
          >
            <ThumbsUp className="h-4 w-4" /> {s.confirmed ? 'Attendance confirmed' : 'Confirm I’ll attend'}
          </Button>
        )}
        <Button size={size} variant="secondary" className={`${w} group`} onClick={() => setConfirm(true)} title={event.allowCancel ? 'Cancel registration' : 'Cancellation not allowed'}>
          <Check className="h-4 w-4 text-emerald-600 group-hover:hidden" />
          <X className="hidden h-4 w-4 text-red-600 group-hover:block" />
          <span className="group-hover:hidden">Registered</span>
          <span className="hidden group-hover:inline">Cancel</span>
        </Button>
        <ConfirmDialog
          open={confirm}
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            const r = await cancelRegistration(event.id);
            r.ok ? toast.info('Registration cancelled', 'Your seat went to the next student on the waiting list, if there was one.') : toast.error('Couldn’t cancel', r.error);
          }}
          title="Cancel your registration?"
          body={event.allowCancel ? `Your seat for “${event.title}” will be released to other students. You can register again while seats remain.` : 'The organizer doesn’t allow cancellations for this event. Contact the club directly if you can’t attend.'}
          confirmLabel="Cancel registration"
          danger
        />
      </>
    );
  }

  if (s.left === 0 && !s.closed) {
    return (
      <Button
        size={size}
        variant="dark"
        className={w}
        onClick={async () => {
          const r = await joinWaitlist(event.id);
          r.ok ? toast.success(`You’re #${r.value} on the waiting list`, 'If a spot opens, you’ll be registered automatically and notified.') : toast.error(r.error);
        }}
      >
        <Hourglass className="h-4 w-4" /> Join waiting list
      </Button>
    );
  }

  const disabled = s.closed;
  return (
    <Button
      size={size}
      className={w}
      disabled={disabled}
      loading={busy}
      onClick={() => {
        setBusy(true);
        setTimeout(async () => {
          const r = await registerEvent(event.id);
          setBusy(false);
          r.ok ? toast.success('You’re registered', `${event.title}. We’ll remind you the day before.`) : toast.error('Registration failed', r.error);
        }, 350);
      }}
    >
      {s.closed ? 'Closed' : 'Register'}
    </Button>
  );
}
