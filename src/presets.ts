import { DEFAULTS, Params, cloneParams } from './params';

export type Category = 'film' | 'aesthetic' | 'bw';

export interface Preset {
  id: string;
  cat: Category;
  vi: string;
  en: string;
  p: Partial<Params>;
}

/** Tạo mảng HSL 24 phần tử từ { chỉ số dải màu: [sắc độ, bão hòa, độ sáng] }.
 *  Dải: 0 đỏ, 1 cam, 2 vàng, 3 lục, 4 lam nhạt, 5 lam, 6 tím, 7 hồng. */
function hsl(map: Record<number, [number, number, number]>): number[] {
  const a = new Array(24).fill(0);
  for (const [band, [h, s, l]] of Object.entries(map)) {
    const i = Number(band);
    a[i] = h;
    a[8 + i] = s;
    a[16 + i] = l;
  }
  return a;
}

export const PRESETS: Preset[] = [
  // ----- Phim -----
  {
    id: 'kodak-gold', cat: 'film', vi: 'Kodak Gold', en: 'Kodak Gold',
    p: {
      temperature: 0.28, contrast: 0.12, saturation: 0.1, fade: 0.2, shadows: 0.1, highlights: -0.1,
      shadowColor: '#7a5a2a', shadowAmt: 0.25, highlightColor: '#ffd9a0', highlightAmt: 0.2, grain: 0.2,
      hsl: hsl({ 1: [0, 0.15, 0.05], 2: [-0.1, 0.1, 0] }),
    },
  },
  {
    id: 'portra', cat: 'film', vi: 'Portra 400', en: 'Portra 400',
    p: {
      temperature: 0.1, tint: 0.03, contrast: -0.05, saturation: -0.08, vibrance: 0.15, fade: 0.15,
      highlights: -0.2, shadows: 0.2, grain: 0.15,
      hsl: hsl({ 0: [0, 0.05, 0.05], 1: [0, 0.12, 0.12] }),
    },
  },
  {
    id: 'fuji-400h', cat: 'film', vi: 'Fuji 400H', en: 'Fuji 400H',
    p: {
      temperature: -0.1, tint: -0.08, saturation: -0.05, fade: 0.2, exposure: 0.1, contrast: -0.05,
      shadowColor: '#2e8b7a', shadowAmt: 0.2, highlightColor: '#ffe9d0', highlightAmt: 0.15, grain: 0.15,
      hsl: hsl({ 3: [0.15, 0.1, 0.05], 4: [0, 0.1, 0.1] }),
    },
  },
  {
    id: 'superia', cat: 'film', vi: 'Fuji Superia', en: 'Fuji Superia',
    p: {
      saturation: 0.2, contrast: 0.15, temperature: -0.05, tint: -0.1, fade: 0.1,
      shadowColor: '#1f6b55', shadowAmt: 0.25, grain: 0.25,
      hsl: hsl({ 3: [0.1, 0.2, 0], 5: [0, 0.1, -0.05] }),
    },
  },
  {
    id: 'cinestill', cat: 'film', vi: 'CineStill 800T', en: 'CineStill 800T',
    p: {
      temperature: -0.2, tint: 0.08, contrast: 0.12, saturation: 0.05, shadows: 0.1,
      shadowColor: '#0b5d8a', shadowAmt: 0.35, highlightColor: '#ff5a3c', highlightAmt: 0.3, balance: 0.3,
      grain: 0.3, vignette: 0.2,
    },
  },
  {
    id: 'polaroid', cat: 'film', vi: 'Polaroid', en: 'Polaroid',
    p: {
      fade: 0.35, temperature: 0.15, saturation: -0.1, vignette: 0.3, contrast: -0.1, exposure: 0.1,
      shadowColor: '#3a6b6b', shadowAmt: 0.2, grain: 0.2,
    },
  },
  {
    id: 'sepia', cat: 'film', vi: 'Sepia cổ điển', en: 'Vintage Sepia',
    p: {
      mono: 1, contrast: 0.1, fade: 0.25, shadowColor: '#5b3a1e', shadowAmt: 0.6, highlightColor: '#f3d9a8',
      highlightAmt: 0.5, vignette: 0.3, grain: 0.2,
    },
  },
  // ----- Aesthetic -----
  {
    id: 'pastel', cat: 'aesthetic', vi: 'Pastel', en: 'Pastel',
    p: {
      exposure: 0.15, contrast: -0.15, saturation: -0.1, vibrance: 0.3, fade: 0.3, highlights: -0.1, shadows: 0.25,
      temperature: 0.05, highlightColor: '#ffd6e8', highlightAmt: 0.25, shadowColor: '#c0a8ff', shadowAmt: 0.2,
    },
  },
  {
    id: 'sunset', cat: 'aesthetic', vi: 'Hoàng hôn', en: 'Sunset',
    p: {
      temperature: 0.45, contrast: 0.1, saturation: 0.15, fade: 0.1, vignette: 0.2,
      highlightColor: '#ff9a5c', highlightAmt: 0.35, shadowColor: '#7a3d8f', shadowAmt: 0.25,
      hsl: hsl({ 0: [0, 0.1, 0], 1: [0, 0.15, 0.05] }),
    },
  },
  {
    id: 'milk', cat: 'aesthetic', vi: 'Sữa tươi', en: 'Milky',
    p: { exposure: 0.25, contrast: -0.25, saturation: -0.2, fade: 0.35, temperature: -0.05, highlights: -0.2, shadows: 0.3 },
  },
  {
    id: 'dreamy-pink', cat: 'aesthetic', vi: 'Hồng mộng mơ', en: 'Dreamy Pink',
    p: {
      tint: 0.2, temperature: 0.1, exposure: 0.15, fade: 0.25, saturation: 0.05, vibrance: 0.2,
      highlightColor: '#ffc4dd', highlightAmt: 0.3, shadowColor: '#9b7bd6', shadowAmt: 0.2,
      hsl: hsl({ 7: [0, 0.2, 0.1], 0: [0, 0.1, 0.05] }),
    },
  },
  {
    id: 'moody-green', cat: 'aesthetic', vi: 'Xanh trầm', en: 'Moody Green',
    p: {
      temperature: -0.1, tint: -0.15, contrast: 0.2, saturation: -0.15, shadows: -0.1, fade: 0.12, vignette: 0.35,
      shadowColor: '#1d4d3e', shadowAmt: 0.35, highlightColor: '#d8e6b0', highlightAmt: 0.15,
      hsl: hsl({ 3: [0, -0.1, -0.1], 2: [-0.15, -0.1, -0.05] }),
    },
  },
  // ----- Đen trắng / cinematic -----
  {
    id: 'noir', cat: 'bw', vi: 'Noir', en: 'Noir',
    p: { mono: 1, contrast: 0.4, shadows: -0.2, highlights: 0.1, grain: 0.3, vignette: 0.35 },
  },
  {
    id: 'soft-bw', cat: 'bw', vi: 'B&W mềm', en: 'Soft B&W',
    p: { mono: 1, contrast: -0.1, fade: 0.25, exposure: 0.1, grain: 0.2 },
  },
  {
    id: 'matte-bw', cat: 'bw', vi: 'B&W matte', en: 'Matte B&W',
    p: { mono: 1, contrast: 0.1, fade: 0.4, grain: 0.25, vignette: 0.2 },
  },
  {
    id: 'teal-orange', cat: 'bw', vi: 'Teal & Orange', en: 'Teal & Orange',
    p: {
      contrast: 0.2, saturation: 0.1, vignette: 0.15,
      shadowColor: '#0e6e82', shadowAmt: 0.45, highlightColor: '#ff9a4a', highlightAmt: 0.4,
    },
  },
  {
    id: 'cinema-night', cat: 'bw', vi: 'Đêm điện ảnh', en: 'Cinema Night',
    p: {
      exposure: -0.15, contrast: 0.25, temperature: -0.25, saturation: -0.1, vignette: 0.45, grain: 0.15,
      shadowColor: '#0a2a5c', shadowAmt: 0.45, highlightColor: '#ffb86b', highlightAmt: 0.2,
    },
  },
];

/** Gộp preset (một phần thông số) lên giá trị mặc định thành Params đầy đủ. */
export function presetToParams(p: Partial<Params>): Params {
  const out = cloneParams(DEFAULTS);
  return { ...out, ...p, hsl: p.hsl ? [...p.hsl] : out.hsl };
}
