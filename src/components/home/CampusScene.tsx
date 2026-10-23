/**
 * Illustrated campus backdrop (sky, palms, sandstone buildings, lawn).
 * Shown behind the hero photo, and on its own when no photo is available or it fails to load.
 */
export function CampusScene({ className }: { className?: string }) {
  const palms = [
    { x: 70, h: 330, lean: -18 },
    { x: 150, h: 260, lean: 10 },
    { x: 1250, h: 360, lean: 16 },
    { x: 1350, h: 290, lean: -8 },
    { x: 560, h: 150, lean: 6 },
    { x: 900, h: 170, lean: -6 },
  ];
  return (
    <svg className={className} viewBox="0 0 1440 640" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="cs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0E5C8A" />
          <stop offset=".55" stopColor="#4FA3D1" />
          <stop offset="1" stopColor="#B9E3F2" />
        </linearGradient>
        <linearGradient id="cs-stone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E9D3B0" />
          <stop offset="1" stopColor="#C9AC82" />
        </linearGradient>
        <linearGradient id="cs-lawn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5E9A3E" />
          <stop offset="1" stopColor="#3E7A2C" />
        </linearGradient>
        <pattern id="cs-win" width="46" height="44" patternUnits="userSpaceOnUse">
          <rect x="8" y="8" width="28" height="24" rx="2" fill="#5E8296" opacity=".75" />
          <rect x="8" y="8" width="28" height="5" fill="#ffffff" opacity=".25" />
        </pattern>
      </defs>

      <rect width="1440" height="640" fill="url(#cs-sky)" />
      {/* clouds */}
      <g fill="#fff" opacity=".55">
        <ellipse cx="260" cy="110" rx="120" ry="26" />
        <ellipse cx="330" cy="95" rx="70" ry="24" />
        <ellipse cx="1100" cy="160" rx="140" ry="28" />
        <ellipse cx="1180" cy="146" rx="80" ry="26" />
        <ellipse cx="760" cy="70" rx="90" ry="18" opacity=".7" />
      </g>

      {/* buildings */}
      <g>
        <rect x="80" y="230" width="420" height="300" fill="url(#cs-stone)" />
        <rect x="80" y="230" width="420" height="300" fill="url(#cs-win)" />
        <rect x="80" y="222" width="420" height="12" fill="#D9BF96" />
        <rect x="460" y="300" width="560" height="230" fill="url(#cs-stone)" />
        <rect x="460" y="300" width="560" height="230" fill="url(#cs-win)" />
        <rect x="460" y="292" width="560" height="12" fill="#D9BF96" />
        {/* entrance block */}
        <path d="M610 300 a130 50 0 0 1 260 0 v230 h-260z" fill="#E4CCA6" />
        <rect x="660" y="430" width="160" height="100" fill="#4F6E7E" opacity=".8" />
        <rect x="690" y="330" width="100" height="26" rx="4" fill="#ffffff" opacity=".85" />
        <rect x="980" y="260" width="400" height="270" fill="url(#cs-stone)" />
        <rect x="980" y="260" width="400" height="270" fill="url(#cs-win)" />
        <rect x="980" y="252" width="400" height="12" fill="#D9BF96" />
      </g>

      {/* hedges & lawn */}
      <path d="M0 520 C200 500 400 515 720 505 C1040 495 1240 515 1440 505 V640 H0Z" fill="#2F6B2A" />
      <path d="M0 560 C300 540 600 560 900 548 C1150 540 1300 556 1440 548 V640 H0Z" fill="url(#cs-lawn)" />

      {/* palms */}
      {palms.map((p, i) => {
        const topX = p.x + p.lean;
        const topY = 560 - p.h;
        return (
          <g key={i}>
            <path d={`M${p.x} 560 Q${p.x + p.lean * 0.4} ${560 - p.h / 2} ${topX} ${topY}`} stroke="#6B5236" strokeWidth={i < 4 ? 12 : 7} fill="none" strokeLinecap="round" />
            {[-70, -30, 0, 30, 70, 110, -110].map((a, j) => {
              const len = i < 4 ? 120 : 60;
              const rad = ((a - 90) * Math.PI) / 180;
              const ex = topX + Math.cos(rad) * len;
              const ey = topY + Math.sin(rad) * len * 0.6 + len * 0.35;
              return <path key={j} d={`M${topX} ${topY} Q${(topX + ex) / 2} ${Math.min(topY, ey) - len * 0.25} ${ex} ${ey}`} stroke={j % 2 ? '#2E7D32' : '#3C8F3A'} strokeWidth={i < 4 ? 10 : 6} fill="none" strokeLinecap="round" />;
            })}
          </g>
        );
      })}
    </svg>
  );
}
