import { useMemo, useState } from 'react';
import { useStore } from '../store';
import type { Voucher, VoucherCategory, VoucherStatus } from '../types';
import {
  VOUCHER_CATEGORIES,
  VOUCHER_CATEGORY_META,
  VOUCHER_STATUSES,
  dateLabelFromIso,
  fmtTime,
  timeLabelFromIso,
} from '../types';

// 보관함 (기획안 10.2) — 예약·바우처 관리.
// 카테고리(호텔·항공·관광 등)별 / 날짜별 두 가지 그룹 보기 제공. 파일은 로컬(base64) 저장.
type GroupMode = 'category' | 'date';

export default function VouchersScreen({
  viewing,
  setViewing,
}: {
  viewing: Voucher | null;
  setViewing: (v: Voucher | null) => void;
}) {
  const store = useStore();
  const [formOpen, setFormOpen] = useState(false);
  const [groupMode, setGroupMode] = useState<GroupMode>('category');
  const [tripFilter, setTripFilter] = useState<string>('all');
  const today = new Date().toISOString().slice(0, 10);

  const allVouchers = store.state.vouchers;
  const vouchers = useMemo(
    () => (tripFilter === 'all' ? allVouchers : allVouchers.filter((v) => v.tripId === tripFilter)),
    [allVouchers, tripFilter],
  );

  const todayVouchers = vouchers.filter((v) => v.useAt?.startsWith(today) && v.status === '사용 전');

  const current = viewing ? allVouchers.find((v) => v.id === viewing.id) ?? null : null;

  // 카테고리별 그룹 (정해진 순서 유지, 빈 카테고리는 생략)
  const byCategory = useMemo(() => {
    return VOUCHER_CATEGORIES.map((cat) => ({
      key: cat,
      icon: VOUCHER_CATEGORY_META[cat].icon,
      list: vouchers.filter((v) => v.category === cat),
    })).filter((g) => g.list.length > 0);
  }, [vouchers]);

  // 날짜별 그룹 (사용일시 기준, 날짜 미정은 마지막)
  const byDate = useMemo(() => {
    const groups = new Map<string, Voucher[]>();
    const noDate: Voucher[] = [];
    for (const v of vouchers) {
      if (v.useAt) {
        const d = v.useAt.slice(0, 10);
        if (!groups.has(d)) groups.set(d, []);
        groups.get(d)!.push(v);
      } else {
        noDate.push(v);
      }
    }
    const sorted = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const out = sorted.map(([date, list]) => ({
      key: date,
      label: dateLabelFromIso(date + 'T00:00'),
      isToday: date === today,
      list: list.sort((a, b) => (a.useAt ?? '').localeCompare(b.useAt ?? '')),
    }));
    if (noDate.length > 0) out.push({ key: '__none__', label: '날짜 미정', isToday: false, list: noDate });
    return out;
  }, [vouchers, today]);

  function renderCard(v: Voucher) {
    const trip = store.state.trips.find((t) => t.id === v.tripId);
    const meta = VOUCHER_CATEGORY_META[v.category];
    const isToday = v.useAt?.startsWith(today) && v.status === '사용 전';
    return (
      <button key={v.id} className={`voucher-card ${isToday ? 'voucher-card-today' : ''}`} onClick={() => setViewing(v)}>
        <span className="voucher-icon" style={{ background: `${meta.color}18` }}>
          {meta.icon}
        </span>
        <div className="itin-body">
          <div className="place-card-title">{v.title}</div>
          <div className="place-card-sub">
            {v.category}
            {tripFilter === 'all' && ` · ${trip?.title ?? '여행 미지정'}`}
            {v.useAt && ` · ${dateLabelFromIso(v.useAt)} ${timeLabelFromIso(v.useAt)}`}
            {v.bookingNo && ` · ${maskBooking(v.bookingNo)}`}
          </div>
        </div>
        <span className={`status-tag ${v.status === '사용 전' ? 'status-1' : ''}`}>{v.status}</span>
      </button>
    );
  }

  return (
    <div className="screen">
      <header className="screen-header">
        <h2>보관함</h2>
        <span className="count-badge">{vouchers.length}장</span>
        <button className="btn-small" onClick={() => setFormOpen(true)} disabled={store.state.trips.length === 0}>
          + 추가
        </button>
      </header>

      {allVouchers.length > 0 && (
        <>
          <div className="voucher-toolbar">
            <div className="segmented">
              <button
                className={`seg-btn ${groupMode === 'category' ? 'seg-on' : ''}`}
                onClick={() => setGroupMode('category')}
              >
                카테고리별
              </button>
              <button
                className={`seg-btn ${groupMode === 'date' ? 'seg-on' : ''}`}
                onClick={() => setGroupMode('date')}
              >
                날짜별
              </button>
            </div>
            {store.state.trips.length > 1 && (
              <select className="trip-select" value={tripFilter} onChange={(e) => setTripFilter(e.target.value)}>
                <option value="all">전체 여행</option>
                {store.state.trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          {todayVouchers.length > 0 && (
            <section className="voucher-section voucher-today">
              <h3>🔔 오늘 사용</h3>
              {todayVouchers.map(renderCard)}
            </section>
          )}
        </>
      )}

      {allVouchers.length === 0 && (
        <div className="empty">
          예약확인서·항공권·입장권·QR을 종류와 날짜별로 보관하세요.
          {store.state.trips.length === 0 && (
            <>
              <br />
              먼저 내 여행 탭에서 여행을 만들어야 합니다.
            </>
          )}
        </div>
      )}

      {allVouchers.length > 0 && vouchers.length === 0 && (
        <div className="empty">이 여행에는 바우처가 없습니다.</div>
      )}

      {groupMode === 'category' &&
        byCategory.map((g) => (
          <section key={g.key} className="voucher-section">
            <h3>
              {g.icon} {g.key} <span className="sec-count">{g.list.length}</span>
            </h3>
            {g.list.map(renderCard)}
          </section>
        ))}

      {groupMode === 'date' &&
        byDate.map((g) => (
          <section key={g.key} className={`voucher-section ${g.isToday ? 'voucher-today' : ''}`}>
            <h3>
              🗓️ {g.label} <span className="sec-count">{g.list.length}</span>
              {g.isToday && <span className="today-badge">오늘</span>}
            </h3>
            {g.list.map(renderCard)}
          </section>
        ))}

      {formOpen && <VoucherForm onClose={() => setFormOpen(false)} />}

      {current && (
        <div className="sheet-backdrop" onClick={() => setViewing(null)}>
          <div className="sheet sheet-tall" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <h3>
              {VOUCHER_CATEGORY_META[current.category].icon} {current.title}
            </h3>
            <div className="detail-sub">
              {current.category} · {store.state.trips.find((t) => t.id === current.tripId)?.title}
              {current.useAt && ` · ${dateLabelFromIso(current.useAt)} ${timeLabelFromIso(current.useAt)}`}
            </div>
            {current.bookingNo && (
              <div className="booking-no">
                예약번호 <strong>{current.bookingNo}</strong>
              </div>
            )}
            {current.fileDataUrl &&
              (current.fileDataUrl.startsWith('data:image') ? (
                <img className="voucher-img" src={current.fileDataUrl} alt={current.fileName ?? '바우처'} />
              ) : (
                <a className="btn btn-primary" href={current.fileDataUrl} download={current.fileName ?? 'voucher'}>
                  파일 열기 ({current.fileName})
                </a>
              ))}
            <div className="field">
              <span>상태</span>
              <div className="chip-wrap">
                {VOUCHER_STATUSES.map((st: VoucherStatus) => (
                  <button
                    key={st}
                    className={`chip ${current.status === st ? 'chip-on' : ''}`}
                    onClick={() => store.updateVoucher(current.id, { status: st })}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            <div className="sheet-actions">
              <button
                className="btn btn-danger-ghost"
                onClick={() => {
                  if (confirm('바우처를 삭제할까요?')) {
                    store.deleteVoucher(current.id);
                    setViewing(null);
                  }
                }}
              >
                삭제
              </button>
              <button className="btn btn-primary" onClick={() => setViewing(null)}>
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function maskBooking(no: string): string {
  if (no.length <= 3) return no;
  return no.slice(0, 2) + '•'.repeat(Math.min(6, no.length - 3)) + no.slice(-1);
}

// 장소 카테고리 → 바우처 카테고리 추론 (연결 일정 선택 시 기본값 제안)
function guessVoucherCategory(placeCategory?: string): VoucherCategory {
  switch (placeCategory) {
    case '숙소':
      return '숙소';
    case '교통':
      return '교통';
    case '음식점':
      return '식당';
    case '관광':
    case '쇼핑':
      return '관광·입장';
    default:
      return '기타';
  }
}

function VoucherForm({ onClose }: { onClose: () => void }) {
  const store = useStore();
  const trips = store.state.trips;
  const [tripId, setTripId] = useState(store.state.activeTripId ?? trips[0]?.id ?? '');
  const [itemId, setItemId] = useState('');
  const [category, setCategory] = useState<VoucherCategory>('숙소');
  const [title, setTitle] = useState('');
  const [bookingNo, setBookingNo] = useState('');
  const [useAt, setUseAt] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileDataUrl, setFileDataUrl] = useState('');
  const [fileError, setFileError] = useState('');

  const items = store.itineraryOf(tripId);
  const placesById = new Map(store.state.places.map((p) => [p.id, p]));

  function onSelectItem(id: string) {
    setItemId(id);
    // 연결 일정의 장소·시간을 바우처 기본값으로 채움 (기획안 10.2 연결 관계)
    const item = items.find((i) => i.id === id);
    if (item) {
      const place = placesById.get(item.placeId);
      setCategory(guessVoucherCategory(place?.category));
      if (!useAt) {
        const trip = trips.find((t) => t.id === tripId);
        if (trip) {
          const d = new Date(trip.startDate + 'T00:00:00');
          d.setDate(d.getDate() + item.day);
          const date = d.toISOString().slice(0, 10);
          setUseAt(`${date}T${fmtTime(item.fixedStartMin ?? item.startMin)}`);
        }
      }
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) {
      setFileError('2MB 이하 파일만 로컬 보관함에 저장할 수 있습니다.');
      return;
    }
    setFileError('');
    const reader = new FileReader();
    reader.onload = () => {
      setFileDataUrl(String(reader.result));
      setFileName(f.name);
    };
    reader.readAsDataURL(f);
  }

  const valid = title.trim() && tripId;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet sheet-tall" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h3>바우처 추가</h3>

        <div className="field">
          <span>종류 *</span>
          <div className="chip-wrap">
            {VOUCHER_CATEGORIES.map((c) => (
              <button key={c} className={`chip ${category === c ? 'chip-on' : ''}`} onClick={() => setCategory(c)}>
                {VOUCHER_CATEGORY_META[c].icon} {c}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>바우처명 *</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 시부야 그란벨 호텔 예약확인서"
            autoFocus
          />
        </label>
        <div className="field-row">
          <label className="field">
            <span>여행 *</span>
            <select
              value={tripId}
              onChange={(e) => {
                setTripId(e.target.value);
                setItemId('');
              }}
            >
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>연결 일정</span>
            <select value={itemId} onChange={(e) => onSelectItem(e.target.value)}>
              <option value="">(선택 안 함)</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.day + 1}일차 {fmtTime(i.startMin)} {placesById.get(i.placeId)?.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            <span>예약번호</span>
            <input value={bookingNo} onChange={(e) => setBookingNo(e.target.value)} />
          </label>
          <label className="field">
            <span>사용 일시</span>
            <input type="datetime-local" value={useAt} onChange={(e) => setUseAt(e.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>파일 (이미지·PDF, 2MB 이하)</span>
          <input type="file" accept="image/*,application/pdf" onChange={onFile} />
        </label>
        {fileError && <div className="hint hint-warn">{fileError}</div>}
        {fileDataUrl && <div className="hint">첨부됨: {fileName}</div>}
        <div className="sheet-actions">
          <button className="btn btn-ghost" onClick={onClose}>
            취소
          </button>
          <button
            className="btn btn-primary"
            disabled={!valid}
            onClick={() => {
              const item = items.find((i) => i.id === itemId);
              store.addVoucher({
                tripId,
                category,
                itineraryItemId: itemId || undefined,
                placeId: item?.placeId,
                title: title.trim(),
                bookingNo: bookingNo.trim() || undefined,
                useAt: useAt || undefined,
                fileName: fileName || undefined,
                fileDataUrl: fileDataUrl || undefined,
                status: '사용 전',
              });
              onClose();
            }}
          >
            저장
          </button>
        </div>
      </div>
    </div>
  );
}
