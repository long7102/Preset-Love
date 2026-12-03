// Xem trước ảnh sẽ trông thế nào trên Instagram (lưới trang cá nhân, bài đăng, story) trước khi gửi đi.
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

const photo = (url: string, cls: string): HTMLImageElement => {
  const i = el('img', cls);
  i.src = url;
  i.alt = '';
  i.draggable = false;
  return i;
};

const bars = (...widths: number[]): HTMLElement => {
  const d = el('div', 'sx-bars');
  for (const w of widths) {
    const b = el('i');
    b.style.width = `${w}%`;
    d.append(b);
  }
  return d;
};

export function showSocial(url: string, t: (k: string) => string, onClose: () => void): void {
  const root = document.getElementById('social')!;
  root.textContent = '';

  const top = el('div', 'sx-top');
  const title = el('span', 'cam-title', t('socialPreview'));
  const close = el('button', 'btn small', t('collageDone'));
  close.addEventListener('click', () => {
    root.hidden = true;
    root.textContent = '';
    onClose();
  });
  top.append(title, close);

  const track = el('div', 'sx-track');
  const card = (label: string, body: HTMLElement) => {
    const c = el('figure', 'sx-card');
    c.append(body, el('figcaption', '', label));
    track.append(c);
  };

  // Lưới trang cá nhân
  const grid = el('div', 'sx-phone');
  const head = el('div', 'sx-row');
  head.append(el('i', 'sx-dot big'), bars(40, 24));
  const cells = el('div', 'sx-grid');
  for (let i = 0; i < 9; i++) {
    const c = el('div', 'sx-cell');
    if (i === 0) c.append(photo(url, 'sx-fill'));
    cells.append(c);
  }
  grid.append(head, cells);
  card(t('socialGrid'), grid);

  // Bài đăng
  const post = el('div', 'sx-phone');
  const ph = el('div', 'sx-row');
  ph.append(el('i', 'sx-dot'), bars(36));
  const pic = el('div', 'sx-post');
  pic.append(photo(url, 'sx-fill'));
  const acts = el('div', 'sx-row');
  acts.append(el('i', 'sx-dot sm'), el('i', 'sx-dot sm'), el('i', 'sx-dot sm'));
  post.append(ph, pic, acts, bars(90, 70, 40));
  card(t('socialPost'), post);

  // Story
  const story = el('div', 'sx-phone story');
  const pr = el('div', 'sx-progress');
  pr.append(el('i'));
  const sc = el('div', 'sx-story');
  sc.append(photo(url, 'sx-fill'), pr);
  const sh = el('div', 'sx-row over');
  sh.append(el('i', 'sx-dot'), bars(30));
  sc.append(sh);
  story.append(sc);
  card(t('socialStory'), story);

  root.append(top, track);
  root.hidden = false;
}
