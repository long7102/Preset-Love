// Hộp thoại riêng thay cho confirm/prompt mặc định của trình duyệt: cùng giao diện với app, đóng được bằng Escape hoặc chạm nền.
interface Opts {
  text: string;
  ok: string;
  cancel: string;
  /** Có trường nhập chữ không; giá trị trả về là chữ đã nhập (đã cắt khoảng trắng, giới hạn độ dài). */
  input?: { max: number; placeholder?: string };
  danger?: boolean;
}

function open(o: Opts): Promise<string | null> {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.id = 'dlg';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    const card = document.createElement('div');
    card.className = 'ask-card';
    const p = document.createElement('p');
    p.textContent = o.text;
    card.append(p);
    let field: HTMLInputElement | null = null;
    if (o.input) {
      field = document.createElement('input');
      field.type = 'text';
      field.className = 'ask-input';
      field.maxLength = o.input.max;
      field.placeholder = o.input.placeholder ?? '';
      field.autocomplete = 'off';
      card.append(field);
    }
    const row = document.createElement('div');
    row.className = 'ask-row';
    const no = document.createElement('button');
    no.className = 'btn';
    no.textContent = o.cancel;
    const yes = document.createElement('button');
    yes.className = 'btn primary' + (o.danger ? ' danger' : '');
    yes.textContent = o.ok;
    row.append(no, yes);
    card.append(row);
    wrap.append(card);

    const done = (v: string | null): void => {
      document.removeEventListener('keydown', onKey, true);
      wrap.remove();
      resolve(v);
    };
    const accept = (): void => done(field ? field.value.trim().slice(0, o.input!.max) : '');
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        done(null);
      } else if (e.key === 'Enter' && field && document.activeElement === field) {
        e.preventDefault();
        accept();
      } else if (e.key === 'Tab') {
        // giữ focus trong hộp thoại
        const items = [...card.querySelectorAll<HTMLElement>('input, button')];
        const i = items.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        items[(i + (e.shiftKey ? items.length - 1 : 1)) % items.length].focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) done(null);
    });
    no.addEventListener('click', () => done(null));
    yes.addEventListener('click', accept);
    document.body.append(wrap);
    (field ?? yes).focus();
  });
}

/** Hỏi đồng ý / không. */
export async function askConfirm(text: string, ok: string, cancel: string, danger = false): Promise<boolean> {
  return (await open({ text, ok, cancel, danger })) !== null;
}

/** Hỏi một đoạn chữ ngắn. Trả về null nếu em huỷ, chuỗi rỗng nếu em để trống. */
export function askText(text: string, ok: string, cancel: string, max = 40): Promise<string | null> {
  return open({ text, ok, cancel, input: { max } });
}
