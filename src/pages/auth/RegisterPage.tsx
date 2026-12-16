import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AuthShell } from './AuthShell';
import { useStore, type RegisterInput } from '../../store/AppStore';
import { Button } from '../../components/ui/Button';
import { Field, Input, Select } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { ACADEMIC_YEARS, FACULTIES } from '../../types';
import { cn, parseStudentEmail, studentEmailError } from '../../lib/utils';

type Form = RegisterInput & { confirm: string };
type Errors = Partial<Record<keyof Form | 'form', string>>;

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

export function RegisterPage() {
  const { user, register } = useStore();
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState<Form>({ name: '', email: '', studentId: '', faculty: '', year: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  if (user) return <Navigate to="/" replace />;

  const set = (k: keyof Form) => (e: { target: { value: string } }) => {
    setF((x) => ({ ...x, [k]: e.target.value }));
    // Editing a field clears its old error, so a corrected value isn't still shown as wrong.
    setErrors((x) => (x[k] || x.form ? { ...x, [k]: undefined, form: undefined } : x));
  };

  const validate = (): Errors => {
    const e: Errors = {};
    if (f.name.trim().split(/\s+/).length < 2) e.name = 'Enter your first and last name.';
    const emailErr = studentEmailError(f.email);
    if (emailErr) e.email = emailErr;
    if (!f.faculty) e.faculty = 'Choose your faculty.';
    if (!f.year) e.year = 'Choose your academic year.';
    if (f.password.length < 8) e.password = 'Use at least 8 characters.';
    else if (strength(f.password) < 3) e.password = 'Add a mix of upper and lower case letters, numbers, or symbols.';
    if (f.confirm !== f.password) e.confirm = 'Passwords don’t match.';
    return e;
  };

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    setLoading(true);
    setTimeout(async () => {
      // The student ID is the 7 digits in the e-mail; the server derives it the same way.
      const r = await register({ ...f, email: f.email.trim(), studentId: parseStudentEmail(f.email)?.studentId ?? '' });
      setLoading(false);
      if (!r.ok) return setErrors({ form: r.error });
      toast.success('Account created', 'Check your e-mail to activate it.');
      nav(`/check-email?to=${encodeURIComponent(r.value ?? f.email)}`, { replace: true });
    }, 600);
  };

  const st = strength(f.password);

  return (
    <AuthShell title="Create your account" subtitle="Students only. It takes less than a minute.">
      <form onSubmit={submit} noValidate className="grid gap-4">
        {errors.form && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{errors.form}</p>}
        <Field label="Full name" htmlFor="reg-name" error={errors.name} required>
          <Input id="reg-name" autoComplete="name" value={f.name} onChange={set('name')} invalid={!!errors.name} placeholder="Laila Ibrahim" />
        </Field>
        <Field label="MIU email" htmlFor="reg-email" error={errors.email} required>
          <Input id="reg-email" type="email" autoComplete="email" value={f.email} onChange={set('email')} invalid={!!errors.email} placeholder="kareem2401469@miuegypt.edu.eg" aria-describedby="reg-email-id" />
          <p id="reg-email-id" className="text-[12px] text-ink-faint">
            {parseStudentEmail(f.email) && !studentEmailError(f.email) ? (
              <>
                Student ID: <strong className="font-semibold text-ink">{parseStudentEmail(f.email)!.studentId}</strong> (taken from your e-mail)
              </>
            ) : (
              'Your name followed by your 7-digit student ID.'
            )}
          </p>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Faculty" htmlFor="reg-faculty" error={errors.faculty} required>
            <Select id="reg-faculty" value={f.faculty} onChange={set('faculty')} invalid={!!errors.faculty}>
              <option value="">Select faculty</option>
              {FACULTIES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </Field>
          <Field label="Academic year" htmlFor="reg-year" error={errors.year} required>
            <Select id="reg-year" value={f.year} onChange={set('year')} invalid={!!errors.year}>
              <option value="">Select year</option>
              {ACADEMIC_YEARS.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Password" htmlFor="reg-pw" error={errors.password} required>
          <Input id="reg-pw" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} invalid={!!errors.password} />
          {f.password && (
            <div className="flex items-center gap-2" aria-live="polite">
              <div className="grid flex-1 grid-cols-4 gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className={cn('h-1 rounded-full', i < st ? (st <= 1 ? 'bg-red-500' : st === 2 ? 'bg-gold-500' : 'bg-emerald-500') : 'bg-line')} />
                ))}
              </div>
              <span className="text-[12px] text-ink-faint">{['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][st]}</span>
            </div>
          )}
        </Field>
        <Field label="Confirm password" htmlFor="reg-confirm" error={errors.confirm} required>
          <Input id="reg-confirm" type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} invalid={!!errors.confirm} />
        </Field>
        <Button type="submit" size="lg" loading={loading} className="mt-1 w-full">
          Create account
        </Button>
        <p className="text-center text-sm text-ink-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-royal-600 hover:text-royal-700">
            Log in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
