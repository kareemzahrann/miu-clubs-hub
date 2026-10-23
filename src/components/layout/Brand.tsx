import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import miuLogo from '../../assets/miu-logo.png';

/** The official MIU logo. Its black and red artwork needs a light background, so it sits on a white tile. */
export function MiuLogo({ height = 36, className }: { height?: number; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center rounded-xl bg-white px-2 py-1 shadow-sm', className)}>
      <img src={miuLogo} alt="Misr International University" style={{ height }} className="w-auto" />
    </span>
  );
}

/** Kept for small spots (favicon-size marks). */
export function BrandMark({ size = 34, className }: { size?: number; className?: string }) {
  return <MiuLogo height={size - 8} className={className} />;
}

export function Brand({ light, className }: { light?: boolean; className?: string }) {
  return (
    <Link to="/" className={cn('flex items-center gap-3', className)} aria-label="MIU Clubs Hub home">
      <MiuLogo height={36} className={light ? '' : 'ring-1 ring-line'} />
      <span className="leading-none">
        <span className={cn('block font-display text-[17px] font-bold tracking-tight', light ? 'text-white' : 'text-navy-900')}>Clubs Hub</span>
        <span className={cn('mt-0.5 block text-[11px] font-medium', light ? 'text-white/65' : 'text-ink-faint')}>Student Activities</span>
      </span>
    </Link>
  );
}
