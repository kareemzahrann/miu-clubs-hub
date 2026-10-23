import { useMemo } from 'react';
import { useStore } from '../store/AppStore';
import type { Application, Club, ClubEvent } from '../types';

/** Derived, memoised views over the store. Keeps page components lean. */
export function useSelectors() {
  const { data, user } = useStore();

  return useMemo(() => {
    const clubById = new Map<string, Club>(data.clubs.map((c) => [c.id, c]));
    const approvedClubs = data.clubs.filter((c) => c.approval === 'approved');
    const approvedEvents = data.events.filter((e) => e.approval === 'approved');
    const now = Date.now();
    const upcomingEvents = approvedEvents.filter((e) => e.status !== 'cancelled' && new Date(e.end).getTime() >= now).sort((a, b) => +new Date(a.start) - +new Date(b.start));
    const pastEvents = approvedEvents.filter((e) => e.status !== 'cancelled' && new Date(e.end).getTime() < now).sort((a, b) => +new Date(b.start) - +new Date(a.start));

    const myMemberships = user ? data.memberships.filter((m) => m.userId === user.id) : [];
    const myClubIds = new Set(myMemberships.map((m) => m.clubId));
    const myApplications = user ? data.applications.filter((a) => a.userId === user.id) : [];
    const myAppByClub = new Map<string, Application>(myApplications.map((a) => [a.clubId, a]));
    const myEvents = user ? approvedEvents.filter((e) => e.registrations.includes(user.id) || e.waitlist.includes(user.id)) : [];
    const myNotifications = user ? data.notifications.filter((n) => n.userId === user.id).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)) : [];
    const unreadCount = myNotifications.filter((n) => !n.read).length;

    const nextEventFor = (clubId: string): ClubEvent | undefined => upcomingEvents.find((e) => e.clubId === clubId);

    const suggestedClubs = approvedClubs
      .filter((c) => !myClubIds.has(c.id) && !(myAppByClub.get(c.id) && myAppByClub.get(c.id)!.status !== 'rejected'))
      .map((c) => ({ c, score: (user?.interests.includes(c.category) ? 3 : 0) + (c.recruitment.status === 'open' ? 1 : 0) + c.memberCount / 1000 }))
      .sort((a, b) => b.score - a.score)
      .map((x) => x.c);

    const upcomingInterviews = myApplications
      .filter((a) => a.status === 'interview_scheduled' && a.interview)
      .sort((a, b) => (a.interview!.date + a.interview!.startTime).localeCompare(b.interview!.date + b.interview!.startTime));

    return {
      clubById,
      approvedClubs,
      approvedEvents,
      upcomingEvents,
      pastEvents,
      myMemberships,
      myClubIds,
      myApplications,
      myAppByClub,
      myEvents,
      myNotifications,
      unreadCount,
      nextEventFor,
      suggestedClubs,
      upcomingInterviews,
    };
  }, [data, user]);
}
