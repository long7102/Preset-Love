// Dấu ngày giờ in lên ảnh: kiểu băng VHS (trắng, hai dòng) hoặc kiểu ảnh phim (cam, một dòng ở góc).
export const STAMP_MODES = 3; // 0 tắt, 1 VHS, 2 phim

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const p2 = (n: number) => String(n).padStart(2, '0');

export function stampLines(mode: number, d: Date): string[] {
  if (mode === 1) {
    const h12 = d.getHours() % 12 || 12;
    return [`${d.getHours() < 12 ? 'AM' : 'PM'} ${h12}:${p2(d.getMinutes())}`, `${MONTHS[d.getMonth()]}.${p2(d.getDate())} ${d.getFullYear()}`];
  }
  if (mode === 2) return [`'${p2(d.getFullYear() % 100)} ${d.getMonth() + 1} ${d.getDate()}`];
  return [];
}

export const stampReady = (): Promise<unknown> => document.fonts.load('700 24px "Space Mono"'); // taste-skill-ignore

export function drawStamp(ctx: CanvasRenderingContext2D, w: number, h: number, mode: number, d: Date): void {
  const lines = stampLines(mode, d);
  if (!lines.length) return;
  const side = Math.min(w, h);
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  if (mode === 1) {
    const size = side * 0.06;
    ctx.font = `700 ${size}px "Space Mono", monospace`; // taste-skill-ignore
    ctx.fillStyle = '#f6f3ea';
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = size * 0.18;
    ctx.shadowOffsetX = size * 0.05;
    ctx.shadowOffsetY = size * 0.05;
    ctx.textAlign = 'left';
    const x = side * 0.06;
    let y = h - side * 0.06 - (lines.length - 1) * size * 1.2;
    for (const l of lines) { ctx.fillText(l, x, y); y += size * 1.2; }
  } else {
    const size = side * 0.042;
    ctx.font = `700 ${size}px "Space Mono", monospace`; // taste-skill-ignore
    ctx.fillStyle = '#ff8c1a';
    ctx.shadowColor = 'rgba(255,110,0,0.85)';
    ctx.shadowBlur = size * 0.5;
    ctx.textAlign = 'right';
    ctx.fillText(lines[0], w - side * 0.05, h - side * 0.05);
  }
  ctx.restore();
}
