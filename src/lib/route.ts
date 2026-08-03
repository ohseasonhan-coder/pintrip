import type { ItineraryItem, Place, Trip, TripPace } from '../types';
import { DEFAULT_STAY_MIN, MEAL_SLOTS, PRIORITIES, TRIP_PACES, tripDays, uid } from '../types';
import { nearestNeighborOrder } from './geo';
import { edgeMinutes } from '../route/RouteProvider';

// ─── 추천 루트 생성 및 시간 재계산 ───────────────────────────
// 추천 루트는 '정답'이 아니라 편집 가능한 초안이다 (기획안 9.1).
// 하루를 시간 예산에 맞춰 지역별로 꽉 채우고, 식사 시간을 넣는다 (기획안 9.2~9.3).

function placeStay(p: Place): number {
  return p.stayMin && p.stayMin > 0 ? p.stayMin : DEFAULT_STAY_MIN[p.category];
}

function hasCoord(p: Place): boolean {
  return p.lat != null && p.lng != null;
}

// 하루 일정의 시작시각·이동시간을 순서대로 재계산한다.
// 식사 항목은 이동 없이 현재 위치에서 시간만 소비한다.
export function scheduleDay(items: ItineraryItem[], places: Map<string, Place>, trip: Trip): ItineraryItem[] {
  const sorted = [...items].sort((a, b) => a.order - b.order);
  let cursor = trip.dayStartMin;
  let prev: Place | undefined;
  return sorted.map((item, idx) => {
    const isMeal = item.kind === 'meal';
    const place = isMeal ? undefined : places.get(item.placeId);
    let travel = 0;
    if (!isMeal && prev && place && prev.lat != null && prev.lng != null && place.lat != null && place.lng != null) {
      // 캐시에 실제 경로값이 있으면 사용, 없으면 직선거리 추정 (제공자 분리)
      travel = edgeMinutes(
        { lat: prev.lat, lng: prev.lng },
        { lat: place.lat, lng: place.lng },
        trip.mode,
      );
    }
    let start = cursor + travel;
    if (item.fixedStartMin != null && item.fixedStartMin > start) {
      start = item.fixedStartMin; // 예약시간까지 대기
    }
    // 영업 시작 전 도착이면 오픈 시간까지 대기 (기획안 #3)
    if (!isMeal && place?.openMin != null && place.openMin > start) {
      start = place.openMin;
    }
    const duration = item.durationMin > 0 ? item.durationMin : place ? placeStay(place) : 60;
    cursor = start + duration;
    if (place) prev = place; // 식사는 위치를 바꾸지 않는다
    return { ...item, order: idx, startMin: start, travelFromPrevMin: travel, durationMin: duration };
  });
}

// 여행 전체 재계산
export function scheduleTrip(items: ItineraryItem[], allPlaces: Place[], trip: Trip): ItineraryItem[] {
  const places = new Map(allPlaces.map((p) => [p.id, p]));
  const days = tripDays(trip);
  const out: ItineraryItem[] = [];
  for (let d = 0; d < days; d++) {
    out.push(...scheduleDay(items.filter((i) => i.day === d), places, trip));
  }
  return out;
}

// 강도별 하루 장소 수 상한/하한 (5단계)
function paceBounds(pace: TripPace, maxByTime: number): { floor: number; cap: number } {
  const idx = Math.max(0, TRIP_PACES.indexOf(pace)); // 0=매우 여유 … 4=매우 알차게
  const floors = [2, 3, 4, 5, 6];
  const softCaps = [3, 4, 5, 6, 99]; // 매우 알차게는 시간 상한(maxByTime)까지 허용
  const floor = floors[idx];
  const cap = Math.max(floor, Math.min(maxByTime, softCaps[idx]));
  return { floor, cap };
}

function priorityRank(p: Place): number {
  const idx = PRIORITIES.indexOf(p.priority); // '꼭 가기'=0 … '낮음'=3
  return idx < 0 ? 2 : idx;
}

export interface PlanResult {
  items: ItineraryItem[];
  overflow: Place[]; // 시간이 부족해 일정에 담지 못한 장소
}

// 선택된 후보 장소로 날짜별 초안을 만든다 (기획안 9.3).
// 핵심: '하루 1곳'식 균등 분산이 아니라, 하루 시간 예산에 맞춰 지역별로 묶어 채운다.
export function generateDraft(trip: Trip, selectedPlaces: Place[]): PlanResult {
  const days = tripDays(trip);
  const budget = trip.dayEndMin - trip.dayStartMin; // 하루 가용시간(분)

  const located = selectedPlaces.filter(hasCoord);

  if (selectedPlaces.length === 0) return { items: [], overflow: [] };

  // 하루에 시간상 몇 곳이 가능한지 추정 (체류 + 이동 + 식사여유)
  const avgStay = located.length
    ? located.reduce((s, p) => s + placeStay(p), 0) / located.length
    : 70;
  const avgTravel = trip.mode === '도보' ? 16 : trip.mode === '자동차' ? 14 : 22;
  const mealReserve = 135; // 점심+저녁 대략
  const maxByTime = Math.max(2, Math.floor((budget - mealReserve) / (avgStay + avgTravel)));

  const { floor, cap } = paceBounds(trip.pace, maxByTime);
  const n = selectedPlaces.length;

  // 하루 장소 수: 최소 floor 이상 확보하되(하루 1곳 방지), 시간 상한 cap 이하
  let perDay = Math.max(floor, Math.ceil(n / days));
  perDay = Math.min(perDay, cap);
  perDay = Math.max(2, perDay);

  const capacity = days * perDay;

  // 시간 초과 시: 우선순위(꼭 가기 > 높음 …) 높은 곳부터 담고 나머지는 overflow
  let keep = selectedPlaces;
  let overflow: Place[] = [];
  if (n > capacity) {
    const ranked = [...selectedPlaces].sort((a, b) => priorityRank(a) - priorityRank(b));
    keep = ranked.slice(0, capacity);
    overflow = ranked.slice(capacity);
  }

  const keepLocated = keep.filter(hasCoord);
  const keepUnlocated = keep.filter((p) => !hasCoord(p));

  // 좌표가 있는 곳을 최근접 이웃으로 하나의 동선(투어)으로 잇는다.
  // 시작점: 가장 북서쪽(위도 큼·경도 작음) — 매번 같은 기준으로 자연스러운 흐름
  let sequence: Place[] = [];
  if (keepLocated.length > 0) {
    let seedIdx = 0;
    let bestScore = Infinity;
    keepLocated.forEach((p, i) => {
      const score = -p.lat! + p.lng!;
      if (score < bestScore) {
        bestScore = score;
        seedIdx = i;
      }
    });
    const order = nearestNeighborOrder(keepLocated.map((p) => ({ lat: p.lat!, lng: p.lng! })), seedIdx);
    sequence = order.map((i) => keepLocated[i]);
  }
  // 좌표 없는 곳은 동선 끝에 붙인다
  sequence = [...sequence, ...keepUnlocated];

  // 동선을 하루 perDay개씩 잘라 배치한다 → 연속된 구간은 지리적으로 가까워 하루가 한 지역으로 묶인다
  const items: ItineraryItem[] = [];
  const daysNeeded = Math.min(days, Math.max(1, Math.ceil(sequence.length / perDay)));
  for (let d = 0; d < daysNeeded; d++) {
    const chunk = sequence.slice(d * perDay, (d + 1) * perDay);
    chunk.forEach((p, order) => {
      items.push({
        id: uid(),
        tripId: trip.id,
        placeId: p.id,
        kind: 'place',
        day: d,
        order,
        startMin: 0,
        durationMin: placeStay(p),
        travelFromPrevMin: 0,
        locked: false,
      });
    });
  }

  return { items, overflow };
}

// 각 날짜에 식사 시간 블록을 삽입한다 (근처에 이미 식당/카페가 있으면 생략).
// 시간이 계산된 items를 받아, 식사 항목을 끼워 넣은 새 배열을 돌려준다.
export function insertMeals(scheduled: ItineraryItem[], allPlaces: Place[], trip: Trip): ItineraryItem[] {
  const places = new Map(allPlaces.map((p) => [p.id, p]));
  const days = tripDays(trip);
  const base = scheduled.filter((i) => i.kind !== 'meal'); // 기존 식사 제거 후 재삽입
  const result: ItineraryItem[] = [];

  for (let d = 0; d < days; d++) {
    let dayItems = base.filter((i) => i.day === d).sort((a, b) => a.order - b.order);
    if (dayItems.length === 0) continue;

    for (const meal of MEAL_SLOTS) {
      const firstStart = dayItems[0].startMin;
      const lastEnd = Math.max(...dayItems.map((i) => i.startMin + i.durationMin));
      if (firstStart > meal.target + 60) continue; // 그 시간대가 시작되기 전에 하루가 시작 안 함
      if (lastEnd < meal.target - 30) continue; // 하루가 식사시간 전에 끝남

      // 이미 그 시간대 근처에 식당/카페가 있으면 식사 블록 생략
      const hasFood = dayItems.some((i) => {
        const p = places.get(i.placeId);
        return (
          p &&
          (p.category === '음식점' || p.category === '카페') &&
          Math.abs(i.startMin + i.durationMin / 2 - meal.target) < 75
        );
      });
      if (hasFood) continue;

      let idx = dayItems.findIndex((i) => i.startMin >= meal.target);
      if (idx === -1) idx = dayItems.length;
      const mealItem: ItineraryItem = {
        id: uid(),
        tripId: trip.id,
        placeId: '',
        kind: 'meal',
        label: meal.label,
        day: d,
        order: 0,
        startMin: meal.target,
        durationMin: meal.duration,
        travelFromPrevMin: 0,
        locked: false,
      };
      dayItems = [...dayItems.slice(0, idx), mealItem, ...dayItems.slice(idx)];
    }

    dayItems.forEach((i, ix) => result.push({ ...i, order: ix }));
  }
  return result;
}

// 하루 재최적화: 잠긴 항목과 식사 항목은 자리를 유지하고, 나머지 장소만 최근접 이웃으로 재배열 (기획안 9.5)
export function reoptimizeDay(dayItems: ItineraryItem[], allPlaces: Place[], trip: Trip): ItineraryItem[] {
  const places = new Map(allPlaces.map((p) => [p.id, p]));
  const sorted = [...dayItems].sort((a, b) => a.order - b.order);
  const fixedSlots = new Map<number, ItineraryItem>();
  const free: ItineraryItem[] = [];
  sorted.forEach((item, idx) => {
    if (item.locked || item.kind === 'meal') fixedSlots.set(idx, item);
    else free.push(item);
  });

  const freeWithCoord = free.filter((i) => {
    const p = places.get(i.placeId);
    return p && p.lat != null && p.lng != null;
  });
  const freeNoCoord = free.filter((i) => !freeWithCoord.includes(i));
  let orderedFree: ItineraryItem[] = free;
  if (freeWithCoord.length > 1) {
    const pts = freeWithCoord.map((i) => {
      const p = places.get(i.placeId)!;
      return { lat: p.lat!, lng: p.lng! };
    });
    const order = nearestNeighborOrder(pts, 0);
    orderedFree = [...order.map((i) => freeWithCoord[i]), ...freeNoCoord];
  }

  const merged: ItineraryItem[] = [];
  let fi = 0;
  for (let slot = 0; slot < sorted.length; slot++) {
    const fixed = fixedSlots.get(slot);
    if (fixed) merged.push(fixed);
    else merged.push(orderedFree[fi++]);
  }
  const reordered = merged.map((item, idx) => ({ ...item, order: idx }));
  return scheduleDay(reordered, places, trip);
}

export interface DaySummary {
  placeCount: number;
  travelMin: number;
  startMin: number;
  endMin: number;
  over: boolean; // 설정 종료시간 초과
  loose: boolean; // 너무 여유
}

export function daySummary(dayItems: ItineraryItem[], trip: Trip): DaySummary {
  const places = dayItems.filter((i) => i.kind !== 'meal');
  if (dayItems.length === 0) {
    return { placeCount: 0, travelMin: 0, startMin: trip.dayStartMin, endMin: trip.dayStartMin, over: false, loose: false };
  }
  const sorted = [...dayItems].sort((a, b) => a.order - b.order);
  const startMin = sorted[0].startMin;
  const last = sorted[sorted.length - 1];
  const endMin = last.startMin + last.durationMin;
  const travelMin = dayItems.reduce((s, i) => s + i.travelFromPrevMin, 0);
  const capacity = trip.dayEndMin - trip.dayStartMin;
  return {
    placeCount: places.length,
    travelMin,
    startMin,
    endMin,
    over: endMin > trip.dayEndMin,
    loose: endMin - trip.dayStartMin < capacity * 0.4,
  };
}

// 일정 항목의 영업시간 경고 (기획안 #3). weekday = 해당 날짜의 요일(0=일..6=토)
export function hoursWarning(item: ItineraryItem, place: Place | undefined, weekday: number): string | null {
  if (!place || item.kind === 'meal') return null;
  if (place.closedDays && place.closedDays.includes(weekday)) return '휴무일';
  const end = item.startMin + item.durationMin;
  if (place.closeMin != null && end > place.closeMin) return '영업 종료 후';
  if (place.openMin != null && item.startMin < place.openMin) return '영업 전';
  return null;
}
