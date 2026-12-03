import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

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

// Điền danh sách mọi file của bản build vào sw.js để app lưu sẵn toàn bộ và chạy offline ngay từ lần mở đầu.
const precache = (): Plugin => {
  let outDir = 'dist';
  return {
    name: 'precache-sw',
    apply: 'build',
    configResolved: (c) => { outDir = c.build.outDir; },
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const p = join(dir, name);
          if (statSync(p).isDirectory()) walk(p);
          else if (name !== 'sw.js' && !name.endsWith('.woff')) files.push(relative(outDir, p).split(sep).join('/'));
        }
      };
      walk(outDir);
      files.sort();
      const hash = createHash('sha1');
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)));
      const list = ['./', ...files.map((f) => './' + f)];
      const swPath = join(outDir, 'sw.js');
      const sw = readFileSync(swPath, 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 10))
        .replace('__FILES__', JSON.stringify(list));
      writeFileSync(swPath, sw);
    },
  };
};

// base './' để chạy được ở bất kỳ đường dẫn nào (GitHub Pages dạng /ten-repo/).
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  plugins: [security(), precache()],
});
