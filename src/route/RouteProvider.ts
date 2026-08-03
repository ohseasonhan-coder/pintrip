// 경로/이동시간 제공자 분리 (기획안 13장: 경로 API 계층 분리)
// 기본은 직선거리 추정(무료·키 불필요). 키를 넣으면 실제 경로 제공자로 교체된다.
// 스케줄러는 동기 함수라, 생성 시점에 매트릭스를 미리 구해 캐시에 채우고
// 스케줄러는 캐시(없으면 추정치)를 동기적으로 읽는다.

import type { TravelMode } from '../types';
import { distanceKm, travelMinutes } from '../lib/geo';

export interface LatLng {
  lat: number;
  lng: number;
}

// 실제 이동시간 매트릭스를 제공(분 단위). 구현: 직선거리 / OpenRouteService / (추후) Google
export interface RouteProvider {
  name: string;
  real: boolean; // 실제 경로 기반인지(추정치가 아닌지)
  matrix(points: LatLng[], mode: TravelMode): Promise<number[][]>;
}

const cache = new Map<string, number>();

function key(a: LatLng, b: LatLng, mode: TravelMode): string {
  return `${a.lat.toFixed(5)},${a.lng.toFixed(5)}>${b.lat.toFixed(5)},${b.lng.toFixed(5)}|${mode}`;
}

// 스케줄러가 동기적으로 호출: 캐시에 실제값이 있으면 그것을, 없으면 직선거리 추정치를 반환
export function edgeMinutes(a: LatLng, b: LatLng, mode: TravelMode): number {
  const cached = cache.get(key(a, b, mode));
  if (cached != null) return cached;
  return travelMinutes(distanceKm(a.lat, a.lng, b.lat, b.lng), mode);
}

// 제공자가 구한 매트릭스를 캐시에 저장
export function cacheMatrix(points: LatLng[], mode: TravelMode, minutes: number[][]): void {
  for (let i = 0; i < points.length; i++) {
    for (let j = 0; j < points.length; j++) {
      if (i !== j && minutes[i]?.[j] != null) {
        cache.set(key(points[i], points[j], mode), minutes[i][j]);
      }
    }
  }
}
