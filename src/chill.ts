// Hình nền chill: một phong cảnh chuyển động rất chậm, màu theo giao diện đang dùng.
// Bầu trời chuyển sắc, mặt trăng/mặt trời, mây trôi, các lớp đồi xa gần trượt lệch nhau,
// đom đóm (ban đêm) hoặc hạt bụi sáng (ban ngày), thỉnh thoảng một vì sao băng. Chạm để quay lại.
import { t } from './i18n';

interface Scene {
  night: boolean;
  sky: [string, string, string]; // trên → giữa → chân trời
  glow: string; // quầng sáng ở chân trời
  body: string; // trăng / mặt trời
  hills: [string, string, string, string]; // xa → gần
  mote: string;
  cloud: string;
  aurora?: [string, string, string];
}

const SCENES: Record<string, Scene> = {
  dark: { night: true, sky: ['#04050b', '#0c0f1d', '#2a2110'], glow: '#f2b705', body: '#f6e3a1', hills: ['#1a1a26', '#12121b', '#0b0b12', '#050508'], mote: '#f7d46a', cloud: '#8a86a8', aurora: ['#e8c15a', '#7fd6a4', '#5a8fd6'] },
  midnight: { night: true, sky: ['#040918', '#0e1c3c', '#2f5185'], glow: '#6fa2e8', body: '#e4edff', hills: ['#163058', '#0f2245', '#09162f', '#040b1b'], mote: '#bcd6ff', cloud: '#6f8fc4', aurora: ['#4de3b8', '#6a8cff', '#b58cff'] },
  ember: { night: true, sky: ['#150e0d', '#35190f', '#b9561f'], glow: '#ff8a3d', body: '#ffcf94', hills: ['#44211a', '#2f1713', '#1f0e0b', '#110706'], mote: '#ffb067', cloud: '#a8604a' },
  cream: { night: false, sky: ['#f7ead0', '#f3cfa7', '#f0a584'], glow: '#fff1c9', body: '#fff7e0', hills: ['#dcae92', '#c68e77', '#aa7164', '#7e5352'], mote: '#fff4d6', cloud: '#fff2de' },
  clay: { night: false, sky: ['#f4eee3', '#efcdb3', '#dd7d5b'], glow: '#ffe3c4', body: '#fff3e2', hills: ['#dba688', '#c3836d', '#a06556', '#70463f'], mote: '#fff0dc', cloud: '#fff4e8' },
  azure: { night: false, sky: ['#bcdcf2', '#f4e7cc', '#f3c48b'], glow: '#fff0cf', body: '#fffaf0', hills: ['#a3bddb', '#7f9fc6', '#5d7eab', '#3e5b86'], mote: '#fffaf0', cloud: '#ffffff' },
};

let open = false;

const rgba = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
const TAU = Math.PI * 2;

export function openChill(): void {
  if (open) return;
  open = true;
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

  const sc = SCENES[document.documentElement.dataset.theme ?? 'dark'] ?? SCENES.dark;
  const ctx = cv.getContext('2d')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let HZ = 0; // đường chân trời (mặt hồ)

  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
  const stars = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random() * 0.5, r: rnd(0.4, 1.5), ph: rnd(0, TAU), sp: rnd(0.5, 2) }));
  const clouds = Array.from({ length: 4 }, (_, i) => ({ x: Math.random(), y: 0.1 + i * 0.07 + rnd(0, 0.03), w: rnd(0.4, 0.75), v: rnd(0.004, 0.01), a: rnd(0.1, 0.2) }));
  const motes = Array.from({ length: 22 }, () => ({ x: Math.random(), y: rnd(HZ0(), 1), r: rnd(1, 2.4), ph: rnd(0, TAU), sp: rnd(0.25, 0.7), v: rnd(0.004, 0.011) }));
  const birds = sc.night ? [] : Array.from({ length: 4 }, (_, i) => ({ x: rnd(-0.2, 1), y: 0.18 + i * 0.045 + rnd(0, 0.03), v: rnd(0.014, 0.024), ph: rnd(0, TAU), s: rnd(0.8, 1.3) }));
  let shoot: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
  let nextShoot = rnd(4, 9);
  function HZ0(): number { return 0.66; }

  const resize = (): void => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.width = Math.round(root.clientWidth * dpr);
    H = cv.height = Math.round(root.clientHeight * dpr);
    HZ = H * HZ0();
  };
  resize();
  addEventListener('resize', resize);

  // Dãy núi: đỉnh nhọn kiểu 1-|sin|, trộn thêm sóng mượt; ba lớp xa → gần
  const MT = [
    { h: 0.2, f: 1.1, ph: 0.6, sp: 0.0025 },
    { h: 0.15, f: 1.7, ph: 2.4, sp: 0.004 },
    { h: 0.1, f: 2.5, ph: 4.4, sp: 0.006 },
  ];
  const ridge = (i: number, x: number, time: number): number => {
    const m = MT[i];
    const p = (x / W) * Math.PI * m.f + m.ph + time * m.sp;
    const v = 0.55 * (1 - Math.abs(Math.sin(p))) + 0.3 * (0.5 + 0.5 * Math.sin(p * 2.7 + 1.3)) + 0.15 * (0.5 + 0.5 * Math.sin(p * 6.1));
    return HZ - H * m.h * v - H * 0.015;
  };
  const mtPath = (i: number, time: number, step: number, mirror: boolean): void => {
    ctx.beginPath();
    ctx.moveTo(0, HZ);
    for (let x = 0; x <= W + step; x += step) {
      const y = ridge(i, x, time);
      ctx.lineTo(x, mirror ? HZ + (HZ - y) : y);
    }
    ctx.lineTo(W, HZ);
    ctx.closePath();
  };

  // Cây thông: các tầng tam giác chồng nhau
  const pine = (x: number, base: number, h: number, sway: number): void => {
    const w = h * 0.32;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const ty = base - h + (k * h) / 4.2;
      const tw = w * (0.35 + k * 0.22);
      const by = base - h + ((k + 1.6) * h) / 4.2;
      const ox = sway * (1 - k / 5);
      ctx.moveTo(x + ox, ty);
      ctx.lineTo(x + tw + ox * 0.5, by);
      ctx.lineTo(x - tw + ox * 0.5, by);
      ctx.closePath();
    }
    ctx.rect(x - w * 0.06, base - h * 0.08, w * 0.12, h * 0.1);
    ctx.fill();
  };
  const trees = [
    ...Array.from({ length: 7 }, (_, i) => ({ x: 0.02 + i * 0.045 + rnd(0, 0.02), h: rnd(0.12, 0.26) - i * 0.012, ph: rnd(0, TAU) })),
    ...Array.from({ length: 5 }, (_, i) => ({ x: 0.97 - i * 0.05 - rnd(0, 0.02), h: rnd(0.1, 0.2) - i * 0.008, ph: rnd(0, TAU) })),
  ];

  let raf = 0;
  let time = 0;
  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!still) time += dt;
    const m = Math.min(W, H);
    const step = Math.max(5, Math.round(W / 110));
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // Bầu trời
    const g = ctx.createLinearGradient(0, 0, 0, HZ);
    g.addColorStop(0, sc.sky[0]);
    g.addColorStop(0.6, sc.sky[1]);
    g.addColorStop(1, sc.sky[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    if (sc.night) {
      for (const s of stars) {
        const tw = 0.5 + 0.5 * Math.sin(time * s.sp + s.ph);
        ctx.fillStyle = rgba('#ffffff', 0.2 + 0.7 * tw);
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * HZ, s.r * dpr * (0.8 + 0.4 * tw), 0, TAU);
        ctx.fill();
      }
    }

    // Cực quang: ba dải sáng uốn lượn, cộng sáng lên nền trời
    if (sc.aurora) {
      ctx.globalCompositeOperation = 'lighter';
      for (let r = 0; r < 3; r++) {
        const top = HZ * (0.16 + r * 0.07);
        const hgt = HZ * (0.22 - r * 0.03);
        const ag = ctx.createLinearGradient(0, top - HZ * 0.06, 0, top + hgt);
        ag.addColorStop(0, rgba(sc.aurora[r], 0));
        ag.addColorStop(0.25, rgba(sc.aurora[r], 0.11));
        ag.addColorStop(1, rgba(sc.aurora[r], 0));
        ctx.fillStyle = ag;
        ctx.beginPath();
        for (let x = 0; x <= W + step * 3; x += step * 3) {
          const y = top + Math.sin(x / W * 5 + time * 0.25 + r * 2) * HZ * 0.05 + Math.sin(x / W * 11 - time * 0.4 + r) * HZ * 0.018;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let x = W + step * 3; x >= 0; x -= step * 3) {
          const k = 0.7 + 0.3 * Math.sin(x / W * 7 + time * 0.3 + r * 3);
          const y = top + hgt * k + Math.sin(x / W * 5 + time * 0.25 + r * 2) * HZ * 0.05;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // Quầng sáng chân trời
    let rg = ctx.createRadialGradient(W * 0.5, HZ, 0, W * 0.5, HZ, W * 0.95);
    rg.addColorStop(0, rgba(sc.glow, sc.night ? 0.25 : 0.4));
    rg.addColorStop(1, rgba(sc.glow, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, HZ);

    // Mặt trăng / mặt trời
    const bx = W * 0.7;
    const by = HZ * (0.4 + 0.008 * Math.sin(time * 0.25));
    const br = m * 0.065;
    rg = ctx.createRadialGradient(bx, by, br * 0.5, bx, by, br * 8);
    rg.addColorStop(0, rgba(sc.glow, sc.night ? 0.3 : 0.55));
    rg.addColorStop(1, rgba(sc.glow, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, HZ);
    ctx.fillStyle = sc.body;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, TAU);
    ctx.fill();
    if (sc.night) {
      // vài mảng tối nhẹ trên mặt trăng
      ctx.fillStyle = rgba(sc.sky[1], 0.12);
      for (const [dx, dy, rr] of [[-0.3, -0.2, 0.28], [0.25, 0.1, 0.2], [-0.05, 0.4, 0.16]]) {
        ctx.beginPath();
        ctx.arc(bx + dx * br, by + dy * br, rr * br, 0, TAU);
        ctx.fill();
      }
    }

    // Mây trôi
    for (const c of clouds) {
      if (!still) c.x += c.v * dt;
      if (c.x > 1.5) c.x = -0.6;
      const cw = c.w * W;
      const cx = c.x * W;
      const cy = c.y * H;
      for (let k = 0; k < 3; k++) {
        const ox = (k - 1) * cw * 0.28;
        const rr = cw * (0.32 - Math.abs(k - 1) * 0.07);
        const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, rr);
        cg.addColorStop(0, rgba(sc.cloud, c.a));
        cg.addColorStop(1, rgba(sc.cloud, 0));
        ctx.fillStyle = cg;
        ctx.save();
        ctx.translate(cx + ox, cy);
        ctx.scale(1, 0.26);
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    // Chim bay (ban ngày)
    ctx.strokeStyle = rgba(sc.hills[3], 0.6);
    ctx.lineWidth = 1.5 * dpr;
    ctx.lineCap = 'round';
    for (const b of birds) {
      if (!still) { b.x += b.v * dt; if (b.x > 1.1) b.x = -0.1; }
      const fl = Math.sin(time * 5 + b.ph) * 0.5;
      const sz = m * 0.014 * b.s;
      const x = b.x * W;
      const y = b.y * H + Math.sin(time * 0.6 + b.ph) * 4 * dpr;
      ctx.beginPath();
      ctx.moveTo(x - sz * 2, y + sz * fl);
      ctx.quadraticCurveTo(x - sz, y - sz * (0.6 - fl), x, y);
      ctx.quadraticCurveTo(x + sz, y - sz * (0.6 - fl), x + sz * 2, y + sz * fl);
      ctx.stroke();
    }

    // Sao băng
    if (sc.night && !still) {
      nextShoot -= dt;
      if (nextShoot <= 0 && !shoot) {
        shoot = { x: rnd(0.1, 0.6) * W, y: rnd(0.04, 0.2) * H, vx: m * 0.9, vy: m * 0.4, life: 1 };
        nextShoot = rnd(7, 14);
      }
      if (shoot) {
        shoot.x += shoot.vx * dt;
        shoot.y += shoot.vy * dt;
        shoot.life -= dt * 1.1;
        if (shoot.life <= 0) shoot = null;
        else {
          const tl = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 0.2, shoot.y - shoot.vy * 0.2);
          tl.addColorStop(0, rgba('#ffffff', shoot.life * 0.9));
          tl.addColorStop(1, rgba('#ffffff', 0));
          ctx.strokeStyle = tl;
          ctx.lineWidth = 1.6 * dpr;
          ctx.beginPath();
          ctx.moveTo(shoot.x, shoot.y);
          ctx.lineTo(shoot.x - shoot.vx * 0.2, shoot.y - shoot.vy * 0.2);
          ctx.stroke();
        }
      }
    }

    // Núi xa → gần, phủ sương nhạt ở chân
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = sc.hills[i];
      mtPath(i, time, step, false);
      ctx.fill();
      const top = HZ - H * MT[i].h;
      const fg = ctx.createLinearGradient(0, top, 0, HZ);
      fg.addColorStop(0, rgba(sc.glow, 0));
      fg.addColorStop(1, rgba(sc.glow, sc.night ? 0.16 : 0.28));
      ctx.fillStyle = fg;
      mtPath(i, time, step, false);
      ctx.fill();
    }

    // Mặt hồ: nền chuyển sắc, phản chiếu núi, cột sáng của trăng, gợn nước
    const lg = ctx.createLinearGradient(0, HZ, 0, H);
    lg.addColorStop(0, sc.sky[2]);
    lg.addColorStop(0.5, sc.sky[1]);
    lg.addColorStop(1, sc.hills[3]);
    ctx.fillStyle = lg;
    ctx.fillRect(0, HZ, W, H - HZ);
    ctx.globalAlpha = 0.55;
    for (let i = 2; i >= 0; i--) {
      ctx.fillStyle = sc.hills[i];
      mtPath(i, time, step, true);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // lớp tối dần xuống đáy hồ
    const dg = ctx.createLinearGradient(0, HZ, 0, H);
    dg.addColorStop(0, 'rgba(0,0,0,0)');
    dg.addColorStop(1, rgba(sc.hills[3], 0.75));
    ctx.fillStyle = dg;
    ctx.fillRect(0, HZ, W, H - HZ);
    // cột sáng phản chiếu + gợn nước
    const lakeH = H - HZ;
    for (let k = 0; k < 46; k++) {
      const u = (k + 1) / 46;
      const y = HZ + Math.pow(u, 1.5) * lakeH * 0.92;
      const wob = Math.sin(time * 0.9 + k * 1.7);
      const wd = br * (0.5 + u * 1.7) * (0.6 + 0.4 * Math.sin(time * 0.7 + k * 2.3));
      const a = (1 - u * 0.75) * (0.18 + 0.22 * (0.5 + 0.5 * wob));
      ctx.fillStyle = rgba(sc.body, a);
      ctx.fillRect(bx - wd / 2 + wob * 3 * dpr, y, wd, Math.max(1, (0.8 + u * 2.2) * dpr));
      const rx = ((k * 0.6180339) % 1) * W;
      const rw = W * (0.04 + 0.1 * ((k * 0.37) % 1));
      ctx.fillStyle = rgba(sc.mote, (1 - u * 0.6) * (0.05 + 0.07 * (0.5 + 0.5 * Math.sin(time * 0.6 + k))));
      ctx.fillRect(rx + Math.sin(time * 0.3 + k) * 8 * dpr, y + 3 * dpr, rw, Math.max(1, dpr));
    }

    // Bờ gần với cây thông (hình bóng) ở hai góc
    ctx.fillStyle = sc.hills[3];
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, H * 0.9);
    ctx.quadraticCurveTo(W * 0.18, H * 0.86, W * 0.34, H * 0.97);
    ctx.lineTo(W * 0.34, H);
    ctx.closePath();
    ctx.moveTo(W, H);
    ctx.lineTo(W, H * 0.92);
    ctx.quadraticCurveTo(W * 0.86, H * 0.89, W * 0.7, H * 0.99);
    ctx.lineTo(W * 0.7, H);
    ctx.closePath();
    ctx.fill();
    for (const tr of trees) {
      const left = tr.x < 0.5;
      const base = H * (left ? 0.93 - tr.x * 0.1 : 0.945 - (1 - tr.x) * 0.1);
      pine(tr.x * W, base, tr.h * H, Math.sin(time * 0.7 + tr.ph) * 1.6 * dpr);
    }

    // Đom đóm / hạt sáng
    for (const f of motes) {
      if (!still) { f.y -= f.v * dt; if (f.y < 0.4) { f.y = 1.02; f.x = Math.random(); } }
      const x = (f.x + Math.sin(time * f.sp + f.ph) * 0.02) * W;
      const y = f.y * H;
      const a = (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * f.sp * 2 + f.ph))) * Math.min(1, (f.y - 0.4) * 4);
      const r = f.r * dpr;
      const fg = ctx.createRadialGradient(x, y, 0, x, y, r * 6);
      fg.addColorStop(0, rgba(sc.mote, a * (sc.night ? 0.95 : 0.7)));
      fg.addColorStop(1, rgba(sc.mote, 0));
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(x, y, r * 6, 0, TAU);
      ctx.fill();
    }

    // Viền tối nhẹ cho có chiều sâu
    const vg = ctx.createRadialGradient(W / 2, H / 2, m * 0.45, W / 2, H / 2, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(0,0,0,${sc.night ? 0.32 : 0.1})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    if (!still) raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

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
    else if (!still) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVis);
  root.addEventListener('click', close);
}
