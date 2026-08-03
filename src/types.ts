// 핀트립 핵심 데이터 모델 — 기획안 12장(데이터 모델) 기준
// Place(장소 원본) ← TripPlace(여행 후보 관계) ← ItineraryItem(일정 항목) ← Voucher(바우처)

export const CATEGORIES = ['관광', '음식점', '카페', '쇼핑', '숙소', '교통', '기타'] as const;
export type Category = (typeof CATEGORIES)[number];

export const PRIORITIES = ['꼭 가기', '높음', '보통', '낮음'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const PLACE_STATUSES = ['관심', '여행 후보', '일정 확정', '방문 완료', '보류'] as const;
export type PlaceStatus = (typeof PLACE_STATUSES)[number];

export const TRAVEL_MODES = ['도보', '대중교통', '자동차'] as const;
export type TravelMode = (typeof TRAVEL_MODES)[number];

// 요일 (0=일 … 6=토), 휴무일 표시용
export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

export interface Place {
  id: string;
  name: string;
  country: string;
  city: string;
  district?: string;
  lat?: number;
  lng?: number;
  category: Category;
  priority: Priority;
  status: PlaceStatus;
  stayMin?: number; // 예상 체류시간(분)
  // 영업 정보 (기획안 #3) — 수동 입력, 추천 루트가 반영
  openMin?: number; // 영업 시작(분)
  closeMin?: number; // 영업 종료(분)
  closedDays?: number[]; // 정기 휴무 요일 (0=일 … 6=토)
  needsReservation?: boolean; // 예약 필요
  memo?: string;
  sourceUrl?: string;
  createdAt: string;
  updatedAt: string;
}

// 여행 강도 (기획안 9.2 '여유롭게/알차게' 확장) — 하루에 얼마나 촘촘히 채울지, 5단계
export const TRIP_PACES = ['매우 여유롭게', '여유롭게', '보통', '알차게', '매우 알차게'] as const;
export type TripPace = (typeof TRIP_PACES)[number];

export interface Trip {
  id: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  dayStartMin: number; // 하루 시작(분, 0~1440)
  dayEndMin: number; // 하루 종료
  mode: TravelMode;
  pace: TripPace;
  createdAt: string;
}

// 여행 후보 관계 — 원본 Place를 복사하지 않고 연결만 한다 (기획안 7.4)
export interface TripPlace {
  id: string;
  tripId: string;
  placeId: string;
  dayHint?: number; // 희망 일차 (0-based)
  addedAt: string;
}

export interface ItineraryItem {
  id: string;
  tripId: string;
  placeId: string; // 식사 항목(kind==='meal')은 빈 문자열
  kind?: 'place' | 'meal'; // 기본 place. meal은 식사 시간 블록
  label?: string; // 식사 항목의 이름 ('점심 식사')
  day: number; // 0-based 일차
  order: number;
  startMin: number; // 계산된 시작 시각(분)
  durationMin: number; // 체류시간
  travelFromPrevMin: number; // 이전 장소로부터 이동시간(계산값)
  locked: boolean; // 잠금: 재최적화 시 위치·시간 유지
  fixedStartMin?: number; // 예약시간(고정 시작 시각)
  bookingNo?: string;
  memo?: string;
}

// 식사 시간대 기본값 (기획안 9.2 '식사시간' 반영)
export const MEAL_SLOTS = [
  { label: '점심 식사', target: 12 * 60 + 30, duration: 60 },
  { label: '저녁 식사', target: 18 * 60 + 30, duration: 75 },
] as const;

export const VOUCHER_STATUSES = ['사용 전', '사용 완료', '취소', '보관'] as const;
export type VoucherStatus = (typeof VOUCHER_STATUSES)[number];

// 바우처 카테고리 (기획안 10.2 확장) — 호텔·항공·교통·입장권 등 종류별 분류
export const VOUCHER_CATEGORIES = ['숙소', '항공', '교통', '관광·입장', '식당', '기타'] as const;
export type VoucherCategory = (typeof VOUCHER_CATEGORIES)[number];

export const VOUCHER_CATEGORY_META: Record<VoucherCategory, { icon: string; color: string }> = {
  숙소: { icon: '🏨', color: '#1e6fff' },
  항공: { icon: '✈️', color: '#0aa0c0' },
  교통: { icon: '🚄', color: '#5a6b7b' },
  '관광·입장': { icon: '🎟️', color: '#e4572e' },
  식당: { icon: '🍽️', color: '#f0a202' },
  기타: { icon: '📄', color: '#8d6a4f' },
};

export interface Voucher {
  id: string;
  tripId: string;
  category: VoucherCategory;
  itineraryItemId?: string;
  placeId?: string;
  title: string;
  bookingNo?: string;
  useAt?: string; // YYYY-MM-DDTHH:mm
  fileName?: string;
  fileDataUrl?: string; // 로컬 저장(base64)
  status: VoucherStatus;
  createdAt: string;
}

// 지출 (기획안 12장 Expense) — 여행별 지출 관리
export const EXPENSE_CATEGORIES = ['식비', '교통', '숙박', '관광·입장', '쇼핑', '기타'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_CATEGORY_META: Record<ExpenseCategory, { icon: string; color: string }> = {
  식비: { icon: '🍽️', color: '#f0a202' },
  교통: { icon: '🚄', color: '#5a6b7b' },
  숙박: { icon: '🏨', color: '#1e6fff' },
  '관광·입장': { icon: '🎟️', color: '#e4572e' },
  쇼핑: { icon: '🛍️', color: '#a04ad9' },
  기타: { icon: '💳', color: '#2a9d8f' },
};

export interface Expense {
  id: string;
  tripId: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  day?: number; // 선택: 며칠차
  createdAt: string;
}

export interface PlaceFilter {
  query: string;
  country: string | null;
  city: string | null;
  categories: Category[];
  priorities: Priority[];
  statuses: PlaceStatus[];
}

export const EMPTY_FILTER: PlaceFilter = {
  query: '',
  country: null,
  city: null,
  categories: [],
  priorities: [],
  statuses: [],
};

export interface AppState {
  places: Place[];
  trips: Trip[];
  tripPlaces: TripPlace[];
  itinerary: ItineraryItem[];
  vouchers: Voucher[];
  expenses: Expense[];
  // 추천 원본 스냅샷(여행별) — '추천 원본으로 되돌리기'용 (기획안 9.4)
  drafts: Record<string, ItineraryItem[]>;
  activeTripId: string | null;
  filter: PlaceFilter;
}

export const CATEGORY_COLORS: Record<Category, string> = {
  관광: '#e4572e',
  음식점: '#f0a202',
  카페: '#8d6a4f',
  쇼핑: '#a04ad9',
  숙소: '#1e6fff',
  교통: '#5a6b7b',
  기타: '#2a9d8f',
};

// 카테고리별 기본 체류시간(분) — 저장 시 최소 입력, 여행 단계에서 보강 (기획안 4장)
export const DEFAULT_STAY_MIN: Record<Category, number> = {
  관광: 90,
  음식점: 60,
  카페: 45,
  쇼핑: 60,
  숙소: 30,
  교통: 20,
  기타: 60,
};

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function fmtTime(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseTime(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function tripDays(trip: Trip): number {
  const s = new Date(trip.startDate + 'T00:00:00');
  const e = new Date(trip.endDate + 'T00:00:00');
  return Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000) + 1);
}

export function tripDate(trip: Trip, day: number): string {
  const d = new Date(trip.startDate + 'T00:00:00');
  d.setDate(d.getDate() + day);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function dateLabel(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  const w = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  return `${d.getMonth() + 1}/${d.getDate()}(${w})`;
}

// 'YYYY-MM-DDTHH:mm' → '9/1(화)' 형태의 날짜 부분만
export function dateLabelFromIso(isoDateTime: string): string {
  return dateLabel(isoDateTime.slice(0, 10));
}

// 'YYYY-MM-DDTHH:mm' → '15:00'
export function timeLabelFromIso(isoDateTime: string): string {
  const t = isoDateTime.slice(11, 16);
  return t || '';
}
