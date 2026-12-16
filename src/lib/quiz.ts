import { QUIZ_TAGS, type Club, type QuizTag } from '../types';

/**
 * SR-17 … SR-20: the club quiz. Everyday multiple-choice questions; each answer gives points to
 * interests (tags). A club scores the points of the tags it lists in `quizTags`, so a club added
 * later by the administrator takes part automatically. A tie shows every tied club.
 */
export type QuizOption = { text: string; points: Partial<Record<QuizTag, number>> };

export const QUIZ: { q: string; options: QuizOption[] }[] = [
  {
    q: 'It’s a free Friday afternoon. What sounds best?',
    options: [
      { text: 'Helping friends plan a big get-together', points: { organizing: 2 } },
      { text: 'Watching a play or acting out funny scenes', points: { performing: 2 } },
      { text: 'Drawing, painting or making something by hand', points: { art: 2 } },
      { text: 'Solving puzzles or a tricky coding problem', points: { coding: 2 } },
      { text: 'Playing music or singing along to a playlist', points: { music: 2 } },
      { text: 'Playing football or a match with friends', points: { sports: 2 } },
    ],
  },
  {
    q: 'In a group project, you’re usually the one who…',
    options: [
      { text: 'Organizes the team and keeps everyone on time', points: { organizing: 2 } },
      { text: 'Presents in front of the class', points: { performing: 2, organizing: 1 } },
      { text: 'Makes the slides look beautiful', points: { art: 2 } },
      { text: 'Figures out the hardest technical part', points: { coding: 2 } },
      { text: 'Keeps the mood up and the energy high', points: { music: 1, organizing: 1 } },
      { text: 'Makes sure nobody is left out and everyone gets help', points: { community: 2 } },
    ],
  },
  {
    q: 'Which school subject did you enjoy most?',
    options: [
      { text: 'Maths', points: { coding: 2 } },
      { text: 'Art', points: { art: 2 } },
      { text: 'Music', points: { music: 2 } },
      { text: 'Literature and drama', points: { performing: 2 } },
      { text: 'Activities and school trips', points: { organizing: 2 } },
      { text: 'PE and sports', points: { sports: 2 } },
      { text: 'Social studies', points: { community: 2 } },
    ],
  },
  {
    q: 'How do you feel about being on a stage?',
    options: [
      { text: 'I love it, give me the spotlight', points: { performing: 2, music: 1 } },
      { text: 'Fine if I’m performing music', points: { music: 2 } },
      { text: 'I prefer making things happen behind the scenes', points: { organizing: 2, performing: 1 } },
      { text: 'I’d rather my work be seen than me', points: { art: 2 } },
      { text: 'Not my thing, I like quiet focus', points: { coding: 2 } },
      { text: 'I’d rather be on a pitch or a court', points: { sports: 2 } },
      { text: 'I’d rather be helping wherever I’m needed', points: { community: 2 } },
    ],
  },
  {
    q: 'Pick a weekend plan:',
    options: [
      { text: 'A coding contest with friends', points: { coding: 2 } },
      { text: 'A concert', points: { music: 2 } },
      { text: 'An art gallery or craft market', points: { art: 2 } },
      { text: 'A theatre show', points: { performing: 2 } },
      { text: 'A football match or a long run', points: { sports: 2 } },
      { text: 'Volunteering at a festival', points: { organizing: 2 } },
      { text: 'A charity drive or a community clean-up', points: { community: 2 } },
    ],
  },
  {
    q: 'What would you like to get better at this year?',
    options: [
      { text: 'Problem solving and algorithms', points: { coding: 2 } },
      { text: 'Confidence and public speaking', points: { performing: 2, organizing: 1 } },
      { text: 'Leading a team and running events', points: { organizing: 2 } },
      { text: 'A creative skill like drawing or painting', points: { art: 2 } },
      { text: 'An instrument or my voice', points: { music: 2 } },
      { text: 'Getting fitter or making a sports team', points: { sports: 2 } },
    ],
  },
  {
    q: 'Your phone’s most used app is probably…',
    options: [
      { text: 'Spotify or SoundCloud', points: { music: 2 } },
      { text: 'Pinterest or Instagram for art', points: { art: 2 } },
      { text: 'Codeforces, LeetCode or GitHub', points: { coding: 2 } },
      { text: 'Group chats, always planning something', points: { organizing: 2 } },
      { text: 'YouTube for movies, sketches and shows', points: { performing: 2 } },
      { text: 'A fitness or running app', points: { sports: 2 } },
      { text: 'Pages for charities and volunteering', points: { community: 2 } },
    ],
  },
  {
    q: 'How much time do you want to give a club each week?',
    options: [
      { text: 'Regular weekly training, I like routine', points: { coding: 1, music: 1, sports: 1 } },
      { text: 'Rehearsals before a big show', points: { performing: 1, music: 1 } },
      { text: 'Busy around events, calm the rest of the time', points: { organizing: 1 } },
      { text: 'A relaxed workshop now and then', points: { art: 1 } },
      { text: 'A few hours a week helping people who need it', points: { community: 1 } },
    ],
  },
];

/** Tags of a club, safe for clubs saved before quiz tags existed. */
export const clubTags = (club: Pick<Club, 'quizTags'>): QuizTag[] => (Array.isArray(club.quizTags) ? club.quizTags : []);

/** Points per tag for a set of answers (answer = option index per question). */
export function tagPoints(answers: number[]): Record<QuizTag, number> {
  const t = Object.fromEntries(QUIZ_TAGS.map((k) => [k, 0])) as Record<QuizTag, number>;
  answers.forEach((a, i) => {
    const pts = QUIZ[i]?.options[a]?.points ?? {};
    for (const k of QUIZ_TAGS) t[k] += pts[k] ?? 0;
  });
  return t;
}

/** Scores every club (by id) and returns the best match(es). No points at all = no match. */
export function score(answers: number[], clubs: Pick<Club, 'id' | 'quizTags'>[]) {
  const t = tagPoints(answers);
  const scores: Record<string, number> = {};
  for (const c of clubs) scores[c.id] = clubTags(c).reduce((s, tag) => s + t[tag], 0);
  const max = Math.max(0, ...Object.values(scores));
  return { scores, top: max > 0 ? clubs.filter((c) => scores[c.id] === max).map((c) => c.id) : [] };
}

/** Highest score a club can reach: the best option for its tags in every question. */
export const maxPoints = (club: Pick<Club, 'quizTags'>) =>
  QUIZ.reduce((s, q) => s + Math.max(0, ...q.options.map((o) => clubTags(club).reduce((p, tag) => p + (o.points[tag] ?? 0), 0))), 0);

export const DEFAULT_REASON = 'Your answers match this club’s focus.';
