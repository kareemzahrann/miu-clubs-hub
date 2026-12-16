import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ClipboardCheck, Lock, PartyPopper, Save } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useSelectors } from '../hooks/useSelectors';
import { RequirementsPanel } from '../components/applications/RequirementsPanel';
import { Card, ClubLogo, EmptyState, StatusBadge } from '../components/ui/Display';
import { Button, ButtonLink } from '../components/ui/Button';
import { Checkbox, Field, Input, Select } from '../components/ui/Form';
import { FormRenderer, validateAnswers } from '../components/applications/FormRenderer';
import { useToast } from '../components/ui/Toast';
import { ACADEMIC_YEARS, FACULTIES, type AnswerValue } from '../types';
import { cn, formatDateTime, timeAgo } from '../lib/utils';

export function ApplyPage() {
  const { id } = useParams();
  const { user, data, submitApplication, saveDraft, deleteDraft } = useStore();
  const { clubById, myAppByClub, myClubIds } = useSelectors();
  const nav = useNavigate();
  const toast = useToast();
  const club = clubById.get(id!);
  const draft = data.drafts.find((d) => d.userId === user?.id && d.clubId === id);
  const [step, setStep] = useState<1 | 2 | 3>(draft ? 2 : 1);
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(draft?.answers ?? {});
  const [ack, setAck] = useState(false);
  const [f, setF] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    studentId: user?.studentId ?? '',
    faculty: user?.faculty ?? '',
    year: user?.year ?? '',
    department: draft?.department ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (!club || club.approval !== 'approved') return <EmptyState icon={Lock} title="Club not found" body="This club doesn’t exist." action={<ButtonLink to="/explore">Explore clubs</ButtonLink>} />;

  const existing = myAppByClub.get(club.id);
  const back = (
    <Link to={`/clubs/${club.id}`} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-muted hover:text-ink">
      <ArrowLeft className="h-4 w-4" /> Back to {club.shortName}
    </Link>
  );

  if (step !== 3) {
    if (user?.role === 'platform_admin')
      return <EmptyState icon={Lock} title="Staff accounts can’t apply" body="Switch to the student demo account to try the application flow." action={<ButtonLink to={`/clubs/${club.id}`}>Back to club</ButtonLink>} />;
    if (myClubIds.has(club.id))
      return <EmptyState icon={CheckCircle2} title={`You’re already a member of ${club.shortName}`} body="No need to apply again." action={<ButtonLink to={`/clubs/${club.id}`}>Go to club</ButtonLink>} />;
    if (existing && existing.status !== 'rejected')
      return (
        <EmptyState
          icon={ClipboardCheck}
          title="You’ve already applied"
          body={`Your application to ${club.name} is in progress. Duplicate applications aren’t allowed.`}
          action={
            <div className="flex flex-col items-center gap-3">
              <StatusBadge status={existing.status} />
              <ButtonLink to="/applications">Track my application</ButtonLink>
            </div>
          }
        />
      );
    if (club.joinMode === 'open') return <EmptyState icon={CheckCircle2} title="No application needed" body={`${club.name} has open membership. Join from the club page.`} action={<ButtonLink to={`/clubs/${club.id}`}>Go to club</ButtonLink>} />;
    const r = club.recruitment;
    const notStarted = r.startDate && new Date(r.startDate) > new Date();
    const ended = r.deadline && new Date(r.deadline) < new Date();
    if (r.status !== 'open' || notStarted || ended)
      return (
        <EmptyState
          icon={Lock}
          title={ended ? 'The recruitment period has ended' : 'Recruitment isn’t open'}
          body={
            ended
              ? `${club.name} stopped accepting applications on ${formatDateTime(r.deadline!)}.`
              : notStarted
                ? `Applications open on ${formatDateTime(r.startDate!)}.`
                : r.status === 'soon'
                  ? 'Applications open soon. Follow the club to get notified.'
                  : 'This club isn’t accepting applications right now.'
          }
          action={<ButtonLink to={`/clubs/${club.id}`}>Back to club</ButtonLink>}
        />
      );
  }

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  const setAnswer = (k: string, v: AnswerValue | undefined) =>
    setAnswers((x) => {
      const n = { ...x };
      if (v === undefined) delete n[k];
      else n[k] = v;
      return n;
    });

  const onSaveDraft = async () => {
    const r = await saveDraft(club.id, f.department, answers);
    r.ok ? toast.success('Draft saved', 'Come back any time before the deadline to finish it.') : toast.error(r.error);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = validateAnswers(club.recruitment.form, answers);
    if (!f.faculty) er.faculty = 'Choose your faculty.';
    if (!f.year) er.year = 'Choose your academic year.';
    if (!f.department) er.department = 'Pick the position you want to apply for.';
    setErrors(er);
    if (Object.keys(er).length) {
      const k = Object.keys(er)[0];
      (document.getElementById(`ap-${k}`) ?? document.getElementById(`ap-q-${k}`))?.focus();
      return;
    }
    setSubmitting(true);
    setTimeout(async () => {
      const r = await submitApplication({ clubId: club.id, name: f.name, email: f.email, studentId: f.studentId, faculty: f.faculty, year: f.year, department: f.department, answers });
      setSubmitting(false);
      if (!r.ok) return toast.error('Application not sent', r.error);
      setStep(3);
      toast.success('Application submitted', `${club.name} will review it soon.`);
      window.scrollTo({ top: 0 });
    }, 500);
  };

  return (
    <div className="mx-auto max-w-3xl">
      {back}
      <div className="mb-6 flex items-center gap-4">
        <ClubLogo club={club} size={56} />
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-royal-600">Membership application</p>
          <h1 className="font-display text-[24px] font-bold leading-tight text-ink">{club.name}</h1>
        </div>
      </div>

      <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="Application progress">
        {['Requirements', 'Your application', 'Submitted'].map((l, i) => {
          const n = (i + 1) as 1 | 2 | 3;
          return (
            <li key={l} className="flex flex-col gap-1.5">
              <span className={cn('h-1.5 rounded-full', step >= n ? 'bg-royal-600' : 'bg-line')} />
              <span className={cn('text-[12px] font-semibold', step === n ? 'text-ink' : 'text-ink-faint')}>
                {n}. {l}
              </span>
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <Card className="p-6">
          <h2 className="mb-1 font-display text-lg font-semibold">Before you apply</h2>
          <p className="mb-6 text-sm text-ink-muted">Read what {club.shortName} is looking for so you can tailor your answers.</p>
          <RequirementsPanel
            club={club}
            footer={
              <div className="flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                <Checkbox id="ap-ack" checked={ack} onChange={setAck} label="I’ve read the requirements and meet the eligibility criteria" />
                <Button disabled={!ack} onClick={() => setStep(2)}>
                  Continue to application
                </Button>
              </div>
            }
          />
        </Card>
      )}

      {step === 2 && (
        <Card className="p-6">
          <form onSubmit={submit} noValidate className="grid gap-5">
            <div>
              <h2 className="font-display text-lg font-semibold">Your details</h2>
              <p className="text-sm text-ink-muted">Pre-filled from your profile.</p>
              {draft && <p className="mt-2 rounded-lg bg-gold-50 px-3 py-2 text-[13px] text-gold-700">You’re continuing a draft saved {timeAgo(draft.updatedAt)}.</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Full name" htmlFor="ap-name">
                <Input id="ap-name" value={f.name} disabled />
              </Field>
              <Field label="University email" htmlFor="ap-email">
                <Input id="ap-email" value={f.email} disabled />
              </Field>
              <Field label="Student ID" htmlFor="ap-studentId">
                <Input id="ap-studentId" value={f.studentId} disabled />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Faculty" htmlFor="ap-faculty" error={errors.faculty} required>
                <Select id="ap-faculty" value={f.faculty} onChange={set('faculty')} invalid={!!errors.faculty}>
                  <option value="">Select faculty</option>
                  {FACULTIES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Academic year" htmlFor="ap-year" error={errors.year} required>
                <Select id="ap-year" value={f.year} onChange={set('year')} invalid={!!errors.year}>
                  <option value="">Select year</option>
                  {ACADEMIC_YEARS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <hr className="border-line" />
            <Field label="Position" htmlFor="ap-department" error={errors.department} required>
              <Select id="ap-department" value={f.department} onChange={set('department')} invalid={!!errors.department}>
                <option value="">Choose a position</option>
                {club.recruitment.departments.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </Select>
            </Field>
            <div>
              <h2 className="font-display text-lg font-semibold">{club.shortName}’s questions</h2>
              <p className="text-sm text-ink-muted">This form was set up by the club.</p>
            </div>
            <FormRenderer fields={club.recruitment.form} answers={answers} onChange={setAnswer} errors={errors} />
            {Object.keys(errors).length > 0 && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
                Please fix the {Object.keys(errors).length} highlighted field{Object.keys(errors).length > 1 ? 's' : ''} above.
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-between">
              <Button type="button" variant="ghost" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4" /> Back to requirements
              </Button>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                {draft && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-red-600"
                    onClick={() => {
                      deleteDraft(club.id);
                      setAnswers({});
                      setF((x) => ({ ...x, department: '' }));
                    }}
                  >
                    Discard draft
                  </Button>
                )}
                <Button type="button" variant="secondary" onClick={onSaveDraft}>
                  <Save className="h-4 w-4" /> Save draft
                </Button>
                <Button type="submit" loading={submitting}>
                  Submit application
                </Button>
              </div>
            </div>
          </form>
        </Card>
      )}

      {step === 3 && (
        <Card className="p-8 text-center">
          <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <PartyPopper className="h-7 w-7" />
          </span>
          <h2 className="mt-4 font-display text-2xl font-bold text-ink">Application sent</h2>
          <p className="mx-auto mt-2 max-w-md text-[15px] text-ink-muted">
            {club.name} has received your application for <strong className="text-ink">{f.department}</strong>. Its status is now:
          </p>
          <div className="mt-3">
            <StatusBadge status="submitted" />
          </div>
          <p className="mx-auto mt-4 max-w-md text-sm text-ink-muted">You’ll get a notification (and an e-mail) each time your status changes. If the club invites you to an interview, you’ll pick a free time from My Applications.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => nav('/applications')}>Track my applications</Button>
            <Button variant="secondary" onClick={() => nav('/explore')}>
              Explore more clubs
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
