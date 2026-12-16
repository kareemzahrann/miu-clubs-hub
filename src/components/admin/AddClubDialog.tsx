import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ImagePlus } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Form';
import { useToast } from '../ui/Toast';
import { useStore } from '../../store/AppStore';
import { readImageFile } from '../../lib/readImage';
import { CLUB_CATEGORIES, QUIZ_TAGS, QUIZ_TAG_LABELS, type ClubCategory, type QuizTag } from '../../types';
import { cn } from '../../lib/utils';

type Errors = Partial<Record<'name' | 'shortName' | 'description' | 'logo' | 'form', string>>;

/** Administrator only: add a new club with its logo and description (both shown on the club profile). */
export function AddClubDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, createClub, uploadImage } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [category, setCategory] = useState<ClubCategory>(CLUB_CATEGORIES[0]);
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [mission, setMission] = useState('');
  const [joinMode, setJoinMode] = useState<'application' | 'open'>('application');
  const [logo, setLogo] = useState('');
  const [quizTags, setQuizTags] = useState<QuizTag[]>([]);
  const [quizReason, setQuizReason] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  const reset = () => {
    setName(''); setShortName(''); setCategory(CLUB_CATEGORIES[0]); setTagline(''); setDescription(''); setMission('');
    setJoinMode('application'); setLogo(''); setQuizTags([]); setQuizReason(''); setErrors({});
  };
  const close = () => {
    reset();
    onClose();
  };
  const clear = (k: keyof Errors) => setErrors((e) => ({ ...e, [k]: undefined, form: undefined }));

  const pickLogo = async (file?: File) => {
    if (!file) return;
    clear('logo');
    const read = await readImageFile(file);
    if (!read.ok) return setErrors((e) => ({ ...e, logo: read.error }));
    setUploading(true);
    const r = await uploadImage(read.data);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
    if (!r.ok || !r.value) return setErrors((e) => ({ ...e, logo: r.ok ? 'Upload failed.' : r.error }));
    setLogo(r.value);
  };

  const save = async () => {
    const e: Errors = {};
    if (name.trim().length < 3) e.name = 'Enter the club name (at least 3 characters).';
    else if (data.clubs.some((c) => c.name.toLowerCase() === name.trim().toLowerCase())) e.name = 'A club with this name already exists.';
    if (shortName.trim().length < 2) e.shortName = 'Enter a short name (at least 2 characters), e.g. “Robotics”.';
    if (description.trim().length < 30) e.description = 'Describe the club in at least 30 characters.';
    if (!logo) e.logo = 'Upload the club logo.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const r = await createClub({
      name: name.trim(), shortName: shortName.trim(), category, tagline: tagline.trim(), description: description.trim(),
      mission: mission.trim(), joinMode, founded: new Date().getFullYear(), logo, quizTags, quizReason: quizReason.trim() || undefined,
    });
    setSaving(false);
    if (!r.ok) return setErrors({ form: r.error });
    toast.success(`${name.trim()} was added`);
    close();
    if (r.value) navigate(`/clubs/${r.value}`);
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Add a club"
      description="The logo and description appear on the club's profile page."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button onClick={save} loading={saving} disabled={uploading}>Add club</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Club logo" htmlFor="ac-logo" required error={errors.logo} hint="JPG, PNG, WebP or GIF, up to 4 MB. A square picture looks best.">
          <div className="flex items-center gap-4">
            <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border border-dashed border-line bg-surface">
              {logo ? <img src={logo} alt="Logo preview" className="h-full w-full object-cover" /> : <ImagePlus className="h-6 w-6 text-ink-faint" />}
            </div>
            <input ref={fileRef} id="ac-logo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={(e) => void pickLogo(e.target.files?.[0])} />
            <Button variant="secondary" loading={uploading} onClick={() => fileRef.current?.click()}>
              {logo ? 'Change logo' : 'Upload logo'}
            </Button>
          </div>
        </Field>
        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <Field label="Club name" htmlFor="ac-name" required error={errors.name}>
            <Input id="ac-name" value={name} maxLength={80} invalid={!!errors.name} onChange={(e) => { setName(e.target.value); clear('name'); }} placeholder="e.g. MIU Robotics Club" />
          </Field>
          <Field label="Short name" htmlFor="ac-short" required error={errors.shortName}>
            <Input id="ac-short" value={shortName} maxLength={20} invalid={!!errors.shortName} onChange={(e) => { setShortName(e.target.value); clear('shortName'); }} placeholder="e.g. Robotics" />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="ac-cat" required>
            <Select id="ac-cat" value={category} onChange={(e) => setCategory(e.target.value as ClubCategory)}>
              {CLUB_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="How students join" htmlFor="ac-join" required>
            <Select id="ac-join" value={joinMode} onChange={(e) => setJoinMode(e.target.value as 'application' | 'open')}>
              <option value="application">By application</option>
              <option value="open">Open — join instantly</option>
            </Select>
          </Field>
        </div>
        <Field label="Tagline" htmlFor="ac-tag" hint="One short line shown under the club name.">
          <Input id="ac-tag" value={tagline} maxLength={160} onChange={(e) => setTagline(e.target.value)} placeholder="e.g. Think ahead. Play together." />
        </Field>
        <Field label="Description" htmlFor="ac-desc" required error={errors.description} hint={`${description.trim().length} characters (at least 30)`}>
          <Textarea id="ac-desc" rows={5} value={description} maxLength={3000} invalid={!!errors.description} onChange={(e) => { setDescription(e.target.value); clear('description'); }} placeholder="What the club does, who it is for, and what members can expect." />
        </Field>
        <Field label="Mission" htmlFor="ac-mission">
          <Textarea id="ac-mission" rows={2} value={mission} maxLength={1000} onChange={(e) => setMission(e.target.value)} />
        </Field>
        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-1 font-display text-[15px] font-semibold text-ink">Club Quiz matching</legend>
          <p className="mb-3 text-[13px] text-ink-muted">Students whose quiz answers lean towards these interests are matched with this club. With none chosen, the club won’t appear in quiz results.</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quiz interests">
            {QUIZ_TAGS.map((t) => {
              const on = quizTags.includes(t);
              return (
                <button
                  type="button"
                  key={t}
                  id={`ac-tag-${t}`}
                  aria-pressed={on}
                  onClick={() => setQuizTags(on ? quizTags.filter((x) => x !== t) : [...quizTags, t])}
                  className={cn(
                    'rounded-lg border px-3 py-1.5 text-[13px] font-medium transition-colors',
                    on ? 'border-royal-600 bg-royal-600 text-white' : 'border-line bg-white text-ink-muted hover:border-royal-200 hover:text-ink',
                  )}
                >
                  {QUIZ_TAG_LABELS[t]}
                </button>
              );
            })}
          </div>
          <Field label="Why should students join your club?" htmlFor="ac-reason" className="mt-4" hint="Shown as “Why this club” on a quiz result. Leave empty for a general line.">
            <Textarea id="ac-reason" rows={2} value={quizReason} maxLength={500} onChange={(e) => setQuizReason(e.target.value)} placeholder="e.g. You like building things and seeing your ideas work." />
          </Field>
        </fieldset>
        {errors.form && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errors.form}</p>}
      </div>
    </Modal>
  );
}
