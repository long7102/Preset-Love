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

const TAU = Math.PI * 2;
const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const rgba = (hex: string, a: number): string => {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};
const mix = (a: string, b: string, k: number): string => {
  const x = rgb(a);
  const y = rgb(b);
  return `rgb(${Math.round(x[0] + (y[0] - x[0]) * k)},${Math.round(x[1] + (y[1] - x[1]) * k)},${Math.round(x[2] + (y[2] - x[2]) * k)})`;
};
// số ngẫu nhiên cố định theo chỉ số, để cây/đồi không nhảy giữa các khung hình
const hash = (n: number): number => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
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
  const HZ0 = 0.66;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let HZ = 0;

  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
  const stars = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random() * 0.5, r: rnd(0.4, 1.5), ph: rnd(0, TAU), sp: rnd(0.5, 2) }));
  const clouds = Array.from({ length: 4 }, (_, i) => ({ x: Math.random(), y: 0.1 + i * 0.07 + rnd(0, 0.03), w: rnd(0.4, 0.75), v: rnd(0.004, 0.01), a: rnd(0.1, 0.2) }));
  const motes = Array.from({ length: 22 }, () => ({ x: Math.random(), y: rnd(HZ0, 1), r: rnd(1, 2.4), ph: rnd(0, TAU), sp: rnd(0.25, 0.7), v: rnd(0.004, 0.011) }));
  const birds = sc.night ? [] : Array.from({ length: 4 }, (_, i) => ({ x: rnd(-0.2, 1), y: 0.18 + i * 0.045 + rnd(0, 0.03), v: rnd(0.014, 0.024), ph: rnd(0, TAU), s: rnd(0.8, 1.3) }));
  let shoot: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
  let nextShoot = rnd(4, 9);

  // Hạt nhiễu phủ lên toàn cảnh: mất cảm giác "vector phẳng", giống tranh sơn
  const grain = document.createElement('canvas');
  grain.width = grain.height = 128;
  {
    const gc = grain.getContext('2d')!;
    const id = gc.createImageData(128, 128);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = Math.random() * 255;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      id.data[i + 3] = 255;
    }
    gc.putImageData(id, 0, 0);
  }

  // Thị sai: chuột / nghiêng máy dịch các lớp xa gần lệch nhau
  let tx = 0;
  let ty = 0;
  let px = 0;
  let py = 0;
  const onMove = (e: PointerEvent): void => {
    const r = root.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  };
  const onTilt = (e: DeviceOrientationEvent): void => {
    if (e.gamma == null || e.beta == null) return;
    tx = Math.max(-1, Math.min(1, e.gamma / 25));
    ty = Math.max(-1, Math.min(1, (e.beta - 50) / 25));
  };
  root.addEventListener('pointermove', onMove);
  addEventListener('deviceorientation', onTilt);

  const resize = (): void => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.width = Math.round(root.clientWidth * dpr);
    H = cv.height = Math.round(root.clientHeight * dpr);
    HZ = H * HZ0;
  };
  resize();
  addEventListener('resize', resize);

  // Dãy núi: đỉnh nhọn kiểu 1-|sin|, trộn thêm sóng mượt; ba lớp xa → gần. Đứng yên, chỉ thị sai làm chúng dịch.
  const MT = [
    { h: 0.2, f: 1.1, ph: 0.6, d: 0.35 },
    { h: 0.15, f: 1.7, ph: 2.4, d: 0.6 },
    { h: 0.1, f: 2.5, ph: 4.4, d: 0.95 },
  ];
  const ridge = (i: number, x: number): number => {
    const m = MT[i];
    const p = (x / W) * Math.PI * m.f + m.ph;
    const v = 0.55 * (1 - Math.abs(Math.sin(p))) + 0.3 * (0.5 + 0.5 * Math.sin(p * 2.7 + 1.3)) + 0.15 * (0.5 + 0.5 * Math.sin(p * 6.1));
    return HZ - H * m.h * v - H * 0.015;
  };
  let offs: number[] = [0, 0, 0];
  const mtPath = (i: number, step: number, mirror: boolean): void => {
    ctx.beginPath();
    ctx.moveTo(-step * 2, HZ);
    for (let x = -step * 2; x <= W + step * 2; x += step) {
      const y = ridge(i, x - offs[i]);
      ctx.lineTo(x, mirror ? HZ + (HZ - y) : y);
    }
    ctx.lineTo(W + step * 2, HZ);
    ctx.closePath();
  };

  // Cây thông: một đường viền liền, các tầng cành rủ xuống, mép lổm chổm không đều hai bên.
  // Vẽ đường (chưa tô); tier càng nhiều càng mịn.
  const conifer = (x: number, base: number, h: number, tiers: number, seed: number, sway: number): number => {
    const w = h * 0.21;
    const step = (h * 0.93) / tiers;
    const tl: number[] = [];
    const tr: number[] = [];
    for (let k = 0; k < tiers; k++) {
      const u = (k + 1) / tiers;
      const ww = w * (0.3 + 0.85 * u);
      tl.push(ww * (0.82 + 0.36 * hash(seed + k * 3.1)));
      tr.push(ww * (0.82 + 0.36 * hash(seed + k * 3.1 + 70)));
    }
    const yk = (k: number): number => base - h + step * (k + 1) + h * 0.02;
    const sx = (k: number): number => sway * (1 - (k + 1) / (tiers + 1));
    ctx.beginPath();
    ctx.moveTo(x + sway, base - h);
    for (let k = 0; k < tiers; k++) {
      const y = yk(k);
      const px0 = k === 0 ? x + sway : x - tl[k - 1] * 0.4 + sx(k - 1);
      const py0 = k === 0 ? base - h : yk(k - 1) - step * 0.14;
      ctx.quadraticCurveTo(px0 - (tl[k] * 0.1), py0 + (y - py0) * 0.55, x - tl[k] + sx(k), y);
      ctx.lineTo(x - tl[k] * 0.4 + sx(k), y - step * 0.14);
    }
    ctx.lineTo(x - w * 0.09, yk(tiers - 1) - step * 0.1);
    ctx.lineTo(x - w * 0.09, base);
    ctx.lineTo(x + w * 0.09, base);
    ctx.lineTo(x + w * 0.09, yk(tiers - 1) - step * 0.1);
    for (let k = tiers - 1; k >= 0; k--) {
      const y = yk(k);
      ctx.lineTo(x + tr[k] * 0.4 + sx(k), y - step * 0.14);
      ctx.lineTo(x + tr[k] + sx(k), y);
      const nx = k === 0 ? x + sway : x + tr[k - 1] * 0.4 + sx(k - 1);
      const ny = k === 0 ? base - h : yk(k - 1) - step * 0.14;
      ctx.quadraticCurveTo(nx + tr[k] * 0.1, ny + (y - ny) * 0.55, nx, ny);
    }
    ctx.closePath();
    return w;
  };
  // Cây tiền cảnh: tô chuyển sắc (ngọn sáng, gốc tối) + mảng sáng phía nguồn sáng
  const pine = (x: number, base: number, h: number, sway: number, lit: string, dark: string, lx: number, seed: number): void => {
    const w = conifer(x, base, h, h > H * 0.15 ? 9 : 7, seed, sway);
    const gr = ctx.createLinearGradient(0, base - h, 0, base);
    gr.addColorStop(0, lit);
    gr.addColorStop(0.55, dark);
    gr.addColorStop(1, dark);
    ctx.fillStyle = gr;
    ctx.fill();
    const dir = lx > x ? 1 : -1;
    const sd = ctx.createLinearGradient(x - w * dir * 0.2, 0, x + w * dir * 1.1, 0);
    sd.addColorStop(0, rgba(sc.body, 0));
    sd.addColorStop(1, rgba(sc.body, sc.night ? 0.2 : 0.22));
    ctx.fillStyle = sd;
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
    px += (tx - px) * Math.min(1, dt * 3);
    py += (ty - py) * Math.min(1, dt * 3);
    const m = Math.min(W, H);
    const step = Math.max(5, Math.round(W / 110));
    // độ lệch mỗi lớp = thị sai theo tay/nghiêng + một nhịp đung đưa rất nhẹ tự động
    const sway = still ? 0 : Math.sin(time * 0.25);
    const off = (d: number): number => (px * 0.03 + sway * 0.008) * W * d;
    const offY = (d: number): number => py * 0.008 * H * d;
    offs = MT.map((mm) => off(mm.d));
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // Bầu trời
    const g = ctx.createLinearGradient(0, 0, 0, HZ);
    g.addColorStop(0, sc.sky[0]);
    g.addColorStop(0.6, sc.sky[1]);
    g.addColorStop(1, sc.sky[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const skyX = off(0.08);
    if (sc.night) {
      for (const s of stars) {
        const tw = 0.5 + 0.5 * Math.sin(time * s.sp + s.ph);
        ctx.fillStyle = rgba('#ffffff', 0.2 + 0.7 * tw);
        ctx.beginPath();
        ctx.arc(s.x * W + skyX, s.y * HZ, s.r * dpr * (0.8 + 0.4 * tw), 0, TAU);
        ctx.fill();
      }
    }

    // Cực quang
    if (sc.aurora) {
      ctx.globalCompositeOperation = 'lighter';
      const ax = off(0.15);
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
          if (x === 0) ctx.moveTo(x + ax, y);
          else ctx.lineTo(x + ax, y);
        }
        for (let x = W + step * 3; x >= 0; x -= step * 3) {
          const k = 0.7 + 0.3 * Math.sin(x / W * 7 + time * 0.3 + r * 3);
          ctx.lineTo(x + ax, top + hgt * k + Math.sin(x / W * 5 + time * 0.25 + r * 2) * HZ * 0.05);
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
    const bx = W * 0.7 + off(0.12);
    const by = HZ * (0.4 + 0.008 * Math.sin(time * 0.25)) + offY(0.1);
    const br = m * 0.065;
    rg = ctx.createRadialGradient(bx, by, br * 0.5, bx, by, br * 8);
    rg.addColorStop(0, rgba(sc.glow, sc.night ? 0.3 : 0.55));
    rg.addColorStop(1, rgba(sc.glow, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, HZ);
    // Tia sáng xiên từ nguồn sáng xuống núi
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 5; k++) {
      const ang = Math.PI / 2 + (k - 2) * 0.26 + Math.sin(time * 0.15 + k) * 0.03;
      const len = HZ * 1.1;
      const rg2 = ctx.createLinearGradient(bx, by, bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
      rg2.addColorStop(0, rgba(sc.body, sc.night ? 0.028 : 0.04));
      rg2.addColorStop(1, rgba(sc.body, 0));
      ctx.fillStyle = rg2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(ang - 0.05) * len, by + Math.sin(ang - 0.05) * len);
      ctx.lineTo(bx + Math.cos(ang + 0.05) * len, by + Math.sin(ang + 0.05) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = sc.body;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, TAU);
    ctx.fill();
    if (sc.night) {
      ctx.fillStyle = rgba(sc.sky[1], 0.12);
      for (const [dx, dy, rr] of [[-0.3, -0.2, 0.28], [0.25, 0.1, 0.2], [-0.05, 0.4, 0.16]]) {
        ctx.beginPath();
        ctx.arc(bx + dx * br, by + dy * br, rr * br, 0, TAU);
        ctx.fill();
      }
    }

    // Mây trôi
    const cx0 = off(0.2);
    for (const c of clouds) {
      if (!still) c.x += c.v * dt;
      if (c.x > 1.5) c.x = -0.6;
      const cw = c.w * W;
      const cx = c.x * W + cx0;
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

    // Núi xa → gần. Mỗi lớp: tô chuyển sắc (đỉnh sáng, chân chìm vào sương), mặt hướng sáng,
    // viền sáng dọc sống núi, và rừng thông nhỏ dọc đỉnh ở hai lớp gần.
    for (let i = 0; i < 3; i++) {
      const top = HZ - H * MT[i].h;
      const fog = [0.55, 0.32, 0.16][i];
      const base = sc.hills[i];
      const fg = ctx.createLinearGradient(0, top, 0, HZ);
      fg.addColorStop(0, base);
      fg.addColorStop(1, mix(base, sc.sky[2], fog));
      ctx.fillStyle = fg;
      mtPath(i, step, false);
      ctx.fill();
      // mặt hướng về nguồn sáng
      const hl = ctx.createLinearGradient(bx - W * 0.55, 0, bx + W * 0.55, 0);
      hl.addColorStop(0, rgba(sc.body, 0));
      hl.addColorStop(0.5, rgba(sc.body, sc.night ? 0.12 : 0.16));
      hl.addColorStop(1, rgba(sc.body, 0));
      ctx.fillStyle = hl;
      mtPath(i, step, false);
      ctx.fill();
      // viền sáng sống núi
      ctx.lineWidth = 1.4 * dpr;
      ctx.lineJoin = 'round';
      const rl = ctx.createLinearGradient(bx - W * 0.6, 0, bx + W * 0.6, 0);
      rl.addColorStop(0, rgba(sc.body, 0));
      rl.addColorStop(0.5, rgba(sc.body, sc.night ? 0.32 - i * 0.08 : 0.4 - i * 0.1));
      rl.addColorStop(1, rgba(sc.body, 0));
      ctx.strokeStyle = rl;
      ctx.beginPath();
      for (let x = -step * 2; x <= W + step * 2; x += step) {
        const y = ridge(i, x - offs[i]);
        if (x === -step * 2) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      if (i >= 1) {
        ctx.fillStyle = mix(base, '#000000', 0.18 + i * 0.05);
        const sp = (i === 1 ? 11 : 8) * dpr;
        for (let x = -sp; x <= W + sp; x += sp) {
          const j = Math.round((x - offs[i]) / sp);
          const hh = (i === 1 ? 7 : 12) * dpr * (0.6 + hash(j + i * 50));
          const xx = x + (hash(j + 9) - 0.5) * sp * 0.6;
          const yy = ridge(i, xx - offs[i]) + hh * 0.35;
          conifer(xx, yy, hh * 1.7, i === 1 ? 3 : 4, j + i * 40, 0);
          ctx.fill();
        }
      }
      // sương mỏng trôi ngang giữa các lớp
      const fy = HZ - H * MT[i].h * 0.18;
      const fxp = ((time * 0.012 * (i + 1) + i * 0.37) % 1.6 - 0.3) * W;
      const fgx = ctx.createRadialGradient(fxp, fy, 0, fxp, fy, W * 0.55);
      fgx.addColorStop(0, rgba(sc.glow, sc.night ? 0.1 : 0.2));
      fgx.addColorStop(1, rgba(sc.glow, 0));
      ctx.save();
      ctx.translate(0, fy);
      ctx.scale(1, 0.14);
      ctx.translate(0, -fy);
      ctx.fillStyle = fgx;
      ctx.fillRect(0, fy - W, W, W * 2);
      ctx.restore();
    }

    // Mặt hồ: nền chuyển sắc, phản chiếu núi (mờ dần), cột sáng của trăng, gợn nước
    const lg = ctx.createLinearGradient(0, HZ, 0, H);
    lg.addColorStop(0, sc.sky[2]);
    lg.addColorStop(0.5, sc.sky[1]);
    lg.addColorStop(1, sc.hills[3]);
    ctx.fillStyle = lg;
    ctx.fillRect(0, HZ, W, H - HZ);
    for (let i = 2; i >= 0; i--) {
      const rf = ctx.createLinearGradient(0, HZ, 0, HZ + H * MT[i].h);
      rf.addColorStop(0, rgba(sc.hills[i], 0.7));
      rf.addColorStop(1, rgba(sc.hills[i], 0));
      ctx.fillStyle = rf;
      mtPath(i, step, true);
      ctx.fill();
    }
    const dg = ctx.createLinearGradient(0, HZ, 0, H);
    dg.addColorStop(0, 'rgba(0,0,0,0)');
    dg.addColorStop(1, rgba(sc.hills[3], 0.75));
    ctx.fillStyle = dg;
    ctx.fillRect(0, HZ, W, H - HZ);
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

    // Tiền cảnh: bờ đất và cây thông to, dịch mạnh nhất, tô chuyển sắc có viền sáng
    const fo = off(1.9);
    const lit = mix(sc.hills[3], sc.body, sc.night ? 0.2 : 0.14);
    const sg = ctx.createLinearGradient(0, H * 0.84, 0, H);
    sg.addColorStop(0, mix(sc.hills[3], sc.hills[2], 0.35));
    sg.addColorStop(1, sc.hills[3]);
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(-W * 0.1 + fo, H);
    ctx.lineTo(-W * 0.1 + fo, H * 0.9);
    ctx.quadraticCurveTo(W * 0.18 + fo, H * 0.86, W * 0.34 + fo, H * 0.97);
    ctx.lineTo(W * 0.34 + fo, H);
    ctx.closePath();
    ctx.moveTo(W * 1.1 + fo, H);
    ctx.lineTo(W * 1.1 + fo, H * 0.92);
    ctx.quadraticCurveTo(W * 0.86 + fo, H * 0.89, W * 0.7 + fo, H * 0.99);
    ctx.lineTo(W * 0.7 + fo, H);
    ctx.closePath();
    ctx.fill();
    for (const tr of trees) {
      const left = tr.x < 0.5;
      const base = H * (left ? 0.93 - tr.x * 0.1 : 0.945 - (1 - tr.x) * 0.1);
      pine(tr.x * W + fo * (0.8 + tr.h), base + offY(1.5), tr.h * H, Math.sin(time * 0.7 + tr.ph) * 1.6 * dpr, lit, sc.hills[3], bx, tr.ph * 10);
    }

    // Đom đóm / hạt sáng
    for (const f of motes) {
      if (!still) { f.y -= f.v * dt; if (f.y < 0.4) { f.y = 1.02; f.x = Math.random(); } }
      const x = (f.x + Math.sin(time * f.sp + f.ph) * 0.02) * W;
      const y = f.y * H;
      const a = (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * f.sp * 2 + f.ph))) * Math.min(1, (f.y - 0.4) * 4);
      const r = f.r * dpr;
      const fgl = ctx.createRadialGradient(x, y, 0, x, y, r * 6);
      fgl.addColorStop(0, rgba(sc.mote, a * (sc.night ? 0.95 : 0.7)));
      fgl.addColorStop(1, rgba(sc.mote, 0));
      ctx.fillStyle = fgl;
      ctx.beginPath();
      ctx.arc(x, y, r * 6, 0, TAU);
      ctx.fill();
    }

    // Viền tối nhẹ + hạt nhiễu
    const vg = ctx.createRadialGradient(W / 2, H / 2, m * 0.45, W / 2, H / 2, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(0,0,0,${sc.night ? 0.32 : 0.1})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    const pat = ctx.createPattern(grain, 'repeat');
    if (pat) {
      ctx.globalAlpha = sc.night ? 0.05 : 0.04;
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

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
    removeEventListener('deviceorientation', onTilt);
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
