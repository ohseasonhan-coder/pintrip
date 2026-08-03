// 지도 타일 소스 분리 (기획안 20장: 지도 제공자 계층 분리)
// 키가 없으면 무료 OSM. VITE_MAPTILER_KEY가 있으면 MapTiler(한글 라벨·고품질)로 자동 전환.
// 추후 Google로 바꿀 때도 이 파일만 수정하면 된다.

export interface TileSource {
  url: string;
  attribution: string;
  maxZoom: number;
  provider: 'osm' | 'maptiler';
}

const MAPTILER_KEY = import.meta.env.VITE_MAPTILER_KEY;

export function getTileSource(): TileSource {
  if (MAPTILER_KEY) {
    // MapTiler 'streets' 스타일 + language=ko (한글 라벨). 무료 티어(카드 불필요).
    return {
      url: `https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${MAPTILER_KEY}&language=ko`,
      attribution:
        '&copy; <a href="https://www.maptiler.com/">MapTiler</a> &copy; OpenStreetMap contributors',
      maxZoom: 20,
      provider: 'maptiler',
    };
  }
  return {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
    provider: 'osm',
  };
}
