// Hình nền chill: ẩn hết giao diện, phát video nền lặp vô hạn (không tiếng).
// Có hai video, nút chuyển để đổi qua lại, nút tạm dừng và nút âm thanh nền (gió, sóng nhẹ, mặc định tắt).
// Video nằm trong bản build nên dùng được cả khi không có mạng. Chạm vào màn hình để quay lại.
import { t } from './i18n';

const VIDS = import.meta.glob('./assets/chill-*.mp4', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const CLIPS = [
  { id: 'moon', url: VIDS['./assets/chill-moon.mp4'], pos: '68% 50%' }, // trên điện thoại (dọc) video bị cắt hai bên: giữ mặt trăng trong khung
  { id: 'cat', url: VIDS['./assets/chill-cat.mp4'], pos: '78% 50%' }, // giữ chú mèo trong khung
].filter((c) => c.url);
const CLIP_KEY = 'pl.chillClip';

// Âm thanh nền êm: gió và sóng nước nhẹ, tạo bằng nhiễu lọc thấp, đổi âm lượng chậm theo nhịp sóng.
// Mặc định tắt; trạng thái bật/tắt được nhớ lại.
const SOUND_KEY = 'pl.chillSound';
function startAmbient(): () => void {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ac = new AC();
  const len = ac.sampleRate * 6;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  // nối đầu-cuối cho liền mạch
  const fade = 4000;
  for (let i = 0; i < fade; i++) { const k = i / fade; d[len - fade + i] = d[len - fade + i] * (1 - k) + d[i] * k; }
  const layer = (freq: number, gain: number, lfoHz: number, lfoAmt: number): GainNode => {
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopEnd = (len - fade) / ac.sampleRate;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = freq;
    const g = ac.createGain();
    g.gain.value = gain;
    const lfo = ac.createOscillator();
    lfo.frequency.value = lfoHz;
    const la = ac.createGain();
    la.gain.value = lfoAmt;
    lfo.connect(la).connect(g.gain);
    src.connect(lp).connect(g).connect(ac.destination);
    src.start(Math.random() * 3);
    lfo.start();
    return g;
  };
  layer(420, 0.1, 0.125, 0.05); // sóng, nhịp 8 giây
  layer(900, 0.04, 0.07, 0.025); // gió
  void ac.resume();
  return () => { void ac.close(); };
}
let open = false;


export function openChill(): void {
  if (open || !CLIPS.length) return;
  open = true;
  const root = document.createElement('div');
  root.id = 'chill';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', t('chill'));

  const vid = document.createElement('video');
  vid.muted = true;
  vid.loop = true;
  vid.autoplay = true;
  vid.playsInline = true;
  vid.setAttribute('playsinline', '');
  vid.setAttribute('webkit-playsinline', '');
  vid.disablePictureInPicture = true;
  vid.preload = 'auto';
  let idx = 0;
  try { idx = Math.max(0, CLIPS.findIndex((c) => c.id === localStorage.getItem(CLIP_KEY))); } catch { /* bỏ qua */ }
  const setClip = (i: number): void => {
    idx = (i + CLIPS.length) % CLIPS.length;
    vid.classList.remove('ready');
    vid.style.objectPosition = CLIPS[idx].pos;
    vid.src = CLIPS[idx].url;
    void vid.play().catch(() => undefined);
    try { localStorage.setItem(CLIP_KEY, CLIPS[idx].id); } catch { /* bỏ qua */ }
  };
  vid.addEventListener('playing', () => vid.classList.add('ready'));
  setClip(idx);

  const hint = document.createElement('p');
  hint.className = 'chill-hint';
  hint.textContent = t('chillHint');

  const ctl = document.createElement('div');
  ctl.className = 'chill-ctl';
  const icon = (p: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const mkBtn = (label: string, html: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chill-snd';
    b.setAttribute('aria-label', label);
    b.innerHTML = html;
    b.addEventListener('click', (e) => e.stopPropagation());
    ctl.append(b);
    return b;
  };
  if (CLIPS.length > 1) {
    const next = mkBtn(t('chillNext'), icon('<path d="M5 12h14M13 6l6 6-6 6"/>'));
    next.addEventListener('click', () => setClip(idx + 1));
  }
  const pauseBtn = mkBtn(t('chillPause'), '');
  const showPause = (): void => { pauseBtn.innerHTML = icon(vid.paused ? '<path d="M8 5l11 7-11 7z"/>' : '<path d="M8 5v14M16 5v14"/>'); pauseBtn.classList.toggle('on', vid.paused); };
  pauseBtn.addEventListener('click', () => { if (vid.paused) void vid.play().catch(() => undefined); else vid.pause(); });
  vid.addEventListener('play', showPause);
  vid.addEventListener('pause', showPause);
  showPause();
  const sndBtn = mkBtn(t('chillSound'), '');
  const sndIcon = (on: boolean): string => icon(`<path d="M4 9v6h4l5 4V5L8 9z"/>${on ? '<path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}`);
  let stopSnd: (() => void) | null = null;
  const setSound = (on: boolean): void => {
    sndBtn.innerHTML = sndIcon(on);
    sndBtn.classList.toggle('on', on);
    stopSnd?.();
    stopSnd = null;
    if (on) { try { stopSnd = startAmbient(); } catch { sndBtn.innerHTML = sndIcon(false); } }
    try { localStorage.setItem(SOUND_KEY, on ? '1' : '0'); } catch { /* bỏ qua */ }
  };
  sndBtn.addEventListener('click', () => setSound(!stopSnd));
  sndBtn.innerHTML = sndIcon(false);
  try { if (localStorage.getItem(SOUND_KEY) === '1') setSound(true); } catch { /* bỏ qua */ }

  root.append(vid, hint, ctl);
  document.body.append(root);

  // Giữ màn hình sáng khi đang xem (nếu máy cho phép)
  let lock: { release: () => Promise<void> } | null = null;
  const wl = (navigator as Navigator & { wakeLock?: { request: (k: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
  void wl?.request('screen').then((l) => { lock = l; }).catch(() => undefined);

  const close = (): void => {
    open = false;
    stopSnd?.();
    vid.pause();
    vid.removeAttribute('src');
    vid.load();
    document.removeEventListener('keydown', onKey);
    void lock?.release().catch(() => undefined);
    root.remove();
  };
  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  root.addEventListener('click', close);
}
