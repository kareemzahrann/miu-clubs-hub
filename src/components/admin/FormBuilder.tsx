import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { FORM_FIELD_LABEL, type FormField, type FormFieldType } from '../../types';
import { Button } from '../ui/Button';
import { Checkbox, Input, Select } from '../ui/Form';
import { uid } from '../../lib/utils';

/** SR-12: the club manager builds the application form (text, number, date, choices, file upload). */
export function FormBuilder({ fields, onChange }: { fields: FormField[]; onChange: (f: FormField[]) => void }) {
  const patch = (i: number, p: Partial<FormField>) => onChange(fields.map((f, j) => (j === i ? { ...f, ...p } : f)));
  const move = (i: number, d: -1 | 1) => {
    const n = [...fields];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    onChange(n);
  };
  return (
    <div className="space-y-3">
      {fields.map((f, i) => (
        <div key={f.id} className="rounded-xl border border-line bg-white p-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_150px_auto]">
            <Input aria-label={`Question ${i + 1}`} value={f.label} placeholder="Question" onChange={(e) => patch(i, { label: e.target.value })} />
            <Select aria-label={`Answer type for question ${i + 1}`} value={f.type} onChange={(e) => patch(i, { type: e.target.value as FormFieldType, options: e.target.value === 'choice' ? (f.options?.length ? f.options : ['Option 1', 'Option 2']) : undefined })}>
              {(Object.keys(FORM_FIELD_LABEL) as FormFieldType[]).map((t) => (
                <option key={t} value={t}>
                  {FORM_FIELD_LABEL[t]}
                </option>
              ))}
            </Select>
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg p-2 text-ink-muted hover:bg-surface disabled:opacity-30">
                <ArrowUp className="h-4 w-4" />
              </button>
              <button type="button" aria-label="Move down" disabled={i === fields.length - 1} onClick={() => move(i, 1)} className="rounded-lg p-2 text-ink-muted hover:bg-surface disabled:opacity-30">
                <ArrowDown className="h-4 w-4" />
              </button>
              <button type="button" aria-label="Delete question" onClick={() => onChange(fields.filter((_, j) => j !== i))} className="rounded-lg p-2 text-red-600 hover:bg-red-50">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
          {f.type === 'choice' && (
            <Input
              className="mt-2"
              aria-label="Choices, separated by commas"
              placeholder="Choices, separated by commas"
              value={(f.options ?? []).join(', ')}
              onChange={(e) => patch(i, { options: e.target.value.split(',').map((x) => x.trimStart()) })}
            />
          )}
          <div className="mt-2">
            <Checkbox id={`fb-req-${f.id}`} checked={f.required} onChange={(v) => patch(i, { required: v })} label="Required" />
          </div>
        </div>
      ))}
      <Button type="button" variant="secondary" size="sm" onClick={() => onChange([...fields, { id: uid('q'), label: '', type: 'text', required: false }])}>
        <Plus className="h-4 w-4" /> Add question
      </Button>
    </div>
  );
}
