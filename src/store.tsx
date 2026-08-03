/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type {
  AppState,
  Category,
  Expense,
  ItineraryItem,
  Place,
  PlaceFilter,
  Trip,
  TripPlace,
  Voucher,
} from './types';
import { EMPTY_FILTER, uid } from './types';
import { generateDraft, insertMeals, reoptimizeDay, scheduleTrip } from './lib/route';
import { cacheMatrix } from './route/RouteProvider';
import { getRouteProvider } from './route/providers';
import { seedPlaces } from './seed';

const STORAGE_KEY = 'pintrip-v1';

function initialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      return {
        ...parsed,
        filter: parsed.filter ?? EMPTY_FILTER,
        // 이전 버전 여행에 페이스가 없으면 '보통'으로 채운다
        trips: (parsed.trips ?? []).map((t) => ({ ...t, pace: t.pace ?? '보통' })),
        // 이전 버전 바우처에 카테고리가 없으면 '기타'로 채운다
        vouchers: (parsed.vouchers ?? []).map((v) => ({ ...v, category: v.category ?? '기타' })),
        expenses: parsed.expenses ?? [],
      };
    }
  } catch {
    // 손상된 저장 데이터는 무시하고 초기화
  }
  return {
    places: seedPlaces(),
    trips: [],
    tripPlaces: [],
    itinerary: [],
    vouchers: [],
    expenses: [],
    drafts: {},
    activeTripId: null,
    filter: EMPTY_FILTER,
  };
}

export interface Store {
  state: AppState;
  // 장소
  addPlace(p: Omit<Place, 'id' | 'createdAt' | 'updatedAt' | 'status'> & { status?: Place['status'] }): Place;
  updatePlace(id: string, patch: Partial<Place>): void;
  deletePlace(id: string): void;
  // 필터 (목록·지도 동일 적용 — 기획안 4장)
  setFilter(patch: Partial<PlaceFilter>): void;
  resetFilter(): void;
  filteredPlaces(): Place[];
  // 여행
  addTrip(t: Omit<Trip, 'id' | 'createdAt'>): Trip;
  updateTrip(id: string, patch: Partial<Trip>): void;
  deleteTrip(id: string): void;
  setActiveTrip(id: string | null): void;
  activeTrip(): Trip | null;
  // 여행 후보 (TripPlace)
  toggleCandidate(tripId: string, placeId: string): void;
  isCandidate(tripId: string, placeId: string): boolean;
  candidatesOf(tripId: string): Place[];
  // 루트
  generateRoute(tripId: string): void;
  itineraryOf(tripId: string): ItineraryItem[];
  addItineraryItem(tripId: string, placeId: string, day: number): string;
  moveItem(itemId: string, toDay: number, toIndex: number): void;
  updateItem(itemId: string, patch: Partial<ItineraryItem>): void;
  removeItem(itemId: string): void;
  toggleLock(itemId: string): void;
  reoptimize(tripId: string, day: number): void;
  restoreDraft(tripId: string): boolean;
  // 바우처
  addVoucher(v: Omit<Voucher, 'id' | 'createdAt'>): void;
  updateVoucher(id: string, patch: Partial<Voucher>): void;
  deleteVoucher(id: string): void;
  // 지출
  addExpense(e: Omit<Expense, 'id' | 'createdAt'>): void;
  deleteExpense(id: string): void;
  expensesOf(tripId: string): Expense[];
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // 저장 용량 초과 등은 조용히 무시 (바우처 파일이 큰 경우)
    }
  }, [state]);

  const store = useMemo<Store>(() => {
    const placesById = new Map(state.places.map((p) => [p.id, p]));

    function recalc(itinerary: ItineraryItem[], tripId: string, s: AppState): ItineraryItem[] {
      const trip = s.trips.find((t) => t.id === tripId);
      if (!trip) return itinerary;
      const others = itinerary.filter((i) => i.tripId !== tripId);
      const mine = itinerary.filter((i) => i.tripId === tripId);
      return [...others, ...scheduleTrip(mine, s.places, trip)];
    }

    return {
      state,

      addPlace(p) {
        const now = new Date().toISOString();
        const place: Place = { status: '관심', ...p, id: uid(), createdAt: now, updatedAt: now };
        setState((s) => ({ ...s, places: [place, ...s.places] }));
        return place;
      },
      updatePlace(id, patch) {
        setState((s) => ({
          ...s,
          places: s.places.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)),
        }));
      },
      deletePlace(id) {
        setState((s) => ({
          ...s,
          places: s.places.filter((p) => p.id !== id),
          tripPlaces: s.tripPlaces.filter((tp) => tp.placeId !== id),
          itinerary: s.itinerary.filter((i) => i.placeId !== id),
        }));
      },

      setFilter(patch) {
        setState((s) => ({ ...s, filter: { ...s.filter, ...patch } }));
      },
      resetFilter() {
        setState((s) => ({ ...s, filter: EMPTY_FILTER }));
      },
      filteredPlaces() {
        const f = state.filter;
        return state.places.filter((p) => {
          if (f.query && !`${p.name} ${p.memo ?? ''} ${p.district ?? ''}`.toLowerCase().includes(f.query.toLowerCase()))
            return false;
          if (f.country && p.country !== f.country) return false;
          if (f.city && p.city !== f.city) return false;
          if (f.categories.length > 0 && !f.categories.includes(p.category)) return false;
          if (f.priorities.length > 0 && !f.priorities.includes(p.priority)) return false;
          if (f.statuses.length > 0 && !f.statuses.includes(p.status)) return false;
          return true;
        });
      },

      addTrip(t) {
        const trip: Trip = { ...t, id: uid(), createdAt: new Date().toISOString() };
        setState((s) => ({ ...s, trips: [trip, ...s.trips], activeTripId: trip.id }));
        return trip;
      },
      updateTrip(id, patch) {
        setState((s) => {
          const trips = s.trips.map((t) => (t.id === id ? { ...t, ...patch } : t));
          const next = { ...s, trips };
          return { ...next, itinerary: recalc(next.itinerary, id, next) };
        });
      },
      deleteTrip(id) {
        setState((s) => ({
          ...s,
          trips: s.trips.filter((t) => t.id !== id),
          tripPlaces: s.tripPlaces.filter((tp) => tp.tripId !== id),
          itinerary: s.itinerary.filter((i) => i.tripId !== id),
          vouchers: s.vouchers.filter((v) => v.tripId !== id),
          expenses: s.expenses.filter((e) => e.tripId !== id),
          activeTripId: s.activeTripId === id ? null : s.activeTripId,
        }));
      },
      setActiveTrip(id) {
        setState((s) => ({ ...s, activeTripId: id }));
      },
      activeTrip() {
        return state.trips.find((t) => t.id === state.activeTripId) ?? null;
      },

      toggleCandidate(tripId, placeId) {
        setState((s) => {
          const existing = s.tripPlaces.find((tp) => tp.tripId === tripId && tp.placeId === placeId);
          if (existing) {
            // 후보 해제 — 원본 장소는 라이브러리에 그대로 남는다 (기획안 7.4)
            return {
              ...s,
              tripPlaces: s.tripPlaces.filter((tp) => tp.id !== existing.id),
              itinerary: s.itinerary.filter((i) => !(i.tripId === tripId && i.placeId === placeId)),
            };
          }
          const tp: TripPlace = { id: uid(), tripId, placeId, addedAt: new Date().toISOString() };
          const places = s.places.map((p) =>
            p.id === placeId && p.status === '관심' ? { ...p, status: '여행 후보' as const } : p,
          );
          return { ...s, tripPlaces: [...s.tripPlaces, tp], places };
        });
      },
      isCandidate(tripId, placeId) {
        return state.tripPlaces.some((tp) => tp.tripId === tripId && tp.placeId === placeId);
      },
      candidatesOf(tripId) {
        return state.tripPlaces
          .filter((tp) => tp.tripId === tripId)
          .map((tp) => placesById.get(tp.placeId))
          .filter((p): p is Place => !!p);
      },

      generateRoute(tripId) {
        const trip = state.trips.find((t) => t.id === tripId);
        if (!trip) return;
        const selected = state.tripPlaces
          .filter((tp) => tp.tripId === tripId)
          .map((tp) => state.places.find((p) => p.id === tp.placeId))
          .filter((p): p is Place => !!p);
        const points = selected
          .filter((p) => p.lat != null && p.lng != null)
          .map((p) => ({ lat: p.lat!, lng: p.lng! }));

        // 실제 스케줄링 적용 (캐시에 실제 경로값이 있으면 자동 반영됨)
        const apply = () =>
          setState((s) => {
            const t = s.trips.find((x) => x.id === tripId);
            if (!t) return s;
            const sel = s.tripPlaces
              .filter((tp) => tp.tripId === tripId)
              .map((tp) => s.places.find((p) => p.id === tp.placeId))
              .filter((p): p is Place => !!p);
            // 1) 지역별 하루 채우기 → 2) 시간 계산 → 3) 식사 삽입 → 4) 재계산
            const plan = generateDraft(t, sel);
            const scheduled = scheduleTrip(plan.items, s.places, t);
            const withMeals = scheduleTrip(insertMeals(scheduled, s.places, t), s.places, t);
            return {
              ...s,
              itinerary: [...s.itinerary.filter((i) => i.tripId !== tripId), ...withMeals],
              drafts: { ...s.drafts, [tripId]: withMeals },
            };
          });

        // 실제 경로 제공자(키 있을 때)면 매트릭스를 먼저 구해 캐시에 채운 뒤 스케줄
        const provider = getRouteProvider();
        if (provider.real && points.length >= 2) {
          provider
            .matrix(points, trip.mode)
            .then((m) => {
              cacheMatrix(points, trip.mode, m);
              apply();
            })
            .catch(() => apply()); // 실패 시 추정치로 진행
        } else {
          apply();
        }
      },
      itineraryOf(tripId) {
        return state.itinerary
          .filter((i) => i.tripId === tripId)
          .sort((a, b) => a.day - b.day || a.order - b.order);
      },
      addItineraryItem(tripId, placeId, day) {
        const id = uid();
        setState((s) => {
          const trip = s.trips.find((t) => t.id === tripId);
          if (!trip) return s;
          const place = s.places.find((p) => p.id === placeId);
          const dayItems = s.itinerary.filter((i) => i.tripId === tripId && i.day === day);
          const item: ItineraryItem = {
            id,
            tripId,
            placeId,
            day,
            order: dayItems.length,
            startMin: 0,
            durationMin: place?.stayMin ?? 60,
            travelFromPrevMin: 0,
            locked: false,
          };
          const next = { ...s, itinerary: [...s.itinerary, item] };
          return { ...next, itinerary: recalc(next.itinerary, tripId, next) };
        });
        return id;
      },
      moveItem(itemId, toDay, toIndex) {
        setState((s) => {
          const item = s.itinerary.find((i) => i.id === itemId);
          if (!item) return s;
          const rest = s.itinerary.filter((i) => i.id !== itemId);
          const targetDay = rest
            .filter((i) => i.tripId === item.tripId && i.day === toDay)
            .sort((a, b) => a.order - b.order);
          const clamped = Math.max(0, Math.min(toIndex, targetDay.length));
          targetDay.splice(clamped, 0, { ...item, day: toDay });
          const reordered = targetDay.map((i, idx) => ({ ...i, order: idx }));
          const others = rest.filter((i) => !(i.tripId === item.tripId && i.day === toDay));
          const next = { ...s, itinerary: [...others, ...reordered] };
          return { ...next, itinerary: recalc(next.itinerary, item.tripId, next) };
        });
      },
      updateItem(itemId, patch) {
        setState((s) => {
          const item = s.itinerary.find((i) => i.id === itemId);
          if (!item) return s;
          const next = {
            ...s,
            itinerary: s.itinerary.map((i) => (i.id === itemId ? { ...i, ...patch } : i)),
          };
          return { ...next, itinerary: recalc(next.itinerary, item.tripId, next) };
        });
      },
      removeItem(itemId) {
        setState((s) => {
          const item = s.itinerary.find((i) => i.id === itemId);
          if (!item) return s;
          const next = { ...s, itinerary: s.itinerary.filter((i) => i.id !== itemId) };
          return { ...next, itinerary: recalc(next.itinerary, item.tripId, next) };
        });
      },
      toggleLock(itemId) {
        setState((s) => ({
          ...s,
          itinerary: s.itinerary.map((i) => (i.id === itemId ? { ...i, locked: !i.locked } : i)),
        }));
      },
      reoptimize(tripId, day) {
        setState((s) => {
          const trip = s.trips.find((t) => t.id === tripId);
          if (!trip) return s;
          const dayItems = s.itinerary.filter((i) => i.tripId === tripId && i.day === day);
          const optimized = reoptimizeDay(dayItems, s.places, trip);
          return {
            ...s,
            itinerary: [
              ...s.itinerary.filter((i) => !(i.tripId === tripId && i.day === day)),
              ...optimized,
            ],
          };
        });
      },
      restoreDraft(tripId) {
        const draft = state.drafts[tripId];
        if (!draft) return false;
        setState((s) => ({
          ...s,
          itinerary: [...s.itinerary.filter((i) => i.tripId !== tripId), ...draft.map((i) => ({ ...i }))],
        }));
        return true;
      },

      addVoucher(v) {
        setState((s) => ({
          ...s,
          vouchers: [{ ...v, id: uid(), createdAt: new Date().toISOString() }, ...s.vouchers],
        }));
      },
      updateVoucher(id, patch) {
        setState((s) => ({ ...s, vouchers: s.vouchers.map((v) => (v.id === id ? { ...v, ...patch } : v)) }));
      },
      deleteVoucher(id) {
        setState((s) => ({ ...s, vouchers: s.vouchers.filter((v) => v.id !== id) }));
      },

      addExpense(e) {
        setState((s) => ({
          ...s,
          expenses: [{ ...e, id: uid(), createdAt: new Date().toISOString() }, ...s.expenses],
        }));
      },
      deleteExpense(id) {
        setState((s) => ({ ...s, expenses: s.expenses.filter((e) => e.id !== id) }));
      },
      expensesOf(tripId) {
        return state.expenses.filter((e) => e.tripId === tripId);
      },
    };
  }, [state]);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('StoreProvider missing');
  return ctx;
}

// 필터 옵션 도출용
export function distinct<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}

export function categoryOf(places: Place[], id: string): Category | undefined {
  return places.find((p) => p.id === id)?.category;
}
