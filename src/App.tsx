import { useRef, useState } from 'react';
import { RouteCard } from './components/RouteCard';
import { SearchForm } from './components/SearchForm';
import { useKakaoMap } from './hooks/useKakaoMap';
import type { Place, Route } from './types';
import { searchRoutes } from './utils/transit';
import './App.css';

interface LastSearch {
  origin: Place;
  destination: Place;
  departureTime: string;
}

export default function App() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const { searchPlaces, showRoute } = useKakaoMap(mapContainerRef);

  const [routes, setRoutes] = useState<Route[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastSearch, setLastSearch] = useState<LastSearch | null>(null);

  async function handleSearch(origin: Place, destination: Place) {
    const now = new Date();
    const departureTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    setLoading(true);
    setRoutes([]);
    setSelectedId(null);
    setLastSearch({ origin, destination, departureTime });

    try {
      const results = await searchRoutes(origin, destination);
      const sorted = [...results].sort((a, b) => {
        if (!a.effectiveLastDeparture) return 1;
        if (!b.effectiveLastDeparture) return -1;
        return b.effectiveLastDeparture.localeCompare(a.effectiveLastDeparture);
      });
      setRoutes(sorted);
    } finally {
      setLoading(false);
    }
  }

  function handleSelectRoute(route: Route) {
    setSelectedId(route.id);
    if (lastSearch) showRoute(lastSearch.origin, lastSearch.destination, route);
  }

  const hasApiKey = !!import.meta.env.VITE_KAKAO_MAP_API_KEY;

  return (
    <div className="layout">
      <aside className="sidebar">
        <header className="app-header">
          <h1>막차 세이퍼</h1>
          <p>막차 시간과 병목 구간을 자동으로 계산합니다</p>
        </header>

        <SearchForm onSearch={handleSearch} searchPlaces={searchPlaces} />

        {loading && (
          <div className="status-msg">
            <span className="spinner" />
            경로 검색 중...
          </div>
        )}

        {!loading && routes.length > 0 && lastSearch && (
          <section className="results">
            <h2 className="results-title">
              {lastSearch.origin.name} → {lastSearch.destination.name}
              <span className="dep-time">{lastSearch.departureTime} 출발 기준</span>
            </h2>
            {routes.map((route) => (
              <RouteCard
                key={route.id}
                route={route}
                departureTime={lastSearch.departureTime}
                isSelected={selectedId === route.id}
                onSelect={() => handleSelectRoute(route)}
              />
            ))}
          </section>
        )}
      </aside>

      <main className="map-area" ref={mapContainerRef}>
        {!hasApiKey && (
          <div className="map-empty">
            <p>지도를 사용하려면 Kakao Map API 키를 설정하세요</p>
            <code>.env.local 파일에 VITE_KAKAO_MAP_API_KEY=키값 추가</code>
          </div>
        )}
      </main>
    </div>
  );
}
