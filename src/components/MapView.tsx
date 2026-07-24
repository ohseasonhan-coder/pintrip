import { useEffect, useRef } from 'react';
import type { MapPin } from '../map/MapAdapter';
import { LeafletAdapter } from '../map/LeafletAdapter';

interface Props {
  pins: MapPin[];
  route?: { lat: number; lng: number }[];
  center?: { lat: number; lng: number };
  onPinClick?: (id: string) => void;
  onMapClick?: (lat: number, lng: number) => void;
  fitKey?: string; // 값이 바뀔 때만 fitBounds 실행
  className?: string;
}

export default function MapView({ pins, route, center, onPinClick, onMapClick, fitKey, className }: Props) {
  const elRef = useRef<HTMLDivElement>(null);
  const adapterRef = useRef<LeafletAdapter | null>(null);
  const pinCb = useRef(onPinClick);
  const mapCb = useRef(onMapClick);
  pinCb.current = onPinClick;
  mapCb.current = onMapClick;

  useEffect(() => {
    if (!elRef.current) return;
    const adapter = new LeafletAdapter();
    adapter.mount(elRef.current, center ?? { lat: 35.68, lng: 139.76 }, 12);
    adapter.onPinClick((id) => pinCb.current?.(id));
    adapter.onMapClick((lat, lng) => mapCb.current?.(lat, lng));
    adapterRef.current = adapter;
    return () => {
      adapter.unmount();
      adapterRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    adapterRef.current?.setPins(pins);
  }, [pins]);

  useEffect(() => {
    if (route && route.length > 1) adapterRef.current?.drawRoute(route);
    else adapterRef.current?.clearRoute();
  }, [route]);

  useEffect(() => {
    if (fitKey !== undefined) adapterRef.current?.fitPins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, pins.length]);

  return <div ref={elRef} className={className ?? 'map-fill'} />;
}
