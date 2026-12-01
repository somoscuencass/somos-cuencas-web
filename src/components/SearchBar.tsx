import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, MapPin, Search, Waves, X } from 'lucide-react';
import type { SearchSuggestion, StreamCollection, SubzoneCollection } from '../types/watershed';
import {
  getDisplayAhName,
  getFeatureInteriorPoint,
  getGeometryBounds,
  getProp,
  getStreamName,
  normalizeText,
} from '../utils/geo';
import { searchColombianPlaces } from '../services/watershedData';

interface SearchBarProps {
  subzones: SubzoneCollection | null;
  mainRivers: StreamCollection | null;
  onSelectSuggestion: (suggestion: SearchSuggestion) => void;
}

export function SearchBar({ subzones, mainRivers, onSelectSuggestion }: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [remoteResults, setRemoteResults] = useState<SearchSuggestion[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  // Deduplicated index of major rivers for instant search
  const riverIndex = useMemo(() => {
    if (!mainRivers?.features) return [];
    const byKey = new Map<string, { name: string; point: [number, number]; span: number }>();
    for (const f of mainRivers.features) {
      const name = getStreamName(f.properties);
      if (name === 'Cauce sin nombre oficial') continue;
      const b = getGeometryBounds(f.geometry);
      if (!b) continue;
      const span = Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]);
      const key = normalizeText(name);
      const prev = byKey.get(key);
      if (!prev || span > prev.span) {
        byKey.set(key, {
          name,
          point: [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2],
          span,
        });
      }
    }
    return Array.from(byKey.values());
  }, [mainRivers]);

  // Instant local search over subzones & main rivers
  const localResults = useMemo<SearchSuggestion[]>(() => {
    const q = normalizeText(query);
    if (q.length < 2) return [];

    const results: SearchSuggestion[] = [];

    if (subzones?.features) {
      for (const f of subzones.features) {
        const nomSzh = getProp(f.properties, 'nom_szh');
        const nomZh = getProp(f.properties, 'nom_zh');
        const nomAh = getProp(f.properties, 'nom_ah');
        const codSzh = getProp(f.properties, 'cod_szh').replace(/\.0$/, '');
        if (
          normalizeText(nomSzh).includes(q) ||
          normalizeText(nomZh).includes(q) ||
          codSzh === q
        ) {
          results.push({
            id: `szh-${codSzh}`,
            label: nomSzh,
            sublabel: `Subzona ${codSzh} · ${getDisplayAhName(nomAh)}`,
            kind: 'cuenca',
            point: getFeatureInteriorPoint(f),
            codSzh,
          });
        }
        if (results.length >= 5) break;
      }
    }

    const riverMatches: SearchSuggestion[] = [];
    for (const r of riverIndex) {
      if (normalizeText(r.name).includes(q)) {
        riverMatches.push({
          id: `rio-${normalizeText(r.name)}`,
          label: r.name,
          sublabel: 'Río principal · Red hidrográfica',
          kind: 'rio',
          point: r.point,
        });
      }
      if (riverMatches.length >= 3) break;
    }

    return [...results, ...riverMatches];
  }, [query, subzones, riverIndex]);

  // Debounced geocoding for municipalities, veredas, and neighborhoods in Colombia
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setRemoteResults([]);
      setSearchingRemote(false);
      return;
    }

    const controller = new AbortController();
    setSearchingRemote(true);
    const timer = window.setTimeout(async () => {
      const places = await searchColombianPlaces(trimmed, controller.signal);
      if (!controller.signal.aborted) {
        setRemoteResults(places);
        setSearchingRemote(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const combined = useMemo(() => {
    return [...remoteResults, ...localResults].slice(0, 8);
  }, [remoteResults, localResults]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handlePick = (item: SearchSuggestion) => {
    setQuery(item.label);
    setOpen(false);
    setActiveIndex(-1);
    onSelectSuggestion(item);
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#6A716C]"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => {
            if (query.trim().length >= 2) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (!open || combined.length === 0) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex((prev) => (prev + 1) % combined.length);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((prev) => (prev <= 0 ? combined.length - 1 : prev - 1));
            } else if (e.key === 'Enter' && activeIndex >= 0) {
              e.preventDefault();
              handlePick(combined[activeIndex]);
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          placeholder="Buscar municipio, cuenca o río en Colombia…"
          aria-label="Buscar municipio, cuenca o río en Colombia"
          className="h-10 w-full rounded-lg border border-[#DCDFD8] bg-white/95 pl-10 pr-9 text-sm text-[#1C1E1D] shadow-sm placeholder:text-[#78807B] backdrop-blur-sm transition-colors focus:border-[#4F6648] focus:outline-none focus:ring-2 focus:ring-[#4F6648]/20"
        />
        {searchingRemote ? (
          <Loader2
            className="absolute right-3 h-4 w-4 animate-spin text-[#4F6648]"
            aria-hidden="true"
          />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setRemoteResults([]);
              setOpen(false);
            }}
            aria-label="Limpiar búsqueda"
            className="absolute right-2.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[#6A716C] hover:text-[#1C1E1D]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {open && query.trim().length >= 2 && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-11 z-50 max-h-80 overflow-y-auto rounded-lg border border-[#DCDFD8] bg-white shadow-lg editorial-scroll"
        >
          {combined.length === 0 && !searchingRemote ? (
            <div className="px-4 py-3 text-xs text-[#6A716C]">
              Sin resultados para “{query.trim()}”. Prueba con un municipio o nombre de río.
            </div>
          ) : (
            <ul className="divide-y divide-[#ECEEE9]">
              {combined.map((item, idx) => (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    onClick={() => handlePick(item)}
                    className={`flex w-full cursor-pointer items-start gap-3 px-3.5 py-2.5 text-left transition-colors ${
                      idx === activeIndex ? 'bg-[#F1F4EE]' : 'hover:bg-[#F8F9F6]'
                    }`}
                  >
                    {item.kind === 'lugar' ? (
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#9E6630]" aria-hidden="true" />
                    ) : (
                      <Waves className="mt-0.5 h-4 w-4 shrink-0 text-[#1F6A87]" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-[#1C1E1D]">
                        {item.label}
                      </div>
                      <div className="truncate text-xs text-[#646B66]">
                        {item.sublabel}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
