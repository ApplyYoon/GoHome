import type { Place, Route, RouteSegment, SegmentCoords, TransitMode } from '../types';
import { getRouteCache, pruneExpired, setRouteCache } from './cache';

const ODSAY_KEY = import.meta.env.VITE_ODSAY_API_KEY as string | undefined;

// Prune stale cache entries on module load
pruneExpired();

// ── Time utilities ────────────────────────────────────────────────────────────

export function parseTime(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function computeBottleneck(segments: RouteSegment[]): {
  bottleneck: RouteSegment | null;
  effectiveLastDeparture: string | null;
} {
  const timed = segments.filter((s) => s.lastDeparture !== null);
  if (timed.length === 0) return { bottleneck: null, effectiveLastDeparture: null };
  const earliest = timed.reduce((min, seg) =>
    parseTime(seg.lastDeparture!) < parseTime(min.lastDeparture!) ? seg : min
  );
  return { bottleneck: earliest, effectiveLastDeparture: earliest.lastDeparture };
}

export function isReachable(route: Route, departureTime: string): boolean {
  if (!route.effectiveLastDeparture) return true;
  return parseTime(departureTime) <= parseTime(route.effectiveLastDeparture);
}

// ── ODsay response types ──────────────────────────────────────────────────────

interface OdsayStation {
  x: number;
  y: number;
  stationName: string;
}

interface OdsayLane {
  name?: string;
  busNo?: string;
}

interface OdsaySubPath {
  trafficType: number; // 1=지하철 2=버스 3=도보
  sectionTime: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  lane?: OdsayLane[];
  passStopList?: { stations: OdsayStation[] };
}

interface OdsayPath {
  info: { totalTime: number };
  subPath: OdsaySubPath[];
}

// ── Parsing helpers ───────────────────────────────────────────────────────────

function mapMode(trafficType: number): TransitMode {
  if (trafficType === 1) return 'subway';
  if (trafficType === 2) return 'bus';
  return 'walk';
}

function getLineName(sub: OdsaySubPath): string {
  if (sub.trafficType === 3) return '도보';
  const lane = sub.lane?.[0];
  if (!lane) return '알 수 없음';
  if (sub.trafficType === 1) return lane.name ?? '지하철';
  return `버스 ${lane.busNo ?? lane.name ?? ''}`;
}

const SUBWAY_LAST: Record<string, string> = {
  '1호선': '23:40', '2호선': '00:05', '3호선': '23:47', '4호선': '23:50',
  '5호선': '00:00', '6호선': '23:55', '7호선': '00:03', '8호선': '23:41',
  '9호선': '23:37', '분당선': '23:50', '신분당선': '23:32', '경의중앙선': '23:04',
  '공항철도': '23:32', '우이신설선': '23:00', '서해선': '22:30',
};

function estimateLastDeparture(sub: OdsaySubPath): string | null {
  if (sub.trafficType === 3) return null;
  if (sub.trafficType === 1) {
    const name = sub.lane?.[0]?.name ?? '';
    return SUBWAY_LAST[name] ?? '23:40';
  }
  const busNo = sub.lane?.[0]?.busNo ?? '';
  if (/^[Nn]/.test(busNo)) return '01:00';
  return '23:00';
}

function extractCoords(sub: OdsaySubPath): SegmentCoords {
  const stations = sub.passStopList?.stations ?? [];
  let points: { lat: number; lng: number }[];

  if (stations.length >= 2) {
    points = stations.map((s) => ({ lat: s.y, lng: s.x }));
  } else {
    points = [
      { lat: sub.startY, lng: sub.startX },
      { lat: sub.endY, lng: sub.endX },
    ];
  }

  return { mode: mapMode(sub.trafficType), lineName: getLineName(sub), points };
}

// ── Main export ───────────────────────────────────────────────────────────────

export async function searchRoutes(origin: Place, destination: Place): Promise<Route[]> {
  if (!ODSAY_KEY) return getMockRoutes(origin, destination);

  const cached = getRouteCache<Route[]>(origin.id, destination.id);
  if (cached) return cached;

  const params = new URLSearchParams({
    SX: String(origin.lng),
    SY: String(origin.lat),
    EX: String(destination.lng),
    EY: String(destination.lat),
    apiKey: ODSAY_KEY,
  });

  let paths: OdsayPath[];
  try {
    const res = await fetch(`/odsay/v1/api/searchPubTransPathT?${params}`);
    const data = await res.json();
    if (!data.result?.path) return getMockRoutes(origin, destination);
    paths = data.result.path;
  } catch {
    return getMockRoutes(origin, destination);
  }

  const routes = paths.slice(0, 4).map((path, i) => {
    const segments: RouteSegment[] = path.subPath.map((sub) => ({
      mode: mapMode(sub.trafficType),
      lineName: getLineName(sub),
      from: sub.passStopList?.stations[0]?.stationName ?? '',
      to: sub.passStopList?.stations.at(-1)?.stationName ?? '',
      duration: sub.sectionTime,
      stopCount: Math.max(0, (sub.passStopList?.stations.length ?? 1) - 1),
      lastDeparture: estimateLastDeparture(sub),
    }));

    const coords: SegmentCoords[] = path.subPath.map(extractCoords);

    return {
      id: `route-${i}`,
      segments,
      coords,
      totalDuration: path.info.totalTime,
      ...computeBottleneck(segments),
    };
  });

  setRouteCache(origin.id, destination.id, routes);
  return routes;
}

// ── Fallback mock data ────────────────────────────────────────────────────────

function getMockRoutes(origin: Place, destination: Place): Route[] {
  const mid = { lat: (origin.lat + destination.lat) / 2, lng: (origin.lng + destination.lng) / 2 };

  const raw: Omit<Route, 'bottleneck' | 'effectiveLastDeparture'>[] = [
    {
      id: 'route-0',
      totalDuration: 42,
      coords: [
        { mode: 'subway', lineName: '2호선', points: [{ lat: origin.lat, lng: origin.lng }, mid, { lat: destination.lat, lng: destination.lng }] },
        { mode: 'bus', lineName: '버스 462', points: [mid, { lat: destination.lat, lng: destination.lng }] },
      ],
      segments: [
        { mode: 'subway', lineName: '2호선', from: origin.name, to: '강남역', duration: 20, stopCount: 5, lastDeparture: '00:05' },
        { mode: 'bus', lineName: '버스 462', from: '강남역', to: destination.name, duration: 22, stopCount: 8, lastDeparture: '23:10' },
      ],
    },
    {
      id: 'route-1',
      totalDuration: 55,
      coords: [
        { mode: 'subway', lineName: '3호선', points: [{ lat: origin.lat, lng: origin.lng }, { lat: mid.lat - 0.01, lng: mid.lng }] },
        { mode: 'subway', lineName: '2호선', points: [{ lat: mid.lat - 0.01, lng: mid.lng }, { lat: destination.lat, lng: destination.lng }] },
        { mode: 'walk', lineName: '도보', points: [{ lat: destination.lat, lng: destination.lng }, { lat: destination.lat, lng: destination.lng }] },
      ],
      segments: [
        { mode: 'subway', lineName: '3호선', from: origin.name, to: '교대역', duration: 15, stopCount: 3, lastDeparture: '23:47' },
        { mode: 'subway', lineName: '2호선', from: '교대역', to: '선릉역', duration: 18, stopCount: 4, lastDeparture: '00:05' },
        { mode: 'walk', lineName: '도보', from: '선릉역', to: destination.name, duration: 22, stopCount: 0, lastDeparture: null },
      ],
    },
    {
      id: 'route-2',
      totalDuration: 38,
      coords: [
        { mode: 'subway', lineName: '분당선', points: [{ lat: origin.lat, lng: origin.lng }, { lat: destination.lat, lng: destination.lng }] },
        { mode: 'bus', lineName: '버스 N37', points: [{ lat: destination.lat, lng: destination.lng }, { lat: destination.lat + 0.01, lng: destination.lng + 0.01 }] },
      ],
      segments: [
        { mode: 'subway', lineName: '분당선', from: origin.name, to: '미금역', duration: 25, stopCount: 6, lastDeparture: '23:50' },
        { mode: 'bus', lineName: '버스 N37', from: '미금역', to: destination.name, duration: 13, stopCount: 4, lastDeparture: '01:00' },
      ],
    },
  ];

  return raw.map((r) => ({ ...r, ...computeBottleneck(r.segments) }));
}
