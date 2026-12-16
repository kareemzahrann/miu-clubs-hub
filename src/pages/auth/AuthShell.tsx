import type { ReactNode } from 'react';
import { Brand } from '../../components/layout/Brand';
import { SafeImage } from '../../components/ui/Display';
import campusPhoto from '../../assets/campus.jpg';
import { FlaskConical } from 'lucide-react';
import { useStore } from '../../store/AppStore';

export function AuthShell({ children, title, subtitle }: { children: ReactNode; title: string; subtitle: string }) {
  const { demoMode, mailEnabled, data } = useStore();
  // Live numbers from the database (members are counted once even if they joined several clubs).
  const clubsCount = data.clubs.filter((c) => c.approval === 'approved').length;
  const upcoming = data.events.filter((e) => e.status === 'active' && e.approval === 'approved' && new Date(e.end) > new Date()).length;
  const members = new Set(data.memberships.map((m) => m.userId)).size;
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-navy-900 lg:block">
        <SafeImage src={campusPhoto} alt="" seed="auth-campus" className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-900/70 to-navy-900/30" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <Brand light />
          <div className="max-w-md">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-gold-200">Student life, in one place</p>
            <h1 className="mt-3 text-balance font-display text-[40px] font-bold leading-[1.08]">Find your people at MIU.</h1>
            <p className="mt-4 text-[16px] leading-relaxed text-white/75">
              Follow clubs, catch every workshop and competition, apply when recruitment opens, and know exactly when your interview is.
            </p>
            <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6">
              {[
                [String(clubsCount), clubsCount === 1 ? 'student club' : 'student clubs'],
                [String(upcoming), upcoming === 1 ? 'upcoming event' : 'upcoming events'],
                [String(members), members === 1 ? 'student member' : 'student members'],
              ].map(([n, l]) => (
                <div key={l}>
                  <dt className="font-display text-2xl font-bold tabular-nums">{n}</dt>
                  <dd className="text-[13px] text-white/60">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="text-[12px] text-white/45">Sample data for a student software engineering prototype.</p>
        </div>
      </div>
      <div className="flex flex-col px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Brand />
        </div>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">
          <h2 className="font-display text-[28px] font-bold text-ink">{title}</h2>
          <p className="mt-1 text-[15px] text-ink-muted">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>
        {demoMode && (
          <div className="mx-auto flex w-full max-w-[420px] items-start gap-2 rounded-xl border border-gold-100 bg-gold-50 p-3 text-[12px] leading-relaxed text-gold-700">
            <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong>Demo server.</strong> Accounts are stored in the MySQL database with hashed passwords and server-side sessions.{' '}
              {mailEnabled
                ? 'Activation and password-reset e-mails are sent to your real address. The built-in demo accounts don’t receive e-mail; their messages are in the demo inbox.'
                : 'E-mails are shown in the demo inbox instead of being sent.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
