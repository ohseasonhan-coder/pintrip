# 핀트립 (PinTrip)

장소 라이브러리 기반 여행 루트 플래너 — 기획안 `여행_장소_루트_플래너_앱_종합기획안` 의 MVP 구현.

> 가고 싶은 곳을 평소에 나라·도시별로 축적하고, 여행할 때 필요한 장소만 골라 지도에서 확인한 뒤 추천 루트를 받아 직접 편집한다.

## 실행

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 타입체크 + 프로덕션 빌드
```

## 구현 범위 (P0 + P1 일부)

기획안 18.1의 우선순위를 따라 "없으면 제품 가치가 성립하지 않는" 핵심에 집중했다.

| 등급 | 기능 | 상태 |
| --- | --- | --- |
| P0 | 통합 장소 입력(검색 자동완성·지도 탭·직접 입력) | ✅ |
| P0 | 국가·도시·카테고리·우선순위·상태 필터 (목록·지도 일관 적용) | ✅ |
| P0 | 장소 목록 + 지도(핀·카테고리 색상·꼭 가기 강조) | ✅ |
| P0 | 여행 후보 선택 (원본 복사 없이 관계로 연결) | ✅ |
| P0 | 날짜별 추천 루트 초안 (클러스터링 + 최근접 이웃) | ✅ |
| P0 | 드래그/버튼 순서 변경, 잠금, 이동시간 즉시 재계산 | ✅ |
| P0 | 추천 원본으로 되돌리기, 부분 재최적화(잠금 유지) | ✅ |
| P1 | 일정 확정 뷰, 예약시간·예약번호·메모 | ✅ |
| P1 | 바우처 첨부(이미지·PDF), 일정 연결, 오늘 사용 우선 노출 | ✅ |
| P1 | 과밀·여유 일정 경고 | ✅ |

## 설계 결정

- **장소 우선**: `Place`(원본) ← `TripPlace`(여행 후보 관계) ← `ItineraryItem`(일정 항목) ← `Voucher`.
  후보 해제·일정 제외 시에도 원본 장소는 라이브러리에 남는다 (기획안 7.4, 12.3).
- **추천은 초안**: 자동 계산 결과는 항상 사용자가 수정·잠금·되돌리기 가능. 잠긴 항목은 재최적화에서 자리를 유지한다 (기획안 9.5).
- **지도 제공자 계층 분리**: 앱은 `MapAdapter` 인터페이스만 사용한다. 타일 소스는 `map/tileSource.ts`에서 결정 — 키가 없으면 무료 OSM, `VITE_MAPTILER_KEY`가 있으면 MapTiler(한글 라벨). Google로 교체할 때 `GoogleMapAdapter`만 추가하면 된다 (기획안 20장).
- **경로 제공자 계층 분리**: 이동시간/경로는 `route/RouteProvider.ts` 인터페이스로 분리. 기본은 직선거리 추정(무료), `VITE_ORS_KEY`가 있으면 OpenRouteService(실제 도로 경로)로 자동 전환, 추후 `route/providers.ts`에 Google Routes 제공자만 추가하면 된다. 스케줄러는 생성 시 매트릭스를 캐시에 채운 뒤 동기적으로 읽는다.

### 외부 제공자 연결 (선택 — 모두 무료 티어, 카드 불필요)

`.env.example`를 `.env`로 복사해 키를 채우면 자동 전환된다. 배포 시에는 Vercel 환경변수에 등록.

| 기능 | 무료 대안 | 환경변수 |
| --- | --- | --- |
| 한글 지도 라벨 | [MapTiler](https://www.maptiler.com/) | `VITE_MAPTILER_KEY` |
| 실제 이동시간·경로 | [OpenRouteService](https://openrouteservice.org/) | `VITE_ORS_KEY` |
| (추후) 전체 전환 | Google Maps (카드 필요) | `VITE_GOOGLE_MAPS_KEY` |
- **날짜별 배분**: 지리적 균등 분산(하루 1곳 문제)이 아니라, 좌표가 있는 장소를 최근접 이웃으로 하나의 동선으로 잇고 하루 `perDay`개씩 잘라 배치한다 → 하루가 한 지역으로 묶인다. `perDay`는 여행 페이스(여유롭게/보통/알차게)와 하루 가용시간에서 계산하며, 시간이 부족하면 우선순위 높은 곳부터 담고 나머지는 미배치 후보로 남긴다(`lib/route.ts`).
- **식사·요약**: 각 날짜의 점심·저녁 시간대에 식사 블록을 자동 삽입하고(근처에 식당/카페가 있으면 생략), 하루 요약(장소 수·시작–종료·이동시간)을 보여준다.
- **이동시간 근사**: 하버사인 직선거리 × 우회계수 1.3 기반 추정(`lib/geo.ts`). 추후 Google Routes API(Route Matrix)로 교체하는 지점을 함수 경계로 격리했다.
- **로컬 저장**: 모든 데이터는 `localStorage`(`pintrip-v1`). 서버·계정 없이 흐름 검증에 집중. 바우처 파일은 2MB 이하 base64.

## 폴더 구조

```
src/
  types.ts              데이터 모델·상수·시간 유틸
  store.tsx             전역 상태 + 액션 (Context)
  seed.ts               도쿄/오사카/파리 예시 장소 21곳
  lib/
    geo.ts              거리·이동시간·클러스터링·최근접이웃
    route.ts            추천 루트 생성·재계산·재최적화·경고
  map/
    MapAdapter.ts       지도 인터페이스 (교체 지점)
    LeafletAdapter.ts   Leaflet+OSM 구현
  components/           MapView · FilterBar · PlaceForm
  screens/              Places · Map · Trips · Itinerary · Vouchers
```

## 다음 단계 (기획안 21.1)

1. Google Maps API 키 발급 후 `GoogleMapAdapter` + Places Autocomplete/Routes 연동
2. 서버·인증 도입, 동행자 협업(초대·투표·변경 기록)
3. 오프라인 저장, 알림, 주변 검색('이 지역 검색')
4. API 호출량·사용자당 비용 대시보드
