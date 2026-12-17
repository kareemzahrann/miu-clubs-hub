import { useState } from 'react';
import { Eye } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { FormBuilder } from '../admin/FormBuilder';
import { Card } from '../ui/Display';
import { Button, ButtonLink } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Form';
import { useToast } from '../ui/Toast';
import { dateKey } from '../../lib/utils';
import type { RecruitmentStatus } from '../../types';

/** Club Manager Dashboard, Recruitment tab: the recruitment period, positions and application form (SR-11, SR-12). */
export function RecruitmentSettings({ clubId }: { clubId: string }) {
  const { data, updateClub } = useStore();
  const toast = useToast();
  const club = data.clubs.find((c) => c.id === clubId)!;
  const r = club.recruitment;
  const lines = (a: string[]) => a.join('\n');
  const [f, setF] = useState({
    status: r.status,
    startDate: r.startDate ? dateKey(r.startDate) : '',
    deadline: r.deadline ? dateKey(r.deadline) : '',
    departments: lines(r.departments),
    requiredSkills: lines(r.requiredSkills),
    preferredExperience: lines(r.preferredExperience),
    eligibility: lines(r.eligibility),
    documents: lines(r.documents),
    portfolioRequired: r.portfolioRequired,
  });
  const [form, setForm] = useState(r.form);
  const [err, setErr] = useState<string>();
  const split = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

  const save = async () => {
    if (split(f.departments).length === 0) return setErr('List at least one open position.');
    if (f.status === 'open' && !f.startDate) return setErr('Set the date recruitment starts.');
    // Dates that were not touched keep their saved value, so an old start date doesn't block other changes.
    const today = dateKey(new Date());
    const startChanged = f.startDate !== (r.startDate ? dateKey(r.startDate) : '');
    const deadlineChanged = f.deadline !== (r.deadline ? dateKey(r.deadline) : '');
    if (startChanged && f.startDate && f.startDate < today) return setErr('The start date can’t be in the past.');
    if (deadlineChanged && f.deadline && f.deadline < today) return setErr('The end date can’t be in the past.');
    if (f.startDate && f.deadline && f.deadline < f.startDate) return setErr('The end date can’t be before the start date.');
    if (form.some((q) => !q.label.trim())) return setErr('Every question in the form needs a text.');
    if (form.some((q) => q.type === 'choice' && (q.options ?? []).filter((o) => o.trim()).length < 2)) return setErr('Choice questions need at least two choices.');
    if (f.status === 'open' && club.joinMode === 'application' && !f.deadline) return setErr('Set an application deadline when recruitment is open.');
    setErr(undefined);
    const res = await updateClub(clubId, {
      recruitment: {
        ...r,
        status: f.status,
        startDate: !f.startDate ? undefined : startChanged ? new Date(`${f.startDate}T00:00`).toISOString() : r.startDate,
        deadline: !f.deadline ? undefined : deadlineChanged ? new Date(`${f.deadline}T23:59`).toISOString() : r.deadline,
        form: form.map((q) => ({ ...q, label: q.label.trim(), options: q.options?.map((o) => o.trim()).filter(Boolean) })),
        departments: split(f.departments),
        requiredSkills: split(f.requiredSkills),
        preferredExperience: split(f.preferredExperience),
        eligibility: split(f.eligibility),
        documents: split(f.documents),
        portfolioRequired: f.portfolioRequired,
      },
    });
    res.ok ? toast.success('Recruitment settings saved', f.status === 'open' && r.status !== 'open' ? 'Interested students have been notified.' : undefined) : toast.error(res.error);
  };

  const ta = (k: keyof typeof f, label: string, hint = 'One item per line') => (
    <Field label={label} htmlFor={`rs-${k}`} hint={hint}>
      <Textarea id={`rs-${k}`} value={f[k] as string} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="min-h-[88px]" />
    </Field>
  );

  return (
    <Card className="p-6">
      <div className="grid gap-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Recruitment status" htmlFor="rs-status">
            <Select id="rs-status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as RecruitmentStatus })}>
              <option value="open">Open</option>
              <option value="soon">Opening soon</option>
              <option value="closed">Closed</option>
            </Select>
          </Field>
          <Field label="Recruitment starts" htmlFor="rs-start">
            <Input id="rs-start" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
          </Field>
          <Field label="Recruitment ends" htmlFor="rs-deadline">
            <Input id="rs-deadline" type="date" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} />
          </Field>
          <Field label="Portfolio" htmlFor="rs-portfolio">
            <Select id="rs-portfolio" value={f.portfolioRequired ? 'yes' : 'no'} onChange={(e) => setF({ ...f, portfolioRequired: e.target.value === 'yes' })}>
              <option value="no">Optional</option>
              <option value="yes">Required</option>
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {ta('departments', 'Open positions')}
          {ta('requiredSkills', 'Required skills')}
          {ta('preferredExperience', 'Preferred experience')}
          {ta('eligibility', 'Minimum eligibility')}
          {ta('documents', 'Required documents')}
        </div>
        <div className="border-t border-line pt-5">
          <h3 className="font-display text-[15px] font-semibold text-ink">Application form</h3>
          <p className="mb-3 text-sm text-ink-muted">Students answer these questions when they apply. Name, e-mail and student ID are added automatically.</p>
          <FormBuilder fields={form} onChange={setForm} />
        </div>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <div className="flex justify-end gap-2">
          <ButtonLink to={`/clubs/${clubId}?tab=recruitment`} variant="secondary">
            <Eye className="h-4 w-4" /> Preview public page
          </ButtonLink>
          <Button onClick={save}>Save settings</Button>
        </div>
      </div>
    </Card>
  );
}
