import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // PWA — 앱 셸 오프라인 캐시 + 설치 지원 (기획안 #5 오프라인)
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: '핀트립 — 장소 라이브러리 여행 플래너',
        short_name: '핀트립',
        description: '가고 싶은 곳을 모아 지도에서 골라 여행 루트로 완성하는 앱',
        lang: 'ko',
        start_url: '/',
        display: 'standalone',
        background_color: '#f2f2f7',
        theme_color: '#0a84ff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 지도 타일은 런타임 캐시(오프라인 시 이미 본 타일 재사용)
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'osm-tiles',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 14 },
            },
          },
        ],
      },
    }),
  ],
});
