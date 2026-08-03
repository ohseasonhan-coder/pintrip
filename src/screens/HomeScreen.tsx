import { useMemo } from 'react';
import { useStore } from '../store';
import { CATEGORY_COLORS, dateLabel, fmtTime, tripDate, tripDays } from '../types';
import type { Trip } from '../types';

type Tab = 'home' | 'places' | 'map' | 'trips' | 'vouchers';

// 홈 (기획안 6장 홈 원칙) — 여행 전에는 다음 여행, 여행 중에는 오늘 일정을 우선 노출
export default function HomeScreen({ onNavigate }: { onNavigate: (tab: Tab) => void }) {
  const store = useStore();
  const s = store.state;
  const today = new Date().toISOString().slice(0, 10);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 6) return '늦은 밤이에요';
    if (h < 12) return '좋은 아침이에요';
    if (h < 18) return '좋은 오후예요';
    return '좋은 저녁이에요';
  }, []);

  // 대표 여행: 진행 중(오늘이 기간 내) > 다가오는 여행 > 최근 여행
  const featured = useMemo(() => {
    const withRange = s.trips.map((t) => ({ t, start: t.startDate, end: t.endDate }));
    const ongoing = withRange.find((x) => x.start <= today && today <= x.end);
    if (ongoing) return ongoing.t;
    const upcoming = withRange
      .filter((x) => x.start > today)
      .sort((a, b) => a.start.localeCompare(b.start))[0];
    if (upcoming) return upcoming.t;
    return s.trips[0] ?? null;
  }, [s.trips, today]);

  const placesById = useMemo(() => new Map(s.places.map((p) => [p.id, p])), [s.places]);

  function dday(t: Trip): string {
    const start = new Date(t.startDate + 'T00:00:00').getTime();
    const now = new Date(today + 'T00:00:00').getTime();
    const diff = Math.round((start - now) / 86400000);
    if (t.startDate <= today && today <= t.endDate) return '여행 중';
    if (diff === 0) return 'D-DAY';
    if (diff > 0) return `D-${diff}`;
    return '지난 여행';
  }

  const todayItems = featured
    ? store.itineraryOf(featured.id).filter((i) => tripDate(featured, i.day) === today)
    : [];

  // 여행 준비 체크 (알림 대체) — 예약 필요/바우처 미첨부/루트 미생성 등
  const checks = useMemo(() => {
    if (!featured) return [];
    const list: { text: string; tab: Tab }[] = [];
    const cands = store.candidatesOf(featured.id);
    const itin = store.itineraryOf(featured.id);
    if (cands.length === 0) list.push({ text: '아직 담은 장소가 없어요 — 가고 싶은 곳을 담아보세요', tab: 'trips' });
    else if (itin.length === 0) list.push({ text: '후보는 있는데 추천 루트를 아직 안 만들었어요', tab: 'trips' });
    // 예약 필요한데 예약번호 없는 일정
    const needResv = itin.filter((i) => {
      const p = placesById.get(i.placeId);
      return p?.needsReservation && !i.bookingNo;
    });
    if (needResv.length > 0)
      list.push({ text: `예약이 필요한 곳 ${needResv.length}곳에 예약번호가 없어요`, tab: 'trips' });
    // 바우처가 하나도 없으면
    const vch = s.vouchers.filter((v) => v.tripId === featured.id);
    if (itin.length > 0 && vch.length === 0)
      list.push({ text: '예약확인서·티켓을 보관함에 아직 안 넣었어요', tab: 'vouchers' });
    return list;
  }, [featured, store, s.vouchers, placesById]);

  return (
    <div className="screen home-screen">
      <div className="home-hero">
        <div className="home-greeting">{greeting}</div>
        <h1 className="home-title">핀트립</h1>
      </div>

      {featured ? (
        <button className="home-trip-card" onClick={() => { store.setActiveTrip(featured.id); onNavigate('trips'); }}>
          <div className="home-trip-top">
            <span className="dday-chip">{dday(featured)}</span>
            <span className="home-trip-dates">
              {dateLabel(featured.startDate)} ~ {dateLabel(featured.endDate)}
            </span>
          </div>
          <div className="home-trip-name">{featured.title}</div>
          <div className="home-trip-meta">
            {tripDays(featured)}일 · 후보 {store.candidatesOf(featured.id).length}곳 · {featured.mode}
          </div>
        </button>
      ) : (
        <button className="home-trip-card home-trip-empty" onClick={() => onNavigate('trips')}>
          <div className="home-trip-name">새 여행을 시작해보세요</div>
          <div className="home-trip-meta">저장한 장소로 나만의 여행 루트를 만들어요</div>
        </button>
      )}

      {todayItems.length > 0 && (
        <section className="home-section">
          <div className="home-section-head">
            <h2>오늘 일정</h2>
            <button className="link-btn" onClick={() => { store.setActiveTrip(featured!.id); onNavigate('trips'); }}>
              전체 보기
            </button>
          </div>
          <div className="home-today-list">
            {todayItems.slice(0, 4).map((i) => {
              if (i.kind === 'meal') {
                return (
                  <div key={i.id} className="home-today-row">
                    <span className="home-today-time">{fmtTime(i.startMin)}</span>
                    <span className="meal-icon">🍽️</span>
                    <span className="home-today-name">{i.label}</span>
                  </div>
                );
              }
              const p = placesById.get(i.placeId);
              if (!p) return null;
              return (
                <div key={i.id} className="home-today-row">
                  <span className="home-today-time">{fmtTime(i.startMin)}</span>
                  <span className="cat-dot" style={{ background: CATEGORY_COLORS[p.category] }} />
                  <span className="home-today-name">{p.name}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {checks.length > 0 && (
        <section className="home-section">
          <div className="home-section-head">
            <h2>여행 준비 체크</h2>
          </div>
          <div className="check-list">
            {checks.map((c, i) => (
              <button key={i} className="check-row" onClick={() => onNavigate(c.tab)}>
                <span className="check-dot" />
                <span className="check-text">{c.text}</span>
                <span className="itin-chevron">›</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="home-section">
        <div className="home-stats">
          <button className="stat-card" onClick={() => onNavigate('places')}>
            <div className="stat-num">{s.places.length}</div>
            <div className="stat-label">저장 장소</div>
          </button>
          <button className="stat-card" onClick={() => onNavigate('trips')}>
            <div className="stat-num">{s.trips.length}</div>
            <div className="stat-label">내 여행</div>
          </button>
          <button className="stat-card" onClick={() => onNavigate('map')}>
            <div className="stat-num">🗺️</div>
            <div className="stat-label">지도 보기</div>
          </button>
        </div>
      </section>
    </div>
  );
}
