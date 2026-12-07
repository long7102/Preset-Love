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

// Video: Safari luôn hỏi theo từng đoạn (Range) và không chấp nhận trả cả file, nên cắt đoạn từ bản cache
async function rangeFromCache(req) {
  const hit = await caches.match(req.url);
  if (!hit) return fetch(req);
  const buf = await hit.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  const start = m && m[1] ? Number(m[1]) : 0;
  const end = m && m[2] ? Math.min(Number(m[2]), buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': hit.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength,
      'Content-Length': String(end - start + 1),
    },
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.headers.has('range')) {
    e.respondWith(rangeFromCache(req));
    return;
  }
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
