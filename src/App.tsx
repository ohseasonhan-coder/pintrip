import { useState } from 'react';
import { StoreProvider } from './store';
import HomeScreen from './screens/HomeScreen';
import PlacesScreen from './screens/PlacesScreen';
import MapScreen from './screens/MapScreen';
import TripsScreen from './screens/TripsScreen';
import VouchersScreen from './screens/VouchersScreen';
import type { Voucher } from './types';

// 하단 메뉴 (기획안 6장) — 홈 · 장소 · 지도 · 여행 · 보관함
type Tab = 'home' | 'places' | 'map' | 'trips' | 'vouchers';

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'home', label: '홈', icon: 'home' },
  { key: 'places', label: '장소', icon: 'pin' },
  { key: 'map', label: '지도', icon: 'map' },
  { key: 'trips', label: '여행', icon: 'trip' },
  { key: 'vouchers', label: '보관함', icon: 'ticket' },
];

// SF Symbols 느낌의 미니멀 라인 아이콘 (이모지 대신 통일감)
function TabIcon({ name, active }: { name: string; active: boolean }) {
  const c = active ? 'var(--accent)' : 'var(--icon)';
  const sw = active ? 2.1 : 1.8;
  const p: Record<string, string> = {
    home: 'M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5',
    pin: 'M12 21s7-5.7 7-11a7 7 0 1 0-14 0c0 5.3 7 11 7 11Z M12 10.5h.01',
    map: 'M9 3 3 5.5v15L9 18l6 3 6-2.5v-15L15 6 9 3Zm0 0v15m6-12v15',
    trip: 'M6 8h12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Zm3 0V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2',
    ticket: 'M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8Zm10-2v12',
  };
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={p[name]} stroke={c} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [viewingVoucher, setViewingVoucher] = useState<Voucher | null>(null);
  // 후보 담기 화면으로 유도하기 위한 신호 — 증가할 때마다 저장 장소 탭이 담기 모드로 열림
  const [selectSignal, setSelectSignal] = useState(0);

  return (
    <StoreProvider>
      <div className="app-shell">
        <main className="app-main" key={tab}>
          {tab === 'home' && <HomeScreen onNavigate={setTab} />}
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
          {tab === 'vouchers' && <VouchersScreen viewing={viewingVoucher} setViewing={setViewingVoucher} />}
        </main>
        <nav className="bottom-nav">
          {TABS.map((t) => (
            <button
              key={t.key}
              className={`nav-item ${tab === t.key ? 'nav-item-on' : ''}`}
              onClick={() => setTab(t.key)}
            >
              <TabIcon name={t.icon} active={tab === t.key} />
              <span className="nav-label">{t.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </StoreProvider>
  );
}
