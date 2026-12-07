// Camera trực tiếp như một máy ảnh nhỏ: bộ lọc thời gian thực, zoom, đổi ống kính (siêu rộng), tỉ lệ khung,
// lưới 9 ô và hẹn giờ. Ảnh chụp chuyển sang phần chỉnh ảnh cùng bộ lọc đang chọn.
import { Renderer } from './renderer';
import { stampLines } from './stamp';
import { DEFAULTS, Params, cloneParams, mixParams } from './params';

export interface CamPreset {
  id: string;
  name: string;
  cat: string;
  p: Params;
  stamp?: number;
}

export interface CameraHooks {
  presets: () => CamPreset[];
  t: (key: string) => string;
  toast: (msg: string) => void;
  /** Ảnh gốc (chưa lọc) vừa chụp, cùng bộ lọc đang chọn. */
  onCapture: (frame: HTMLCanvasElement, params: Params, presetId: string | null, stamp?: boolean, strip?: boolean) => void;
  /** Video vừa quay xong (đã áp bộ lọc). */
  onVideo: (blob: Blob, type: string) => void;
}

const $ = <T extends HTMLElement | SVGElement>(id: string) => document.getElementById(id) as unknown as T;

const RATIOS: { label: string; value: number | null }[] = [
  { label: 'Auto', value: null },
  { label: '1:1', value: 1 },
  { label: '4:3', value: 3 / 4 },
  { label: '16:9', value: 9 / 16 },
];
const TIMERS = [0, 3, 10];
const MAX_ZOOM = 5;

/** Làm nét nhẹ (unsharp 3×3): khung hình lấy từ video thường mềm hơn ảnh tĩnh do bị nén và khử nhiễu. */
function sharpen(cv: HTMLCanvasElement, amount = 0.45): void {
  const w = cv.width;
  const h = cv.height;
  if (w < 3 || h < 3 || w * h > 12_600_000) return;
  const ctx = cv.getContext('2d')!;
  const img = ctx.getImageData(0, 0, w, h);
  const s = img.data;
  const d = new Uint8ClampedArray(s);
  const row = w * 4;
  const k = amount;
  const c0 = 1 + 4 * k;
  for (let y = 1; y < h - 1; y++) {
    let i = y * row + 4;
    for (let x = 1; x < w - 1; x++, i += 4) {
      d[i] = s[i] * c0 - k * (s[i - 4] + s[i + 4] + s[i - row] + s[i + row]);
      d[i + 1] = s[i + 1] * c0 - k * (s[i - 3] + s[i + 5] + s[i + 1 - row] + s[i + 1 + row]);
      d[i + 2] = s[i + 2] * c0 - k * (s[i - 2] + s[i + 6] + s[i + 2 - row] + s[i + 2 + row]);
    }
  }
  ctx.putImageData(new ImageData(d, w, h), 0, 0);
}

type BoothLayout = 'strip' | 'grid' | 'row';
interface BoothOpt { label: string; ratio: number; layout: BoothLayout }
/** Tỉ lệ ô đi cùng bố cục: dải dọc thì ảnh ngang 4:3, lưới thì ảnh đứng 3:4 (hoặc vuông với 6 ảnh), để không cắt mất mặt. */
function boothOpts(n: number): BoothOpt[] {
  if (n >= 5) return [{ label: '1:1', ratio: 1, layout: 'grid' }, { label: '3:4', ratio: 3 / 4, layout: 'grid' }];
  if (n === 4) return [{ label: '4:3', ratio: 4 / 3, layout: 'strip' }, { label: '3:4', ratio: 3 / 4, layout: 'grid' }];
  return [{ label: '4:3', ratio: 4 / 3, layout: 'strip' }, { label: '3:4', ratio: 3 / 4, layout: 'row' }];
}
interface BoothCell { src: HTMLCanvasElement; zoom: number; ox: number; oy: number; flip: boolean; light: number }
interface BoothStyle { gap: string; round: boolean }
const GAP_COLORS = ['#f3efe4', '#ffffff', '#111111', '#3b2b27', '#a8512f', '#2f4a3a', '#f0c6cf'];
interface BoothGeom { W: number; H: number; cw: number; ch: number; pos: (i: number) => { x: number; y: number } }

/** Kích thước và vị trí các ô theo bố cục. Hàng cuối ít ô hơn thì căn giữa. */
function boothGeom(n: number, layout: BoothLayout, ar: number, base: number): BoothGeom {
  const cols = layout === 'strip' ? 1 : layout === 'row' ? (n > 4 ? 3 : n) : 2;
  const rows = Math.ceil(n / cols);
  const cap = cols === 1 ? 2000 : cols >= 3 ? (n <= 3 ? 1300 : 1000) : ar > 0.9 ? 1700 : 1400;
  const cw = Math.max(1, Math.min(cap, base));
  const ch = Math.round(cw / ar);
  const gap = Math.round(cw * 0.03);
  return {
    W: cols * cw + (cols - 1) * gap,
    H: rows * ch + (rows - 1) * gap,
    cw,
    ch,
    pos: (i) => {
      const r = Math.floor(i / cols);
      const inRow = Math.min(cols, n - r * cols);
      const shift = ((cols - inRow) * (cw + gap)) / 2;
      return { x: shift + (i % cols) * (cw + gap), y: r * (ch + gap) };
    },
  };
}

/** Ảnh phủ kín ô; phóng to thì có chỗ để dời. Giữ độ dời trong giới hạn để không hở mép. */
function cellRect(c: BoothCell, g: BoothGeom): { dx: number; dy: number; dw: number; dh: number; sx: number; sy: number } {
  const s = Math.max(g.cw / c.src.width, g.ch / c.src.height) * c.zoom;
  const dw = c.src.width * s;
  const dh = c.src.height * s;
  const sx = (dw - g.cw) / 2;
  const sy = (dh - g.ch) / 2;
  return { dx: (g.cw - dw) / 2, dy: (g.ch - dh) / 2, dw, dh, sx, sy };
}
function clampCell(c: BoothCell, g: BoothGeom): void {
  const r = cellRect(c, g);
  c.ox = r.sx > 0 ? Math.max(-r.sx / g.cw, Math.min(r.sx / g.cw, c.ox)) : 0;
  c.oy = r.sy > 0 ? Math.max(-r.sy / g.ch, Math.min(r.sy / g.ch, c.oy)) : 0;
}
function drawBooth(ctx: CanvasRenderingContext2D, cells: BoothCell[], g: BoothGeom, st: BoothStyle): void {
  ctx.fillStyle = st.gap;
  ctx.fillRect(0, 0, g.W, g.H);
  const rad = st.round ? g.cw * 0.06 : 0;
  cells.forEach((c, i) => {
    clampCell(c, g);
    const p = g.pos(i);
    const r = cellRect(c, g);
    ctx.save();
    ctx.beginPath();
    if (rad) {
      const k = Math.min(rad, g.cw / 2, g.ch / 2);
      ctx.moveTo(p.x + k, p.y);
      ctx.arcTo(p.x + g.cw, p.y, p.x + g.cw, p.y + g.ch, k);
      ctx.arcTo(p.x + g.cw, p.y + g.ch, p.x, p.y + g.ch, k);
      ctx.arcTo(p.x, p.y + g.ch, p.x, p.y, k);
      ctx.arcTo(p.x, p.y, p.x + g.cw, p.y, k);
      ctx.closePath();
    } else ctx.rect(p.x, p.y, g.cw, g.ch);
    ctx.clip();
    if (c.flip) {
      ctx.translate(p.x + g.cw / 2, 0);
      ctx.scale(-1, 1);
      ctx.translate(-(p.x + g.cw / 2), 0);
    }
    const dx = (c.flip ? -c.ox : c.ox) * g.cw;
    ctx.drawImage(c.src, p.x + r.dx + dx, p.y + r.dy + c.oy * g.ch, r.dw, r.dh);
    ctx.restore();
    if (c.light) {
      // chỉnh sáng/tối riêng từng ảnh bằng một lớp phủ mờ (canvas không dùng được bộ lọc trên mọi máy)
      ctx.save();
      ctx.beginPath();
      if (rad) {
        const k = Math.min(rad, g.cw / 2, g.ch / 2);
        ctx.moveTo(p.x + k, p.y);
        ctx.arcTo(p.x + g.cw, p.y, p.x + g.cw, p.y + g.ch, k);
        ctx.arcTo(p.x + g.cw, p.y + g.ch, p.x, p.y + g.ch, k);
        ctx.arcTo(p.x, p.y + g.ch, p.x, p.y, k);
        ctx.arcTo(p.x, p.y, p.x + g.cw, p.y, k);
        ctx.closePath();
      } else ctx.rect(p.x, p.y, g.cw, g.ch);
      ctx.clip();
      ctx.fillStyle = c.light > 0 ? `rgba(255,255,255,${c.light * 0.5})` : `rgba(0,0,0,${-c.light * 0.55})`;
      ctx.fillRect(p.x, p.y, g.cw, g.ch);
      ctx.restore();
    }
  });
}

export class Camera {
  private root = $<HTMLElement>('cam');
  private canvas = $<HTMLCanvasElement>('camView');
  private stage = $<HTMLElement>('camStage');
  private video = $<HTMLVideoElement>('camVideo');
  private msgEl = $<HTMLElement>('camMsg');
  private nativeEl = $<HTMLElement>('camNative');
  private listEl = $<HTMLElement>('camPresets');
  private shutter = $<HTMLButtonElement>('camShutter');
  private gridEl = $<SVGElement>('camGrid');
  private countEl = $<HTMLElement>('camCount');
  private ratioBtn = $<HTMLElement>('camRatio');
  private timerBtn = $<HTMLElement>('camTimer');
  private shotsBtn = $<HTMLElement>('camShots');
  private shots = 4;
  private stampEl = $<HTMLElement>('camStampText');
  private gridBtn = $<HTMLElement>('camGridBtn');
  private zoomEl = $<HTMLElement>('camZoom');
  private recEl = $<HTMLElement>('camRec');
  private photoBtn = $<HTMLElement>('camModePhoto');
  private videoBtn = $<HTMLElement>('camModeVideo');
  private videoMode = false;
  private boothBtn = $<HTMLElement>('camModeBooth');
  private booth = false;
  private boothId = 0;
  private editing = false; // màn chỉnh photobooth đang mở: không đóng camera ngầm
  private boothRun = 0; // số phiên chụp đang chạy; đổi số này để huỷ phiên cũ
  private rec: MediaRecorder | null = null;
  private recChunks: Blob[] = [];
  private recTimer = 0;
  private recDiscard = false;
  private mic: MediaStream | null = null;
  private r: Renderer | null = null;
  private stream: MediaStream | null = null;
  private facing: 'environment' | 'user' = 'environment';
  private wideId: string | null = null;
  private useWide = false;
  private params = cloneParams(DEFAULTS);
  private presetId: string | null = null;
  private ratioIdx = 0;
  private boothIdx = 0;
  private timerIdx = 0;
  private zoom = 1;
  private counting = 0;
  private raf = 0;
  private running = false;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch = { dist: 0, zoom: 1 };
  private swipe: { x: number; y: number; t: number; ok: boolean } | null = null;
  private flashTimer = 0;
  private idleTimer = 0;
  private streamKey = '';
  private lightOn = false; // bật flash khi chụp
  private exposure = 0; // chỉnh độ sáng bằng phần mềm
  private presetBtns: { b: HTMLButtonElement; z: number; wide: boolean }[] = [];
  private curBtn: HTMLButtonElement | null = null;
  private zoomAnim = 0;
  private wipe: { from: Params; dir: number; t0: number } | null = null;
  private wipeLine = $<HTMLElement>('camWipe');
  private dialOpen = false;
  private dialTimer = 0;
  private zoomDragged = false;
  private dialEl = $<HTMLElement>('camDial');
  private flashBtn = $<HTMLElement>('camFlashBtn');
  private expBtn = $<HTMLElement>('camExpBtn');
  private screenFlash = $<HTMLElement>('camScreenFlash');

  /** Vuốt ngang trên màn hình camera để đổi bộ lọc (trái = kế tiếp, phải = trước đó). */
  private stepFilter(dir: number): void {
    if (this.boothRun) return;
    const chips = [...this.listEl.querySelectorAll<HTMLElement>('.chip')];
    if (chips.length < 2) return;
    const cur = chips.findIndex((c) => c.classList.contains('active'));
    const next = (Math.max(cur, 0) + dir + chips.length) % chips.length;
    const from = cloneParams(this.params);
    this.choose(chips[next].dataset.id || null);
    this.wipe = { from, dir, t0: performance.now() };
    chips[next].scrollIntoView({ inline: 'center', block: 'nearest' });
    const el = $<HTMLElement>('camFlash');
    el.textContent = chips[next].textContent;
    el.hidden = false;
    clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => { el.hidden = true; }, 900);
  }

  constructor(private hooks: CameraHooks) {
    $('camClose').addEventListener('click', () => this.close());
    const setMode = (mode: 'photo' | 'booth' | 'video') => this.setMode(mode);
    $('camPick').addEventListener('click', () => $<HTMLInputElement>('boothFile').click());
    $<HTMLInputElement>('boothFile').addEventListener('change', (e) => {
      const input = e.target as HTMLInputElement;
      const files = [...(input.files ?? [])];
      input.value = '';
      void this.boothFromFiles(files);
    });
    this.photoBtn.addEventListener('click', () => setMode('photo'));
    this.boothBtn.addEventListener('click', () => setMode('booth'));
    this.videoBtn.addEventListener('click', () => setMode('video'));
    $('camFlip').addEventListener('click', () => {
      this.stopRec(false);
      this.facing = this.facing === 'environment' ? 'user' : 'environment';
      this.useWide = false;
      this.zoom = 1;
      void this.start();
    });
    this.shutter.addEventListener('click', () => this.onShutter());
    this.ratioBtn.addEventListener('click', () => {
      if (this.rec || this.boothRun) return;
      if (this.booth) this.boothIdx = (this.boothIdx + 1) % boothOpts(this.shots).length;
      else this.ratioIdx = (this.ratioIdx + 1) % RATIOS.length;
      this.updateTools();
    });
    this.shotsBtn.addEventListener('click', () => {
      if (this.boothRun) return;
      this.shots = this.shots === 3 ? 4 : this.shots === 4 ? 6 : 3;
      this.boothIdx = 0;
      this.updateTools();
    });
    this.timerBtn.addEventListener('click', () => {
      this.timerIdx = (this.timerIdx + 1) % TIMERS.length;
      this.updateTools();
    });
    // Lưới mặc định bật; nhớ lựa chọn của em
    if (localStorage.getItem('pl.camGrid') === '0') this.gridEl.setAttribute('hidden', '');
    this.gridBtn.addEventListener('click', () => {
      this.gridEl.toggleAttribute('hidden');
      try { localStorage.setItem('pl.camGrid', this.gridEl.hasAttribute('hidden') ? '0' : '1'); } catch { /* ignore */ }
      this.updateTools();
    });
    this.flashBtn.addEventListener('click', () => this.toggleFlash());
    const expPanel = $<HTMLElement>('camExp');
    const expRange = $<HTMLInputElement>('camExpRange');
    this.expBtn.addEventListener('click', () => {
      expPanel.hidden = !expPanel.hidden;
      this.updateTools();
    });
    expRange.addEventListener('input', () => {
      this.exposure = Number(expRange.value) / 100;
      this.updateTools();
    });
    expRange.addEventListener('dblclick', () => { expRange.value = '0'; this.exposure = 0; this.updateTools(); });
    this.buildDial();
    this.setupZoomDrag();
    // Chụm hai ngón để zoom
    this.stage.addEventListener('pointerdown', (e) => {
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) this.swipe = { x: e.clientX, y: e.clientY, t: performance.now(), ok: true };
      else if (this.swipe) this.swipe.ok = false;
      if (this.pointers.size === 2) this.pinch = { dist: this.pinchDist(), zoom: this.zoom };
    });
    this.stage.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2 && this.pinch.dist > 0) this.setZoom(this.pinch.zoom * (this.pinchDist() / this.pinch.dist));
    });
    const up = (e: PointerEvent) => {
      const sw = this.swipe;
      const wasOnly = this.pointers.size === 1 && this.pointers.has(e.pointerId);
      this.pointers.delete(e.pointerId);
      if (!sw || !sw.ok || !wasOnly || e.type !== 'pointerup') return;
      this.swipe = null;
      const dx = e.clientX - sw.x;
      const dy = e.clientY - sw.y;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.6) this.stepFilter(dx < 0 ? 1 : -1);
    };
    this.stage.addEventListener('pointerup', up);
    this.stage.addEventListener('pointercancel', up);
    this.video.muted = true;
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  private setMode(mode: 'photo' | 'booth' | 'video'): void {
    if (this.rec || this.boothRun) return;
    this.videoMode = mode === 'video';
    this.booth = mode === 'booth';
    this.photoBtn.classList.toggle('on', mode === 'photo');
    this.boothBtn.classList.toggle('on', mode === 'booth');
    this.videoBtn.classList.toggle('on', mode === 'video');
    this.shutter.dataset.mode = mode;
    $<HTMLElement>('camBoothRow').hidden = mode !== 'booth';
    this.updateTools();
  }

  async open(mode: 'photo' | 'booth' | 'video' = 'photo'): Promise<void> {
    this.setMode(mode);
    this.root.hidden = false;
    this.shutter.disabled = true;
    try {
      this.r ??= new Renderer(this.canvas);
    } catch {
      this.msg(this.hooks.t('noWebgl'));
      return;
    }
    this.buildLists();
    this.updateTools();
    this.buildZoom();
    await this.start();
  }

  close(): void {
    if (this.editing) return;
    this.cancelBooth();
    this.stopRec(true);
    this.cancelCount();
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.lightOff();
    // Giữ luồng camera thêm 2 phút để vào lại là có ngay, không phải xin quyền hay khởi động lại
    clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => this.stopStream(), 120000);
    this.root.hidden = true;
  }

  /** Tắt hẳn camera (khi rời app) để tiết kiệm pin và tắt đèn báo camera. */
  release(): void {
    this.close();
    clearTimeout(this.idleTimer);
    this.stopStream();
  }

  /** Thông số bộ lọc kèm mức sáng người dùng chỉnh trên camera. */
  private effParams(): Params {
    const p = cloneParams(this.params);
    p.exposure = Math.max(-1, Math.min(1, p.exposure + this.exposure));
    return p;
  }

  private pinchDist(): number {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  private msg(text: string, fallback = false): void {
    this.msgEl.textContent = text;
    this.msgEl.hidden = !text;
    // Khi camera trong app không mở được, cho đường lui: dùng app Camera của máy
    this.nativeEl.hidden = !fallback;
  }

  private stopStream(): void {
    this.stream?.getTracks().forEach((tr) => tr.stop());
    this.stream = null;
    this.video.srcObject = null;
  }

  private async start(): Promise<void> {
    this.running = false;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.idleTimer);
    const key = `${this.facing}|${this.useWide ? this.wideId : ''}`;
    const live = !!this.stream && this.streamKey === key && this.stream.getTracks().every((tr) => tr.readyState === 'live');
    if (!live) this.stopStream();
    this.shutter.disabled = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.msg(this.hooks.t('camUnsupported'), true);
      return;
    }
    this.msg(this.hooks.t('camStarting'));
    try {
      // Xin độ phân giải cao theo tỉ lệ 4:3 của cảm biến (ảnh tĩnh nét hơn khung 16:9)
      const size = { width: { ideal: 4032 }, height: { ideal: 3024 } };
      const video: MediaTrackConstraints =
        this.useWide && this.wideId ? { deviceId: { exact: this.wideId }, ...size } : { facingMode: { ideal: this.facing }, ...size };
      if (!live) {
        this.stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
        this.streamKey = key;
        this.video.srcObject = this.stream;
      }
      await this.video.play();
      this.canvas.style.transform = this.facing === 'user' ? 'scaleX(-1)' : '';
      void this.findWide();
      this.msg('');
      this.shutter.disabled = false;
      this.running = true;
      this.buildZoom();
      this.loop();
    } catch (e) {
      const name = (e as DOMException).name;
      const key = name === 'NotFoundError' ? 'camNone' : name === 'NotAllowedError' ? 'camDenied' : name === 'NotReadableError' || name === 'AbortError' ? 'camBusy' : 'camUnsupported';
      this.msg(this.hooks.t(key), true);
    }
  }

  /** Tìm ống kính siêu rộng (0,5×) trên máy nếu có. Chỉ biết tên thiết bị sau khi đã được cấp quyền camera. */
  private async findWide(): Promise<void> {
    try {
      const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
      const wide = devs.find((d) => /ultra/i.test(d.label) && !/front|trước/i.test(d.label));
      const id = wide?.deviceId ?? null;
      if (id !== this.wideId) {
        this.wideId = id;
        this.buildZoom();
      }
    } catch {
      /* không liệt kê được thì chỉ dùng zoom số */
    }
  }

  private buildZoom(): void {
    this.zoomEl.textContent = '';
    this.presetBtns = [];
    const steps: { label: string; z: number; wide?: boolean }[] = [];
    if (this.wideId && this.facing === 'environment') steps.push({ label: '0,5', z: 1, wide: true });
    steps.push({ label: '1', z: 1 }, { label: '2', z: 2 }, { label: '3', z: 3 });
    for (const st of steps) {
      const b = document.createElement('button');
      b.textContent = st.label + '×';
      b.addEventListener('click', async () => {
        if (this.zoomDragged) { this.zoomDragged = false; return; }
        const wasWide = this.useWide;
        this.useWide = !!st.wide;
        if (wasWide !== this.useWide) {
          this.zoom = st.z;
          await this.start();
        } else this.animateZoom(st.z);
      });
      this.zoomEl.append(b);
      this.presetBtns.push({ b, z: st.z, wide: !!st.wide });
    }
    // Nút hiện mức zoom hiện tại khi đang ở giữa hai mức có sẵn
    this.curBtn = document.createElement('button');
    this.curBtn.className = 'cur on';
    this.zoomEl.append(this.curBtn);
    this.refreshZoom();
  }

  /** Cập nhật hiển thị zoom tại chỗ (không dựng lại), để kéo/chụm mượt. */
  private refreshZoom(): void {
    let any = false;
    for (const p of this.presetBtns) {
      const on = p.wide === this.useWide && Math.abs(this.zoom - p.z) < 0.04;
      p.b.classList.toggle('on', on);
      if (on) any = true;
    }
    if (this.curBtn) {
      this.curBtn.hidden = any;
      this.curBtn.textContent = this.zoom.toFixed(1).replace('.', ',') + '×';
    }
    this.updateDial();
  }

  private setZoom(z: number): void {
    this.zoom = Math.max(1, Math.min(MAX_ZOOM, z));
    this.refreshZoom();
  }

  private animateZoom(to: number): void {
    cancelAnimationFrame(this.zoomAnim);
    const from = this.zoom;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 260);
      const e = 1 - Math.pow(1 - k, 3);
      this.setZoom(Math.exp(Math.log(from) + (Math.log(to) - Math.log(from)) * e));
      if (k < 1) this.zoomAnim = requestAnimationFrame(step);
    };
    this.zoomAnim = requestAnimationFrame(step);
  }

  // ----- Bánh xe zoom: kéo ngang trên thanh zoom để zoom liên tục -----
  private static DIAL_PX = 150; // số điểm ảnh cho mỗi đơn vị ln(zoom)
  private static DIAL_W = 280;

  private buildDial(): void {
    const px = Camera.DIAL_PX;
    let html = '<div class="dial-track">';
    for (let i = 0; i <= 40; i++) {
      const z = 1 + i * 0.1;
      const major = i % 10 === 0;
      html += `<i class="t${major ? ' major' : i % 5 === 0 ? ' mid' : ''}" style="left:${(Math.log(z) * px).toFixed(1)}px"></i>`;
      if (major) html += `<em style="left:${(Math.log(z) * px).toFixed(1)}px">${z}</em>`;
    }
    html += '</div><u class="dial-mark"></u><b class="dial-val"></b>';
    this.dialEl.innerHTML = html;
  }

  private updateDial(): void {
    const tr = this.dialEl.querySelector<HTMLElement>('.dial-track');
    if (tr) tr.style.transform = `translateX(${Camera.DIAL_W / 2 - Math.log(this.zoom) * Camera.DIAL_PX}px)`;
    const v = this.dialEl.querySelector<HTMLElement>('.dial-val');
    if (v) v.textContent = this.zoom.toFixed(1).replace('.', ',') + '×';
  }

  private setupZoomDrag(): void {
    let x0 = 0;
    let z0 = 1;
    let id = -1;
    const stop = (e: Event) => e.stopPropagation();
    this.zoomEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      id = e.pointerId;
      x0 = e.clientX;
      z0 = this.zoom;
      this.zoomDragged = false;
    });
    this.zoomEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0;
      if (!this.dialOpen) {
        if (Math.abs(dx) < 8) return;
        this.dialOpen = true;
        this.zoomDragged = true;
        cancelAnimationFrame(this.zoomAnim);
        clearTimeout(this.dialTimer);
        this.dialEl.hidden = false;
        this.zoomEl.setPointerCapture(e.pointerId);
      }
      this.setZoom(Math.exp(Math.log(z0) - dx / Camera.DIAL_PX));
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (this.dialOpen) {
        this.dialOpen = false;
        this.dialTimer = window.setTimeout(() => { this.dialEl.hidden = true; }, 700);
      }
    };
    this.zoomEl.addEventListener('pointerup', (e) => { stop(e); end(e); });
    this.zoomEl.addEventListener('pointercancel', end);
  }

  // ----- Flash -----
  private hasTorch(): boolean {
    const tr = this.stream?.getVideoTracks()[0];
    const caps = tr?.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined;
    return !!caps?.torch;
  }

  private async setTorch(on: boolean): Promise<void> {
    const tr = this.stream?.getVideoTracks()[0];
    if (!tr) return;
    try {
      await tr.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
    } catch {
      /* máy không hỗ trợ */
    }
  }

  private toggleFlash(): void {
    const rear = this.facing === 'environment';
    if (!this.lightOn && rear && !this.hasTorch()) {
      this.hooks.toast(this.hooks.t('camFlashNo'));
      return;
    }
    this.lightOn = !this.lightOn;
    this.updateTools();
  }

  /** Bật đèn (đèn pin sau, hoặc làm sáng màn hình khi dùng camera trước) trước khi chụp. */
  private async lightUp(): Promise<void> {
    if (!this.lightOn) return;
    if (this.facing === 'environment') {
      if (!this.hasTorch()) return;
      await this.setTorch(true);
      await new Promise((r) => setTimeout(r, 450));
    } else {
      this.screenFlash.hidden = false;
      await new Promise((r) => setTimeout(r, 380));
    }
  }

  private lightOff(): void {
    this.screenFlash.hidden = true;
    if (this.facing === 'environment' && this.hasTorch()) void this.setTorch(false);
  }

  private updateTools(): void {
    this.ratioBtn.textContent = this.booth ? this.boothOpt().label : RATIOS[this.ratioIdx].label;
    this.shotsBtn.hidden = !this.booth;
    this.shotsBtn.textContent = this.hooks.t('shotsN').replace('{n}', String(this.shots));
    const secs = TIMERS[this.timerIdx];
    this.timerBtn.dataset.s = secs ? `${secs}s` : '';
    this.timerBtn.classList.toggle('on', secs > 0);
    this.gridBtn.classList.toggle('on', !this.gridEl.hasAttribute('hidden'));
    this.flashBtn.classList.toggle('on', this.lightOn);
    this.expBtn.classList.toggle('on', this.exposure !== 0 || !$<HTMLElement>('camExp').hidden);
    // Chỉ kiểu VHS mới in dấu ngày giờ của máy.
    const cur = this.presetId ? this.hooks.presets().find((x) => x.id === this.presetId) : null;
    const mode = cur?.stamp || 0;
    const lines = stampLines(mode, new Date());
    this.stampEl.hidden = !lines.length;
    this.stampEl.dataset.mode = String(mode);
    this.stampEl.textContent = lines.join('\n');
  }

  private boothOpt(): BoothOpt {
    const o = boothOpts(this.shots);
    return o[this.boothIdx % o.length];
  }

  /** Vùng cắt (theo tỉ lệ 0..1 của khung hình gốc) cho tỉ lệ khung và mức zoom hiện tại. */
  private cropRect(native = false): { x: number; y: number; w: number; h: number; pw: number; ph: number } {
    const vw = this.video.videoWidth;
    const vh = this.video.videoHeight;
    // Photobooth: xem trước theo tỉ lệ ô; khung chụp thật giữ nguyên tỉ lệ camera để ô nào cũng cắt lại được
    const target = this.booth && !native ? this.boothOpt().ratio : this.booth ? vw / vh : RATIOS[this.ratioIdx].value ?? vw / vh;
    let cw = vw;
    let ch = vw / target;
    if (ch > vh) {
      ch = vh;
      cw = vh * target;
    }
    cw /= this.zoom;
    ch /= this.zoom;
    return { x: (vw - cw) / 2 / vw, y: (vh - ch) / 2 / vh, w: cw / vw, h: ch / vh, pw: cw, ph: ch };
  }

  private loop = (): void => {
    if (!this.running || !this.r) return;
    const v = this.video;
    if (v.readyState >= 2 && v.videoWidth > 0) {
      const c = this.cropRect();
      this.fit(c.pw / c.ph);
      this.r.updateVideo(v);
      this.r.setCrop(c.x, c.y, c.w, c.h);
      const cur = this.exposure ? this.effParams() : this.params;
      const w = this.wipe;
      const k = w ? Math.min(1, (performance.now() - w.t0) / 420) : 1;
      if (w && k < 1) {
        // đường quét chạy từ mép vuốt tới: bên này là bộ lọc mới, bên kia vẫn là bộ lọc cũ
        const e = 1 - Math.pow(1 - k, 3);
        const x = w.dir > 0 ? 1 - e : e;
        const old = cloneParams(w.from);
        if (this.exposure) old.exposure = Math.max(-1, Math.min(1, old.exposure + this.exposure));
        const [oc, nc]: [[number, number], [number, number]] = w.dir > 0 ? [[0, x], [x, 1]] : [[x, 1], [0, x]];
        this.r.draw(old, { clip: oc });
        this.r.draw(cur, { clip: nc });
        this.wipeLine.style.left = `${x * 100}%`;
        this.wipeLine.hidden = false;
      } else {
        this.r.draw(cur, {});
        if (w) {
          this.wipe = null;
          this.wipeLine.hidden = true;
        }
      }
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  private fit(ar: number): void {
    const bw = this.stage.clientWidth;
    const bh = this.stage.clientHeight;
    if (bw <= 0 || bh <= 0) return;
    let w = bw;
    let h = w / ar;
    if (h > bh) { h = bh; w = h * ar; }
    const view = this.canvas.parentElement as HTMLElement;
    view.style.width = `${Math.floor(w)}px`;
    view.style.height = `${Math.floor(h)}px`;
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    let pw = Math.round(w * dpr);
    let ph = Math.round(h * dpr);
    const cap = 1800 / Math.max(pw, ph);
    if (cap < 1) { pw = Math.round(pw * cap); ph = Math.round(ph * cap); }
    this.r!.resize(Math.max(1, pw), Math.max(1, ph));
  }

  private onShutter(): void {
    if (this.rec) {
      this.stopRec(false);
      return;
    }
    if (this.boothRun) {
      this.cancelBooth();
      return;
    }
    if (this.booth) {
      void this.startBooth();
      return;
    }
    if (this.videoMode) {
      void this.startRec();
      return;
    }
    if (this.counting) {
      this.cancelCount();
      return;
    }
    const secs = TIMERS[this.timerIdx];
    if (!secs) {
      this.capture();
      return;
    }
    let left = secs;
    this.countEl.textContent = String(left);
    this.countEl.hidden = false;
    this.counting = window.setInterval(() => {
      left--;
      if (left <= 0) {
        this.cancelCount();
        this.capture();
      } else {
        this.countEl.textContent = String(left);
      }
    }, 1000);
  }

  private async startRec(): Promise<void> {
    if (this.lightOn) {
      if (this.facing === 'environment') void this.setTorch(true);
      else this.screenFlash.hidden = false;
    }
    if (typeof MediaRecorder === 'undefined' || typeof this.canvas.captureStream !== 'function') {
      this.hooks.toast(this.hooks.t('videoFail'));
      return;
    }
    const out = this.canvas.captureStream(30);
    try {
      this.mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mic.getAudioTracks().forEach((tr) => out.addTrack(tr));
    } catch {
      this.mic = null; // không cho dùng micro thì quay không tiếng
    }
    const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(out, type ? { mimeType: type, videoBitsPerSecond: 16_000_000 } : undefined);
    } catch {
      this.hooks.toast(this.hooks.t('videoFail'));
      this.mic?.getTracks().forEach((tr) => tr.stop());
      return;
    }
    this.recChunks = [];
    this.recDiscard = false;
    rec.ondataavailable = (e) => { if (e.data.size) this.recChunks.push(e.data); };
    rec.onstop = () => {
      this.mic?.getTracks().forEach((tr) => tr.stop());
      this.mic = null;
      const mime = rec.mimeType || type || 'video/mp4';
      if (!this.recDiscard && this.recChunks.length) this.hooks.onVideo(new Blob(this.recChunks, { type: mime }), mime);
      this.recChunks = [];
    };
    rec.start(500);
    this.rec = rec;
    this.shutter.dataset.rec = '1';
    const t0 = Date.now();
    const tick = () => {
      const s = Math.floor((Date.now() - t0) / 1000);
      this.recEl.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    };
    tick();
    this.recEl.hidden = false;
    this.recTimer = window.setInterval(tick, 500);
  }

  private stopRec(discard: boolean): void {
    if (!this.rec) return;
    this.lightOff();
    this.recDiscard = discard;
    clearInterval(this.recTimer);
    this.recEl.hidden = true;
    delete this.shutter.dataset.rec;
    const r = this.rec;
    this.rec = null;
    if (r.state !== 'inactive') r.stop();
  }

  private cancelCount(): void {
    if (this.counting) clearInterval(this.counting);
    this.counting = 0;
    this.countEl.hidden = true;
  }

  /** Cắt khung hình hiện tại của camera theo tỉ lệ và mức zoom đang chọn. */
  private grab(): HTMLCanvasElement | null {
    const v = this.video;
    if (!v.videoWidth) return null;
    const c = this.cropRect(this.booth);
    const out = document.createElement('canvas');
    // Photobooth giữ tới 6 tấm cùng lúc: thu về ~2000px cạnh dài để không tràn bộ nhớ canvas của iPhone
    const k = this.booth ? Math.min(1, 2000 / Math.max(c.pw, c.ph)) : 1;
    out.width = Math.round(c.pw * k);
    out.height = Math.round(c.ph * k);
    out.getContext('2d')!.drawImage(v, c.x * v.videoWidth, c.y * v.videoHeight, c.pw, c.ph, 0, 0, out.width, out.height);
    sharpen(out);
    this.stage.classList.add('flash');
    setTimeout(() => this.stage.classList.remove('flash'), 160);
    return out;
  }

  private async capture(): Promise<void> {
    await this.lightUp();
    const out = this.grab();
    this.lightOff();
    if (!out) return;
    const params = this.effParams();
    const id = this.presetId;
    this.close();
    this.hooks.onCapture(out, params, id);
  }

  /** Photobooth: chụp liên tiếp 4 tấm (đếm ngược 3 giây mỗi tấm) rồi ghép thành một dải ảnh dọc. */
  private async startBooth(): Promise<void> {
    const run = ++this.boothId;
    this.boothRun = run;
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    const SHOTS = this.shots;
    const frames: HTMLCanvasElement[] = [];
    this.shutter.dataset.rec = '1';
    this.recEl.hidden = false;
    for (let i = 0; i < SHOTS; i++) {
      this.recEl.textContent = `${i + 1}/${SHOTS}`;
      for (let s = 3; s > 0; s--) {
        if (run !== this.boothId) return;
        this.countEl.textContent = String(s);
        this.countEl.hidden = false;
        await wait(1000);
      }
      if (run !== this.boothId) return;
      this.countEl.hidden = true;
      await this.lightUp();
      if (run !== this.boothId) { this.lightOff(); return; }
      const f = this.grab();
      this.lightOff();
      if (f) frames.push(f);
      await wait(500);
    }
    if (run !== this.boothId) return;
    const params = this.effParams();
    const id = this.presetId;
    const strip = await this.composeStrip(frames, this.boothIdx, true);
    if (run !== this.boothId) return;
    if (!strip) {
      this.cancelBooth();
      if (!this.stream) void this.start(); // camera có thể đã tắt khi em rời app lúc đang chỉnh
      return;
    }
    this.close();
    this.hooks.onCapture(strip, params, id, false, true);
  }

  private cancelBooth(): void {
    if (!this.boothRun) return;
    this.boothId++; // phiên đang chạy sẽ tự dừng
    this.boothRun = 0;
    this.countEl.hidden = true;
    this.recEl.hidden = true;
    delete this.shutter.dataset.rec;
  }

  /** Ghép 3–6 ảnh có sẵn trong máy thành tấm photobooth (mỗi ảnh được cắt ngang 4:3). */
  private async boothFromFiles(files: File[]): Promise<void> {
    if (files.length < 3) { this.msg(this.hooks.t('boothNeed')); setTimeout(() => this.msg(''), 2500); return; }
    const frames: HTMLCanvasElement[] = [];
    for (const f of files.slice(0, 6)) {
      try {
        const bmp = await createImageBitmap(f);
        const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas');
        // giữ nguyên cả bức ảnh: ô sẽ phủ kín và em kéo để chọn phần cần lấy
        c.width = Math.round(bmp.width * k);
        c.height = Math.round(bmp.height * k);
        c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
        bmp.close();
        frames.push(c);
      } catch { this.msg(this.hooks.t('boothNeed')); return; }
    }
    const strip = await this.composeStrip(frames, frames.length === this.shots ? this.boothIdx : 0);
    if (!strip) return;
    const params = this.effParams();
    const id = this.presetId;
    this.close();
    this.hooks.onCapture(strip, params, id, false, true);
  }

  /** Ghép 3–4 ảnh thành một tấm duy nhất. Mở màn chỉnh: đổi bố cục, kéo ảnh trong ô, phóng to. Trả null nếu quay lại. */
  private composeStrip(frames: HTMLCanvasElement[], startIdx = 0, retake = false): Promise<HTMLCanvasElement | null> {
    if (!frames.length) return Promise.resolve(null);
    const t = this.hooks.t;
    const n = frames.length;
    const opts = boothOpts(n);
    let oi = startIdx % opts.length;
    let ar = opts[oi].ratio;
    let layout: BoothLayout = opts[oi].layout;
    const baseOf = (): number => Math.round(Math.min(frames[0].width, frames[0].height * ar));
    const cells: BoothCell[] = frames.map((src) => ({ src, zoom: 1, ox: 0, oy: 0, flip: false, light: 0 }));
    let sel = 0;
    const style: BoothStyle = { gap: GAP_COLORS[0], round: false };
    let swapArmed = false;

    const ov = document.createElement('div');
    ov.id = 'boothEdit';
    const hint = document.createElement('p');
    hint.className = 'be-hint';
    hint.textContent = t('editHint');
    const stage = document.createElement('div');
    stage.className = 'be-stage';
    const cv = document.createElement('canvas');
    stage.append(cv);
    const layRow = document.createElement('div');
    layRow.className = 'be-row';
    const chips: HTMLButtonElement[] = [];
    opts.forEach((o, i) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = `${t(o.layout === 'strip' ? 'layStrip' : o.layout === 'row' ? 'layRow' : n >= 5 ? 'layGrid6' : 'layGrid')} · ${o.label}`;
      b.addEventListener('click', () => {
        oi = i;
        ar = o.ratio;
        layout = o.layout;
        for (const c of cells) { c.ox = 0; c.oy = 0; c.zoom = 1; }
        paint();
      });
      chips.push(b);
      layRow.append(b);
    });
    // Màu khe, bo góc ô, lật, đổi chỗ
    const styleRow = document.createElement('div');
    styleRow.className = 'be-row';
    const gapBtns = GAP_COLORS.map((col) => {
      const b = document.createElement('button');
      b.className = 'swatch';
      b.style.background = col;
      b.setAttribute('aria-label', t('editGap'));
      b.addEventListener('click', () => { style.gap = col; paint(); });
      styleRow.append(b);
      return b;
    });
    const mkChip = (label: string, fn: () => void): HTMLButtonElement => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = label;
      b.addEventListener('click', fn);
      return b;
    };
    const roundChip = mkChip(t('editRound'), () => { style.round = !style.round; paint(); });
    const flipChip = mkChip(t('editFlip'), () => { cells[sel].flip = !cells[sel].flip; paint(); });
    const swapChip = mkChip(t('editSwap'), () => { swapArmed = !swapArmed; paint(); });
    const toolRow = document.createElement('div');
    toolRow.className = 'be-row';
    toolRow.append(roundChip, flipChip, swapChip);
    const lightWrap = document.createElement('div');
    lightWrap.className = 'be-zoom';
    const light = document.createElement('input');
    light.type = 'range';
    light.min = '-100';
    light.max = '100';
    light.value = '0';
    light.setAttribute('aria-label', t('editLight'));
    lightWrap.append(light);
    const zoomWrap = document.createElement('div');
    zoomWrap.className = 'be-zoom';
    const zoom = document.createElement('input');
    zoom.type = 'range';
    zoom.min = '100';
    zoom.max = '300';
    zoom.value = '100';
    zoom.setAttribute('aria-label', t('editZoom'));
    zoomWrap.append(zoom);
    const actions = document.createElement('div');
    actions.className = 'be-actions';
    const back = document.createElement('button');
    back.className = 'btn';
    back.textContent = t(retake ? 'editRetake' : 'editBack'); // chụp xong rồi quay lại thì phải chụp lại: nói rõ trên nút
    const done = document.createElement('button');
    done.className = 'btn primary';
    done.textContent = t('editDone');
    actions.append(back, done);
    ov.append(hint, stage, layRow, styleRow, toolRow, zoomWrap, lightWrap, actions);
    this.root.append(ov);
    this.editing = true;

    let geom = boothGeom(n, layout, ar, baseOf());
    const paint = (): void => {
      geom = boothGeom(n, layout, ar, baseOf());
      const k = Math.min(1, 1100 / Math.max(geom.W, geom.H));
      cv.width = Math.max(1, Math.round(geom.W * k));
      cv.height = Math.max(1, Math.round(geom.H * k));
      const ctx = cv.getContext('2d')!;
      ctx.scale(k, k);
      drawBooth(ctx, cells, geom, style);
      const p = geom.pos(sel);
      ctx.strokeStyle = '#e0a030';
      ctx.lineWidth = Math.max(3, geom.cw * 0.012);
      ctx.strokeRect(p.x + ctx.lineWidth / 2, p.y + ctx.lineWidth / 2, geom.cw - ctx.lineWidth, geom.ch - ctx.lineWidth);
      chips.forEach((b, i) => b.classList.toggle('active', i === oi));
      zoom.value = String(Math.round(cells[sel].zoom * 100));
      light.value = String(Math.round(cells[sel].light * 100));
      gapBtns.forEach((b, i) => b.classList.toggle('active', GAP_COLORS[i] === style.gap));
      roundChip.classList.toggle('active', style.round);
      flipChip.classList.toggle('active', cells[sel].flip);
      swapChip.classList.toggle('active', swapArmed);
    };

    // Kéo để dời ảnh trong ô đang chạm
    let drag: { id: number; x: number; y: number } | null = null;
    const cellAt = (e: PointerEvent): number => {
      const r = cv.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * geom.W;
      const py = ((e.clientY - r.top) / r.height) * geom.H;
      for (let i = 0; i < n; i++) {
        const p = geom.pos(i);
        if (px >= p.x && px <= p.x + geom.cw && py >= p.y && py <= p.y + geom.ch) return i;
      }
      return -1;
    };
    cv.addEventListener('pointerdown', (e) => {
      const i = cellAt(e);
      if (i < 0) return;
      if (swapArmed && i !== sel) {
        [cells[sel], cells[i]] = [cells[i], cells[sel]];
        swapArmed = false;
        sel = i;
        paint();
        return;
      }
      sel = i;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      cv.setPointerCapture(e.pointerId);
      paint();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const r = cv.getBoundingClientRect();
      const c = cells[sel];
      c.ox += (e.clientX - drag.x) / ((r.width * geom.cw) / geom.W);
      c.oy += (e.clientY - drag.y) / ((r.height * geom.ch) / geom.H);
      drag.x = e.clientX;
      drag.y = e.clientY;
      clampCell(c, geom);
      paint();
    });
    const end = (e: PointerEvent): void => { if (drag && e.pointerId === drag.id) drag = null; };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    zoom.addEventListener('input', () => {
      const c = cells[sel];
      c.zoom = Number(zoom.value) / 100;
      clampCell(c, geom);
      paint();
    });
    light.addEventListener('input', () => { cells[sel].light = Number(light.value) / 100; paint(); });
    paint();

    return new Promise((resolve) => {
      const finish = (ok: boolean): void => {
        let out: HTMLCanvasElement | null = null;
        if (ok) {
          out = document.createElement('canvas');
          out.width = geom.W;
          out.height = geom.H;
          drawBooth(out.getContext('2d')!, cells, geom, style);
        }
        this.editing = false;
        ov.remove();
        resolve(out);
      };
      done.addEventListener('click', () => finish(true));
      back.addEventListener('click', () => finish(false));
    });
  }

  private choose(id: string | null): void {
    this.presetId = id;
    const found = id ? this.hooks.presets().find((x) => x.id === id) : null;
    this.params = found ? mixParams(DEFAULTS, found.p, 1) : cloneParams(DEFAULTS);
    this.listEl.querySelectorAll<HTMLElement>('.chip').forEach((el) => el.classList.toggle('active', el.dataset.id === (id ?? '')));
    this.updateTools();
  }

  private buildLists(): void {
    const t = this.hooks.t;
    this.listEl.textContent = '';
    const make = (id: string | null, name: string) => {
      const b = document.createElement('button');
      b.className = 'chip' + (id === this.presetId ? ' active' : '');
      b.dataset.id = id ?? '';
      b.textContent = name;
      b.addEventListener('click', () => this.choose(id));
      this.listEl.append(b);
    };
    make(null, t('none'));
    // Camera chỉ hiện một vài kiểu được ưa chuộng cho gọn; thêm các bộ lọc em tự lưu. Đủ bộ lọc vẫn nằm trong phần chỉnh ảnh.
    const favourites = ['kodak-gold', 'portra', 'fuji-400h', 'ccd-2000', 'vhs', 'leica-m', 'mono-soft', 'pastel'];
    const all = this.hooks.presets();
    for (const id of favourites) {
      const p = all.find((x) => x.id === id);
      if (p) make(p.id, p.name);
    }
    for (const p of all) if (p.cat === 'mine') make(p.id, p.name);
    this.listEl.querySelector('.chip.active')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
}
