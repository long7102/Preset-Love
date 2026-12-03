// Trích bảng màu chủ đạo của ảnh bằng k-means đơn giản trên ảnh thu nhỏ.

export function toHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

export function extractPalette(src: HTMLCanvasElement, k = 6): string[] {
  const W = 56;
  const H = Math.max(1, Math.round((W * src.height) / src.width));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(src, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;
  const n = W * H;

  const centers: number[][] = [];
  for (let i = 0; i < k; i++) {
    const o = Math.floor(((i + 0.5) * n) / k) * 4;
    centers.push([px[o], px[o + 1], px[o + 2]]);
  }
  const assign = new Int32Array(n);
  for (let iter = 0; iter < 8; iter++) {
    const sum = centers.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < n; i++) {
      const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
      let best = 0, bd = Infinity;
      for (let j = 0; j < k; j++) {
        const d = (r - centers[j][0]) ** 2 + (g - centers[j][1]) ** 2 + (b - centers[j][2]) ** 2;
        if (d < bd) { bd = d; best = j; }
      }
      assign[i] = best;
      sum[best][0] += r; sum[best][1] += g; sum[best][2] += b; sum[best][3]++;
    }
    for (let j = 0; j < k; j++) {
      if (sum[j][3] > 0) centers[j] = [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]];
    }
  }
  const counts = new Array(k).fill(0);
  for (let i = 0; i < n; i++) counts[assign[i]]++;
  return centers
    .map((c2, j) => ({ c: c2, n: counts[j] }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((x) => toHex(x.c[0], x.c[1], x.c[2]));
}
