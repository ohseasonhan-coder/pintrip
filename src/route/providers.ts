// 경로 제공자 구현 — 무료 대안 우선, 추후 Google 추가 지점
import type { TravelMode } from '../types';
import { distanceKm, travelMinutes } from '../lib/geo';
import type { LatLng, RouteProvider } from './RouteProvider';

const ORS_KEY = import.meta.env.VITE_ORS_KEY;

// 1) 기본: 직선거리 추정 (무료, 키 불필요)
const haversineProvider: RouteProvider = {
  name: 'haversine',
  real: false,
  async matrix(points, mode) {
    return points.map((a) => points.map((b) => travelMinutes(distanceKm(a.lat, a.lng, b.lat, b.lng), mode)));
  },
};

// 2) OpenRouteService — 무료 API 키(카드 불필요)로 실제 도로 기반 이동시간
// 주의: 무료 티어에 대중교통 프로필이 없어 driving-car로 근사한다.
const ORS_PROFILE: Record<TravelMode, string> = {
  도보: 'foot-walking',
  대중교통: 'driving-car',
  자동차: 'driving-car',
};

const orsProvider: RouteProvider = {
  name: 'openrouteservice',
  real: true,
  async matrix(points, mode) {
    if (points.length < 2) return points.map(() => [0]);
    const res = await fetch(`https://api.openrouteservice.org/v2/matrix/${ORS_PROFILE[mode]}`, {
      method: 'POST',
      headers: { Authorization: ORS_KEY!, 'Content-Type': 'application/json' },
      body: JSON.stringify({ locations: points.map((p) => [p.lng, p.lat]), metrics: ['duration'] }),
    });
    if (!res.ok) throw new Error(`ORS matrix ${res.status}`);
    const data = (await res.json()) as { durations: (number | null)[][] };
    return data.durations.map((row) => row.map((s) => Math.round((s ?? 0) / 60)));
  },
};

// (추후) Google Routes 제공자는 여기에 추가:
// const googleProvider: RouteProvider = { name: 'google-routes', real: true, async matrix(...) { ... } };

export function getRouteProvider(): RouteProvider {
  if (ORS_KEY) return orsProvider;
  return haversineProvider;
}

export const usingRealRouting: boolean = !!ORS_KEY;

export type { LatLng };
