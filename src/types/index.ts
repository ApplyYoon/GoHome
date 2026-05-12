export interface Place {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export type TransitMode = 'subway' | 'bus' | 'walk' | 'taxi';

export interface RouteSegment {
  mode: TransitMode;
  lineName: string;
  from: string;
  to: string;
  duration: number;
  stopCount: number;
  lastDeparture: string | null;
}

export interface SegmentCoords {
  mode: TransitMode;
  lineName: string;
  points: { lat: number; lng: number }[];
}

export interface Route {
  id: string;
  segments: RouteSegment[];
  coords: SegmentCoords[];
  totalDuration: number;
  bottleneck: RouteSegment | null;
  effectiveLastDeparture: string | null;
}

export interface StoredRoute {
  id: string;
  fromName: string;
  toName: string;
  timestamp: string;
  routes: Route[];
}
