import type { DataState } from '../store/seed';
import { hash } from '../lib/utils';
import { POST_TYPE_LABEL, type PostType } from '../types';

export type Range = '7d' | '30d' | '90d' | '12m';
export const RANGE_LABEL: Record<Range, string> = { '7d': 'Last 7 days', '30d': 'Last 30 days', '90d': 'Last 90 days', '12m': 'Last 12 months' };

/** Small deterministic PRNG so mock trends are stable between renders. */
function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/**
 * Builds the analytics view. Real store data (clubs, events, posts, applications)
 * drives the totals; historical trend lines are simulated around those totals,
 * since the demo has no long-term history.
 */
export function buildAnalytics(d: DataState, range: Range, clubId?: string) {
  const clubs = d.clubs.filter((c) => c.approval === 'approved' && (!clubId || c.id === clubId));
  const ids = new Set(clubs.map((c) => c.id));
  const events = d.events.filter((e) => ids.has(e.clubId) && e.approval === 'approved');
  const posts = d.posts.filter((p) => ids.has(p.clubId));
  const apps = d.applications.filter((a) => ids.has(a.clubId));
  const r = rng(hash(range + (clubId ?? 'all')));

  const points = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 13 : 12;
  const step = range === '90d' ? 7 : 1;
  const totalRegs = events.reduce((s, e) => s + e.registrations.length, 0);
  const scale = clubId ? 1 : 1;
  const baseDaily = Math.max(1, totalRegs / 20) * scale;

  const now = new Date();
  const label = (i: number) => {
    const back = points - 1 - i;
    if (range === '12m') {
      const dt = new Date(now.getFullYear(), now.getMonth() - back, 1);
      return dt.toLocaleDateString('en-GB', { month: 'short' });
    }
    const dt = new Date(now.getTime() - back * step * 86_400_000);
    return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  const registrationsOverTime = Array.from({ length: points }, (_, i) => {
    const mult = range === '12m' ? 26 : range === '90d' ? 6.5 : 1;
    const wave = 0.75 + 0.5 * Math.sin((i / points) * Math.PI * 2.2) + r() * 0.5;
    return { label: label(i), registrations: Math.round(baseDaily * mult * wave) };
  });

  const members = clubs.reduce((s, c) => s + c.memberCount, 0);
  const growthPoints = range === '12m' ? 12 : 8;
  const membershipGrowth = Array.from({ length: growthPoints }, (_, i) => {
    const t = (i + 1) / growthPoints;
    const shrink = range === '7d' ? 0.02 : range === '30d' ? 0.06 : range === '90d' ? 0.14 : 0.42;
    return {
      label: range === '12m' ? label(i) : `W${i + 1}`,
      members: Math.round(members * (1 - shrink + shrink * t) + (r() - 0.5) * members * 0.004),
    };
  });

  const popularClubs = clubs
    .map((c) => ({ name: c.shortName, members: c.memberCount }))
    .sort((a, b) => b.members - a.members)
    .slice(0, 7);

  const engagementByType = (Object.keys(POST_TYPE_LABEL) as PostType[])
    .map((t) => {
      const ps = posts.filter((p) => p.type === t);
      return { type: POST_TYPE_LABEL[t].replace('Competition results', 'Results').replace('Event photos', 'Photos'), likes: ps.reduce((s, p) => s + p.likes, 0), comments: ps.reduce((s, p) => s + p.comments.length, 0) * 12 };
    })
    .filter((x) => x.likes + x.comments > 0);

  const reached = (s: string[]) => apps.filter((a) => a.history.some((h) => s.includes(h.status)) || s.includes(a.status)).length;
  const funnel = [
    { stage: 'Applied', count: apps.length },
    { stage: 'Shortlisted', count: reached(['shortlisted', 'interview_scheduled', 'accepted']) },
    { stage: 'Interviewed', count: reached(['interview_scheduled', 'accepted']) },
    { stage: 'Accepted', count: reached(['accepted']) },
  ];

  const past = events.filter((e) => new Date(e.end) < now && e.registrations.length);
  const attendanceRate = past.length ? Math.round((past.reduce((s, e) => s + e.attended.length, 0) / past.reduce((s, e) => s + e.registrations.length, 0)) * 100) : 0;

  return {
    totals: {
      registrations: registrationsOverTime.reduce((s, p) => s + p.registrations, 0),
      liveRegistrations: totalRegs,
      attendanceRate,
      members,
      newMembers: membershipGrowth[membershipGrowth.length - 1].members - membershipGrowth[0].members,
      conversion: apps.length ? Math.round((funnel[3].count / apps.length) * 100) : 0,
      applications: apps.length,
    },
    registrationsOverTime,
    membershipGrowth,
    popularClubs,
    engagementByType,
    funnel,
    eventRows: events
      .map((e) => ({ title: e.title, registered: e.registrations.length, attended: e.attended.length, capacity: e.capacity, past: new Date(e.end) < now }))
      .sort((a, b) => b.registered - a.registered),
  };
}
