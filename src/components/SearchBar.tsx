import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Loader2, MapPin, Search, Waves, X } from 'lucide-react';
import type {
  MunicipioRecord,
  QuebradaIndexTuple,
  SearchSuggestion,
  StreamCollection,
  SubzoneCollection,
} from '../types/watershed';
import {
  findSubzoneAtPoint,
  getDisplayAhName,
  getFeatureInteriorPoint,
  getGeometryBounds,
  getProp,
  getStreamName,
  normalizeText,
} from '../utils/geo';
import {
  loadIndiceQuebradas,
  loadMunicipiosColombia,
  searchColombianPlaces,
} from '../services/watershedData';

interface SearchBarProps {
  subzones: SubzoneCollection | null;
  mainRivers: StreamCollection | null;
  onSelectSuggestion: (suggestion: SearchSuggestion) => void;
}

export function SearchBar({ subzones, mainRivers, onSelectSuggestion }: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [municipios, setMunicipios] = useState<MunicipioRecord[]>([]);
  const [quebradasIndex, setQuebradasIndex] = useState<QuebradaIndexTuple[]>([]);
  const [loadingIndex, setLoadingIndex] = useState(false);
  const [remoteResults, setRemoteResults] = useState<SearchSuggestion[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const preloadedRef = useRef(false);

  const ensureIndexesLoaded = () => {
    if (preloadedRef.current) return;
    preloadedRef.current = true;
    setLoadingIndex(true);
    Promise.all([loadMunicipiosColombia(), loadIndiceQuebradas()])
      .then(([mpios, qIdx]) => {
        setMunicipios(mpios);
        setQuebradasIndex(qIdx);
      })
      .finally(() => setLoadingIndex(false));
  };

  // Gently preload static R2 indexes shortly after mount so first keystroke is instant
  useEffect(() => {
    const timer = window.setTimeout(() => {
      ensureIndexesLoaded();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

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

  // Layer 1 & Layer 2: Instant search over DIVIPOLA municipalities, subzones, major rivers & global quebradas
  const localResults = useMemo<SearchSuggestion[]>(() => {
    const q = normalizeText(query);
    if (q.length < 2) return [];

    // 1. Municipalities (DANE DIVIPOLA 1,122 records)
    const mpioExact: SearchSuggestion[] = [];
    const mpioPrefix: SearchSuggestion[] = [];
    const mpioPartial: SearchSuggestion[] = [];

    for (const m of municipios) {
      const normName = normalizeText(m.n);
      const normDept = normalizeText(m.d);
      if (normName === q) {
        mpioExact.push({
          id: `mpio-${m.c}`,
          label: m.n,
          sublabel: `${m.d} · ${m.t ?? 'Municipio'} (DIVIPOLA ${m.c})`,
          kind: 'municipio',
          point: [m.lng, m.lat],
          zoom: 11.8,
        });
      } else if (normName.startsWith(q)) {
        mpioPrefix.push({
          id: `mpio-${m.c}`,
          label: m.n,
          sublabel: `${m.d} · ${m.t ?? 'Municipio'} (DIVIPOLA ${m.c})`,
          kind: 'municipio',
          point: [m.lng, m.lat],
          zoom: 11.8,
        });
      } else if (normName.includes(q) || `${normName} ${normDept}`.includes(q)) {
        mpioPartial.push({
          id: `mpio-${m.c}`,
          label: m.n,
          sublabel: `${m.d} · ${m.t ?? 'Municipio'} (DIVIPOLA ${m.c})`,
          kind: 'municipio',
          point: [m.lng, m.lat],
          zoom: 11.8,
        });
      }
    }
    const mpioMatches = [...mpioExact, ...mpioPrefix, ...mpioPartial].slice(0, 4);

    // 2. Subzonas Hidrográficas (319 IDEAM basins)
    const szhMatches: SearchSuggestion[] = [];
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
          szhMatches.push({
            id: `szh-${codSzh}`,
            label: nomSzh,
            sublabel: `Subzona ${codSzh} · ${getDisplayAhName(nomAh)}`,
            kind: 'cuenca',
            point: getFeatureInteriorPoint(f),
            codSzh,
          });
        }
        if (szhMatches.length >= 3) break;
      }
    }

    // 3. Major rivers
    const riverMatches: SearchSuggestion[] = [];
    for (const r of riverIndex) {
      if (normalizeText(r.name).includes(q)) {
        riverMatches.push({
          id: `rio-${normalizeText(r.name)}`,
          label: r.name,
          sublabel: 'Río principal · Red hidrográfica',
          kind: 'rio',
          point: r.point,
          zoom: 11.5,
        });
      }
      if (riverMatches.length >= 2) break;
    }

    // 4. Local quebradas & caños index (59,344 streams across Colombia)
    const quebradaMatches: SearchSuggestion[] = [];
    if (q.length >= 3 && quebradasIndex.length > 0) {
      const qExact: QuebradaIndexTuple[] = [];
      const qStarts: QuebradaIndexTuple[] = [];
      const qContains: QuebradaIndexTuple[] = [];

      for (const item of quebradasIndex) {
        const normStream = normalizeText(item[0]);
        const stripped = normStream.replace(/^(quebrada|cano|arroyo|rio|brazo|zanjon)\s+/i, '');
        if (normStream === q || stripped === q) {
          qExact.push(item);
        } else if (normStream.startsWith(q) || stripped.startsWith(q)) {
          qStarts.push(item);
        } else if (normStream.includes(q)) {
          qContains.push(item);
        }
        if (qExact.length >= 4) break;
      }

      const candidates = [...qExact, ...qStarts, ...qContains].slice(0, 4);
      for (const [name, lng, lat] of candidates) {
        const parentSzh = findSubzoneAtPoint(subzones, lng, lat);
        const parentName = parentSzh ? getProp(parentSzh.properties, 'nom_szh') : null;
        const parentCode = parentSzh
          ? getProp(parentSzh.properties, 'cod_szh').replace(/\.0$/, '')
          : undefined;
        quebradaMatches.push({
          id: `qbd-${normalizeText(name)}-${lng.toFixed(3)}-${lat.toFixed(3)}`,
          label: name,
          sublabel: parentName
            ? `Quebrada / cauce · Subzona ${parentName}`
            : `Quebrada / cauce · ${lat.toFixed(2)}° N, ${Math.abs(lng).toFixed(2)}° O`,
          kind: 'quebrada',
          point: [lng, lat],
          codSzh: parentCode,
          zoom: 13.5,
        });
      }
    }

    return [...mpioMatches, ...szhMatches, ...riverMatches, ...quebradaMatches];
  }, [query, municipios, subzones, riverIndex, quebradasIndex]);

  // Layer 3: Debounced Photon geocoding for veredas, barrios, corregimientos & rural landmarks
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
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const combined = useMemo(() => {
    const seenLabels = new Set<string>();
    const merged: SearchSuggestion[] = [];
    for (const item of [...localResults, ...remoteResults]) {
      const key = `${item.kind === 'municipio' || item.kind === 'lugar' ? 'place' : item.kind}|${normalizeText(item.label)}|${item.point[0].toFixed(2)}|${item.point[1].toFixed(2)}`;
      if (seenLabels.has(key)) continue;
      seenLabels.add(key);
      merged.push(item);
      if (merged.length >= 9) break;
    }
    return merged;
  }, [localResults, remoteResults]);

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
            ensureIndexesLoaded();
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => {
            ensureIndexesLoaded();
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
          placeholder="Buscar municipio, quebrada, río o cuenca…"
          aria-label="Buscar municipio, quebrada, río o cuenca en Colombia"
          className="h-10 w-full rounded-lg border border-[#DCDFD8] bg-white/95 pl-10 pr-9 text-sm text-[#1C1E1D] shadow-sm placeholder:text-[#78807B] backdrop-blur-sm transition-colors focus:border-[#4F6648] focus:outline-none focus:ring-2 focus:ring-[#4F6648]/20"
        />
        {searchingRemote || loadingIndex ? (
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
          {combined.length === 0 && !searchingRemote && !loadingIndex ? (
            <div className="px-4 py-3 text-xs text-[#6A716C]">
              Sin resultados para “{query.trim()}”. Prueba con un municipio, quebrada o río.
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
                    {item.kind === 'municipio' ? (
                      <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4F6045]" aria-hidden="true" />
                    ) : item.kind === 'lugar' ? (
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
