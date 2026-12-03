import { defineConfig } from 'vite';

// base './' để chạy được ở bất kỳ đường dẫn nào (GitHub Pages dạng /ten-repo/).
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
});
