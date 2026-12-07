// Hình nền chill: một bức tranh có sẵn, giữ nguyên bố cục, chỉ thêm chuyển động rất nhẹ lên trên:
// sao lấp lánh chậm, quầng sáng thở, mây mỏng và sương trôi, tuyết/hạt sáng rơi thưa, mặt hồ gợn khẽ.
// Camera đứng yên: không phóng, không xoay, không lệch; cây và núi không hề nhúc nhích.
// Tranh tối cho các giao diện tối, tranh bình minh cho giao diện sáng (nếu chưa có thì dùng tranh tối).
import { t } from './i18n';

const IMGS = import.meta.glob('./assets/chill-*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urlOf = (k: string): string | undefined => IMGS[`./assets/chill-${k}.webp`];

interface Scene {
  img: string;
  night: boolean;
  lu: number; // vị trí nguồn sáng (tỉ lệ theo ảnh)
  lv: number;
  lake: number; // mép trên mặt hồ
  ru: number; // cột phản chiếu
  light: [number, number, number]; // màu quầng sáng / tia / lấp lánh
  mist: [number, number, number];
  cloud: [number, number, number];
  flake: [number, number, number];
  flakes: number;
}
const NIGHT: Scene = { img: 'night', night: true, lu: 0.7, lv: 0.267, lake: 0.68, ru: 0.69, light: [200, 220, 255], mist: [150, 178, 235], cloud: [170, 195, 240], flake: [235, 242, 255], flakes: 70 };
const DAWN: Scene = { img: 'dawn', night: false, lu: 0.7, lv: 0.255, lake: 0.679, ru: 0.7, light: [255, 226, 160], mist: [255, 214, 200], cloud: [255, 224, 200], flake: [255, 244, 224], flakes: 26 };
const LIGHT_THEMES = ['cream', 'clay', 'azure'];

const pick = (): Scene => {
  const th = document.documentElement.dataset.theme ?? 'dark';
  if (LIGHT_THEMES.includes(th) && urlOf('dawn')) return DAWN;
  return NIGHT;
};

const cache = new Map<string, Promise<HTMLImageElement>>();
const load = (key: string): Promise<HTMLImageElement> => {
  let p = cache.get(key);
  if (!p) {
    const img = new Image();
    img.src = urlOf(key) ?? '';
    p = img.decode().then(() => img);
    cache.set(key, p);
  }
  return p;
};
// Tải sẵn lúc rảnh để lần đầu bấm không phải chờ, và để service worker giữ lại dùng offline
setTimeout(() => { for (const k of ['night', 'dawn']) if (urlOf(k)) void load(k).catch(() => cache.delete(k)); }, 5000);

const TAU = Math.PI * 2;
let open = false;

export function openChill(): void {
  if (open) return;
  open = true;
  const sc = pick();
  const root = document.createElement('div');
  root.id = 'chill';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', t('chill'));
  const cv = document.createElement('canvas');
  const hint = document.createElement('p');
  hint.className = 'chill-hint';
  hint.textContent = t('chillHint');
  root.append(cv, hint);
  document.body.append(root);

  const ctx = cv.getContext('2d')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let S = 1; // tỉ lệ phủ kín (cover) của ảnh
  let OX = 0;
  let OY = 0;
  let img: HTMLImageElement | null = null;
  let bg: HTMLCanvasElement | null = null;
  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
  const mapX = (u: number): number => OX + u * (img?.naturalWidth ?? 1) * S;
  const mapY = (v: number): number => OY + v * (img?.naturalHeight ?? 1) * S;
  const col = (c: [number, number, number], a: number): string => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const OM = TAU / 8; // nhịp cơ bản 8 giây: mọi chuyển động tuần hoàn đều là bội nguyên của nhịp này

  // Sao: tìm các điểm sáng thật trong ảnh để chỉ cho chúng lấp lánh, không thêm sao giả
  interface Star { u: number; v: number; ph: number; k: number; a: number }
  let stars: Star[] = [];
  const findStars = (im: HTMLImageElement): Star[] => {
    const sw = 213;
    const sh = Math.round((sw * im.naturalHeight) / im.naturalWidth);
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(im, 0, 0, sw, sh);
    const d = x.getImageData(0, 0, sw, sh).data;
    const lum = (i: number, j: number): number => { const o = (j * sw + i) * 4; return d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11; };
    const out: Star[] = [];
    for (let j = 2; j < sh * 0.5; j++) {
      for (let i = 2; i < sw - 2; i++) {
        const l = lum(i, j);
        if (l < 150) continue;
        let mx = true;
        for (let dj = -1; dj <= 1 && mx; dj++) for (let di = -1; di <= 1; di++) if ((di || dj) && lum(i + di, j + dj) > l) { mx = false; break; }
        const u = i / sw;
        const v = j / sh;
        if (mx && Math.hypot(u - sc.lu, (v - sc.lv) * 2) > 0.2) out.push({ u, v, ph: rnd(0, TAU), k: 1 + Math.floor(rnd(0, 3)), a: Math.min(1, l / 255) });
      }
    }
    return out.sort(() => Math.random() - 0.5).slice(0, 130);
  };

  const flakes = Array.from({ length: sc.flakes }, () => {
    const z = Math.random();
    return { x: Math.random(), y: Math.random(), z, ph: rnd(0, TAU), sw: rnd(0.004, 0.012) };
  });
  const wisps = [
    { v: sc.lv - 0.02, w: 0.55, a: 0.07, n: 1, o: 0.1 },
    { v: sc.lv + 0.07, w: 0.7, a: 0.06, n: 1, o: 0.55 },
    { v: 0.14, w: 0.6, a: 0.05, n: 1, o: 0.8 },
  ];
  const mists = [
    { v: 0.57, w: 0.9, h: 0.045, a: 0.1, o: 0.0 },
    { v: 0.63, w: 1.1, h: 0.05, a: 0.09, o: 0.45 },
    { v: 0.665, w: 0.8, h: 0.03, a: 0.08, o: 0.8 },
  ];
  const glints = Array.from({ length: 34 }, (_, k) => ({ f: (k + 0.5) / 34, w: rnd(0.4, 1), ph: rnd(0, TAU), k: 1 + (k % 3), dx: rnd(-1, 1) }));

  const draw = (time: number): void => {
    if (!img || !bg) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(bg, 0, 0);
    const ih = img.naturalHeight * S;
    const lx = mapX(sc.lu);
    const ly = mapY(sc.lv);

    // Mặt hồ: dịch ngang từng dải mỏng rất khẽ (chỉ ở vùng nước trống, không đụng cây/bờ)
    const top = mapY(sc.lake);
    const bot = mapY(0.93);
    const strip = Math.max(3, Math.round(3 * dpr));
    for (let y = Math.ceil(top) + strip; y < bot; y += strip) {
      const v = (y - OY) / ih;
      const d = (y - top) / (bot - top);
      const [a, b] = v < 0.78 ? [0.3, 0.76] : v < 0.88 ? [0.42, 0.74] : [0.5, 0.72];
      const x0 = mapX(a);
      const x1 = mapX(b);
      const amp = (0.25 + 1.5 * d) * dpr;
      const dx = amp * (Math.sin(y * 0.05 / dpr + time * OM) * 0.7 + Math.sin(y * 0.13 / dpr - time * OM * 2) * 0.3);
      const fade = Math.min(1, d * 6);
      ctx.drawImage(bg, x0, y, x1 - x0, strip, x0 + dx * fade, y, x1 - x0, strip);
    }

    // Cột phản chiếu của nguồn sáng: các vệt lấp lánh nhỏ, co giãn theo nhịp nước
    ctx.globalCompositeOperation = 'lighter';
    const rx = mapX(sc.ru);
    const rtop = top + 2 * dpr;
    const rbot = mapY(0.9);
    for (const g of glints) {
      const y = rtop + Math.pow(g.f, 1.35) * (rbot - rtop);
      const sw = (0.5 + g.f * 1.6) * g.w * ih * 0.035 * (0.75 + 0.25 * Math.sin(time * OM * g.k + g.ph));
      const al = (1 - g.f * 0.8) * (0.07 + 0.07 * (0.5 + 0.5 * Math.sin(time * OM * g.k + g.ph)));
      ctx.fillStyle = col(sc.light, al);
      ctx.fillRect(rx - sw / 2 + g.dx * 4 * dpr, y, sw, Math.max(1, (0.8 + g.f * 1.6) * dpr));
    }

    // Sương trôi ngang giữa các sườn núi và hàng thông xa
    for (const m of mists) {
      const cw = m.w * W;
      const x = ((((m.o + time / 90) % 1) + 1) % 1) * (W + cw * 2) - cw;
      const y = mapY(m.v);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, (m.h * ih) / (cw * 0.5));
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, cw * 0.5);
      g.addColorStop(0, col(sc.mist, m.a));
      g.addColorStop(1, col(sc.mist, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, cw * 0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Sao lấp lánh nhẹ (biên độ nhỏ, không nháy)
    if (sc.night) {
      for (const s of stars) {
        const tw = 0.5 + 0.5 * Math.sin(time * OM * s.k + s.ph);
        const x = mapX(s.u);
        const y = mapY(s.v);
        const r = (1.6 + 1.6 * tw) * dpr;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
        g.addColorStop(0, `rgba(235,242,255,${0.22 * s.a * tw})`);
        g.addColorStop(1, 'rgba(235,242,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r * 3, 0, TAU);
        ctx.fill();
      }
    }

    // Quầng sáng của trăng/mặt trời thở rất khẽ; tia sáng mờ đi khi mây mỏng lướt qua
    const cloud = 0.5 + 0.5 * Math.sin(time * OM * 1 + 1.2);
    const R = Math.min(W, H) * 0.45;
    const pulse = 0.5 + 0.5 * Math.sin(time * OM);
    let g = ctx.createRadialGradient(lx, ly, 0, lx, ly, R);
    g.addColorStop(0, col(sc.light, 0.07 + 0.05 * pulse));
    g.addColorStop(1, col(sc.light, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, R, 0, TAU);
    ctx.fill();
    for (let k = 0; k < 5; k++) {
      const ang = Math.PI / 2 + (k - 2) * 0.24;
      const len = ih * 0.4;
      const gr = ctx.createLinearGradient(lx, ly, lx + Math.cos(ang) * len, ly + Math.sin(ang) * len);
      gr.addColorStop(0, col(sc.light, (0.03 + 0.03 * (1 - cloud * 0.6)) * (0.75 + 0.25 * Math.sin(time * OM + k))));
      gr.addColorStop(1, col(sc.light, 0));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + Math.cos(ang - 0.04) * len, ly + Math.sin(ang - 0.04) * len);
      ctx.lineTo(lx + Math.cos(ang + 0.04) * len, ly + Math.sin(ang + 0.04) * len);
      ctx.closePath();
      ctx.fill();
    }

    // Mây mỏng trôi chậm (băng qua cả màn hình mất khoảng 100 giây)
    for (const c of wisps) {
      const cw = c.w * W;
      const x = ((((c.o + time / 100) % 1) + 1) % 1) * (W + cw * 2) - cw;
      const y = mapY(c.v);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.1);
      const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, cw * 0.5);
      gg.addColorStop(0, col(sc.cloud, c.a));
      gg.addColorStop(1, col(sc.cloud, 0));
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(0, 0, cw * 0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Tuyết / hạt sáng: thưa, rơi chậm; hạt gần to và nhanh hơn, hạt xa nhỏ và mờ
    ctx.globalCompositeOperation = 'source-over';
    for (const f of flakes) {
      const speed = 0.012 + 0.03 * f.z; // màn hình/giây
      const y = (((f.y + time * speed) % 1) + 1) % 1;
      const x = (f.x + Math.sin(time * 0.3 + f.ph) * f.sw * (0.5 + f.z)) % 1;
      const r = (0.7 + 2.4 * f.z) * dpr;
      const a = (0.25 + 0.55 * f.z) * Math.min(1, y * 8, (1 - y) * 8);
      const gg = ctx.createRadialGradient(x * W, y * H, 0, x * W, y * H, r * 2);
      gg.addColorStop(0, col(sc.flake, a));
      gg.addColorStop(0.45, col(sc.flake, a * 0.5));
      gg.addColorStop(1, col(sc.flake, 0));
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(x * W, y * H, r * 2, 0, TAU);
      ctx.fill();
    }
  };

  const resize = (): void => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.width = Math.round(root.clientWidth * dpr);
    H = cv.height = Math.round(root.clientHeight * dpr);
    if (!img) return;
    S = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    OX = (W - img.naturalWidth * S) / 2;
    OY = (H - img.naturalHeight * S) / 2;
    bg = document.createElement('canvas');
    bg.width = W;
    bg.height = H;
    bg.getContext('2d')!.drawImage(img, OX, OY, img.naturalWidth * S, img.naturalHeight * S);
    if (still) draw(0);
  };
  resize();
  addEventListener('resize', resize);

  let raf = 0;
  let time = 0;
  let last = performance.now();
  const frame = (now: number): void => {
    time += Math.min(0.05, (now - last) / 1000);
    last = now;
    draw(time);
    raf = requestAnimationFrame(frame);
  };
  void load(sc.img).then((im) => {
    if (!open) return;
    img = im;
    stars = sc.night ? findStars(im) : [];
    resize();
    root.classList.add('ready');
    if (still) draw(0);
    else raf = requestAnimationFrame((n) => { last = n; frame(n); });
  }).catch(() => { root.classList.add('ready'); });

  // Giữ màn hình sáng khi đang ngắm (nếu máy cho phép)
  let lock: { release: () => Promise<void> } | null = null;
  const wl = (navigator as Navigator & { wakeLock?: { request: (k: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
  void wl?.request('screen').then((l) => { lock = l; }).catch(() => undefined);

  const close = (): void => {
    open = false;
    cancelAnimationFrame(raf);
    removeEventListener('resize', resize);
    removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVis);
    void lock?.release().catch(() => undefined);
    root.remove();
  };
  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') close(); };
  const onVis = (): void => {
    if (document.hidden) cancelAnimationFrame(raf);
    else if (!still && img) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVis);
  root.addEventListener('click', close);
}
