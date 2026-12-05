import './style.css';
import { Renderer } from './renderer';
import {
  BAND_COLORS, COLOR, Ctl, DEFAULTS, FX, LIGHT, NumKey, Params,
  cloneParams, mixParams, sanitizeParams,
} from './params';
import { PRESETS, presetToParams } from './presets';
import { extractPalette } from './palette';
import { getLang, setLang, t } from './i18n';
import { Camera } from './camera';
import { Collage } from './collage';
import { drawStamp, stampReady } from './stamp';
import { showSocial } from './social';
import { extractLook } from './extract';
import { FRAMES, FrameKind, TEXT_STYLES, TextStyle, drawBlend, drawFrame, formatDate, frameSpec, fxFontsReady, STYLE_FONT } from './fx';
import { canisterSvg } from './film';
import { isStandalone, showGuide } from './guide';
import { markTourSeen, startTour, tourSeen } from './tour';
import { askConfirm, askText } from './dialog';
import { addRecent, clearRecent, listRecent } from './history';
import { openViewer } from './viewer';
import { colorName } from './colorname';
import { MAX_REGIONS, adjArray, buildRegion, cleanRegions, drawOverlay, newPack, packAll, paintStroke, strip as stripRegion, writeChannel, type Pack, type Region, type RegionData, type RegionKind, type Stroke } from './local';
import { analyse, suggest, type Stats, type Tag } from './suggest';
import { openCrop, renderCrop, isIdentity, type CropState } from './crop';
import { clearDraft, loadDraft, loadDraftMeta, saveDraftImage, saveDraftMeta, type DraftMeta } from './draft';

// ---------- Trạng thái ----------
interface UserPreset { id: string; name: string; p: Params }

const state = {
  fx: { frame: 'none' as FrameKind, caption: '', date: '', tstyle: 'bottom' as TextStyle, leak: 0, seed: 0, blur: 0, bx: 0.5, by: 0.45, br: 0.28 },
  shot: false, // ảnh vừa chụp bằng camera trong app
  stampDate: new Date(),
  params: cloneParams(DEFAULTS),
  activePreset: null as string | null,
  intensity: 1,
  hasLut: false,
  lutAmt: 1,
  compare: false,
  split: 0.5,
  pickMode: false,
  loaded: false,
  tab: 'presets',
  param: 'exposure' as NumKey,
  cat: 'film',
  band: 0,
  picked: '#ff7aa8',
  palette: [] as string[],
  userPresets: loadUserPresets(),
  regions: [] as Region[],
  region: 0,
  brush: 'off' as 'off' | 'add' | 'erase',
  brushR: 0.08,
  brushSoft: 0.6,
  showMask: true,
};

function loadUserPresets(): UserPreset[] {
  try {
    const raw = JSON.parse(localStorage.getItem('pl.presets') ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((x) => x && typeof x.name === 'string')
      .map((x, i) => ({ id: 'u' + i + '-' + Date.now(), name: String(x.name).slice(0, 40), p: sanitizeParams(x.p) }));
  } catch {
    return [];
  }
}
function saveUserPresets(): void {
  try {
    localStorage.setItem('pl.presets', JSON.stringify(state.userPresets.map(({ name, p }) => ({ name, p }))));
  } catch {
    /* ignore */
  }
}

// ---------- DOM ----------
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage');
const view = $<HTMLCanvasElement>('view');
const frame = $('frame');
const splitEl = $('split');
const emptyEl = $('empty');
const bar = $('bar');
const infoEl = $('info');
const btnCompare = $('btnCompare');
const panel = $('panel');
const tabsEl = $('tabs');
const bodyEl = $('tabbody');
const fileIn = $<HTMLInputElement>('file');
const btnSave = $<HTMLButtonElement>('btnSave');
const btnPick = $('btnPick');

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

let toastTimer = 0;
function toast(msg: string, ms = 2000, swatch?: string): void {
  const el = $('toast');
  el.textContent = msg;
  if (swatch) {
    const sw = document.createElement('i');
    sw.className = 'toast-sw';
    sw.style.background = swatch;
    el.prepend(sw);
  }
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), ms);
}

// Vòng quay chờ: chỉ hiện nếu việc kéo dài > 150ms để không nháy khi ảnh nhỏ
let busyDepth = 0;
let busyTimer = 0;
async function withBusy<T>(label: string, fn: () => Promise<T>): Promise<T> {
  const el = $('busy');
  busyDepth++;
  if (busyDepth === 1) {
    $('busyText').textContent = label;
    busyTimer = window.setTimeout(() => el.classList.add('show'), 150);
  }
  // nhường 2 khung hình để trình duyệt kịp vẽ vòng quay trước khi việc nặng chạy
  await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  try {
    return await fn();
  } finally {
    busyDepth--;
    if (busyDepth === 0) {
      clearTimeout(busyTimer);
      el.classList.remove('show');
    }
  }
}

// ---------- Renderer ----------
let renderer: Renderer;
let thumbR: Renderer;
try {
  renderer = new Renderer(view);
  thumbR = new Renderer(document.createElement('canvas'));
} catch {
  emptyEl.querySelector('h1')!.textContent = t('noWebgl');
  throw new Error('webgl2-unavailable');
}

let raf = 0;
const stampView = $<HTMLCanvasElement>('stampView');
function paintStamp(): void {
  const w = renderer.canvas.width;
  const hh = renderer.canvas.height;
  if (stampView.width !== w || stampView.height !== hh) { stampView.width = w; stampView.height = hh; }
  const ctx = stampView.getContext('2d')!;
  ctx.clearRect(0, 0, w, hh);
  drawStamp(ctx, w, hh, stampMode(), state.stampDate);
}
const blendView = $<HTMLCanvasElement>('blendView');
const frameView = $<HTMLCanvasElement>('frameView');
const imgbox = $('imgbox');

type FxState = typeof state.fx;
function captionLines(fx: FxState = state.fx): string[] {
  return [fx.caption.trim(), formatDate(fx.date)].filter(Boolean);
}

function blendOpts(fx: FxState = state.fx) {
  return { leak: fx.leak, seed: fx.seed };
}

function paintFx(): void {
  const iw = renderer.imgW;
  const ih = renderer.imgH;
  const spec = frameSpec(state.fx.frame, iw, ih);
  const Wt = iw + spec.l + spec.r;
  const Ht = ih + spec.t + spec.b;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const fw = Math.max(1, Math.round(frame.clientWidth * dpr));
  const fh = Math.max(1, Math.round(frame.clientHeight * dpr));
  if (frameView.width !== fw || frameView.height !== fh) { frameView.width = fw; frameView.height = fh; }
  const fctx = frameView.getContext('2d')!;
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  fctx.clearRect(0, 0, fw, fh);
  fctx.scale(fw / Wt, fh / Ht);
  drawFrame(fctx, spec, iw, ih, captionLines(), state.fx.tstyle);
  const bw = renderer.canvas.width;
  const bh = renderer.canvas.height;
  if (blendView.width !== bw || blendView.height !== bh) { blendView.width = bw; blendView.height = bh; }
  drawBlend(blendView.getContext('2d')!, bw, bh, blendOpts());
}

function render(): void {
  if (!state.loaded) return;
  renderer.setLocalAdj(adjArray(state.regions));
  renderer.setFocus(state.fx.bx, state.fx.by, state.fx.br, state.fx.blur);
  renderer.draw(state.params, { split: holding ? 1 : state.compare ? state.split : 0, lutAmt: state.hasLut ? state.lutAmt : 0 });
  paintStamp();
  paintFx();
}
/** Kiểu dấu ngày giờ đang áp dụng: theo bộ lọc (VHS) hoặc ảnh chụp từ camera, còn lại không có. */
function stampMode(id: string | null = state.activePreset): number {
  const pr = id ? PRESETS.find((x) => x.id === id) : undefined;
  return pr?.stamp || 0;
}
// ---------- Hoàn tác / làm lại ----------
const FX_DEFAULT = { frame: 'none' as FrameKind, caption: '', date: '', tstyle: 'bottom' as TextStyle, leak: 0, seed: 0, blur: 0, bx: 0.5, by: 0.45, br: 0.28 };
const snapOf = (): string => JSON.stringify({ p: state.params, id: state.activePreset, k: state.intensity, fx: state.fx, rg: state.regions.map(stripRegion) });
let undoStack: string[] = [];
let redoStack: string[] = [];
let histCur = '';
let histTimer = 0;
const btnUndo = $<HTMLButtonElement>('btnUndo');
const btnRedo = $<HTMLButtonElement>('btnRedo');
function histButtons(): void {
  btnUndo.disabled = !undoStack.length;
  btnRedo.disabled = !redoStack.length;
}
function histReset(): void {
  clearTimeout(histTimer);
  undoStack = [];
  redoStack = [];
  histCur = snapOf();
  histButtons();
}
function histCommit(): void {
  clearTimeout(histTimer);
  const now = snapOf();
  if (!state.loaded || now === histCur) return;
  undoStack.push(histCur);
  if (undoStack.length > 60) undoStack.shift();
  histCur = now;
  redoStack = [];
  histButtons();
}
function histApply(snap: string): void {
  const o = JSON.parse(snap);
  state.params = sanitizeParams(o.p);
  state.activePreset = o.id ?? null;
  state.intensity = typeof o.k === 'number' ? o.k : 1;
  Object.assign(state.fx, FX_DEFAULT, o.fx);
  setRegions(cleanRegions(o.rg));
  histCur = snap;
  layout();
  schedule();
  showTab(state.tab);
  histButtons();
}
function undo(): void {
  histCommit();
  const s0 = undoStack.pop();
  if (s0 === undefined) return;
  redoStack.push(histCur);
  histApply(s0);
}
function redo(): void {
  histCommit();
  const s0 = redoStack.pop();
  if (s0 === undefined) return;
  undoStack.push(histCur);
  histApply(s0);
}

function schedule(): void {
  draftMetaSoon();
  clearTimeout(histTimer);
  histTimer = window.setTimeout(histCommit, 450);
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0;
    render();
  });
}

function layout(): void {
  if (!state.loaded) return;
  const pad = 12;
  const bw = stage.clientWidth - pad * 2;
  const bh = stage.clientHeight - pad * 2;
  if (bw <= 0 || bh <= 0) return;
  const spec = frameSpec(state.fx.frame, renderer.imgW, renderer.imgH);
  const Wt = renderer.imgW + spec.l + spec.r;
  const Ht = renderer.imgH + spec.t + spec.b;
  const ar = Wt / Ht;
  let w = bw;
  let hh = w / ar;
  if (hh > bh) { hh = bh; w = hh * ar; }
  w = Math.floor(w);
  hh = Math.floor(hh);
  frame.style.width = `${w}px`;
  frame.style.height = `${hh}px`;
  imgbox.style.left = `${(spec.l / Wt) * 100}%`;
  imgbox.style.top = `${(spec.t / Ht) * 100}%`;
  imgbox.style.width = `${(renderer.imgW / Wt) * 100}%`;
  imgbox.style.height = `${(renderer.imgH / Ht) * 100}%`;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  let pw = Math.round(w * (renderer.imgW / Wt) * dpr);
  let ph = Math.round(hh * (renderer.imgH / Ht) * dpr);
  const cap = 2560 / Math.max(pw, ph);
  if (cap < 1) { pw = Math.round(pw * cap); ph = Math.round(ph * cap); }
  renderer.resize(Math.max(1, pw), Math.max(1, ph));
  render();
}
new ResizeObserver(layout).observe(stage);

// ---------- Nạp ảnh ----------
// Giữ nguyên độ phân giải ảnh gốc; chỉ thu nhỏ khi vượt giới hạn của máy (iPhone cho tối đa ~16,7 triệu điểm ảnh/canvas)
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const MAX_PIXELS = IOS ? 16_777_216 : 100_000_000;

function fitToCanvas(img: CanvasImageSource, w: number, hgt: number): HTMLCanvasElement {
  const sideLimit = renderer.maxTextureSize;
  const s = Math.min(1, sideLimit / Math.max(w, hgt), Math.sqrt(MAX_PIXELS / (w * hgt)));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * s));
  c.height = Math.max(1, Math.round(hgt * s));
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Giải mã ảnh: thử thẻ <img> trước, không được thì dùng createImageBitmap (một số ảnh lớn/lạ chỉ mở được bằng cách này). */
async function decodeFile(file: File): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return fitToCanvas(img, img.naturalWidth, img.naturalHeight);
    } catch (e1) {
      console.warn('img.decode lỗi, thử createImageBitmap', e1);
      const bmp = await createImageBitmap(file);
      try {
        return fitToCanvas(bmp, bmp.width, bmp.height);
      } finally {
        bmp.close();
      }
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

function failMessage(file: File): string {
  const heic = /hei[cf]/i.test(file.type) || /.hei[cf]$/i.test(file.name);
  return heic ? t('loadHeic') : t('loadFail');
}

async function loadFile(file: File): Promise<void> {
  try {
    await withBusy(t('busyLoad'), async () => setSource(await decodeFile(file)));
  } catch (e) {
    console.error('Không mở được ảnh', file.name, file.type, file.size, e);
    toast(failMessage(file));
  }
}

// ---------- Chỉnh nhiều ảnh cùng lúc ----------
const batchEl = $('batch');
const batch: HTMLCanvasElement[] = [];
let batchIdx = 0;
/** Bộ lọc riêng của từng ảnh trong nhóm (ảnh chưa chỉnh riêng thì dùng bộ lọc đang hiện). */
interface BlurFx { blur: number; bx: number; by: number; br: number }
const BLUR_OFF: BlurFx = { blur: 0, bx: 0.5, by: 0.45, br: 0.28 };
interface Look { p: Params; id: string | null; k: number; shot: boolean; rg: RegionData[]; bf?: BlurFx }
const batchLook: (Look | undefined)[] = [];
const lookNow = (): Look => ({ p: cloneParams(state.params), id: state.activePreset, k: state.intensity, shot: state.shot, rg: state.regions.map(stripRegion), bf: { blur: state.fx.blur, bx: state.fx.bx, by: state.fx.by, br: state.fx.br } });

function renderBatch(): void {
  batchEl.textContent = '';
  batchEl.hidden = batch.length < 2;
  batch.forEach((c, i) => {
    const b = h('button', 'bthumb' + (i === batchIdx ? ' active' : ''));
    const cv = h('canvas');
    const k = 104 / Math.max(c.width, c.height);
    cv.width = Math.max(1, Math.round(c.width * k));
    cv.height = Math.max(1, Math.round(c.height * k));
    cv.getContext('2d')!.drawImage(c, 0, 0, cv.width, cv.height);
    b.append(cv);
    b.addEventListener('click', () => switchBatch(i));
    batchEl.append(b);
  });
  if (batch.length && batch.length < 12) {
    const plus = h('button', 'bthumb bplus');
    plus.setAttribute('aria-label', t('addMore'));
    plus.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>';
    plus.addEventListener('click', () => pickFiles('add'));
    batchEl.append(plus);
  }
  if (batch.length > 1) {
    const all = h('button', 'ball', t('applyAll'));
    all.addEventListener('click', () => {
      const cur = lookNow();
      // vùng tự tô chỉ đúng cho tấm đang chỉnh; vùng tự nhận (trời, da) thì dùng được cho cả nhóm
      const shared = cur.rg.filter((r) => r.kind !== 'brush').map((r) => ({ ...r, strokes: [] }));
      batch.forEach((_, j) => { batchLook[j] = { ...cur, p: cloneParams(cur.p), rg: j === batchIdx ? cur.rg : shared }; });
      toast(t('appliedAll'));
    });
    batchEl.append(all);
  }
}

function switchBatch(i: number): void {
  if (i === batchIdx || !batch[i]) return;
  const cur = lookNow();
  batchLook[batchIdx] = cur;
  // ảnh chưa mở lần nào: dùng bộ lọc hiện tại, vùng tự tô chỉ đúng cho ảnh gốc nên bỏ đi
  const keep = batchLook[i] ?? { ...cur, rg: cur.rg.filter((r) => r.kind !== 'brush').map((r) => ({ ...r, strokes: [] })), bf: { ...BLUR_OFF } };
  batchIdx = i;
  setSource(batch[i], false, true);
  state.params = cloneParams(keep.p);
  state.activePreset = keep.id;
  state.intensity = keep.k;
  state.shot = keep.shot;
  Object.assign(state.fx, keep.bf ?? BLUR_OFF);
  setRegions(keep.rg ?? []);
  histReset();
  showTab(state.tab);
  schedule();
  renderBatch();
}

async function loadFiles(files: File[]): Promise<void> {
  if (files.length < 2) {
    if (files[0]) await loadFile(files[0]);
    return;
  }
  const out: HTMLCanvasElement[] = [];
  const list = files.slice(0, 12);
  for (const [i, f] of list.entries()) {
    try {
      $('busyText').textContent = `${t('busyLoad')} ${i + 1}/${list.length}`;
      out.push(await withBusy(`${t('busyLoad')} ${i + 1}/${list.length}`, () => decodeFile(f)));
    } catch (e) {
      console.error('Không mở được ảnh', f.name, f.type, f.size, e);
      toast(failMessage(f));
    }
  }
  if (!out.length) return;
  setSource(out[0]);
  batch.splice(0, batch.length, ...out);
  batchLook.length = 0;
  batchIdx = 0;
  renderBatch();
  toast(t('batchHint').replace('{n}', String(out.length)), 4500);
}

let curSrc: HTMLCanvasElement | null = null;
/** Thêm ảnh vào nhóm đang chỉnh: mọi ảnh dùng chung bộ lọc, lưu một lần. */
async function appendFiles(files: File[]): Promise<void> {
  if (!state.loaded || !curSrc) return loadFiles(files);
  const room = 12 - Math.max(batch.length, 1);
  const list = files.slice(0, Math.max(0, room));
  if (!list.length) {
    toast(t('batchFull'));
    return;
  }
  const add: HTMLCanvasElement[] = [];
  for (const [i, f] of list.entries()) {
    try {
      add.push(await withBusy(`${t('busyLoad')} ${i + 1}/${list.length}`, () => decodeFile(f)));
    } catch (e) {
      console.error('Không mở được ảnh', f.name, e);
      toast(failMessage(f));
    }
  }
  if (!add.length) return;
  if (!batch.length) {
    batch.push(curSrc);
    batchIdx = 0;
  }
  batch.push(...add);
  renderBatch();
  toast(t('batchHint').replace('{n}', String(batch.length)), 4500);
}

/** Ảnh thu nhỏ cho thumbnail preset */
function setThumbSource(c: HTMLCanvasElement): void {
  const tw = 192;
  const sc = tw / Math.max(c.width, c.height);
  const small = document.createElement('canvas');
  small.width = Math.max(1, Math.round(c.width * sc));
  small.height = Math.max(1, Math.round(c.height * sc));
  small.getContext('2d')!.drawImage(c, 0, 0, small.width, small.height);
  thumbR.setImage(small);
  thumbR.resize(small.width, small.height);
}

// ---------- Cắt, xoay, chỉnh thẳng ----------
/** Ảnh đã cắt nhớ ảnh gốc và cách cắt, để mở lại vẫn chỉnh tiếp được. */
const cropInfo = new WeakMap<HTMLCanvasElement, { base: HTMLCanvasElement; st: CropState }>();

/** Đổi ảnh đang chỉnh sang ảnh khác cùng nội dung (đã cắt), giữ nguyên mọi thông số màu. */
function replaceSource(c: HTMLCanvasElement): void {
  curSrc = c;
  if (batch.length) {
    batch[batchIdx] = c;
    renderBatch();
  }
  thumbCache.clear();
  thumbQueue.length = 0;
  renderer.setImage(c);
  state.palette = extractPalette(c, 6);
  setThumbSource(c);
  infoEl.textContent = `${c.width} × ${c.height}`;
  if (state.regions.length) {
    clearRegions();
    toast(t('rgReset'), 3500);
  }
  layout();
  schedule();
  showTab(state.tab);
}

const cropText = () => ({
  title: t('cropTitle'), free: t('cropFree'), rotL: t('cropRotL'), rotR: t('cropRotR'), flip: t('cropFlip'),
  tilt: t('cropTilt'), reset: t('cropReset'), cancel: t('cropCancel'), done: t('cropDone'),
});

async function runCrop(): Promise<void> {
  if (!state.loaded || !curSrc) return;
  const info = cropInfo.get(curSrc);
  const base = info?.base ?? curSrc;
  const res = await openCrop(base, info?.st ?? null, cropText());
  if (!res) return;
  if (res.canvas !== base) cropInfo.set(res.canvas, { base, st: res.st });
  if (res.canvas !== curSrc) {
    replaceSource(res.canvas);
    // vị trí giữ nét tính theo khung ảnh cũ, cắt xong thì đặt lại cho khỏi lệch
    state.fx.bx = BLUR_OFF.bx; state.fx.by = BLUR_OFF.by;
    schedule();
  }
}

// ---------- Bản nháp: cất tấm đang sửa dở trong máy ----------
let skipDraft = false;
let draftThumb = '';
let draftImgTimer = 0;
let draftMetaTimer = 0;

function draftMeta(): DraftMeta | null {
  if (!curSrc || !state.loaded) return null;
  return {
    v: 1, thumb: draftThumb, at: Date.now(), params: state.params, activePreset: state.activePreset, intensity: state.intensity,
    fx: state.fx, tab: state.tab, stampDate: state.stampDate.toISOString(), shot: state.shot, crop: cropInfo.get(curSrc)?.st ?? null, regions: state.regions.map(stripRegion),
  };
}

async function draftImageNow(): Promise<void> {
  clearTimeout(draftImgTimer);
  draftImgTimer = 0;
  if (!curSrc || !state.loaded) return;
  const base = cropInfo.get(curSrc)?.base ?? curSrc;
  const tc = document.createElement('canvas');
  const k = 160 / Math.max(base.width, base.height);
  tc.width = Math.max(1, Math.round(base.width * k));
  tc.height = Math.max(1, Math.round(base.height * k));
  tc.getContext('2d')!.drawImage(base, 0, 0, tc.width, tc.height);
  draftThumb = tc.toDataURL('image/jpeg', 0.7);
  const blob = await new Promise<Blob | null>((r) => base.toBlob(r, 'image/jpeg', 0.92));
  const meta = draftMeta();
  if (blob && meta) {
    await saveDraftImage(blob, meta);
    draftImgDone = true;
  }
}
let draftOwned = false; // bản nháp hiện có đã thuộc về tấm đang mở
let draftDeclined = false; // em không muốn thay bản nháp cũ bằng tấm này
let draftAsking = false;
let draftImgDone = false;
/** Chỉ ghi bản nháp khi tấm đang mở đã được chỉnh; nếu sắp đè lên một bản nháp của tấm khác thì hỏi trước. */
async function draftGate(): Promise<boolean> {
  if (draftOwned) return true;
  if (draftDeclined || draftAsking || !undoStack.length) return false;
  draftAsking = true;
  try {
    const had = await loadDraftMeta();
    if (had && !(await askConfirm(t('draftReplace'), t('dlgOk'), t('dlgCancel')))) {
      draftDeclined = true;
      return false;
    }
    draftOwned = true;
    return true;
  } finally {
    draftAsking = false;
  }
}
async function draftWrite(): Promise<void> {
  if (!(await draftGate())) return;
  if (!draftImgDone) {
    await draftImageNow();
    return;
  }
  const m = draftMeta();
  if (m && m.thumb) await saveDraftMeta(m);
}
function draftMetaSoon(): void {
  if (skipDraft || !state.loaded) return;
  clearTimeout(draftMetaTimer);
  draftMetaTimer = window.setTimeout(() => {
    draftMetaTimer = 0;
    void draftWrite();
  }, 1200);
}
/** Cất ngay mọi thứ còn chờ (trước khi về màn hình chính hoặc thoát app). */
async function draftFlush(): Promise<void> {
  clearTimeout(draftMetaTimer);
  draftMetaTimer = 0;
  if (state.loaded) await draftWrite();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void draftFlush();
});
window.addEventListener('pagehide', () => void draftFlush());

const num = (v: unknown, d: number, lo: number, hi: number): number => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
function cleanCrop(o: unknown): CropState | null {
  if (!o || typeof o !== 'object') return null;
  const c = o as Record<string, unknown>;
  const w = num(c.w, 1, 0.05, 1);
  const hh = num(c.h, 1, 0.05, 1);
  return {
    rot: Math.round(num(c.rot, 0, 0, 3)), flip: c.flip === true, tilt: num(c.tilt, 0, -15, 15),
    x: num(c.x, 0, 0, 1 - w), y: num(c.y, 0, 0, 1 - hh), w, h: hh,
  };
}

const resumeBtn = $<HTMLButtonElement>('btnResume');
$('resumeX').addEventListener('click', async (e) => {
  e.stopPropagation();
  if (!(await askConfirm(t('resumeDelAsk'), t('dlgDelete'), t('dlgCancel'), true))) return;
  await clearDraft();
  resumeBtn.hidden = true;
  toast(t('resumeDeleted'));
});
async function refreshResume(): Promise<void> {
  const m = await loadDraftMeta();
  resumeBtn.hidden = !m;
  if (m) ($<HTMLImageElement>('resumeImg')).src = m.thumb || '';
}

async function resumeDraft(): Promise<void> {
  const d = await loadDraft();
  if (!d) {
    resumeBtn.hidden = true;
    toast(t('resumeFail'));
    return;
  }
  try {
    await withBusy(t('busyLoad'), async () => {
      const base = await decodeFile(new File([d.blob], 'draft.jpg', { type: 'image/jpeg' }));
      skipDraft = true;
      try {
        setSource(base, false);
        const m = d.meta;
        const crop = cleanCrop(m.crop);
        if (crop && !isIdentity(crop)) {
          const res = renderCrop(base, crop);
          cropInfo.set(res, { base, st: crop });
          replaceSource(res);
        }
        state.params = sanitizeParams(m.params);
        state.activePreset = typeof m.activePreset === 'string' ? m.activePreset : null;
        state.intensity = num(m.intensity, 1, 0, 1);
        Object.assign(state.fx, FX_DEFAULT, m.fx as object);
        state.shot = m.shot === true;
        setRegions(cleanRegions(m.regions));
        const sd = new Date(m.stampDate);
        if (!isNaN(sd.getTime())) state.stampDate = sd;
        if (typeof m.tab === 'string') state.tab = m.tab;
        draftThumb = m.thumb;
        draftOwned = true;
        draftImgDone = true;
        histReset();
        layout();
        showTab(state.tab);
        schedule();
      } finally {
        skipDraft = false;
      }
    });
  } catch (e) {
    console.error('Không mở lại được bản nháp', e);
    toast(t('resumeFail'));
  }
}
resumeBtn.addEventListener('click', () => void resumeDraft());
void refreshResume();

function setSource(c: HTMLCanvasElement, record = true, keepBatch = false): void {
  curSrc = c;
  if (!keepBatch) {
    batch.length = 0;
    batchLook.length = 0;
    batchEl.hidden = true;
  }
  thumbCache.clear();
  thumbQueue.length = 0;
  // Lưu lịch sử sau khi ảnh đã hiện xong, để không làm khựng lúc mở ảnh
  if (record) setTimeout(() => void addRecent(c), 1500);
  renderer.setImage(c);
  state.stampDate = new Date();
  state.shot = false;
  state.loaded = true;
  state.params = cloneParams(DEFAULTS);
  state.activePreset = null;
  state.hasLut = false;
  renderer.setLut(null);
  state.palette = extractPalette(c, 6);
  if (state.palette[0]) state.picked = state.palette[0];
  clearRegions();
  histReset();
  if (!keepBatch) {
    draftOwned = false;
    draftDeclined = false;
  }
  draftImgDone = false;

  setThumbSource(c);

  emptyEl.hidden = true;
  frame.hidden = false;
  bar.hidden = false;
  infoEl.textContent = `${c.width} × ${c.height}`;
  panel.hidden = false;
  $('app').classList.add('loaded');
  btnSave.disabled = false;
  layout();
  showTab(state.tab);
  // Lần đầu có ảnh: hỏi nhẹ có muốn xem hướng dẫn không (chỉ hỏi một lần)
  if (record && !tourSeen()) setTimeout(askTour, 700);
}

// ---------- Preset ----------
function allPresets(): { id: string; name: string; cat: string; p: Params; mine: boolean }[] {
  const lang = getLang();
  const builtin = PRESETS.map((x) => ({ id: x.id, name: lang === 'vi' ? x.vi : x.en, cat: x.cat as string, p: presetToParams(x.p), mine: false }));
  const mine = state.userPresets.map((u) => ({ id: u.id, name: u.name, cat: 'mine', p: u.p, mine: true }));
  return [...builtin, ...mine];
}

function applyPreset(id: string | null): void {
  state.activePreset = id;
  state.stampDate = new Date();
  void stampReady().then(schedule);
  if (!id) {
    state.params = cloneParams(DEFAULTS);
  } else {
    const found = allPresets().find((x) => x.id === id);
    if (!found) return;
    state.params = mixParams(DEFAULTS, found.p, state.intensity);
  }
  schedule();
  document.querySelectorAll<HTMLElement>('.thumb, .film').forEach((el) => el.classList.toggle('active', el.dataset.id === (id ?? '')));
}

// Thumbnail được vẽ dần (vài cái mỗi khung hình) và nhớ lại, để chuyển tab không bị khựng
const thumbCache = new Map<string, HTMLCanvasElement>();
const thumbQueue: [HTMLCanvasElement, Params, string][] = [];
let thumbBusy = false;

function pumpThumbs(): void {
  let n = 0;
  while (thumbQueue.length && n < 3) {
    const [cv, p, key] = thumbQueue.shift()!;
    if (!cv.isConnected) continue;
    let cache = thumbCache.get(key);
    if (!cache) {
      cache = document.createElement('canvas');
      cache.width = cache.height = 160;
      drawThumb(cache, p);
      thumbCache.set(key, cache);
    }
    cv.getContext('2d')!.drawImage(cache, 0, 0);
    n++;
  }
  if (thumbQueue.length) requestAnimationFrame(pumpThumbs);
  else thumbBusy = false;
}

function paintThumb(cv: HTMLCanvasElement, p: Params, key: string): void {
  const hit = thumbCache.get(key);
  if (hit) {
    cv.getContext('2d')!.drawImage(hit, 0, 0);
    return;
  }
  thumbQueue.push([cv, p, key]);
  if (!thumbBusy) {
    thumbBusy = true;
    requestAnimationFrame(pumpThumbs);
  }
}

function drawThumb(cv: HTMLCanvasElement, p: Params): void {
  thumbR.draw(p, {});
  const s = thumbR.canvas;
  const ar = cv.width / cv.height; // khung phim 3:2
  let sw = s.width;
  let sh = sw / ar;
  if (sh > s.height) { sh = s.height; sw = sh * ar; }
  const ctx = cv.getContext('2d')!;
  ctx.drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, 0, 0, cv.width, cv.height);
}

// ---------- Thành phần UI ----------
function slider(opts: {
  label: string; min: number; max: number; get: () => number; set: (v: number) => void; def: number;
  onInput?: () => void;
}): HTMLElement {
  const row = h('div', 'row');
  const lab = h('label');
  lab.append(h('span', '', opts.label));
  const out = h('button', 'val');
  out.type = 'button';
  const input = h('input');
  input.type = 'range';
  input.min = String(Math.round(opts.min * 100));
  input.max = String(Math.round(opts.max * 100));
  input.step = '1';
  const sync = () => {
    const v = Math.round(opts.get() * 100);
    input.value = String(v);
    out.textContent = String(v);
  };
  sync();
  input.addEventListener('input', () => {
    opts.set(Number(input.value) / 100);
    out.textContent = input.value;
    opts.onInput?.();
    schedule();
  });
  out.addEventListener('click', () => {
    opts.set(opts.def);
    sync();
    opts.onInput?.();
    schedule();
  });
  lab.append(out);
  // Thước kẻ: vạch chia nằm sau thanh trượt, con trượt là vạch vàng
  // Chạm hoặc kéo ở bất kỳ chỗ nào trên thước là giá trị chạy theo ngón tay (không cần bắt trúng con trượt nhỏ)
  let grab = false;
  const fromX = (clientX: number) => {
    const r = input.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    input.value = String(Math.round(Number(input.min) + f * (Number(input.max) - Number(input.min))));
    input.dispatchEvent(new Event('input'));
  };
  input.addEventListener('pointerdown', (e) => {
    const r = input.getBoundingClientRect();
    const span = Number(input.max) - Number(input.min);
    const thumbX = r.left + ((Number(input.value) - Number(input.min)) / span) * r.width;
    if (Math.abs(e.clientX - thumbX) > 24) {
      grab = true;
      input.setPointerCapture(e.pointerId);
      fromX(e.clientX);
    }
  });
  input.addEventListener('pointermove', (e) => { if (grab) fromX(e.clientX); });
  const release = () => { grab = false; };
  input.addEventListener('pointerup', release);
  input.addEventListener('pointercancel', release);
  const ruler = h('div', 'ruler' + (opts.min < 0 ? ' bi' : ''));
  ruler.append(input);
  row.append(lab, ruler);
  return row;
}

function ctlSliders(list: Ctl[]): HTMLElement[] {
  return list.map((c) =>
    slider({
      label: t('p.' + c.key), min: c.min, max: c.max, def: DEFAULTS[c.key],
      get: () => state.params[c.key],
      set: (v) => { state.params[c.key] = v; },
    }),
  );
}

function colorInput(value: string, onChange: (hex: string) => void): HTMLInputElement {
  const i = h('input', 'color');
  i.type = 'color';
  i.value = value;
  i.addEventListener('input', () => onChange(i.value));
  return i;
}

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(t('copied') + ' ' + text);
  } catch {
    toast(text);
  }
}

// ---------- Các tab ----------
const TABS = ['presets', 'adjust', 'hsl', 'tone', 'local', 'frame'];

// Biểu tượng thanh tab (nét 1.7px, cùng bộ với thanh công cụ)
const TAB_ICONS: Record<string, string> = {
  presets: '<rect x="3.5" y="7.5" width="13" height="12" rx="2"/><path d="M8 4.5h10.5a1 1 0 0 1 1 1V16"/>',
  adjust: '<path d="M4.5 8h15M4.5 16h15"/><circle cx="9" cy="8" r="2.4"/><circle cx="15.5" cy="16" r="2.4"/>',
  hsl: '<circle cx="9.2" cy="10" r="4.6"/><circle cx="14.8" cy="10" r="4.6"/><circle cx="12" cy="15" r="4.6"/>',
  tone: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" class="fill"/>',
  local: '<ellipse cx="12" cy="12" rx="8" ry="6" stroke-dasharray="3 2.4"/><circle cx="12" cy="12" r="1.9" class="fill"/>',
  frame: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="7.5" y="7.5" width="9" height="7" rx="1"/>',
};

function buildTabs(): void {
  tabsEl.textContent = '';
  for (const id of TABS) {
    const b = h('button', 'tab' + (id === state.tab ? ' active' : ''));
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${TAB_ICONS[id]}</svg><span>${t('tab.' + id)}</span>`;
    b.addEventListener('click', () => showTab(id));
    tabsEl.append(b);
  }
}

function showTab(id: string): void {
  state.tab = id;
  buildTabs();
  bodyEl.textContent = '';
  bodyEl.scrollTop = 0;
  if (!state.loaded) return;
  const builders: Record<string, () => void> = {
    presets: tabPresets, adjust: tabAdjust, hsl: tabHsl, tone: tabTone, local: tabLocal, frame: tabFrame,
  };
  builders[id]();
  updateOverlay();
  updateModes();
}

// Một hàng tham số cuộn ngang + một thước kẻ cho tham số đang chọn
function tabAdjust(): void {
  const ctls = [...LIGHT, ...COLOR];
  const strip = h('div', 'params');
  const holder = h('div', 'param-ruler');
  const buttons = new Map<NumKey, HTMLButtonElement>();

  const refresh = (c: Ctl) => {
    const b = buttons.get(c.key)!;
    const v = Math.round(state.params[c.key] * 100);
    b.classList.toggle('changed', v !== 0);
    b.querySelector('em')!.textContent = String(v);
  };
  const show = (c: Ctl) => {
    state.param = c.key;
    buttons.forEach((b, k) => b.classList.toggle('active', k === c.key));
    holder.textContent = '';
    holder.append(
      slider({
        label: t('p.' + c.key), min: c.min, max: c.max, def: DEFAULTS[c.key],
        get: () => state.params[c.key],
        set: (v) => { state.params[c.key] = v; },
        onInput: () => refresh(c),
      }),
      h('p', 'hint', t('hint.' + c.key)),
    );
  };
  for (const c of ctls) {
    const b = h('button', 'param');
    b.innerHTML = `<span>${t('p.' + c.key)}</span><em></em>`;
    b.addEventListener('click', () => show(c));
    buttons.set(c.key, b);
    strip.append(b);
  }
  bodyEl.append(strip, holder);
  const terms = h('details', 'more terms');
  terms.append(h('summary', '', t('termsTitle')));
  for (const c of ctls) {
    const row = h('p', 'term');
    row.append(h('b', '', t('p.' + c.key)), document.createTextNode('\n' + t('tour.p.' + c.key)));
    terms.append(row);
  }
  bodyEl.append(terms);
  ctls.forEach(refresh);
  show(ctls.find((c) => c.key === state.param) ?? ctls[0]);
  buttons.get(state.param)?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function tabHsl(): void {
  const bands = h('div', 'bands');
  BAND_COLORS.forEach((col, i) => {
    const b = h('button', 'band' + (i === state.band ? ' active' : ''));
    b.style.setProperty('--c', col);
    b.title = t('band.' + i);
    b.setAttribute('aria-label', t('band.' + i));
    b.addEventListener('click', () => { state.band = i; showTab('hsl'); });
    bands.append(b);
  });
  bodyEl.append(h('p', 'hint', t('hslHint')), bands, h('div', 'bandname', t('band.' + state.band)));
  const i = state.band;
  const make = (label: string, offset: number) =>
    slider({
      label, min: -1, max: 1, def: 0,
      get: () => state.params.hsl[offset + i],
      set: (v) => { state.params.hsl[offset + i] = v; },
    });
  bodyEl.append(make(t('hue'), 0), make(t('sat'), 8), make(t('lum'), 16));
}

let frameCatsX = 0;
let styleCatsX = 0;
function tabFrame(): void {
  const fx = state.fx;
  const cats = h('div', 'cats');
  for (const k of FRAMES) {
    const b = h('button', 'chip' + (fx.frame === k ? ' active' : ''), t('frame.' + k));
    b.addEventListener('click', () => {
      fx.frame = k;
      cats.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === b));
      layout();
      schedule();
    });
    cats.append(b);
  }
  bodyEl.append(cats);
  cats.scrollLeft = frameCatsX;
  cats.addEventListener('scroll', () => { frameCatsX = cats.scrollLeft; }, { passive: true });

  const text = h('input', 'text-in');
  text.type = 'text';
  text.maxLength = 40;
  text.placeholder = t('captionHint');
  text.value = fx.caption;
  text.addEventListener('input', () => { fx.caption = text.value; void fxFontsReady().then(schedule); schedule(); });
  bodyEl.append(text);

  const styles = h('div', 'cats');
  for (const k of TEXT_STYLES) {
    const b = h('button', 'chip' + (fx.tstyle === k ? ' active' : ''), t('ts.' + k));
    const sf = STYLE_FONT[k];
    b.style.fontFamily = sf.css;
    if (sf.italic) b.style.fontStyle = 'italic';
    b.addEventListener('click', () => {
      fx.tstyle = k;
      styles.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === b));
      schedule();
    });
    styles.append(b);
  }
  bodyEl.append(styles);
  styles.scrollLeft = styleCatsX;
  styles.addEventListener('scroll', () => { styleCatsX = styles.scrollLeft; }, { passive: true });

  const row = h('label', 'date-row');
  row.append(h('span', '', t('dateLabel')));
  const date = h('input');
  date.type = 'date';
  date.value = fx.date;
  date.addEventListener('change', () => { fx.date = date.value; void fxFontsReady().then(schedule); schedule(); showTab('frame'); });
  row.append(date);
  if (fx.date) {
    const clear = h('button', 'btn small', t('dateClear'));
    clear.type = 'button';
    clear.addEventListener('click', (e) => { e.preventDefault(); fx.date = ''; schedule(); showTab('frame'); });
    row.append(clear);
  }
  bodyEl.append(row);

  bodyEl.append(
    slider({
      label: t('leakLabel'), min: 0, max: 1, def: 0,
      get: () => fx.leak,
      set: (v) => { if (fx.leak === 0 && v > 0) fx.seed = Math.floor(Math.random() * 6); fx.leak = v; },
    }),
  );
}

function tabTone(): void {
  bodyEl.append(h('p', 'hint', t('toneHint')));
  const mk = (key: 'shadowColor' | 'highlightColor', amt: NumKey) => {
    const head = h('div', 'colorhead');
    head.append(h('span', '', t(key)), colorInput(state.params[key], (hex) => { state.params[key] = hex; schedule(); }));
    bodyEl.append(head);
    bodyEl.append(
      slider({
        label: t('p.' + amt), min: 0, max: 1, def: 0,
        get: () => state.params[amt], set: (v) => { state.params[amt] = v; },
      }),
    );
  };
  mk('shadowColor', 'shadowAmt');
  mk('highlightColor', 'highlightAmt');
  bodyEl.append(
    slider({
      label: t('p.balance'), min: -1, max: 1, def: 0,
      get: () => state.params.balance, set: (v) => { state.params.balance = v; },
    }),
  );
  bodyEl.append(h('div', 'subtitle', t('fxTitle')), ...ctlSliders(FX));
  for (const c of FX) bodyEl.append(h('p', 'hint', t('p.' + c.key) + ': ' + t('hint.' + c.key)));
  tabPalette();
}

function tabPalette(): void {
  bodyEl.append(h('p', 'hint', t('paletteHint')));
  bodyEl.append(h('div', 'subtitle', t('paletteTitle')));
  const sw = h('div', 'swatches');
  for (const hex of state.palette) {
    const b = h('button', 'swatch');
    b.style.background = hex;
    b.title = hex;
    b.addEventListener('click', () => { state.picked = hex; showTab('tone'); });
    sw.append(b);
  }
  bodyEl.append(sw);

  bodyEl.append(h('div', 'subtitle', t('pickedTitle')));
  const cur = h('div', 'picked');
  const big = h('div', 'bigswatch');
  big.style.background = state.picked;
  const hexBtn = h('button', 'btn small', state.picked.toUpperCase());
  hexBtn.addEventListener('click', () => copyText(state.picked));
  const chooser = colorInput(state.picked, (hex) => {
    state.picked = hex;
    big.style.background = hex;
    hexBtn.textContent = hex.toUpperCase();
  });
  cur.append(big, hexBtn, chooser);
  bodyEl.append(cur);

  const acts = h('div', 'actions');
  const toS = h('button', 'btn small', t('toShadow'));
  toS.addEventListener('click', () => {
    state.params.shadowColor = state.picked;
    if (state.params.shadowAmt < 0.2) state.params.shadowAmt = 0.4;
    schedule();
    toast(t('toShadow'));
  });
  const toH = h('button', 'btn small', t('toHighlight'));
  toH.addEventListener('click', () => {
    state.params.highlightColor = state.picked;
    if (state.params.highlightAmt < 0.2) state.params.highlightAmt = 0.4;
    schedule();
    toast(t('toHighlight'));
  });
  acts.append(toS, toH);
  bodyEl.append(acts);
}

function canister(id: string, name: string, active: boolean): HTMLElement {
  const b = h('button', 'film' + (active ? ' active' : ''));
  b.dataset.id = id;
  const can = h('span', 'can');
  can.innerHTML = canisterSvg(id);
  b.append(can, h('span', 'fname', name));
  return b;
}

let thumbsEl: HTMLElement | null = null;

// Màu thanh tên dưới mỗi bộ lọc (như nhãn phim), xoay vòng theo thứ tự
const TAG_COLORS = ['#b9892a', '#8f9b2c', '#c0532f', '#4c6aa8', '#7d7a72', '#2f7f6b', '#a0476a', '#6b5a9e'];

function thumbBody(cv: HTMLCanvasElement, name: string, i: number): HTMLElement[] {
  const frame = h('span', 'frame');
  frame.append(cv);
  const tag = h('span', 'tag', name);
  tag.style.background = TAG_COLORS[i % TAG_COLORS.length];
  return [frame, tag];
}

const CATS = ['film', 'fuji', 'camera', 'aesthetic', 'bw', 'mine'];
// ---------- Chép và dán bộ chỉnh ----------
interface Clip { p: Params; id: string | null; k: number; rg: RegionData[] }
const CLIP_KEY = 'pl.clip';
function loadClip(): Clip | null {
  try {
    const o = JSON.parse(localStorage.getItem(CLIP_KEY) ?? 'null');
    if (!o) return null;
    return { p: sanitizeParams(o.p), id: typeof o.id === 'string' ? o.id : null, k: typeof o.k === 'number' ? Math.min(1, Math.max(0, o.k)) : 1, rg: cleanRegions(o.rg).filter((r) => r.kind !== 'brush') };
  } catch {
    return null;
  }
}
let clip: Clip | null = loadClip();
function copyEdits(): void {
  // vùng tự tô chỉ đúng cho đúng tấm ảnh đó nên không chép; vùng tự nhận (trời, da) thì chép
  const rg = state.regions.map(stripRegion).filter((r) => r.kind !== 'brush').map((r) => ({ ...r, strokes: [] }));
  clip = { p: cloneParams(state.params), id: state.activePreset, k: state.intensity, rg };
  try {
    localStorage.setItem(CLIP_KEY, JSON.stringify(clip));
  } catch {
    /* chế độ riêng tư: vẫn dán được trong lần mở này */
  }
  toast(t('clipCopied'));
  showTab('presets');
}
function pasteEdits(): void {
  if (!clip) return;
  state.params = cloneParams(clip.p);
  state.activePreset = clip.id;
  state.intensity = clip.k;
  setRegions(clip.rg);
  layout();
  schedule();
  showTab(state.tab);
  toast(t('clipPasted'));
}

// ---------- Bộ lọc yêu thích ----------
const FAV_KEY = 'pl.fav';
const favs = new Set<string>((() => {
  try {
    const a = JSON.parse(localStorage.getItem(FAV_KEY) ?? '[]');
    return Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
})());
function toggleFav(id: string): void {
  if (favs.has(id)) favs.delete(id);
  else favs.add(id);
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify([...favs]));
  } catch {
    /* bỏ qua */
  }
  const x = thumbsEl?.scrollLeft ?? 0;
  if (!favs.size && state.cat === 'fav') state.cat = 'film';
  showTab('presets');
  if (thumbsEl) thumbsEl.scrollLeft = x;
}
function addStar(el: HTMLElement, id: string): void {
  const on = favs.has(id);
  const star = h('span', 'star' + (on ? ' on' : ''), on ? '★' : '☆');
  star.setAttribute('role', 'button');
  star.setAttribute('aria-label', t(on ? 'favOff' : 'favOn'));
  star.addEventListener('click', (ev) => {
    ev.stopPropagation();
    toggleFav(id);
  });
  el.append(star);
}
const catList = (): string[] => (favs.size ? ['fav', ...CATS] : CATS);


/** Một dải bộ lọc liền mạch, chia theo nhóm: vuốt ngang để đi qua từng nhóm, thanh chip phía trên sáng theo nhóm đang xem. */
function fillThumbs(): void {
  if (!thumbsEl) return;
  const strip = thumbsEl;
  strip.textContent = '';
  const mark = (el: HTMLElement, cat: string) => { el.dataset.cat = cat; return el; };

  const c0 = canister('', t('none'), state.activePreset === null);
  c0.addEventListener('click', () => applyPreset(null));
  strip.append(mark(c0, 'film'));

  const all = allPresets();
  for (const cat of catList()) {
    const list = cat === 'fav' ? all.filter((x) => favs.has(x.id)) : all.filter((x) => x.cat === cat);
    if (cat === 'mine' && list.length === 0) {
      strip.append(mark(h('p', 'hint noMine', t('noMine')), 'mine'));
      continue;
    }
    for (const [idx, pr] of list.entries()) {
      if (cat === 'film') {
        const c = canister(pr.id, pr.name, pr.id === state.activePreset);
        c.addEventListener('click', () => applyPreset(pr.id));
        addStar(c, pr.id);
        strip.append(mark(c, cat));
        continue;
      }
      const b = h('button', 'thumb' + (pr.id === state.activePreset ? ' active' : ''));
      b.dataset.id = pr.id;
      const cv = h('canvas');
      cv.width = cv.height = 160;
      b.append(...thumbBody(cv, pr.name, idx));
      paintThumb(cv, pr.p, pr.id);
      b.addEventListener('click', () => applyPreset(pr.id));
      if (!pr.mine) addStar(b, pr.id);
      if (pr.mine) {
        const del = h('span', 'del', '×');
        del.addEventListener('click', async (ev) => {
          ev.stopPropagation();
          if (!(await askConfirm(t('deletePreset'), t('dlgDelete'), t('dlgCancel'), true))) return;
          state.userPresets = state.userPresets.filter((u) => u.id !== pr.id);
          if (state.activePreset === pr.id) state.activePreset = null;
          saveUserPresets();
          fillThumbs();
        });
        b.append(del);
      }
      strip.append(mark(b, cat));
    }
  }

  const left = (el: HTMLElement) => el.getBoundingClientRect().left - strip.getBoundingClientRect().left + strip.scrollLeft;
  // Cuộn tới bộ lọc đang chọn, hoặc tới đầu nhóm hiện tại
  const target = strip.querySelector<HTMLElement>('.active') ?? strip.querySelector<HTMLElement>(`[data-cat="${state.cat}"]`);
  if (target) strip.scrollLeft = Math.max(0, left(target) - 16);

  const chipsEl = bodyEl.querySelector<HTMLElement>('.cats');
  const light = (cat: string) => {
    chipsEl?.querySelectorAll<HTMLElement>('.chip').forEach((c) => {
      const on = c.dataset.cat === cat;
      c.classList.toggle('active', on);
      if (on && state.cat !== cat) c.scrollIntoView({ inline: 'center', block: 'nearest' });
    });
    state.cat = cat;
  };
  let ticking = false;
  strip.onscroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const x = strip.scrollLeft + 40;
      const first = [...strip.children].find((el) => el instanceof HTMLElement && left(el) + el.offsetWidth > x) as HTMLElement | undefined;
      const cat = first?.dataset.cat;
      if (cat && cat !== state.cat) light(cat);
    });
  };
  stripJump = (cat: string) => {
    const el = strip.querySelector<HTMLElement>(`[data-cat="${cat}"]`);
    if (el) strip.scrollTo({ left: Math.max(0, left(el) - 16), behavior: 'smooth' });
  };
}
let stripJump: (cat: string) => void = () => undefined;

function tabPresets(): void {
  const cats = h('div', 'cats');
  for (const c of catList()) {
    const b = h('button', 'chip' + (state.cat === c ? ' active' : ''), t('cat.' + c));
    b.dataset.cat = c;
    b.addEventListener('click', () => {
      state.cat = c;
      cats.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === b));
      stripJump(c);
    });
    cats.append(b);
  }
  bodyEl.append(suggestSection());
  thumbsEl = h('div', 'thumbs');
  bodyEl.append(cats, thumbsEl);
  fillThumbs();

  bodyEl.append(
    slider({
      label: t('intensity'), min: 0, max: 1, def: 1,
      get: () => state.intensity,
      set: (v) => { state.intensity = v; if (state.activePreset) applyPreset(state.activePreset); },
    }),
  );

  if (state.hasLut) {
    bodyEl.append(
      slider({ label: t('lutStrength'), min: 0, max: 1, def: 1, get: () => state.lutAmt, set: (v) => { state.lutAmt = v; } }),
    );
  }

  const acts = h('div', 'actions');
  const add = (label: string, fn: () => void) => {
    const b = h('button', 'btn small', label);
    b.addEventListener('click', fn);
    acts.append(b);
  };
  add(t('fromPhoto'), () => $<HTMLInputElement>('refImg').click());
  add(t('copyEdits'), copyEdits);
  if (clip) add(t('pasteEdits'), pasteEdits);
  add(t('savePreset'), async () => {
    const name = await askText(t('namePrompt'), t('save'), t('dlgCancel'));
    if (!name) return;
    state.userPresets.push({ id: 'u' + Date.now(), name, p: cloneParams(state.params) });
    saveUserPresets();
    state.cat = 'mine';
    toast(t('presetSaved'));
    showTab('presets');
  });
  bodyEl.append(acts);
}

// ---------- Gợi ý bộ lọc theo ảnh ----------
const statsCache = new WeakMap<HTMLCanvasElement, Stats>();
function suggestSection(): HTMLElement {
  const box = h('div', 'sugs');
  if (!curSrc) return box;
  let st = statsCache.get(curSrc);
  if (!st) {
    st = analyse(curSrc);
    statsCache.set(curSrc, st);
  }
  const all = allPresets();
  const picks = suggest(st, all, 3);
  if (!picks.length) return box;
  box.append(h('div', 'subtitle sugtitle', t('sugTitle')));
  const row = h('div', 'sugrow');
  for (const [i, pk] of picks.entries()) {
    const pr = all.find((x) => x.id === pk.id);
    if (!pr) continue;
    const card = h('div', 'sug');
    const b = h('button', 'thumb' + (pr.id === state.activePreset ? ' active' : ''));
    b.dataset.id = pr.id;
    const cv = h('canvas');
    cv.width = cv.height = 160;
    b.append(...thumbBody(cv, pr.name, i));
    paintThumb(cv, pr.p, pr.id);
    b.addEventListener('click', () => applyPreset(pr.id));
    card.append(b, h('span', 'why', t('sug.' + (pk.tag ?? 'fit') as `sug.${Tag | 'fit'}`)));
    row.append(card);
  }
  box.append(row);
  return box;
}

// ---------- Chỉnh riêng từng vùng ----------
const maskView = $<HTMLCanvasElement>('maskView');
const brushRing = $('brushRing');
let pack: Pack | null = null;

function syncMasks(): void {
  pack = curSrc ? packAll(state.regions, curSrc) : null;
  renderer.setMask(pack);
  updateOverlay();
  schedule();
}
function clearRegions(): void {
  state.regions = [];
  state.region = 0;
  state.brush = 'off';
  pack = null;
  renderer.setMask(null);
  updateOverlay();
  updateModes();
}
function setRegions(data: RegionData[]): void {
  if (!curSrc) return;
  if (!data.length && !state.regions.length) return;
  state.regions = data.map((d) => buildRegion(d, curSrc!));
  state.region = Math.min(state.region, Math.max(0, state.regions.length - 1));
  if (!state.regions.length) state.brush = 'off';
  syncMasks();
  updateModes();
}
function updateOverlay(): void {
  const on = state.tab === 'local' && state.showMask && state.loaded;
  drawOverlay(maskView, on ? state.regions[state.region] ?? null : null);
}
const paintActive = (): boolean => state.loaded && state.tab === 'local' && state.brush !== 'off' && !!state.regions[state.region] && !state.pickMode && !state.compare;
function updateModes(): void {
  view.classList.toggle('painting', paintActive());
  if (!paintActive()) brushRing.hidden = true;
  syncFocusTouch();
}

const DEFAULT_ADJ: Record<RegionKind, [number, number, number, number, number]> = {
  sky: [-0.12, 0.12, 0.35, 0, 0],
  skin: [0.12, 0, 0, 0.05, -0.35],
  brush: [0.25, 0, 0, 0, 0],
};
function addRegion(kind: RegionKind): void {
  if (!curSrc) return;
  if (state.regions.length >= MAX_REGIONS) {
    toast(t('rgFull'));
    return;
  }
  const same = state.regions.filter((r) => r.kind === kind).length;
  const name = t('rg.' + kind) + (same ? ` ${same + 1}` : '');
  const reg = buildRegion({ name, kind, invert: false, strokes: [], adj: [...DEFAULT_ADJ[kind]], }, curSrc);
  state.regions.push(reg);
  state.region = state.regions.length - 1;
  state.brush = kind === 'brush' ? 'add' : 'off';
  if (kind !== 'brush') {
    const a = reg.cv.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, reg.cv.width, reg.cv.height).data;
    let n = 0;
    for (let i = 3; i < a.length; i += 4) if (a[i] > 80) n++;
    if (n < a.length / 4 / 250) toast(t('rgNone'), 3500);
  }
  syncMasks();
  showTab('local');
}
function deleteRegion(): void {
  state.regions.splice(state.region, 1);
  state.region = Math.max(0, Math.min(state.region, state.regions.length - 1));
  if (!state.regions.length) state.brush = 'off';
  syncMasks();
  showTab('local');
}
function invertRegion(): void {
  const r = state.regions[state.region];
  if (!r || !curSrc) return;
  state.regions[state.region] = buildRegion({ ...stripRegion(r), invert: !r.invert }, curSrc);
  syncMasks();
  showTab('local'); // dựng lại thanh trượt cho đúng vùng mới
}

// ---------- Làm mờ hậu cảnh ----------
const focusRing = $('focusRing');
let ringTimer = 0;
function syncFocusTouch(): void {
  view.classList.toggle('focusing', focusActive());
}
function focusActive(): boolean {
  return state.loaded && state.tab === 'local' && state.fx.blur > 0 && !paintActive() && !state.pickMode && !state.compare;
}
function showFocusRing(): void {
  const fx = state.fx;
  const sr = stage.getBoundingClientRect();
  const vr = view.getBoundingClientRect();
  const d = fx.br * 2 * vr.height;
  focusRing.style.width = focusRing.style.height = `${d}px`;
  focusRing.style.left = `${vr.left - sr.left + fx.bx * vr.width}px`;
  focusRing.style.top = `${vr.top - sr.top + fx.by * vr.height}px`;
  focusRing.hidden = false;
  clearTimeout(ringTimer);
  ringTimer = window.setTimeout(() => { focusRing.hidden = true; }, 1400);
}
function moveFocus(e: PointerEvent): void {
  const vr = view.getBoundingClientRect();
  state.fx.bx = Math.min(1, Math.max(0, (e.clientX - vr.left) / vr.width));
  state.fx.by = Math.min(1, Math.max(0, (e.clientY - vr.top) / vr.height));
  showFocusRing();
  schedule();
}
let focusDrag = false;
view.addEventListener('pointerdown', (e) => {
  if (!focusActive() || e.button > 0) return;
  focusDrag = true;
  moveFocus(e);
});
view.addEventListener('pointermove', (e) => { if (focusDrag) moveFocus(e); });
window.addEventListener('pointerup', () => { focusDrag = false; });
window.addEventListener('pointercancel', () => { focusDrag = false; });
function focusSection(): void {
  const fx = state.fx;
  bodyEl.append(h('div', 'subtitle', t('blurTitle')), h('p', 'hint', t('blurHint')));
  bodyEl.append(
    slider({ label: t('blurAmt'), min: 0, max: 1, def: 0, get: () => fx.blur, set: (v) => { fx.blur = v; }, onInput: () => { syncFocusTouch(); if (fx.blur > 0) showFocusRing(); } }),
    slider({ label: t('blurSize'), min: 0.08, max: 0.6, def: 0.28, get: () => fx.br, set: (v) => { fx.br = v; }, onInput: () => { if (fx.blur > 0) showFocusRing(); } }),
  );
}

function tabLocal(): void {
  tabLocalAreas();
  focusSection();
}

function tabLocalAreas(): void {
  bodyEl.append(h('p', 'hint', t('rgHint')));
  if (state.regions.length) {
    const chips = h('div', 'cats');
    state.regions.forEach((r, i) => {
      const b = h('button', 'chip' + (i === state.region ? ' active' : ''), r.name);
      b.addEventListener('click', () => { state.region = i; showTab('local'); });
      chips.append(b);
    });
    bodyEl.append(chips);
  }
  if (state.regions.length < MAX_REGIONS) {
    bodyEl.append(h('div', 'subtitle', t('rgAdd')));
    const add = h('div', 'actions');
    for (const k of ['sky', 'skin', 'brush'] as RegionKind[]) {
      const b = h('button', 'btn small', t('rg.' + k));
      b.addEventListener('click', () => addRegion(k));
      add.append(b);
    }
    bodyEl.append(add);
  }
  const reg = state.regions[state.region];
  if (!reg) return;

  bodyEl.append(h('div', 'subtitle', reg.name));
  const labels = ['rgExp', 'rgCon', 'rgSat', 'rgTemp', 'rgDetail'];
  labels.forEach((lab, k) => {
    bodyEl.append(slider({ label: t(lab), min: -1, max: 1, def: 0, get: () => reg.adj[k], set: (v) => { reg.adj[k] = v; } }));
  });

  bodyEl.append(h('div', 'subtitle', t('rgPaint')));
  const modes = h('div', 'cats');
  for (const [m, key] of [['add', 'rgAddPaint'], ['erase', 'rgErase']] as const) {
    const b = h('button', 'chip' + (state.brush === m ? ' active' : ''), t(key));
    b.addEventListener('click', () => {
      state.brush = state.brush === m ? 'off' : m;
      modes.querySelectorAll('.chip').forEach((x) => x.classList.remove('active'));
      if (state.brush === m) b.classList.add('active');
      updateModes();
    });
    modes.append(b);
  }
  const show = h('button', 'chip' + (state.showMask ? ' active' : ''), t('rgShow'));
  show.addEventListener('click', () => {
    state.showMask = !state.showMask;
    show.classList.toggle('active', state.showMask);
    updateOverlay();
  });
  modes.append(show);
  bodyEl.append(modes);
  bodyEl.append(
    slider({ label: t('rgSize'), min: 0.02, max: 0.25, def: 0.08, get: () => state.brushR, set: (v) => { state.brushR = v; } }),
    slider({ label: t('rgSoft'), min: 0, max: 1, def: 0.6, get: () => state.brushSoft, set: (v) => { state.brushSoft = v; } }),
  );
  const acts = h('div', 'actions');
  const inv = h('button', 'btn small', t('rgInvert'));
  inv.addEventListener('click', invertRegion);
  const del = h('button', 'btn small', t('rgDelete'));
  del.addEventListener('click', deleteRegion);
  acts.append(inv, del);
  bodyEl.append(acts);
}

// Tô lên ảnh bằng cọ
let stroke: Stroke | null = null;
let paintRaf = 0;
function ring(e: PointerEvent): void {
  if (!paintActive()) return;
  const sr = stage.getBoundingClientRect();
  const vr = view.getBoundingClientRect();
  const d = state.brushR * 2 * vr.width;
  brushRing.style.width = brushRing.style.height = `${d}px`;
  brushRing.style.left = `${e.clientX - sr.left}px`;
  brushRing.style.top = `${e.clientY - sr.top}px`;
  brushRing.hidden = false;
}
function flushPaint(): void {
  paintRaf = 0;
  const reg = state.regions[state.region];
  if (!reg || !curSrc) return;
  pack ??= newPack(reg.cv.width, reg.cv.height);
  writeChannel(pack, state.region, reg);
  renderer.setMask(pack);
  updateOverlay();
  schedule();
}
view.addEventListener('pointerdown', (e) => {
  if (!paintActive() || e.button > 0) return;
  const reg = state.regions[state.region];
  const r = view.getBoundingClientRect();
  view.setPointerCapture(e.pointerId);
  stroke = { pts: [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height], r: state.brushR, soft: state.brushSoft, erase: state.brush === 'erase' };
  paintStroke(reg, stroke, 0);
  ring(e);
  if (!paintRaf) paintRaf = requestAnimationFrame(flushPaint);
  e.preventDefault();
});
view.addEventListener('pointermove', (e) => {
  ring(e);
  if (!stroke) return;
  const reg = state.regions[state.region];
  const r = view.getBoundingClientRect();
  const from = stroke.pts.length / 2;
  stroke.pts.push(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
  paintStroke(reg, stroke, from);
  if (!paintRaf) paintRaf = requestAnimationFrame(flushPaint);
});
view.addEventListener('pointerleave', () => { if (!stroke) brushRing.hidden = true; });
const endStroke = (): void => {
  if (!stroke) return;
  const reg = state.regions[state.region];
  if (reg) reg.strokes.push(stroke);
  stroke = null;
  brushRing.hidden = true;
  flushPaint();
};
window.addEventListener('pointerup', endStroke);
window.addEventListener('pointercancel', endStroke);

// ---------- Xuất / nhập ----------
async function shareOrDownload(blob: Blob, name: string, type: string): Promise<'shared' | 'downloaded' | 'cancel'> {
  const file = new File([blob], name, { type });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      return 'shared';
    }
  } catch (e) {
    if ((e as DOMException).name === 'AbortError') return 'cancel';
  }
  const a = h('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'downloaded';
}

/** Mọi thứ cần để xuất một ảnh, tách khỏi trạng thái editor để xuất nền không đụng vào ảnh đang chỉnh. */
interface ExportCtx {
  r: Renderer;
  p: Params;
  lutAmt: number;
  stamp: number;
  fx: FxState;
  stampDate: Date;
}

const exportBlob = (): Promise<Blob> =>
  composeExport({ r: renderer, p: state.params, lutAmt: state.hasLut ? state.lutAmt : 0, stamp: stampMode(), fx: state.fx, stampDate: state.stampDate });

async function composeExport(ctx: ExportCtx): Promise<Blob> {
  const blob = await ctx.r.exportJpeg(ctx.p, ctx.lutAmt);
  const mode = ctx.stamp;
  const fx = ctx.fx;
  const lines = captionLines(fx);
  const hasBlend = fx.leak > 0;
  if (!mode && fx.frame === 'none' && !lines.length && !hasBlend) return blob;
  await Promise.all([stampReady(), fxFontsReady()]);
  const bmp = await createImageBitmap(blob);
  const iw = bmp.width;
  const ih = bmp.height;
  const spec = frameSpec(fx.frame, iw, ih);
  const Wt = iw + spec.l + spec.r;
  const Ht = ih + spec.t + spec.b;
  const k = Math.min(1, Math.sqrt(MAX_PIXELS / (Wt * Ht)));
  const cv = document.createElement('canvas');
  cv.width = Math.round(Wt * k);
  cv.height = Math.round(Ht * k);
  const ctx2 = cv.getContext('2d')!;
  ctx2.scale(k, k);
  ctx2.drawImage(bmp, spec.l, spec.t);
  bmp.close();
  if (hasBlend) {
    const tmp = document.createElement('canvas');
    tmp.width = iw;
    tmp.height = ih;
    drawBlend(tmp.getContext('2d')!, iw, ih, blendOpts(fx));
    ctx2.globalCompositeOperation = 'screen';
    ctx2.drawImage(tmp, spec.l, spec.t);
    ctx2.globalCompositeOperation = 'source-over';
  }
  if (mode) {
    ctx2.save();
    ctx2.translate(spec.l, spec.t);
    drawStamp(ctx2, iw, ih, mode, ctx.stampDate);
    ctx2.restore();
  }
  drawFrame(ctx2, spec, iw, ih, lines, fx.tstyle);
  return new Promise((resolve, reject) => cv.toBlob((b) => (b ? resolve(b) : reject(new Error('compose'))), 'image/jpeg', 1));
}

// ---------- Xuất nền: vẫn chỉnh ảnh khác, hoặc về màn hình chính, trong lúc ảnh đang được xuất ----------
const bgBox = $('bgjob');
const bgText = $('bgText');
const bgSave = $<HTMLButtonElement>('bgSave');
const bgSpin = $('bgSpin');
let bgRenderer: Renderer | null = null;
let bgFiles: File[] = [];
let bgCancel = false;
let bgRunning = false;

function bgShow(text: string, opts: { ready?: boolean; spin?: boolean } = {}): void {
  bgBox.hidden = false;
  bgText.textContent = text;
  bgSave.hidden = !opts.ready;
  bgSpin.hidden = !opts.spin;
}
function bgHide(): void {
  bgBox.hidden = true;
  bgFiles = [];
}

async function saveAll(): Promise<void> {
  if (!state.loaded || batch.length < 2) return;
  if (bgRunning || bgFiles.length) {
    toast(t('bgBusy'), 3000);
    return;
  }
  // Chụp lại toàn bộ thứ cần xuất ngay lúc bấm, để em chỉnh tiếp thoải mái mà ảnh xuất vẫn đúng như lúc bấm
  const cur = lookNow();
  batchLook[batchIdx] = cur;
  const jobs = batch.map((src, i) => ({ src, look: batchLook[i] ?? cur }));
  const fx = { ...state.fx };
  const stampDate = state.stampDate;
  bgRunning = true;
  bgCancel = false;
  const files: File[] = [];
  const stamp = Date.now();
  try {
    bgRenderer ??= new Renderer(document.createElement('canvas'));
    for (const [i, job] of jobs.entries()) {
      if (bgCancel) return;
      bgShow(t('bgRun').replace('{i}', String(i + 1)).replace('{n}', String(jobs.length)), { spin: true });
      // nhường luồng chính để editor không bị khựng
      await new Promise((r) => setTimeout(r, 40));
      bgRenderer.setImage(job.src);
      const rs = (job.look.rg ?? []).map((d) => buildRegion(d, job.src));
      bgRenderer.setMask(packAll(rs, job.src));
      bgRenderer.setLocalAdj(adjArray(rs));
      const bf = job.look.bf ?? BLUR_OFF;
      bgRenderer.setFocus(bf.bx, bf.by, bf.br, bf.blur);
      const blob = await composeExport({ r: bgRenderer, p: job.look.p, lutAmt: 0, stamp: stampMode(job.look.id), fx, stampDate });
      files.push(new File([blob], `preset-love-${stamp}-${i + 1}.jpg`, { type: 'image/jpeg' }));
    }
    bgFiles = files;
    bgShow(t('bgDone').replace('{n}', String(files.length)), { ready: true });
  } catch {
    bgShow(t('bgFail'));
  } finally {
    bgRunning = false;
    // trả bộ nhớ ảnh lớn của renderer nền
    const tiny = document.createElement('canvas');
    tiny.width = tiny.height = 1;
    bgRenderer?.setImage(tiny);
    bgRenderer?.setMask(null);
  }
}

bgSave.addEventListener('click', async () => {
  const files = bgFiles;
  if (!files.length) return;
  // Phải làm trong lúc bấm nút thì iPhone mới cho mở bảng lưu ảnh
  try {
    if (navigator.canShare?.({ files })) {
      await navigator.share({ files });
      toast(t('saved'));
      bgHide();
      return;
    }
  } catch (e) {
    if ((e as DOMException).name === 'AbortError') return;
  }
  for (const file of files) {
    const a = h('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    await new Promise((r) => setTimeout(r, 250));
  }
  toast(t('downloaded'));
  bgHide();
});
$('bgClose').addEventListener('click', () => {
  if (bgRunning) bgCancel = true;
  bgHide();
});

async function previewSocial(): Promise<void> {
  if (!state.loaded) return;
  try {
    const url = URL.createObjectURL(await withBusy(t('busySave'), exportBlob));
    showSocial(url, t, () => URL.revokeObjectURL(url));
  } catch {
    toast(t('saveFail'));
  } finally {
    layout();
  }
}

async function saveImage(): Promise<void> {
  if (!state.loaded) return;
  btnSave.disabled = true;
  try {
    const r = await shareOrDownload(await withBusy(t('busySave'), exportBlob), `preset-love-${Date.now()}.jpg`, 'image/jpeg');
    if (r === 'shared') toast(t('saved'));
    else if (r === 'downloaded') toast(t('downloaded'));
  } catch {
    toast(t('saveFail'));
  } finally {
    btnSave.disabled = false;
    layout();
  }
}

// ---------- Sự kiện ----------
// Menu nút + và ảnh gần đây
const addMenu = $('addMenu');
const recentMenu = $('recentMenu');
const saveMenu = $('saveMenu');
const closeMenus = () => { addMenu.hidden = true; recentMenu.hidden = true; saveMenu.hidden = true; };
$('btnAdd').addEventListener('click', (e) => {
  e.stopPropagation();
  const open = addMenu.hidden;
  closeMenus();
  addMenu.hidden = !open;
});
$('btnRecent').addEventListener('click', async (e) => {
  e.stopPropagation();
  const open = recentMenu.hidden;
  closeMenus();
  if (!open) return;
  const items = await listRecent();
  recentMenu.textContent = '';
  if (!items.length) {
    recentMenu.append(h('p', 'hint', t('noRecent')));
  } else {
    const grid = h('div', 'recent-grid');
    for (const it of items) {
      const b = h('button', 'recent-item');
      const img = h('img');
      img.src = it.thumb;
      img.alt = '';
      b.append(img);
      b.addEventListener('click', async () => {
        closeMenus();
        const url = URL.createObjectURL(it.blob);
        try {
          const im = new Image();
          im.src = url;
          await im.decode();
          setSource(fitToCanvas(im, im.naturalWidth, im.naturalHeight), false);
        } catch {
          toast(t('loadFail'));
        } finally {
          URL.revokeObjectURL(url);
        }
      });
      grid.append(b);
    }
    const clear = h('button', 'clear-recent', t('clearRecent'));
    clear.addEventListener('click', async () => {
      await clearRecent();
      closeMenus();
      toast(t('clearedRecent'));
    });
    recentMenu.append(grid, clear);
  }
  recentMenu.hidden = false;
});
document.addEventListener('click', closeMenus);
let pickMode: 'open' | 'add' = 'open';
function pickFiles(mode: 'open' | 'add'): void {
  pickMode = mode;
  fileIn.click();
}
$('btnOpen').addEventListener('click', () => pickFiles('open'));
$('btnMulti').addEventListener('click', () => pickFiles(state.loaded ? 'add' : 'open'));
$('btnMultiHome').addEventListener('click', () => pickFiles('open'));
$('btnChoose').addEventListener('click', () => pickFiles('open'));
// Đã mở từ lối tắt ngoài màn hình chính rồi thì không nhắc tạo lối tắt nữa
if (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true) {
  $('btnGuideHome').hidden = true;
}
$('btnHome').addEventListener('click', async () => {
  closeMenus();
  if (!state.loaded) return;
  await draftFlush();
  state.loaded = false;
  batch.length = 0;
  batchLook.length = 0;
  batchEl.hidden = true;
  emptyEl.hidden = false;
  frame.hidden = true;
  bar.hidden = true;
  panel.hidden = true;
  $('app').classList.remove('loaded');
  btnSave.disabled = true;
  layout();
  void refreshResume();
  if (draftOwned) toast(t('homeSaved'), 3000);
});
const nativeIn = $<HTMLInputElement>('nativeFile');
$('camNative').addEventListener('click', () => {
  camera.close();
  nativeIn.click();
});
nativeIn.addEventListener('change', () => {
  const f = nativeIn.files?.[0];
  nativeIn.value = '';
  if (f) void loadFiles([f]);
});
btnSave.addEventListener('click', (e) => {
  e.stopPropagation();
  const open = saveMenu.hidden;
  closeMenus();
  const all = $('btnSaveAll');
  all.hidden = batch.length < 2;
  all.textContent = `${t('saveAll')} (${batch.length})`;
  saveMenu.hidden = !open;
});
$('btnSaveAll').addEventListener('click', () => void saveAll());
$('btnPreview').addEventListener('click', () => void previewSocial());
$('btnSaveDevice').addEventListener('click', () => void saveImage());

fileIn.addEventListener('change', () => {
  const list = [...(fileIn.files ?? [])];
  if (list.length) void (pickMode === 'add' ? appendFiles(list) : loadFiles(list));
  pickMode = 'open';
  fileIn.value = '';
});
$<HTMLInputElement>('refImg').addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement;
  const f = input.files?.[0];
  input.value = '';
  if (!f) return;
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    state.params = extractLook(img, img.naturalWidth, img.naturalHeight);
    state.activePreset = null;
    state.intensity = 1;
    schedule();
    showTab('presets');
    // đợi ảnh vẽ lại xong rồi mới hỏi tên, để người dùng thấy kết quả
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const name = (await askText(t('fromPhotoName'), t('save'), t('dlgCancel'))) ?? '';
    if (name) {
      state.userPresets.push({ id: 'u' + Date.now(), name, p: cloneParams(state.params) });
      saveUserPresets();
      state.cat = 'mine';
      toast(t('presetSaved'));
      showTab('presets');
    } else {
      toast(t('fromPhotoDone'));
    }
  } catch {
    toast(t('loadFail'));
  } finally {
    URL.revokeObjectURL(url);
  }
});

$('btnCrop').addEventListener('click', () => void runCrop());
btnUndo.addEventListener('click', undo);
btnRedo.addEventListener('click', redo);
$('btnReset').addEventListener('click', () => {
  // Đặt lại hoàn toàn: về ảnh gốc, không bộ lọc, không chỉnh, không khung/chữ
  state.params = cloneParams(DEFAULTS);
  state.activePreset = null;
  state.intensity = 1;
  state.compare = false;
  Object.assign(state.fx, FX_DEFAULT);
  if (state.hasLut) { renderer.setLut(null); state.hasLut = false; }
  layout();
  schedule();
  showTab(state.tab);
  toast(t('resetDone'));
});

// So sánh trước/sau: kéo thanh dọc trên ảnh, bên trái là ảnh gốc
function setSplit(x: number): void {
  state.split = Math.max(0.02, Math.min(0.98, x));
  splitEl.style.setProperty('--x', String(state.split));
  schedule();
}
function setCompare(on: boolean): void {
  state.compare = on;
  btnCompare.classList.toggle('on', on);
  splitEl.hidden = !on;
  splitEl.style.setProperty('--x', String(state.split));
  syncFocusTouch();
  schedule();
}
btnCompare.addEventListener('click', () => setCompare(!state.compare));
const grip = splitEl.querySelector<HTMLElement>('.grip')!;
let dragging = false;
const moveTo = (clientX: number) => {
  const r = view.getBoundingClientRect();
  setSplit((clientX - r.left) / r.width);
};
grip.addEventListener('pointerdown', (e) => {
  dragging = true;
  grip.setPointerCapture(e.pointerId);
  moveTo(e.clientX);
});
grip.addEventListener('pointermove', (e) => { if (dragging) moveTo(e.clientX); });
grip.addEventListener('pointerup', () => { dragging = false; });
grip.addEventListener('pointercancel', () => { dragging = false; });
// Chạm vào bất kỳ chỗ nào trên ảnh khi đang so sánh cũng đưa thanh tới đó
// Vuốt ngang trên ảnh: thanh so sánh chạy theo ngón tay, dừng ở đâu thì giữ nguyên ở đó
// (bên trái màu gốc, bên phải màu đã chỉnh). Bấm nút So sánh lần nữa để tắt.
let swipe: { x: number; on: boolean } | null = null;
view.addEventListener('pointerdown', (e) => {
  if (state.pickMode || !state.loaded || e.button > 0 || paintActive() || focusActive()) return;
  swipe = { x: e.clientX, on: state.compare };
  if (state.compare) moveTo(e.clientX);
});
view.addEventListener('pointermove', (e) => {
  if (!swipe || state.pickMode) return;
  if (!swipe.on) {
    if (Math.abs(e.clientX - swipe.x) < 14) return;
    swipe.on = true;
    clearTimeout(holdTimer);
    setHold(false);
    setCompare(true);
  }
  moveTo(e.clientX);
});
window.addEventListener('pointerup', () => { swipe = null; });
window.addEventListener('pointercancel', () => { swipe = null; });

// Chấm màu
btnPick.addEventListener('click', () => {
  state.pickMode = !state.pickMode;
  btnPick.classList.toggle('on', state.pickMode);
  view.classList.toggle('picking', state.pickMode);
  syncFocusTouch();
  if (state.pickMode) toast(t('pickOn'), 3500);
  else hideLoupe();
});
// Con trỏ xem trước màu: rê trên ảnh để thấy màu ở điểm đó (điện thoại: chạm giữ và kéo), nhấc ra là lấy
const loupe = $('loupe');
const loupeSw = $('loupeSw');
const loupeHx = $('loupeHx');
const probe = document.createElement('canvas');
probe.width = probe.height = 1;
const probeCtx = probe.getContext('2d', { willReadFrequently: true })!;
/** Màu của ảnh gốc (chưa lọc) tại điểm đang trỏ, lấy trung bình vùng nhỏ bằng một điểm ảnh màn hình để đỡ nhiễu. */
function colorAt(clientX: number, clientY: number): string | null {
  if (!curSrc) return null;
  const r = view.getBoundingClientRect();
  const fx = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
  const fy = Math.min(1, Math.max(0, (clientY - r.top) / r.height));
  const size = Math.max(1, Math.round(curSrc.width / r.width));
  const sx = Math.min(curSrc.width - size, Math.max(0, Math.round(fx * curSrc.width - size / 2)));
  const sy = Math.min(curSrc.height - size, Math.max(0, Math.round(fy * curSrc.height - size / 2)));
  probeCtx.clearRect(0, 0, 1, 1);
  probeCtx.drawImage(curSrc, sx, sy, size, size, 0, 0, 1, 1);
  const [R, G, B] = probeCtx.getImageData(0, 0, 1, 1).data;
  return '#' + [R, G, B].map((v) => v.toString(16).padStart(2, '0')).join('');
}
function showLoupe(e: PointerEvent): void {
  if (!state.pickMode) return;
  const hex = colorAt(e.clientX, e.clientY);
  if (!hex) return;
  if (pickDown) lastHex = hex;
  $('toast').classList.remove('show'); // gợi ý ban đầu không che con trỏ
  const sr = stage.getBoundingClientRect();
  const x = Math.min(sr.width - 70, Math.max(70, e.clientX - sr.left));
  const y = e.clientY - sr.top;
  // đặt phía trên điểm trỏ (ngón tay không che); sát mép trên thì đặt phía dưới
  const below = y < 64;
  loupe.style.left = `${x}px`;
  loupe.style.top = `${y}px`;
  loupe.classList.toggle('below', below);
  loupeSw.style.background = hex;
  loupeHx.textContent = hex.toUpperCase();
  loupe.hidden = false;
}
const hideLoupe = (): void => { loupe.hidden = true; };
let lastHex: string | null = null;
let pickDown = false;
/** Nhấc ngón: lấy màu cuối cùng đã thấy, kể cả khi ngón đã trượt ra ngoài ảnh. */
function finishPick(): void {
  if (!pickDown) return;
  pickDown = false;
  hideLoupe();
  const hex = lastHex;
  lastHex = null;
  if (!hex || !state.pickMode) return;
  state.picked = hex;
  state.pickMode = false;
  btnPick.classList.remove('on');
  view.classList.remove('picking');
  toast(`${colorName(hex, getLang() === 'vi')} ${hex.toUpperCase()}`, 2600, hex);
  showTab('tone');
}
view.addEventListener('pointerdown', (e) => {
  if (state.pickMode) {
    view.setPointerCapture(e.pointerId);
    pickDown = true;
    lastHex = null;
  }
  showLoupe(e);
});
view.addEventListener('pointermove', showLoupe);
view.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !pickDown) hideLoupe(); });
window.addEventListener('pointerup', finishPick);
window.addEventListener('pointercancel', finishPick);

// Nhấn giữ ảnh để xem màu gốc, thả ra thì về lại màu đã chỉnh
let holdTimer = 0;
let holding = false;
function setHold(on: boolean): void {
  if (holding === on) return;
  holding = on;
  stage.classList.toggle('holding', on);
  schedule();
}
view.addEventListener('pointerdown', (e) => {
  if (state.pickMode || state.compare || !state.loaded || e.button > 0 || paintActive() || focusActive()) return;
  clearTimeout(holdTimer);
  holdTimer = window.setTimeout(() => setHold(true), 160);
});
const endHold = (): void => {
  clearTimeout(holdTimer);
  setHold(false);
};
window.addEventListener('pointerup', endHold);
window.addEventListener('pointercancel', endHold);
view.addEventListener('contextmenu', (e) => e.preventDefault());

$('btnView').addEventListener('click', async () => {
  if (!state.loaded) return;
  try {
    const blob = await withBusy(t('viewBusy'), exportBlob);
    openViewer(blob, t('cropCancel'));
  } catch (e) {
    console.error(e);
    toast(t('saveFail'));
  }
});

// Camera trực tiếp: chụp xong chuyển thẳng vào phần chỉnh ảnh với bộ lọc đã chọn
const camera = new Camera({
  presets: () => allPresets(),
  t,
  toast,
  onVideo: async (blob, type) => {
    const ext = type.includes('mp4') ? 'mp4' : 'webm';
    const r = await shareOrDownload(blob, `preset-love-${Date.now()}.${ext}`, type.split(';')[0]);
    if (r === 'shared') toast(t('saved'));
    else if (r === 'downloaded') toast(t('downloaded'));
  },
  onCapture: (frameCanvas, params, presetId, stamp = true, strip = false) => {
    setSource(fitToCanvas(frameCanvas, frameCanvas.width, frameCanvas.height));
    // Dải photobooth: chưa có khung nào đè lên, mở sẵn tab Khung để em tự chọn
    if (strip) state.fx.frame = 'none';
    state.shot = stamp;
    state.params = params;
    state.activePreset = presetId;
    state.intensity = 1;
    histReset(); // mốc hoàn tác là ảnh vừa chụp với bộ lọc đang chọn, không phải ảnh gốc trống
    schedule();
    showTab(strip ? 'frame' : 'presets');
    if (strip) toast(t('boothReady'), 3500);
  },
});
document.addEventListener('visibilitychange', () => { if (document.hidden) camera.release(); });
const collage = new Collage({
  t,
  toast,
  onDone: (frameCanvas) => {
    setSource(fitToCanvas(frameCanvas, frameCanvas.width, frameCanvas.height));
    showTab('presets');
  },
});
$('btnCollage').addEventListener('click', () => collage.open());
/** Hộp thoại nhỏ hỏi có muốn xem hướng dẫn không. Hỏi một lần duy nhất. */
function askTour(): void {
  if (document.getElementById('tourAsk') || document.getElementById('tour')) return;
  markTourSeen();
  const wrap = document.createElement('div');
  wrap.id = 'tourAsk';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  const card = document.createElement('div');
  card.className = 'ask-card';
  const h = document.createElement('p');
  h.textContent = t('tour.ask');
  const row = document.createElement('div');
  row.className = 'ask-row';
  const no = document.createElement('button');
  no.className = 'btn';
  no.textContent = t('tour.askNo');
  const yes = document.createElement('button');
  yes.className = 'btn primary';
  yes.textContent = t('tour.askYes');
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') close();
    else if (e.key === 'Tab') {
      // giữ focus trong hộp thoại
      e.preventDefault();
      (document.activeElement === no ? yes : no).focus();
    }
  };
  const close = (): void => {
    document.removeEventListener('keydown', onKey);
    wrap.remove();
  };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap) close();
  });
  no.addEventListener('click', close);
  yes.addEventListener('click', () => {
    close();
    openTour();
  });
  row.append(no, yes);
  card.append(h, row);
  wrap.append(card);
  document.body.append(wrap);
  yes.focus();
}
/** Hướng dẫn chỉ thẳng lên giao diện chỉnh ảnh; chưa có ảnh thì nhắc mở ảnh trước. */
function openTour(): void {
  if (document.getElementById('tour')) return;
  if (!state.loaded) {
    toast(t('tour.needPhoto'), 3500);
    return;
  }
  const rng = (key: string): [number, number] => {
    const c = [...LIGHT, ...COLOR, ...FX].find((x) => x.key === key);
    return c ? [c.min, c.max] : [-1, 1];
  };
  const keep = new Map<string, number>();
  startTour({
    t,
    showTab,
    range: rng,
    preview: (key, v) => {
      const k = key as NumKey;
      if (!keep.has(key)) keep.set(key, state.params[k]);
      if (v === null) {
        state.params[k] = keep.get(key)!;
        keep.delete(key);
      } else {
        state.params[k] = (keep.get(key) ?? 0) + v;
      }
      render();
    },
  });
}
$('btnGuide').addEventListener('click', openTour);
$('btnHelp').addEventListener('click', openTour);
$('btnGuideHome').addEventListener('click', () => showGuide(t, true));
if (isStandalone()) $('btnGuideHome').hidden = true;
$('btnCamera').addEventListener('click', () => void camera.open());
$('btnShoot').addEventListener('click', () => void camera.open());
$('btnBoothHome').addEventListener('click', () => void camera.open('booth'));
$('btnCollageHome').addEventListener('click', () => collage.open());
$('btnBooth').addEventListener('click', () => void camera.open('booth'));

// Ngôn ngữ
function applyLang(): void {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n!); });
  document.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle!);
    el.setAttribute('aria-label', el.title);
  });
  document.title = 'Preset Love';
  $('btnLang').textContent = getLang().toUpperCase();
  showTab(state.tab);
}
function applyTheme(cream: boolean): void {
  if (cream) document.documentElement.dataset.theme = 'cream';
  else delete document.documentElement.dataset.theme;
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = cream ? '#e3d9c2' : '#000000';
  try { localStorage.setItem('pl.theme', cream ? 'cream' : 'dark'); } catch { /* chế độ riêng tư */ }
}
$('btnTheme').addEventListener('click', () => {
  const cream = document.documentElement.dataset.theme !== 'cream';
  applyTheme(cream);
  toast(t(cream ? 'themeCream' : 'themeDark'));
});
$('btnLang').addEventListener('click', () => {
  setLang(getLang() === 'vi' ? 'en' : 'vi');
  applyLang();
});
setLang(getLang());
applyLang();



// Màn hình chờ: thanh tiến độ chạy theo các mốc tải thật (mã chạy xong, phông chữ, khung hình đầu tiên),
// giữ tối thiểu ~2 giây kể từ lúc mở để em kịp thấy trái tim nhảy, rồi mờ dần.
{
  const splash = document.getElementById('splash');
  if (splash) {
    let shown = 0.08;
    const put = (v: number): void => {
      shown = v;
      splash.style.setProperty('--p', v.toFixed(4));
    };
    put(shown);
    let fontsOk = false;
    let paintOk = false;
    const fonts = document.fonts?.ready ?? Promise.resolve();
    void fonts.then(() => { fontsOk = true; });
    requestAnimationFrame(() => requestAnimationFrame(() => { paintOk = true; }));
    const MIN = 2200;
    let finished = false;
    let last = performance.now();
    const tick = (now: number): void => {
      const dt = Math.min(34, now - last);
      last = now;
      // thanh chạy đều theo thời gian tới ~92%, chỉ chạm 100% khi đã đủ thời gian và các mốc thật đã xong
      const x = Math.min(1, now / (MIN - 300));
      const eased = 1 - Math.pow(1 - x, 2);
      const goal = fontsOk && paintOk && now >= MIN ? 1 : Math.min(0.92, 0.08 + 0.84 * eased);
      const speed = goal >= 1 ? 0.0007 : 0.0016; // phần trăm mỗi mili giây, không bao giờ giật nhảy
      put(Math.min(goal, shown + Math.max(speed * dt, (goal - shown) * 0.06)));
      if (shown >= 0.995 && !finished) {
        finished = true;
        put(1);
        setTimeout(() => {
          splash.classList.add('out');
          setTimeout(() => splash.remove(), 450);
        }, 350);
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

// PWA
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`)
    .then((reg) => {
      // app mở lâu không đóng: mỗi lần quay lại thì hỏi xem có bản mới chưa
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void reg.update().catch(() => undefined);
      });
    })
    .catch(() => undefined);
  // bản mới tải xong và đã sẵn sàng (lần cài đầu tiên thì không báo)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) $('upd').hidden = false;
  });
  $('updBtn').addEventListener('click', async () => {
    await draftFlush().catch(() => undefined);
    location.reload();
  });
}
