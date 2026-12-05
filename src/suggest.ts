// Gợi ý bộ lọc theo từng tấm ảnh: đo độ sáng, độ nhạt, tông ấm/lạnh, da người, cây cỏ/trời của ảnh,
// rồi chấm điểm các bộ lọc xem bộ nào bổ sung đúng chỗ ảnh đang thiếu.
import type { Params } from './params';

export type Tag = 'dark' | 'bright' | 'flat' | 'muted' | 'vivid' | 'cool' | 'warm' | 'skin' | 'nature' | 'mono';

export interface Stats {
  luma: number;
  range: number;
  sat: number;
  warm: number;
  skin: number;
  nature: number;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export function analyse(src: HTMLCanvasElement): Stats {
  const k = 96 / Math.max(src.width, src.height);
  const w = Math.max(8, Math.round(src.width * Math.min(1, k)));
  const h = Math.max(8, Math.round(src.height * Math.min(1, k)));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const hist = new Uint32Array(256);
  let sumL = 0;
  let sumS = 0;
  let sumWarm = 0;
  let skin = 0;
  let nature = 0;
  const n = w * h;
  for (let i = 0; i < n; i++) {
    const r = d[i * 4];
    const g = d[i * 4 + 1];
    const b = d[i * 4 + 2];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    hist[Math.round(l)]++;
    sumL += l;
    sumS += mx > 0 ? (mx - mn) / mx : 0;
    sumWarm += (r - b) / 255;
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    if (cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173 && r > g && r > b && l > 50) skin++;
    if ((g > r * 1.05 && g > b * 0.95 && mx - mn > 25) || (b > r * 1.2 && b > g * 1.02 && mx - mn > 25)) nature++;
  }
  const pct = (p: number): number => {
    let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= n * p) return i / 255;
    }
    return 1;
  };
  return { luma: sumL / n / 255, range: pct(0.95) - pct(0.05), sat: sumS / n, warm: sumWarm / n, skin: skin / n, nature: nature / n };
}

/** Mức độ ảnh thuộc mỗi nhóm (0..1). */
export function weights(s: Stats): Record<Tag, number> {
  return {
    dark: clamp01((0.38 - s.luma) / 0.2),
    bright: clamp01((s.luma - 0.64) / 0.2),
    flat: clamp01((0.62 - s.range) / 0.25),
    muted: clamp01((0.16 - s.sat) / 0.1),
    vivid: clamp01((s.sat - 0.42) / 0.2),
    cool: clamp01((-s.warm - 0.02) / 0.06),
    warm: clamp01((s.warm - 0.14) / 0.08),
    skin: clamp01(s.skin / 0.15),
    nature: clamp01(s.nature / 0.35),
    mono: s.sat < 0.05 ? 1 : 0,
  };
}

/** Điểm của một bộ lọc cho từng nhóm. */
function contrib(p: Params, w: Record<Tag, number>): Record<Tag, number> {
  return {
    dark: w.dark * (3 * p.exposure + 1.5 * p.shadows - Math.max(0, p.vignette)),
    bright: w.bright * (-2 * p.exposure - 1.5 * p.highlights + p.fade),
    flat: w.flat * (3 * p.contrast + p.highlights - 2 * p.fade),
    muted: w.muted * (3 * p.saturation + 2 * p.vibrance - 3 * p.mono - p.fade),
    vivid: w.vivid * (-2 * p.saturation - p.vibrance + 1.5 * p.fade),
    cool: w.cool * 4 * p.temperature,
    warm: w.warm * (-3 * p.temperature + p.fade),
    skin: w.skin * (p.temperature - 1.5 * Math.max(0, p.contrast) - Math.max(0, p.saturation) + 1.5 * p.fade - 2 * p.mono),
    nature: w.nature * (2 * p.saturation + 2 * p.vibrance + p.contrast - 3 * p.mono),
    mono: w.mono * 6 * p.mono,
  };
}

export interface Pick {
  id: string;
  tag: Tag | null;
}

export function suggest(stats: Stats, list: { id: string; cat: string; p: Params }[], count = 3): Pick[] {
  const w = weights(stats);
  const scored = list.map((x) => {
    const c = contrib(x.p, w);
    let total = 0;
    let best: Tag | null = null;
    let bestV = 0.25;
    (Object.keys(c) as Tag[]).forEach((tag) => {
      total += c[tag];
      if (c[tag] > bestV) {
        bestV = c[tag];
        best = tag;
      }
    });
    return { id: x.id, cat: x.cat, total, tag: best as Tag | null };
  });
  scored.sort((a, b) => b.total - a.total);
  const out: Pick[] = [];
  const seen = new Set<string>();
  // ưu tiên mỗi nhóm bộ lọc một cái cho đa dạng
  for (const s of scored) {
    if (out.length >= count) break;
    if (seen.has(s.cat)) continue;
    seen.add(s.cat);
    out.push({ id: s.id, tag: s.tag });
  }
  for (const s of scored) {
    if (out.length >= count) break;
    if (!out.some((o) => o.id === s.id)) out.push({ id: s.id, tag: s.tag });
  }
  return out;
}
