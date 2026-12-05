// Đặt tên cho một màu: chọn tên gần nhất trong danh sách màu quen thuộc (so trong không gian Lab cho hợp mắt người).
const LIST: [string, string, string][] = [
  ['trắng', 'white', '#ffffff'], ['trắng ngà', 'ivory', '#f5efdc'], ['kem', 'cream', '#f0e2b8'], ['be', 'beige', '#d9c3a0'],
  ['xám nhạt', 'light grey', '#c8c8c8'], ['xám', 'grey', '#808080'], ['xám đậm', 'dark grey', '#444444'], ['đen', 'black', '#000000'],
  ['đỏ', 'red', '#e02020'], ['đỏ đậm', 'dark red', '#8b1a1a'], ['đỏ rượu vang', 'wine', '#6d1f2f'], ['đỏ gạch', 'brick red', '#a8452f'],
  ['cam', 'orange', '#f28a1e'], ['san hô', 'coral', '#f0706a'], ['cam đất', 'terracotta', '#c8693c'], ['cam đào', 'peach', '#f7b38c'], ['vàng', 'yellow', '#f4d11a'],
  ['vàng nghệ', 'mustard', '#d5a021'], ['vàng nhạt', 'pale yellow', '#f8eca0'], ['nâu', 'brown', '#7a4a26'], ['nâu nhạt', 'tan', '#b98a5e'],
  ['nâu đậm', 'dark brown', '#3d2412'], ['hồng', 'pink', '#f27aa8'], ['hồng nhạt', 'light pink', '#f9c9d6'], ['hồng đậm', 'hot pink', '#d6307a'],
  ['hồng phấn', 'blush', '#e8b4b0'], ['tím', 'purple', '#7b3fa0'], ['tím nhạt', 'lavender', '#c3b0e0'], ['tím đậm', 'dark purple', '#3f1f5c'],
  ['tím hồng', 'magenta', '#c2288e'], ['xanh lá', 'green', '#2f9e44'], ['xanh lá nhạt', 'light green', '#a8dc9c'], ['xanh lá đậm', 'dark green', '#1d5a2c'],
  ['xanh rêu', 'olive', '#6b7a2f'], ['xanh bạc hà', 'mint', '#a6e3cc'], ['xanh ngọc', 'teal', '#1d8a85'], ['xanh lơ', 'cyan', '#35c3d8'],
  ['xanh dương', 'blue', '#2a63d6'], ['xanh da trời', 'sky blue', '#7fbbe9'], ['xanh dương nhạt', 'light blue', '#bcd9f2'], ['xanh navy', 'navy', '#16264f'],
  ['xanh đen', 'midnight blue', '#0c1a33'], ['xanh xám', 'slate', '#5d7488'],
];

const lin = (v: number): number => {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};
function lab(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = lin((n >> 16) & 255);
  const g = lin((n >> 8) & 255);
  const b = lin(n & 255);
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const LABS = LIST.map((c) => lab(c[2]));

/** Tên màu gần nhất, viết hoa chữ đầu. */
export function colorName(hex: string, vi: boolean): string {
  const [L, a, b] = lab(hex);
  let best = 0;
  let bd = Infinity;
  LABS.forEach((c, i) => {
    const d = (c[0] - L) ** 2 + (c[1] - a) ** 2 + (c[2] - b) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  const name = LIST[best][vi ? 0 : 1];
  return vi ? `Màu ${name}` : name.charAt(0).toUpperCase() + name.slice(1);
}
