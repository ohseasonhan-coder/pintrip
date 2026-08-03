/// <reference types="vite/client" />

interface ImportMetaEnv {
  // 무료 대안 제공자 키 (선택) — 없으면 OSM + 직선거리 추정치로 동작
  readonly VITE_MAPTILER_KEY?: string; // 지도 타일 (MapTiler, 한글 라벨)
  readonly VITE_ORS_KEY?: string; // 실제 경로/이동시간 (OpenRouteService)
  readonly VITE_GOOGLE_MAPS_KEY?: string; // (추후) Google 전환용
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
