import { Heart, MessageCircle, Pencil, PenSquare, Pin, Trash2 } from 'lucide-react';
import { POST_TYPE_LABEL, type Post } from '../../types';
import { Badge, Card, EmptyState } from '../ui/Display';
import { Button, ButtonLink } from '../ui/Button';
import { timeAgo } from '../../lib/utils';

/** Club Manager Dashboard, Posts tab: the club's posts with edit and delete. */
export function PostsTab({ posts, setComposer, setEditingPost, setDeleting }: {
  posts: Post[];
  setComposer: (open: boolean) => void;
  setEditingPost: (p: Post) => void;
  setDeleting: (p: Post) => void;
}) {
  return (
  <div className="space-y-3">
    {posts.length === 0 && <EmptyState icon={PenSquare} title="No posts yet" body="Share your first update with students." action={<Button onClick={() => setComposer(true)}>Create a post</Button>} />}
    {posts.map((p) => (
      <Card key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={p.type === 'recruitment' ? 'gold' : 'blue'}>{POST_TYPE_LABEL[p.type]}</Badge>
            {p.pinned && (
              <Badge icon={Pin} tone="neutral">
                Pinned
              </Badge>
            )}
            <span className="text-[12px] text-ink-faint">{timeAgo(p.createdAt)}</span>
          </div>
          <p className="mt-1.5 line-clamp-2 text-sm text-ink">{p.text}</p>
          <p className="mt-1 flex gap-3 text-[12px] text-ink-faint">
            <span className="inline-flex items-center gap-1">
              <Heart className="h-3.5 w-3.5" /> {p.likes}
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="h-3.5 w-3.5" /> {p.comments.length}
            </span>
          </p>
        </div>
        <div className="flex gap-2">
          <ButtonLink to={`/posts/${p.id}`} size="sm" variant="ghost">
            View
          </ButtonLink>
          <Button size="sm" variant="secondary" onClick={() => setEditingPost(p)}>
            <Pencil className="h-4 w-4" /> Edit
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleting(p)} aria-label="Delete post" className="text-red-600">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </Card>
    ))}
  </div>
  );
}
