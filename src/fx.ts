// Khung ảnh, chữ ghi chú, ánh sáng rò và chụp chồng ảnh. Mọi thứ vẽ bằng canvas 2D lên trên ảnh đã lọc.
// Hàm vẽ làm việc theo "đơn vị ảnh" (điểm ảnh của ảnh gốc) nên xem trước và xuất ra dùng chung một đoạn mã.

export type FrameKind = 'none' | 'white' | 'black' | 'polaroid' | 'instax' | 'film';
export const FRAMES: FrameKind[] = ['none', 'white', 'black', 'polaroid', 'instax', 'film'];

export interface FrameSpec {
  kind: FrameKind;
  l: number;
  t: number;
  r: number;
  b: number;
  color: string;
}

export function frameSpec(kind: FrameKind, w: number, h: number): FrameSpec {
  const u = Math.min(w, h);
  const s = (l: number, t: number, r: number, b: number, color: string): FrameSpec => ({ kind, l: l * u, t: t * u, r: r * u, b: b * u, color });
  switch (kind) {
    case 'white': return s(0.045, 0.045, 0.045, 0.045, '#fbfaf6');
    case 'black': return s(0.045, 0.045, 0.045, 0.045, '#0b0b0b');
    case 'polaroid': return s(0.07, 0.07, 0.07, 0.27, '#f3efe4');
    case 'instax': return s(0.05, 0.05, 0.05, 0.2, '#fdfdfb');
    case 'film': return s(0, 0.13, 0, 0.13, '#0d0d0d');
    default: return s(0, 0, 0, 0, '#000');
  }
}

export interface BlendOpts {
  leak: number;
  seed: number;
  second: HTMLCanvasElement | null;
  amt: number;
}

const CAPTION_FONT = '"Archivo Variable", system-ui, sans-serif';
export const fxFontsReady = (): Promise<unknown> => document.fonts.load(`500 24px ${CAPTION_FONT}`);

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Vẽ khung và chữ. ctx đã được co giãn sao cho 1 đơn vị = 1 điểm ảnh gốc; ảnh nằm ở (spec.l, spec.t), kích thước w × h. */
export function drawFrame(ctx: CanvasRenderingContext2D, spec: FrameSpec, w: number, h: number, lines: string[]): void {
  const W = w + spec.l + spec.r;
  const H = h + spec.t + spec.b;
  const u = Math.min(w, h);
  ctx.save();
  if (spec.kind !== 'none') {
    ctx.fillStyle = spec.color;
    ctx.fillRect(0, 0, W, spec.t);
    ctx.fillRect(0, H - spec.b, W, spec.b);
    ctx.fillRect(0, spec.t, spec.l, h);
    ctx.fillRect(W - spec.r, spec.t, spec.r, h);
  }
  if (spec.kind === 'film') {
    const hh = spec.t * 0.38;
    const hw = hh * 1.4;
    const pitch = hw * 2.1;
    ctx.fillStyle = '#e9e2cf';
    for (let x = pitch / 2; x < W; x += pitch) {
      roundRect(ctx, x, (spec.t - hh) / 2, hw, hh, hh * 0.22);
      ctx.fill();
      roundRect(ctx, x, H - spec.b + (spec.b - hh) / 2, hw, hh, hh * 0.22);
      ctx.fill();
    }
  }
  if (lines.length) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const inBand = spec.b >= 0.15 * u;
    if (inBand) {
      const size = Math.min(spec.b * 0.2, u * 0.06);
      ctx.font = `500 ${size}px ${CAPTION_FONT}`;
      ctx.fillStyle = '#2b2722';
      const step = size * 1.45;
      let y = H - spec.b / 2 - ((lines.length - 1) * step) / 2;
      for (const l of lines) { ctx.fillText(l, W / 2, y); y += step; }
    } else {
      const size = u * 0.045;
      ctx.font = `500 ${size}px ${CAPTION_FONT}`;
      ctx.fillStyle = '#fff';
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = size * 0.4;
      const step = size * 1.4;
      let y = spec.t + h - u * 0.045 - (lines.length - 1) * step;
      for (const l of lines) { ctx.fillText(l, spec.l + w / 2, y); y += step; }
    }
  }
  ctx.restore();
}

/** Lớp "screen" gồm ảnh chồng và ánh sáng rò, nền trong suốt. Cộng lên ảnh bằng chế độ trộn screen. */
export function drawBlend(ctx: CanvasRenderingContext2D, w: number, h: number, o: BlendOpts): void {
  ctx.clearRect(0, 0, w, h);
  if (o.second && o.amt > 0) {
    const s = Math.max(w / o.second.width, h / o.second.height);
    const dw = o.second.width * s;
    const dh = o.second.height * s;
    ctx.globalAlpha = o.amt;
    ctx.drawImage(o.second, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ctx.globalAlpha = 1;
  }
  if (o.leak > 0) {
    const a = o.leak;
    const spots: [number, number][] = [[0, 0.3], [1, 0.65], [0.2, 0], [0.8, 1], [0, 1], [1, 0]];
    const [px, py] = spots[o.seed % spots.length];
    const cx = px * w;
    const cy = py * h;
    const R = Math.max(w, h) * 0.9;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, `rgba(255,70,20,${a * 0.95})`);
    g.addColorStop(0.35, `rgba(255,150,40,${a * 0.55})`);
    g.addColorStop(0.7, `rgba(255,210,120,${a * 0.16})`);
    g.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // một vệt hồng mảnh chạy chéo từ góc ánh sáng
    const l = ctx.createLinearGradient(cx, cy, w - cx, h - cy);
    l.addColorStop(0, `rgba(255,60,130,${a * 0.3})`);
    l.addColorStop(0.5, 'rgba(255,60,130,0)');
    ctx.fillStyle = l;
    ctx.fillRect(0, 0, w, h);
  }
}

export function loveDays(startIso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startIso);
  if (!m) return null;
  const start = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const d = Math.floor((today - start) / 86_400_000) + 1;
  return d >= 1 ? d : null;
}
