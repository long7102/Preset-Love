// Đọc file LUT 3D định dạng .cube và xếp thành texture 2D (rộng N*N, cao N).

export interface LutData {
  size: number;
  data: Uint8Array; // RGBA, rộng size*size, cao size
}

export function parseCube(text: string): LutData {
  let n = 0;
  const vals: number[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const up = line.toUpperCase();
    if (up.startsWith('LUT_1D_SIZE')) throw new Error('unsupported-1d');
    if (up.startsWith('LUT_3D_SIZE')) {
      n = parseInt(line.split(/\s+/)[1], 10);
      continue;
    }
    if (/^[A-Za-z_]/.test(line)) continue; // TITLE, DOMAIN_MIN, DOMAIN_MAX...
    const p = line.split(/\s+/).map(Number);
    if (p.length >= 3 && p.slice(0, 3).every(Number.isFinite)) vals.push(p[0], p[1], p[2]);
  }
  if (!Number.isInteger(n) || n < 2 || n > 65 || vals.length !== n * n * n * 3) throw new Error('bad-cube');

  const W = n * n;
  const data = new Uint8Array(W * n * 4);
  const to8 = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let b = 0; b < n; b++)
    for (let g = 0; g < n; g++)
      for (let r = 0; r < n; r++) {
        const src = ((b * n + g) * n + r) * 3; // trong .cube, R chạy nhanh nhất
        const dst = (g * W + (b * n + r)) * 4;
        data[dst] = to8(vals[src]);
        data[dst + 1] = to8(vals[src + 1]);
        data[dst + 2] = to8(vals[src + 2]);
        data[dst + 3] = 255;
      }
  return { size: n, data };
}
