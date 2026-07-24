import { useEffect, useState } from 'react';
import { useStore } from '../store';
import type { Place } from '../types';
import { CATEGORY_COLORS, PLACE_STATUSES } from '../types';
import FilterBar from '../components/FilterBar';
import PlaceForm from '../components/PlaceForm';

// 장소 라이브러리 (기획안 7.2) — 이 서비스의 주인공
export default function PlacesScreen({ selectSignal = 0 }: { selectSignal?: number }) {
  const store = useStore();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Place | null>(null);
  const [detail, setDetail] = useState<Place | null>(null);
  const [selectMode, setSelectMode] = useState(false);

  const places = store.filteredPlaces();
  const trip = store.activeTrip();

  // 내 여행 화면에서 '후보 담기'로 넘어오면 자동으로 담기 모드 활성화
  useEffect(() => {
    if (selectSignal > 0 && trip) setSelectMode(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectSignal]);

  const detailPlace = detail ? store.state.places.find((p) => p.id === detail.id) ?? null : null;

  return (
    <div className="screen">
      <header className="screen-header">
        <h2>저장 장소</h2>
        <span className="count-badge">{places.length}곳</span>
        {trip && (
          <button className={`btn-small ${selectMode ? 'btn-small-on' : ''}`} onClick={() => setSelectMode((v) => !v)}>
            {selectMode ? '담기 완료' : `'${trip.title}'에 담기`}
          </button>
        )}
      </header>

      <FilterBar />

      {selectMode && trip && (
        <div className="select-banner">
          카드를 탭하면 <strong>{trip.title}</strong> 후보에 추가/제외됩니다 · 현재{' '}
          {store.candidatesOf(trip.id).length}곳 선택됨
        </div>
      )}

      <div className="place-list">
        {places.length === 0 && <div className="empty">조건에 맞는 장소가 없습니다. 우측 하단 + 로 추가하세요.</div>}
        {places.map((p) => {
          const isCand = trip ? store.isCandidate(trip.id, p.id) : false;
          return (
            <button
              key={p.id}
              className={`place-card ${selectMode && isCand ? 'place-card-selected' : ''}`}
              onClick={() => {
                if (selectMode && trip) store.toggleCandidate(trip.id, p.id);
                else setDetail(p);
              }}
            >
              <span className="cat-dot" style={{ background: CATEGORY_COLORS[p.category] }} />
              <div className="place-card-body">
                <div className="place-card-title">
                  {p.priority === '꼭 가기' && <span className="star">★</span>}
                  {p.name}
                  {isCand && <span className="cand-mark">담김</span>}
                </div>
                <div className="place-card-sub">
                  {p.country} · {p.city}
                  {p.district ? ` · ${p.district}` : ''} · {p.category}
                </div>
                {p.memo && <div className="place-card-memo">{p.memo}</div>}
              </div>
              <span className={`status-tag status-${PLACE_STATUSES.indexOf(p.status)}`}>{p.status}</span>
            </button>
          );
        })}
      </div>

      <button className="fab" onClick={() => setFormOpen(true)} aria-label="장소 추가">
        +
      </button>

      {(formOpen || editing) && (
        <PlaceForm
          initial={editing ?? undefined}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      )}

      {detailPlace && !editing && (
        <div className="sheet-backdrop" onClick={() => setDetail(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <h3>
              {detailPlace.priority === '꼭 가기' && <span className="star">★ </span>}
              {detailPlace.name}
            </h3>
            <div className="detail-sub">
              {detailPlace.country} · {detailPlace.city}
              {detailPlace.district ? ` · ${detailPlace.district}` : ''} · {detailPlace.category} ·{' '}
              {detailPlace.priority}
            </div>
            {detailPlace.memo && <p className="detail-memo">{detailPlace.memo}</p>}
            {detailPlace.sourceUrl && (
              <a className="detail-link" href={detailPlace.sourceUrl} target="_blank" rel="noreferrer">
                출처 링크 열기
              </a>
            )}
            <div className="field">
              <span>상태</span>
              <div className="chip-wrap">
                {PLACE_STATUSES.map((st) => (
                  <button
                    key={st}
                    className={`chip ${detailPlace.status === st ? 'chip-on' : ''}`}
                    onClick={() => store.updatePlace(detailPlace.id, { status: st })}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            {trip && (
              <button
                className={`btn ${store.isCandidate(trip.id, detailPlace.id) ? 'btn-ghost' : 'btn-primary'}`}
                onClick={() => store.toggleCandidate(trip.id, detailPlace.id)}
              >
                {store.isCandidate(trip.id, detailPlace.id)
                  ? `'${trip.title}' 후보에서 제외`
                  : `'${trip.title}' 후보에 담기`}
              </button>
            )}
            <div className="sheet-actions">
              <button
                className="btn btn-danger-ghost"
                onClick={() => {
                  if (confirm(`'${detailPlace.name}' 장소를 삭제할까요? 연결된 일정도 함께 삭제됩니다.`)) {
                    store.deletePlace(detailPlace.id);
                    setDetail(null);
                  }
                }}
              >
                삭제
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setEditing(detailPlace);
                  setDetail(null);
                }}
              >
                수정
              </button>
              <button className="btn btn-primary" onClick={() => setDetail(null)}>
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
