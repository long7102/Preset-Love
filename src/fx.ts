// Khung ảnh, chữ ghi chú và ánh sáng rò. Mọi thứ vẽ bằng canvas 2D lên trên ảnh đã lọc.
// Hàm vẽ làm việc theo "đơn vị ảnh" (điểm ảnh của ảnh gốc) nên xem trước và xuất ra dùng chung một đoạn mã.

export type FrameKind =
  | 'none' | 'white' | 'black' | 'polaroid' | 'instax' | 'film' | 'matte'
  | 'rounded' | 'blush' | 'postage' | 'negative' | 'cinema' | 'booth' | 'reel';
export const FRAMES: FrameKind[] = [
  'none', 'white', 'black', 'polaroid', 'instax', 'matte', 'rounded', 'blush', 'booth', 'reel', 'postage', 'film', 'negative', 'cinema',
];

/** Màu khung photobooth, chọn được bằng chấm màu. */
export const BOOTH_TONES: { bg: string; ink: string }[] = [
  { bg: '#111111', ink: '#f1ede2' },
  { bg: '#3b2b27', ink: '#f1ede2' },
  { bg: '#5e4636', ink: '#f1ede2' },
  { bg: '#a8512f', ink: '#fbf1e6' },
  { bg: '#aaa58f', ink: '#2b2722' },
  { bg: '#faf8f2', ink: '#2b2722' },
  { bg: '#2f4a3a', ink: '#f1ede2' },
  { bg: '#f0c6cf', ink: '#5a2f3a' },
];
/** Phần của FxState mà việc dựng khung cần biết. */
export interface FrameLook { frame: FrameKind; round: boolean; tone: number }
const ROUNDABLE: FrameKind[] = ['white', 'black', 'polaroid', 'instax'];

export type TextStyle = 'bottom' | 'left' | 'right' | 'vertical' | 'center' | 'tilt';
export const TEXT_STYLES: TextStyle[] = ['bottom', 'left', 'right', 'vertical', 'center', 'tilt'];

export interface FrameSpec {
  kind: FrameKind;
  l: number;
  t: number;
  r: number;
  b: number;
  color: string;
  /** màu chữ khi chữ nằm trên khung */
  ink: string;
  /** bo góc của ảnh bên trong khung */
  rad: number;
  /** bo góc mép ngoài của khung (0 = vuông). Bo đồng tâm với ảnh để viền đều, không nhọn ở góc. */
  outer: number;
}

export function frameSpec(look: FrameLook, w: number, h: number): FrameSpec {
  const kind = look.frame;
  const u = Math.min(w, h);
  const s = (l: number, t: number, r: number, b: number, color: string, ink = '#2b2722', rad = 0): FrameSpec => ({
    kind, l: l * u, t: t * u, r: r * u, b: b * u, color, ink, rad: rad * u, outer: rad ? (rad + Math.min(l, t, r)) * u : 0,
  });
  const base = ((): FrameSpec => {
  switch (kind) {
    case 'booth': {
      const tn = BOOTH_TONES[look.tone] ?? BOOTH_TONES[0];
      return s(0.04, 0.04, 0.04, 0.17, tn.bg, tn.ink, 0.022);
    }
    case 'reel': return s(0.1, 0.04, 0.1, 0.15, '#0d0d0d', '#f1ede2', 0.02);
    case 'white': return s(0.045, 0.045, 0.045, 0.045, '#fbfaf6');
    case 'black': return s(0.045, 0.045, 0.045, 0.045, '#0b0b0b', '#f1ede2');
    case 'polaroid': return s(0.07, 0.07, 0.07, 0.27, '#f3efe4');
    case 'instax': return s(0.05, 0.05, 0.05, 0.2, '#fdfdfb');
    case 'matte': return s(0.11, 0.11, 0.11, 0.11, '#efe9db');
    case 'rounded': return s(0.05, 0.05, 0.05, 0.05, '#0b0b0b', '#f1ede2', 0.07);
    case 'blush': return s(0.06, 0.06, 0.06, 0.2, '#f4cfd6', '#5a2f3a', 0.05);
    case 'postage': return s(0.09, 0.09, 0.09, 0.09, '#fbfaf6');
    case 'film': return s(0, 0.13, 0, 0.13, '#0d0d0d', '#f1ede2');
    case 'negative': return s(0.11, 0.035, 0.11, 0.035, '#2a190d', '#ff9a3c');
    case 'cinema': return s(0, 0.14, 0, 0.17, '#000', '#f1ede2');
    default: return s(0, 0, 0, 0, '#000');
  }
  })();
  if (look.round && !base.rad && ROUNDABLE.includes(kind)) {
    base.rad = 0.05 * u;
    base.outer = base.rad + Math.min(base.l, base.t, base.r);
  }
  return base;
}

export interface BlendOpts {
  leak: number;
  seed: number;
}

const CAPTION_FONT = '"Archivo Variable", system-ui, sans-serif';
// Mỗi kiểu chữ có phông riêng (đều hỗ trợ tiếng Việt có dấu)
export const STYLE_FONT: Record<string, { css: string; italic?: boolean; scale: number }> = {
  bottom: { css: '"Playfair Display", Georgia, serif', italic: true, scale: 1.12 },
  left: { css: '"Patrick Hand", "Archivo Variable", sans-serif', scale: 1.3 },
  right: { css: CAPTION_FONT, scale: 1 },
  vertical: { css: CAPTION_FONT, scale: 1 },
  center: { css: CAPTION_FONT, scale: 1 },
  tilt: { css: '"Dancing Script", "Archivo Variable", cursive', scale: 1.35 },
};
export const fxFontsReady = (): Promise<unknown> =>
  Promise.all([
    document.fonts.load(`500 24px ${CAPTION_FONT}`),
    document.fonts.load('italic 400 24px "Playfair Display"', 'Ăâêôơư'),
    document.fonts.load('400 24px "Patrick Hand"', 'Ăâêôơư'),
    document.fonts.load('700 24px "Dancing Script"', 'Ăâêôơư'),
  ]);

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const k = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

/** "2025-12-01" → "01.12.2025" */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}

function drawText(ctx: CanvasRenderingContext2D, spec: FrameSpec, w: number, h: number, lines: string[], style: TextStyle, at: { x: number; y: number } | null): void {
  const W = w + spec.l + spec.r;
  const H = h + spec.t + spec.b;
  const u = Math.min(w, h);
  const inBand = spec.b >= 0.15 * u;
  // vùng chữ: dải dưới của khung nếu có, không thì nằm trên ảnh
  const area = inBand
    ? { x: 0, y: H - spec.b, w: W, h: spec.b, onPhoto: false }
    : { x: spec.l, y: spec.t, w, h, onPhoto: true };
  const ink = area.onPhoto ? '#fff' : spec.ink;
  ctx.save();
  if (area.onPhoto) {
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = u * 0.016;
  }
  ctx.fillStyle = ink;
  ctx.textBaseline = 'middle';
  const sf = STYLE_FONT[style] ?? STYLE_FONT.bottom;
  const block = (size0: number, weight: number, step0: number, align: CanvasTextAlign, x: number, cy: number): void => {
    const size = size0 * sf.scale;
    const step = step0 * sf.scale;
    ctx.font = `${sf.italic ? 'italic ' : ''}${sf.css === CAPTION_FONT ? weight : sf.css.includes('Dancing') ? 700 : 400} ${size}px ${sf.css}`;
    ctx.textAlign = align;
    let y = cy - ((lines.length - 1) * step) / 2;
    for (const l of lines) { ctx.fillText(l, x, y); y += step; }
  };
  const pad = u * 0.05;
  const bandSize = Math.min(spec.b * 0.2, u * 0.06);

  if (at) {
    // chữ do người dùng đặt: giữa điểm đã kéo tới, giữ phông của kiểu đang chọn
    const cx = at.x * W;
    const cy = at.y * H;
    const onPhoto = cx >= spec.l && cx <= spec.l + w && cy >= spec.t && cy <= spec.t + h;
    ctx.fillStyle = onPhoto ? '#fff' : spec.ink;
    if (onPhoto) {
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = u * 0.016;
    }
    const size = style === 'center' ? u * 0.085 : inBand ? Math.max(bandSize, u * 0.04) : u * 0.05;
    ctx.translate(cx, cy);
    if (style === 'vertical') ctx.rotate(-Math.PI / 2);
    else if (style === 'tilt') ctx.rotate(-0.07);
    block(size, style === 'center' ? 800 : 600, size * 1.4, 'center', 0, 0);
    ctx.restore();
    return;
  }

  switch (style) {
    case 'left': {
      const size = inBand ? bandSize : u * 0.05;
      block(size, 700, size * 1.4, 'left', area.x + pad, inBand ? area.y + area.h / 2 : area.y + area.h - pad - ((lines.length - 1) * size * 1.4) / 2 - size * 0.5);
      break;
    }
    case 'right': {
      const size = u * 0.036;
      ctx.fillStyle = ink;
      block(size, 600, size * 1.45, 'right', spec.l + w - pad, spec.t + pad + size * 0.6 + ((lines.length - 1) * size * 1.45) / 2);
      break;
    }
    case 'vertical': {
      const size = u * 0.034;
      ctx.translate(spec.l + pad * 0.9 + size * 0.6, spec.t + h / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#fff';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = u * 0.016;
      block(size, 500, size * 1.5, 'center', 0, 0);
      break;
    }
    case 'center': {
      const size = u * 0.085;
      ctx.fillStyle = '#fff';
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = u * 0.03;
      block(size, 800, size * 1.15, 'center', spec.l + w / 2, spec.t + h / 2);
      break;
    }
    case 'tilt': {
      const size = inBand ? Math.min(spec.b * 0.26, u * 0.075) : u * 0.065;
      const cx = inBand ? W / 2 : spec.l + w * 0.5;
      const cy = inBand ? area.y + area.h / 2 : spec.t + h - pad * 1.6;
      ctx.translate(cx, cy);
      ctx.rotate(-0.07);
      block(size, 600, size * 1.3, 'center', 0, 0);
      break;
    }
    default: {
      // bottom: giữa, ở dải dưới (hoặc đáy ảnh)
      const size = inBand ? bandSize : u * 0.045;
      const step = size * 1.45;
      const cy = inBand ? area.y + area.h / 2 : area.y + area.h - pad * 0.9 - ((lines.length - 1) * step) / 2 - size * 0.4;
      block(size, 500, step, 'center', area.x + area.w / 2, cy);
    }
  }
  ctx.restore();
}

/** Vẽ khung và chữ. ctx đã co giãn sao cho 1 đơn vị = 1 điểm ảnh gốc; ảnh nằm ở (spec.l, spec.t), kích thước w × h. */
export function drawFrame(ctx: CanvasRenderingContext2D, spec: FrameSpec, w: number, h: number, lines: string[], style: TextStyle, at: { x: number; y: number } | null = null): void {
  const W = w + spec.l + spec.r;
  const H = h + spec.t + spec.b;
  const u = Math.min(w, h);
  ctx.save();
  if (spec.kind !== 'none') {
    // phần khung = hình lớn trừ đi ô ảnh (có thể bo góc)
    ctx.beginPath();
    if (spec.outer) roundRectPath(ctx, 0, 0, W, H, spec.outer);
    else ctx.rect(0, 0, W, H);
    roundRectPath(ctx, spec.l, spec.t, w, h, spec.rad);
    ctx.fillStyle = spec.color;
    ctx.fill('evenodd');
  }
  if (spec.kind === 'film' || spec.kind === 'cinema') {
    if (spec.kind === 'film') {
      const hh = spec.t * 0.38;
      const hw = hh * 1.4;
      const pitch = hw * 2.1;
      ctx.fillStyle = '#e9e2cf';
      for (let x = pitch / 2; x < W; x += pitch) {
        ctx.beginPath(); roundRectPath(ctx, x, (spec.t - hh) / 2, hw, hh, hh * 0.22); ctx.fill();
        ctx.beginPath(); roundRectPath(ctx, x, H - spec.b + (spec.b - hh) / 2, hw, hh, hh * 0.22); ctx.fill();
      }
    }
  }
  if (spec.kind === 'negative' || spec.kind === 'reel') {
    // lỗ xỏ dọc hai bên và số khung màu cam ở mép dưới
    const hw = spec.l * 0.34;
    const hh = hw * 1.5;
    const pitch = hh * 1.9;
    ctx.fillStyle = spec.kind === 'reel' ? '#e9e2cf' : '#e9d8b8';
    for (let y = pitch / 2; y < H; y += pitch) {
      ctx.beginPath(); roundRectPath(ctx, (spec.l - hw) / 2, y, hw, hh, hw * 0.2); ctx.fill();
      ctx.beginPath(); roundRectPath(ctx, W - spec.r + (spec.r - hw) / 2, y, hw, hh, hw * 0.2); ctx.fill();
    }
    if (spec.kind === 'negative') {
    ctx.fillStyle = '#ff9a3c';
    ctx.font = `600 ${spec.b * 0.62}px ui-monospace, monospace`; // taste-skill-ignore
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('▸ 12   ▸ 12A', spec.l, H - spec.b / 2);
    }
  }
  if (spec.kind === 'postage') {
    // mép tem răng cưa: các chấm tối dọc theo viền ngoài
    const r = spec.l * 0.2;
    const pitch = r * 3.2;
    ctx.fillStyle = '#121212';
    for (let x = pitch / 2; x < W; x += pitch) {
      ctx.beginPath(); ctx.arc(x, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, H, r, 0, Math.PI * 2); ctx.fill();
    }
    for (let y = pitch / 2; y < H; y += pitch) {
      ctx.beginPath(); ctx.arc(0, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(W, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (spec.kind === 'matte') {
    // đường kẻ mảnh quanh ảnh, như khung tranh
    ctx.strokeStyle = '#8a7f6a';
    ctx.lineWidth = Math.max(1, u * 0.004);
    const g = spec.l * 0.22;
    ctx.strokeRect(spec.l - g, spec.t - g, w + g * 2, h + g * 2);
  }
  if (lines.length) drawText(ctx, spec, w, h, lines, style, at);
  ctx.restore();
}

/** Lớp "screen" chứa ánh sáng rò, nền trong suốt. Cộng lên ảnh bằng chế độ trộn screen. */
export function drawBlend(ctx: CanvasRenderingContext2D, w: number, h: number, o: BlendOpts): void {
  ctx.clearRect(0, 0, w, h);
  if (o.leak <= 0) return;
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
