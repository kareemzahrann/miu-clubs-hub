import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Inbox, MailCheck, MailOpen } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { useStore } from '../../store/AppStore';
import { Button, ButtonLink } from '../../components/ui/Button';
import { Field, Input } from '../../components/ui/Form';
import { useToast } from '../../components/ui/Toast';
import { cn, formatDateTime, isMiuEmail } from '../../lib/utils';
import { apiGet } from '../../lib/api';

/**
 * This prototype has no mail server, so e-mails are kept in a simulated outbox.
 * The Demo inbox shows exactly what the student would receive.
 */
interface InboxMail {
  id: string;
  subject: string;
  body: string;
  link?: string | null;
  at: string;
}

export function DemoInboxPage() {
  const [params, setParams] = useSearchParams();
  const to = (params.get('to') ?? '').toLowerCase();
  const [addr, setAddr] = useState(to);
  const [mails, setMails] = useState<InboxMail[]>([]);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | undefined>();
  useEffect(() => {
    setAddr(to);
    setError('');
    if (!to) return setMails([]);
    // The server keeps the outgoing e-mails (there is no mail server in the demo).
    void apiGet<InboxMail[]>(`mailbox?to=${encodeURIComponent(to)}`).then((r) => {
      if (!r.ok) return setError(r.error ?? 'Could not load the inbox.');
      setMails(r.value ?? []);
      setOpen(r.value?.[0]?.id);
    });
  }, [to]);
  const cur = mails.find((m) => m.id === open);

  return (
    <div className="min-h-screen bg-surface px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <Link to="/login" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Back to MIU Clubs Hub
        </Link>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-royal-600">Demo mail inbox</p>
            <h1 className="font-display text-2xl font-bold text-ink">{to || 'Choose a mailbox'}</h1>
            <p className="text-sm text-ink-muted">A real deployment sends these through the university mail server. Here they’re simulated so the flow can be tested.</p>
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setParams({ to: addr.trim().toLowerCase() });
            }}
          >
            <Input aria-label="E-mail address" value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="name@miuegypt.edu.eg" className="w-64" />
            <Button type="submit" variant="secondary">
              Open
            </Button>
          </form>
        </div>
        {error ? (
          <div className="rounded-2xl border border-line bg-white p-10 text-center text-sm text-red-600">{error}</div>
        ) : mails.length === 0 ? (
          <div className="rounded-2xl border border-line bg-white p-10 text-center text-sm text-ink-muted">
            <Inbox className="mx-auto mb-2 h-8 w-8 text-ink-faint" /> No e-mails for this address yet.
          </div>
        ) : (
          <div className="grid overflow-hidden rounded-2xl border border-line bg-white md:grid-cols-[300px_1fr]">
            <ul className="max-h-[560px] divide-y divide-line overflow-y-auto border-b border-line md:border-b-0 md:border-r">
              {mails.map((m) => (
                <li key={m.id}>
                  <button onClick={() => setOpen(m.id)} className={cn('w-full px-4 py-3 text-left hover:bg-surface', open === m.id && 'bg-royal-50')}>
                    <p className="truncate text-sm font-semibold text-ink">{m.subject}</p>
                    <p className="truncate text-[12px] text-ink-faint">{formatDateTime(m.at)}</p>
                  </button>
                </li>
              ))}
            </ul>
            {cur && (
              <article className="p-6">
                <p className="text-[12px] text-ink-faint">From: MIU Clubs Hub &lt;no-reply@miuegypt.edu.eg&gt; · To: {to}</p>
                <h2 className="mt-2 font-display text-xl font-bold text-ink">{cur.subject}</h2>
                <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-ink">{cur.body}</p>
                {cur.link && (
                  <ButtonLink to={cur.link} className="mt-6">
                    {cur.link.startsWith('/activate') ? 'Activate my account' : cur.link.startsWith('/reset') ? 'Choose a new password' : 'Open in MIU Clubs Hub'}
                  </ButtonLink>
                )}
              </article>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function CheckEmailPage() {
  const [params] = useSearchParams();
  const { resendActivation, demoMode, mailEnabled } = useStore();
  const toast = useToast();
  const to = params.get('to') ?? '';
  return (
    <AuthShell title="Check your e-mail" subtitle="One more step to activate your account.">
      <div className="grid gap-4">
        <div className="flex items-start gap-3 rounded-xl bg-surface p-4">
          <MailCheck className="mt-0.5 h-6 w-6 shrink-0 text-royal-600" />
          <p className="text-sm text-ink">
            We sent an activation link to <strong>{to}</strong>. Open it to activate your student account, then you can log in.
            {mailEnabled && ' It can take a minute to arrive. If you can’t see it, check your Spam or Junk folder.'}
          </p>
        </div>
        {demoMode && (
          <ButtonLink to={`/inbox?to=${encodeURIComponent(to)}`} size={mailEnabled ? 'md' : 'lg'} variant={mailEnabled ? 'secondary' : 'primary'} className="w-full">
            <MailOpen className="h-4 w-4" /> Open the demo inbox{mailEnabled ? ' (copy of the e-mail)' : ''}
          </ButtonLink>
        )}
        <Button
          variant="secondary"
          onClick={async () => {
            const r = await resendActivation(to);
            r.ok ? toast.success('Activation e-mail sent again') : toast.error(r.error);
          }}
        >
          Resend the link
        </Button>
        <p className="text-center text-sm text-ink-muted">
          Already activated?{' '}
          <Link to="/login" className="font-semibold text-royal-600">
            Log in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

export function ActivatePage() {
  const { token } = useParams();
  const { activateAccount } = useStore();
  const nav = useNavigate();
  const toast = useToast();
  const [err, setErr] = useState('');
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    void activateAccount(token ?? '').then((r) => {
      if (r.ok) {
        toast.success('Account activated', 'Welcome to MIU Clubs Hub!');
        nav('/', { replace: true });
      } else setErr(r.error);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <AuthShell title={err ? 'Link not valid' : 'Activating…'} subtitle={err || 'One moment.'}>
      {err && <ButtonLink to="/login">Go to log in</ButtonLink>}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { token } = useParams();
  const { resetPassword } = useStore();
  const nav = useNavigate();
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [err, setErr] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.length < 8 || !/\d/.test(pw) || !/[A-Za-z]/.test(pw)) return setErr('Use at least 8 characters with letters and numbers.');
    if (pw !== confirm) return setErr('Passwords don’t match.');
    const r = await resetPassword(token ?? '', pw);
    if (!r.ok) return setErr(r.error);
    toast.success('Password changed', 'Log in with your new password.');
    nav('/login', { replace: true });
  };
  return (
    <AuthShell title="Choose a new password" subtitle="Your old password stops working right away.">
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Field label="New password" htmlFor="rp-pw">
          <Input id="rp-pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        <Field label="Confirm new password" htmlFor="rp-confirm">
          <Input id="rp-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <Button type="submit" size="lg">
          Save password
        </Button>
      </form>
    </AuthShell>
  );
}

export const validMiu = isMiuEmail;
