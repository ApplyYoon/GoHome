import type { Place, StoredRoute } from '../types';

const KEY = 'makchasafer';

interface Storage {
  savedPlaces: Place[];
  recentRoutes: StoredRoute[];
}

function load(): Storage {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : { savedPlaces: [], recentRoutes: [] };
  } catch {
    return { savedPlaces: [], recentRoutes: [] };
  }
}

function persist(data: Storage) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function getSavedPlaces(): Place[] {
  return load().savedPlaces;
}

export function savePlace(place: Place) {
  const data = load();
  const idx = data.savedPlaces.findIndex((p) => p.id === place.id);
  if (idx >= 0) data.savedPlaces[idx] = place;
  else data.savedPlaces.push(place);
  persist(data);
}

export function deletePlace(id: string) {
  const data = load();
  data.savedPlaces = data.savedPlaces.filter((p) => p.id !== id);
  persist(data);
}

export function getRecentRoutes(): StoredRoute[] {
  return load().recentRoutes.slice(0, 10);
}

export function saveRoute(route: StoredRoute) {
  const data = load();
  data.recentRoutes = [route, ...data.recentRoutes.filter((r) => r.id !== route.id)].slice(0, 20);
  persist(data);
}
