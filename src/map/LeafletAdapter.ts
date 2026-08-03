import L from 'leaflet';
import type { MapAdapter, MapPin } from './MapAdapter';
import { getTileSource } from './tileSource';

export class LeafletAdapter implements MapAdapter {
  private map: L.Map | null = null;
  private markers: L.Layer[] = [];
  private routeLine: L.Polyline | null = null;
  private pinClickCb: ((id: string) => void) | null = null;
  private mapClickCb: ((lat: number, lng: number) => void) | null = null;
  private lastPins: MapPin[] = [];

  mount(el: HTMLElement, center: { lat: number; lng: number }, zoom: number): void {
    this.map = L.map(el, { zoomControl: false }).setView([center.lat, center.lng], zoom);
    L.control.zoom({ position: 'bottomright' }).addTo(this.map);
    const tiles = getTileSource();
    L.tileLayer(tiles.url, { maxZoom: tiles.maxZoom, attribution: tiles.attribution }).addTo(this.map);
    this.map.on('click', (e: L.LeafletMouseEvent) => {
      this.mapClickCb?.(e.latlng.lat, e.latlng.lng);
    });
  }

  unmount(): void {
    this.map?.remove();
    this.map = null;
    this.markers = [];
    this.routeLine = null;
  }

  setPins(pins: MapPin[]): void {
    if (!this.map) return;
    this.markers.forEach((m) => m.remove());
    this.markers = [];
    this.lastPins = pins;
    pins.forEach((pin) => {
      const radius = pin.emphasized ? 11 : 8;
      const marker = L.circleMarker([pin.lat, pin.lng], {
        radius,
        color: pin.selected ? '#111' : '#fff',
        weight: pin.selected ? 3 : 2,
        fillColor: pin.color,
        fillOpacity: 0.95,
      }).addTo(this.map!);
      marker.bindTooltip(pin.label, { direction: 'top', offset: [0, -radius] });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        this.pinClickCb?.(pin.id);
      });
      this.markers.push(marker);
    });
  }

  fitPins(): void {
    if (!this.map || this.lastPins.length === 0) return;
    const bounds = L.latLngBounds(this.lastPins.map((p) => [p.lat, p.lng] as [number, number]));
    this.map.fitBounds(bounds.pad(0.2), { maxZoom: 15 });
  }

  panTo(lat: number, lng: number): void {
    this.map?.panTo([lat, lng]);
  }

  onPinClick(cb: (id: string) => void): void {
    this.pinClickCb = cb;
  }

  onMapClick(cb: (lat: number, lng: number) => void): void {
    this.mapClickCb = cb;
  }

  drawRoute(points: { lat: number; lng: number }[]): void {
    if (!this.map) return;
    this.clearRoute();
    if (points.length < 2) return;
    this.routeLine = L.polyline(
      points.map((p) => [p.lat, p.lng] as [number, number]),
      { color: '#1e6fff', weight: 3, dashArray: '6 8', opacity: 0.8 },
    ).addTo(this.map);
  }

  clearRoute(): void {
    this.routeLine?.remove();
    this.routeLine = null;
  }
}
