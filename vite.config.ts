import { defineConfig, type Plugin } from 'vite';

// Chính sách bảo mật nội dung: app chỉ được tải tài nguyên của chính nó, không gọi ra ngoài, không nhúng trang khác.
// Chỉ gắn khi build (bản thật), để chế độ dev vẫn dùng được hot reload.
const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

const security = (): Plugin => ({
  name: 'security-meta',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' },
    { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
  ],
});

// base './' để chạy được ở bất kỳ đường dẫn nào (GitHub Pages dạng /ten-repo/).
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  plugins: [security()],
});
