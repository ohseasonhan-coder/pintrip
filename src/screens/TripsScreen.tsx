import { useEffect, useMemo, useState } from 'react';
import { distinct, useStore } from '../store';
import type { Category, ExpenseCategory, ItineraryItem, Trip, TravelMode, TripPace } from '../types';
import {
  CATEGORIES,
  CATEGORY_COLORS,
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_META,
  TRAVEL_MODES,
  TRIP_PACES,
  dateLabel,
  fmtTime,
  parseTime,
  tripDate,
  tripDays,
} from '../types';
import { daySummary, hoursWarning } from '../lib/route';
import MapView from '../components/MapView';
import type { MapPin } from '../map/MapAdapter';

const PACE_HINT: Record<TripPace, string> = {
  '매우 여유롭게': '하루 2~3곳 · 천천히, 쉬엄쉬엄',
  여유롭게: '하루 3곳 안팎 · 이동에 여유',
  보통: '하루 4곳 안팎 · 균형 잡힌 일정',
  알차게: '하루 5곳 안팎 · 부지런히',
  '매우 알차게': '하루 6곳 이상 · 시간 꽉 채워',
};

// 내 여행 (기획안 7.4, 9장) — 후보함, 추천 루트 초안, 드래그 편집·잠금·재계산
export default function TripsScreen({ onAddPlaces }: { onAddPlaces: () => void }) {
  const store = useStore();
  const [createOpen, setCreateOpen] = useState(false);
  const trip = store.activeTrip();

  // 여행이 하나뿐인데 활성화가 안 된 경우(예: 선택 해제 후) 자동으로 다시 연다
  const trips = store.state.trips;
  const activeId = store.state.activeTripId;
  useEffect(() => {
    if (trips.length === 1 && activeId !== trips[0].id) store.setActiveTrip(trips[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trips.length, activeId]);

  return (
    <div className="screen">
      <header className="screen-header">
        <h2>내 여행</h2>
        <button className="btn-small" onClick={() => setCreateOpen(true)}>
          + 새 여행
        </button>
      </header>

      {store.state.trips.length === 0 && (
        <div className="empty">
          아직 여행이 없습니다. <br />새 여행을 만들고 저장 장소에서 후보를 담아보세요.
        </div>
      )}

      {store.state.trips.length > 1 && (
        <div className="trip-list">
          {store.state.trips.map((t) => (
            // 카드를 탭하면 항상 그 여행을 연다 (선택 해제 없음 — 편집 영역이 사라지지 않도록)
            <button
              key={t.id}
              className={`trip-card ${trip?.id === t.id ? 'trip-card-active' : ''}`}
              onClick={() => store.setActiveTrip(t.id)}
            >
              <div className="trip-card-title">{t.title}</div>
              <div className="trip-card-sub">
                {dateLabel(t.startDate)} ~ {dateLabel(t.endDate)} · {tripDays(t)}일 · {t.mode} · 후보{' '}
                {store.candidatesOf(t.id).length}곳
              </div>
              {trip?.id === t.id && <span className="trip-active-mark">작업 중</span>}
            </button>
          ))}
        </div>
      )}

      {trip && <TripDetail trip={trip} onAddPlaces={onAddPlaces} />}

      {createOpen && <TripForm onClose={() => setCreateOpen(false)} />}
    </div>
  );
}

function TripForm({ onClose, initial }: { onClose: () => void; initial?: Trip }) {
  const store = useStore();
  const today = new Date().toISOString().slice(0, 10);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [startDate, setStartDate] = useState(initial?.startDate ?? today);
  const [endDate, setEndDate] = useState(initial?.endDate ?? today);
  const [dayStart, setDayStart] = useState(initial ? fmtTime(initial.dayStartMin) : '09:00');
  const [dayEnd, setDayEnd] = useState(initial ? fmtTime(initial.dayEndMin) : '21:00');
  const [mode, setMode] = useState<TravelMode>(initial?.mode ?? '대중교통');
  const [pace, setPace] = useState<TripPace>(initial?.pace ?? '보통');

  const valid = title.trim() && startDate && endDate && endDate >= startDate;

  function save() {
    if (!valid) return;
    const data = {
      title: title.trim(),
      startDate,
      endDate,
      dayStartMin: parseTime(dayStart),
      dayEndMin: parseTime(dayEnd),
      mode,
      pace,
    };
    if (initial) store.updateTrip(initial.id, data);
    else store.addTrip(data);
    onClose();
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h3>{initial ? '여행 설정' : '새 여행'}</h3>
        <label className="field">
          <span>여행명 *</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 도쿄 벚꽃 여행" autoFocus />
        </label>
        <div className="field-row">
          <label className="field">
            <span>시작일 *</span>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </label>
          <label className="field">
            <span>종료일 *</span>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            <span>하루 시작</span>
            <input type="time" value={dayStart} onChange={(e) => setDayStart(e.target.value)} />
          </label>
          <label className="field">
            <span>하루 종료</span>
            <input type="time" value={dayEnd} onChange={(e) => setDayEnd(e.target.value)} />
          </label>
        </div>
        <div className="field">
          <span>주 이동수단</span>
          <div className="chip-wrap">
            {TRAVEL_MODES.map((m) => (
              <button key={m} className={`chip ${mode === m ? 'chip-on' : ''}`} onClick={() => setMode(m)}>
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>여행 강도</span>
          <div className="pace-slider">
            <div className="pace-current">{pace}</div>
            <input
              type="range"
              min={0}
              max={TRIP_PACES.length - 1}
              step={1}
              value={TRIP_PACES.indexOf(pace)}
              onChange={(e) => setPace(TRIP_PACES[Number(e.target.value)])}
            />
            <div className="pace-ends">
              <span>여유</span>
              <span>강하게</span>
            </div>
          </div>
          <div className="hint">{PACE_HINT[pace]} — 추천 루트가 하루에 채우는 장소 수에 반영됩니다</div>
        </div>
        <div className="sheet-actions">
          {initial && (
            <button
              className="btn btn-danger-ghost"
              onClick={() => {
                if (confirm(`'${initial.title}' 여행을 삭제할까요? 일정과 바우처도 함께 삭제됩니다.`)) {
                  store.deleteTrip(initial.id);
                  onClose();
                }
              }}
            >
              삭제
            </button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>
            취소
          </button>
          <button className="btn btn-primary" disabled={!valid} onClick={save}>
            저장
          </button>
        </div>
      </div>
    </div>
  );
}

function TripDetail({ trip, onAddPlaces }: { trip: Trip; onAddPlaces: () => void }) {
  const store = useStore();
  const [day, setDay] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editItem, setEditItem] = useState<ItineraryItem | null>(null);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(store.candidatesOf(trip.id).length === 0);

  const days = tripDays(trip);
  const safeDay = Math.min(day, days - 1);
  const candidates = store.candidatesOf(trip.id);
  const itinerary = store.itineraryOf(trip.id);
  const dayItems = itinerary.filter((i) => i.day === safeDay);
  const placesById = useMemo(() => new Map(store.state.places.map((p) => [p.id, p])), [store.state.places]);
  const hasDraft = !!store.state.drafts[trip.id];
  const unplaced = candidates.filter((c) => !itinerary.some((i) => i.placeId === c.id));

  const summary = daySummary(dayItems, trip);

  let pinNo = 0;
  const routePins: MapPin[] = dayItems
    .filter((i) => i.kind !== 'meal')
    .map((i) => placesById.get(i.placeId))
    .filter((p) => p && p.lat != null && p.lng != null)
    .map((p) => ({
      id: p!.id,
      lat: p!.lat!,
      lng: p!.lng!,
      color: CATEGORY_COLORS[p!.category],
      label: `${++pinNo}. ${p!.name}`,
      emphasized: false,
      selected: false,
    }));

  return (
    <div className="trip-detail">
      <div className="trip-detail-head">
        <h3>{trip.title} — 루트 편집</h3>
        <button className="btn-small" onClick={() => setSettingsOpen(true)}>
          여행 설정
        </button>
      </div>

      {/* STEP 1 — 이 여행에 갈 장소 담기 (탭 이동 없이 여기서 바로) */}
      <section className="build-step">
        <button className="step-head" onClick={() => setPickerOpen((v) => !v)}>
          <span className="step-badge">1</span>
          <span className="step-title">장소 담기</span>
          <span className="step-count">{candidates.length}곳</span>
          <span className="itin-chevron">{pickerOpen ? '⌄' : '›'}</span>
        </button>
        {pickerOpen && <CandidatePicker trip={trip} onOpenMap={onAddPlaces} />}
      </section>

      {/* STEP 2 — 추천 루트 만들고 다듬기 */}
      <section className="build-step">
        <div className="step-head step-head-static">
          <span className={`step-badge ${candidates.length === 0 ? 'step-badge-off' : ''}`}>2</span>
          <span className="step-title">추천 루트</span>
        </div>
        {candidates.length === 0 ? (
          <div className="step-hint">위에서 장소를 담으면 추천 루트를 만들 수 있어요.</div>
        ) : (
          <>
            {unplaced.length > 0 && itinerary.length > 0 && (
              <div className="step-hint">일정 미배치 {unplaced.length}곳 — 아래에서 원하는 날에 추가할 수 있어요.</div>
            )}
            <div className="route-actions">
              <button
                className="btn btn-primary"
                onClick={() => {
                  if (itinerary.length === 0) {
                    store.generateRoute(trip.id);
                    setDay(0);
                    setPickerOpen(false);
                  } else {
                    setConfirmRegen(true);
                  }
                }}
              >
                {itinerary.length === 0 ? '추천 루트 생성' : '추천 루트 다시 생성'}
              </button>
              {hasDraft && itinerary.length > 0 && (
                <button className="btn btn-ghost" onClick={() => setConfirmRestore(true)}>
                  추천 원본으로
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {confirmRegen && (
        <ConfirmSheet
          title="추천 루트 다시 생성"
          desc="현재 일정 편집 내용이 새 추천 초안으로 대체됩니다. 계속할까요?"
          confirmLabel="다시 생성"
          onConfirm={() => {
            store.generateRoute(trip.id);
            setDay(0);
            setConfirmRegen(false);
          }}
          onCancel={() => setConfirmRegen(false)}
        />
      )}
      {confirmRestore && (
        <ConfirmSheet
          title="추천 원본으로 되돌리기"
          desc="편집 내용을 버리고 처음 추천된 초안 상태로 되돌립니다. 계속할까요?"
          confirmLabel="되돌리기"
          onConfirm={() => {
            store.restoreDraft(trip.id);
            setConfirmRestore(false);
          }}
          onCancel={() => setConfirmRestore(false)}
        />
      )}

      {itinerary.length > 0 && (
        <>
          <div className="day-tabs">
            {Array.from({ length: days }, (_, d) => {
              const count = itinerary.filter((i) => i.day === d && i.kind !== 'meal').length;
              return (
                <button key={d} className={`day-tab ${safeDay === d ? 'day-tab-on' : ''}`} onClick={() => setDay(d)}>
                  <span>{d + 1}일차</span>
                  <small>
                    {dateLabel(tripDate(trip, d))} · {count}곳
                  </small>
                </button>
              );
            })}
          </div>

          {dayItems.length > 0 && (
            <div className={`day-summary ${summary.over ? 'sum-over' : ''} ${summary.loose ? 'sum-loose' : ''}`}>
              <div className="sum-main">
                <strong>{summary.placeCount}곳</strong>
                <span>
                  {fmtTime(summary.startMin)}–{fmtTime(summary.endMin)}
                </span>
                <span>이동 {summary.travelMin}분</span>
              </div>
              {summary.over && <div className="sum-note">설정 종료({fmtTime(trip.dayEndMin)})를 넘습니다. 장소를 줄이거나 다른 날로 옮겨보세요.</div>}
              {summary.loose && !summary.over && <div className="sum-note">여유가 있어요. 이 지역 장소를 더 담아도 좋아요.</div>}
            </div>
          )}

          {routePins.length > 1 && (
            <div className="route-map">
              <MapView
                pins={routePins}
                route={routePins.map((p) => ({ lat: p.lat, lng: p.lng }))}
                fitKey={`${trip.id}-${safeDay}-${routePins.length}`}
                className="map-route"
              />
            </div>
          )}

          <div className="itin-list">
            {dayItems.length === 0 && <div className="empty">이 날짜에 배치된 장소가 없습니다. 아래 후보를 추가하거나 다른 날에서 옮겨보세요.</div>}
            {dayItems.map((item, idx) => {
              if (item.kind === 'meal') {
                return (
                  <div key={item.id} className="meal-card">
                    <div className="itin-time">
                      <strong>{fmtTime(item.startMin)}</strong>
                      <small>{item.durationMin}분</small>
                    </div>
                    <span className="meal-icon">🍽️</span>
                    <div className="itin-body">
                      <div className="meal-title">{item.label}</div>
                      <div className="place-card-sub">주변 식당을 찾아 자유롭게 드세요</div>
                    </div>
                    <button className="row-remove" title="식사 시간 제거" onClick={() => store.removeItem(item.id)}>
                      ✕
                    </button>
                  </div>
                );
              }
              const p = placesById.get(item.placeId);
              if (!p) return null;
              const placeNo = dayItems.slice(0, idx + 1).filter((x) => x.kind !== 'meal').length;
              const warn = hoursWarning(item, p, new Date(tripDate(trip, safeDay) + 'T00:00:00').getDay());
              return (
                <div key={item.id}>
                  {item.travelFromPrevMin > 0 && (
                    <div className="travel-seg">↓ 이동 약 {item.travelFromPrevMin}분 · {trip.mode}</div>
                  )}
                  {/* 카드 전체를 탭하면 큰 버튼이 있는 편집 시트가 열린다 (작은 버튼 밀집 제거) */}
                  <button
                    className={`itin-card ${item.locked ? 'itin-locked' : ''}`}
                    onClick={() => setEditItem(item)}
                  >
                    <span className="itin-no">{placeNo}</span>
                    <div className="itin-time">
                      <strong>{fmtTime(item.startMin)}</strong>
                      <small>{item.durationMin}분</small>
                    </div>
                    <div className="itin-body">
                      <div className="place-card-title">
                        {item.locked && <span className="lock-mark">🔒</span>}
                        {p.priority === '꼭 가기' && <span className="star">★</span>}
                        {p.name}
                      </div>
                      <div className="place-card-sub">
                        {p.district ?? p.city} · {p.category}
                        {item.fixedStartMin != null && ` · 예약 ${fmtTime(item.fixedStartMin)}`}
                      </div>
                      {(warn || p.needsReservation) && (
                        <div className="badge-row">
                          {warn && <span className="warn-badge">⚠ {warn}</span>}
                          {p.needsReservation && <span className="resv-badge">예약 필요</span>}
                        </div>
                      )}
                    </div>
                    <span className="itin-chevron">›</span>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="route-actions">
            <button
              className="btn btn-ghost"
              disabled={dayItems.filter((i) => !i.locked && i.kind !== 'meal').length < 2}
              onClick={() => store.reoptimize(trip.id, safeDay)}
            >
              이 날짜 다시 최적화 (잠금 유지)
            </button>
          </div>

          {unplaced.length > 0 && (
            <div className="unplaced">
              <div className="filter-label">일정에 없는 후보</div>
              {unplaced.map((p) => (
                <button
                  key={p.id}
                  className="chip"
                  onClick={() => store.addItineraryItem(trip.id, p.id, safeDay)}
                >
                  + {p.name}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* STEP 3 — 지출 관리 (기획안 12장 Expense) */}
      <ExpensesSection trip={trip} />

      {settingsOpen && <TripForm initial={trip} onClose={() => setSettingsOpen(false)} />}
      {editItem && (
        <ItemEditSheet
          item={itinerary.find((i) => i.id === editItem.id) ?? editItem}
          trip={trip}
          days={days}
          onClose={() => setEditItem(null)}
        />
      )}
    </div>
  );
}

// 여행별 지출 관리 (기획안 #5)
function ExpensesSection({ trip }: { trip: Trip }) {
  const store = useStore();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [category, setCategory] = useState<ExpenseCategory>('식비');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');

  const expenses = store.expensesOf(trip.id);
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);

  // 카테고리별 합계
  const byCat = useMemo(() => {
    const m = new Map<ExpenseCategory, number>();
    expenses.forEach((e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  function fmtWon(n: number): string {
    return n.toLocaleString('ko-KR');
  }

  function add() {
    const amt = parseInt(amount.replace(/[^0-9]/g, ''), 10);
    if (!title.trim() || !amt) return;
    store.addExpense({ tripId: trip.id, category, title: title.trim(), amount: amt });
    setTitle('');
    setAmount('');
    setAdding(false);
  }

  return (
    <section className="build-step">
      <button className="step-head" onClick={() => setOpen((v) => !v)}>
        <span className="step-badge step-badge-neutral">💳</span>
        <span className="step-title">지출</span>
        <span className="step-count">{total > 0 ? `${fmtWon(total)}원` : '0원'}</span>
        <span className="itin-chevron">{open ? '⌄' : '›'}</span>
      </button>
      {open && (
        <div className="expense-body">
          {byCat.length > 0 && (
            <div className="expense-cats">
              {byCat.map(([c, v]) => (
                <div key={c} className="expense-cat-chip">
                  {EXPENSE_CATEGORY_META[c].icon} {c} {fmtWon(v)}
                </div>
              ))}
            </div>
          )}
          <div className="expense-list">
            {expenses.length === 0 && <div className="step-hint">아직 지출 기록이 없어요.</div>}
            {expenses.map((e) => (
              <div key={e.id} className="expense-row">
                <span className="expense-icon">{EXPENSE_CATEGORY_META[e.category].icon}</span>
                <div className="itin-body">
                  <div className="place-card-title">{e.title}</div>
                  <div className="place-card-sub">{e.category}</div>
                </div>
                <span className="expense-amt">{fmtWon(e.amount)}원</span>
                <button className="row-remove" onClick={() => store.deleteExpense(e.id)}>
                  ✕
                </button>
              </div>
            ))}
          </div>

          {adding ? (
            <div className="expense-form">
              <div className="chip-wrap">
                {EXPENSE_CATEGORIES.map((c) => (
                  <button key={c} className={`chip ${category === c ? 'chip-on' : ''}`} onClick={() => setCategory(c)}>
                    {EXPENSE_CATEGORY_META[c].icon} {c}
                  </button>
                ))}
              </div>
              <div className="field-row">
                <label className="field">
                  <span>내용</span>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 라멘" autoFocus />
                </label>
                <label className="field">
                  <span>금액(원)</span>
                  <input
                    inputMode="numeric"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="12000"
                  />
                </label>
              </div>
              <div className="sheet-actions">
                <button className="btn btn-ghost" onClick={() => setAdding(false)}>
                  취소
                </button>
                <button className="btn btn-primary" onClick={add}>
                  추가
                </button>
              </div>
            </div>
          ) : (
            <button className="btn btn-ghost" onClick={() => setAdding(true)}>
              + 지출 추가
            </button>
          )}
        </div>
      )}
    </section>
  );
}

// 여행 화면 안에서 바로 후보 장소를 담는 인라인 선택기 (탭 이동 없이 완결)
function CandidatePicker({ trip, onOpenMap }: { trip: Trip; onOpenMap: () => void }) {
  const store = useStore();
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState<string | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [cat, setCat] = useState<Category | null>(null);

  const places = store.state.places;
  const countries = useMemo(() => distinct(places.map((p) => p.country)).sort(), [places]);
  const cities = useMemo(
    () => distinct(places.filter((p) => !country || p.country === country).map((p) => p.city)).sort(),
    [places, country],
  );

  const filtered = useMemo(() => {
    const list = places.filter((p) => {
      if (query && !`${p.name} ${p.memo ?? ''} ${p.district ?? ''}`.toLowerCase().includes(query.toLowerCase()))
        return false;
      if (country && p.country !== country) return false;
      if (city && p.city !== city) return false;
      if (cat && p.category !== cat) return false;
      return true;
    });
    // 담긴 장소를 위로
    return list.sort((a, b) => {
      const ca = store.isCandidate(trip.id, a.id) ? 0 : 1;
      const cb = store.isCandidate(trip.id, b.id) ? 0 : 1;
      return ca - cb;
    });
  }, [places, query, country, city, cat, trip.id, store]);

  return (
    <div className="picker">
      <input
        className="search-input"
        placeholder="장소·메모 검색"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="chip-row">
        <button className={`chip ${!country ? 'chip-on' : ''}`} onClick={() => { setCountry(null); setCity(null); }}>
          전체
        </button>
        {countries.map((c) => (
          <button
            key={c}
            className={`chip ${country === c ? 'chip-on' : ''}`}
            onClick={() => { setCountry(country === c ? null : c); setCity(null); }}
          >
            {c}
          </button>
        ))}
        {country &&
          cities.map((c) => (
            <button
              key={c}
              className={`chip chip-sub ${city === c ? 'chip-on' : ''}`}
              onClick={() => setCity(city === c ? null : c)}
            >
              {c}
            </button>
          ))}
      </div>
      <div className="chip-row">
        <button className={`chip ${!cat ? 'chip-on' : ''}`} onClick={() => setCat(null)}>
          전체 종류
        </button>
        {CATEGORIES.map((c) => (
          <button key={c} className={`chip ${cat === c ? 'chip-on' : ''}`} onClick={() => setCat(cat === c ? null : c)}>
            {c}
          </button>
        ))}
      </div>

      <div className="picker-list">
        {filtered.length === 0 && <div className="empty">조건에 맞는 저장 장소가 없습니다.</div>}
        {filtered.map((p) => {
          const on = store.isCandidate(trip.id, p.id);
          return (
            <button
              key={p.id}
              className={`picker-row ${on ? 'picker-row-on' : ''}`}
              onClick={() => store.toggleCandidate(trip.id, p.id)}
            >
              <span className={`pick-box ${on ? 'pick-box-on' : ''}`}>{on ? '✓' : ''}</span>
              <span className="cat-dot" style={{ background: CATEGORY_COLORS[p.category] }} />
              <div className="itin-body">
                <div className="place-card-title">
                  {p.priority === '꼭 가기' && <span className="star">★</span>}
                  {p.name}
                </div>
                <div className="place-card-sub">
                  {p.city}
                  {p.district ? ` · ${p.district}` : ''} · {p.category}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <button className="btn btn-ghost picker-map-btn" onClick={onOpenMap}>
        🗺️ 지도에서 위치 보며 고르기
      </button>
    </div>
  );
}

// 브라우저 confirm() 대신 앱 내부 확인 시트 (환경에 따라 confirm이 차단되는 문제 방지)
function ConfirmSheet({
  title,
  desc,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  desc: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="sheet-backdrop" onClick={onCancel}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h3>{title}</h3>
        <p className="detail-memo">{desc}</p>
        <div className="sheet-actions">
          <button className="btn btn-ghost" onClick={onCancel}>
            취소
          </button>
          <button className="btn btn-primary" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function ItemEditSheet({
  item,
  trip,
  days,
  onClose,
}: {
  item: ItineraryItem;
  trip: Trip;
  days: number;
  onClose: () => void;
}) {
  const store = useStore();
  const place = store.state.places.find((p) => p.id === item.placeId);
  const [duration, setDuration] = useState(String(item.durationMin));
  const [fixed, setFixed] = useState(item.fixedStartMin != null ? fmtTime(item.fixedStartMin) : '');
  const [bookingNo, setBookingNo] = useState(item.bookingNo ?? '');
  const [memo, setMemo] = useState(item.memo ?? '');
  const [moveDay, setMoveDay] = useState(item.day);
  const [detailOpen, setDetailOpen] = useState(false);

  // 같은 날 안에서의 현재 위치 (위/아래 이동 가능 여부)
  const sameDay = store.itineraryOf(item.tripId).filter((i) => i.day === item.day);
  const idx = sameDay.findIndex((i) => i.id === item.id);

  function save() {
    store.updateItem(item.id, {
      durationMin: Math.max(5, parseInt(duration, 10) || item.durationMin),
      fixedStartMin: fixed ? parseTime(fixed) : undefined,
      locked: fixed ? true : item.locked, // 예약시간이 있으면 자동 잠금 (기획안 9.4)
      bookingNo: bookingNo.trim() || undefined,
      memo: memo.trim() || undefined,
    });
    if (moveDay !== item.day) {
      store.moveItem(item.id, moveDay, 999);
    }
    onClose();
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet sheet-tall" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h3>{place?.name ?? '일정 항목'}</h3>
        <div className="detail-sub">
          {place ? `${place.district ?? place.city} · ${place.category}` : ''} · {fmtTime(item.startMin)} 시작 ·{' '}
          {item.durationMin}분
        </div>

        {/* 순서 이동 — 큰 버튼 */}
        <div className="edit-row-actions">
          <button
            className="ea-btn"
            disabled={idx <= 0}
            onClick={() => store.moveItem(item.id, item.day, idx - 1)}
          >
            ↑ 위로
          </button>
          <button
            className="ea-btn"
            disabled={idx >= sameDay.length - 1}
            onClick={() => store.moveItem(item.id, item.day, idx + 1)}
          >
            ↓ 아래로
          </button>
          <button
            className={`ea-btn ${item.locked ? 'ea-btn-on' : ''}`}
            onClick={() => store.toggleLock(item.id)}
          >
            {item.locked ? '🔒 잠김' : '🔓 잠금'}
          </button>
        </div>
        <div className="hint">잠근 장소는 ‘다시 최적화’를 눌러도 순서가 유지됩니다.</div>

        {/* 다른 날로 이동 */}
        {days > 1 && (
          <label className="field">
            <span>날짜 옮기기</span>
            <select value={moveDay} onChange={(e) => setMoveDay(Number(e.target.value))}>
              {Array.from({ length: days }, (_, d) => (
                <option key={d} value={d}>
                  {d + 1}일차 ({dateLabel(tripDate(trip, d))})
                  {d === item.day ? ' — 현재' : ''}
                </option>
              ))}
            </select>
          </label>
        )}

        {/* 세부 설정은 접어두어 화면을 단순하게 */}
        <button className="collapse-toggle" onClick={() => setDetailOpen((v) => !v)}>
          {detailOpen ? '▲ 체류시간·예약 접기' : '▼ 체류시간·예약 정보'}
        </button>
        {detailOpen && (
          <>
            <div className="field-row">
              <label className="field">
                <span>체류시간(분)</span>
                <input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} />
              </label>
              <label className="field">
                <span>예약시간 (입력 시 잠금)</span>
                <input type="time" value={fixed} onChange={(e) => setFixed(e.target.value)} />
              </label>
            </div>
            <label className="field">
              <span>예약번호</span>
              <input value={bookingNo} onChange={(e) => setBookingNo(e.target.value)} placeholder="ABC123" />
            </label>
            <label className="field">
              <span>메모</span>
              <textarea value={memo} onChange={(e) => setMemo(e.target.value)} rows={2} />
            </label>
          </>
        )}

        <div className="sheet-actions">
          <button
            className="btn btn-danger-ghost"
            onClick={() => {
              store.removeItem(item.id);
              onClose();
            }}
          >
            일정에서 제외
          </button>
          <button className="btn btn-primary" onClick={save}>
            저장
          </button>
        </div>
      </div>
    </div>
  );
}
