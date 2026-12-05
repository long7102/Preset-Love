// Cắt, xoay, lật và chỉnh thẳng ảnh. Luôn làm từ ảnh gốc nên mở lại vẫn sửa tiếp được, không mất chất lượng.
export interface CropState {
  /** số lần xoay 90° theo chiều kim đồng hồ (0-3) */
  rot: number;
  flip: boolean;
  /** độ nghiêng chỉnh thẳng, -15..15 độ */
  tilt: number;
  /** khung cắt, tính theo phần của khung ảnh sau khi xoay (0..1) */
  x: number;
  y: number;
  w: number;
  h: number;
}

export const fullCrop = (): CropState => ({ rot: 0, flip: false, tilt: 0, x: 0, y: 0, w: 1, h: 1 });

const frameSize = (base: HTMLCanvasElement, st: CropState): [number, number] =>
  st.rot % 2 ? [base.height, base.width] : [base.width, base.height];

/** Phóng to vừa đủ để khi nghiêng ảnh không lộ góc trống. */
function coverScale(fw: number, fh: number, tilt: number): number {
  const a = (Math.abs(tilt) * Math.PI) / 180;
  return Math.cos(a) + Math.sin(a) * Math.max(fw / fh, fh / fw);
}

/** Vẽ cả khung ảnh (đã xoay, lật, nghiêng) vào ctx, kích thước khung fw × fh. */
function paintFrame(ctx: CanvasRenderingContext2D, base: HTMLCanvasElement, st: CropState): void {
  const [fw, fh] = frameSize(base, st);
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(fw / 2, fh / 2);
  ctx.rotate((st.tilt * Math.PI) / 180);
  const s = coverScale(fw, fh, st.tilt);
  ctx.scale(s, s);
  if (st.flip) ctx.scale(-1, 1);
  ctx.rotate((st.rot * Math.PI) / 2);
  ctx.drawImage(base, -base.width / 2, -base.height / 2);
}

export const isIdentity = (st: CropState): boolean =>
  st.rot % 4 === 0 && !st.flip && st.tilt === 0 && st.x === 0 && st.y === 0 && st.w === 1 && st.h === 1;

/** Tạo ảnh kết quả đúng độ phân giải của ảnh gốc. */
export function renderCrop(base: HTMLCanvasElement, st: CropState): HTMLCanvasElement {
  const [fw, fh] = frameSize(base, st);
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(st.w * fw));
  out.height = Math.max(1, Math.round(st.h * fh));
  const ctx = out.getContext('2d')!;
  ctx.translate(-st.x * fw, -st.y * fh);
  paintFrame(ctx, base, st);
  return out;
}

export interface CropText {
  title: string;
  free: string;
  rotL: string;
  rotR: string;
  flip: string;
  tilt: string;
  reset: string;
  cancel: string;
  done: string;
}

/** Mở màn hình cắt. Trả về ảnh mới + trạng thái, hoặc null nếu em bỏ qua. */
export function openCrop(base: HTMLCanvasElement, start: CropState | null, tx: CropText): Promise<{ canvas: HTMLCanvasElement; st: CropState } | null> {
  return new Promise((resolve) => {
    const st: CropState = start ? { ...start } : fullCrop();
    let asp = 0; // 0 = tự do, còn lại là rộng / cao
    let aspKey = 'free';

    const root = document.createElement('div');
    root.id = 'crop';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', tx.title);

    const stage = document.createElement('div');
    stage.className = 'crop-stage';
    const cv = document.createElement('canvas');
    const overlay = document.createElement('div');
    overlay.className = 'crop-box';
    overlay.innerHTML = '<i class="g g1"></i><i class="g g2"></i><i class="g g3"></i><i class="g g4"></i><b class="hd nw" data-h="nw"></b><b class="hd ne" data-h="ne"></b><b class="hd sw" data-h="sw"></b><b class="hd se" data-h="se"></b>';
    const dim = document.createElement('div');
    dim.className = 'crop-dim';
    stage.append(cv, dim, overlay);

    const tools = document.createElement('div');
    tools.className = 'crop-tools';
    const mk = (label: string, cls = 'crop-btn'): HTMLButtonElement => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.textContent = label;
      return b;
    };
    const bL = mk(tx.rotL);
    const bR = mk(tx.rotR);
    const bF = mk(tx.flip);
    tools.append(bL, bR, bF);

    const aspRow = document.createElement('div');
    aspRow.className = 'crop-asp';
    const ASP: [string, string, number][] = [
      ['free', tx.free, 0],
      ['1:1', '1:1', 1],
      ['4:5', '4:5', 4 / 5],
      ['5:4', '5:4', 5 / 4],
      ['3:4', '3:4', 3 / 4],
      ['4:3', '4:3', 4 / 3],
      ['2:3', '2:3', 2 / 3],
      ['3:2', '3:2', 3 / 2],
      ['9:16', '9:16', 9 / 16],
      ['16:9', '16:9', 16 / 9],
    ];
    const aspBtns = new Map<string, HTMLButtonElement>();
    for (const [key, label] of ASP) {
      const b = mk(label, 'crop-chip');
      b.addEventListener('click', () => setAspect(key));
      aspBtns.set(key, b);
      aspRow.append(b);
    }

    const tiltRow = document.createElement('label');
    tiltRow.className = 'crop-tilt';
    const tiltName = document.createElement('span');
    tiltName.textContent = tx.tilt;
    const tilt = document.createElement('input');
    tilt.type = 'range';
    tilt.min = '-15';
    tilt.max = '15';
    tilt.step = '0.5';
    const tiltVal = document.createElement('b');
    tiltRow.append(tiltName, tilt, tiltVal);

    const actions = document.createElement('div');
    actions.className = 'crop-actions';
    const bReset = mk(tx.reset);
    const bCancel = mk(tx.cancel);
    const bDone = mk(tx.done, 'crop-btn primary');
    actions.append(bReset, bCancel, bDone);

    root.append(stage, tools, aspRow, tiltRow, actions);
    document.body.append(root);

    // ---- vẽ ----
    let scale = 1; // pixel màn hình / pixel khung ảnh
    const fsz = (): [number, number] => frameSize(base, st);

    function drawPreview(): void {
      const [fw, fh] = fsz();
      const maxW = Math.min(window.innerWidth - 32, 560);
      // chừa đúng chiều cao thật của các nút bên dưới (chip có thể xuống dòng), cộng khoảng cách và lề
      const ctl = tools.offsetHeight + aspRow.offsetHeight + tiltRow.offsetHeight + actions.offsetHeight + 4 * 12 + 32 + 8;
      const maxH = Math.max(120, window.innerHeight - ctl);
      scale = Math.min(maxW / fw, maxH / fh);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.max(1, Math.round(fw * scale * dpr));
      cv.height = Math.max(1, Math.round(fh * scale * dpr));
      cv.style.width = `${fw * scale}px`;
      cv.style.height = `${fh * scale}px`;
      stage.style.width = `${fw * scale}px`;
      stage.style.height = `${fh * scale}px`;
      const ctx = cv.getContext('2d')!;
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
      ctx.clearRect(0, 0, fw, fh);
      paintFrame(ctx, base, st);
      placeBox();
      tilt.value = String(st.tilt);
      tiltVal.textContent = `${st.tilt > 0 ? '+' : ''}${st.tilt.toFixed(1)}°`;
    }

    function placeBox(): void {
      const [fw, fh] = fsz();
      const l = st.x * fw * scale;
      const tp = st.y * fh * scale;
      const w = st.w * fw * scale;
      const hh = st.h * fh * scale;
      overlay.style.left = `${l}px`;
      overlay.style.top = `${tp}px`;
      overlay.style.width = `${w}px`;
      overlay.style.height = `${hh}px`;
      dim.style.clipPath = `polygon(0 0,100% 0,100% 100%,0 100%,0 0,${l}px ${tp}px,${l}px ${tp + hh}px,${l + w}px ${tp + hh}px,${l + w}px ${tp}px,${l}px ${tp}px)`;
    }

    /** Khung lớn nhất có đúng tỉ lệ, đặt giữa ảnh. */
    function fitAspect(): void {
      const [fw, fh] = fsz();
      if (!asp) {
        st.x = 0; st.y = 0; st.w = 1; st.h = 1;
        return;
      }
      const a = asp; // tỉ lệ đúng như tên: 9:16 là dọc, 16:9 là ngang
      let w = fw;
      let hh = w / a;
      if (hh > fh) {
        hh = fh;
        w = hh * a;
      }
      st.w = w / fw;
      st.h = hh / fh;
      st.x = (1 - st.w) / 2;
      st.y = (1 - st.h) / 2;
    }
    let curAsp = 0; // tỉ lệ thực đang khoá (rộng / cao)
    function setAspect(key: string): void {
      aspKey = key;
      asp = ASP.find((x) => x[0] === key)![2];
      fitAspect();
      const [fw, fh] = fsz();
      curAsp = asp ? (st.w * fw) / (st.h * fh) : 0;
      markAsp();
      placeBox();
    }
    function markAsp(): void {
      aspBtns.forEach((b, k) => b.classList.toggle('on', k === aspKey));
    }

    function resetCrop(): void {
      st.x = 0; st.y = 0; st.w = 1; st.h = 1;
      asp = 0; aspKey = 'free'; curAsp = 0;
      markAsp();
    }
    const rebuild = (): void => {
      resetCrop();
      drawPreview();
    };

    bL.addEventListener('click', () => { st.rot = (st.rot + 3) % 4; rebuild(); });
    bR.addEventListener('click', () => { st.rot = (st.rot + 1) % 4; rebuild(); });
    bF.addEventListener('click', () => { st.flip = !st.flip; drawPreview(); });
    tilt.addEventListener('input', () => { st.tilt = Number(tilt.value); drawPreview(); });
    bReset.addEventListener('click', () => {
      Object.assign(st, fullCrop());
      resetCrop();
      drawPreview();
    });

    // ---- kéo khung ----
    const MIN = 0.08;
    let drag: { h: string; px: number; py: number; r: { x: number; y: number; w: number; h: number } } | null = null;
    overlay.addEventListener('pointerdown', (e) => {
      const hd = (e.target as HTMLElement).dataset.h ?? 'move';
      overlay.setPointerCapture(e.pointerId);
      const [fw, fh] = fsz();
      drag = { h: hd, px: e.clientX, py: e.clientY, r: { x: st.x * fw, y: st.y * fh, w: st.w * fw, h: st.h * fh } };
      e.preventDefault();
    });
    overlay.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const [fw, fh] = fsz();
      const dx = (e.clientX - drag.px) / scale;
      const dy = (e.clientY - drag.py) / scale;
      const r = drag.r;
      if (drag.h === 'move') {
        st.x = Math.min(fw - r.w, Math.max(0, r.x + dx)) / fw;
        st.y = Math.min(fh - r.h, Math.max(0, r.y + dy)) / fh;
      } else {
        const left = drag.h.includes('w');
        const top = drag.h.includes('n');
        const ax = left ? r.x + r.w : r.x; // góc đối diện đứng yên
        const ay = top ? r.y + r.h : r.y;
        const nx = Math.min(fw, Math.max(0, (left ? r.x : r.x + r.w) + dx));
        const ny = Math.min(fh, Math.max(0, (top ? r.y : r.y + r.h) + dy));
        const sx = nx >= ax ? 1 : -1;
        const sy = ny >= ay ? 1 : -1;
        let w = Math.abs(nx - ax);
        let hh = Math.abs(ny - ay);
        const maxW = sx > 0 ? fw - ax : ax;
        const maxH = sy > 0 ? fh - ay : ay;
        if (curAsp) {
          if (w / curAsp > hh) w = hh * curAsp;
          else hh = w / curAsp;
          if (w > maxW) { w = maxW; hh = w / curAsp; }
          if (hh > maxH) { hh = maxH; w = hh * curAsp; }
        }
        w = Math.max(w, MIN * fw);
        hh = Math.max(hh, MIN * fh);
        if (curAsp) {
          if (w / curAsp < MIN * fh) hh = w / curAsp;
          else if (hh * curAsp < MIN * fw) w = hh * curAsp;
          hh = w / curAsp;
        }
        const x0 = sx > 0 ? ax : ax - w;
        const y0 = sy > 0 ? ay : ay - hh;
        st.x = Math.min(Math.max(0, x0), fw - w) / fw;
        st.y = Math.min(Math.max(0, y0), fh - hh) / fh;
        st.w = w / fw;
        st.h = hh / fh;
      }
      placeBox();
    });
    const endDrag = (): void => { drag = null; };
    overlay.addEventListener('pointerup', endDrag);
    overlay.addEventListener('pointercancel', endDrag);

    // ---- đóng ----
    const onResize = (): void => drawPreview();
    window.addEventListener('resize', onResize);
    const close = (res: { canvas: HTMLCanvasElement; st: CropState } | null): void => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('keydown', onKey);
      root.remove();
      resolve(res);
    };
    function onKey(e: KeyboardEvent): void {
      if (e.key === 'Escape') close(null);
    }
    document.addEventListener('keydown', onKey);
    bCancel.addEventListener('click', () => close(null));
    bDone.addEventListener('click', () => {
      const same = isIdentity(st);
      close({ canvas: same ? base : renderCrop(base, st), st: { ...st } });
    });

    markAsp();
    drawPreview();
    bDone.focus();
  });
}
