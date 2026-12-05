import { DEFAULTS, Params, cloneParams } from './params';

export type Category = 'film' | 'fuji' | 'camera' | 'aesthetic' | 'bw';

export interface Preset {
  id: string;
  cat: Category;
  vi: string;
  en: string;
  p: Partial<Params>;
  /** Dấu ngày giờ tự in lên ảnh: 1 kiểu băng VHS, 2 kiểu ảnh phim. */
  stamp?: number;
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

/** FX Blue của Fuji: xanh dương sâu hơn (mạnh / yếu). */
const BLUE_S = hsl({ 4: [0, 0.1, -0.06], 5: [0, 0.18, -0.1] });
const BLUE_W = hsl({ 4: [0, 0.05, -0.03], 5: [0, 0.09, -0.05] });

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
  // ----- Theo dòng máy ảnh (lấy cảm hứng từ "màu" đặc trưng, không phải bản sao chính xác) -----
  {
    id: 'leica-m', cat: 'camera', vi: 'Leica M', en: 'Leica M',
    p: {
      contrast: 0.25, saturation: -0.08, shadows: -0.12, highlights: -0.08, temperature: 0.06, vignette: 0.2, grain: 0.1,
      shadowColor: '#2b3a4a', shadowAmt: 0.15, highlightColor: '#ffe3b8', highlightAmt: 0.1,
      hsl: hsl({ 0: [0, 0.05, -0.05], 5: [0, -0.1, -0.08] }),
    },
  },
  {
    id: 'leica-mono', cat: 'camera', vi: 'Leica Monochrom', en: 'Leica Monochrom',
    p: { mono: 1, contrast: 0.35, shadows: -0.15, highlights: 0.05, grain: 0.25, vignette: 0.25 },
  },
  {
    id: 'fuji-classic-chrome', cat: 'camera', vi: 'Fuji Classic Chrome', en: 'Fuji Classic Chrome',
    p: {
      contrast: 0.22, saturation: -0.25, shadows: -0.05, highlights: -0.1, fade: 0.08, temperature: 0.03,
      shadowColor: '#1f4a5e', shadowAmt: 0.2, highlightColor: '#f3dfb0', highlightAmt: 0.12,
      hsl: hsl({ 5: [0, 0.05, -0.1], 3: [0, -0.2, -0.05], 1: [0, -0.1, 0] }),
    },
  },
  {
    id: 'fuji-velvia', cat: 'camera', vi: 'Fuji Velvia', en: 'Fuji Velvia',
    p: {
      contrast: 0.2, saturation: 0.35, vibrance: 0.1, shadows: -0.05,
      hsl: hsl({ 3: [0, 0.2, -0.05], 5: [0, 0.2, -0.08], 0: [0, 0.1, 0] }),
    },
  },
  {
    id: 'fuji-classic-neg', cat: 'camera', vi: 'Fuji Classic Neg.', en: 'Fuji Classic Neg.',
    p: {
      contrast: 0.2, saturation: 0.1, fade: 0.15, tint: -0.05, temperature: 0.05,
      shadowColor: '#0f6b66', shadowAmt: 0.35, highlightColor: '#ffb37a', highlightAmt: 0.25, grain: 0.2, vignette: 0.15,
    },
  },
  {
    id: 'fuji-eterna', cat: 'camera', vi: 'Fuji Eterna', en: 'Fuji Eterna',
    p: {
      contrast: -0.12, saturation: -0.22, fade: 0.2, highlights: -0.15, shadows: 0.12,
      shadowColor: '#1d5a6b', shadowAmt: 0.25, highlightColor: '#ffe6c4', highlightAmt: 0.1,
    },
  },
  {
    id: 'fuji-acros', cat: 'camera', vi: 'Fuji Acros', en: 'Fuji Acros',
    p: { mono: 1, contrast: 0.3, shadows: -0.1, highlights: -0.05, grain: 0.3, vignette: 0.15, hsl: hsl({ 5: [0, 0, -0.15] }) },
  },
  {
    id: 'sony-cinetone', cat: 'camera', vi: 'Sony S-Cinetone', en: 'Sony S-Cinetone',
    p: {
      contrast: 0.08, saturation: -0.05, vibrance: 0.15, highlights: -0.22, shadows: 0.1, temperature: 0.05, fade: 0.06,
      hsl: hsl({ 1: [0, 0.08, 0.08], 0: [0, 0.05, 0.03] }),
    },
  },
  {
    id: 'canon-warm', cat: 'camera', vi: 'Canon ấm da', en: 'Canon Warm Skin',
    p: {
      temperature: 0.18, tint: 0.02, saturation: 0.1, contrast: 0.06, exposure: 0.05, highlights: -0.1,
      hsl: hsl({ 0: [0, 0.12, 0.05], 1: [-0.05, 0.12, 0.08], 5: [0, 0.08, 0] }),
    },
  },
  {
    id: 'hasselblad', cat: 'camera', vi: 'Hasselblad Natural', en: 'Hasselblad Natural',
    p: {
      contrast: 0.1, saturation: -0.02, highlights: -0.18, shadows: 0.12, vibrance: 0.1, temperature: 0.02,
      hsl: hsl({ 3: [0, -0.05, 0], 1: [0, 0.05, 0.04] }),
    },
  },
  {
    id: 'nikon-warm', cat: 'camera', vi: 'Nikon vàng ấm', en: 'Nikon Warm',
    p: {
      temperature: 0.22, tint: 0.04, contrast: 0.12, saturation: 0.08,
      highlightColor: '#ffd37a', highlightAmt: 0.18, hsl: hsl({ 2: [0.05, 0.15, 0.03] }),
    },
  },
  {
    id: 'ricoh-gr', cat: 'camera', vi: 'Ricoh GR Positive', en: 'Ricoh GR Positive',
    p: {
      contrast: 0.35, saturation: 0.2, shadows: -0.15, highlights: -0.05, grain: 0.15, vignette: 0.1, temperature: -0.03,
      hsl: hsl({ 5: [0, 0.2, -0.1], 0: [0, 0.1, -0.05] }),
    },
  },
  {
    id: 'contax-t2', cat: 'camera', vi: 'Contax T2', en: 'Contax T2',
    p: {
      temperature: 0.12, contrast: 0.18, saturation: 0.05, fade: 0.1, vignette: 0.28, grain: 0.18, shadows: -0.08,
      shadowColor: '#2c4a3a', shadowAmt: 0.18, highlightColor: '#ffcf94', highlightAmt: 0.15,
    },
  },
  {
    id: 'disposable', cat: 'camera', vi: 'Máy ảnh dùng một lần', en: 'Disposable Camera',
    p: {
      exposure: 0.1, contrast: 0.28, saturation: 0.12, temperature: 0.1, tint: -0.06, fade: 0.1, vignette: 0.4, grain: 0.4,
      highlights: 0.12, shadowColor: '#17604f', shadowAmt: 0.2, highlightColor: '#ffd9a0', highlightAmt: 0.15,
    },
  },

  // ----- Thêm phim -----
  {
    id: 'ektar', cat: 'film', vi: 'Ektar 100', en: 'Ektar 100',
    p: { contrast: 0.2, saturation: 0.28, vibrance: 0.1, temperature: 0.06, highlights: -0.08, grain: 0.08, hsl: hsl({ 0: [0, 0.12, 0], 5: [0, 0.1, -0.05] }) },
  },
  {
    id: 'ultramax', cat: 'film', vi: 'Ultramax 400', en: 'Ultramax 400',
    p: {
      temperature: 0.2, contrast: 0.16, saturation: 0.16, fade: 0.1, grain: 0.25, highlights: -0.05,
      shadowColor: '#6a4a2a', shadowAmt: 0.18, highlightColor: '#ffe2a8', highlightAmt: 0.15,
    },
  },
  {
    id: 'agfa-vista', cat: 'film', vi: 'Agfa Vista 200', en: 'Agfa Vista 200',
    p: {
      temperature: 0.1, tint: 0.05, contrast: 0.14, saturation: 0.12, fade: 0.14, grain: 0.22,
      shadowColor: '#5a2a4a', shadowAmt: 0.18, hsl: hsl({ 0: [0, 0.2, 0], 7: [0, 0.1, 0] }),
    },
  },
  {
    id: 'fuji-c200', cat: 'film', vi: 'Fuji C200', en: 'Fuji C200',
    p: {
      temperature: -0.04, tint: -0.06, contrast: 0.1, saturation: 0.1, fade: 0.14, grain: 0.22,
      shadowColor: '#1d5a4a', shadowAmt: 0.2, highlightColor: '#d9f0d0', highlightAmt: 0.12, hsl: hsl({ 3: [0.04, 0.15, 0] }),
    },
  },
  {
    id: 'provia', cat: 'film', vi: 'Provia 100F', en: 'Provia 100F',
    p: { contrast: 0.18, saturation: 0.14, vibrance: 0.1, temperature: -0.03, shadows: -0.08, hsl: hsl({ 5: [0, 0.15, -0.05] }) },
  },
  {
    id: 'lomo-purple', cat: 'film', vi: 'Lomo tím', en: 'Lomo Purple',
    p: {
      contrast: 0.26, saturation: 0.1, tint: 0.14, temperature: -0.08, fade: 0.1, vignette: 0.42, grain: 0.3,
      shadowColor: '#4a2a7a', shadowAmt: 0.3, highlightColor: '#ffd0e8', highlightAmt: 0.15, hsl: hsl({ 3: [0.08, -0.2, 0], 6: [0, 0.2, 0] }),
    },
  },

  // ----- Kiểu máy ảnh số/ứng dụng chụp (lấy cảm hứng từ Dazz, Halide...) -----
  // ----- Lấy cảm hứng từ các kiểu máy của Dazz Cam -----
  {
    id: 'vhs', cat: 'camera', vi: 'Băng VHS', en: 'VHS Tape', stamp: 1,
    p: {
      exposure: 0.06, contrast: 0.2, saturation: -0.18, temperature: -0.06, tint: 0.05, highlights: 0.1, shadows: 0.14, fade: 0.28, grain: 0.5, vignette: 0.3,
      shadowColor: '#14305a', shadowAmt: 0.3, highlightColor: '#ffd9e8', highlightAmt: 0.16,
    },
  },
  {
    id: 'dazz-135', cat: 'camera', vi: '135 ấm vàng', en: '135 Warm',
    p: {
      exposure: 0.06, contrast: 0.18, saturation: 0.12, temperature: 0.16, tint: 0.03, highlights: -0.08, shadows: 0.12, fade: 0.1, grain: 0.3, vignette: 0.22,
      shadowColor: '#5a2a10', shadowAmt: 0.2, highlightColor: '#ffd9a0', highlightAmt: 0.18,
    },
  },
  {
    id: 'dazz-green-disposable', cat: 'camera', vi: 'Dùng một lần xanh lá', en: 'Green Disposable',
    p: {
      exposure: 0.14, contrast: 0.28, saturation: 0.15, temperature: -0.04, tint: -0.18, highlights: 0.12, shadows: -0.1, fade: 0.08, grain: 0.38, vignette: 0.34,
      shadowColor: '#0f3a2a', shadowAmt: 0.28, highlightColor: '#f6f0b8', highlightAmt: 0.16,
    },
  },
  {
    id: 'dazz-slide', cat: 'camera', vi: 'Phim slide', en: 'Slide Film',
    p: {
      exposure: -0.02, contrast: 0.4, saturation: 0.35, vibrance: 0.15, temperature: 0.03, shadows: -0.15, grain: 0.14, vignette: 0.18,
      shadowColor: '#0a2a4a', shadowAmt: 0.18,
    },
  },
  {
    id: 'dazz-toy', cat: 'camera', vi: 'Máy đồ chơi', en: 'Toy Camera',
    p: {
      exposure: 0.1, contrast: 0.36, saturation: 0.3, temperature: 0.08, tint: 0.06, highlights: 0.15, fade: 0.12, grain: 0.34, vignette: 0.6,
      shadowColor: '#3a1050', shadowAmt: 0.22, highlightColor: '#ffe3a8', highlightAmt: 0.2,
    },
  },
  {
    id: 'dazz-instant', cat: 'camera', vi: 'Ảnh lấy liền ấm', en: 'Instant Warm',
    p: {
      exposure: 0.16, contrast: -0.08, saturation: -0.05, temperature: 0.12, tint: 0.05, highlights: -0.14, shadows: 0.22, fade: 0.26, grain: 0.18, vignette: 0.2,
      shadowColor: '#4a3a5a', shadowAmt: 0.2, highlightColor: '#fff0d0', highlightAmt: 0.2,
    },
  },
  {
    id: 'dazz-retro-80s', cat: 'camera', vi: 'Retro thập niên 80', en: 'Retro 80s',
    p: {
      exposure: 0.04, contrast: 0.2, saturation: 0.1, temperature: 0.1, tint: 0.14, highlights: -0.05, shadows: 0.1, fade: 0.2, grain: 0.32, vignette: 0.26,
      shadowColor: '#3a1a4a', shadowAmt: 0.3, highlightColor: '#ffc7a0', highlightAmt: 0.22,
    },
  },
  {
    id: 'dazz-ccd-cool', cat: 'camera', vi: 'CCD xanh lạnh', en: 'CCD Cool',
    p: {
      exposure: 0.1, contrast: 0.24, saturation: 0.1, temperature: -0.16, tint: -0.03, highlights: 0.12, fade: 0.05, grain: 0.2, vignette: 0.12,
      shadowColor: '#10407a', shadowAmt: 0.26, highlightColor: '#e8f4ff', highlightAmt: 0.16,
    },
  },
  {
    id: 'dazz-half-frame', cat: 'camera', vi: 'Nửa khung phim', en: 'Half-frame',
    p: {
      exposure: 0.02, contrast: 0.26, saturation: -0.08, temperature: 0.07, highlights: -0.1, shadows: 0.08, fade: 0.16, grain: 0.46, vignette: 0.3,
      shadowColor: '#2a2418', shadowAmt: 0.22, highlightColor: '#f0e0b8', highlightAmt: 0.15,
    },
  },
  {
    id: 'ccd-2000', cat: 'camera', vi: 'CCD đời 2000', en: 'CCD 2000s',
    p: {
      exposure: 0.08, contrast: 0.22, saturation: 0.2, temperature: -0.06, tint: -0.04, highlights: 0.1, fade: 0.06, grain: 0.22, vignette: 0.15,
      shadowColor: '#1d4a7a', shadowAmt: 0.22, highlightColor: '#fff0c8', highlightAmt: 0.15,
      hsl: hsl({ 5: [0.03, 0.2, 0], 0: [0, 0.12, 0] }),
    },
  },
  {
    id: 'digicam-flash', cat: 'camera', vi: 'Máy số bật đèn flash', en: 'Digicam Flash',
    p: {
      exposure: 0.18, contrast: 0.32, saturation: 0.1, temperature: 0.05, highlights: 0.2, shadows: -0.2, grain: 0.3, vignette: 0.3,
      shadowColor: '#10303a', shadowAmt: 0.25,
    },
  },
  {
    id: 'instax', cat: 'camera', vi: 'Instax mini', en: 'Instax Mini',
    p: {
      exposure: 0.1, contrast: -0.05, saturation: 0.12, temperature: 0.08, tint: 0.06, fade: 0.2, highlights: -0.1, shadows: 0.15, vignette: 0.18, grain: 0.12,
      shadowColor: '#4a3a6a', shadowAmt: 0.15, highlightColor: '#ffe3d0', highlightAmt: 0.2,
      hsl: hsl({ 7: [0, 0.15, 0.05], 3: [0.03, -0.1, 0] }),
    },
  },
  {
    id: 'natural-raw', cat: 'camera', vi: 'Tự nhiên (RAW)', en: 'Natural (RAW)',
    p: { contrast: 0.08, highlights: -0.15, shadows: 0.15, vibrance: 0.12, saturation: -0.03 },
  },
  {
    id: 'rich-contrast', cat: 'camera', vi: 'Tương phản đậm', en: 'Rich Contrast',
    p: { contrast: 0.3, saturation: 0.12, shadows: -0.2, highlights: -0.08, vibrance: 0.1, vignette: 0.12 },
  },
  {
    id: 'mono-soft', cat: 'bw', vi: 'Đen trắng sâu', en: 'Deep Mono',
    p: { mono: 1, contrast: 0.28, shadows: -0.12, highlights: -0.06, grain: 0.28, vignette: 0.2 },
  },
  // ----- Thêm bộ lọc -----
  {
    id: 'cafe', cat: 'aesthetic', vi: 'Cà phê sữa', en: 'Café Latte',
    p: {
      exposure: -0.02, contrast: 0.1, saturation: -0.15, temperature: 0.18, tint: 0.04, shadows: 0.12, fade: 0.18, grain: 0.1, vignette: 0.2,
      shadowColor: '#3a2415', shadowAmt: 0.3, highlightColor: '#f2d2a0', highlightAmt: 0.2,
    },
  },
  {
    id: 'summer', cat: 'aesthetic', vi: 'Nắng hè', en: 'Summer',
    p: { exposure: 0.1, contrast: 0.15, saturation: 0.3, vibrance: 0.2, temperature: 0.1, highlights: -0.05, vignette: 0.1, highlightColor: '#ffe6a0', highlightAmt: 0.12 },
  },
  {
    id: 'winter', cat: 'aesthetic', vi: 'Mùa đông', en: 'Winter',
    p: {
      exposure: 0.08, contrast: 0.08, saturation: -0.25, temperature: -0.22, tint: -0.03, fade: 0.08,
      shadowColor: '#203a5c', shadowAmt: 0.25, highlightColor: '#e8f2ff', highlightAmt: 0.2,
    },
  },
  {
    id: 'peach', cat: 'aesthetic', vi: 'Đào hồng', en: 'Peach',
    p: {
      exposure: 0.12, contrast: -0.08, saturation: -0.04, vibrance: 0.1, temperature: 0.12, tint: 0.1, shadows: 0.15, fade: 0.2,
      shadowColor: '#6a3a4a', shadowAmt: 0.15, highlightColor: '#ffd9c8', highlightAmt: 0.25,
    },
  },
  {
    id: 'sakura', cat: 'aesthetic', vi: 'Hoa anh đào', en: 'Sakura',
    p: {
      exposure: 0.15, contrast: -0.1, saturation: -0.08, temperature: 0.03, tint: 0.16, fade: 0.22,
      shadowColor: '#5a3a5a', shadowAmt: 0.15, highlightColor: '#ffd6e4', highlightAmt: 0.3,
    },
  },
  {
    id: 'golden-hour', cat: 'aesthetic', vi: 'Hoàng hôn vàng', en: 'Golden Hour',
    p: {
      exposure: 0.05, contrast: 0.2, saturation: 0.2, temperature: 0.28, tint: 0.03, highlights: -0.1, grain: 0.12, vignette: 0.2,
      shadowColor: '#40200a', shadowAmt: 0.22, highlightColor: '#ffc070', highlightAmt: 0.3,
    },
  },
  {
    id: 'matcha', cat: 'aesthetic', vi: 'Matcha', en: 'Matcha',
    p: {
      exposure: 0.06, saturation: -0.1, temperature: 0.04, tint: -0.2, fade: 0.18,
      shadowColor: '#1e3a2a', shadowAmt: 0.25, highlightColor: '#e8f0c0', highlightAmt: 0.2,
    },
  },
  {
    id: 'kodachrome', cat: 'camera', vi: 'Kodachrome', en: 'Kodachrome',
    p: {
      contrast: 0.32, saturation: 0.28, temperature: 0.1, tint: 0.03, fade: 0.05, grain: 0.22, vignette: 0.2,
      shadowColor: '#1c1a2a', shadowAmt: 0.15, highlightColor: '#ffe0b0', highlightAmt: 0.15,
      hsl: hsl({ 0: [0, 0.2, 0], 1: [0, 0.1, 0] }),
    },
  },
  {
    id: 'tri-x', cat: 'bw', vi: 'Tri-X hạt thô', en: 'Tri-X Grain',
    p: { mono: 1, contrast: 0.45, exposure: -0.02, shadows: -0.1, fade: 0.06, grain: 0.55, vignette: 0.3 },
  },
  {
    id: 'hp5', cat: 'bw', vi: 'HP5 mềm', en: 'HP5 Soft',
    p: { mono: 1, contrast: 0.15, shadows: 0.1, highlights: -0.05, fade: 0.14, grain: 0.38, vignette: 0.15 },
  },

  // ----- Công thức màu Fujifilm (quy đổi từ thông số máy ảnh sang thông số của app, xấp xỉ) -----
  // Classic Chrome: màu trầm, tương phản vừa. Classic Neg.: tương phản cao, bóng ngả lục lam, sáng ngả ấm.
  // Tone curve H/S: H âm = vùng sáng dịu, S âm = vùng tối nhấc lên. FX Blue: tông xanh dương sâu hơn.
  {
    id: 'fx-coconut-soda', cat: 'fuji', vi: 'Coconut Soda', en: 'Coconut Soda',
    p: { contrast: 0.1, saturation: -0.12, fade: 0.08, tint: -0.04, highlights: -0.14, shadows: 0.14, shadowColor: '#2a4a5a', shadowAmt: 0.15, hsl: BLUE_S },
  },
  {
    id: 'fx-vanilla-parfait', cat: 'fuji', vi: 'Vanilla Parfait', en: 'Vanilla Parfait',
    p: { contrast: 0.12, saturation: -0.16, fade: 0.08, tint: -0.02, highlights: -0.14, highlightColor: '#fff0d0', highlightAmt: 0.1, hsl: BLUE_S },
  },
  {
    id: 'fx-summer-returns', cat: 'fuji', vi: 'Summer Returns', en: 'Summer Returns',
    p: { contrast: 0.14, saturation: -0.06, fade: 0.06, temperature: 0.16, highlights: -0.14, shadows: -0.07, grain: 0.12, hsl: BLUE_S },
  },
  {
    id: 'fx-sanchome-diary', cat: 'fuji', vi: 'Sanchome Diary', en: 'Sanchome Diary',
    p: { contrast: 0.22, saturation: -0.45, fade: 0.1, temperature: -0.03, highlights: -0.14, shadows: 0.14, grain: 0.12 },
  },
  {
    id: 'fx-long-holiday', cat: 'fuji', vi: 'Long Holiday', en: 'Long Holiday',
    p: { contrast: 0.18, saturation: 0.04, fade: 0.08, temperature: 0.04, tint: -0.05, highlights: -0.14, shadows: 0.14, shadowColor: '#1f5a58', shadowAmt: 0.2, highlightColor: '#f0d4a0', highlightAmt: 0.12, grain: 0.12, hsl: BLUE_S },
  },
  {
    id: 'fx-longest-movie', cat: 'fuji', vi: 'Longest Movie', en: 'Longest Movie',
    p: { exposure: -0.05, contrast: 0.12, saturation: -0.12, temperature: 0.12, highlights: -0.14, shadows: -0.04, grain: 0.12, hsl: BLUE_S },
  },
  {
    id: 'fx-sunglasses', cat: 'fuji', vi: 'Sunglasses', en: 'Sunglasses',
    p: { contrast: 0.2, saturation: 0.04, fade: 0.06, temperature: -0.02, tint: -0.03, highlights: -0.14, shadows: 0.14, shadowColor: '#1f5a58', shadowAmt: 0.2, grain: 0.12, hsl: BLUE_S },
  },
  {
    id: 'fx-iced-tea', cat: 'fuji', vi: 'Long Island Iced Tea', en: 'Long Island Iced Tea',
    p: { contrast: 0.1, saturation: -0.06, fade: 0.06, temperature: 0.12, highlights: 0.07, grain: 0.1, hsl: BLUE_W },
  },
  {
    id: 'fx-wizard-of-oz', cat: 'fuji', vi: 'The Wizard of Oz', en: 'The Wizard of Oz',
    p: { contrast: 0.2, saturation: 0.12, fade: 0.08, tint: -0.05, shadowColor: '#1f5a58', shadowAmt: 0.2, highlightColor: '#f0d4a0', highlightAmt: 0.12, grain: 0.1 },
  },
  {
    id: 'fx-night-chapter', cat: 'fuji', vi: 'Chapter Seven of Night', en: 'Chapter Seven of Night',
    p: { contrast: 0.12, saturation: -0.1, highlights: -0.07, shadows: 0.07, vignette: 0.15, grain: 0.12 },
  },
  {
    id: 'fx-daily', cat: 'fuji', vi: 'Phong cách đời thường', en: 'Everyday',
    p: { contrast: 0.18, saturation: 0.2, fade: 0.1, temperature: -0.03, highlights: -0.14, shadowColor: '#1f5a58', shadowAmt: 0.15, grain: 0.35, hsl: BLUE_W },
  },
  {
    id: 'fx-sunset-sea', cat: 'fuji', vi: 'Biển hoàng hôn', en: 'Sunset Sea',
    p: { contrast: 0.08, saturation: 0.2, fade: 0.1, temperature: 0.03, highlights: 0.14, shadows: 0.14, shadowColor: '#2a4a5a', shadowAmt: 0.15, grain: 0.35, hsl: BLUE_S },
  },
  {
    id: 'fx-cinematic', cat: 'fuji', vi: 'Phong cách điện ảnh', en: 'Cinematic',
    p: { contrast: 0.2, saturation: 0.05, fade: 0.08, highlights: -0.14, shadows: 0.07, shadowColor: '#1f5a58', shadowAmt: 0.2, vignette: 0.1, grain: 0.35, hsl: BLUE_S },
  },
  {
    id: 'fx-kodak', cat: 'fuji', vi: 'Phim Kodak', en: 'Kodak-style',
    p: { contrast: 0.14, saturation: -0.06, fade: 0.05, temperature: 0.02, highlights: -0.07, shadows: -0.07, highlightColor: '#ffe0b0', highlightAmt: 0.15, hsl: BLUE_W },
  },
  {
    id: 'fx-film-look', cat: 'fuji', vi: 'Phong cách phim', en: 'Film look',
    p: { contrast: 0.12, saturation: 0.08, fade: 0.08, temperature: -0.1, highlights: 0.14, shadows: 0.14, shadowColor: '#1f5a58', shadowAmt: 0.15, grain: 0.35, hsl: BLUE_S },
  },
  {
    id: 'fx-nostalgia', cat: 'fuji', vi: 'Phong cách hoài cổ', en: 'Nostalgia',
    p: { contrast: 0.1, saturation: -0.12, fade: 0.15, temperature: 0.18, highlights: 0.14, shadows: 0.14, grain: 0.35, hsl: BLUE_S },
  },
  {
    id: 'fx-fresh', cat: 'fuji', vi: 'Phong cách tươi mới', en: 'Fresh',
    p: { contrast: 0.08, saturation: -0.02, fade: 0.06, temperature: 0.04, tint: -0.08, highlights: -0.07, shadows: -0.07, hsl: BLUE_W },
  },
  {
    id: 'fx-japanese-romance', cat: 'fuji', vi: 'Japanese Romance', en: 'Japanese Romance',
    p: { contrast: 0.14, saturation: 0.02, fade: 0.06, temperature: -0.04, highlights: -0.1, shadows: -0.17, hsl: BLUE_S },
  },
  {
    id: 'fx-hong-kong', cat: 'fuji', vi: 'Roto Hong Kong', en: 'Roto Hong Kong',
    p: { contrast: 0.22, saturation: 0.08, fade: 0.06, temperature: 0.08, highlights: 0.07, shadows: -0.14, shadowColor: '#1f5a58', shadowAmt: 0.2, highlightColor: '#f0d4a0', highlightAmt: 0.1, hsl: BLUE_S },
  },
  {
    id: 'fx-gorgeous-streets', cat: 'fuji', vi: 'Gorgeous Streets', en: 'Gorgeous Streets',
    p: { contrast: 0.18, saturation: 0.12, fade: 0.06, temperature: -0.1, highlights: -0.07, shadows: 0.1, shadowColor: '#1f5a58', shadowAmt: 0.2, hsl: hsl({ 3: [0, 0.12, 0], 5: [0, 0.08, -0.05] }) },
  },
];

/** Gộp preset (một phần thông số) lên giá trị mặc định thành Params đầy đủ. */
export function presetToParams(p: Partial<Params>): Params {
  const out = cloneParams(DEFAULTS);
  return { ...out, ...p, hsl: p.hsl ? [...p.hsl] : out.hsl };
}
