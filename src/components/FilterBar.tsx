import { useMemo, useState } from 'react';
import { useStore, distinct } from '../store';
import { CATEGORIES, PLACE_STATUSES, PRIORITIES, EMPTY_FILTER } from '../types';
import type { Category, PlaceStatus, Priority } from '../types';

// 목록과 지도에 동일하게 적용되는 공용 필터 (기획안 4장 '필터 일관성')
export default function FilterBar({ showSearch = true }: { showSearch?: boolean }) {
  const store = useStore();
  const { filter } = store.state;
  const [sheetOpen, setSheetOpen] = useState(false);

  const countries = useMemo(() => distinct(store.state.places.map((p) => p.country)).sort(), [store.state.places]);
  const cities = useMemo(
    () =>
      distinct(
        store.state.places.filter((p) => !filter.country || p.country === filter.country).map((p) => p.city),
      ).sort(),
    [store.state.places, filter.country],
  );

  const activeCount =
    (filter.country ? 1 : 0) +
    (filter.city ? 1 : 0) +
    filter.categories.length +
    filter.priorities.length +
    filter.statuses.length;

  function toggleArr<T>(arr: T[], v: T): T[] {
    return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
  }

  return (
    <div className="filterbar">
      {showSearch && (
        <input
          className="search-input"
          placeholder="장소·메모 검색"
          value={filter.query}
          onChange={(e) => store.setFilter({ query: e.target.value })}
        />
      )}
      <div className="chip-row">
        <button className={`chip ${activeCount > 0 ? 'chip-on' : ''}`} onClick={() => setSheetOpen(true)}>
          필터{activeCount > 0 ? ` ${activeCount}` : ''}
        </button>
        <button
          className={`chip ${!filter.country ? 'chip-on' : ''}`}
          onClick={() => store.setFilter({ country: null, city: null })}
        >
          전체
        </button>
        {countries.map((c) => (
          <button
            key={c}
            className={`chip ${filter.country === c ? 'chip-on' : ''}`}
            onClick={() => store.setFilter({ country: filter.country === c ? null : c, city: null })}
          >
            {c}
          </button>
        ))}
        {filter.country &&
          cities.map((c) => (
            <button
              key={c}
              className={`chip chip-sub ${filter.city === c ? 'chip-on' : ''}`}
              onClick={() => store.setFilter({ city: filter.city === c ? null : c })}
            >
              {c}
            </button>
          ))}
      </div>

      {sheetOpen && (
        <div className="sheet-backdrop" onClick={() => setSheetOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <h3>전체 필터</h3>
            <div className="filter-group">
              <div className="filter-label">카테고리</div>
              <div className="chip-wrap">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    className={`chip ${filter.categories.includes(c) ? 'chip-on' : ''}`}
                    onClick={() => store.setFilter({ categories: toggleArr<Category>(filter.categories, c) })}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div className="filter-group">
              <div className="filter-label">우선순위</div>
              <div className="chip-wrap">
                {PRIORITIES.map((p) => (
                  <button
                    key={p}
                    className={`chip ${filter.priorities.includes(p) ? 'chip-on' : ''}`}
                    onClick={() => store.setFilter({ priorities: toggleArr<Priority>(filter.priorities, p) })}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div className="filter-group">
              <div className="filter-label">상태</div>
              <div className="chip-wrap">
                {PLACE_STATUSES.map((st) => (
                  <button
                    key={st}
                    className={`chip ${filter.statuses.includes(st) ? 'chip-on' : ''}`}
                    onClick={() => store.setFilter({ statuses: toggleArr<PlaceStatus>(filter.statuses, st) })}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            <div className="sheet-actions">
              <button
                className="btn btn-ghost"
                onClick={() => store.setFilter({ ...EMPTY_FILTER, query: filter.query })}
              >
                초기화
              </button>
              <button className="btn btn-primary" onClick={() => setSheetOpen(false)}>
                적용
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
