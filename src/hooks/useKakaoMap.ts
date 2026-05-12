import { useCallback, useEffect, useRef, useState } from 'react';
import type { Place, Route, TransitMode } from '../types';
import { getPlaceCache, setPlaceCache } from '../utils/cache';

const KAKAO_KEY = import.meta.env.VITE_KAKAO_MAP_API_KEY as string | undefined;

const SUBWAY_COLOR: Record<string, string> = {
  '1호선': '#0052A4', '2호선': '#00A84D', '3호선': '#EF7C1C', '4호선': '#00A5DE',
  '5호선': '#996CAC', '6호선': '#CD7C2F', '7호선': '#747F00', '8호선': '#E6186C',
  '9호선': '#BDB092', '분당선': '#F5A200', '신분당선': '#D4003B',
  '경의중앙선': '#77C4A3', '공항철도': '#0065B3',
};

const MODE_COLOR: Record<TransitMode, string> = {
  subway: '#2563EB',
  bus: '#16A34A',
  walk: '#9CA3AF',
  taxi: '#D97706',
};

function segmentColor(mode: TransitMode, lineName: string): string {
  if (mode === 'subway') return SUBWAY_COLOR[lineName] ?? MODE_COLOR.subway;
  return MODE_COLOR[mode];
}

export function useKakaoMap(containerRef: React.RefObject<HTMLDivElement | null>) {
  const mapRef = useRef<kakao.maps.Map | null>(null);
  const overlaysRef = useRef<(kakao.maps.Marker | kakao.maps.Polyline)[]>([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!KAKAO_KEY || !containerRef.current) return;
    let cancelled = false;

    function init() {
      if (cancelled || !containerRef.current) return;
      const center = new kakao.maps.LatLng(37.5665, 126.978);
      mapRef.current = new kakao.maps.Map(containerRef.current, { center, level: 8 });
      setIsReady(true);
    }

    if (window.kakao) {
      window.kakao.maps.load(init);
      return () => { cancelled = true; };
    }

    const script = document.createElement('script');
    script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_KEY}&autoload=false&libraries=services`;
    script.onload = () => { if (!cancelled) kakao.maps.load(init); };
    document.head.appendChild(script);

    return () => {
      cancelled = true;
      if (document.head.contains(script)) document.head.removeChild(script);
    };
  }, [containerRef]);

  const clearOverlays = useCallback(() => {
    overlaysRef.current.forEach((o) => o.setMap(null));
    overlaysRef.current = [];
  }, []);

  const showRoute = useCallback(
    (origin: Place, destination: Place, route: Route) => {
      if (!mapRef.current || !isReady) return;
      clearOverlays();

      const bounds = new kakao.maps.LatLngBounds();

      // Origin / destination markers
      const originLatLng = new kakao.maps.LatLng(origin.lat, origin.lng);
      const destLatLng = new kakao.maps.LatLng(destination.lat, destination.lng);
      bounds.extend(originLatLng);
      bounds.extend(destLatLng);

      overlaysRef.current.push(new kakao.maps.Marker({ position: originLatLng, map: mapRef.current }));
      overlaysRef.current.push(new kakao.maps.Marker({ position: destLatLng, map: mapRef.current }));

      // Draw each segment as a colored polyline
      for (const seg of route.coords) {
        if (seg.points.length < 2) continue;

        const path = seg.points.map((p) => {
          const ll = new kakao.maps.LatLng(p.lat, p.lng);
          bounds.extend(ll);
          return ll;
        });

        const color = segmentColor(seg.mode, seg.lineName);
        const polyline = new kakao.maps.Polyline({
          path,
          strokeWeight: seg.mode === 'walk' ? 3 : 5,
          strokeColor: color,
          strokeOpacity: seg.mode === 'walk' ? 0.5 : 0.9,
          strokeStyle: seg.mode === 'walk' ? 'dot' : 'solid',
        });
        polyline.setMap(mapRef.current);
        overlaysRef.current.push(polyline);
      }

      mapRef.current.setBounds(bounds, 80, 80, 80, 80);
    },
    [isReady, clearOverlays]
  );

  const searchPlaces = useCallback(
    (keyword: string): Promise<Place[]> => {
      return new Promise((resolve) => {
        const cached = getPlaceCache<Place[]>(keyword);
        if (cached) { resolve(cached); return; }

        if (!isReady || !window.kakao) { resolve(mockSearch(keyword)); return; }

        const ps = new kakao.maps.services.Places();
        ps.keywordSearch(keyword, (data, status) => {
          if (status !== kakao.maps.services.Status.OK) { resolve(mockSearch(keyword)); return; }
          const places = data.slice(0, 5).map((item) => ({
            id: item.id,
            name: item.place_name,
            address: item.road_address_name || item.address_name,
            lat: parseFloat(item.y),
            lng: parseFloat(item.x),
          }));
          setPlaceCache(keyword, places);
          resolve(places);
        });
      });
    },
    [isReady]
  );

  return { isReady: !!KAKAO_KEY && isReady, showRoute, searchPlaces };
}

function mockSearch(keyword: string): Place[] {
  return [
    { id: 'mock-1', name: `${keyword} (강남구)`, address: '서울 강남구', lat: 37.4979, lng: 127.0276 },
    { id: 'mock-2', name: `${keyword} (마포구)`, address: '서울 마포구', lat: 37.5563, lng: 126.9225 },
    { id: 'mock-3', name: `${keyword} (송파구)`, address: '서울 송파구', lat: 37.5134, lng: 127.1001 },
  ];
}
