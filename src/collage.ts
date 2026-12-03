// Ghép nhiều ảnh vào một khung: chọn kiểu chia ô, tỉ lệ khung, viền và màu nền, kéo để chỉnh vị trí ảnh trong ô.
// Kết quả được chuyển sang phần chỉnh ảnh để phủ bộ lọc rồi lưu như một ảnh thường.

interface Cell { x: number; y: number; w: number; h: number }
interface Slot { img: HTMLCanvasElement; px: number; py: number }

export interface CollageHooks {
  t: (key: string) => string;
  toast: (msg: string) => void;
  onDone: (frame: HTMLCanvasElement) => void;
}

const grid = (cols: number, rows: number): Cell[] => {
  const out: Cell[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: c / cols, y: r / rows, w: 1 / cols, h: 1 / rows });
  return out;
};

const LAYOUTS: Cell[][] = [
  grid(2, 1),
  grid(1, 2),
  grid(3, 1),
  grid(1, 3),
  [{ x: 0, y: 0, w: 0.6, h: 1 }, { x: 0.6, y: 0, w: 0.4, h: 0.5 }, { x: 0.6, y: 0.5, w: 0.4, h: 0.5 }],
  [{ x: 0, y: 0, w: 1, h: 0.6 }, { x: 0, y: 0.6, w: 0.5, h: 0.4 }, { x: 0.5, y: 0.6, w: 0.5, h: 0.4 }],
  grid(2, 2),
  grid(2, 3),
  grid(3, 3),
];

const RATIOS: [string, number][] = [['1:1', 1], ['4:5', 4 / 5], ['9:16', 9 / 16], ['3:4', 3 / 4]];
const MAX_GAP = 0.05;
const BGS = ['#ffffff', '#0b0b0b', '#ebe5d3'];
const MAX_SLOTS = 9;
const IMG_SIDE = 2400;
const OUT_WIDTH = 2160;

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

export class Collage {
  private root = document.getElementById('collage')!;
  private layout = 0;
  private ratio = 0;
  private gap = 0.012;
  private bg = 0;
  private slots: (Slot | null)[] = new Array(MAX_SLOTS).fill(null);
  private canvas!: HTMLCanvasElement;
  private stage!: HTMLElement;
  private layoutsEl!: HTMLElement;
  private optsEl!: HTMLElement;
  private sliderEl!: HTMLElement;
  private input!: HTMLInputElement;
  private target = -1;
  private built = false;
  private drag: { cell: number; x: number; y: number; moved: boolean } | null = null;

  constructor(private hooks: CollageHooks) {
    new ResizeObserver(() => this.render()).observe(this.root);
  }

  open(): void {
    if (!this.built) this.build();
    this.slots = new Array(MAX_SLOTS).fill(null);
    this.root.hidden = false;
    this.refresh();
    this.pick(-1); // mở ngay hộp chọn nhiều ảnh
  }

  close(): void {
    this.root.hidden = true;
  }

  private build(): void {
    const t = this.hooks.t;
    this.built = true;
    this.root.textContent = '';

    const top = h('div', 'col-top');
    const close = h('button', 'link icon');
    close.title = t('camClose');
    close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>';
    close.addEventListener('click', () => this.close());
    const title = h('span', 'cam-title', t('collage'));
    const done = h('button', 'btn primary', t('collageDone'));
    done.addEventListener('click', () => this.finish());
    top.append(close, title, done);

    this.stage = h('div', 'col-stage');
    this.canvas = h('canvas');
    this.stage.append(this.canvas);
    this.canvas.addEventListener('pointerdown', (e) => this.down(e));
    this.canvas.addEventListener('pointermove', (e) => this.move(e));
    this.canvas.addEventListener('pointerup', () => this.up());
    this.canvas.addEventListener('pointercancel', () => { this.drag = null; });

    const bottom = h('div', 'col-bottom');
    this.layoutsEl = h('div', 'col-layouts');
    this.optsEl = h('div', 'col-opts');
    this.sliderEl = h('div');
    bottom.append(this.layoutsEl, this.sliderEl, this.optsEl);

    this.input = h('input');
    this.input.type = 'file';
    this.input.accept = 'image/*';
    this.input.multiple = true;
    this.input.hidden = true;
    this.input.addEventListener('change', () => {
      const files = [...(this.input.files ?? [])];
      this.input.value = '';
      if (files.length) void this.load(files);
    });

    this.root.append(top, this.stage, bottom, this.input);
  }

  /** target = -1: điền các ô còn trống theo thứ tự; số khác: thay ảnh ở đúng ô đó. */
  private pick(target: number): void {
    this.target = target;
    this.input.multiple = target < 0;
    this.input.click();
  }

  private async load(files: File[]): Promise<void> {
    const cells = LAYOUTS[this.layout].length;
    const imgs: HTMLCanvasElement[] = [];
    for (const f of files.slice(0, MAX_SLOTS)) {
      const url = URL.createObjectURL(f);
      try {
        const im = new Image();
        im.src = url;
        await im.decode();
        const s = Math.min(1, IMG_SIDE / Math.max(im.naturalWidth, im.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.naturalWidth * s));
        c.height = Math.max(1, Math.round(im.naturalHeight * s));
        c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
        imgs.push(c);
      } catch {
        this.hooks.toast(this.hooks.t('loadFail'));
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    if (this.target >= 0) {
      if (imgs[0]) this.slots[this.target] = { img: imgs[0], px: 0, py: 0 };
    } else {
      let placed = 0;
      for (const img of imgs) {
        let i = this.slots.findIndex((s, k) => !s && k < cells);
        if (i < 0) {
          // Nhiều ảnh hơn số ô: chuyển sang kiểu chia có đủ ô
          const need = this.slots.filter(Boolean).length + 1;
          const fit = LAYOUTS.findIndex((l) => l.length >= need);
          if (fit < 0) break;
          this.layout = fit;
          i = this.slots.findIndex((s, k) => !s && k < LAYOUTS[this.layout].length);
          if (i < 0) break;
        }
        this.slots[i] = { img, px: 0, py: 0 };
        placed++;
      }
      if (placed < imgs.length) this.hooks.toast(this.hooks.t('collageMax'));
    }
    this.refresh();
  }

  private refresh(): void {
    const t = this.hooks.t;
    this.layoutsEl.textContent = '';
    this.sliderEl.replaceChildren(this.buildSlider());
    LAYOUTS.forEach((cells, i) => {
      const b = h('button', 'col-layout' + (i === this.layout ? ' on' : ''));
      b.setAttribute('aria-label', String(cells.length));
      const rects = cells
        .map((c) => `<rect x="${(c.x * 26 + 1.5).toFixed(1)}" y="${(c.y * 26 + 1.5).toFixed(1)}" width="${(c.w * 26 - 3).toFixed(1)}" height="${(c.h * 26 - 3).toFixed(1)}" rx="1.5"/>`)
        .join('');
      b.innerHTML = `<svg viewBox="0 0 26 26" aria-hidden="true">${rects}</svg>`;
      b.addEventListener('click', () => { this.layout = i; this.refresh(); });
      this.layoutsEl.append(b);
    });
    this.optsEl.textContent = '';
    const opt = (label: string, fn: () => void) => {
      const b = h('button', 'btn small', label);
      b.addEventListener('click', fn);
      this.optsEl.append(b);
    };
    opt(RATIOS[this.ratio][0], () => { this.ratio = (this.ratio + 1) % RATIOS.length; this.refresh(); });
    opt(t('bg.' + this.bg), () => { this.bg = (this.bg + 1) % BGS.length; this.refresh(); });
    this.render();
  }

  private buildSlider(): HTMLElement {
    const wrap = h('label', 'col-slider');
    const name = h('span', '', this.hooks.t('gapLabel'));
    const input = h('input');
    input.type = 'range';
    input.min = '0';
    input.max = '100';
    input.value = String(Math.round((this.gap / MAX_GAP) * 100));
    input.setAttribute('aria-label', this.hooks.t('gapLabel'));
    input.addEventListener('input', () => {
      this.gap = (Number(input.value) / 100) * MAX_GAP;
      this.render();
    });
    wrap.append(name, input);
    return wrap;
  }

  private frameSize(maxW: number, maxH: number): [number, number] {
    const ar = RATIOS[this.ratio][1];
    let w = maxW;
    let hh = w / ar;
    if (hh > maxH) { hh = maxH; w = hh * ar; }
    return [Math.max(1, Math.floor(w)), Math.max(1, Math.floor(hh))];
  }

  private render(): void {
    if (!this.built || this.root.hidden) return;
    const [w, hh] = this.frameSize(this.stage.clientWidth - 24, this.stage.clientHeight - 24);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${hh}px`;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(hh * dpr);
    this.paint(this.canvas.getContext('2d')!, this.canvas.width, this.canvas.height, true);
  }

  private geometry(W: number, H: number): { x: number; y: number; w: number; h: number }[] {
    const g = this.gap * Math.min(W, H);
    return LAYOUTS[this.layout].map((c) => ({ x: c.x * W + g, y: c.y * H + g, w: c.w * W - 2 * g, h: c.h * H - 2 * g }));
  }

  private paint(ctx: CanvasRenderingContext2D, W: number, H: number, preview: boolean): void {
    ctx.fillStyle = BGS[this.bg];
    ctx.fillRect(0, 0, W, H);
    this.geometry(W, H).forEach((r, i) => {
      const slot = this.slots[i];
      ctx.save();
      ctx.beginPath();
      ctx.rect(r.x, r.y, r.w, r.h);
      ctx.clip();
      if (slot) {
        const s = Math.max(r.w / slot.img.width, r.h / slot.img.height);
        const dw = slot.img.width * s;
        const dh = slot.img.height * s;
        ctx.drawImage(slot.img, r.x - (dw - r.w) * (0.5 + slot.px / 2), r.y - (dh - r.h) * (0.5 + slot.py / 2), dw, dh);
      } else if (preview) {
        ctx.fillStyle = this.bg === 1 ? '#1e1e1e' : '#d6d1c2';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = this.bg === 1 ? '#6a6a66' : '#8d8a82';
        ctx.lineWidth = Math.max(2, W / 200);
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        const k = Math.min(r.w, r.h) * 0.12;
        ctx.beginPath();
        ctx.moveTo(cx - k, cy); ctx.lineTo(cx + k, cy);
        ctx.moveTo(cx, cy - k); ctx.lineTo(cx, cy + k);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  private cellAt(e: PointerEvent): number {
    const b = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * this.canvas.width;
    const y = ((e.clientY - b.top) / b.height) * this.canvas.height;
    return this.geometry(this.canvas.width, this.canvas.height).findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  }

  private down(e: PointerEvent): void {
    const cell = this.cellAt(e);
    if (cell < 0) return;
    this.canvas.setPointerCapture(e.pointerId);
    this.drag = { cell, x: e.clientX, y: e.clientY, moved: false };
  }

  private move(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.moved = true;
    const slot = this.slots[d.cell];
    if (!slot) return;
    const b = this.canvas.getBoundingClientRect();
    const k = this.canvas.width / b.width;
    const r = this.geometry(this.canvas.width, this.canvas.height)[d.cell];
    const s = Math.max(r.w / slot.img.width, r.h / slot.img.height);
    const ox = slot.img.width * s - r.w;
    const oy = slot.img.height * s - r.h;
    if (ox > 0) slot.px = Math.max(-1, Math.min(1, slot.px - ((dx * k) / ox) * 2));
    if (oy > 0) slot.py = Math.max(-1, Math.min(1, slot.py - ((dy * k) / oy) * 2));
    d.x = e.clientX;
    d.y = e.clientY;
    this.render();
  }

  private up(): void {
    const d = this.drag;
    this.drag = null;
    if (d && !d.moved) this.pick(d.cell);
  }

  private finish(): void {
    if (!this.slots.some(Boolean)) {
      this.hooks.toast(this.hooks.t('collageEmpty'));
      return;
    }
    const out = document.createElement('canvas');
    out.width = OUT_WIDTH;
    out.height = Math.round(OUT_WIDTH / RATIOS[this.ratio][1]);
    this.paint(out.getContext('2d')!, out.width, out.height, false);
    this.close();
    this.hooks.onDone(out);
  }
}
