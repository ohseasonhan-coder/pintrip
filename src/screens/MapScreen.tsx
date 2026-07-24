import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { CATEGORY_COLORS } from '../types';
import FilterBar from '../components/FilterBar';
import MapView from '../components/MapView';
import type { MapPin } from '../map/MapAdapter';

// 지도 화면 (기획안 8장) — 목록과 동일 필터, 핀 탭 시 하단 카드
export default function MapScreen() {
  const store = useStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const trip = store.activeTrip();
  const places = store.filteredPlaces();
  const located = useMemo(() => places.filter((p) => p.lat != null && p.lng != null), [places]);

  const pins: MapPin[] = useMemo(
    () =>
      located.map((p) => ({
        id: p.id,
        lat: p.lat!,
        lng: p.lng!,
        color: CATEGORY_COLORS[p.category],
        label: p.name,
        emphasized: p.priority === '꼭 가기',
        selected: trip ? store.isCandidate(trip.id, p.id) : false,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [located, trip, store.state.tripPlaces],
  );

  // 필터 결과가 바뀔 때만 지도 범위 재조정
  const fitKey = useMemo(
    () => JSON.stringify({ c: store.state.filter.country, ci: store.state.filter.city, n: located.length }),
    [store.state.filter.country, store.state.filter.city, located.length],
  );

  const selected = selectedId ? store.state.places.find((p) => p.id === selectedId) ?? null : null;
  const candCount = trip ? store.candidatesOf(trip.id).length : 0;

  return (
    <div className="screen screen-map">
      <div className="map-topbar">
        <FilterBar showSearch={false} />
        <div className="map-counts">
          핀 {located.length}개
          {trip && ` · '${trip.title}' 후보 ${candCount}곳`}
        </div>
      </div>

      <MapView pins={pins} onPinClick={setSelectedId} fitKey={fitKey} className="map-fill" />

      {selected && (
        <div className="map-card">
          <div className="map-card-head">
            <span className="cat-dot" style={{ background: CATEGORY_COLORS[selected.category] }} />
            <div>
              <div className="place-card-title">
                {selected.priority === '꼭 가기' && <span className="star">★</span>}
                {selected.name}
              </div>
              <div className="place-card-sub">
                {selected.city}
                {selected.district ? ` · ${selected.district}` : ''} · {selected.category} · {selected.priority}
              </div>
            </div>
            <button className="map-card-close" onClick={() => setSelectedId(null)}>
              ✕
            </button>
          </div>
          {selected.memo && <div className="place-card-memo">{selected.memo}</div>}
          {trip ? (
            <button
              className={`btn ${store.isCandidate(trip.id, selected.id) ? 'btn-ghost' : 'btn-primary'}`}
              onClick={() => store.toggleCandidate(trip.id, selected.id)}
            >
              {store.isCandidate(trip.id, selected.id) ? `'${trip.title}' 후보에서 제외` : `'${trip.title}' 후보에 담기`}
            </button>
          ) : (
            <div className="hint">내 여행 탭에서 여행을 만들면 여기서 바로 후보에 담을 수 있습니다.</div>
          )}
        </div>
      )}
    </div>
  );
}
