import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, GraduationCap, ShieldCheck, LayoutDashboard } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { useStore } from '../../store/AppStore';
import { Button } from '../../components/ui/Button';
import { Checkbox, Field, Input } from '../../components/ui/Form';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { DEMO_PASSWORD, MANAGER_ACCOUNTS } from '../../data/users';
import { isMiuEmail } from '../../lib/utils';

const DEMOS = [
  { id: 'u_student', label: 'Student', who: 'Laila Ibrahim', icon: GraduationCap, to: '/' },
  { id: 'u_clubadmin', label: 'Club Manager', who: 'ACPC Club MIU', icon: LayoutDashboard, to: '/club-admin' },
  { id: 'u_admin', label: 'Administrator', who: 'Student Activities Office', icon: ShieldCheck, to: '/admin' },
];

export function LoginPage() {
  const { user, login, demoLogin, resendActivation, requestPasswordReset, demoMode, mailEnabled } = useStore();
  const [inactive, setInactive] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  if (user) return <Navigate to="/" replace />;
  const from = (loc.state as { from?: string } | null)?.from ?? '/';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!email.trim()) errs.email = 'Enter your university email.';
    else if (!isMiuEmail(email)) errs.email = 'Use your MIU email, for example kareem2401469@miuegypt.edu.eg';
    if (!password) errs.password = 'Enter your password.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    setTimeout(async () => {
      const r = await login(email, password, remember);
      setLoading(false);
      if (!r.ok) {
        if (r.error === 'NOT_ACTIVATED') {
          setInactive(true);
          return setErrors({ form: 'Your account isn’t activated yet. Open the link we e-mailed you.' });
        }
        setInactive(false);
        return setErrors({ form: r.error });
      }
      toast.success('Welcome back');
      nav(from, { replace: true });
    }, 500);
  };

  return (
    <AuthShell title="Log in" subtitle="Use your MIU student email to continue.">
      <form onSubmit={submit} noValidate className="grid gap-4">
        {errors.form && (
          <div className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
            {errors.form}
            {inactive && (
              <span className="mt-1 flex flex-wrap gap-3">
                {demoMode && !mailEnabled && (
                  <Link to={`/inbox?to=${encodeURIComponent(email.trim().toLowerCase())}`} className="font-semibold underline">
                    Open demo inbox
                  </Link>
                )}
                <button type="button" className="font-semibold underline" onClick={async () => {
                    const r = await resendActivation(email);
                    r.ok ? toast.success('Activation e-mail sent again') : toast.error('Couldn’t send the e-mail', r.error);
                  }}>
                  Resend link
                </button>
              </span>
            )}
          </div>
        )}
        <Field label="University email" htmlFor="login-email" error={errors.email}>
          <Input id="login-email" type="email" autoComplete="email" value={email} invalid={!!errors.email} onChange={(e) => setEmail(e.target.value)} placeholder="kareem2401469@miuegypt.edu.eg" />
        </Field>
        <Field label="Password" htmlFor="login-password" error={errors.password}>
          <div className="relative">
            <Input id="login-password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} invalid={!!errors.password} onChange={(e) => setPassword(e.target.value)} className="pr-10" />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-faint hover:text-ink">
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <div className="flex items-center justify-between">
          <Checkbox id="login-remember" label="Remember me" checked={remember} onChange={setRemember} />
          <button type="button" onClick={() => (setForgot(true), setResetSent(false), setResetEmail(email))} className="text-sm font-semibold text-royal-600 hover:text-royal-700">
            Forgot password?
          </button>
        </div>
        <Button type="submit" size="lg" loading={loading} className="mt-1 w-full">
          Log in
        </Button>
        <p className="text-center text-sm text-ink-muted">
          New to MIU Clubs Hub?{' '}
          <Link to="/register" className="font-semibold text-royal-600 hover:text-royal-700">
            Create a student account
          </Link>
        </p>
      </form>

      <div className="mt-8">
        <div className="flex items-center gap-3 text-[12px] font-semibold uppercase tracking-wider text-ink-faint">
          <span className="h-px flex-1 bg-line" /> Explore the demo as <span className="h-px flex-1 bg-line" />
        </div>
        <div className="mt-4 grid gap-2">
          {DEMOS.map((d) => (
            <button
              key={d.id}
              onClick={async () => {
                if (await demoLogin(d.id)) nav(d.to, { replace: true });
              }}
              className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-3 text-left transition-colors hover:border-royal-200 hover:bg-royal-50"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white">
                <d.icon className="h-4 w-4" />
              </span>
              <span className="flex-1">
                <span className="block text-sm font-semibold text-ink">{d.label}</span>
                <span className="block text-[12px] text-ink-muted">{d.who}</span>
              </span>
              <span className="text-[12px] font-semibold text-royal-600">Enter →</span>
            </button>
          ))}
        </div>
        <details className="mt-3 text-[12px] text-ink-faint">
          <summary className="cursor-pointer text-center">All demo accounts (password <span className="font-mono">{DEMO_PASSWORD}</span>)</summary>
          <ul className="mt-2 space-y-1 rounded-lg bg-surface p-3 font-mono text-[11.5px] text-ink-muted">
            <li>laila2404517@miuegypt.edu.eg · Student</li>
            <li>student.activities@miuegypt.edu.eg · Administrator</li>
            {MANAGER_ACCOUNTS.map((m) => (
              <li key={m.id}>
                {m.email} · Club Manager
              </li>
            ))}
          </ul>
        </details>
      </div>

      <Modal open={forgot} onClose={() => setForgot(false)} title="Reset your password" size="sm" footer={!resetSent ? <Button onClick={() => (isMiuEmail(resetEmail) ? void requestPasswordReset(resetEmail).then((r) => (r.ok ? setResetSent(true) : toast.error('Couldn’t send the link', r.error))) : toast.error('Enter a valid MIU email'))}>Send reset link</Button> : <Button onClick={() => setForgot(false)}>Done</Button>}>
        {resetSent ? (
          <p className="text-sm text-ink-muted">
            If an account exists for <strong className="text-ink">{resetEmail}</strong>, a reset link is on its way.
            {mailEnabled && ' Check your e-mail, including the Spam or Junk folder.'}
            {demoMode && (
              <>
                {' '}
                <Link to={`/inbox?to=${encodeURIComponent(resetEmail.trim().toLowerCase())}`} className="font-semibold text-royal-600 underline">
                  Open the demo inbox
                </Link>{' '}
                {mailEnabled ? 'if this is a built-in demo account.' : 'to use it.'}
              </>
            )}
          </p>
        ) : (
          <Field label="MIU email" htmlFor="reset-email">
            <Input id="reset-email" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} placeholder="kareem2401469@miuegypt.edu.eg" />
          </Field>
        )}
      </Modal>
    </AuthShell>
  );
}
