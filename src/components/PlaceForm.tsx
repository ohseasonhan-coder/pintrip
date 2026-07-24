import { useRef, useState } from 'react';
import { useStore } from '../store';
import type { Category, Place, Priority } from '../types';
import { CATEGORIES, PRIORITIES } from '../types';
import MapView from './MapView';

// 통합 장소 입력 (기획안 7.1) — 검색 자동채움 / 직접 입력 / 지도 탭 위치 지정
// 최초 저장 필수값: 장소명·국가·도시·카테고리 (기획안 4장 '입력 최소화')

interface GeoResult {
  name: string;
  displayName: string;
  lat: number;
  lng: number;
  country?: string;
  city?: string;
  district?: string;
}

// 지오코딩도 제공자 교체 지점 — 현재는 OSM Nominatim, 추후 Google Places Autocomplete
async function geocode(q: string): Promise<GeoResult[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&accept-language=ko&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('검색 실패');
  const data = (await res.json()) as Array<{
    display_name: string;
    name?: string;
    lat: string;
    lon: string;
    address?: Record<string, string>;
  }>;
  return data.map((d) => {
    const a = d.address ?? {};
    return {
      name: d.name || d.display_name.split(',')[0],
      displayName: d.display_name,
      lat: parseFloat(d.lat),
      lng: parseFloat(d.lon),
      country: a.country,
      city: a.city || a.town || a.village || a.county || a.state,
      district: a.suburb || a.neighbourhood || a.quarter || a.borough,
    };
  });
}

interface Props {
  initial?: Place;
  onClose: () => void;
}

export default function PlaceForm({ initial, onClose }: Props) {
  const store = useStore();
  const [name, setName] = useState(initial?.name ?? '');
  const [country, setCountry] = useState(initial?.country ?? '');
  const [city, setCity] = useState(initial?.city ?? '');
  const [district, setDistrict] = useState(initial?.district ?? '');
  const [category, setCategory] = useState<Category>(initial?.category ?? '관광');
  const [priority, setPriority] = useState<Priority>(initial?.priority ?? '보통');
  const [memo, setMemo] = useState(initial?.memo ?? '');
  const [sourceUrl, setSourceUrl] = useState(initial?.sourceUrl ?? '');
  const [stayMin, setStayMin] = useState<string>(initial?.stayMin ? String(initial.stayMin) : '');
  const [lat, setLat] = useState<number | undefined>(initial?.lat);
  const [lng, setLng] = useState<number | undefined>(initial?.lng);
  const [results, setResults] = useState<GeoResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [showMap, setShowMap] = useState(false);
  const searchTimer = useRef<number | null>(null);

  // 중복 감지 (기획안 7.2): 같은 이름+도시가 이미 있으면 안내
  const duplicate =
    !initial &&
    store.state.places.find((p) => p.name.trim() === name.trim() && p.city === city && name.trim() !== '');

  function runSearch(q: string) {
    setName(q);
    if (searchTimer.current) window.clearTimeout(searchTimer.current);
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    searchTimer.current = window.setTimeout(async () => {
      setSearching(true);
      setSearchError('');
      try {
        setResults(await geocode(q));
      } catch {
        setSearchError('검색에 실패했습니다. 직접 입력해 주세요.');
      } finally {
        setSearching(false);
      }
    }, 600);
  }

  function applyResult(r: GeoResult) {
    setName(r.name);
    if (r.country) setCountry(r.country);
    if (r.city) setCity(r.city);
    if (r.district) setDistrict(r.district);
    setLat(r.lat);
    setLng(r.lng);
    setResults([]);
  }

  const valid = name.trim() && country.trim() && city.trim();

  function save() {
    if (!valid) return;
    const data = {
      name: name.trim(),
      country: country.trim(),
      city: city.trim(),
      district: district.trim() || undefined,
      category,
      priority,
      memo: memo.trim() || undefined,
      sourceUrl: sourceUrl.trim() || undefined,
      stayMin: stayMin ? parseInt(stayMin, 10) : undefined,
      lat,
      lng,
    };
    if (initial) store.updatePlace(initial.id, data);
    else store.addPlace(data);
    onClose();
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet sheet-tall" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h3>{initial ? '장소 수정' : '장소 추가'}</h3>

        <label className="field">
          <span>장소명 *</span>
          <input
            value={name}
            onChange={(e) => runSearch(e.target.value)}
            placeholder="예: 센소지 (입력하면 자동 검색)"
            autoFocus={!initial}
          />
        </label>
        {searching && <div className="hint">검색 중…</div>}
        {searchError && <div className="hint hint-warn">{searchError}</div>}
        {results.length > 0 && (
          <div className="geo-results">
            {results.map((r, i) => (
              <button key={i} className="geo-result" onClick={() => applyResult(r)}>
                <strong>{r.name}</strong>
                <span>{r.displayName}</span>
              </button>
            ))}
          </div>
        )}
        {duplicate && (
          <div className="hint hint-warn">
            같은 이름의 장소가 {duplicate.city}에 이미 저장되어 있습니다. 중복 저장에 주의하세요.
          </div>
        )}

        <div className="field-row">
          <label className="field">
            <span>국가 *</span>
            <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="일본" />
          </label>
          <label className="field">
            <span>도시 *</span>
            <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="도쿄" />
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            <span>지역·동네</span>
            <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="아사쿠사" />
          </label>
          <label className="field">
            <span>체류시간(분)</span>
            <input
              type="number"
              value={stayMin}
              onChange={(e) => setStayMin(e.target.value)}
              placeholder="자동"
            />
          </label>
        </div>

        <div className="field">
          <span>카테고리 *</span>
          <div className="chip-wrap">
            {CATEGORIES.map((c) => (
              <button key={c} className={`chip ${category === c ? 'chip-on' : ''}`} onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>우선순위</span>
          <div className="chip-wrap">
            {PRIORITIES.map((p) => (
              <button key={p} className={`chip ${priority === p ? 'chip-on' : ''}`} onClick={() => setPriority(p)}>
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>
            지도 위치 {lat != null ? `✓ (${lat.toFixed(4)}, ${lng?.toFixed(4)})` : '(미지정)'}
          </span>
          <button className="btn btn-ghost" onClick={() => setShowMap((v) => !v)}>
            {showMap ? '지도 닫기' : '지도에서 직접 지정'}
          </button>
          {showMap && (
            <div className="mini-map">
              <MapView
                pins={
                  lat != null && lng != null
                    ? [{ id: 'pos', lat, lng, color: '#1e6fff', label: name || '위치', emphasized: true, selected: false }]
                    : []
                }
                center={lat != null && lng != null ? { lat, lng } : undefined}
                onMapClick={(la, ln) => {
                  setLat(la);
                  setLng(ln);
                }}
                className="map-mini"
              />
              <div className="hint">지도를 탭하면 위치가 지정됩니다.</div>
            </div>
          )}
        </div>

        <label className="field">
          <span>메모</span>
          <textarea value={memo} onChange={(e) => setMemo(e.target.value)} rows={2} placeholder="예약 필수, 아침 추천 등" />
        </label>
        <label className="field">
          <span>출처 링크</span>
          <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://…" />
        </label>

        <div className="sheet-actions">
          <button className="btn btn-ghost" onClick={onClose}>
            취소
          </button>
          <button className="btn btn-primary" disabled={!valid} onClick={save}>
            {initial ? '수정 저장' : '저장'}
          </button>
        </div>
      </div>
    </div>
  );
}
