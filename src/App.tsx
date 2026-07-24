import { useState } from 'react';
import { StoreProvider } from './store';
import PlacesScreen from './screens/PlacesScreen';
import MapScreen from './screens/MapScreen';
import TripsScreen from './screens/TripsScreen';
import ItineraryScreen from './screens/ItineraryScreen';
import VouchersScreen from './screens/VouchersScreen';
import type { Voucher } from './types';

// 하단 메뉴 체계 (기획안 6장): 저장 장소 · 지도 · 내 여행 · 일정 · 보관함
type Tab = 'places' | 'map' | 'trips' | 'itinerary' | 'vouchers';

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'places', label: '저장 장소', icon: '📍' },
  { key: 'map', label: '지도', icon: '🗺️' },
  { key: 'trips', label: '내 여행', icon: '🧳' },
  { key: 'itinerary', label: '일정', icon: '🗓️' },
  { key: 'vouchers', label: '보관함', icon: '🎫' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('places');
  const [viewingVoucher, setViewingVoucher] = useState<Voucher | null>(null);
  // 후보 담기 화면으로 유도하기 위한 신호 — 증가할 때마다 저장 장소 탭이 담기 모드로 열림
  const [selectSignal, setSelectSignal] = useState(0);

  return (
    <StoreProvider>
      <div className="app-shell">
        <main className="app-main">
          {tab === 'places' && <PlacesScreen selectSignal={selectSignal} />}
          {tab === 'map' && <MapScreen />}
          {tab === 'trips' && (
            <TripsScreen
              onAddPlaces={() => {
                setSelectSignal((n) => n + 1);
                setTab('places');
              }}
            />
          )}
          {tab === 'itinerary' && (
            <ItineraryScreen
              onOpenVoucher={(v) => {
                setViewingVoucher(v);
                setTab('vouchers');
              }}
            />
          )}
          {tab === 'vouchers' && <VouchersScreen viewing={viewingVoucher} setViewing={setViewingVoucher} />}
        </main>
        <nav className="bottom-nav">
          {TABS.map((t) => (
            <button
              key={t.key}
              className={`nav-item ${tab === t.key ? 'nav-item-on' : ''}`}
              onClick={() => setTab(t.key)}
            >
              <span className="nav-icon">{t.icon}</span>
              <span className="nav-label">{t.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </StoreProvider>
  );
}
