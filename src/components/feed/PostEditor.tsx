import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Upload, X } from 'lucide-react';
import { readImageFile } from '../../lib/readImage';
import type { Post, PostType } from '../../types';
import { POST_TYPE_LABEL } from '../../types';
import { useStore } from '../../store/AppStore';
import { postableClubs } from '../../lib/permissions';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Form';
import { useToast } from '../ui/Toast';
import { PHOTOS, unsplash } from '../../lib/images';
import { SafeImage } from '../ui/Display';

const IMAGE_PRESETS: { label: string; url: string }[] = [
  { label: 'Students', url: unsplash(PHOTOS.students) },
  { label: 'Conference', url: unsplash(PHOTOS.conference) },
  { label: 'Workshop', url: unsplash(PHOTOS.teamLaptop) },
  { label: 'Stage', url: unsplash(PHOTOS.stage) },
  { label: 'Volunteering', url: unsplash(PHOTOS.volunteer) },
  { label: 'Sports', url: unsplash(PHOTOS.football) },
];

/** Create or edit a club post. Only renders club options the current user may post for. */
export function PostEditor({ open, onClose, post, defaultClubId }: { open: boolean; onClose: () => void; post?: Post; defaultClubId?: string }) {
  const { user, data, createPost, updatePost, uploadImage } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const toast = useToast();
  const clubs = postableClubs(user, data.clubs);
  const [clubId, setClubId] = useState('');
  const [type, setType] = useState<PostType>('general');
  const [text, setText] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState('');
  const [eventId, setEventId] = useState('');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setClubId(post?.clubId ?? defaultClubId ?? clubs[0]?.id ?? '');
    setType(post?.type ?? 'general');
    setText(post?.text ?? '');
    setImages(post?.images ?? []);
    setEventId(post?.eventId ?? '');
    setImageUrl('');
    setError(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, post?.id]);

  const clubEvents = data.events.filter((e) => e.clubId === clubId && new Date(e.end) > new Date());

  /** Uploads pictures chosen from the computer to the server and attaches them. */
  const uploadFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(undefined);
    setUploading(true);
    let count = images.length;
    for (const file of Array.from(files)) {
      if (count >= 4) {
        setError('You can attach up to 4 images.');
        break;
      }
      const read = await readImageFile(file);
      if (!read.ok) {
        setError(`${file.name}: ${read.error}`);
        continue;
      }
      const r = await uploadImage(read.data);
      if (!r.ok || !r.value) {
        setError(`${file.name}: ${r.ok ? 'Upload failed.' : r.error}`);
        continue;
      }
      const url = r.value;
      setImages((i) => [...i, url]);
      count++;
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const addImage = (url: string) => {
    if (!/^https?:\/\/\S+$/i.test(url)) return setError('Image links must start with http:// or https://');
    if (images.length >= 4) return setError('You can attach up to 4 images.');
    setImages((i) => [...i, url]);
    setImageUrl('');
    setError(undefined);
  };

  const save = () => {
    if (text.trim().length < 10) return setError('Write at least 10 characters so students know what this post is about.');
    setSaving(true);
    setTimeout(async () => {
      const payload = { clubId, type, text, images, pinned: false, eventId: eventId || undefined };
      const r = await (post ? updatePost(post.id, payload) : createPost(payload));
      setSaving(false);
      if (!r.ok) return setError(r.error);
      toast.success(post ? 'Post updated' : 'Post published', post ? undefined : 'Members of the club have been notified.');
      onClose();
    }, 400);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={post ? 'Edit post' : 'Create a post'}
      description="Posts appear in the Home feed and on the club profile."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving} disabled={!clubId || uploading}>
            {post ? 'Save changes' : 'Publish post'}
          </Button>
        </>
      }
    >
      {clubs.length === 0 ? (
        <p className="text-sm text-ink-muted">Only club admins can publish posts.</p>
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Posting as" htmlFor="pe-club">
              <Select id="pe-club" value={clubId} onChange={(e) => setClubId(e.target.value)} disabled={!!post || clubs.length === 1}>
                {clubs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Post type" htmlFor="pe-type">
              <Select id="pe-type" value={type} onChange={(e) => setType(e.target.value as PostType)}>
                {(Object.keys(POST_TYPE_LABEL) as PostType[]).map((t) => (
                  <option key={t} value={t}>
                    {POST_TYPE_LABEL[t]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Post text" htmlFor="pe-text" required hint={`${text.length}/2000`}>
            <Textarea id="pe-text" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="Share an update, announce an event, or open recruitment…" className="min-h-[140px]" />
          </Field>
          {clubEvents.length > 0 && (
            <Field label="Link an event (optional)" htmlFor="pe-event" hint="Adds a View Event / Register button to the post.">
              <Select id="pe-event" value={eventId} onChange={(e) => setEventId(e.target.value)}>
                <option value="">No linked event</option>
                {clubEvents.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-ink">Images (up to 4)</p>
            {images.length > 0 && (
              <div className="mb-3 grid grid-cols-4 gap-2">
                {images.map((src, i) => (
                  <div key={src + i} className="relative">
                    <SafeImage src={src} alt="" seed={src} className="aspect-square w-full rounded-lg" />
                    <button onClick={() => setImages((im) => im.filter((_, j) => j !== i))} aria-label="Remove image" className="absolute right-1 top-1 rounded-md bg-navy-950/70 p-1 text-white">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <input ref={fileRef} id="pe-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="sr-only" onChange={(e) => void uploadFiles(e.target.files)} />
            <Button variant="secondary" className="mb-2 w-full sm:w-auto" loading={uploading} disabled={images.length >= 4} onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" /> Upload from your computer
            </Button>
            <p className="mb-3 text-[12px] text-ink-faint">JPG, PNG, WebP or GIF, up to 4 MB each.</p>
            <div className="flex gap-2">
              <Input id="pe-image" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Or paste an image link (https://…)" />
              <Button variant="secondary" onClick={() => addImage(imageUrl.trim())} disabled={!imageUrl.trim()}>
                <ImagePlus className="h-4 w-4" /> Add
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="py-1 text-[12px] text-ink-faint">Or pick a sample photo:</span>
              {IMAGE_PRESETS.map((p) => (
                <button key={p.label} type="button" onClick={() => addImage(p.url)} className="rounded-md border border-line px-2 py-1 text-[12px] font-medium text-ink-muted hover:border-royal-200 hover:text-ink">
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        </div>
      )}
    </Modal>
  );
}
