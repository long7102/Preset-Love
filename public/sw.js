// Service worker: lưu cache để app mở được khi không có mạng.
// Chiến lược: trả bản cache ngay, đồng thời tải bản mới ở nền (stale-while-revalidate).
const VERSION = '__VERSION__';
const CACHE = 'preset-love-' + VERSION;
// Danh sách file của bản build, được điền khi build, để cài xong là dùng offline được ngay
const SHELL = __FILES__;

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // File trong /assets/ có mã băm trong tên (đổi nội dung là đổi tên) nên có cache là dùng luôn, khỏi tải lại mỗi lần mở app
  const immutable = new URL(req.url).pathname.includes('/assets/');
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit && immutable) return hit;
      const net = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit || (req.mode === 'navigate' ? caches.match('./') : undefined));
      return hit || net;
    }),
  );
});
