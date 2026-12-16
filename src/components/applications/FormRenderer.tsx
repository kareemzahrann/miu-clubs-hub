import { useState } from 'react';
import { Download, FileText, Loader2, Paperclip, X } from 'lucide-react';
import type { AnswerValue, FormField, UploadedFile } from '../../types';
import { Field, Input, Select, Textarea } from '../ui/Form';
import { useStore } from '../../store/AppStore';

const ACCEPT = '.pdf,.docx,.jpg,.jpeg,.png,.webp,.gif,.mp3,.m4a,.wav,.mp4,.mov,application/pdf,image/*,audio/*,video/mp4,video/quicktime';
const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('read'));
    r.readAsDataURL(file);
  });

const isFile = (v: AnswerValue | undefined): v is UploadedFile => !!v && typeof v === 'object';
const kb = (n: number) => (n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export const MAX_FILE = 5 * 1_048_576;

/** SR-12: renders the form the club built (text, number, date, choices, file upload). */
export function FormRenderer({
  fields,
  answers,
  onChange,
  errors,
}: {
  fields: FormField[];
  answers: Record<string, AnswerValue>;
  onChange: (id: string, v: AnswerValue | undefined) => void;
  errors: Record<string, string>;
}) {
  const { uploadAttachment } = useStore();
  const [uploading, setUploading] = useState<string>();
  const [uploadError, setUploadError] = useState<Record<string, string>>({});
  /** Uploads the chosen file to the server; the answer keeps the stored file's id. */
  const upload = async (fieldId: string, file: File, input: HTMLInputElement) => {
    setUploadError((e) => ({ ...e, [fieldId]: '' }));
    if (file.size > MAX_FILE) {
      input.value = '';
      return setUploadError((e) => ({ ...e, [fieldId]: 'Files can be up to 5 MB.' }));
    }
    setUploading(fieldId);
    try {
      const r = await uploadAttachment(await readAsDataUrl(file), file.name);
      if (!r.ok || !r.value) return setUploadError((e) => ({ ...e, [fieldId]: r.ok ? 'Upload failed.' : r.error }));
      onChange(fieldId, r.value);
    } catch {
      setUploadError((e) => ({ ...e, [fieldId]: 'That file could not be read. Try another one.' }));
    } finally {
      setUploading(undefined);
      input.value = '';
    }
  };
  return (
    <>
      {fields.map((f) => {
        const id = `ap-q-${f.id}`;
        const v = answers[f.id];
        const err = uploadError[f.id] || errors[f.id];
        return (
          <Field key={f.id} label={f.label} htmlFor={id} error={err} hint={f.help} required={f.required}>
            {f.type === 'text' && <Textarea id={id} value={(v as string) ?? ''} maxLength={1000} className="min-h-[88px]" invalid={!!err} onChange={(e) => onChange(f.id, e.target.value)} />}
            {f.type === 'number' && <Input id={id} type="number" inputMode="numeric" value={(v as string) ?? ''} invalid={!!err} onChange={(e) => onChange(f.id, e.target.value)} />}
            {f.type === 'date' && <Input id={id} type="date" value={(v as string) ?? ''} invalid={!!err} onChange={(e) => onChange(f.id, e.target.value)} />}
            {f.type === 'choice' && (
              <Select id={id} value={(v as string) ?? ''} invalid={!!err} onChange={(e) => onChange(f.id, e.target.value)}>
                <option value="">Choose one</option>
                {(f.options ?? []).map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </Select>
            )}
            {f.type === 'file' &&
              (isFile(v) ? (
                <div className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm">
                  <Paperclip className="h-4 w-4 shrink-0 text-royal-600" />
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">{v.name}</span>
                  <span className="text-[12px] text-ink-faint">{kb(v.size)}</span>
                  <button type="button" aria-label="Remove file" className="rounded p-1 text-ink-faint hover:bg-white hover:text-red-600" onClick={() => onChange(f.id, undefined)}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : uploading === f.id ? (
                <div className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink-muted">
                  <Loader2 className="h-4 w-4 animate-spin" /> Uploading…
                </div>
              ) : (
                <>
                  <input
                    id={id}
                    type="file"
                    accept={ACCEPT}
                    className="block w-full text-sm text-ink-muted file:mr-3 file:rounded-lg file:border-0 file:bg-gold-500 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-gold-700"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void upload(f.id, file, e.target);
                    }}
                  />
                  <p className="mt-1 text-[12px] text-ink-faint">PDF, Word (.docx), image, MP3/M4A/WAV or MP4/MOV, up to 5 MB.</p>
                </>
              ))}
          </Field>
        );
      })}
    </>
  );
}

export function validateAnswers(fields: FormField[], answers: Record<string, AnswerValue>) {
  const e: Record<string, string> = {};
  for (const f of fields) {
    const v = answers[f.id];
    if (v === '__too_big__') e[f.id] = 'Files must be 5 MB or smaller.';
    else if (f.required && (v === undefined || v === '' || (typeof v === 'string' && !v.trim()))) e[f.id] = f.type === 'file' ? 'Upload a file.' : f.type === 'choice' ? 'Choose an option.' : 'This question is required.';
    else if (f.type === 'number' && typeof v === 'string' && v !== '' && isNaN(Number(v))) e[f.id] = 'Enter a number.';
  }
  return e;
}

/** Read-only view of the answers, for the club and the student. */
export function AnswerList({ fields, answers }: { fields: FormField[]; answers?: Record<string, AnswerValue> }) {
  if (!answers || !Object.keys(answers).length) return null;
  const known = new Set(fields.map((f) => f.id));
  const rows = [...fields.map((f) => ({ id: f.id, label: f.label })), ...Object.keys(answers).filter((k) => !known.has(k)).map((k) => ({ id: k, label: k }))];
  return (
    <dl className="grid gap-3">
      {rows.map(({ id, label }) => {
        const v = answers[id];
        if (v === undefined || v === '') return null;
        return (
          <div key={id}>
            <dt className="text-[12px] font-semibold text-ink-faint">{label}</dt>
            <dd className="mt-0.5 whitespace-pre-line text-sm text-ink">
              {isFile(v) ? (
                v.id ? (
                  <a href={`api/attachment?id=${encodeURIComponent(v.id)}`} className="inline-flex items-center gap-1.5 rounded-md bg-surface px-2 py-1 font-medium text-royal-700 hover:underline">
                    <Download className="h-4 w-4" /> {v.name} <span className="text-ink-faint">· {kb(v.size)}</span>
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-surface px-2 py-1" title="Sent before files were stored; only the name was kept.">
                    <FileText className="h-4 w-4 text-royal-600" /> {v.name} <span className="text-ink-faint">· {kb(v.size)} (name only)</span>
                  </span>
                )
              ) : (
                v
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
