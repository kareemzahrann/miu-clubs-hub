export type Role = 'student' | 'club_admin' | 'platform_admin';

export type ClubCategory =
  | 'Technology'
  | 'Business & Entrepreneurship'
  | 'Media & Marketing'
  | 'Art & Design'
  | 'Community Service'
  | 'Sports'
  | 'Academic & Professional';

export const CLUB_CATEGORIES: ClubCategory[] = [
  'Technology',
  'Business & Entrepreneurship',
  'Media & Marketing',
  'Art & Design',
  'Community Service',
  'Sports',
  'Academic & Professional',
];

/** Interests the club quiz scores. Each club lists the tags it matches, so new clubs join the quiz automatically. */
export const QUIZ_TAGS = ['organizing', 'performing', 'art', 'coding', 'music', 'community', 'sports'] as const;
export type QuizTag = (typeof QUIZ_TAGS)[number];
export const QUIZ_TAG_LABELS: Record<QuizTag, string> = {
  organizing: 'Organizing & events',
  performing: 'Acting & performing',
  art: 'Art & making things',
  coding: 'Coding & problem solving',
  music: 'Music & singing',
  community: 'Volunteering & community',
  sports: 'Sports & fitness',
};

export const FACULTIES = [
  'Computer Science',
  'Engineering',
  'Business Administration',
  'Mass Communication',
  'Pharmacy',
  'Dentistry',
  'Al-Alsun (Languages)',
  'Economics & Political Science',
] as const;

export const ACADEMIC_YEARS = ['Freshman (Year 1)', 'Sophomore (Year 2)', 'Junior (Year 3)', 'Senior (Year 4)', 'Year 5'] as const;

export interface User {
  id: string;
  name: string;
  email: string;
  studentId: string;
  faculty: string;
  year: string;
  role: Role;
  /** For club admins: the one club they manage */
  managedClubId?: string;
  avatar?: string;
  bio: string;
  skills: string[];
  interests: ClubCategory[];
  joinedAt: string;
  // Passwords never reach the browser: the server stores a bcrypt hash (NFR-05).
  status: 'active' | 'suspended';
  /** SR-01: student accounts start inactive until the e-mailed activation link is opened. */
  activated: boolean;
  activationToken?: string;
  /** UR-03: also send notifications by e-mail. */
  emailNotifications: boolean;
  /** SR-20: last club-quiz result. */
  quizResult?: QuizResult;
  /** Set on your own account when it is a built-in demo account (its e-mails stay in the demo inbox). */
  demoAccount?: boolean;
}

/** The club quiz as the server sends it: question text only (scoring happens on the server, SR-19). */
export interface QuizData {
  questions: { q: string; options: { text: string }[] }[];
  /** Highest score each club can reach, for the "x of y points" line. */
  maxPoints: Record<string, number>;
}

export interface QuizResult {
  clubIds: string[];
  scores: Record<string, number>;
  takenAt: string;
}

export type RecruitmentStatus = 'open' | 'closed' | 'soon';
export type JoinMode = 'open' | 'application';
export type ApprovalStatus = 'approved' | 'pending' | 'rejected';

export interface BoardMember {
  name: string;
  role: string;
  faculty: string;
}

export type FormFieldType = 'text' | 'number' | 'date' | 'choice' | 'file';
export const FORM_FIELD_LABEL: Record<FormFieldType, string> = { text: 'Text', number: 'Number', date: 'Date', choice: 'Choices', file: 'File upload' };

export interface FormField {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  options?: string[];
  help?: string;
}

export interface Recruitment {
  status: RecruitmentStatus;
  /** SR-11: recruitment period start. */
  startDate?: string;
  /** SR-11: recruitment period end. */
  deadline?: string;
  departments: string[];
  requiredSkills: string[];
  preferredExperience: string[];
  eligibility: string[];
  documents: string[];
  process: string[];
  portfolioRequired: boolean;
  /** SR-12: the club's own application form. */
  form: FormField[];
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  category: ClubCategory;
  tagline: string;
  description: string;
  mission: string;
  cover: string;
  /** Uploaded logo (api/media?f=...) for clubs the administrator adds. Built-in clubs use bundled logos. */
  logo?: string | null;
  logoColor: string;
  /** Interests this club matches in the club quiz (empty = never matched). */
  quizTags: QuizTag[];
  /** "Why this club" text shown on a quiz result. */
  quizReason?: string;
  memberCount: number;
  founded: number;
  verified: boolean;
  featured: boolean;
  joinMode: JoinMode;
  socials: { instagram?: string; facebook?: string; linkedin?: string; website?: string };
  board: BoardMember[];
  recruitment: Recruitment;
  approval: ApprovalStatus;
  createdAt: string;
}

export type PostType =
  | 'general'
  | 'announcement'
  | 'recruitment'
  | 'event'
  | 'workshop'
  | 'results'
  | 'gallery';

export const POST_TYPE_LABEL: Record<PostType, string> = {
  general: 'Update',
  announcement: 'Announcement',
  recruitment: 'Recruitment',
  event: 'Event',
  workshop: 'Workshop',
  results: 'Competition results',
  gallery: 'Event photos',
};

export interface Comment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
  /** Set when the author edited the comment. */
  editedAt?: string | null;
}

export interface Post {
  id: string;
  clubId: string;
  type: PostType;
  text: string;
  images: string[];
  createdAt: string;
  pinned: boolean;
  likes: number;
  likedBy: string[];
  savedBy: string[];
  comments: Comment[];
  eventId?: string;
  authorName: string;
}

export type EventType = 'Workshop' | 'Competition' | 'Seminar' | 'Networking' | 'Social';
export const EVENT_TYPES: EventType[] = ['Workshop', 'Competition', 'Seminar', 'Networking', 'Social'];

export interface ScheduleItem {
  time: string;
  title: string;
}

export interface ClubEvent {
  id: string;
  clubId: string;
  title: string;
  type: EventType;
  summary: string;
  description: string;
  image: string;
  start: string;
  end: string;
  location: string;
  capacity: number;
  registrationDeadline: string;
  registrations: string[];
  attended: string[];
  schedule: ScheduleItem[];
  allowCancel: boolean;
  approval: ApprovalStatus;
  createdAt: string;
  /** UR-10: a cancelled event stays visible but closed. */
  status: 'active' | 'cancelled';
  /** SR-09: students waiting for a spot, in order. */
  waitlist: string[];
  /** UR-05: students who confirmed they will attend. */
  confirmed: string[];
}

export type ApplicationStatus =
  | 'submitted'
  | 'under_review'
  | 'shortlisted'
  | 'interview_scheduled'
  | 'accepted'
  | 'rejected';

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus | 'not_applied', string> = {
  not_applied: 'Not Applied',
  submitted: 'Submitted',
  under_review: 'Under Review',
  shortlisted: 'Shortlisted',
  interview_scheduled: 'Interview',
  accepted: 'Accepted',
  rejected: 'Rejected',
};

/** SR-15: an interview time created by a club. */
export interface InterviewSlot {
  id: string;
  clubId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMin: number;
  mode: 'in_person' | 'online';
  location: string;
  meetingLink?: string;
  contactPerson: string;
  contactEmail: string;
  instructions: string;
  bookedBy?: string; // application id
}

export interface UploadedFile {
  /** Stored file (download at api/attachment?id=...). Missing on old answers that only kept the name. */
  id?: string;
  name: string;
  size: number;
  type: string;
}

export type AnswerValue = string | UploadedFile;

export interface Interview {
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  mode: 'in_person' | 'online';
  location: string;
  meetingLink?: string;
  instructions: string;
  contactPerson: string;
  contactEmail: string;
}

export interface Application {
  id: string;
  clubId: string;
  userId: string;
  name: string;
  email: string;
  studentId: string;
  faculty: string;
  year: string;
  department: string;
  motivation: string;
  experience: string;
  availability: string[];
  portfolio?: string;
  status: ApplicationStatus;
  submittedAt: string;
  updatedAt: string;
  interview?: Interview;
  history: { status: ApplicationStatus; at: string }[];
  /** SR-12: answers to the club's form, by field id. */
  answers?: Record<string, AnswerValue>;
  /** SR-15: set when invited; the student then books a slot. */
  invitedAt?: string;
  slotId?: string;
  /** SR-16: interview result. */
  interviewScore?: number;
  decisionNote?: string;
}

/** SR-13: a saved, unfinished application. */
export interface ApplicationDraft {
  userId: string;
  clubId: string;
  department: string;
  answers: Record<string, AnswerValue>;
  updatedAt: string;
}

/** UR-03: e-mail copy of a notification (simulated outbox in this demo). */
export interface EmailMessage {
  id: string;
  to: string;
  userId: string;
  subject: string;
  body: string;
  link?: string;
  sentAt: string;
}

export interface Membership {
  userId: string;
  clubId: string;
  joinedAt: string;
  department?: string;
}

export type NotificationKind = 'application' | 'interview' | 'post' | 'event' | 'recruitment' | 'system';

export interface AppNotification {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
  createdAt: string;
  read: boolean;
  emailed?: boolean;
}

export interface ActivityItem {
  id: string;
  text: string;
  at: string;
}
