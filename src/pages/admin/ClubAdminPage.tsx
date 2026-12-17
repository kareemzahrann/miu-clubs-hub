import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarPlus, Pencil, PenSquare, Users } from 'lucide-react';
import { ReportsPanel } from '../../components/admin/ReportsPanel';
import { InterviewSlots } from '../../components/admin/InterviewSlots';
import { ClubDialog } from '../../components/admin/ClubDialog';
import { RecruitmentSettings } from '../../components/clubadmin/RecruitmentSettings';
import { OverviewTab } from '../../components/clubadmin/OverviewTab';
import { ApplicationsTab } from '../../components/clubadmin/ApplicationsTab';
import { PostsTab } from '../../components/clubadmin/PostsTab';
import { EventsTab } from '../../components/clubadmin/EventsTab';
import { ParticipantsTab } from '../../components/clubadmin/ParticipantsTab';
import type { ClubAdminTab as Tab } from '../../components/clubadmin/tabs';
import { useStore } from '../../store/AppStore';
import { useSelectors } from '../../hooks/useSelectors';
import { PostEditor } from '../../components/feed/PostEditor';
import { EventEditor } from '../../components/events/EventEditor';
import { ApplicationReview } from '../../components/applications/ApplicationReview';
import { AnalyticsDashboard } from '../AnalyticsPage';
import { ClubLogo, EmptyState, PageHeader, Tabs } from '../../components/ui/Display';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import type { ClubEvent, Post } from '../../types';

/**
 * Club Manager Dashboard: one club's applications, interviews, recruitment, posts, events, participants
 * and reports. Each tab is its own component in src/components/clubadmin/.
 */
export function ClubAdminPage() {
  const { user, data, deletePost, cancelEvent } = useStore();
  const [cancelling, setCancelling] = useState<ClubEvent | undefined>();
  const { clubById } = useSelectors();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'overview';
  const setTab = (t: Tab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true });

  const clubId = user?.managedClubId ?? '';
  const club = clubById.get(clubId);

  const [composer, setComposer] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | undefined>();
  const [deleting, setDeleting] = useState<Post | undefined>();
  const [eventEditor, setEventEditor] = useState<{ open: boolean; event?: ClubEvent }>({ open: false });
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [partEvent, setPartEvent] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);

  const apps = useMemo(() => data.applications.filter((a) => a.clubId === clubId).sort((a, b) => +new Date(b.submittedAt) - +new Date(a.submittedAt)), [data.applications, clubId]);
  const posts = data.posts.filter((p) => p.clubId === clubId).sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const events = data.events.filter((e) => e.clubId === clubId).sort((a, b) => +new Date(b.start) - +new Date(a.start));

  if (!club) return <EmptyState icon={Users} title="No club assigned" body="This account doesn’t manage a club yet." />;

  const pending = apps.filter((a) => a.status === 'submitted' || a.status === 'under_review').length;
  const reviewing = reviewId ? data.applications.find((a) => a.id === reviewId) ?? null : null;

  return (
    <div>
      <PageHeader
        eyebrow="Club Manager"
        title={club.name}
        subtitle="Manage posts, events, recruitment, and applications for your club."
        action={
          <>
            <Button variant="ghost" onClick={() => setEditingProfile(true)}>
              <Pencil className="h-4 w-4" /> Edit club profile
            </Button>
            <Button variant="secondary" onClick={() => setEventEditor({ open: true })}>
              <CalendarPlus className="h-4 w-4" /> New event
            </Button>
            <Button onClick={() => setComposer(true)}>
              <PenSquare className="h-4 w-4" /> New post
            </Button>
          </>
        }
      />
      <ClubDialog mode="manager" open={editingProfile} club={club} onClose={() => setEditingProfile(false)} />
      <Tabs<Tab>
        className="mb-6"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'applications', label: 'Applications', count: pending },
          { id: 'interviews', label: 'Interviews' },
          { id: 'recruitment', label: 'Recruitment' },
          { id: 'posts', label: 'Posts', count: posts.length },
          { id: 'events', label: 'Events', count: events.length },
          { id: 'participants', label: 'Participants' },
          { id: 'analytics', label: 'Reports' },
        ]}
      />

      {tab === 'overview' && <OverviewTab club={club} apps={apps} events={events} setTab={setTab} setReviewId={setReviewId} />}
      {tab === 'applications' && <ApplicationsTab club={club} apps={apps} setReviewId={setReviewId} />}
      {tab === 'interviews' && <InterviewSlots clubId={clubId} onOpenApp={setReviewId} />}
      {tab === 'recruitment' && <RecruitmentSettings clubId={clubId} />}
      {tab === 'posts' && <PostsTab posts={posts} setComposer={setComposer} setEditingPost={setEditingPost} setDeleting={setDeleting} />}
      {tab === 'events' && <EventsTab events={events} setPartEvent={setPartEvent} setTab={setTab} setEventEditor={setEventEditor} setCancelling={setCancelling} />}
      {tab === 'participants' && <ParticipantsTab events={events} partEvent={partEvent} setPartEvent={setPartEvent} />}

      {tab === 'analytics' && (
        <div className="space-y-6">
          <ReportsPanel lockClubId={clubId} />
          <AnalyticsDashboard clubId={clubId} compact />
        </div>
      )}

      <div className="mt-8 flex items-center gap-2 text-[12px] text-ink-faint">
        <ClubLogo club={club} size={20} className="rounded ring-0" /> You manage {club.shortName}. Other clubs’ data can’t be changed from this account.
      </div>

      <PostEditor open={composer} onClose={() => setComposer(false)} defaultClubId={clubId} />
      <PostEditor open={!!editingPost} onClose={() => setEditingPost(undefined)} post={editingPost} />
      <EventEditor open={eventEditor.open} onClose={() => setEventEditor({ open: false })} clubId={clubId} event={eventEditor.event} />
      <ApplicationReview app={reviewing} onClose={() => setReviewId(null)} />
      <ConfirmDialog
        open={!!cancelling}
        onClose={() => setCancelling(undefined)}
        onConfirm={async () => {
          if (!cancelling) return;
          const r = await cancelEvent(cancelling.id);
          r.ok ? toast.success('Event cancelled', `${cancelling.registrations.length + cancelling.waitlist.length} students were notified.`) : toast.error(r.error);
        }}
        title="Cancel this event?"
        body={`Everyone registered or on the waiting list for “${cancelling?.title ?? ''}” will get a notification and an e-mail. This can’t be undone.`}
        confirmLabel="Cancel event"
        danger
      />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(undefined)}
        onConfirm={async () => {
          if (deleting) {
            const r = await deletePost(deleting.id);
            r.ok ? toast.success('Post deleted') : toast.error(r.error);
          }
        }}
        title="Delete this post?"
        body="The post and its comments will be removed for everyone. This can’t be undone."
        confirmLabel="Delete post"
        danger
      />
    </div>
  );
}
