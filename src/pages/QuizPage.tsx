import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { useSelectors } from '../hooks/useSelectors';
import { Card, ClubLogo, RecruitmentBadge } from '../components/ui/Display';
import { Button, ButtonLink } from '../components/ui/Button';
import { cn, formatDateTime } from '../lib/utils';
import type { Club, QuizResult } from '../types';

/**
 * SR-17 … SR-20: everyday multiple-choice questions. Each answer gives points to clubs.
 * The club with the most points is the match; a tie shows every tied club.
 */
type ClubKey = 'utopia' | 'theatre' | 'warsha' | 'acpc' | 'tuners';
type Option = { text: string; points: Partial<Record<ClubKey, number>> };

export const QUIZ: { q: string; options: Option[] }[] = [
  {
    q: 'It’s a free Friday afternoon. What sounds best?',
    options: [
      { text: 'Helping friends plan a big get-together', points: { utopia: 2 } },
      { text: 'Watching a play or acting out funny scenes', points: { theatre: 2 } },
      { text: 'Drawing, painting or making something by hand', points: { warsha: 2 } },
      { text: 'Solving puzzles or a tricky coding problem', points: { acpc: 2 } },
      { text: 'Playing music or singing along to a playlist', points: { tuners: 2 } },
    ],
  },
  {
    q: 'In a group project, you’re usually the one who…',
    options: [
      { text: 'Organizes the team and keeps everyone on time', points: { utopia: 2 } },
      { text: 'Presents in front of the class', points: { theatre: 2, utopia: 1 } },
      { text: 'Makes the slides look beautiful', points: { warsha: 2 } },
      { text: 'Figures out the hardest technical part', points: { acpc: 2 } },
      { text: 'Keeps the mood up and the energy high', points: { tuners: 1, utopia: 1 } },
    ],
  },
  {
    q: 'Which school subject did you enjoy most?',
    options: [
      { text: 'Maths', points: { acpc: 2 } },
      { text: 'Art', points: { warsha: 2 } },
      { text: 'Music', points: { tuners: 2 } },
      { text: 'Literature and drama', points: { theatre: 2 } },
      { text: 'Activities and school trips', points: { utopia: 2 } },
    ],
  },
  {
    q: 'How do you feel about being on a stage?',
    options: [
      { text: 'I love it, give me the spotlight', points: { theatre: 2, tuners: 1 } },
      { text: 'Fine if I’m performing music', points: { tuners: 2 } },
      { text: 'I prefer making things happen behind the scenes', points: { utopia: 2, theatre: 1 } },
      { text: 'I’d rather my work be seen than me', points: { warsha: 2 } },
      { text: 'Not my thing, I like quiet focus', points: { acpc: 2 } },
    ],
  },
  {
    q: 'Pick a weekend plan:',
    options: [
      { text: 'A coding contest with friends', points: { acpc: 2 } },
      { text: 'A concert', points: { tuners: 2 } },
      { text: 'An art gallery or craft market', points: { warsha: 2 } },
      { text: 'A theatre show', points: { theatre: 2 } },
      { text: 'Volunteering at a festival', points: { utopia: 2 } },
    ],
  },
  {
    q: 'What would you like to get better at this year?',
    options: [
      { text: 'Problem solving and algorithms', points: { acpc: 2 } },
      { text: 'Confidence and public speaking', points: { theatre: 2, utopia: 1 } },
      { text: 'Leading a team and running events', points: { utopia: 2 } },
      { text: 'A creative skill like drawing or painting', points: { warsha: 2 } },
      { text: 'An instrument or my voice', points: { tuners: 2 } },
    ],
  },
  {
    q: 'Your phone’s most used app is probably…',
    options: [
      { text: 'Spotify or SoundCloud', points: { tuners: 2 } },
      { text: 'Pinterest or Instagram for art', points: { warsha: 2 } },
      { text: 'Codeforces, LeetCode or GitHub', points: { acpc: 2 } },
      { text: 'Group chats, always planning something', points: { utopia: 2 } },
      { text: 'YouTube for movies, sketches and shows', points: { theatre: 2 } },
    ],
  },
  {
    q: 'How much time do you want to give a club each week?',
    options: [
      { text: 'Regular weekly training, I like routine', points: { acpc: 1, tuners: 1 } },
      { text: 'Rehearsals before a big show', points: { theatre: 1, tuners: 1 } },
      { text: 'Busy around events, calm the rest of the time', points: { utopia: 1 } },
      { text: 'A relaxed workshop now and then', points: { warsha: 1 } },
    ],
  },
];

const REASON: Record<ClubKey, string> = {
  utopia: 'You like organizing, bringing people together and making big days happen.',
  theatre: 'You enjoy performing, telling stories and working as a cast.',
  warsha: 'You’re creative and like making things with your hands.',
  acpc: 'You enjoy logic, puzzles and solving hard problems.',
  tuners: 'Music is a big part of your life and you’d enjoy performing it.',
};

function score(answers: number[]) {
  const s: Record<string, number> = { utopia: 0, theatre: 0, warsha: 0, acpc: 0, tuners: 0 };
  answers.forEach((a, i) => {
    const pts = QUIZ[i].options[a]?.points ?? {};
    for (const [k, v] of Object.entries(pts)) s[k] += v ?? 0;
  });
  const max = Math.max(...Object.values(s));
  return { scores: s, top: Object.keys(s).filter((k) => s[k] === max) };
}

function ResultCard({ club, reason, score, max }: { club: Club; reason: string; score: number; max: number }) {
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
        {score} of {max} possible points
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
  const { user, saveQuizResult } = useStore();
  const { clubById } = useSelectors();
  const saved = user?.quizResult;
  const [i, setI] = useState(saved ? QUIZ.length : 0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<QuizResult | undefined>(saved);
  const maxPts = useMemo(() => QUIZ.reduce((s, q) => s + Math.max(...q.options.map((o) => Math.max(0, ...Object.values(o.points).map((v) => v ?? 0)))), 0), []);

  const choose = (a: number) => {
    const next = [...answers.slice(0, i), a];
    setAnswers(next);
    if (i + 1 < QUIZ.length) return setI(i + 1);
    const { scores, top } = score(next);
    const r: QuizResult = { clubIds: top, scores, takenAt: new Date().toISOString() };
    setResult(r);
    saveQuizResult(r);
    setI(QUIZ.length);
    window.scrollTo({ top: 0 });
  };

  const retake = () => {
    setAnswers([]);
    setResult(undefined);
    setI(0);
  };

  if (i >= QUIZ.length && result) {
    const clubs = result.clubIds.map((id) => clubById.get(id)).filter(Boolean) as Club[];
    return (
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 text-center">
          <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-gold-100 text-navy-900">
            <Trophy className="h-7 w-7" />
          </span>
          <h1 className="mt-3 font-display text-[28px] font-bold text-ink">{clubs.length > 1 ? 'It’s a tie! You match more than one club' : `Your club match: ${clubs[0]?.shortName}`}</h1>
          <p className="mt-1 text-sm text-ink-muted">Taken {formatDateTime(result.takenAt)}. Your latest result is saved on your profile.</p>
        </div>
        <div className="space-y-4">
          {clubs.map((c) => (
            <ResultCard key={c.id} club={c} reason={REASON[c.id as ClubKey] ?? ''} score={result.scores[c.id] ?? 0} max={maxPts} />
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
