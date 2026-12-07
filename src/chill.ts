// Hình nền chill: ẩn hết giao diện, chỉ còn nền động nhẹ nhàng theo màu của giao diện đang dùng.
// Vài vầng sáng mờ (bokeh) trôi chậm lên trên, thỉnh thoảng có một ánh sao lấp lánh. Chạm để quay lại.
import { t } from './i18n';

interface Orb { x: number; y: number; r: number; vy: number; ph: number; sw: number; a: number; hue: number }
let open = false;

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

  const cs = getComputedStyle(document.documentElement);
  const ground = cs.getPropertyValue('--ground').trim() || '#000';
  const amber = cs.getPropertyValue('--amber').trim() || '#f2b705';
  const ink = cs.getPropertyValue('--ink').trim() || '#fff';
  const ctx = cv.getContext('2d')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0;
  let H = 0;
  let dpr = 1;
  const orbs: Orb[] = [];
  const spawn = (first: boolean): Orb => ({
    x: Math.random() * W,
    y: first ? Math.random() * H : H + 100,
    r: (30 + Math.random() * 90) * dpr,
    vy: (6 + Math.random() * 16) * dpr,
    ph: Math.random() * Math.PI * 2,
    sw: (10 + Math.random() * 30) * dpr,
    a: 0.06 + Math.random() * 0.16,
    hue: Math.random() < 0.7 ? 0 : 1,
  });
  const resize = (): void => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.width = Math.round(root.clientWidth * dpr);
    H = cv.height = Math.round(root.clientHeight * dpr);
    if (!orbs.length) for (let i = 0; i < 28; i++) orbs.push(spawn(true));
  };
  resize();
  addEventListener('resize', resize);

  let raf = 0;
  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.globalAlpha = 1;
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, W, H);
    // lớp sáng nền dịu, lệch chậm theo thời gian
    const g = ctx.createRadialGradient(W * (0.5 + 0.18 * Math.sin(now / 9000)), H * 0.75, 0, W * 0.5, H * 0.75, Math.max(W, H) * 0.9);
    g.addColorStop(0, amber);
    g.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      if (!still) o.y -= o.vy * dt;
      const x = o.x + Math.sin(now / 2600 + o.ph) * o.sw;
      if (o.y < -o.r * 1.5) orbs[i] = spawn(false);
      const fade = Math.min(1, Math.max(0, (o.y + o.r) / (H * 0.25))) * Math.min(1, (H - o.y + o.r) / (H * 0.15));
      const rg = ctx.createRadialGradient(x, o.y, 0, x, o.y, o.r);
      rg.addColorStop(0, o.hue ? ink : amber);
      rg.addColorStop(1, 'transparent');
      ctx.globalAlpha = o.a * Math.max(0, Math.min(1, fade));
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(x, o.y, o.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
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
