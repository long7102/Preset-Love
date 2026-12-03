// Toàn bộ thông số chỉnh màu của một bức ảnh.
// Các slider hiển thị -100..100 nhưng giá trị lưu là -1..1 (hoặc 0..1).

export interface Params {
  exposure: number;
  contrast: number;
  highlights: number;
  shadows: number;
  fade: number;
  temperature: number;
  tint: number;
  saturation: number;
  vibrance: number;
  mono: number;
  shadowColor: string;
  shadowAmt: number;
  highlightColor: string;
  highlightAmt: number;
  balance: number;
  vignette: number;
  grain: number;
  /** 24 số: 8 dải màu × [sắc độ, bão hòa, độ sáng] xếp theo nhóm (h0..h7, s0..s7, l0..l7) */
  hsl: number[];
}

export type NumKey = {
  [K in keyof Params]: Params[K] extends number ? K : never;
}[keyof Params];

export const NUM_KEYS: NumKey[] = [
  'exposure', 'contrast', 'highlights', 'shadows', 'fade',
  'temperature', 'tint', 'saturation', 'vibrance', 'mono',
  'shadowAmt', 'highlightAmt', 'balance', 'vignette', 'grain',
];

export const DEFAULTS: Params = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  fade: 0,
  temperature: 0,
  tint: 0,
  saturation: 0,
  vibrance: 0,
  mono: 0,
  shadowColor: '#2a6f8f',
  shadowAmt: 0,
  highlightColor: '#f2b880',
  highlightAmt: 0,
  balance: 0,
  vignette: 0,
  grain: 0,
  hsl: new Array(24).fill(0),
};

export interface Ctl {
  key: NumKey;
  min: number;
  max: number;
}

export const LIGHT: Ctl[] = [
  { key: 'exposure', min: -1, max: 1 },
  { key: 'contrast', min: -1, max: 1 },
  { key: 'highlights', min: -1, max: 1 },
  { key: 'shadows', min: -1, max: 1 },
  { key: 'fade', min: 0, max: 1 },
];

export const COLOR: Ctl[] = [
  { key: 'temperature', min: -1, max: 1 },
  { key: 'tint', min: -1, max: 1 },
  { key: 'saturation', min: -1, max: 1 },
  { key: 'vibrance', min: -1, max: 1 },
  { key: 'mono', min: 0, max: 1 },
];

export const FX: Ctl[] = [
  { key: 'vignette', min: -1, max: 1 },
  { key: 'grain', min: 0, max: 1 },
];

export const BAND_COLORS = ['#ff3b3b', '#ff9a3b', '#ffe03b', '#3bd65a', '#3bd6d0', '#3b7bff', '#9a5bff', '#ff4fc3'];

export function cloneParams(p: Params): Params {
  return { ...p, hsl: [...p.hsl] };
}

/** Trộn a→b theo t (0..1). Màu lấy từ b nếu t > 0. */
export function mixParams(a: Params, b: Params, t: number): Params {
  const out = cloneParams(a);
  for (const k of NUM_KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  out.hsl = a.hsl.map((v, i) => v + (b.hsl[i] - v) * t);
  if (t > 0.001) {
    out.shadowColor = b.shadowColor;
    out.highlightColor = b.highlightColor;
  }
  return out;
}

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Làm sạch dữ liệu nhập từ file JSON (không tin dữ liệu bên ngoài). */
export function sanitizeParams(raw: unknown): Params {
  const out = cloneParams(DEFAULTS);
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  for (const k of NUM_KEYS) {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.max(-1, Math.min(1, v));
  }
  if (typeof r.shadowColor === 'string' && HEX.test(r.shadowColor)) out.shadowColor = r.shadowColor;
  if (typeof r.highlightColor === 'string' && HEX.test(r.highlightColor)) out.highlightColor = r.highlightColor;
  if (Array.isArray(r.hsl) && r.hsl.length === 24) {
    out.hsl = r.hsl.map((v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0));
  }
  return out;
}
