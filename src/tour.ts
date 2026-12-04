// Hướng dẫn chỉ thẳng lên giao diện: làm tối màn hình, sáng đúng nút đang nói tới, kèm một thẻ giải thích ngắn.
const KEY = 'pl.tour1';

interface Step {
  sel: string;
  tab?: string;
  title: string;
  body: string;
}

export interface TourHooks {
  t: (k: string) => string;
  showTab: (id: string) => void;
}

export function tourSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true;
  }
}

function steps(t: (k: string) => string): Step[] {
  return [
    { sel: '#tabbody', tab: 'presets', title: t('tour.filters'), body: t('tour.filtersBody') },
    { sel: '#tabs', title: t('tour.tabs'), body: t('tour.tabsBody') },
    { sel: '.params', tab: 'adjust', title: t('tour.params'), body: t('tour.paramsBody') },
    { sel: '.param-ruler', tab: 'adjust', title: t('tour.ruler'), body: t('tour.rulerBody') },
    { sel: '.terms', tab: 'adjust', title: t('tour.terms'), body: t('tour.termsBody') },
    { sel: '#bar', title: t('tour.tools'), body: t('tour.toolsBody') },
    { sel: '#tabbody', tab: 'frame', title: t('tour.frame'), body: t('tour.frameBody') },
    { sel: '#btnSave', tab: 'presets', title: t('tour.save'), body: t('tour.saveBody') },
    { sel: '#btnAdd', title: t('tour.add'), body: t('tour.addBody') },
  ];
}

export function startTour(hooks: TourHooks): void {
  const { t, showTab } = hooks;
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

  const finish = () => {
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
    const s = list[i];
    if (s.tab) showTab(s.tab);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    target = document.querySelector<HTMLElement>(s.sel);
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
    dots.className = 'tour-dots';
    list.forEach((_, k) => {
      const d = document.createElement('i');
      if (k === i) d.className = 'on';
      dots.append(d);
    });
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
    card.append(h, p, dots, row);
    setTimeout(place, 60);
    place();
  }

  window.addEventListener('resize', place);
  void show();
}
