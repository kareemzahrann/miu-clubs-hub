import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, FileText, PencilLine, Undo2 } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useSelectors } from '../hooks/useSelectors';
import { InterviewCard, InterviewNotAnnounced } from '../components/applications/InterviewCard';
import { SlotPicker } from '../components/applications/SlotPicker';
import { AnswerList } from '../components/applications/FormRenderer';
import { StatusTimeline } from '../components/applications/StatusTimeline';
import { Card, ClubLogo, EmptyState, PageHeader, StatusBadge, Tabs } from '../components/ui/Display';
import { Button, ButtonLink } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';
import type { Application } from '../types';
import { formatDate, interviewDate, timeAgo } from '../lib/utils';

type Filter = 'active' | 'decided' | 'all';

export function MyApplicationsPage() {
  const { withdrawApplication, data, user } = useStore();
  const [rebooking, setRebooking] = useState<string | null>(null);
  const drafts = data.drafts.filter((d) => d.userId === user?.id);
  const { myApplications, clubById, upcomingInterviews } = useSelectors();
  const toast = useToast();
  const toBook = myApplications.filter((a) => a.status === 'interview_scheduled' && a.invitedAt && !a.slotId);
  const [filter, setFilter] = useState<Filter>('active');
  const [withdrawing, setWithdrawing] = useState<Application | null>(null);

  const isActive = (a: Application) => !['accepted', 'rejected'].includes(a.status);
  const list = myApplications
    .filter((a) => (filter === 'all' ? true : filter === 'active' ? isActive(a) : !isActive(a)))
    .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
  const futureInterviews = upcomingInterviews.filter((a) => interviewDate(a.interview!.date, a.interview!.startTime).getTime() > Date.now());

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="My Applications" subtitle="Track every club application, from review to final decision." action={<ButtonLink to="/explore?recruiting=1" variant="secondary">Find clubs recruiting</ButtonLink>} />

      {toBook.length > 0 && (
        <section className="mb-8" aria-labelledby="book-h">
          <h2 id="book-h" className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-ink">
            <CalendarClock className="h-5 w-5 text-royal-600" /> Choose your interview time
          </h2>
          <div className="space-y-3">
            {toBook.map((a) => (
              <Card key={a.id} className="border-gold-100 bg-gold-50/40 p-5">
                <p className="mb-3 text-sm text-ink">
                  <strong>{clubById.get(a.clubId)?.name}</strong> invited you to an interview for <strong>{a.department}</strong>. Pick one free time:
                </p>
                <SlotPicker app={a} />
              </Card>
            ))}
          </div>
        </section>
      )}

      {drafts.length > 0 && (
        <section className="mb-8" aria-labelledby="dr-h">
          <h2 id="dr-h" className="mb-3 font-display text-lg font-semibold text-ink">
            Saved drafts
          </h2>
          <div className="space-y-2">
            {drafts.map((d) => {
              const c = clubById.get(d.clubId);
              if (!c) return null;
              return (
                <Card key={d.clubId} className="flex flex-wrap items-center gap-3 p-4">
                  <ClubLogo club={c} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{c.name}</p>
                    <p className="text-[13px] text-ink-muted">
                      Saved {timeAgo(d.updatedAt)}
                      {c.recruitment.deadline && ` · closes ${formatDate(c.recruitment.deadline, { day: 'numeric', month: 'short' })}`}
                    </p>
                  </div>
                  <ButtonLink to={`/clubs/${c.id}/apply`} size="sm">
                    <PencilLine className="h-4 w-4" /> Continue
                  </ButtonLink>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {futureInterviews.length > 0 && (
        <section className="mb-8" aria-labelledby="iv-h">
          <h2 id="iv-h" className="mb-3 font-display text-lg font-semibold text-ink">
            Upcoming interviews
          </h2>
          <div className="space-y-3">
            {futureInterviews.map((a) => (
              <InterviewCard key={a.id} app={a} club={clubById.get(a.clubId)!} />
            ))}
          </div>
        </section>
      )}

      <Tabs<Filter>
        className="mb-5"
        value={filter}
        onChange={setFilter}
        tabs={[
          { id: 'active', label: 'In progress', count: myApplications.filter(isActive).length },
          { id: 'decided', label: 'Decided', count: myApplications.filter((a) => !isActive(a)).length },
          { id: 'all', label: 'All', count: myApplications.length },
        ]}
      />

      {list.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={filter === 'active' ? 'No applications in progress' : 'Nothing here yet'}
          body="When you apply to a club, you can follow its progress here."
          action={<ButtonLink to="/explore">Explore clubs</ButtonLink>}
        />
      ) : (
        <div className="space-y-4">
          {list.map((a) => {
            const club = clubById.get(a.clubId)!;
            return (
              <Card key={a.id} as="article" className="p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <ClubLogo club={club} size={46} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/clubs/${club.id}`} className="font-semibold text-ink hover:text-royal-700">
                      {club.name}
                    </Link>
                    <p className="text-[13px] text-ink-muted">
                      {a.department} · Submitted {formatDate(a.submittedAt, { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
                <div className="mt-5">
                  <StatusTimeline app={a} />
                </div>
                {(a.interviewScore !== undefined || a.decisionNote) && (
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-xl bg-surface px-4 py-3 text-sm">
                    {a.interviewScore !== undefined && (
                      <span>
                        Interview score: <strong className="text-ink">{a.interviewScore} / 10</strong>
                      </span>
                    )}
                    {a.decisionNote && <span className="text-ink-muted">“{a.decisionNote}”</span>}
                  </div>
                )}
                {rebooking === a.id && (
                  <div className="mt-4 rounded-xl border border-line p-4">
                    <SlotPicker app={a} onDone={() => setRebooking(null)} />
                  </div>
                )}
                {a.answers && Object.keys(a.answers).length > 0 && (
                  <details className="mt-4 rounded-xl border border-line px-4 py-3">
                    <summary className="cursor-pointer text-sm font-semibold text-ink">Your answers</summary>
                    <div className="mt-3">
                      <AnswerList fields={club.recruitment.form} answers={a.answers} />
                    </div>
                  </details>
                )}
                <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-sm">
                    {a.status === 'accepted' ? (
                      <p className="font-medium text-emerald-700">You’re a member. Welcome to {club.shortName}!</p>
                    ) : a.status === 'rejected' ? (
                      <p className="text-ink-muted">Not accepted this round. You can apply again in a future recruitment.</p>
                    ) : a.interview ? (
                      <p className="font-medium text-ink">
                        Interview: {interviewDate(a.interview.date, a.interview.startTime).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} at {a.interview.startTime} ·{' '}
                        {a.interview.mode === 'online' ? 'Online' : a.interview.location}
                      </p>
                    ) : a.invitedAt ? (
                      <p className="font-medium text-gold-700">Invited to interview. Choose a time above.</p>
                    ) : (
                      <InterviewNotAnnounced />
                    )}
                  </div>
                  <div className="flex gap-2">
                    <ButtonLink to={`/clubs/${club.id}?tab=recruitment`} size="sm" variant="secondary">
                      Requirements
                    </ButtonLink>
                    {a.slotId && a.interview && interviewDate(a.interview.date, a.interview.startTime) > new Date() && (
                      <Button size="sm" variant="secondary" onClick={() => setRebooking(rebooking === a.id ? null : a.id)}>
                        Change time
                      </Button>
                    )}
                    {(a.status === 'submitted' || a.status === 'under_review' || a.status === 'shortlisted') && (
                      <Button size="sm" variant="ghost" onClick={() => setWithdrawing(a)}>
                        <Undo2 className="h-4 w-4" /> Withdraw
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!withdrawing}
        onClose={() => setWithdrawing(null)}
        onConfirm={async () => {
          if (!withdrawing) return;
          if (!(await withdrawApplication(withdrawing.id))) return;
          toast.info('Application withdrawn', 'You can apply again while recruitment is open.');
        }}
        title="Withdraw this application?"
        body={`Your application to ${withdrawing ? clubById.get(withdrawing.clubId)?.name : ''} will be removed and the club will no longer review it.`}
        confirmLabel="Withdraw"
        danger
      />
    </div>
  );
}
