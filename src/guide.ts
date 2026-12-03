// Màn hình hướng dẫn: hiện ở lần mở đầu tiên, mở lại được từ menu "+".
const KEY = 'pl.guide2'; // đổi khi hướng dẫn thay đổi lớn, để người dùng cũ cũng thấy lại một lần

interface Slide {
  icon: string;
  title: string;
  body?: string;
  steps?: string[];
}

const ICONS = {
  heart: '<path d="M12 21s-8-5-8-11.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8C20 16 12 21 12 21z"/>',
  sliders: '<path d="M4.5 8h15M4.5 16h15"/><circle cx="9" cy="8" r="2.4"/><circle cx="15.5" cy="16" r="2.4"/>',
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.2-2h6.6l1.2 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.4"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.2"/><rect x="13" y="4" width="7" height="7" rx="1.2"/><rect x="4" y="13" width="7" height="7" rx="1.2"/><rect x="13" y="13" width="7" height="7" rx="1.2"/>',
  strip: '<rect x="7" y="3" width="10" height="18" rx="1.5"/><path d="M7 9h10M7 15h10"/><circle cx="12" cy="6" r=".6"/><circle cx="12" cy="12" r=".6"/><circle cx="12" cy="18" r=".6"/>',
  frame: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><rect x="7" y="7" width="10" height="8" rx=".8"/>',
  drop: '<path d="M12 3.5s6 6.2 6 10.3A6 6 0 0 1 6 13.8C6 9.7 12 3.5 12 3.5z"/>',
  book: '<path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H19v14H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/>',
  share: '<path d="M12 15V4M8.5 7.5 12 4l3.5 3.5"/><path d="M7 11H6a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 18 11h-1"/>',
};

export function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function slides(t: (k: string) => string): Slide[] {
  const list: Slide[] = [
    { icon: ICONS.heart, title: t('guide.welcome'), body: t('guide.welcomeBody') },
    { icon: ICONS.sliders, title: t('guide.edit'), steps: [t('guide.edit1'), t('guide.edit2'), t('guide.edit3')] },
    { icon: ICONS.book, title: t('guide.terms'), steps: ['guide.t1', 'guide.t2', 'guide.t3', 'guide.t4', 'guide.t5', 'guide.t6'].map(t) },
    { icon: ICONS.drop, title: t('guide.color'), steps: [t('guide.color1'), t('guide.color2'), t('guide.color3')] },
    { icon: ICONS.frame, title: t('guide.frame'), steps: [t('guide.frame1'), t('guide.frame2'), t('guide.frame3')] },
    { icon: ICONS.grid, title: t('guide.collage'), steps: [t('guide.collage1'), t('guide.collage2'), t('guide.collage3')] },
    { icon: ICONS.strip, title: t('guide.booth'), steps: [t('guide.booth1'), t('guide.booth2'), t('guide.booth3')] },
    { icon: ICONS.camera, title: t('guide.cam'), steps: [t('guide.cam1'), t('guide.cam2'), t('guide.cam3')] },
  ];
  if (!isStandalone()) {
    list.push(
      isIos()
        ? { icon: ICONS.share, title: t('guide.install'), steps: [t('guide.ios1'), t('guide.ios2'), t('guide.ios3'), t('guide.ios4')] }
        : { icon: ICONS.share, title: t('guide.install'), steps: [t('guide.and1'), t('guide.and2'), t('guide.and3')] },
    );
  }
  return list;
}

export function guideSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true;
  }
}

export function showGuide(t: (k: string) => string): void {
  const root = document.getElementById('guide')!;
  const list = slides(t);
  let i = 0;

  const close = () => {
    root.hidden = true;
    root.textContent = '';
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* ignore */
    }
  };

  const render = () => {
    const s = list[i];
    const last = i === list.length - 1;
    root.textContent = '';
    const card = document.createElement('div');
    card.className = 'guide-card';

    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('class', 'guide-icon');
    icon.innerHTML = s.icon;
    const title = document.createElement('h2');
    title.textContent = s.title;
    card.append(icon, title);

    if (s.body) {
      const p = document.createElement('p');
      p.textContent = s.body;
      card.append(p);
    }
    if (s.steps) {
      const ol = document.createElement('ol');
      for (const step of s.steps) {
        const li = document.createElement('li');
        li.textContent = step;
        ol.append(li);
      }
      card.append(ol);
    }

    const dots = document.createElement('div');
    dots.className = 'guide-dots';
    list.forEach((_, k) => {
      const d = document.createElement('i');
      if (k === i) d.className = 'on';
      dots.append(d);
    });

    const actions = document.createElement('div');
    actions.className = 'guide-actions';
    const skip = document.createElement('button');
    skip.className = 'btn';
    skip.textContent = t('guide.skip');
    skip.hidden = last;
    skip.addEventListener('click', close);
    const next = document.createElement('button');
    next.className = 'btn primary big';
    next.textContent = last ? t('guide.start') : t('guide.next');
    next.addEventListener('click', () => {
      if (last) close();
      else {
        i++;
        render();
      }
    });
    actions.append(skip, next);

    root.append(card, dots, actions);
  };

  root.hidden = false;
  render();
}
