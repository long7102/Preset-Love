// Camera trực tiếp: mở camera, áp bộ lọc theo thời gian thực bằng cùng shader với phần chỉnh ảnh, rồi chụp.
// Ảnh chụp được chuyển sang phần chỉnh ảnh cùng bộ lọc đang chọn, nên vẫn chỉnh tiếp và lưu như ảnh thường.
import { Renderer } from './renderer';
import { DEFAULTS, Params, cloneParams, mixParams } from './params';

export interface CamPreset {
  id: string;
  name: string;
  cat: string;
  p: Params;
}

export interface CameraHooks {
  presets: () => CamPreset[];
  t: (key: string) => string;
  toast: (msg: string) => void;
  /** Ảnh gốc (chưa lọc) vừa chụp, cùng bộ lọc đang chọn. */
  onCapture: (frame: HTMLCanvasElement, params: Params, presetId: string | null) => void;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export class Camera {
  private root = $('cam');
  private canvas = $<HTMLCanvasElement>('camView');
  private stage = $('camStage');
  private video = $<HTMLVideoElement>('camVideo');
  private msgEl = $('camMsg');
  private listEl = $('camPresets');
  private shutter = $<HTMLButtonElement>('camShutter');
  private r: Renderer | null = null;
  private stream: MediaStream | null = null;
  private facing: 'environment' | 'user' = 'environment';
  private params = cloneParams(DEFAULTS);
  private presetId: string | null = null;
  private raf = 0;
  private running = false;

  constructor(private hooks: CameraHooks) {
    $('camClose').addEventListener('click', () => this.close());
    $('camFlip').addEventListener('click', () => {
      this.facing = this.facing === 'environment' ? 'user' : 'environment';
      void this.start();
    });
    this.shutter.addEventListener('click', () => this.capture());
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
    await this.start();
  }

  close(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.stopStream();
    this.root.hidden = true;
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
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: this.facing }, width: { ideal: 3840 }, height: { ideal: 2160 } },
        audio: false,
      });
      this.video.srcObject = this.stream;
      await this.video.play();
      this.canvas.style.transform = this.facing === 'user' ? 'scaleX(-1)' : '';
      this.msg('');
      this.shutter.disabled = false;
      this.running = true;
      this.loop();
    } catch (e) {
      const name = (e as DOMException).name;
      this.msg(this.hooks.t(name === 'NotFoundError' ? 'camNone' : name === 'NotAllowedError' ? 'camDenied' : 'camUnsupported'));
    }
  }

  private loop = (): void => {
    if (!this.running || !this.r) return;
    const v = this.video;
    if (v.readyState >= 2 && v.videoWidth > 0) {
      this.fit(v.videoWidth / v.videoHeight);
      this.r.updateVideo(v);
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
    this.canvas.style.width = `${Math.floor(w)}px`;
    this.canvas.style.height = `${Math.floor(h)}px`;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let pw = Math.round(w * dpr);
    let ph = Math.round(h * dpr);
    const cap = 1440 / Math.max(pw, ph);
    if (cap < 1) { pw = Math.round(pw * cap); ph = Math.round(ph * cap); }
    this.r!.resize(Math.max(1, pw), Math.max(1, ph));
  }

  private capture(): void {
    const v = this.video;
    if (!v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    this.stage.classList.add('flash');
    const params = cloneParams(this.params);
    const id = this.presetId;
    setTimeout(() => this.stage.classList.remove('flash'), 160);
    this.close();
    this.hooks.onCapture(c, params, id);
  }

  private choose(id: string | null): void {
    this.presetId = id;
    const found = id ? this.hooks.presets().find((x) => x.id === id) : null;
    this.params = found ? mixParams(DEFAULTS, found.p, 1) : cloneParams(DEFAULTS);
    this.listEl.querySelectorAll<HTMLElement>('.chip').forEach((el) => el.classList.toggle('active', el.dataset.id === (id ?? '')));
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
    const favourites = ['kodak-gold', 'portra', 'fuji-400h', 'ccd-2000', 'instax', 'leica-m', 'mono-soft', 'pastel'];
    const all = this.hooks.presets();
    for (const id of favourites) {
      const p = all.find((x) => x.id === id);
      if (p) make(p.id, p.name);
    }
    for (const p of all) if (p.cat === 'mine') make(p.id, p.name);
    this.listEl.querySelector('.chip.active')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
}
