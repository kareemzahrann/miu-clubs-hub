import { useState, type ReactNode, type ImgHTMLAttributes } from 'react';
import { BadgeCheck, type LucideIcon } from 'lucide-react';
import { CLUB_LOGOS } from '../../lib/clubLogos';
import { cn, initials, hash } from '../../lib/utils';
import { fallbackArt } from '../../lib/images';
import type { ApplicationStatus, Club, ClubCategory, RecruitmentStatus } from '../../types';
import { APPLICATION_STATUS_LABEL } from '../../types';

/** Image that swaps to deterministic generated artwork if the remote file fails. */
export function SafeImage({ src, alt, seed, label, className, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { seed?: string; label?: string }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const fb = fallbackArt(seed ?? String(src ?? alt), label);
  return (
    <img
      src={failed || !src ? fb : src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      onLoad={() => setLoaded(true)}
      className={cn('bg-navy-800 object-cover transition-opacity duration-300', loaded || failed ? 'opacity-100' : 'opacity-0', className)}
      {...rest}
    />
  );
}

// The six pastel tones, shared with the club category colours.
const AVATAR_TONES = ['bg-[#E4ECF7] text-[#1F3A66]', 'bg-[#F9E3E6] text-[#8F0D1B]', 'bg-[#E3F1E7] text-[#1F5E3A]', 'bg-[#F6EBD9] text-[#7A5418]', 'bg-[#ECE6F5] text-[#4B3B78]', 'bg-[#FBE8DC] text-[#8A4A1F]'];

export function Avatar({ name, src, size = 36, className }: { name: string; src?: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const tone = AVATAR_TONES[hash(name) % AVATAR_TONES.length];
  const style = { width: size, height: size, fontSize: Math.max(11, size * 0.38) };
  if (src && !failed)
    return <img src={src} alt={name} onError={() => setFailed(true)} style={style} className={cn('shrink-0 rounded-full object-cover', className)} />;
  return (
    <span aria-label={name} role="img" style={style} className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', tone, className)}>
      {initials(name)}
    </span>
  );
}

/** Club logo: the club's real logo when we have it, otherwise a monogram on the club's colour. */
export function ClubLogo({ club, size = 44, className }: { club: Pick<Club, 'shortName' | 'logoColor' | 'name'> & { id?: string; logo?: string | null }; size?: number; className?: string }) {
  const logo = club.logo || (club.id ? CLUB_LOGOS[club.id] : undefined);
  if (logo)
    return (
      <img
        src={logo}
        alt={`${club.name} logo`}
        style={{ width: size, height: size }}
        className={cn('inline-block shrink-0 bg-white object-cover ring-2 ring-white', className, '!rounded-full')}
      />
    );
  const label = club.shortName.length <= 4 ? club.shortName.toUpperCase() : initials(club.name);
  const h = hash(club.name);
  return (
    <span
      role="img"
      aria-label={`${club.name} logo`}
      style={{ width: size, height: size, background: club.logoColor }}
      className={cn('relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl text-white ring-2 ring-white', className)}
    >
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 40 40" aria-hidden>
        <circle cx={h % 2 ? 34 : 6} cy={h % 3 ? 4 : 36} r="16" fill="#fff" fillOpacity=".14" />
        <path d="M0 30 L40 22 L40 40 L0 40Z" fill="#000" fillOpacity=".12" />
      </svg>
      <span className="relative font-display font-bold tracking-tight" style={{ fontSize: label.length > 3 ? size * 0.26 : size * 0.34 }}>
        {label}
      </span>
    </span>
  );
}

/** One cheerful colour per club category, used on badges and filter chips. */
export const CATEGORY_STYLE: Record<ClubCategory, { badge: string; chip: string; dot: string }> = {
  Technology: { badge: 'bg-[#E4ECF7] text-[#1F3A66] border-[#CBD8EC]', chip: 'border-[#1F3A66] bg-[#1F3A66] text-white', dot: 'bg-[#6E8FC4]' },
  'Business & Entrepreneurship': { badge: 'bg-[#F6EBD9] text-[#7A5418] border-[#EAD7B5]', chip: 'border-[#7A5418] bg-[#7A5418] text-white', dot: 'bg-[#D3A35A]' },
  'Media & Marketing': { badge: 'bg-[#ECE6F5] text-[#4B3B78] border-[#D9CDEB]', chip: 'border-[#4B3B78] bg-[#4B3B78] text-white', dot: 'bg-[#9A86C8]' },
  'Art & Design': { badge: 'bg-[#F9E3E6] text-[#8F0D1B] border-[#F0C7CD]', chip: 'border-[#B51224] bg-[#B51224] text-white', dot: 'bg-[#E27A87]' },
  'Community Service': { badge: 'bg-[#E3F1E7] text-[#1F5E3A] border-[#C7E3CF]', chip: 'border-[#1F5E3A] bg-[#1F5E3A] text-white', dot: 'bg-[#6DB487]' },
  Sports: { badge: 'bg-[#FBE8DC] text-[#8A4A1F] border-[#F3D2BD]', chip: 'border-[#8A4A1F] bg-[#8A4A1F] text-white', dot: 'bg-[#E59A67]' },
  'Academic & Professional': { badge: 'bg-[#E4ECF7] text-[#1F3A66] border-[#CBD8EC]', chip: 'border-[#1F3A66] bg-[#1F3A66] text-white', dot: 'bg-[#6E8FC4]' },
};

export function CategoryBadge({ category, className }: { category: ClubCategory; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[12px] font-semibold', CATEGORY_STYLE[category].badge, className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', CATEGORY_STYLE[category].dot)} />
      {category}
    </span>
  );
}

export function VerifiedBadge({ className }: { className?: string }) {
  return <BadgeCheck aria-label="Verified club" className={cn('h-4 w-4 shrink-0 fill-royal-600 text-white', className)} />;
}

type Tone = 'neutral' | 'blue' | 'gold' | 'green' | 'red' | 'violet' | 'navy' | 'pink';
const tones: Record<Tone, string> = {
  neutral: 'bg-surface text-ink-muted border-line',
  blue: 'bg-royal-50 text-royal-700 border-royal-100',
  pink: 'bg-pop-50 text-pop-600 border-pop-100',
  gold: 'bg-gold-50 text-gold-700 border-gold-100',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  red: 'bg-red-50 text-red-700 border-red-100',
  violet: 'bg-violet-50 text-violet-700 border-violet-100',
  navy: 'bg-navy-900 text-white border-navy-900',
};

export function Badge({ tone = 'neutral', icon: Icon, children, className }: { tone?: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[12px] font-semibold', tones[tone], className)}>
      {Icon && <Icon className="h-3.5 w-3.5" />}
      {children}
    </span>
  );
}

export const APP_STATUS_TONE: Record<ApplicationStatus | 'not_applied', Tone> = {
  not_applied: 'neutral',
  submitted: 'neutral',
  under_review: 'blue',
  shortlisted: 'violet',
  interview_scheduled: 'gold',
  accepted: 'green',
  rejected: 'red',
};

export function StatusBadge({ status }: { status: ApplicationStatus | 'not_applied' }) {
  return (
    <Badge tone={APP_STATUS_TONE[status]}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {APPLICATION_STATUS_LABEL[status]}
    </Badge>
  );
}

export function RecruitmentBadge({ status }: { status: RecruitmentStatus }) {
  if (status === 'open') return <Badge tone="green">Recruitment Open</Badge>;
  if (status === 'soon') return <Badge tone="blue">Opening Soon</Badge>;
  return <Badge>Recruitment Closed</Badge>;
}

export function Card({ children, className, as: As = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'article' | 'aside' }) {
  return <As className={cn('rounded-2xl border border-line bg-white shadow-card', className)}>{children}</As>;
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white px-6 py-14 text-center">
      <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-pop-100 text-navy-900">
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-ink-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('relative overflow-hidden rounded-lg bg-slate-200/70 before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.4s_infinite] before:bg-gradient-to-r before:from-transparent before:via-white/60 before:to-transparent', className)} />;
}

export function PostSkeleton() {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-3">
        <Skeleton className="h-11 w-11 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      <Skeleton className="mt-4 h-3.5 w-full" />
      <Skeleton className="mt-2 h-3.5 w-4/5" />
      <Skeleton className="mt-4 aspect-[16/9] w-full rounded-xl" />
    </Card>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cn('flex gap-1 overflow-x-auto border-b border-line scrollbar-none', className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            'relative -mb-px flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors',
            value === t.id ? 'border-royal-600 text-royal-700' : 'border-transparent text-ink-muted hover:text-ink',
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className={cn('rounded-md px-1.5 text-[11px] tabular-nums', value === t.id ? 'bg-royal-50 text-royal-700' : 'bg-surface text-ink-faint')}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle, action, eyebrow }: { title: string; subtitle?: string; action?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-royal-600">{eyebrow}</p>}
        <h1 className="text-balance font-display text-[26px] font-bold leading-tight text-ink sm:text-[30px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-[15px] text-ink-muted">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap gap-2">{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, hint, tone = 'blue' }: { label: string; value: ReactNode; icon: LucideIcon; hint?: ReactNode; tone?: 'blue' | 'gold' | 'green' | 'navy' }) {
  const t = { blue: 'bg-pop-100 text-navy-900', gold: 'bg-gold-100 text-navy-900', green: 'bg-royal-50 text-royal-700', navy: 'bg-navy-900 text-white' }[tone];
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-ink-muted">{label}</p>
        <span className={cn('inline-flex h-8 w-8 items-center justify-center rounded-lg', t)}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 font-display text-[28px] font-bold leading-none tabular-nums text-ink">{value}</p>
      {hint && <p className="mt-2 text-[12px] text-ink-faint">{hint}</p>}
    </Card>
  );
}
