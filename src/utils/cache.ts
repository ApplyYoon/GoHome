const PREFIX = 'mcs:cache:';
const TTL_MS = 24 * 60 * 60 * 1000; // 24h

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

function readEntry<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const entry: CacheEntry<T> = JSON.parse(raw);
    if (Date.now() > entry.expiresAt) {
      localStorage.removeItem(PREFIX + key);
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

function writeEntry<T>(key: string, data: T): void {
  try {
    const entry: CacheEntry<T> = { data, expiresAt: Date.now() + TTL_MS };
    localStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    // LocalStorage full — prune and retry once
    pruneExpired();
    try {
      const entry: CacheEntry<T> = { data, expiresAt: Date.now() + TTL_MS };
      localStorage.setItem(PREFIX + key, JSON.stringify(entry));
    } catch { /* give up */ }
  }
}

export function pruneExpired(): void {
  const now = Date.now();
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (!key?.startsWith(PREFIX)) continue;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const entry: CacheEntry<unknown> = JSON.parse(raw);
      if (now > entry.expiresAt) localStorage.removeItem(key);
    } catch {
      localStorage.removeItem(key!);
    }
  }
}

// Route cache — keyed by Kakao place IDs to avoid coordinate rounding issues
export function getRouteCache<T>(originId: string, destId: string): T | null {
  return readEntry<T>(`route:${originId}:${destId}`);
}

export function setRouteCache<T>(originId: string, destId: string, data: T): void {
  writeEntry(`route:${originId}:${destId}`, data);
}

// In-memory cache for Kakao place search (session-only)
const placeMemCache = new Map<string, { data: unknown; expiresAt: number }>();
const PLACE_TTL_MS = 10 * 60 * 1000; // 10 min

export function getPlaceCache<T>(keyword: string): T | null {
  const entry = placeMemCache.get(keyword.toLowerCase());
  if (!entry || Date.now() > entry.expiresAt) return null;
  return entry.data as T;
}

export function setPlaceCache<T>(keyword: string, data: T): void {
  placeMemCache.set(keyword.toLowerCase(), { data, expiresAt: Date.now() + PLACE_TTL_MS });
}
