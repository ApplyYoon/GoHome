import { useEffect, useRef, useState } from 'react';
import type { Place } from '../types';

interface PlaceInputProps {
  label: string;
  value: Place | null;
  onChange: (place: Place) => void;
  searchPlaces: (keyword: string) => Promise<Place[]>;
}

function PlaceInput({ label, value, onChange, searchPlaces }: PlaceInputProps) {
  const [query, setQuery] = useState(value?.name ?? '');
  const [suggestions, setSuggestions] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setQuery(value?.name ?? ''); }, [value]);

  function handleChange(text: string) {
    setQuery(text);
    if (debounce.current) clearTimeout(debounce.current);
    if (text.length < 2) { setSuggestions([]); setOpen(false); return; }
    debounce.current = setTimeout(async () => {
      const results = await searchPlaces(text);
      setSuggestions(results);
      setOpen(true);
    }, 300);
  }

  function handleSelect(place: Place) {
    onChange(place);
    setQuery(place.name);
    setOpen(false);
  }

  return (
    <div className="place-input">
      <label className="input-label">{label}</label>
      <div className="input-wrap">
        <input
          type="text"
          value={query}
          placeholder={`${label} 검색`}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        {open && suggestions.length > 0 && (
          <ul className="suggestions">
            {suggestions.map((p) => (
              <li key={p.id} onMouseDown={() => handleSelect(p)}>
                <span className="sug-name">{p.name}</span>
                <span className="sug-addr">{p.address}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

interface Props {
  onSearch: (origin: Place, destination: Place) => void;
  searchPlaces: (keyword: string) => Promise<Place[]>;
}

export function SearchForm({ onSearch, searchPlaces }: Props) {
  const [origin, setOrigin] = useState<Place | null>(null);
  const [destination, setDestination] = useState<Place | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!origin || !destination) return;
    onSearch(origin, destination);
  }

  function swapPlaces() {
    setOrigin(destination);
    setDestination(origin);
  }

  return (
    <form className="search-form" onSubmit={handleSubmit}>
      <div className="place-fields">
        <PlaceInput label="출발지" value={origin} onChange={setOrigin} searchPlaces={searchPlaces} />
        <button type="button" className="swap-btn" onClick={swapPlaces} aria-label="출발지/목적지 교체">⇅</button>
        <PlaceInput label="목적지" value={destination} onChange={setDestination} searchPlaces={searchPlaces} />
      </div>
      <button type="submit" className="search-btn" disabled={!origin || !destination}>
        막차 확인
      </button>
    </form>
  );
}
