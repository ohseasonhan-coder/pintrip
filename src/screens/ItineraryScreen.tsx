import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { CATEGORY_COLORS, dateLabel, fmtTime, tripDate, tripDays } from '../types';
import type { Voucher } from '../types';
import { daySummary } from '../lib/route';

// 일정 탭 (기획안 10장) — 날짜별 실행 계획, 여행 당일은 오늘 일정 우선
export default function ItineraryScreen({ onOpenVoucher }: { onOpenVoucher: (v: Voucher) => void }) {
  const store = useStore();
  const trips = store.state.trips;
  const active = store.activeTrip();
  const [tripId, setTripId] = useState<string | null>(null);
  const trip = trips.find((t) => t.id === (tripId ?? active?.id)) ?? trips[0] ?? null;

  const placesById = useMemo(() => new Map(store.state.places.map((p) => [p.id, p])), [store.state.places]);
  const today = new Date().toISOString().slice(0, 10);

  if (!trip) {
    return (
      <div className="screen">
        <header className="screen-header">
          <h2>일정</h2>
        </header>
        <div className="empty">여행을 만들고 추천 루트를 생성하면 여기에 일정이 표시됩니다.</div>
      </div>
    );
  }

  const itinerary = store.itineraryOf(trip.id);
  const days = tripDays(trip);

  return (
    <div className="screen">
      <header className="screen-header">
        <h2>일정</h2>
        <select className="trip-select" value={trip.id} onChange={(e) => setTripId(e.target.value)}>
          {trips.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </header>

      {itinerary.length === 0 && (
        <div className="empty">아직 일정이 없습니다. 내 여행 탭에서 추천 루트를 생성하세요.</div>
      )}

      {Array.from({ length: days }, (_, d) => {
        const date = tripDate(trip, d);
        const items = itinerary.filter((i) => i.day === d);
        if (items.length === 0) return null;
        const isToday = date === today;
        const sum = daySummary(items, trip);
        return (
          <section key={d} className={`itin-day ${isToday ? 'itin-day-today' : ''}`}>
            <h3>
              {d + 1}일차 · {dateLabel(date)}
              {isToday && <span className="today-badge">오늘</span>}
            </h3>
            <div className="itin-day-sum">
              {sum.placeCount}곳 · {fmtTime(sum.startMin)}–{fmtTime(sum.endMin)} · 이동 {sum.travelMin}분
            </div>
            {items.map((item) => {
              if (item.kind === 'meal') {
                return (
                  <div key={item.id} className="meal-card meal-readonly">
                    <div className="itin-time">
                      <strong>{fmtTime(item.startMin)}</strong>
                      <small>{item.durationMin}분</small>
                    </div>
                    <span className="meal-icon">🍽️</span>
                    <div className="itin-body">
                      <div className="meal-title">{item.label}</div>
                    </div>
                  </div>
                );
              }
              const p = placesById.get(item.placeId);
              if (!p) return null;
              const vouchers = store.state.vouchers.filter(
                (v) => v.itineraryItemId === item.id || (v.placeId === p.id && v.tripId === trip.id),
              );
              return (
                <div key={item.id}>
                  {item.travelFromPrevMin > 0 && (
                    <div className="travel-seg">↓ 이동 약 {item.travelFromPrevMin}분</div>
                  )}
                  <div className="itin-card itin-readonly">
                    <div className="itin-time">
                      <strong>{fmtTime(item.startMin)}</strong>
                      <small>{item.durationMin}분</small>
                    </div>
                    <span className="cat-dot" style={{ background: CATEGORY_COLORS[p.category] }} />
                    <div className="itin-body">
                      <div className="place-card-title">
                        {item.locked && <span className="lock-mark">🔒</span>}
                        {p.name}
                      </div>
                      <div className="place-card-sub">
                        {p.district ?? p.city} · {p.category}
                        {item.fixedStartMin != null && ` · 예약 ${fmtTime(item.fixedStartMin)}`}
                        {item.bookingNo && ` · 예약번호 ${item.bookingNo}`}
                      </div>
                      {item.memo && <div className="place-card-memo">{item.memo}</div>}
                      {vouchers.length > 0 && (
                        <div className="voucher-chips">
                          {vouchers.map((v) => (
                            <button key={v.id} className="chip chip-voucher" onClick={() => onOpenVoucher(v)}>
                              🎫 {v.title}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
