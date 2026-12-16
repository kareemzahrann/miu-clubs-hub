import { useEffect, useState } from 'react';
import { CalendarPlus, Check, Eye, Gavel, Star, X, RotateCcw } from 'lucide-react';
import type { Application, ApplicationStatus } from '../../types';
import { useStore } from '../../store/AppStore';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Avatar, StatusBadge } from '../ui/Display';
import { Field, Input, Textarea } from '../ui/Form';
import { useToast } from '../ui/Toast';
import { StatusTimeline } from './StatusTimeline';
import { AnswerList } from './FormRenderer';
import { formatDateTime, interviewDate } from '../../lib/utils';

/** SR-16: after the interview the club records a score and the final decision. */
function ResultForm({ app, onDone }: { app: Application; onDone: () => void }) {
  const { recordInterviewResult } = useStore();
  const toast = useToast();
  const [score, setScore] = useState(app.interviewScore?.toString() ?? '');
  const [note, setNote] = useState(app.decisionNote ?? '');
  const [err, setErr] = useState('');

  const save = async (decision: 'accepted' | 'rejected') => {
    const n = Number(score);
    if (score === '' || isNaN(n) || n < 0 || n > 10) return setErr('Give a score from 0 to 10.');
    const r = await recordInterviewResult(app.id, n, decision, note);
    if (!r.ok) return toast.error(r.error);
    toast.success(decision === 'accepted' ? 'Applicant accepted' : 'Application rejected', `${app.name} can now see the score and decision.`);
    onDone();
  };

  return (
    <div className="grid gap-4 rounded-xl border border-gold-100 bg-gold-50/50 p-4">
      <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
        <Field label="Interview score" htmlFor="rv-score" error={err} hint="0 to 10" required>
          <Input id="rv-score" type="number" min={0} max={10} step={0.5} value={score} invalid={!!err} onChange={(e) => (setScore(e.target.value), setErr(''))} />
        </Field>
        <Field label="Note to the applicant (optional)" htmlFor="rv-note">
          <Textarea id="rv-note" value={note} onChange={(e) => setNote(e.target.value)} className="min-h-[72px]" placeholder="Short feedback the student will see" />
        </Field>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button variant="secondary" className="text-red-600" onClick={() => save('rejected')}>
          <X className="h-4 w-4" /> Reject
        </Button>
        <Button onClick={() => save('accepted')} className="bg-emerald-600 bg-none text-white hover:bg-emerald-700">
          <Check className="h-4 w-4" /> Accept
        </Button>
      </div>
    </div>
  );
}

export function ApplicationReview({ app, onClose }: { app: Application | null; onClose: () => void }) {
  const { data, updateApplicationStatus, inviteToInterview } = useStore();
  const toast = useToast();
  const [recording, setRecording] = useState(false);
  useEffect(() => setRecording(false), [app?.id]);
  if (!app) return null;
  const club = data.clubs.find((c) => c.id === app.clubId);
  const final = app.status === 'accepted' || app.status === 'rejected';
  const ivPassed = app.interview && interviewDate(app.interview.date, app.interview.startTime) < new Date();

  const move = async (s: ApplicationStatus, msg: string) => {
    const r = await updateApplicationStatus(app.id, s);
    r.ok ? toast.success(msg, `${app.name} has been notified.`) : toast.error(r.error);
  };
  const invite = async () => {
    const r = await inviteToInterview(app.id);
    r.ok ? toast.success('Interview invitation sent', `${app.name} will pick one of your free times.`) : toast.error('Can’t invite yet', r.error);
  };

  return (
    <Modal open={!!app} onClose={onClose} title="Review application" size="lg">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <Avatar name={app.name} size={48} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">{app.name}</p>
            <p className="text-[13px] text-ink-muted">
              {app.faculty} · {app.year} · {app.studentId}
            </p>
            <p className="select-all text-[13px] text-ink-faint">{app.email}</p>
          </div>
          <StatusBadge status={app.status} />
        </div>
        <StatusTimeline app={app} />
        <dl className="grid gap-4 rounded-xl bg-surface p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[12px] text-ink-faint">Position</dt>
            <dd className="font-semibold text-ink">{app.department}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-ink-faint">Submitted</dt>
            <dd className="font-semibold text-ink">{formatDateTime(app.submittedAt)}</dd>
          </div>
          {app.interviewScore !== undefined && (
            <div>
              <dt className="text-[12px] text-ink-faint">Interview score</dt>
              <dd className="font-semibold text-ink">{app.interviewScore} / 10</dd>
            </div>
          )}
          {app.decisionNote && (
            <div className="sm:col-span-2">
              <dt className="text-[12px] text-ink-faint">Decision note</dt>
              <dd className="text-ink">{app.decisionNote}</dd>
            </div>
          )}
        </dl>
        <div>
          <h4 className="mb-2 text-[13px] font-semibold text-ink">Answers</h4>
          <AnswerList fields={club?.recruitment.form ?? []} answers={app.answers} />
          {app.motivation && <p className="text-sm leading-relaxed text-ink-muted">{app.motivation}</p>}
          {app.experience && <p className="mt-2 text-sm leading-relaxed text-ink-muted">{app.experience}</p>}
        </div>
        <div className="border-t border-line pt-4">
          <h4 className="mb-2 text-[13px] font-semibold text-ink">Interview</h4>
          {app.interview ? (
            <p className="text-sm text-ink">
              Booked: {app.interview.date} at {app.interview.startTime} · {app.interview.mode === 'online' ? 'Online' : app.interview.location}
            </p>
          ) : app.invitedAt ? (
            <p className="text-sm text-ink-muted">Invited {formatDateTime(app.invitedAt)}. Waiting for the student to book a time.</p>
          ) : (
            <p className="text-sm text-ink-muted">Not invited yet.</p>
          )}
          {recording && (
            <div className="mt-3">
              <ResultForm app={app} onDone={() => setRecording(false)} />
            </div>
          )}
        </div>
        {!recording && (
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            {app.status === 'submitted' && (
              <Button variant="secondary" onClick={() => move('under_review', 'Marked as under review')}>
                <Eye className="h-4 w-4" /> Mark under review
              </Button>
            )}
            {app.status === 'under_review' && (
              <Button variant="secondary" onClick={() => move('shortlisted', 'Applicant shortlisted')}>
                <Star className="h-4 w-4 text-violet-600" /> Shortlist
              </Button>
            )}
            {!final && app.status !== 'interview_scheduled' && (
              <Button variant="dark" onClick={invite}>
                <CalendarPlus className="h-4 w-4" /> Invite to interview
              </Button>
            )}
            {!final && (
              <Button onClick={() => setRecording(true)}>
                <Gavel className="h-4 w-4" /> {app.status === 'interview_scheduled' ? (ivPassed ? 'Record interview result' : 'Record result') : 'Score & decide'}
              </Button>
            )}
            {!final && app.status !== 'interview_scheduled' && (
              <Button variant="secondary" onClick={() => move('rejected', 'Application rejected')} className="text-red-600">
                <X className="h-4 w-4" /> Reject without interview
              </Button>
            )}
            {final && app.status === 'rejected' && (
              <Button variant="secondary" onClick={() => move('under_review', 'Moved back to review')}>
                <RotateCcw className="h-4 w-4" /> Reopen for review
              </Button>
            )}
            {final && app.status === 'accepted' && <p className="text-sm text-emerald-700">Accepted. {app.name} is now a club member.</p>}
          </div>
        )}
      </div>
    </Modal>
  );
}
