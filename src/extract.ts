// Trích "bộ lọc" từ một ảnh màu mẫu: đo độ sáng, tương phản, độ đậm màu, tông ấm/lạnh, màu vùng tối/sáng, phai màu
// và tối viền của ảnh đó, rồi quy ra các thông số chỉnh màu của app.
// Đây là phép xấp xỉ "gần giống tông màu", không phải khôi phục đúng bộ lọc gốc (điều đó không thể làm ngược được).
import { DEFAULTS, Params, cloneParams } from './params';
import { toHex } from './palette';

const SIDE = 192;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Làm đậm một màu trung bình để dùng làm màu tông (giữ nguyên sắc độ). */
function toneColor(r: number, g: number, b: number): string {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  if (d < 1e-4) return '#808080';
  let h: number;
  if (mx === r) h = ((g - b) / d + 6) % 6;
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  const s = 0.75;
  const v = 0.9;
  const c = v * s;
  const x = c * (1 - Math.abs((h % 2) - 1));
  const m = v - c;
  const [rr, gg, bb] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  return toHex((rr + m) * 255, (gg + m) * 255, (bb + m) * 255);
}

export function extractLook(src: CanvasImageSource, w: number, h: number): Params {
  const s = SIDE / Math.max(w, h);
  const cw = Math.max(8, Math.round(w * s));
  const ch = Math.max(8, Math.round(h * s));
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#808080'; // vùng trong suốt thành xám trung tính, không làm lệch số đo
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(src, 0, 0, cw, ch);
  const px = ctx.getImageData(0, 0, cw, ch).data;
  const n = cw * ch;

  const ys = new Float32Array(n);
  let sumR = 0, sumG = 0, sumB = 0, sumY = 0, sumSat = 0, satN = 0;
  const sh = [0, 0, 0, 0]; // r g b count (vùng tối)
  const hi = [0, 0, 0, 0]; // vùng sáng
  let cY = 0, cN = 0, eY = 0, eN = 0;

  for (let i = 0; i < n; i++) {
    const r = px[i * 4] / 255;
    const g = px[i * 4 + 1] / 255;
    const b = px[i * 4 + 2] / 255;
    const y = luma(r, g, b);
    ys[i] = y;
    sumR += r; sumG += g; sumB += b; sumY += y;
    const mx = Math.max(r, g, b);
    if (y > 0.08 && y < 0.92) { sumSat += (mx - Math.min(r, g, b)) / Math.max(mx, 1e-3); satN++; }
    if (y < 0.3) { sh[0] += r; sh[1] += g; sh[2] += b; sh[3]++; }
    else if (y > 0.7) { hi[0] += r; hi[1] += g; hi[2] += b; hi[3]++; }
    const x = (i % cw) / cw - 0.5;
    const yy = Math.floor(i / cw) / ch - 0.5;
    const rad = Math.hypot(x, yy) * 1.414;
    if (rad < 0.35) { cY += y; cN++; } else if (rad > 0.75) { eY += y; eN++; }
  }

  const meanY = sumY / n;
  const meanR = sumR / n, meanG = sumG / n, meanB = sumB / n;
  const sorted = Float32Array.from(ys).sort();
  const p2 = sorted[Math.floor(n * 0.02)];
  const sdY = Math.sqrt(ys.reduce((a, y) => a + (y - meanY) ** 2, 0) / n);
  const sat = satN ? sumSat / satN : 0;

  const p = cloneParams(DEFAULTS);

  // Chỉ coi là đen trắng khi đủ nhiều điểm ảnh được đo và độ đậm màu thật sự gần 0
  const enough = satN >= n * 0.1;
  if (enough && sat < 0.05) {
    p.mono = 1; // ảnh đen trắng
  } else {
    if (enough) p.saturation = clamp((sat / 0.38 - 1) * 0.7, -0.8, 0.8);
    const warm = (meanR - meanB) / Math.max(meanR + meanB, 1e-3);
    p.temperature = clamp((warm - 0.05) * 3, -0.6, 0.6);
    const gDev = meanG / Math.max((meanR + meanB) / 2, 1e-3) - 1;
    p.tint = clamp(-(gDev - 0.03) / 0.2, -0.5, 0.5);
  }
  // Độ sáng/tương phản của cảnh chỉ ảnh hưởng nhẹ, để bộ lọc không làm tối hay gắt cả ảnh khác
  p.exposure = clamp((meanY - 0.45) * 0.5, -0.2, 0.2);
  p.contrast = clamp((sdY / 0.25 - 1) * 0.4, -0.3, 0.3);
  p.fade = clamp((p2 - 0.015) / 0.12, 0, 1);

  const tone = (acc: number[]): [string, number] | null => {
    if (acc[3] < n * 0.02) return null;
    // Chỉ lấy phần màu lệch so với tông chung của cả ảnh, vì tông chung đã nằm ở độ ấm/lạnh và xanh/hồng
    const ar = acc[0] / acc[3], ag = acc[1] / acc[3], ab = acc[2] / acc[3];
    const y = luma(ar, ag, ab);
    const r = clamp(y + ar - meanR, 0, 1), g = clamp(y + ag - meanG, 0, 1), b = clamp(y + ab - meanB, 0, 1);
    const mx = Math.max(r, g, b);
    const chroma = (mx - Math.min(r, g, b)) / Math.max(mx, 1e-3);
    return [toneColor(r, g, b), clamp(chroma * 1.3, 0, 0.4)];
  };
  const st = tone(sh);
  if (st) { p.shadowColor = st[0]; p.shadowAmt = st[1]; }
  const ht = tone(hi);
  if (ht) { p.highlightColor = ht[0]; p.highlightAmt = ht[1]; }

  if (cN && eN) {
    const c = cY / cN, e = eY / eN;
    p.vignette = clamp(((c - e) / Math.max(c, 0.05)) * 0.45, 0, 0.3);
  }
  return p;
}
