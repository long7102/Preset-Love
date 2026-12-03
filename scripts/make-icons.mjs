// Tạo biểu tượng app từ scripts/icon.html bằng Edge/Chrome chạy ẩn.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const browsers = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
];
const exe = browsers.find(existsSync);
if (!exe) throw new Error('Cần cài Edge hoặc Chrome để tạo biểu tượng');
const page = pathToFileURL(resolve('scripts/icon.html')).href;
const out = [
  ['public/icons/icon-512.png', 512],
  ['public/icons/icon-192.png', 192],
  ['public/icons/apple-touch-icon.png', 180],
];
for (const [file, size] of out) {
  execFileSync(exe, ['--headless', '--disable-gpu', '--hide-scrollbars', '--virtual-time-budget=4000', '--window-size=512,512', `--force-device-scale-factor=${size / 512}`, `--screenshot=${resolve(file)}`, page], { stdio: 'ignore' });
  console.log('đã tạo', file);
}
