// Tạo icon PNG (hình trái tim trên nền gradient) không cần thư viện ngoài.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

const mix = (a, b, t) => a + (b - a) * t;
const inHeart = (x, y) => (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0;

function makePng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const SS = 3; // supersampling
  const A = [255, 122, 168]; // hồng
  const B = [138, 92, 255]; // tím
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      const t = (px + py) / (2 * size);
      let r = mix(A[0], B[0], t), g = mix(A[1], B[1], t), bl = mix(A[2], B[2], t);
      let cover = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const fx = px + (sx + 0.5) / SS;
          const fy = py + (sy + 0.5) / SS;
          const x = (fx - size / 2) / (size * 0.3);
          const y = -(fy - size * 0.53) / (size * 0.3);
          if (inHeart(x, y)) cover++;
        }
      const a = cover / (SS * SS);
      r = mix(r, 255, a); g = mix(g, 255, a); bl = mix(bl, 255, a);
      const o = py * (size * 4 + 1) + 1 + px * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = bl; raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public/icons', { recursive: true });
for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]]) {
  writeFileSync(`public/icons/${name}.png`, makePng(size));
  console.log('wrote', name);
}
