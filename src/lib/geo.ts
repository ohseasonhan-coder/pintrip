import type { TravelMode } from '../types';

// 두 좌표 사이 거리(km) — 하버사인
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// 이동시간 추정(분). 직선거리 기반 근사이며, 추후 지도 제공자의 경로 API(Route Matrix)로 교체하는 지점.
// 우회계수 1.3을 적용해 실제 도로 거리를 근사한다.
export function travelMinutes(distKm: number, mode: TravelMode): number {
  const road = distKm * 1.3;
  if (road < 0.02) return 0;
  switch (mode) {
    case '도보':
      return Math.ceil((road / 4.2) * 60);
    case '대중교통':
      // 1km 미만은 걷는 것이 빠르다고 가정
      if (road < 1) return Math.ceil((road / 4.2) * 60);
      return 7 + Math.ceil((road / 22) * 60); // 대기·환승 오버헤드 7분
    case '자동차':
      return 4 + Math.ceil((road / 28) * 60); // 주차 오버헤드 4분
  }
}

export interface LatLng {
  lat: number;
  lng: number;
}

// k개 클러스터로 분할 (farthest-first 시드 + k-means 몇 회 반복)
// 날짜별 장소 묶기(기획안 9.3)에 사용
export function clusterPoints(points: LatLng[], k: number): number[] {
  const n = points.length;
  if (n === 0) return [];
  if (k >= n) return points.map((_, i) => i);
  // farthest-first 시드
  const centers: LatLng[] = [points[0]];
  while (centers.length < k) {
    let best = 0;
    let bestD = -1;
    for (let i = 0; i < n; i++) {
      const d = Math.min(...centers.map((c) => distanceKm(c.lat, c.lng, points[i].lat, points[i].lng)));
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    centers.push(points[best]);
  }
  let assign = new Array<number>(n).fill(0);
  for (let iter = 0; iter < 8; iter++) {
    let changed = false;
    for (let i = 0; i < n; i++) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < k; c++) {
        const d = distanceKm(centers[c].lat, centers[c].lng, points[i].lat, points[i].lng);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      if (assign[i] !== best) {
        assign[i] = best;
        changed = true;
      }
    }
    for (let c = 0; c < k; c++) {
      const members = points.filter((_, i) => assign[i] === c);
      if (members.length > 0) {
        centers[c] = {
          lat: members.reduce((s, p) => s + p.lat, 0) / members.length,
          lng: members.reduce((s, p) => s + p.lng, 0) / members.length,
        };
      }
    }
    if (!changed) break;
  }
  return assign;
}

// 최근접 이웃 순서 — 방문 순서 추천(기획안 9.3)
export function nearestNeighborOrder(points: LatLng[], startIdx = 0): number[] {
  const n = points.length;
  if (n <= 1) return points.map((_, i) => i);
  const visited = new Array<boolean>(n).fill(false);
  const order: number[] = [startIdx];
  visited[startIdx] = true;
  for (let step = 1; step < n; step++) {
    const cur = points[order[order.length - 1]];
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      if (visited[i]) continue;
      const d = distanceKm(cur.lat, cur.lng, points[i].lat, points[i].lng);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    order.push(best);
    visited[best] = true;
  }
  return order;
}
