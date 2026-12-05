// Thư viện ảnh đã lưu: giữ một bản thu nhỏ của mỗi ảnh em đã lưu/chia sẻ, để xem lại trong app (chỉ nằm trong máy, không tải lên đâu).
const DB = 'preset-love-gallery';
const STORE = 'saved';
const KEEP = 60;
const MAX_SIDE = 1600;

export interface Saved {
  id: number;
  at: number;
  thumb: string;
  blob: Blob;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const done = (tx: IDBTransaction): Promise<void> => new Promise((resolve) => { tx.oncomplete = tx.onerror = tx.onabort = () => resolve(); });

function shrink(bmp: ImageBitmap, side: number): HTMLCanvasElement {
  const s = Math.min(1, side / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * s));
  c.height = Math.max(1, Math.round(bmp.height * s));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

export async function addSaved(src: Blob): Promise<void> {
  try {
    const bmp = await createImageBitmap(src);
    const big = shrink(bmp, MAX_SIDE);
    const thumb = shrink(bmp, 200).toDataURL('image/jpeg', 0.75);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => big.toBlob(r, 'image/jpeg', 0.88));
    if (!blob) return;
    const db = await open();
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    store.add({ at: Date.now(), thumb, blob });
    const keys = store.getAllKeys();
    keys.onsuccess = () => {
      const all = (keys.result as number[]).sort((a, b) => a - b);
      all.slice(0, Math.max(0, all.length - KEEP)).forEach((k) => store.delete(k));
    };
    await done(tx);
    db.close();
  } catch {
    /* thư viện chỉ là phần thêm, lỗi thì bỏ qua */
  }
}

export async function listSaved(): Promise<Saved[]> {
  try {
    const db = await open();
    const items = await new Promise<Saved[]>((resolve) => {
      const req = db.transaction(STORE).objectStore(STORE).getAll();
      req.onsuccess = () => resolve(req.result as Saved[]);
      req.onerror = () => resolve([]);
    });
    db.close();
    return items.sort((a, b) => b.id - a.id);
  } catch {
    return [];
  }
}

export async function deleteSaved(id: number): Promise<void> {
  try {
    const db = await open();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    await done(tx);
    db.close();
  } catch {
    /* bỏ qua */
  }
}
