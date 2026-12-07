// Hình nền chill: tranh vector 2.5D hoàng hôn pastel, vẽ hoàn toàn bằng code (SVG + Canvas), không dùng ảnh hay video.
// Các lớp từ xa đến gần: bầu trời, mặt trời + tia sáng, mây, núi, rừng thông xa, đồi và rừng giữa, hồ nước
// (gợn sóng, vệt phản chiếu), sương, hạt sáng bay, thông tiền cảnh. Thị sai chỉ rất nhẹ.
// Mọi thông số chỉnh được nằm ở CONFIG ngay dưới đây.
import { t } from './i18n';

const CONFIG = {
  speed: 1, // nhân tốc độ mọi chuyển động (0 = đứng yên)
  particles: 38, // số hạt sáng
  fogOpacity: 0.2, // độ đậm của sương
  sunGlow: 1, // độ mạnh quầng sáng mặt trời
  parallax: 1, // độ mạnh thị sai (0 = tắt)
};

const TAU = Math.PI * 2;

// Âm thanh nền êm: gió và sóng nước nhẹ, tạo bằng nhiễu lọc thấp, đổi âm lượng chậm theo nhịp sóng.
// Mặc định tắt; trạng thái bật/tắt được nhớ lại.
const SOUND_KEY = 'pl.chillSound';
function startAmbient(): () => void {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ac = new AC();
  const len = ac.sampleRate * 6;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  // nối đầu-cuối cho liền mạch
  const fade = 4000;
  for (let i = 0; i < fade; i++) { const k = i / fade; d[len - fade + i] = d[len - fade + i] * (1 - k) + d[i] * k; }
  const layer = (freq: number, gain: number, lfoHz: number, lfoAmt: number): GainNode => {
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopEnd = (len - fade) / ac.sampleRate;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = freq;
    const g = ac.createGain();
    g.gain.value = gain;
    const lfo = ac.createOscillator();
    lfo.frequency.value = lfoHz;
    const la = ac.createGain();
    la.gain.value = lfoAmt;
    lfo.connect(la).connect(g.gain);
    src.connect(lp).connect(g).connect(ac.destination);
    src.start(Math.random() * 3);
    lfo.start();
    return g;
  };
  layer(420, 0.1, 0.125, 0.05); // sóng, nhịp 8 giây
  layer(900, 0.04, 0.07, 0.025); // gió
  void ac.resume();
  return () => { void ac.close(); };
}
let open = false;


// ---------- Hình học (đơn vị: khung 900 x 1600, cao khớp màn hình, hai bên mở rộng) ----------
const NS = 'http://www.w3.org/2000/svg';
const WX0 = -900; // thế giới rộng hơn khung để màn hình ngang vẫn đầy
const WX1 = 1800;
const HZ = 1060; // đường chân trời / mặt hồ
const SUN = { x: 630, y: 410, r: 58 };

const hash = (n: number): number => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const f1 = (n: number): string => (Math.round(n * 10) / 10).toString();

/** Đường viền một cây thông: các tầng cành rủ, mép không đều hai bên. */
function pine(x: number, base: number, h: number, tiers: number, seed: number): string {
  const w = h * 0.21;
  const step = (h * 0.93) / tiers;
  const tl: number[] = [];
  const tr: number[] = [];
  for (let k = 0; k < tiers; k++) {
    const ww = w * (0.3 + 0.85 * ((k + 1) / tiers));
    tl.push(ww * (0.82 + 0.36 * hash(seed + k * 3.1)));
    tr.push(ww * (0.82 + 0.36 * hash(seed + k * 3.1 + 70)));
  }
  const yk = (k: number): number => base - h + step * (k + 1) + h * 0.02;
  let d = `M${f1(x)},${f1(base - h)}`;
  for (let k = 0; k < tiers; k++) {
    const y = yk(k);
    const px = k === 0 ? x : x - tl[k - 1] * 0.4;
    const py = k === 0 ? base - h : yk(k - 1) - step * 0.14;
    d += `Q${f1(px - tl[k] * 0.1)},${f1(py + (y - py) * 0.55)} ${f1(x - tl[k])},${f1(y)}L${f1(x - tl[k] * 0.4)},${f1(y - step * 0.14)}`;
  }
  const ty = yk(tiers - 1) - step * 0.1;
  d += `L${f1(x - w * 0.09)},${f1(ty)}L${f1(x - w * 0.09)},${f1(base)}L${f1(x + w * 0.09)},${f1(base)}L${f1(x + w * 0.09)},${f1(ty)}`;
  for (let k = tiers - 1; k >= 0; k--) {
    const y = yk(k);
    d += `L${f1(x + tr[k] * 0.4)},${f1(y - step * 0.14)}L${f1(x + tr[k])},${f1(y)}`;
    const nx = k === 0 ? x : x + tr[k - 1] * 0.4;
    const ny = k === 0 ? base - h : yk(k - 1) - step * 0.14;
    d += `Q${f1(nx + tr[k] * 0.1)},${f1(ny + (y - ny) * 0.55)} ${f1(nx)},${f1(ny)}`;
  }
  return d + 'Z';
}

/** Sống núi / đồi: đỉnh nhọn kiểu 1-|sin| trộn sóng mượt. Trả về hàm cao độ. */
const ridgeFn = (base: number, amp: number, f: number, ph: number) => (x: number): number => {
  const p = (x / 900) * Math.PI * f + ph;
  const v = 0.55 * (1 - Math.abs(Math.sin(p))) + 0.3 * (0.5 + 0.5 * Math.sin(p * 2.7 + 1.3)) + 0.15 * (0.5 + 0.5 * Math.sin(p * 6.1));
  return base - amp * v;
};
const ridgePath = (fn: (x: number) => number, bottom: number): string => {
  let d = `M${WX0},${bottom}`;
  for (let x = WX0; x <= WX1; x += 18) d += `L${x},${f1(fn(x))}`;
  return d + `L${WX1},${bottom}Z`;
};
/** Hàng thông dọc theo một sống đồi: nhỏ, lặp lại, cao thấp khác nhau. */
const forestOn = (fn: (x: number) => number, gap: number, hMin: number, hMax: number, tiers: number, seed: number, sink: number): string => {
  let d = '';
  for (let x = WX0; x <= WX1; x += gap) {
    const j = Math.round(x / gap) + seed;
    const xx = x + (hash(j) - 0.5) * gap * 0.7;
    const h = hMin + (hMax - hMin) * hash(j + 11);
    d += pine(xx, fn(xx) + h * sink, h, tiers, j);
  }
  return d;
};
/** Đám mây dẹt kiểu vector: đáy phẳng, vài mảng tròn phía trên. */
const cloudPath = (w: number, h: number): string => {
  const r1 = h * 0.62;
  const r2 = h * 0.85;
  const r3 = h * 0.55;
  const x1 = -w * 0.28;
  const x2 = w * 0.02;
  const x3 = w * 0.3;
  return `M${-w / 2},0 L${-w / 2},${-h * 0.15} A${h * 0.3},${h * 0.3} 0 0 1 ${x1 - r1 * 0.7},${-h * 0.4} A${r1},${r1} 0 0 1 ${x1 + r1 * 0.5},${-r1 - h * 0.1} A${r2},${r2} 0 0 1 ${x2 + r2 * 0.9},${-r2 * 0.75} A${r3},${r3} 0 0 1 ${x3 + r3 * 0.9},${-h * 0.2} A${h * 0.25},${h * 0.25} 0 0 1 ${w / 2},${-h * 0.1} L${w / 2},0 Z`;
};

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  parent?.append(e);
  return e;
}
function grad(defs: Element, id: string, kind: 'linear' | 'radial', attrs: Record<string, string | number>, stops: [number, string, number?][]): void {
  const g = el(kind === 'linear' ? 'linearGradient' : 'radialGradient', { id, ...attrs }, defs);
  for (const [o, c, a] of stops) el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a ?? 1 }, g);
}

// ---------- Sprite cho canvas (vẽ một lần, tái sử dụng: rẻ, không dùng filter blur) ----------
function sprite(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d')!);
  return c;
}
const fogSprite = (): HTMLCanvasElement => sprite(256, 64, (c) => {
  c.translate(128, 32);
  c.scale(1, 0.25);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,236,222,1)');
  g.addColorStop(0.6, 'rgba(255,236,222,0.35)');
  g.addColorStop(1, 'rgba(255,236,222,0)');
  c.fillStyle = g;
  c.fillRect(-128, -128, 256, 256);
});
const glowSprite = (): HTMLCanvasElement => sprite(48, 48, (c) => {
  const g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, 'rgba(255,248,226,1)');
  g.addColorStop(0.3, 'rgba(255,238,200,0.5)');
  g.addColorStop(1, 'rgba(255,230,190,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 48, 48);
});

export function openChill(): void {
  if (open) return;
  open = true;
  const root = document.createElement('div');
  root.id = 'chill';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', t('chill'));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ----- SVG phía sau: trời → rừng giữa + mặt hồ nền + phản chiếu -----
  const back = el('svg', { preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const front = el('svg', { preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const defs = el('defs', {}, back);
  grad(defs, 'sky', 'linear', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#f9eed6'], [0.5, '#f7d9b0'], [1, '#f2a98a']]);
  grad(defs, 'sunglow', 'radial', { cx: 0.5, cy: 0.5, r: 0.5 }, [[0, '#fff3cf', 0.95], [0.25, '#ffe3a8', 0.5], [1, '#ffd9a0', 0]]);
  grad(defs, 'ray', 'linear', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#fff0c4', 0.55], [1, '#fff0c4', 0]]);
  grad(defs, 'cloud', 'linear', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#fff4e4', 0.95], [1, '#f6c6ae', 0.9]]);
  grad(defs, 'lake', 'linear', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#f0b898'], [0.35, '#d99f8f'], [1, '#9d6c77']]);
  grad(defs, 'm0', 'linear', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#e6a98d'], [1, '#efb299']]);
  grad(defs, 'm1', 'linear', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#cf8e7c'], [1, '#e09f8d']]);
  grad(defs, 'h0', 'linear', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#b5736f'], [1, '#d08f83']]);
  grad(defs, 'h1', 'linear', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#97595f'], [1, '#b87a74']]);
  grad(defs, 'fg', 'linear', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#86556a'], [1, '#4b3042']]);

  el('rect', { x: WX0 - 200, y: -100, width: WX1 - WX0 + 400, height: HZ + 140, fill: 'url(#sky)' }, back);

  const gSun = el('g', {}, back);
  const glow = el('circle', { cx: SUN.x, cy: SUN.y, r: 330, fill: 'url(#sunglow)' }, gSun);
  const rays = Array.from({ length: 6 }, (_, k) => {
    const ang = Math.PI / 2 + (k - 2.5) * 0.2;
    const len = 1100;
    const hw = 0.045;
    const pts = [[SUN.x, SUN.y], [SUN.x + Math.cos(ang - hw) * len, SUN.y + Math.sin(ang - hw) * len], [SUN.x + Math.cos(ang + hw) * len, SUN.y + Math.sin(ang + hw) * len]];
    const p = el('polygon', { points: pts.map((q) => q.join(',')).join(' '), fill: 'url(#ray)' }, gSun);
    p.setAttribute('style', `transform-origin:${SUN.x}px ${SUN.y}px`);
    return p;
  });
  el('circle', { cx: SUN.x, cy: SUN.y, r: SUN.r, fill: '#fff6de' }, gSun);

  // mây trôi theo các hướng khác nhau, tự nối vòng
  const clouds = [
    { y: 250, w: 360, h: 70, v: 9, x: -200, o: 0.75 },
    { y: 560, w: 440, h: 80, v: -6, x: 500, o: 0.7 },
    { y: 700, w: 320, h: 56, v: 12, x: 100, o: 0.6 },
    { y: 120, w: 300, h: 50, v: -8, x: 800, o: 0.55 },
    { y: 860, w: 380, h: 52, v: 5, x: 1200, o: 0.5 },
  ].map((c) => {
    const g = el('g', { opacity: c.o }, back);
    el('path', { d: cloudPath(c.w, c.h), fill: 'url(#cloud)' }, g);
    return { ...c, g };
  });

  // núi xa → gần
  const gM0 = el('g', {}, back);
  const m0 = ridgeFn(HZ - 4, 250, 1.1, 0.6);
  el('path', { d: ridgePath(m0, HZ + 4), fill: 'url(#m0)' }, gM0);
  const gM1 = el('g', {}, back);
  const m1 = ridgeFn(HZ - 4, 165, 1.8, 2.6);
  el('path', { d: ridgePath(m1, HZ + 4), fill: 'url(#m1)' }, gM1);
  // rừng thông xa: nhỏ, nhạt, lặp lại
  const gFar = el('g', {}, back);
  el('path', { d: forestOn(ridgeFn(HZ - 8, 70, 3.1, 1.1), 15, 26, 44, 4, 100, 0.5) + `M${WX0},${HZ}L${WX1},${HZ}L${WX1},${HZ - 30}L${WX0},${HZ - 30}Z`, fill: '#c07d6e' }, gFar);
  // đồi + rừng giữa, hai lớp chồng nhau
  const gH0 = el('g', {}, back);
  const h0 = ridgeFn(HZ + 2, 120, 1.5, 4.1);
  el('path', { d: ridgePath(h0, HZ + 4), fill: 'url(#h0)' }, gH0);
  el('path', { d: forestOn(h0, 24, 54, 96, 6, 200, 0.45), fill: '#9f6466' }, gH0);
  const gH1 = el('g', {}, back);
  const h1 = ridgeFn(HZ + 6, 86, 2.1, 0.9);
  el('path', { d: ridgePath(h1, HZ + 6), fill: 'url(#h1)' }, gH1);
  el('path', { d: forestOn(h1, 30, 70, 124, 7, 300, 0.4), fill: '#855058' }, gH1);

  // mặt hồ nền + phản chiếu mờ của núi và rừng
  el('rect', { x: WX0 - 200, y: HZ, width: WX1 - WX0 + 400, height: 1700 - HZ, fill: 'url(#lake)' }, back);
  const refl = el('g', { opacity: 0.32, transform: `translate(0 ${HZ * 2}) scale(1 -1)` }, back);
  const reflParts = [gM0, gM1, gFar, gH0, gH1].map((src) => {
    const w = el('g', {}, refl);
    for (const ch of Array.from(src.children)) w.append(ch.cloneNode(true));
    return w;
  });
  // chim bay chậm
  const birds = Array.from({ length: 3 }, (_, i) => {
    const g = el('g', {}, back);
    const p = el('path', { d: 'M-12,0 Q-6,-9 0,0 Q6,-9 12,0', fill: 'none', stroke: '#8a5a62', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, g);
    return { g, p, x: -100 + i * 500, y: 330 + i * 60, v: 16 + i * 3, ph: i * 2, s: 1 - i * 0.12 };
  });

  // ----- SVG phía trước: thông tiền cảnh hai bên, sẫm, lớn -----
  const fdefs = el('defs', {}, front);
  grad(fdefs, 'fg', 'linear', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#8a586c'], [1, '#4b3042']]);
  let dl = '';
  let dr = '';
  for (let i = 0; i < 5; i++) dl += pine(-40 + i * 78 + hash(i) * 30, 1640 - hash(i + 5) * 60 + i * 6, 700 - i * 80 + hash(i + 2) * 50, 11, 400 + i);
  for (let i = 0; i < 6; i++) dr += pine(960 - i * 70 - hash(i + 9) * 30, 1640 - hash(i + 7) * 50 + i * 4, 560 - i * 50 + hash(i + 4) * 50, 10, 500 + i);
  const gFgL = el('g', {}, front);
  el('path', { d: dl, fill: 'url(#fg)' }, gFgL);
  const gFgR = el('g', {}, front);
  el('path', { d: dr, fill: 'url(#fg)' }, gFgR);
  const gShore = el('g', {}, front);
  el('path', { d: `M${WX0},1700 L${WX0},1575 Q-120,1545 80,1560 Q260,1575 340,1700Z M${WX1},1700 L${WX1},1590 Q1100,1560 930,1580 Q790,1600 700,1700Z`, fill: '#3f2a3a' }, gShore);

  // ----- Canvas giữa: sóng hồ, phản chiếu mặt trời, sương, hạt sáng -----
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d')!;
  const fog = fogSprite();
  const glowSp = glowSprite();

  const hint = document.createElement('p');
  hint.className = 'chill-hint';
  hint.textContent = t('chillHint');

  // ----- Nút điều khiển: tạm dừng và âm thanh -----
  const ctl = document.createElement('div');
  ctl.className = 'chill-ctl';
  const mkBtn = (label: string, html: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chill-snd';
    b.setAttribute('aria-label', label);
    b.innerHTML = html;
    b.addEventListener('click', (e) => e.stopPropagation());
    ctl.append(b);
    return b;
  };
  const icon = (p: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  let paused = reduce;
  const pauseBtn = mkBtn(t('chillPause'), '');
  const showPause = (): void => { pauseBtn.innerHTML = icon(paused ? '<path d="M8 5l11 7-11 7z"/>' : '<path d="M8 5v14M16 5v14"/>'); pauseBtn.classList.toggle('on', paused); };
  showPause();
  const sndBtn = mkBtn(t('chillSound'), '');
  const sndIcon = (on: boolean): string => icon(`<path d="M4 9v6h4l5 4V5L8 9z"/>${on ? '<path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}`);
  let stopSnd: (() => void) | null = null;
  const setSound = (on: boolean): void => {
    sndBtn.innerHTML = sndIcon(on);
    sndBtn.classList.toggle('on', on);
    stopSnd?.();
    stopSnd = null;
    if (on) { try { stopSnd = startAmbient(); } catch { sndBtn.innerHTML = sndIcon(false); } }
    try { localStorage.setItem(SOUND_KEY, on ? '1' : '0'); } catch { /* bỏ qua */ }
  };
  sndBtn.addEventListener('click', () => setSound(!stopSnd));
  sndBtn.innerHTML = sndIcon(false);
  try { if (localStorage.getItem(SOUND_KEY) === '1') setSound(true); } catch { /* bỏ qua */ }

  root.append(back, cv, front, hint, ctl);
  document.body.append(root);

  // ----- Kích thước: cao khớp màn hình; khung 900 rộng ở giữa, hai bên mở rộng bằng thế giới -----
  let W = 0;
  let H = 0;
  let dpr = 1;
  let S = 1;
  let OX = 0;
  const resize = (): void => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.width = Math.round(root.clientWidth * dpr);
    H = cv.height = Math.round(root.clientHeight * dpr);
    S = H / 1600;
    OX = (W - 900 * S) / 2;
    const vb = `${f1(-OX / S)} 0 ${f1(W / S)} 1600`;
    back.setAttribute('viewBox', vb);
    front.setAttribute('viewBox', vb);
  };
  resize();
  addEventListener('resize', resize);

  // ----- Trạng thái chuyển động -----
  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
  const motes = Array.from({ length: CONFIG.particles }, () => ({ x: rnd(WX0 * 0.3, WX1 * 0.55), y: rnd(300, 1650), vy: rnd(8, 22), sw: rnd(8, 26), ph: rnd(0, TAU), sp: rnd(0.2, 0.6), r: rnd(3, 9), life: Math.random() }));
  const mists = [
    { y: 985, w: 1100, a: 1.0, v: 9, o: 0.0 },
    { y: 1040, w: 1300, a: 0.9, v: -7, o: 0.4 },
    { y: 900, w: 900, a: 0.7, v: 6, o: 0.7 },
    { y: 1130, w: 1200, a: 0.8, v: -5, o: 0.2 },
    { y: 1240, w: 1000, a: 0.55, v: 8, o: 0.6 },
  ];
  let px = 0;
  let py = 0;
  let tx = 0;
  let ty = 0;
  const onMove = (e: PointerEvent): void => {
    const r = root.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  };
  const onTilt = (e: DeviceOrientationEvent): void => {
    if (e.gamma == null || e.beta == null) return;
    tx = Math.max(-1, Math.min(1, e.gamma / 30));
    ty = Math.max(-1, Math.min(1, (e.beta - 50) / 30));
  };
  root.addEventListener('pointermove', onMove);
  addEventListener('deviceorientation', onTilt);

  const tr = (g: Element, x: number, y: number): void => g.setAttribute('transform', `translate(${f1(x)} ${f1(y)})`);
  const wrap = (v: number, a: number, b: number): number => a + ((((v - a) % (b - a)) + (b - a)) % (b - a));

  let time = 0;
  const draw = (dt: number): void => {
    const sp = reduce ? 0 : CONFIG.speed;
    time += dt * sp;
    const k = Math.min(1, dt * 2.5);
    px += (tx - px) * k;
    py += (ty - py) * k;
    const par = reduce ? 0 : CONFIG.parallax;
    // thị sai: biên độ nhỏ (tối đa ~20 đơn vị ở lớp gần nhất), mỗi lớp một hệ số theo độ sâu
    const sx = (d: number): number => px * 10 * par * d;
    const sy = (d: number): number => py * 4 * par * d;

    // mặt trời: đứng yên, quầng thở; tia sáng đổi độ mờ nhẹ
    const breath = 0.5 + 0.5 * Math.sin(time * 0.6);
    glow.setAttribute('opacity', f1(Math.min(1, 0.55 + 0.4 * breath * CONFIG.sunGlow)));
    glow.setAttribute('r', f1(300 + 36 * breath * CONFIG.sunGlow));
    rays.forEach((r, i) => r.setAttribute('opacity', f1(0.35 + 0.35 * (0.5 + 0.5 * Math.sin(time * 0.45 + i * 1.3)))));
    tr(gSun, sx(0.1), sy(0.1));

    // mây: trôi ngang nhiều hướng, nối vòng liền mạch
    for (const c of clouds) {
      const x = wrap(c.x + time * c.v, WX0 - 300, WX1 + 300);
      c.g.setAttribute('transform', `translate(${f1(x + sx(0.2))} ${f1(c.y + sy(0.2))})`);
    }
    // núi và rừng: thị sai khác nhau theo độ sâu
    const layers: [SVGElement, number][] = [[gM0, 0.25], [gM1, 0.4], [gFar, 0.55], [gH0, 0.8], [gH1, 1.1]];
    layers.forEach(([g, d], i) => {
      tr(g, sx(d), sy(d));
      tr(reflParts[i], sx(d), -sy(d));
    });
    // chim
    for (const b of birds) {
      b.x = wrap(b.x + dt * sp * b.v, -150, 1050);
      const fl = Math.sin(time * 4 + b.ph);
      b.g.setAttribute('transform', `translate(${f1(b.x + sx(0.3))} ${f1(b.y + Math.sin(time * 0.5 + b.ph) * 10)}) scale(${b.s} ${f1(b.s * (0.7 + 0.5 * fl))})`);
    }
    tr(gFgL, sx(2.2), sy(1.6));
    tr(gFgR, sx(2.6), sy(1.6));
    tr(gShore, sx(2.4), sy(1.8));

    // ----- Canvas (tọa độ khung 900x1600) -----
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.setTransform(S, 0, 0, S, OX, 0);
    const x0 = -OX / S;
    const x1 = (W - OX) / S;

    // sóng hồ: các đường ngang uốn sin, xa nhỏ mảnh, gần to đậm
    ctx.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
      const u = (i + 0.5) / 24;
      const y = HZ + 14 + Math.pow(u, 1.5) * 470;
      const amp = 0.8 + u * 5;
      const ph = i * 1.9;
      ctx.strokeStyle = `rgba(255,236,214,${0.1 + 0.08 * (0.5 + 0.5 * Math.sin(time * 0.8 + ph))})`;
      ctx.lineWidth = 1.2 + u * 3.2;
      ctx.beginPath();
      for (let x = x0; x <= x1 + 30; x += 30) {
        const yy = y + Math.sin(x * (0.02 - u * 0.008) + time * (0.7 + u * 0.4) + ph) * amp;
        if (x === x0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // phản chiếu mặt trời: các vệt sáng ngang đứt quãng, lung linh
    for (let i = 0; i < 30; i++) {
      const u = (i + 0.5) / 30;
      const y = HZ + 6 + Math.pow(u, 1.35) * 300;
      const w = (30 + u * 160) * (0.55 + 0.45 * hash(i + 3)) * (0.82 + 0.18 * Math.sin(time * 0.9 + i * 2.1));
      const al = (1 - u * 0.75) * (0.28 + 0.32 * (0.5 + 0.5 * Math.sin(time * 1.1 + i * 1.7)));
      const dx = Math.sin(time * 0.5 + i) * (6 + u * 18) + (hash(i + 8) - 0.5) * 30 * u;
      ctx.fillStyle = `rgba(255,243,208,${al})`;
      ctx.fillRect(SUN.x + sx(0.1) + dx - w / 2, y, w, 2.5 + u * 5);
    }
    // sương: các dải mờ trôi ngang qua rừng và hồ
    ctx.globalAlpha = 1;
    for (const m of mists) {
      const x = wrap(m.o * 2000 + time * m.v, WX0 - m.w, WX1 + m.w);
      ctx.globalAlpha = Math.min(1, CONFIG.fogOpacity * m.a);
      ctx.drawImage(fog, x - m.w / 2 + sx(0.9), m.y - m.w * 0.07 + sy(0.9), m.w, m.w * 0.25);
    }
    // hạt sáng: bay lên chậm, quỹ đạo riêng, mờ hiện rồi tan
    for (const p of motes) {
      p.life += dt * sp * 0.045;
      p.y -= dt * sp * p.vy;
      if (p.life >= 1 || p.y < 150) { p.life = 0; p.y = rnd(1350, 1700); p.x = rnd(WX0 * 0.3, WX1 * 0.55); }
      const a = Math.sin(Math.PI * p.life) * (0.45 + 0.35 * Math.sin(time * p.sp * 3 + p.ph));
      ctx.globalAlpha = Math.max(0, a);
      const x = p.x + Math.sin(time * p.sp + p.ph) * p.sw + sx(1.4);
      ctx.drawImage(glowSp, x - p.r * 2, p.y - p.r * 2 + sy(1.4), p.r * 4, p.r * 4);
    }
    ctx.globalAlpha = 1;
  };

  let raf = 0;
  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    draw(paused ? 0 : dt);
    raf = requestAnimationFrame(frame);
  };
  draw(0);
  raf = requestAnimationFrame((n) => { last = n; frame(n); });
  pauseBtn.addEventListener('click', () => { paused = !paused; showPause(); });

  // Giữ màn hình sáng khi đang ngắm (nếu máy cho phép)
  let lock: { release: () => Promise<void> } | null = null;
  const wl = (navigator as Navigator & { wakeLock?: { request: (k: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
  void wl?.request('screen').then((l) => { lock = l; }).catch(() => undefined);

  const close = (): void => {
    open = false;
    stopSnd?.();
    cancelAnimationFrame(raf);
    removeEventListener('resize', resize);
    removeEventListener('deviceorientation', onTilt);
    removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVis);
    void lock?.release().catch(() => undefined);
    root.remove();
  };
  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') close(); };
  const onVis = (): void => {
    if (document.hidden) cancelAnimationFrame(raf);
    else { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVis);
  root.addEventListener('click', close);
}
