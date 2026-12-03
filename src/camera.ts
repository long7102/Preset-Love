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
  onCapture: (frame: HTMLCanvasElement, params: Params, presetId: string | null) => void;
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

export class Camera {
  private root = $<HTMLElement>('cam');
  private canvas = $<HTMLCanvasElement>('camView');
  private stage = $<HTMLElement>('camStage');
  private video = $<HTMLVideoElement>('camVideo');
  private msgEl = $<HTMLElement>('camMsg');
  private listEl = $<HTMLElement>('camPresets');
  private shutter = $<HTMLButtonElement>('camShutter');
  private gridEl = $<SVGElement>('camGrid');
  private countEl = $<HTMLElement>('camCount');
  private ratioBtn = $<HTMLElement>('camRatio');
  private timerBtn = $<HTMLElement>('camTimer');
  private stampEl = $<HTMLElement>('camStampText');
  private gridBtn = $<HTMLElement>('camGridBtn');
  private zoomEl = $<HTMLElement>('camZoom');
  private recEl = $<HTMLElement>('camRec');
  private photoBtn = $<HTMLElement>('camModePhoto');
  private videoBtn = $<HTMLElement>('camModeVideo');
  private videoMode = false;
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
  private timerIdx = 0;
  private zoom = 1;
  private counting = 0;
  private raf = 0;
  private running = false;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch = { dist: 0, zoom: 1 };

  constructor(private hooks: CameraHooks) {
    $('camClose').addEventListener('click', () => this.close());
    const setMode = (video: boolean) => {
      if (this.rec) return;
      this.videoMode = video;
      this.photoBtn.classList.toggle('on', !video);
      this.videoBtn.classList.toggle('on', video);
      this.shutter.dataset.mode = video ? 'video' : 'photo';
    };
    this.photoBtn.addEventListener('click', () => setMode(false));
    this.videoBtn.addEventListener('click', () => setMode(true));
    $('camFlip').addEventListener('click', () => {
      this.stopRec(false);
      this.facing = this.facing === 'environment' ? 'user' : 'environment';
      this.useWide = false;
      this.zoom = 1;
      void this.start();
    });
    this.shutter.addEventListener('click', () => this.onShutter());
    this.ratioBtn.addEventListener('click', () => {
      if (this.rec) return;
      this.ratioIdx = (this.ratioIdx + 1) % RATIOS.length;
      this.updateTools();
    });
    this.timerBtn.addEventListener('click', () => {
      this.timerIdx = (this.timerIdx + 1) % TIMERS.length;
      this.updateTools();
    });
    this.gridBtn.addEventListener('click', () => {
      this.gridEl.toggleAttribute('hidden');
      this.updateTools();
    });
    // Chụm hai ngón để zoom
    this.stage.addEventListener('pointerdown', (e) => {
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2) this.pinch = { dist: this.pinchDist(), zoom: this.zoom };
    });
    this.stage.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2 && this.pinch.dist > 0) this.setZoom(this.pinch.zoom * (this.pinchDist() / this.pinch.dist));
    });
    const up = (e: PointerEvent) => this.pointers.delete(e.pointerId);
    this.stage.addEventListener('pointerup', up);
    this.stage.addEventListener('pointercancel', up);
    this.video.muted = true;
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  async open(): Promise<void> {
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
    this.stopRec(true);
    this.cancelCount();
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.stopStream();
    this.root.hidden = true;
  }

  private pinchDist(): number {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  private msg(text: string): void {
    this.msgEl.textContent = text;
    this.msgEl.hidden = !text;
  }

  private stopStream(): void {
    this.stream?.getTracks().forEach((tr) => tr.stop());
    this.stream = null;
    this.video.srcObject = null;
  }

  private async start(): Promise<void> {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.stopStream();
    this.shutter.disabled = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.msg(this.hooks.t('camUnsupported'));
      return;
    }
    this.msg(this.hooks.t('camStarting'));
    try {
      const size = { width: { ideal: 3840 }, height: { ideal: 2160 } };
      const video: MediaTrackConstraints =
        this.useWide && this.wideId ? { deviceId: { exact: this.wideId }, ...size } : { facingMode: { ideal: this.facing }, ...size };
      this.stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
      this.video.srcObject = this.stream;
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
      this.msg(this.hooks.t(name === 'NotFoundError' ? 'camNone' : name === 'NotAllowedError' ? 'camDenied' : 'camUnsupported'));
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
    const steps: { label: string; z: number; wide?: boolean }[] = [];
    if (this.wideId && this.facing === 'environment') steps.push({ label: '0,5', z: 1, wide: true });
    steps.push({ label: '1', z: 1 }, { label: '2', z: 2 }, { label: '3', z: 3 });
    for (const s of steps) {
      const b = document.createElement('button');
      b.textContent = s.label + '×';
      const active = (s.wide ?? false) === this.useWide && Math.abs(this.zoom - s.z) < 0.05;
      b.className = active ? 'on' : '';
      b.addEventListener('click', async () => {
        const wasWide = this.useWide;
        this.useWide = !!s.wide;
        this.zoom = s.z;
        if (wasWide !== this.useWide) await this.start();
        else this.buildZoom();
      });
      this.zoomEl.append(b);
    }
  }

  private setZoom(z: number): void {
    this.zoom = Math.max(1, Math.min(MAX_ZOOM, z));
    this.buildZoom();
  }

  private updateTools(): void {
    this.ratioBtn.textContent = RATIOS[this.ratioIdx].label;
    const secs = TIMERS[this.timerIdx];
    this.timerBtn.dataset.s = secs ? `${secs}s` : '';
    this.timerBtn.classList.toggle('on', secs > 0);
    this.gridBtn.classList.toggle('on', !this.gridEl.hasAttribute('hidden'));
    // Ảnh chụp bằng camera luôn có dấu ngày giờ của máy; kiểu VHS thì in kiểu băng từ.
    const cur = this.presetId ? this.hooks.presets().find((x) => x.id === this.presetId) : null;
    const mode = cur?.stamp || 2;
    const lines = stampLines(mode, new Date());
    this.stampEl.hidden = !lines.length;
    this.stampEl.dataset.mode = String(mode);
    this.stampEl.textContent = lines.join('\n');
  }

  /** Vùng cắt (theo tỉ lệ 0..1 của khung hình gốc) cho tỉ lệ khung và mức zoom hiện tại. */
  private cropRect(): { x: number; y: number; w: number; h: number; pw: number; ph: number } {
    const vw = this.video.videoWidth;
    const vh = this.video.videoHeight;
    const target = RATIOS[this.ratioIdx].value ?? vw / vh;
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
      this.r.draw(this.params, {});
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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let pw = Math.round(w * dpr);
    let ph = Math.round(h * dpr);
    const cap = 1440 / Math.max(pw, ph);
    if (cap < 1) { pw = Math.round(pw * cap); ph = Math.round(ph * cap); }
    this.r!.resize(Math.max(1, pw), Math.max(1, ph));
  }

  private onShutter(): void {
    if (this.rec) {
      this.stopRec(false);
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

  private capture(): void {
    const v = this.video;
    if (!v.videoWidth) return;
    const c = this.cropRect();
    const out = document.createElement('canvas');
    out.width = Math.round(c.pw);
    out.height = Math.round(c.ph);
    out.getContext('2d')!.drawImage(v, c.x * v.videoWidth, c.y * v.videoHeight, c.pw, c.ph, 0, 0, out.width, out.height);
    this.stage.classList.add('flash');
    const params = cloneParams(this.params);
    const id = this.presetId;
    setTimeout(() => this.stage.classList.remove('flash'), 160);
    this.close();
    this.hooks.onCapture(out, params, id);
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
    // Camera chỉ hiện một vài kiểu được ưa chuộng cho gọn; thêm các bộ lọc bạn tự lưu. Đủ bộ lọc vẫn nằm trong phần chỉnh ảnh.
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
