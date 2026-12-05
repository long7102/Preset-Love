// Chỉnh riêng từng vùng của ảnh: mỗi vùng là một "mặt nạ" (tự nhận bầu trời, da, hoặc tự tô bằng cọ)
// kèm vài thông số chỉnh. Tối đa 4 vùng, gói vào 4 kênh màu của một ảnh mặt nạ nhỏ cho bộ vẽ WebGL.
export type RegionKind = 'brush' | 'sky' | 'skin';

export interface Stroke {
  /** x,y,x,y... theo tỉ lệ 0..1 của ảnh */
  pts: number[];
  /** bán kính cọ theo tỉ lệ chiều rộng ảnh */
  r: number;
  soft: number;
  erase: boolean;
}

/** [độ sáng, tương phản, đậm màu, ấm/lạnh, mịn(âm)/nét(dương)], mỗi số -1..1 */
export type Adj = [number, number, number, number, number];

export interface RegionData {
  name: string;
  kind: RegionKind;
  invert: boolean;
  strokes: Stroke[];
  adj: Adj;
}

export interface Region extends RegionData {
  cv: HTMLCanvasElement;
}

export const MAX_REGIONS = 4;
const MASK_SIDE = 512;

export interface Pack {
  w: number;
  h: number;
  data: Uint8Array;
}

export const maskSize = (src: { width: number; height: number }): [number, number] => {
  const s = MASK_SIDE / Math.max(src.width, src.height);
  return [Math.max(1, Math.round(src.width * s)), Math.max(1, Math.round(src.height * s))];
};

// ---------- tự nhận vùng ----------
function boxBlur(a: Float32Array, w: number, h: number, r: number): void {
  if (r < 1) return;
  const tmp = new Float32Array(a.length);
  const run = (src: Float32Array, dst: Float32Array, horizontal: boolean): void => {
    const len = horizontal ? w : h;
    const lines = horizontal ? h : w;
    for (let l = 0; l < lines; l++) {
      let sum = 0;
      const at = (i: number): number => (horizontal ? l * w + i : i * w + l);
      for (let i = -r; i <= r; i++) sum += src[at(Math.min(len - 1, Math.max(0, i)))];
      for (let i = 0; i < len; i++) {
        dst[at(i)] = sum / (2 * r + 1);
        sum += src[at(Math.min(len - 1, i + r + 1))] - src[at(Math.max(0, i - r))];
      }
    }
  };
  run(a, tmp, true);
  run(tmp, a, false);
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function autoMask(kind: 'sky' | 'skin', src: HTMLCanvasElement, w: number, h: number): Float32Array {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const m = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const r = d[i * 4] / 255;
      const g = d[i * 4 + 1] / 255;
      const b = d[i * 4 + 2] / 255;
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const dl = mx - mn;
      const s = mx > 0 ? dl / mx : 0;
      let hue = 0;
      if (dl > 1e-5) {
        if (mx === r) hue = (((g - b) / dl) % 6 + 6) % 6;
        else if (mx === g) hue = (b - r) / dl + 2;
        else hue = (r - g) / dl + 4;
        hue *= 60;
      }
      if (kind === 'sky') {
        const blue = smooth(185, 205, hue) * (1 - smooth(250, 268, hue)) * smooth(0.07, 0.2, s) * smooth(0.3, 0.5, mx);
        // trời trắng/xám nhạt ở phần trên ảnh (mây)
        const cloud = smooth(0.72, 0.85, mx) * (1 - smooth(0.06, 0.14, s)) * (1 - smooth(0.3, 0.5, y / h)) * 0.8;
        m[i] = Math.max(blue, cloud) * (1 - smooth(0.55, 0.85, y / h));
      } else {
        const Y = 0.299 * r + 0.587 * g + 0.114 * b;
        const cb = 128 + (-0.168736 * r - 0.331264 * g + 0.5 * b) * 255;
        const cr = 128 + (0.5 * r - 0.418688 * g - 0.081312 * b) * 255;
        const inBox = smooth(73, 80, cb) * (1 - smooth(122, 130, cb)) * smooth(129, 136, cr) * (1 - smooth(168, 176, cr));
        m[i] = inBox * smooth(0.18, 0.3, Y) * (r >= g ? 1 : 0.2) * smooth(0.1, 0.2, s) * (1 - smooth(0.78, 0.9, s));
      }
    }
  }
  const rad = Math.max(1, Math.round(w / (kind === 'sky' ? 45 : 70)));
  boxBlur(m, w, h, rad);
  boxBlur(m, w, h, rad);
  for (let i = 0; i < m.length; i++) m[i] = smooth(kind === 'skin' ? 0.28 : 0.2, kind === 'skin' ? 0.7 : 0.6, m[i]);
  boxBlur(m, w, h, Math.max(1, Math.round(rad / 2)));
  return m;
}

// ---------- cọ ----------
function stamp(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, soft: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, R);
  const hard = Math.min(0.95, Math.max(0, 1 - soft));
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(hard, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.fill();
}

/** Tô thêm từ điểm thứ `from` của nét (from = 0 để tô lại cả nét). */
export function paintStroke(region: Region, s: Stroke, from = 0): void {
  const cv = region.cv;
  const ctx = cv.getContext('2d')!;
  ctx.save();
  ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
  const R = Math.max(1, s.r * cv.width);
  const step = Math.max(1, R * 0.22);
  const n = s.pts.length / 2;
  if (n === 1 || from === 0) stamp(ctx, s.pts[0] * cv.width, s.pts[1] * cv.height, R, s.soft);
  for (let i = Math.max(1, from); i < n; i++) {
    const x0 = s.pts[(i - 1) * 2] * cv.width;
    const y0 = s.pts[(i - 1) * 2 + 1] * cv.height;
    const x1 = s.pts[i * 2] * cv.width;
    const y1 = s.pts[i * 2 + 1] * cv.height;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const k = Math.max(1, Math.ceil(len / step));
    for (let j = 1; j <= k; j++) stamp(ctx, x0 + ((x1 - x0) * j) / k, y0 + ((y1 - y0) * j) / k, R, s.soft);
  }
  ctx.restore();
}

// ---------- dựng vùng ----------
export function buildRegion(data: RegionData, src: HTMLCanvasElement): Region {
  const [w, h] = maskSize(src);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  if (data.kind !== 'brush' || data.invert) {
    const img = ctx.createImageData(w, h);
    const base = data.kind === 'brush' ? null : autoMask(data.kind, src, w, h);
    for (let i = 0; i < w * h; i++) {
      let v = base ? base[i] : 0;
      if (data.invert) v = 1 - v;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255;
      img.data[i * 4 + 3] = Math.round(v * 255);
    }
    ctx.putImageData(img, 0, 0);
  }
  const region: Region = { ...data, strokes: data.strokes.map((s) => ({ ...s, pts: [...s.pts] })), adj: [...data.adj] as Adj, cv };
  for (const s of region.strokes) paintStroke(region, s);
  return region;
}

export const strip = (r: Region): RegionData => ({
  name: r.name, kind: r.kind, invert: r.invert, adj: [...r.adj] as Adj,
  strokes: r.strokes.map((s) => ({ ...s, pts: s.pts.map((v) => Math.round(v * 10000) / 10000) })),
});

export function cleanRegions(raw: unknown): RegionData[] {
  if (!Array.isArray(raw)) return [];
  const n = (v: unknown, lo: number, hi: number, d: number): number => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const out: RegionData[] = [];
  for (const o of raw.slice(0, MAX_REGIONS)) {
    if (!o || typeof o !== 'object') continue;
    const r = o as Record<string, unknown>;
    const kind: RegionKind = r.kind === 'sky' || r.kind === 'skin' ? r.kind : 'brush';
    const adj = Array.isArray(r.adj) ? r.adj : [];
    const strokes: Stroke[] = [];
    if (Array.isArray(r.strokes)) {
      for (const s of r.strokes.slice(0, 400)) {
        const so = s as Record<string, unknown>;
        if (!so || !Array.isArray(so.pts) || so.pts.length < 2) continue;
        strokes.push({ pts: so.pts.slice(0, 4000).map((v) => n(v, 0, 1, 0)), r: n(so.r, 0.005, 0.5, 0.08), soft: n(so.soft, 0, 1, 0.6), erase: so.erase === true });
      }
    }
    out.push({
      name: typeof r.name === 'string' ? r.name.slice(0, 30) : '',
      kind, invert: r.invert === true, strokes,
      adj: [n(adj[0], -1, 1, 0), n(adj[1], -1, 1, 0), n(adj[2], -1, 1, 0), n(adj[3], -1, 1, 0), n(adj[4], -1, 1, 0)],
    });
  }
  return out;
}

// ---------- gói 4 vùng vào một ảnh mặt nạ ----------
export function newPack(w: number, h: number): Pack {
  return { w, h, data: new Uint8Array(w * h * 4) };
}

/** Ghi mặt nạ của vùng vào kênh `ch` (null = xoá kênh). */
export function writeChannel(pack: Pack, ch: number, region: Region | null): void {
  const d = pack.data;
  if (!region) {
    for (let i = ch; i < d.length; i += 4) d[i] = 0;
    return;
  }
  const a = region.cv.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, pack.w, pack.h).data;
  for (let i = 0; i < pack.w * pack.h; i++) d[i * 4 + ch] = a[i * 4 + 3];
}

export function packAll(regions: Region[], src: { width: number; height: number }): Pack | null {
  if (!regions.length) return null;
  const [w, h] = maskSize(src);
  const pack = newPack(w, h);
  regions.forEach((r, i) => writeChannel(pack, i, r));
  return pack;
}

export function adjArray(regions: { adj: Adj }[]): number[] {
  const out = new Array<number>(20).fill(0);
  regions.slice(0, MAX_REGIONS).forEach((r, i) => r.adj.forEach((v, k) => { out[i * 5 + k] = v; }));
  return out;
}

/** Tô đỏ mờ vùng đang chọn lên canvas xem trước. */
export function drawOverlay(dst: HTMLCanvasElement, region: Region | null): void {
  const ctx = dst.getContext('2d')!;
  if (!region) {
    ctx.clearRect(0, 0, dst.width, dst.height);
    return;
  }
  if (dst.width !== region.cv.width) dst.width = region.cv.width;
  if (dst.height !== region.cv.height) dst.height = region.cv.height;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, dst.width, dst.height);
  ctx.drawImage(region.cv, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = 'rgba(255, 60, 100, 0.55)';
  ctx.fillRect(0, 0, dst.width, dst.height);
  ctx.globalCompositeOperation = 'source-over';
}
