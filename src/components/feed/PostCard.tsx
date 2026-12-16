import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, CalendarDays, Heart, MapPin, MessageCircle, MoreHorizontal, Pencil, Pin, PinOff, Send, Share2, Trash2, Users } from 'lucide-react';
import type { Post } from '../../types';
import { POST_TYPE_LABEL } from '../../types';
import { useStore } from '../../store/AppStore';
import { useSelectors } from '../../hooks/useSelectors';
import { Avatar, Badge, Card, ClubLogo, SafeImage, VerifiedBadge } from '../ui/Display';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { PostEditor } from './PostEditor';
import { canManageClub } from '../../lib/permissions';
import { cn, compactNumber, copyText, formatDate, formatTime, timeAgo } from '../../lib/utils';

function Gallery({ images, seed }: { images: string[]; seed: string }) {
  if (images.length === 0) return null;
  if (images.length === 1) return <SafeImage src={images[0]} alt="Post image" seed={seed} className="aspect-[16/9] w-full rounded-xl" />;
  return (
    <div className={cn('grid gap-1.5 overflow-hidden rounded-xl', images.length === 2 ? 'grid-cols-2' : 'grid-cols-3 grid-rows-2')}>
      {images.slice(0, 4).map((src, i) => (
        <SafeImage
          key={src + i}
          src={src}
          alt={`Post image ${i + 1}`}
          seed={seed + i}
          className={cn('h-full w-full', images.length === 2 ? 'aspect-square' : i === 0 ? 'col-span-2 row-span-2 aspect-[4/3]' : 'aspect-[4/3]')}
        />
      ))}
    </div>
  );
}

export function PostCard({ post, defaultOpenComments = false }: { post: Post; defaultOpenComments?: boolean }) {
  const { user, data, toggleLike, toggleSave, addComment, updatePost, deletePost, registerEvent } = useStore();
  const { clubById } = useSelectors();
  const toast = useToast();
  const nav = useNavigate();
  const club = clubById.get(post.clubId);
  const [expanded, setExpanded] = useState(false);
  const [showComments, setShowComments] = useState(defaultOpenComments);
  const [comment, setComment] = useState('');
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [likePulse, setLikePulse] = useState(false);
  if (!club || !user) return null;

  const liked = post.likedBy.includes(user.id);
  const saved = post.savedBy.includes(user.id);
  const event = post.eventId ? data.events.find((e) => e.id === post.eventId) : undefined;
  const registered = event?.registrations.includes(user.id);
  const isFull = event ? event.registrations.length >= event.capacity : false;
  const manage = canManageClub(user, post.clubId);
  const long = post.text.length > 280;
  const text = long && !expanded ? post.text.slice(0, 260).trimEnd() + '…' : post.text;
  const isRecruitment = post.type === 'recruitment' && club.recruitment.status === 'open';

  const share = async () => {
    const url = `${window.location.href.split('#')[0]}#/posts/${post.id}`;
    const okCopy = await copyText(url);
    okCopy ? toast.success('Link copied', 'Paste it anywhere to share this post.') : toast.error('Couldn’t copy the link', url);
  };

  const submitComment = async (e: FormEvent) => {
    e.preventDefault();
    const r = await addComment(post.id, comment);
    if (!r.ok) return toast.error(r.error);
    setComment('');
  };

  return (
    <Card as="article" className={cn('overflow-hidden', post.pinned && 'ring-1 ring-gold-100', isRecruitment && 'border-gold-100')}>
      {(post.pinned || isRecruitment) && (
        <div className={cn('flex items-center gap-2 px-5 py-2 text-[12px] font-semibold', isRecruitment ? 'bg-gold-50 text-gold-700' : 'bg-surface text-ink-muted')}>
          {post.pinned && (
            <span className="inline-flex items-center gap-1">
              <Pin className="h-3.5 w-3.5" /> Pinned announcement
            </span>
          )}
          {post.pinned && isRecruitment && <span className="text-gold-600">·</span>}
          {isRecruitment && <span>Recruitment Open</span>}
        </div>
      )}

      <div className="p-5">
        <header className="flex items-start gap-3">
          <Link to={`/clubs/${club.id}`}>
            <ClubLogo club={club} size={44} />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <Link to={`/clubs/${club.id}`} className="truncate font-semibold text-ink hover:text-royal-700">
                {club.name}
              </Link>
              {club.verified && <VerifiedBadge />}
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-ink-faint">
              <Link to={`/posts/${post.id}`} className="hover:underline">
                <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
              </Link>
              <span>·</span>
              <span>{POST_TYPE_LABEL[post.type]}</span>
            </p>
          </div>
          {isRecruitment && <Badge tone="green" className="hidden sm:inline-flex">Recruitment Open</Badge>}
          {manage && (
            <div className="relative">
              <button onClick={() => setMenu((m) => !m)} aria-label="Post options" className="rounded-lg p-1.5 text-ink-faint hover:bg-surface hover:text-ink">
                <MoreHorizontal className="h-5 w-5" />
              </button>
              {menu && (
                <div className="absolute right-0 top-full z-20 mt-1 w-44 animate-fade-in overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lift" onMouseLeave={() => setMenu(false)}>
                  <button className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-surface" onClick={() => (setMenu(false), setEditing(true))}>
                    <Pencil className="h-4 w-4 text-ink-faint" /> Edit post
                  </button>
                  <button
                    className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-surface"
                    onClick={() => {
                      setMenu(false);
                      void updatePost(post.id, { pinned: !post.pinned }).then((r) =>
                        r.ok ? toast.success(post.pinned ? 'Post unpinned' : 'Post pinned') : toast.error('Couldn’t update the post', r.error),
                      );
                    }}
                  >
                    {post.pinned ? <PinOff className="h-4 w-4 text-ink-faint" /> : <Pin className="h-4 w-4 text-ink-faint" />} {post.pinned ? 'Unpin' : 'Pin to top'}
                  </button>
                  <button className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50" onClick={() => (setMenu(false), setConfirmDelete(true))}>
                    <Trash2 className="h-4 w-4" /> Delete
                  </button>
                </div>
              )}
            </div>
          )}
        </header>

        <div className="mt-3.5 whitespace-pre-line text-[15px] leading-relaxed text-ink">
          {text}
          {long && (
            <button onClick={() => setExpanded((x) => !x)} className="ml-1 font-semibold text-royal-600 hover:underline">
              {expanded ? 'Show less' : 'See more'}
            </button>
          )}
        </div>

        {post.images.length > 0 && (
          <div className="mt-4">
            <Gallery images={post.images} seed={post.id} />
          </div>
        )}

        {event && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-line bg-surface p-3.5 sm:flex-row sm:items-center">
            <div className="flex shrink-0 flex-col items-center justify-center rounded-lg bg-white px-3 py-1.5 ring-1 ring-line">
              <span className="text-[11px] font-bold uppercase text-royal-600">{formatDate(event.start, { month: 'short' })}</span>
              <span className="font-display text-xl font-bold leading-none">{new Date(event.start).getDate()}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{event.title}</p>
              <p className="mt-0.5 flex flex-wrap gap-x-3 text-[12px] text-ink-muted">
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3.5 w-3.5" /> {formatDate(event.start)} · {formatTime(event.start)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {event.location}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> {Math.max(0, event.capacity - event.registrations.length)} seats left
                </span>
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => nav(`/events/${event.id}`)}>
                View Event
              </Button>
              {user.role !== 'platform_admin' && new Date(event.start) > new Date() && (
                <Button
                  size="sm"
                  disabled={registered || isFull}
                  onClick={async () => {
                    const r = await registerEvent(event.id);
                    r.ok ? toast.success('You’re registered', event.title) : toast.error('Registration failed', r.error);
                  }}
                >
                  {registered ? 'Registered' : isFull ? 'Full' : 'Register Now'}
                </Button>
              )}
            </div>
          </div>
        )}

        {isRecruitment && club.joinMode === 'application' && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="gold" onClick={() => nav(`/clubs/${club.id}/apply`)}>
              Apply to join
            </Button>
            <Button size="sm" variant="ghost" onClick={() => nav(`/clubs/${club.id}?tab=recruitment`)}>
              See requirements
            </Button>
          </div>
        )}
      </div>

      <footer className="flex items-center gap-1 border-t border-line px-3 py-1.5">
        <button
          onClick={() => {
            toggleLike(post.id);
            if (!liked) {
              setLikePulse(true);
              setTimeout(() => setLikePulse(false), 300);
            }
          }}
          aria-pressed={liked}
          className={cn('inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-surface', liked ? 'text-rose-600' : 'text-ink-muted')}
        >
          <Heart className={cn('h-[18px] w-[18px] transition-transform', liked && 'fill-rose-600', likePulse && 'scale-125')} />
          <span className="tabular-nums">{compactNumber(post.likes)}</span>
          <span className="sr-only">likes</span>
        </button>
        <button
          onClick={() => setShowComments((s) => !s)}
          aria-expanded={showComments}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-ink-muted transition-colors hover:bg-surface"
        >
          <MessageCircle className="h-[18px] w-[18px]" />
          <span className="tabular-nums">{post.comments.length}</span>
          <span className="sr-only">comments</span>
        </button>
        <button onClick={share} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-ink-muted transition-colors hover:bg-surface">
          <Share2 className="h-[18px] w-[18px]" /> <span className="hidden sm:inline">Share</span>
        </button>
        <button
          onClick={() => {
            toggleSave(post.id);
            toast.info(saved ? 'Removed from saved posts' : 'Saved', saved ? undefined : 'Find it under Saved Posts.');
          }}
          aria-pressed={saved}
          aria-label={saved ? 'Remove from saved' : 'Save post'}
          className={cn('ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-surface', saved ? 'text-royal-600' : 'text-ink-muted')}
        >
          <Bookmark className={cn('h-[18px] w-[18px]', saved && 'fill-royal-600')} />
        </button>
      </footer>

      {showComments && (
        <section className="animate-fade-in border-t border-line bg-surface/60 px-5 py-4" aria-label="Comments">
          {post.comments.length === 0 && <p className="mb-3 text-sm text-ink-muted">No comments yet. Start the conversation.</p>}
          <ul className="space-y-3">
            {post.comments.map((c) => (
              <li key={c.id} className="flex gap-2.5">
                <Avatar name={c.authorName} size={30} />
                <div className="min-w-0 rounded-xl bg-white px-3 py-2 ring-1 ring-line">
                  <p className="text-[13px]">
                    <span className="font-semibold text-ink">{c.authorName}</span>
                    <span className="ml-2 text-[12px] text-ink-faint">{timeAgo(c.createdAt)}</span>
                  </p>
                  <p className="mt-0.5 break-words text-sm text-ink">{c.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <form onSubmit={submitComment} className="mt-3 flex items-center gap-2.5">
            <Avatar name={user.name} src={user.avatar} size={30} />
            <input
              id={`comment-${post.id}`}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={500}
              placeholder="Write a comment…"
              aria-label="Write a comment"
              className="h-9 flex-1 rounded-lg border border-line bg-white px-3 text-sm focus:border-royal-500 focus:outline-none focus:ring-2 focus:ring-royal-500/30"
            />
            <Button size="sm" type="submit" disabled={!comment.trim()} aria-label="Post comment">
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </section>
      )}

      <PostEditor open={editing} onClose={() => setEditing(false)} post={post} />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          const r = await deletePost(post.id);
          r.ok ? toast.success('Post deleted') : toast.error(r.error);
        }}
        title="Delete this post?"
        body="The post, its likes, and its comments will be removed for everyone. This can’t be undone."
        confirmLabel="Delete post"
        danger
      />
    </Card>
  );
}
