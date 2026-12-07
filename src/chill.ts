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
}

const SCENES: Record<string, Scene> = {
  dark: { night: true, sky: ['#04050b', '#0c0f1d', '#2a2110'], glow: '#f2b705', body: '#f6e3a1', hills: ['#1a1a26', '#12121b', '#0b0b12', '#050508'], mote: '#f7d46a', cloud: '#8a86a8' },
  midnight: { night: true, sky: ['#040918', '#0e1c3c', '#2f5185'], glow: '#6fa2e8', body: '#e4edff', hills: ['#163058', '#0f2245', '#09162f', '#040b1b'], mote: '#bcd6ff', cloud: '#6f8fc4' },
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

  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
  const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random() * 0.55, r: rnd(0.5, 1.5), ph: rnd(0, 6.28), sp: rnd(0.6, 2) }));
  const clouds = Array.from({ length: 4 }, (_, i) => ({ x: Math.random(), y: 0.12 + i * 0.09 + rnd(0, 0.04), w: rnd(0.35, 0.7), v: rnd(0.004, 0.011), a: rnd(0.1, 0.22) }));
  const motes = Array.from({ length: 26 }, () => ({ x: Math.random(), y: rnd(0.45, 1), r: rnd(1, 2.6), ph: rnd(0, 6.28), sp: rnd(0.25, 0.7), v: rnd(0.004, 0.012) }));
  let shoot: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
  let nextShoot = rnd(4, 9);

  const resize = (): void => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.width = Math.round(root.clientWidth * dpr);
    H = cv.height = Math.round(root.clientHeight * dpr);
  };
  resize();
  addEventListener('resize', resize);

  // Hình dáng đồi: tổng vài sóng sin, tham số riêng mỗi lớp
  const HILL = [
    { base: 0.66, amp: 0.07, f: 1.3, sp: 0.004, ph: 0.4 },
    { base: 0.74, amp: 0.08, f: 1.8, sp: 0.007, ph: 2.1 },
    { base: 0.83, amp: 0.07, f: 2.4, sp: 0.011, ph: 4.0 },
    { base: 0.92, amp: 0.05, f: 3.1, sp: 0.017, ph: 1.2 },
  ];
  const hillY = (i: number, x: number, time: number): number => {
    const h = HILL[i];
    const p = x / W * Math.PI * 2 * h.f + h.ph + time * h.sp;
    return H * (h.base + h.amp * (Math.sin(p) * 0.6 + Math.sin(p * 2.3 + 1.7) * 0.3 + Math.sin(p * 0.5) * 0.4)) ;
  };

  let raf = 0;
  let time = 0;
  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!still) time += dt;
    const m = Math.min(W, H);

    // Bầu trời
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.8);
    g.addColorStop(0, sc.sky[0]);
    g.addColorStop(0.55, sc.sky[1]);
    g.addColorStop(1, sc.sky[2]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Sao (ban đêm)
    if (sc.night) {
      for (const s of stars) {
        const tw = 0.5 + 0.5 * Math.sin(time * s.sp + s.ph);
        ctx.fillStyle = rgba('#ffffff', 0.25 + 0.65 * tw);
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r * dpr * (0.8 + 0.4 * tw), 0, 6.283);
        ctx.fill();
      }
    }

    // Mặt trăng / mặt trời + quầng sáng, nhấp nhô rất nhẹ
    const bx = W * 0.72;
    const by = H * (0.3 + 0.01 * Math.sin(time * 0.25));
    const br = m * 0.07;
    let rg = ctx.createRadialGradient(bx, by, br * 0.6, bx, by, br * 7);
    rg.addColorStop(0, rgba(sc.glow, sc.night ? 0.28 : 0.5));
    rg.addColorStop(1, rgba(sc.glow, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
    rg = ctx.createRadialGradient(bx, by, br * 0.9, bx, by, br * 1.5);
    rg.addColorStop(0, rgba(sc.body, 0.35));
    rg.addColorStop(1, rgba(sc.body, 0));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(bx, by, br * 1.5, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = sc.body;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, 6.283);
    ctx.fill();
    // Quầng sáng chân trời
    rg = ctx.createRadialGradient(W * 0.5, H * 0.72, 0, W * 0.5, H * 0.72, W * 0.9);
    rg.addColorStop(0, rgba(sc.glow, sc.night ? 0.2 : 0.35));
    rg.addColorStop(1, rgba(sc.glow, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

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
        const cg = ctx.createRadialGradient(cx + ox, cy, 0, cx + ox, cy, rr);
        cg.addColorStop(0, rgba(sc.cloud, c.a));
        cg.addColorStop(1, rgba(sc.cloud, 0));
        ctx.fillStyle = cg;
        ctx.save();
        ctx.translate(cx + ox, cy);
        ctx.scale(1, 0.28);
        ctx.translate(-(cx + ox), -cy);
        ctx.beginPath();
        ctx.arc(cx + ox, cy, rr, 0, 6.283);
        ctx.fill();
        ctx.restore();
      }
    }

    // Sao băng
    if (sc.night && !still) {
      nextShoot -= dt;
      if (nextShoot <= 0 && !shoot) {
        shoot = { x: rnd(0.1, 0.7) * W, y: rnd(0.05, 0.25) * H, vx: m * 0.9, vy: m * 0.4, life: 1 };
        nextShoot = rnd(7, 14);
      }
      if (shoot) {
        shoot.x += shoot.vx * dt;
        shoot.y += shoot.vy * dt;
        shoot.life -= dt * 1.1;
        if (shoot.life <= 0) shoot = null;
        else {
          const tl = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 0.18, shoot.y - shoot.vy * 0.18);
          tl.addColorStop(0, rgba('#ffffff', shoot.life * 0.9));
          tl.addColorStop(1, rgba('#ffffff', 0));
          ctx.strokeStyle = tl;
          ctx.lineWidth = 1.6 * dpr;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(shoot.x, shoot.y);
          ctx.lineTo(shoot.x - shoot.vx * 0.18, shoot.y - shoot.vy * 0.18);
          ctx.stroke();
        }
      }
    }

    // Các lớp đồi, xa → gần; lớp xa phủ sương nhạt
    const step = Math.max(6, Math.round(W / 90));
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = sc.hills[i];
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W + step; x += step) ctx.lineTo(x, hillY(i, x, time));
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      if (i < 3) {
        const top = H * (HILL[i].base - HILL[i].amp);
        const fg = ctx.createLinearGradient(0, top, 0, top + H * 0.2);
        fg.addColorStop(0, rgba(sc.glow, sc.night ? 0.1 : 0.18));
        fg.addColorStop(1, rgba(sc.glow, 0));
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W + step; x += step) ctx.lineTo(x, hillY(i, x, time));
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Đom đóm / hạt sáng bay lơ lửng
    for (const f of motes) {
      if (!still) { f.y -= f.v * dt; if (f.y < 0.4) { f.y = 1.02; f.x = Math.random(); } }
      const x = (f.x + Math.sin(time * f.sp + f.ph) * 0.02) * W;
      const y = f.y * H;
      const a = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * f.sp * 2 + f.ph))) * Math.min(1, (f.y - 0.4) * 4);
      const r = f.r * dpr;
      const fg = ctx.createRadialGradient(x, y, 0, x, y, r * 6);
      fg.addColorStop(0, rgba(sc.mote, a * (sc.night ? 0.9 : 0.7)));
      fg.addColorStop(1, rgba(sc.mote, 0));
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(x, y, r * 6, 0, 6.283);
      ctx.fill();
    }

    // Lớp tối nhẹ ở viền cho có chiều sâu
    const vg = ctx.createRadialGradient(W / 2, H / 2, m * 0.4, W / 2, H / 2, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(0,0,0,${sc.night ? 0.35 : 0.12})`);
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
