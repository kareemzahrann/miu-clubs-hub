import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Clock, Lock, Plus, Send, Settings2 } from 'lucide-react';
import type { Club } from '../../types';
import { APPLICATION_STATUS_LABEL } from '../../types';
import { useStore } from '../../store/AppStore';
import { useSelectors } from '../../hooks/useSelectors';
import { Button, ButtonLink } from '../ui/Button';
import { ConfirmDialog } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { canManageClub } from '../../lib/permissions';

/**
 * The single source of truth for what a student can do with a club right now.
 * Used on cards, the club profile, and the right rail so the state always matches.
 */
export function ClubActionButton({
  club,
  size = 'md',
  fullWidth,
  allowLeave,
  showView,
}: {
  club: Club;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  allowLeave?: boolean;
  /** For staff (who can't join or apply): show a View club link here. Off where the card already has one. */
  showView?: boolean;
}) {
  const { user, joinClub, leaveClub } = useStore();
  const { myClubIds, myAppByClub } = useSelectors();
  const nav = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const w = fullWidth ? 'w-full' : '';

  if (!user) return null;

  if (canManageClub(user, club.id) && user.role === 'club_admin') {
    return (
      <ButtonLink to="/club-admin" size={size} variant="dark" className={w}>
        <Settings2 className="h-4 w-4" /> Manage club
      </ButtonLink>
    );
  }
  // Administrators and managers of other clubs can't join or apply.
  if (user.role !== 'student') {
    return showView ? (
      <ButtonLink to={`/clubs/${club.id}`} size={size} variant="secondary" className={w}>
        View club
      </ButtonLink>
    ) : null;
  }

  if (myClubIds.has(club.id)) {
    return (
      <>
        <Button size={size} variant="secondary" className={w} onClick={() => allowLeave && setConfirmLeave(true)} title={allowLeave ? 'Leave club' : undefined}>
          <Check className="h-4 w-4 text-emerald-600" /> Member
        </Button>
        <ConfirmDialog
          open={confirmLeave}
          onClose={() => setConfirmLeave(false)}
          onConfirm={() => {
            leaveClub(club.id);
            toast.info(`You left ${club.name}`);
          }}
          title={`Leave ${club.shortName}?`}
          body={club.joinMode === 'application' ? 'You’ll lose your membership and will need to apply again in a future recruitment round.' : 'You can rejoin at any time.'}
          confirmLabel="Leave club"
          danger
        />
      </>
    );
  }

  const app = myAppByClub.get(club.id);
  if (app && app.status !== 'rejected') {
    return (
      <ButtonLink to="/applications" size={size} variant="secondary" className={w}>
        <Clock className="h-4 w-4 text-royal-600" /> {APPLICATION_STATUS_LABEL[app.status]}
      </ButtonLink>
    );
  }

  if (club.joinMode === 'open') {
    return (
      <Button
        size={size}
        className={w}
        loading={busy}
        onClick={() => {
          setBusy(true);
          setTimeout(async () => {
            const r = await joinClub(club.id);
            setBusy(false);
            r.ok ? toast.success(`Welcome to ${club.name}`, 'Their posts will now show in your Following feed.') : toast.error('Couldn’t join', r.error);
          }, 350);
        }}
      >
        <Plus className="h-4 w-4" /> Join Club
      </Button>
    );
  }

  if (club.recruitment.status === 'open') {
    return (
      <Button size={size} variant="primary" className={w} onClick={() => nav(`/clubs/${club.id}/apply`)}>
        <Send className="h-4 w-4" /> {app?.status === 'rejected' ? 'Apply again' : 'Apply Now'}
      </Button>
    );
  }

  return (
    <Button size={size} variant="secondary" className={w} disabled>
      <Lock className="h-4 w-4" /> {club.recruitment.status === 'soon' ? 'Opens soon' : 'Recruitment closed'}
    </Button>
  );
}
