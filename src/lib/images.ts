import { hash } from './utils';

/** Build an Unsplash CDN URL from a photo id. */
export const unsplash = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;

/** Curated Unsplash photo ids grouped by theme. */
export const PHOTOS = {
  campus: '1523050854058-8df90110c9f1',
  students: '1522202176988-66273c2fd55f',
  meeting: '1517245386807-bb43f82c33c4',
  teamLaptop: '1531482615713-2afd69097998',
  conference: '1540575467063-178a50c2df87',
  crowd: '1515187029135-18ee286d815b',
  robot: '1485827404703-89b55fcc595e',
  analytics: '1460925895917-afdab827c52f',
  camera: '1492691527719-9d1e07e534b4',
  paint: '1513364776144-60967b0f800f',
  volunteer: '1559027615-cd4628902d4a',
  running: '1461896836934-ffe607ba8211',
  startup: '1559136555-9303baea8ebd',
  code: '1498050108023-c5249f4df085',
  workspace: '1504384308090-c894fdcc538d',
  business: '1556761175-b413da4baf72',
  lecture: '1475721027785-f74eccf877e2',
  basketball: '1546519638-68e109498ffc',
  hands: '1488521787991-ed7bbaae773c',
  classroom: '1524178232363-1fb2b075b655',
  stage: '1531058020387-3be344556be6',
  audience: '1505373877841-8d25f7d46678',
  circuit: '1518770660439-4636190af475',
  podcast: '1478737270239-2f02b77fc618',
  football: '1574629810360-7efbbe195018',
  debate: '1529070538774-1843cb3265df',
} as const;

const PALETTES: [string, string, string][] = [
  ['#10284B', '#2E4A7A', '#7186A5'],
  ['#0A1A33', '#10284B', '#B51224'],
  ['#8F0D1B', '#B51224', '#F6F3F0'],
  ['#10284B', '#4E6890', '#BCC8DA'],
  ['#1A3760', '#7186A5', '#F6F3F0'],
];

/**
 * Deterministic, offline-friendly artwork used when a remote photo can't load.
 * Produces an abstract campus-style composition so a card never shows an empty box.
 */
export function fallbackArt(seed: string, _label = ''): string {
  const h = hash(seed);
  const [a, b, c] = PALETTES[h % PALETTES.length];
  const r1 = 120 + (h % 140);
  const r2 = 80 + ((h >> 3) % 120);
  const x1 = 200 + ((h >> 5) % 700);
  const x2 = 100 + ((h >> 7) % 900);
  const rot = (h >> 9) % 60;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <pattern id="p" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(${rot})"><circle cx="2" cy="2" r="1.6" fill="#ffffff" fill-opacity=".10"/></pattern>
  </defs>
  <rect width="1200" height="675" fill="url(#g)"/>
  <rect width="1200" height="675" fill="url(#p)"/>
  <circle cx="${x1}" cy="${180 + (h % 200)}" r="${r1}" fill="${c}" fill-opacity=".28"/>
  <circle cx="${x2}" cy="${420 + (h % 120)}" r="${r2}" fill="#ffffff" fill-opacity=".10"/>
  <rect x="${60 + (h % 300)}" y="${470}" width="${260 + (h % 200)}" height="14" rx="7" fill="#ffffff" fill-opacity=".22"/>
  <rect x="${60 + (h % 300)}" y="${500}" width="${160 + (h % 120)}" height="14" rx="7" fill="#ffffff" fill-opacity=".14"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
