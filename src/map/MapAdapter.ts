// 지도 제공자 계층 분리 (기획안 20장: 플랫폼 종속 대응)
// 앱은 이 인터페이스만 사용한다. 현재 구현은 Leaflet+OSM이며,
// Google Maps로 교체할 때 GoogleMapAdapter만 추가하면 된다.

export interface MapPin {
  id: string;
  lat: number;
  lng: number;
  color: string;
  label: string;
  emphasized: boolean; // '꼭 가기' 강조
  selected: boolean; // 여행 후보로 선택됨
}

export interface MapAdapter {
  mount(el: HTMLElement, center: { lat: number; lng: number }, zoom: number): void;
  unmount(): void;
  setPins(pins: MapPin[]): void;
  fitPins(): void;
  panTo(lat: number, lng: number): void;
  onPinClick(cb: (id: string) => void): void;
  onMapClick(cb: (lat: number, lng: number) => void): void;
  drawRoute(points: { lat: number; lng: number }[]): void;
  clearRoute(): void;
}
