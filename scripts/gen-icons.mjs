// 앱 아이콘 생성 — 브랜드 그라디언트 + 흰색 위치 핀. sharp로 SVG→PNG 래스터화.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dir = dirname(fileURLToPath(import.meta.url));
const pub = resolve(__dir, '..', 'public');

const svg = (size) => `
<svg width="${size}" height="${size}" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0a84ff"/>
      <stop offset="1" stop-color="#5e5ce6"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="114" fill="url(#g)"/>
  <path d="M256 116c-62 0-112 50-112 112 0 78 112 168 112 168s112-90 112-168c0-62-50-112-112-112z" fill="#fff"/>
  <circle cx="256" cy="228" r="42" fill="#0a84ff"/>
</svg>`;

for (const size of [192, 512]) {
  await sharp(Buffer.from(svg(size)))
    .png()
    .toFile(resolve(pub, `icon-${size}.png`));
  console.log(`wrote icon-${size}.png`);
}
