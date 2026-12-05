// Bản nháp: tấm ảnh đang sửa dở được cất ngay trong máy (IndexedDB), mở lại app là tiếp tục được.
const DB = 'preset-love-draft';
const STORE = 'd';

export interface DraftMeta {
  v: 1;
  thumb: string;
  at: number;
  params: unknown;
  activePreset: string | null;
  intensity: number;
  fx: unknown;
  tab: string;
  stampDate: string;
  shot: boolean;
  crop: unknown;
  regions?: unknown;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function put(entries: [string, unknown][]): Promise<void> {
  const db = await open();
  try {
    const tx = db.transaction(STORE, 'readwrite');
    for (const [k, v] of entries) tx.objectStore(STORE).put(v, k);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Cất ảnh gốc (đã giải mã) cùng thông số hiện tại. */
export async function saveDraftImage(blob: Blob, meta: DraftMeta): Promise<void> {
  try {
    await put([['img', blob], ['meta', meta]]);
  } catch {
    /* bản nháp chỉ là phần thêm, không lưu được thì thôi */
  }
}

/** Chỉ cập nhật thông số (nhanh, không ghi lại ảnh). */
export async function saveDraftMeta(meta: DraftMeta): Promise<void> {
  try {
    await put([['meta', meta]]);
  } catch {
    /* bỏ qua */
  }
}

export async function clearDraft(): Promise<void> {
  try {
    const db = await open();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear();
    await new Promise<void>((resolve) => {
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    });
    db.close();
  } catch {
    /* bỏ qua */
  }
}

export async function loadDraft(): Promise<{ blob: Blob; meta: DraftMeta } | null> {
  try {
    const db = await open();
    const got = await new Promise<{ blob?: Blob; meta?: DraftMeta }>((resolve) => {
      const s = db.transaction(STORE).objectStore(STORE);
      const a = s.get('img');
      const b = s.get('meta');
      b.onsuccess = () => resolve({ blob: a.result as Blob | undefined, meta: b.result as DraftMeta | undefined });
      b.onerror = () => resolve({});
    });
    db.close();
    return got.blob && got.meta && got.meta.v === 1 ? { blob: got.blob, meta: got.meta } : null;
  } catch {
    return null;
  }
}

export async function loadDraftMeta(): Promise<DraftMeta | null> {
  try {
    const db = await open();
    const meta = await new Promise<DraftMeta | undefined>((resolve) => {
      const r = db.transaction(STORE).objectStore(STORE).get('meta');
      r.onsuccess = () => resolve(r.result as DraftMeta | undefined);
      r.onerror = () => resolve(undefined);
    });
    db.close();
    return meta && meta.v === 1 ? meta : null;
  } catch {
    return null;
  }
}
