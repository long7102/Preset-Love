// Thư viện ảnh đã lưu: giữ một bản thu nhỏ của mỗi ảnh em đã lưu/chia sẻ, để xem lại trong app (chỉ nằm trong máy, không tải lên đâu).
const DB = 'preset-love-gallery';
const STORE = 'saved';
const KEEP = 60;
const MAX_SIDE = 1600;

// Ảnh lớn nằm ở kho riêng (BLOBS) để mở menu chỉ đọc ảnh nhỏ, không phải kéo hết ảnh lớn lên bộ nhớ.
const BLOBS = 'blobs';

export interface Saved {
  id: number;
  at: number;
  thumb: string;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 2);
    req.onupgradeneeded = (ev) => {
      const db = req.result;
      const tx = req.transaction!;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains(BLOBS)) db.createObjectStore(BLOBS);
      if (ev.oldVersion === 1) {
        // bản cũ để ảnh lớn ngay trong bản ghi: chuyển sang kho riêng
        const store = tx.objectStore(STORE);
        const cur = store.openCursor();
        cur.onsuccess = () => {
          const c = cur.result;
          if (!c) return;
          const v = c.value as { id: number; blob?: Blob };
          if (v.blob) {
            tx.objectStore(BLOBS).put(v.blob, v.id);
            delete v.blob;
            c.update(v);
          }
          c.continue();
        };
      }
    };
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

/** w, h: kích thước điểm ảnh của ảnh xuất (nếu biết) để chỉ thu nhỏ, không bao giờ phóng to. */
export async function addSaved(src: Blob, w = 0, h = 0): Promise<void> {
  try {
    let bmp: ImageBitmap;
    const k = w > 0 && h > 0 ? Math.min(1, MAX_SIDE / Math.max(w, h)) : 1;
    try {
      // thu nhỏ ngay lúc giải mã để khỏi giữ cả ảnh 12MP trong bộ nhớ (chỉ khi ảnh lớn hơn khung lưu)
      bmp = k < 1
        ? await createImageBitmap(src, { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'medium' })
        : await createImageBitmap(src);
    } catch {
      bmp = await createImageBitmap(src);
    }
    const big = shrink(bmp, MAX_SIDE);
    const thumb = shrink(bmp, 200).toDataURL('image/jpeg', 0.75);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => big.toBlob(r, 'image/jpeg', 0.88));
    if (!blob) return;
    const db = await open();
    const tx = db.transaction([STORE, BLOBS], 'readwrite');
    const store = tx.objectStore(STORE);
    const blobs = tx.objectStore(BLOBS);
    const added = store.add({ at: Date.now(), thumb });
    added.onsuccess = () => blobs.put(blob, added.result as number);
    const keys = store.getAllKeys();
    keys.onsuccess = () => {
      const all = (keys.result as number[]).sort((a, b) => a - b);
      all.slice(0, Math.max(0, all.length - KEEP)).forEach((k) => { store.delete(k); blobs.delete(k); });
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

export async function getSavedBlob(id: number): Promise<Blob | null> {
  try {
    const db = await open();
    const blob = await new Promise<Blob | null>((resolve) => {
      const req = db.transaction(BLOBS).objectStore(BLOBS).get(id);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
    db.close();
    return blob;
  } catch {
    return null;
  }
}

export async function deleteSaved(id: number): Promise<void> {
  try {
    const db = await open();
    const tx = db.transaction([STORE, BLOBS], 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.objectStore(BLOBS).delete(id);
    await done(tx);
    db.close();
  } catch {
    /* bỏ qua */
  }
}
