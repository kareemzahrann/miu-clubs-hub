import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useSelectors } from '../hooks/useSelectors';
import { Card, ClubLogo, RecruitmentBadge } from '../components/ui/Display';
import { Button, ButtonLink } from '../components/ui/Button';
import { cn, formatDateTime } from '../lib/utils';
import type { Club, QuizResult } from '../types';
import { useToast } from '../components/ui/Toast';

const DEFAULT_REASON = 'Your answers match this club’s focus.';

function ResultCard({ club, reason, score: points, max }: { club: Club; reason: string; score: number; max: number }) {
  const { myAppByClub, myClubIds } = useSelectors();
  const r = club.recruitment;
  const open = club.joinMode === 'application' && r.status === 'open' && (!r.startDate || new Date(r.startDate) <= new Date()) && (!r.deadline || new Date(r.deadline) > new Date());
  const applied = myAppByClub.get(club.id) && myAppByClub.get(club.id)!.status !== 'rejected';
  return (
    <Card className="p-6">
      <div className="flex items-start gap-4">
        <ClubLogo club={club} size={60} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-xl font-bold text-ink">{club.name}</h3>
            <RecruitmentBadge status={r.status} />
          </div>
          <p className="text-sm text-ink-muted">{club.tagline}</p>
        </div>
      </div>
      <p className="mt-4 rounded-xl bg-gold-50 px-4 py-3 text-[15px] text-ink">
        <strong>Why this club:</strong> {reason}
      </p>
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">{club.description}</p>
      <p className="mt-2 text-[12px] text-ink-faint">
        {points} of {max} possible points
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <ButtonLink to={`/clubs/${club.id}`} variant="secondary">
          View club page
        </ButtonLink>
        {myClubIds.has(club.id) ? (
          <span className="self-center text-sm font-semibold text-emerald-700">You’re already a member</span>
        ) : applied ? (
          <ButtonLink to="/applications" variant="secondary">
            Track your application
          </ButtonLink>
        ) : open ? (
          <ButtonLink to={`/clubs/${club.id}/apply`}>Apply now</ButtonLink>
        ) : (
          <span className="self-center text-sm text-ink-muted">Recruitment isn’t open right now.</span>
        )}
      </div>
    </Card>
  );
}

export function QuizPage() {
  const { user, data, saveQuizResult } = useStore();
  const toast = useToast();
  // Questions come from the server (QuizService); only approved clubs take part in the matching.
  const QUIZ = data.quiz?.questions ?? [];
  const maxPoints = (c: Club) => data.quiz?.maxPoints[c.id] ?? 0;
  const quizClubs = useMemo(() => data.clubs.filter((c) => c.approval === 'approved'), [data.clubs]);
  const saved = user?.quizResult;
  const [i, setI] = useState(saved ? QUIZ.length : 0);
  const [calculating, setCalculating] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<QuizResult | undefined>(saved);

  const choose = async (a: number) => {
    if (calculating) return;
    const next = [...answers.slice(0, i), a];
    setAnswers(next);
    if (i + 1 < QUIZ.length) return setI(i + 1);
    // Last answer: the server calculates the match and saves it on the profile.
    setCalculating(true);
    const r = await saveQuizResult(next);
    setCalculating(false);
    if (!r.ok || !r.value) return toast.error('Your result could not be calculated', r.ok ? undefined : r.error);
    setResult(r.value);
    setI(QUIZ.length);
    window.scrollTo({ top: 0 });
  };

  const retake = () => {
    setAnswers([]);
    setResult(undefined);
    setI(0);
  };

  if (i >= QUIZ.length && result) {
    // Old or changed results: skip clubs that no longer exist or are no longer approved.
    const clubs = (Array.isArray(result.clubIds) ? result.clubIds : []).map((id) => quizClubs.find((c) => c.id === id)).filter((c): c is Club => !!c);
    return (
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 text-center">
          <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-gold-100 text-navy-900">
            <Trophy className="h-7 w-7" />
          </span>
          <h1 className="mt-3 font-display text-[28px] font-bold text-ink">
            {clubs.length > 1 ? 'It’s a tie! You match more than one club' : clubs.length === 1 ? `Your club match: ${clubs[0].shortName}` : 'No club matches these answers yet'}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">Taken {formatDateTime(result.takenAt)}. Your latest result is saved on your profile.</p>
        </div>
        <div className="space-y-4">
          {clubs.map((c) => (
            <ResultCard key={c.id} club={c} reason={c.quizReason || DEFAULT_REASON} score={result.scores?.[c.id] ?? 0} max={maxPoints(c)} />
          ))}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button variant="secondary" onClick={retake}>
            <RotateCcw className="h-4 w-4" /> Retake the quiz
          </Button>
          <ButtonLink to="/explore" variant="ghost">
            Browse all clubs
          </ButtonLink>
        </div>
      </div>
    );
  }

  const q = QUIZ[i];
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6">
        <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-royal-600">
          <Sparkles className="h-4 w-4" /> Which club fits you?
        </p>
        <h1 className="mt-1 font-display text-[26px] font-bold text-ink">Find your club in {QUIZ.length} quick questions</h1>
        <p className="text-sm text-ink-muted">No right or wrong answers. Pick what sounds most like you.</p>
      </div>
      <div className="mb-4 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={QUIZ.length} aria-valuenow={i}>
          <div className="h-full rounded-full bg-royal-600 transition-all" style={{ width: `${(i / QUIZ.length) * 100}%` }} />
        </div>
        <span className="text-[13px] font-semibold tabular-nums text-ink-muted">
          {i + 1}/{QUIZ.length}
        </span>
      </div>
      <Card className="p-6">
        <h2 className="font-display text-xl font-semibold text-ink">{q.q}</h2>
        <div className="mt-5 grid gap-2" role="radiogroup" aria-label={q.q}>
          {q.options.map((o, k) => (
            <button
              key={o.text}
              role="radio"
              aria-checked={answers[i] === k}
              onClick={() => choose(k)}
              className={cn(
                'flex items-center justify-between rounded-xl border px-4 py-3 text-left text-[15px] font-medium transition',
                answers[i] === k ? 'border-royal-600 bg-royal-50 text-ink' : 'border-line bg-white text-ink hover:border-royal-300 hover:bg-surface',
              )}
            >
              {o.text}
              <ArrowRight className="h-4 w-4 text-ink-faint" />
            </button>
          ))}
        </div>
      </Card>
      <div className="mt-4 flex justify-between">
        {i > 0 ? (
          <Button variant="ghost" onClick={() => setI(i - 1)}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
        ) : (
          <Link to="/" className="text-sm font-semibold text-ink-muted hover:text-ink">
            Cancel
          </Link>
        )}
        {saved && (
          <Button variant="ghost" onClick={() => (setResult(saved), setI(QUIZ.length))}>
            See my last result
          </Button>
        )}
      </div>
    </div>
  );
}
