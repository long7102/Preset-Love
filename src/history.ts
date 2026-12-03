// Ảnh gần đây: lưu bản thu nhỏ của ảnh đã mở/chụp trong IndexedDB trên máy (không tải lên đâu cả).
const DB = 'preset-love';
const STORE = 'recent';
const KEEP = 12;
const MAX_SIDE = 1600;

export interface Recent {
  id: number;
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

function toBlob(c: HTMLCanvasElement, q: number): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/jpeg', q));
}

function scaled(src: HTMLCanvasElement, side: number): HTMLCanvasElement {
  const s = Math.min(1, side / Math.max(src.width, src.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(src.width * s));
  c.height = Math.max(1, Math.round(src.height * s));
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export async function addRecent(src: HTMLCanvasElement): Promise<void> {
  try {
    const blob = await toBlob(scaled(src, MAX_SIDE), 0.85);
    const thumb = scaled(src, 160).toDataURL('image/jpeg', 0.7);
    const db = await open();
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    store.add({ blob, thumb });
    const keys = store.getAllKeys();
    keys.onsuccess = () => {
      const all = keys.result as number[];
      all.sort((a, b) => a - b).slice(0, Math.max(0, all.length - KEEP)).forEach((k) => store.delete(k));
    };
    await new Promise<void>((resolve) => { tx.oncomplete = () => resolve(); tx.onerror = () => resolve(); });
    db.close();
  } catch {
    /* lịch sử chỉ là phần thêm, lỗi thì bỏ qua */
  }
}

export async function listRecent(): Promise<Recent[]> {
  try {
    const db = await open();
    const items = await new Promise<Recent[]>((resolve) => {
      const req = db.transaction(STORE).objectStore(STORE).getAll();
      req.onsuccess = () => resolve(req.result as Recent[]);
      req.onerror = () => resolve([]);
    });
    db.close();
    return items.sort((a, b) => b.id - a.id);
  } catch {
    return [];
  }
}

export async function clearRecent(): Promise<void> {
  try {
    const db = await open();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear();
    await new Promise<void>((resolve) => { tx.oncomplete = () => resolve(); tx.onerror = () => resolve(); });
    db.close();
  } catch {
    /* ignore */
  }
}
