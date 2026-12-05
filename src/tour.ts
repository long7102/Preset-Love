// Hướng dẫn chỉ thẳng lên giao diện: làm tối màn hình, sáng đúng nút đang nói tới, kèm một thẻ giải thích ngắn.
const KEY = 'pl.tour1';

interface Step {
  /** Bộ chọn CSS; thêm "|n" để lấy phần tử thứ n (từ 0) khớp bộ chọn. */
  sel: string;
  tab?: string;
  /** Phần tử cần chạm trước để hiện đúng nội dung (vd chọn một thông số). */
  click?: string;
  /** Tên thông số để tự kéo thử cho em thấy ảnh đổi ra sao. */
  demo?: string;
  title: string;
  body: string;
}

const pick = (sel: string): HTMLElement | null => {
  const [css, n] = sel.split('|');
  return document.querySelectorAll<HTMLElement>(css)[n ? Number(n) : 0] ?? null;
};

export interface TourHooks {
  t: (k: string) => string;
  showTab: (id: string) => void;
  /** Xem thử một giá trị thông số (không ghi vào lịch sử). null = trả về giá trị đang có. */
  preview: (key: string, v: number | null) => void;
  range: (key: string) => [number, number];
}

export function tourSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true;
  }
}

export function markTourSeen(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* bỏ qua */
  }
}

function steps(t: (k: string) => string): Step[] {
  const S = (sel: string, key: string, extra: Partial<Step> = {}): Step => ({ sel, title: t(`tour.${key}`), body: t(`tour.${key}Body`), ...extra });
  return [
    S('#tabbody', 'filters', { tab: 'presets' }),
    S('#tabbody', 'adjust', { tab: 'adjust', click: '.params .param|0', demo: 'exposure' }),
    S('#tabbody', 'terms', { tab: 'adjust', click: '.terms summary' }),
    S('#tabbody', 'hsl', { tab: 'hsl' }),
    S('#tabbody', 'tone', { tab: 'tone', demo: 'vignette' }),
    S('#tabbody', 'frame', { tab: 'frame' }),
    S('#btnUndo', 'undo'),
    S('#btnRedo', 'redo'),
    S('#btnCompare', 'compare'),
    S('#btnPick', 'pick'),
    S('#btnView', 'view'),
    S('#btnCrop', 'crop'),
    S('#btnReset', 'reset'),
    S('#btnSave', 'save', { tab: 'presets' }),
  ];
}

export function startTour(hooks: TourHooks): void {
  const { t, showTab, preview, range } = hooks;
  const list = steps(t);
  let i = 0;

  const root = document.createElement('div');
  root.id = 'tour';
  const spot = document.createElement('div');
  spot.className = 'tour-spot';
  const card = document.createElement('div');
  card.className = 'tour-card';
  root.append(spot, card);
  document.body.append(root);

  let demoKey: string | null = null;
  let demoTimer = 0;
  const stopDemo = () => {
    clearInterval(demoTimer);
    if (demoKey) preview(demoKey, null);
    demoKey = null;
    root.classList.remove('demo');
  };
  const startDemo = (key: string) => {
    const [lo, hi] = range(key);
    const seq = lo < 0 ? [0.55 * hi, 0, 0.55 * lo, 0] : [0.7 * hi, 0];
    let k = 0;
    demoKey = key;
    root.classList.add('demo');
    preview(key, seq[0]);
    demoTimer = window.setInterval(() => {
      k = (k + 1) % seq.length;
      preview(key, seq[k]);
    }, 1100);
  };

  const finish = () => {
    stopDemo();
    window.removeEventListener('resize', place);
    root.remove();
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* chế độ riêng tư */
    }
  };

  let target: HTMLElement | null = null;

  function place(): void {
    if (!target) return;
    const r = target.getBoundingClientRect();
    const pad = 6;
    spot.style.left = `${r.left - pad}px`;
    spot.style.top = `${r.top - pad}px`;
    spot.style.width = `${r.width + pad * 2}px`;
    spot.style.height = `${r.height + pad * 2}px`;
    const ch = card.offsetHeight;
    const below = r.bottom + pad + 14 + ch < window.innerHeight - 8;
    const top = below ? r.bottom + pad + 14 : Math.max(8, r.top - pad - 14 - ch);
    card.style.top = `${top}px`;
  }

  async function show(): Promise<void> {
    stopDemo();
    const s = list[i];
    if (s.tab) showTab(s.tab);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (s.click) {
      pick(s.click)?.click();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    target = pick(s.sel);
    if (!target || target.offsetHeight === 0) {
      // phần tử không có trên màn hình lúc này: bỏ qua bước
      if (i < list.length - 1) {
        i++;
        void show();
      } else finish();
      return;
    }
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const last = i === list.length - 1;
    card.textContent = '';
    const h = document.createElement('h3');
    h.textContent = s.title;
    const p = document.createElement('p');
    p.textContent = s.body;
    const dots = document.createElement('div');
    dots.className = 'tour-count';
    dots.textContent = `${i + 1} / ${list.length}`;
    const row = document.createElement('div');
    row.className = 'tour-actions';
    const skip = document.createElement('button');
    skip.className = 'btn';
    skip.textContent = t('guide.skip');
    skip.hidden = last;
    skip.addEventListener('click', finish);
    const next = document.createElement('button');
    next.className = 'btn primary';
    next.textContent = last ? t('tour.done') : t('guide.next');
    next.addEventListener('click', () => {
      if (last) finish();
      else {
        i++;
        void show();
      }
    });
    row.append(skip, next);
    if (s.demo) {
      const note = document.createElement('div');
      note.className = 'tour-note';
      note.textContent = t('tour.demoNote');
      card.append(h, p, note, dots, row);
      startDemo(s.demo);
    } else card.append(h, p, dots, row);
    setTimeout(place, 60);
    place();
  }

  window.addEventListener('resize', place);
  void show();
}
