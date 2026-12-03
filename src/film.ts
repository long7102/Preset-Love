// Ống phim vẽ bằng SVG: thân kim loại, nhãn có hoa văn riêng, đuôi phim thò ra có lỗ răng cưa.
export type Design = 'stripes' | 'dots' | 'bars' | 'rainbow' | 'blocks' | 'band';

export interface FilmLook {
  bg: string;
  fg: string;
  band: string;
  sub: string;
  design: Design;
}

export const FILM_LOOK: Record<string, FilmLook> = {
  'kodak-gold': { bg: '#f0b323', fg: '#5a1208', band: '#c2301c', sub: '200', design: 'stripes' },
  portra: { bg: '#e8d8bb', fg: '#33302b', band: '#c0603a', sub: '400', design: 'band' },
  'fuji-400h': { bg: '#2d6a4d', fg: '#f1ede2', band: '#8fd1b0', sub: '400', design: 'rainbow' },
  superia: { bg: '#1f5fa8', fg: '#ffffff', band: '#e24a3b', sub: '400', design: 'bars' },
  cinestill: { bg: '#23252d', fg: '#ff7a4d', band: '#3aa6d8', sub: '800T', design: 'dots' },
  polaroid: { bg: '#efede5', fg: '#222222', band: '#3d7fd8', sub: '600', design: 'blocks' },
  sepia: { bg: '#8a6b45', fg: '#f1e4c9', band: '#d2b27a', sub: '100', design: 'band' },
  ektar: { bg: '#c8321f', fg: '#fff1d6', band: '#f4c430', sub: '100', design: 'stripes' },
  ultramax: { bg: '#f6c500', fg: '#1b1b1b', band: '#1f5fa8', sub: '400', design: 'bars' },
  'agfa-vista': { bg: '#d9552b', fg: '#fff3e0', band: '#3a2a22', sub: '200', design: 'dots' },
  'fuji-c200': { bg: '#3f9a63', fg: '#ffffff', band: '#e8c93a', sub: '200', design: 'rainbow' },
  provia: { bg: '#25477a', fg: '#e9eef7', band: '#e24a3b', sub: '100F', design: 'blocks' },
  'lomo-purple': { bg: '#5a3a86', fg: '#f4e9ff', band: '#e9559b', sub: '400', design: 'stripes' },
};

const NEUTRAL: FilmLook = { bg: '#3a3a3a', fg: '#f1ede2', band: '#8d8a82', sub: '', design: 'band' };

let counter = 0;

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

function decor(d: Design, band: string): string {
  switch (d) {
    case 'stripes':
      return `<rect x="20" y="26" width="48" height="5" fill="${band}"/><rect x="20" y="33" width="48" height="2" fill="#141414" opacity=".7"/><rect x="20" y="118" width="48" height="8" fill="${band}"/>`;
    case 'dots': {
      let s = '';
      for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) s += `<circle cx="${28 + c * 11}" cy="${44 + r * 11}" r="3.6" fill="${band}" opacity=".55"/>`;
      return s;
    }
    case 'bars': {
      let s = '';
      for (let i = 0; i < 14; i++) s += `<rect x="${22 + i * 1.9}" y="26" width="${i % 3 === 0 ? 1.4 : 0.8}" height="9" fill="#141414" opacity=".7"/>`;
      return s + `<rect x="20" y="116" width="48" height="10" fill="${band}"/>`;
    }
    case 'rainbow':
      return ['#e24a3b', '#f08a2a', '#f4c430', '#4cae6a', '#3a7bd5'].map((c, i) => `<rect x="${20 + i * 2.2}" y="26" width="2.2" height="100" fill="${c}"/>`).join('');
    case 'blocks':
      return ['#e24a3b', '#f4c430', '#3a7bd5', '#4cae6a'].map((c, i) => `<rect x="20" y="${72 + i * 13.5}" width="9" height="13.5" fill="${c}"/>`).join('');
    default:
      return `<rect x="20" y="26" width="48" height="12" fill="${band}"/><rect x="20" y="40" width="48" height="1.5" fill="${band}" opacity=".7"/>`;
  }
}

export function canisterSvg(id: string, name: string): string {
  const look = FILM_LOOK[id] ?? NEUTRAL;
  const n = counter++;
  const label = esc(name.toUpperCase());
  const size = 17;
  const est = label.length * size * 0.5;
  const fit = est > 78 ? ` textLength="78" lengthAdjust="spacingAndGlyphs"` : '';
  return `<svg viewBox="0 0 120 150" width="96" height="120" aria-hidden="true">
<defs>
<linearGradient id="cy${n}" x1="0" x2="1">
<stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".28" stop-color="#fff" stop-opacity=".2"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/>
</linearGradient>
<linearGradient id="mt${n}" x1="0" x2="1">
<stop offset="0" stop-color="#1c1c1c"/><stop offset=".3" stop-color="#555"/><stop offset=".6" stop-color="#2a2a2a"/><stop offset="1" stop-color="#111"/>
</linearGradient>
<clipPath id="lb${n}"><rect x="20" y="26" width="48" height="100"/></clipPath>
</defs>
<g class="tongue">
<path d="M58 28h52q4 0 4 4v36l-14 20v30q0 4-4 4H58z" fill="#4b4436"/>
<path d="M58 28h52q4 0 4 4v36l-14 20v30q0 4-4 4H58z" fill="url(#cy${n})" opacity=".35"/>
<rect x="72" y="35" width="8" height="8" rx="1.5" fill="#141210"/><rect x="86" y="35" width="8" height="8" rx="1.5" fill="#141210"/><rect x="100" y="35" width="8" height="8" rx="1.5" fill="#141210"/>
</g>
<rect x="35" y="3" width="18" height="14" rx="2" fill="url(#mt${n})"/>
<rect x="38" y="0" width="12" height="5" rx="1.5" fill="#2e2e2e"/>
<rect x="20" y="15" width="48" height="12" rx="3" fill="url(#mt${n})"/>
<rect x="20" y="125" width="48" height="12" rx="3" fill="url(#mt${n})"/>
<rect x="36" y="136" width="16" height="6" rx="2" fill="#1a1a1a"/>
<g clip-path="url(#lb${n})">
<rect x="20" y="26" width="48" height="100" fill="${look.bg}"/>
${decor(look.design, look.band)}
<text x="44" y="42" text-anchor="middle" font-size="7.5" font-weight="700" fill="${look.fg}" opacity=".9" style="font-family:'Archivo Variable',sans-serif;letter-spacing:.06em">${look.sub ? 'ISO ' + esc(look.sub) : ''}</text>
<text transform="translate(52 118) rotate(-90)" font-size="${size}" font-weight="800" fill="${look.fg}" style="font-family:'Archivo Variable',sans-serif;font-stretch:75%;letter-spacing:.02em"${fit}>${label}</text>
<rect x="20" y="26" width="48" height="100" fill="url(#cy${n})"/>
</g>
</svg>`;
}
