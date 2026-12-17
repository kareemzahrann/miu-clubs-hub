import { useState, type FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { Comment, Post } from '../../types';
import { useStore } from '../../store/AppStore';
import { Avatar } from '../ui/Display';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { canManageClub } from '../../lib/permissions';
import { timeAgo } from '../../lib/utils';

/**
 * One comment under a post. The author can edit or delete it; the administrator and the manager of
 * the post's club can delete it (the server checks the same rules).
 */
export function CommentItem({ comment: c, post }: { comment: Comment; post: Post }) {
  const { user, updateComment, deleteComment } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(c.text);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const own = !!user && user.id === c.authorId;
  const canDelete = own || canManageClub(user, post.clubId);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    const r = await updateComment(c.id, text);
    setSaving(false);
    if (!r.ok) return toast.error('The comment wasn’t saved', r.error);
    setEditing(false);
  };

  return (
    <li className="group flex gap-2.5">
      <Avatar name={c.authorName} size={30} />
      <div className="min-w-0 flex-1">
        <div className="inline-block max-w-full rounded-xl bg-white px-3 py-2 ring-1 ring-line">
          <p className="text-[13px]">
            <span className="font-semibold text-ink">{c.authorName}</span>
            <span className="ml-2 text-[12px] text-ink-faint">
              {timeAgo(c.createdAt)}
              {c.editedAt && ' · edited'}
            </span>
          </p>
          {editing ? (
            <form onSubmit={save} className="mt-1.5 flex flex-col gap-2 sm:min-w-[320px]">
              <textarea
                id={`comment-edit-${c.id}`}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={500}
                rows={2}
                aria-label="Edit your comment"
                className="w-full rounded-lg border border-line px-2.5 py-1.5 text-sm focus:border-royal-500 focus:outline-none focus:ring-2 focus:ring-royal-500/30"
              />
              <div className="flex justify-end gap-1.5">
                <Button size="sm" variant="ghost" onClick={() => (setEditing(false), setText(c.text))}>
                  Cancel
                </Button>
                <Button size="sm" type="submit" loading={saving} disabled={!text.trim()}>
                  Save
                </Button>
              </div>
            </form>
          ) : (
            <p className="mt-0.5 whitespace-pre-line break-words text-sm text-ink">{c.text}</p>
          )}
        </div>
        {!editing && (own || canDelete) && (
          <div className="mt-1 flex gap-3 pl-1 text-[12px] font-medium text-ink-faint">
            {own && (
              <button type="button" className="inline-flex items-center gap-1 hover:text-royal-700" onClick={() => setEditing(true)} aria-label="Edit comment">
                <Pencil className="h-3 w-3" /> Edit
              </button>
            )}
            {canDelete && (
              <button type="button" className="inline-flex items-center gap-1 hover:text-red-700" onClick={() => setConfirm(true)} aria-label="Delete comment">
                <Trash2 className="h-3 w-3" /> Delete
              </button>
            )}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          const r = await deleteComment(c.id);
          r.ok ? toast.success('Comment deleted') : toast.error('The comment wasn’t deleted', r.error);
        }}
        title="Delete this comment?"
        body={own ? 'Your comment will be removed for everyone.' : `${c.authorName}’s comment will be removed for everyone. This is recorded in the activity log.`}
        confirmLabel="Delete comment"
        danger
      />
    </li>
  );
}
