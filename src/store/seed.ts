import type { ActivityItem, AppNotification, Application, ApplicationDraft, Club, ClubEvent, EmailMessage, InterviewSlot, Membership, Post, QuizData, User } from '../types';
import { seedClubs } from '../data/clubs';
import { seedEvents } from '../data/events';
import { seedPosts } from '../data/posts';
import { seedRoster, seedUsers } from '../data/users';
import { seedApplications, seedMemberships, seedNotifications, seedSlots } from '../data/applications';
import { hoursAgo } from '../lib/utils';

export interface DataState {
  version: number;
  users: User[];
  clubs: Club[];
  posts: Post[];
  events: ClubEvent[];
  applications: Application[];
  memberships: Membership[];
  notifications: AppNotification[];
  activity: ActivityItem[];
  /** SR-15 */
  interviewSlots: InterviewSlot[];
  /** SR-13 */
  drafts: ApplicationDraft[];
  /** UR-03: simulated e-mail outbox (a real system sends these through a mail server). */
  emails: EmailMessage[];
  /** SR-21: reminders already sent, so each goes out once. */
  remindersSent: string[];
  /** Sent by the server with the state; not part of the seed data. */
  quiz?: QuizData;
}

export const DATA_VERSION = 6;

export function createSeed(): DataState {
  const roster = seedRoster();
  const applications = seedApplications(roster);
  return {
    version: DATA_VERSION,
    users: [...seedUsers(), ...roster],
    clubs: seedClubs(),
    posts: seedPosts(),
    events: seedEvents(),
    applications,
    memberships: seedMemberships(roster, applications),
    notifications: seedNotifications(),
    interviewSlots: seedSlots(),
    drafts: [],
    emails: [],
    remindersSent: [],
    activity: [
      { id: 'act1', text: 'Utopia published “Welcome Week Party”', at: hoursAgo(5) },
      { id: 'act2', text: 'Tuners published “Tuners Winter Concert”', at: hoursAgo(22) },
      { id: 'act3', text: 'Laila Ibrahim applied to Tuners', at: hoursAgo(20) },
      { id: 'act4', text: 'Laila Ibrahim booked an ACPC interview time', at: hoursAgo(26) },
      { id: 'act5', text: 'El-Warsha published “Watercolour Basics Workshop”', at: hoursAgo(14) },
      { id: 'act6', text: 'ACPC Club MIU posted competition results', at: hoursAgo(40) },
    ],
  };
}
