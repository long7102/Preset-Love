// Xem ảnh toàn màn hình: chụm hai ngón để phóng to, kéo để di chuyển, chạm đúp để phóng/thu nhanh.
export function openViewer(blob: Blob, closeLabel: string): void {
  const url = URL.createObjectURL(blob);
  const root = document.createElement('div');
  root.id = 'viewer';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  const img = document.createElement('img');
  img.alt = '';
  img.draggable = false;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'viewer-close';
  close.setAttribute('aria-label', closeLabel);
  close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>';
  root.append(img, close);
  document.body.append(root);

  let fit = 1;
  let s = 1;
  let x = 0;
  let y = 0;
  const vw = (): number => root.clientWidth;
  const vh = (): number => root.clientHeight;

  const clamp = (): void => {
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    x = w <= vw() ? (vw() - w) / 2 : Math.min(0, Math.max(vw() - w, x));
    y = h <= vh() ? (vh() - h) / 2 : Math.min(0, Math.max(vh() - h, y));
  };
  const apply = (): void => {
    clamp();
    img.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
  };
  /** Phóng/thu quanh một điểm trên màn hình, giữ điểm đó đứng yên. */
  const zoomAt = (ns: number, cx: number, cy: number): void => {
    ns = Math.min(fit * 8, Math.max(fit, ns));
    x = cx - ((cx - x) / s) * ns;
    y = cy - ((cy - y) / s) * ns;
    s = ns;
    apply();
  };
  const reset = (): void => {
    fit = Math.min(vw() / img.naturalWidth, vh() / img.naturalHeight);
    s = fit;
    apply();
  };
  img.addEventListener('load', reset);
  img.src = url;

  const pts = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  let lastTap = 0;
  let moved = 0;
  root.addEventListener('pointerdown', (e) => {
    if (e.target === close || close.contains(e.target as Node)) return;
    root.setPointerCapture(e.pointerId);
    if (pts.size === 0) moved = 0;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  root.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    if (pts.size === 1) {
      moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y);
      x += e.clientX - p.x;
      y += e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      apply();
    } else if (pts.size === 2) {
      p.x = e.clientX;
      p.y = e.clientY;
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0 && d > 0) zoomAt(s * (d / pinch), (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinch = d;
    }
  });
  const up = (e: PointerEvent): void => {
    const had = pts.delete(e.pointerId);
    if (!had) return;
    pinch = 0;
    if (pts.size === 0 && e.type === 'pointerup' && moved > 8) lastTap = 0;
    else if (pts.size === 0 && e.type === 'pointerup') {
      const now = performance.now();
      if (now - lastTap < 300) {
        if (s > fit * 1.05) {
          s = fit;
          apply();
        } else zoomAt(fit * 3, e.clientX, e.clientY);
        lastTap = 0;
      } else lastTap = now;
    }
  };
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  root.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(s * Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY); }, { passive: false });
  const onResize = (): void => reset();
  window.addEventListener('resize', onResize);
  const done = (): void => {
    window.removeEventListener('resize', onResize);
    document.removeEventListener('keydown', onKey);
    root.remove();
    URL.revokeObjectURL(url);
  };
  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') done();
  }
  document.addEventListener('keydown', onKey);
  close.addEventListener('click', done);
  close.focus();
}
