import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ImagePlus } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { ClubLogo } from '../ui/Display';
import { Field, Input, Select, Textarea } from '../ui/Form';
import { useToast } from '../ui/Toast';
import { useStore } from '../../store/AppStore';
import { readImageFile } from '../../lib/readImage';
import { cn, isMiuEmail, passwordError } from '../../lib/utils';
import { CLUB_CATEGORIES, QUIZ_TAGS, QUIZ_TAG_LABELS, type Club, type ClubCategory, type QuizTag } from '../../types';

type Errors = Partial<Record<'name' | 'shortName' | 'description' | 'logo' | 'cover' | 'mgrName' | 'mgrEmail' | 'mgrPassword' | 'form', string>>;

/**
 * The club form, used three ways:
 *  - mode "create": the administrator adds a club (logo, cover photo, description and a manager account are required);
 *  - mode "admin": the administrator edits any club;
 *  - mode "manager": a club manager edits their own club's profile (not its name, category or how students join).
 * The logo and description are shown on the club profile.
 */
export function ClubDialog({ open, onClose, mode, club }: { open: boolean; onClose: () => void; mode: 'create' | 'admin' | 'manager'; club?: Club }) {
  const { data, createClub, updateClub, uploadImage } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const creating = mode === 'create';
  const canRename = mode !== 'manager';
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [category, setCategory] = useState<ClubCategory>(CLUB_CATEGORIES[0]);
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [mission, setMission] = useState('');
  const [joinMode, setJoinMode] = useState<'application' | 'open'>('application');
  const [logo, setLogo] = useState('');
  const [cover, setCover] = useState('');
  const [quizTags, setQuizTags] = useState<QuizTag[]>([]);
  const [quizReason, setQuizReason] = useState('');
  const [mgrName, setMgrName] = useState('');
  const [mgrEmail, setMgrEmail] = useState('');
  const [mgrPassword, setMgrPassword] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  // Fill the form each time it opens (empty for a new club, the club's values when editing).
  useEffect(() => {
    if (!open) return;
    setName(club?.name ?? ''); setShortName(club?.shortName ?? ''); setCategory(club?.category ?? CLUB_CATEGORIES[0]);
    setTagline(club?.tagline ?? ''); setDescription(club?.description ?? ''); setMission(club?.mission ?? '');
    setJoinMode(club?.joinMode ?? 'application'); setLogo(club?.logo ?? ''); setCover(club?.cover ?? ''); setQuizTags(Array.isArray(club?.quizTags) ? club.quizTags : []);
    setQuizReason(club?.quizReason ?? ''); setMgrName(''); setMgrEmail(''); setMgrPassword(''); setErrors({});
  }, [open, club]);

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

  const pickCover = async (file?: File) => {
    if (!file) return;
    clear('cover');
    const read = await readImageFile(file);
    if (!read.ok) return setErrors((e) => ({ ...e, cover: read.error }));
    setUploadingCover(true);
    const r = await uploadImage(read.data);
    setUploadingCover(false);
    if (coverRef.current) coverRef.current.value = '';
    if (!r.ok || !r.value) return setErrors((e) => ({ ...e, cover: r.ok ? 'Upload failed.' : r.error }));
    setCover(r.value);
  };

  const save = async () => {
    const e: Errors = {};
    if (canRename) {
      if (name.trim().length < 3) e.name = 'Enter the club name (at least 3 characters).';
      else if (data.clubs.some((c) => c.id !== club?.id && c.name.toLowerCase() === name.trim().toLowerCase())) e.name = 'A club with this name already exists.';
      if (shortName.trim().length < 2) e.shortName = 'Enter a short name (at least 2 characters), e.g. “Robotics”.';
    }
    if (description.trim().length < 30) e.description = 'Describe the club in at least 30 characters.';
    if (creating && !logo) e.logo = 'Upload the club logo.';
    if (creating && !cover) e.cover = 'Upload a cover photo for the club.';
    if (creating) {
      if (mgrName.trim().length < 3) e.mgrName = 'Enter the manager’s full name.';
      if (!isMiuEmail(mgrEmail)) e.mgrEmail = 'Use a university address ending in @miuegypt.edu.eg.';
      else if (data.users.some((u) => u.email && u.email.toLowerCase() === mgrEmail.trim().toLowerCase())) e.mgrEmail = 'An account with this e-mail already exists.';
      e.mgrPassword = passwordError(mgrPassword);
      if (!e.mgrPassword) delete e.mgrPassword;
    }
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const profile = { tagline: tagline.trim(), description: description.trim(), mission: mission.trim(), quizTags, quizReason: quizReason.trim() };
    if (creating) {
      const r = await createClub({
        ...profile, name: name.trim(), shortName: shortName.trim(), category, joinMode, founded: new Date().getFullYear(), logo, cover,
        quizReason: quizReason.trim() || undefined, manager: { name: mgrName.trim(), email: mgrEmail.trim().toLowerCase(), password: mgrPassword },
      });
      setSaving(false);
      if (!r.ok) return setErrors({ form: r.error });
      toast.success(`${name.trim()} was added`, `Give ${mgrName.trim()} the e-mail and password to log in as the club manager.`);
      onClose();
      if (r.value) navigate(`/clubs/${r.value}`);
      return;
    }
    if (!club) return setSaving(false);
    const r = await updateClub(club.id, {
      ...profile,
      ...(logo !== (club.logo ?? '') ? { logo } : {}),
      ...(cover && cover !== (club.cover ?? '') ? { cover } : {}),
      ...(canRename ? { name: name.trim(), shortName: shortName.trim(), category, joinMode } : {}),
    });
    setSaving(false);
    if (!r.ok) return setErrors({ form: r.error });
    toast.success('Club profile saved');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={creating ? 'Add a club' : `Edit ${club?.name ?? 'club'}`}
      description="The logo, cover photo and description appear on the club's profile page."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} loading={saving} disabled={uploading || uploadingCover}>{creating ? 'Add club' : 'Save changes'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Club logo" htmlFor="ac-logo" required={creating} error={errors.logo} hint="JPG, PNG, WebP or GIF, up to 4 MB. A square picture looks best.">
          <div className="flex items-center gap-4">
            <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border border-dashed border-line bg-surface">
              {logo ? (
                <img src={logo} alt="Logo preview" className="h-full w-full object-cover" />
              ) : club ? (
                <ClubLogo club={club} size={80} className="ring-0" />
              ) : (
                <ImagePlus className="h-6 w-6 text-ink-faint" />
              )}
            </div>
            <input ref={fileRef} id="ac-logo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={(e) => void pickLogo(e.target.files?.[0])} />
            <Button variant="secondary" loading={uploading} onClick={() => fileRef.current?.click()}>
              {logo || club ? 'Change logo' : 'Upload logo'}
            </Button>
          </div>
        </Field>
        <Field label="Cover photo" htmlFor="ac-cover" required={creating} error={errors.cover} hint="Shown at the top of the club page and on club cards. JPG, PNG, WebP or GIF, up to 4 MB. A wide picture looks best.">
          <div className="space-y-2">
            <div className={cn('grid h-36 w-full place-items-center overflow-hidden rounded-xl border border-dashed bg-surface', errors.cover ? 'border-red-400' : 'border-line')}>
              {cover ? (
                <img src={cover} alt="Cover preview" className="h-full w-full object-cover" />
              ) : (
                <span className="flex flex-col items-center gap-1 text-[13px] text-ink-faint">
                  <ImagePlus className="h-6 w-6" /> No cover photo yet
                </span>
              )}
            </div>
            <input ref={coverRef} id="ac-cover" type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={(e) => void pickCover(e.target.files?.[0])} />
            <Button variant="secondary" loading={uploadingCover} onClick={() => coverRef.current?.click()}>
              {cover ? 'Change cover photo' : 'Upload cover photo'}
            </Button>
          </div>
        </Field>
        {canRename && (
          <>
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
          </>
        )}
        <Field label="Tagline" htmlFor="ac-tag" hint="One short line shown under the club name.">
          <Input id="ac-tag" value={tagline} maxLength={160} onChange={(e) => setTagline(e.target.value)} placeholder="e.g. Build it, test it, race it." />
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
        {creating && <ManagerFields {...{ mgrName, setMgrName, mgrEmail, setMgrEmail, mgrPassword, setMgrPassword, errors, clear }} />}
        {errors.form && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errors.form}</p>}
      </div>
    </Modal>
  );
}

function ManagerFields(p: {
  mgrName: string; setMgrName: (v: string) => void; mgrEmail: string; setMgrEmail: (v: string) => void;
  mgrPassword: string; setMgrPassword: (v: string) => void; errors: Errors; clear: (k: keyof Errors) => void;
}) {
  return (
    <fieldset className="rounded-xl border border-line p-4">
      <legend className="px-1 font-display text-[15px] font-semibold text-ink">Club manager account</legend>
      <p className="mb-3 text-[13px] text-ink-muted">The manager publishes the club’s posts, runs its events and reviews applications. Give them this e-mail and password to log in.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Manager’s full name" htmlFor="ac-mgr-name" required error={p.errors.mgrName}>
          <Input id="ac-mgr-name" value={p.mgrName} maxLength={120} invalid={!!p.errors.mgrName} onChange={(e) => { p.setMgrName(e.target.value); p.clear('mgrName'); }} />
        </Field>
        <Field label="Login e-mail" htmlFor="ac-mgr-email" required error={p.errors.mgrEmail}>
          <Input id="ac-mgr-email" type="email" value={p.mgrEmail} maxLength={190} invalid={!!p.errors.mgrEmail} onChange={(e) => { p.setMgrEmail(e.target.value); p.clear('mgrEmail'); }} placeholder="robotics@miuegypt.edu.eg" />
        </Field>
      </div>
      <Field label="Password" htmlFor="ac-mgr-pass" required className="mt-4" error={p.errors.mgrPassword} hint="At least 8 characters, with letters and a number or symbol. The manager can change it in their profile.">
        <Input id="ac-mgr-pass" type="text" autoComplete="new-password" value={p.mgrPassword} maxLength={128} invalid={!!p.errors.mgrPassword} onChange={(e) => { p.setMgrPassword(e.target.value); p.clear('mgrPassword'); }} />
      </Field>
    </fieldset>
  );
}

/** Administrator: add a manager account to a club that has none. */
export function AddManagerDialog({ open, onClose, club }: { open: boolean; onClose: () => void; club?: Club }) {
  const { data, addClubManager } = useStore();
  const toast = useToast();
  const [mgrName, setMgrName] = useState('');
  const [mgrEmail, setMgrEmail] = useState('');
  const [mgrPassword, setMgrPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) { setMgrName(''); setMgrEmail(''); setMgrPassword(''); setErrors({}); }
  }, [open]);
  const clear = (k: keyof Errors) => setErrors((e) => ({ ...e, [k]: undefined, form: undefined }));
  const save = async () => {
    if (!club) return;
    const e: Errors = {};
    if (mgrName.trim().length < 3) e.mgrName = 'Enter the manager’s full name.';
    if (!isMiuEmail(mgrEmail)) e.mgrEmail = 'Use a university address ending in @miuegypt.edu.eg.';
    else if (data.users.some((u) => u.email && u.email.toLowerCase() === mgrEmail.trim().toLowerCase())) e.mgrEmail = 'An account with this e-mail already exists.';
    const pe = passwordError(mgrPassword);
    if (pe) e.mgrPassword = pe;
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const r = await addClubManager(club.id, { name: mgrName.trim(), email: mgrEmail.trim().toLowerCase(), password: mgrPassword });
    setSaving(false);
    if (!r.ok) return setErrors({ form: r.error });
    toast.success(`${mgrName.trim()} now manages ${club.shortName}`, 'Give them the e-mail and password to log in.');
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Add a manager to ${club?.name ?? 'the club'}`}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} loading={saving}>Add manager</Button>
        </>
      }
    >
      <ManagerFields {...{ mgrName, setMgrName, mgrEmail, setMgrEmail, mgrPassword, setMgrPassword, errors, clear }} />
      {errors.form && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errors.form}</p>}
    </Modal>
  );
}
