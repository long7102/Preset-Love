// Ống phim vẽ bằng SVG: thân kim loại, đuôi phim có lỗ răng cưa, và mỗi loại phim có nhãn riêng
// (kiểu chữ, màu và hoạ tiết khác nhau) để nhìn giống những hộp phim thật.

const FONT = {
  anton: "'Anton',sans-serif",
  bebas: "'Bebas Neue',sans-serif",
  abril: "'Abril Fatface',serif",
  elite: "'Special Elite',monospace",
  mono: "'Space Mono',monospace", // taste-skill-ignore
  playfair: "'Playfair Display',serif",
  cormorant: "'Cormorant Garamond',serif",
  archivo: "'Archivo Variable',sans-serif",
} as const;

// Bề rộng ước lượng của một ký tự theo cỡ chữ, để biết khi nào phải nén chữ cho vừa nhãn
const WIDTH: Record<keyof typeof FONT, number> = {
  anton: 0.42, bebas: 0.4, abril: 0.58, elite: 0.6, mono: 0.62, playfair: 0.52, cormorant: 0.42, archivo: 0.42,
};

interface TextOpt {
  font: keyof typeof FONT;
  size: number;
  fill: string;
  x: number;
  y: number;
  max?: number;
  weight?: number;
  italic?: boolean;
  ls?: number;
  stretch?: number;
}

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

function attrs(o: TextOpt, text: string): string {
  const est = text.length * o.size * WIDTH[o.font] + text.length * (o.ls ?? 0);
  const fit = o.max && est > o.max ? ` textLength="${o.max}" lengthAdjust="spacingAndGlyphs"` : '';
  const style = `font-family:${FONT[o.font]};font-weight:${o.weight ?? 400};${o.italic ? 'font-style:italic;' : ''}${o.stretch ? `font-stretch:${o.stretch}%;` : ''}${o.ls ? `letter-spacing:${o.ls}px;` : ''}`;
  return `font-size="${o.size}" fill="${o.fill}" style="${style}"${fit}`;
}

/** Chữ dọc, đọc từ dưới lên (y là điểm bắt đầu ở phía dưới). */
function vt(text: string, o: TextOpt): string {
  return `<text transform="translate(${o.x} ${o.y}) rotate(-90)" ${attrs(o, text)}>${esc(text)}</text>`;
}
/** Chữ ngang, căn giữa tại x. */
function ht(text: string, o: TextOpt): string {
  return `<text x="${o.x}" y="${o.y}" text-anchor="middle" ${attrs(o, text)}>${esc(text)}</text>`;
}
const rect = (x: number, y: number, w: number, h: number, fill: string, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;

interface Label {
  bg: string;
  body: string;
}

// Nhãn nằm trong khung x 20..68, y 26..126
const LABELS: Record<string, Label> = {
  'kodak-gold': {
    bg: '#f0b323',
    body: rect(20, 26, 48, 15, '#c2301c') + rect(20, 43, 48, 2, '#141414') +
      ht('200', { font: 'anton', size: 10, fill: '#fff', x: 44, y: 38 }) +
      vt('KODAK GOLD', { font: 'anton', size: 19, fill: '#5a1208', x: 51, y: 111, max: 64 }) +
      rect(20, 115, 48, 3, '#c2301c') + rect(20, 119, 48, 2, '#141414') + rect(20, 122, 48, 4, '#c2301c'),
  },
  portra: {
    bg: '#e8d8bb',
    body: rect(23, 29, 42, 94, 'none', 'stroke="#c0603a" stroke-width="1"') + rect(25.5, 31.5, 37, 89, 'none', 'stroke="#c0603a" stroke-width=".5"') +
      `<circle cx="44" cy="46" r="10" fill="none" stroke="#c0603a" stroke-width="1"/>` +
      ht('400', { font: 'playfair', size: 9, fill: '#33302b', x: 44, y: 49, weight: 700 }) +
      vt('Portra', { font: 'playfair', size: 25, fill: '#33302b', x: 52, y: 112, max: 52, weight: 700, italic: true }),
  },
  'fuji-400h': {
    bg: '#2d6a4d',
    body: ['#e24a3b', '#f08a2a', '#f4c430', '#4cae6a', '#3a7bd5'].map((c, i) => rect(59 + i * 1.8, 26, 1.8, 100, c)).join('') +
      ht('FUJICOLOR', { font: 'archivo', size: 5.5, fill: '#8fd1b0', x: 38, y: 36, weight: 800, ls: 0.6 }) +
      vt('FUJI 400H', { font: 'bebas', size: 25, fill: '#f1ede2', x: 47, y: 118, max: 74, ls: 1.5 }),
  },
  superia: {
    bg: '#1f5fa8',
    body: `<polygon points="20,106 68,88 68,100 20,120" fill="#e24a3b"/><polygon points="20,122 68,102 68,106 20,126" fill="#fff"/>` +
      ht('400', { font: 'archivo', size: 9, fill: '#fff', x: 44, y: 38, weight: 800 }) +
      vt('SUPERIA', { font: 'archivo', size: 20, fill: '#fff', x: 51, y: 84, max: 44, weight: 800, stretch: 62 }),
  },
  cinestill: {
    bg: '#23252d',
    body: `<circle cx="46" cy="76" r="26" fill="#ff5a2a" opacity=".1"/><circle cx="46" cy="76" r="16" fill="#ff5a2a" opacity=".12"/>` +
      rect(27, 30, 34, 15, 'none', 'stroke="#ff7a4d" stroke-width="1"') +
      ht('800T', { font: 'elite', size: 12, fill: '#ff7a4d', x: 44, y: 41 }) +
      vt('CINESTILL', { font: 'elite', size: 17, fill: '#ff7a4d', x: 51, y: 119, max: 66 }) +
      `<path d="M24 52h40" stroke="#3aa6d8" stroke-width=".8" stroke-dasharray="2 2"/>`,
  },
  polaroid: {
    bg: '#efede5',
    body: ['#e24a3b', '#f4c430', '#3a7bd5', '#4cae6a'].map((c, i) => rect(20, 26 + i * 25, 9, 25, c)).join('') +
      ht('600', { font: 'archivo', size: 9, fill: '#222', x: 49, y: 38, weight: 800 }) +
      vt('POLAROID', { font: 'archivo', size: 21, fill: '#222', x: 55, y: 118, max: 74, weight: 800, stretch: 62 }),
  },
  sepia: {
    bg: '#8a6b45',
    body: rect(23, 29, 42, 94, 'none', 'stroke="#d2b27a" stroke-width="1.2"') + rect(26, 32, 36, 88, 'none', 'stroke="#d2b27a" stroke-width=".5"') +
      `<circle cx="44" cy="46" r="7" fill="none" stroke="#d2b27a" stroke-width="1"/><path d="M44 41l1.6 3.4 3.7.4-2.8 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.8-2.5 3.7-.4z" fill="#d2b27a"/>` +
      vt('Vintage Sepia', { font: 'cormorant', size: 22, fill: '#f1e4c9', x: 52, y: 114, max: 56, weight: 300, italic: true }),
  },
  ektar: {
    bg: '#c8321f',
    body: rect(20, 26, 48, 20, '#111') + ht('100', { font: 'abril', size: 13, fill: '#f4c430', x: 44, y: 41 }) +
      vt('EKTAR', { font: 'abril', size: 27, fill: '#fff1d6', x: 54, y: 106, max: 58 }) +
      rect(20, 110, 48, 16, '#111') + [0, 1, 2, 3, 4].map((i) => `<circle cx="${26 + i * 9}" cy="118" r="2.4" fill="#f4c430"/>`).join(''),
  },
  ultramax: {
    bg: '#f6c500',
    body: Array.from({ length: 6 }, (_, i) => `<polygon points="${20 + i * 8},34 ${24 + i * 8},26 ${28 + i * 8},34" fill="#1f5fa8"/>`).join('') +
      `<circle cx="44" cy="50" r="9" fill="#1b1b1b"/>` + ht('400', { font: 'anton', size: 9, fill: '#f6c500', x: 44, y: 53 }) +
      vt('ULTRAMAX', { font: 'anton', size: 21, fill: '#1b1b1b', x: 52, y: 119, max: 56 }),
  },
  'agfa-vista': {
    bg: '#d9552b',
    body: Array.from({ length: 8 }, (_, i) => rect(61, 46 + i * 10, 5, 7, '#3a2a22', 'opacity=".4"')).join('') +
      rect(27, 30, 32, 13, '#3a2a22', 'rx="6.5"') + ht('200', { font: 'mono', size: 9, fill: '#fff3e0', x: 43, y: 39.5, weight: 700 }) +
      vt('AGFA VISTA', { font: 'mono', size: 15, fill: '#fff3e0', x: 47, y: 119, max: 70, weight: 700 }),
  },
  'fuji-c200': {
    bg: '#3f9a63',
    body: [32, 38, 44].map((y) => `<path d="M20 ${y}q6-6 12 0t12 0t12 0t12 0" fill="none" stroke="#e8c93a" stroke-width="1.6" opacity=".75"/>`).join('') +
      vt('FUJI C200', { font: 'bebas', size: 26, fill: '#fff', x: 50, y: 119, max: 66, ls: 2 }),
  },
  provia: {
    bg: '#25477a',
    body: [14, 24, 34].map((r) => `<circle cx="44" cy="126" r="${r}" fill="none" stroke="#fff" stroke-width=".8" opacity=".25"/>`).join('') +
      rect(20, 26, 48, 5, '#e24a3b') + rect(20, 33, 48, 1.2, '#fff') +
      rect(28, 40, 32, 13, '#e9eef7') + ht('100F', { font: 'archivo', size: 9, fill: '#e24a3b', x: 44, y: 50, weight: 800 }) +
      vt('PROVIA', { font: 'archivo', size: 23, fill: '#e9eef7', x: 52, y: 118, max: 56, weight: 800, stretch: 62 }),
  },
  'lomo-purple': {
    bg: '#5a3a86',
    body: [10, 20, 30, 40].map((r) => `<circle cx="44" cy="76" r="${r}" fill="none" stroke="#e9559b" stroke-width="1.4" opacity=".4"/>`).join('') +
      vt('LOMO', { font: 'abril', size: 30, fill: '#f4e9ff', x: 56, y: 108, max: 62 }) +
      vt('PURPLE', { font: 'mono', size: 8, fill: '#f4b8dc', x: 30, y: 108, max: 46, weight: 700, ls: 1 }),
  },
};

const NEUTRAL: Label = {
  bg: '#3a3a3a',
  body: vt('ORIGINAL', { font: 'archivo', size: 15, fill: '#f1ede2', x: 50, y: 116, max: 70, weight: 700, stretch: 70 }),
};

let counter = 0;

/** Vạch xước nhỏ, cố định để mỗi hộp phim trông có tuổi nhưng không nhấp nháy giữa các lần vẽ. */
const SCRATCHES = [
  [24, 40, 31, 96], [47, 30, 44, 71], [58, 62, 62, 118], [33, 88, 38, 124], [52, 98, 49, 125],
];

export function canisterSvg(id: string): string {
  const label = LABELS[id] ?? NEUTRAL;
  const n = counter++;
  const ribs = Array.from({ length: 9 }, (_, k) => `<rect x="${20 + k * 5.4}" y="0" width=".7" height="12" fill="#000" opacity=".28"/>`).join('');
  const holes = (y: number) => Array.from({ length: 7 }, (_, k) => `<rect x="${73 + k * 6.2}" y="${y}" width="3.4" height="2.8" rx=".7" fill="#0e0c0a"/>`).join('');
  const frames = [0, 1, 2].map((k) => `<rect x="${73 + k * 13}" y="48" width="11" height="22" fill="#2a2118"/><rect x="${74 + k * 13}" y="49" width="9" height="20" fill="${['#6e7f5a', '#9a7a4e', '#58667a'][k]}" opacity=".75"/>`).join('');
  const scr = SCRATCHES.map(([a, b, c, d]) => `<path d="M${a} ${b}L${c} ${d}" stroke="#fff" stroke-opacity=".28" stroke-width=".35"/>`).join('');
  return `<svg viewBox="0 0 120 150" width="96" height="120" aria-hidden="true">
<defs>
<linearGradient id="cy${n}" x1="0" x2="1">
<stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".28" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/>
</linearGradient>
<linearGradient id="mt${n}" x1="0" x2="1">
<stop offset="0" stop-color="#2a2824"/><stop offset=".22" stop-color="#8d8a82"/><stop offset=".4" stop-color="#4a4843"/><stop offset=".7" stop-color="#6b6861"/><stop offset="1" stop-color="#1a1917"/>
</linearGradient>
<linearGradient id="ag${n}" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#7a5a22" stop-opacity=".35"/><stop offset=".18" stop-color="#7a5a22" stop-opacity="0"/><stop offset=".85" stop-color="#7a5a22" stop-opacity="0"/><stop offset="1" stop-color="#5a3c12" stop-opacity=".4"/>
</linearGradient>
<radialGradient id="rg${n}" cx=".5" cy=".5" r=".6"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#2a1a05" stop-opacity=".35"/></radialGradient>
<filter id="pp${n}" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${n % 9 + 2}" result="t"/>
<feColorMatrix in="t" type="matrix" values="0 0 0 0 .35  0 0 0 0 .27  0 0 0 0 .15  0 0 0 .9 -.28"/>
</filter>
<filter id="mn${n}" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency=".55 .08" numOctaves="2" seed="${n % 7 + 1}" result="t"/>
<feColorMatrix in="t" type="matrix" values="0 0 0 0 .1  0 0 0 0 .08  0 0 0 0 .06  0 0 0 1.1 -.42"/>
</filter>
<clipPath id="lb${n}"><rect x="20" y="26" width="48" height="100"/></clipPath>
<clipPath id="tg${n}"><path d="M58 28h52q4 0 4 4v36l-14 20v30q0 4-4 4H58z"/></clipPath>
</defs>
<ellipse cx="60" cy="146" rx="42" ry="3.2" fill="#000" opacity=".28"/>
<g clip-path="url(#tg${n})">
<path d="M58 28h52q4 0 4 4v36l-14 20v30q0 4-4 4H58z" fill="#3a3226"/>
<rect x="58" y="28" width="60" height="6" fill="#0e0c0a"/><rect x="58" y="116" width="60" height="9" fill="#0e0c0a"/>
${holes(30)}${holes(119)}
${frames}
<path d="M58 28h52q4 0 4 4v36l-14 20v30q0 4-4 4H58z" fill="url(#cy${n})" opacity=".4"/>
<rect x="58" y="28" width="60" height="100" filter="url(#pp${n})" opacity=".45"/>
<path d="M58 40h56" stroke="#fff" stroke-opacity=".12" stroke-width=".6"/>
</g>
<path d="M58 28h52q4 0 4 4v36l-14 20v30q0 4-4 4H58z" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".8"/>
<rect x="35" y="3" width="18" height="14" rx="2" fill="url(#mt${n})"/>
<rect x="38" y="0" width="12" height="5" rx="1.5" fill="url(#mt${n})"/>
<rect x="38.5" y="0.5" width="3" height="4" rx="1" fill="#fff" opacity=".35"/>
<rect x="20" y="15" width="48" height="12" rx="3" fill="url(#mt${n})"/>
<g transform="translate(0 15)"><svg x="0" y="0" width="120" height="12" viewBox="0 0 120 12" overflow="visible">${ribs}</svg></g>
<rect x="20" y="15.6" width="48" height="1.4" rx=".7" fill="#fff" opacity=".4"/>
<rect x="20" y="125" width="48" height="12" rx="3" fill="url(#mt${n})"/>
<rect x="20" y="125.6" width="48" height="1.2" rx=".6" fill="#fff" opacity=".3"/>
<rect x="20" y="15" width="48" height="12" rx="3" filter="url(#mn${n})" opacity=".55"/>
<rect x="20" y="125" width="48" height="12" rx="3" filter="url(#mn${n})" opacity=".55"/>
<circle cx="25" cy="19" r=".7" fill="#7a3a14" opacity=".7"/><circle cx="62" cy="132" r=".9" fill="#7a3a14" opacity=".6"/><circle cx="41" cy="130" r=".5" fill="#7a3a14" opacity=".7"/>
<rect x="36" y="136" width="16" height="6" rx="2" fill="#1a1a1a"/>
<g clip-path="url(#lb${n})">
<rect x="20" y="26" width="48" height="100" fill="${label.bg}"/>
${label.body}
<rect x="20" y="26" width="48" height="100" fill="url(#cy${n})"/>
<rect x="20" y="26" width="48" height="100" filter="url(#pp${n})" opacity=".6"/>
<rect x="20" y="26" width="48" height="100" fill="url(#ag${n})"/>
<rect x="20" y="26" width="48" height="100" fill="url(#rg${n})"/>
${scr}
<path d="M20 74q14 -2 28 0t20 -1" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width=".9"/>
<path d="M20 75.2q14 -2 28 0t20 -1" fill="none" stroke="#000" stroke-opacity=".12" stroke-width=".6"/>
<path d="M20 26h48M20 126h48" stroke="#000" stroke-opacity=".3" stroke-width="1.4"/>
</g>
</svg>`;
}
