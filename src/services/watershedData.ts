import type {
  SearchSuggestion,
  StreamCollection,
  SubzoneCollection,
} from '../types/watershed';
import { fixMojibake } from '../utils/geo';

export const BASE_R2 = 'https://pub-1abdd15afd85479caca305b2856ba585.r2.dev';

const URLS_CUENCAS = [
  `${BASE_R2}/cuencas-colombia.geojson.json`,
  `${BASE_R2}/cuencas-colombia.geojson`,
];

const URLS_RIOS = [
  `${BASE_R2}/rios-principales-colombia.geojson.json`,
  `${BASE_R2}/rios-principales-colombia.geojson`,
];

const quebradasCache = new Map<string, StreamCollection | null>();

function sanitizeProperties<T extends Record<string, unknown>>(props: T | undefined): T {
  if (!props || typeof props !== 'object') return {} as T;
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(props)) {
    out[key] = typeof val === 'string' ? fixMojibake(val) : val;
  }
  return out as T;
}

async function fetchFirstAvailable<T>(urls: string[]): Promise<T> {
  let lastError: unknown;
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return (await res.json()) as T;
      }
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error('No se pudieron cargar los datos cartográficos.');
}

export async function loadInitialCartography(): Promise<{
  subzones: SubzoneCollection;
  mainRivers: StreamCollection | null;
  descriptions: Record<string, string>;
}> {
  const [rawSubzones, rawRivers, rawDescriptions] = await Promise.all([
    fetchFirstAvailable<SubzoneCollection>(URLS_CUENCAS),
    fetchFirstAvailable<StreamCollection>(URLS_RIOS).catch(() => null),
    fetch(`${BASE_R2}/descripciones-cuencas.json`)
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : {}))
      .catch(() => ({} as Record<string, string>)),
  ]);

  const cleanSubzones: SubzoneCollection = {
    type: 'FeatureCollection',
    features: (rawSubzones.features ?? [])
      .filter((f) => Boolean(f?.geometry))
      .map((f, idx) => ({
        ...f,
        id: idx + 1,
        properties: sanitizeProperties(f.properties),
      })),
  };

  const cleanRivers: StreamCollection | null = rawRivers
    ? {
        type: 'FeatureCollection',
        features: (rawRivers.features ?? [])
          .filter((f) => Boolean(f?.geometry))
          .map((f, idx) => ({
            ...f,
            id: idx + 1,
            properties: sanitizeProperties(f.properties),
          })),
      }
    : null;

  const cleanDescriptions: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawDescriptions ?? {})) {
    cleanDescriptions[k] = typeof v === 'string' ? fixMojibake(v) : String(v ?? '');
  }

  return {
    subzones: cleanSubzones,
    mainRivers: cleanRivers,
    descriptions: cleanDescriptions,
  };
}

export async function fetchQuebradasForSubzone(codSzh: string): Promise<StreamCollection | null> {
  const code = String(codSzh).trim().replace(/\.0$/, '');
  if (!code || code === 'Sin dato') return null;

  if (quebradasCache.has(code)) {
    return quebradasCache.get(code) ?? null;
  }

  try {
    const res = await fetch(`${BASE_R2}/quebradas/${encodeURIComponent(code)}.json`);
    if (!res.ok) {
      quebradasCache.set(code, null);
      return null;
    }
    const raw = (await res.json()) as StreamCollection;
    const clean: StreamCollection = {
      type: 'FeatureCollection',
      features: (raw.features ?? [])
        .filter((f) => Boolean(f?.geometry))
        .map((f) => ({
          ...f,
          properties: sanitizeProperties(f.properties),
        })),
    };
    quebradasCache.set(code, clean);
    return clean;
  } catch {
    quebradasCache.set(code, null);
    return null;
  }
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    city?: string;
    state?: string;
    county?: string;
    countrycode?: string;
    osm_value?: string;
  };
}

export async function searchColombianPlaces(
  query: string,
  signal?: AbortSignal,
): Promise<SearchSuggestion[]> {
  const q = query.trim();
  if (q.length < 3) return [];

  const params = new URLSearchParams({
    q,
    lang: 'es',
    limit: '6',
    bbox: '-81.8,-4.3,-66.7,14.6',
  });

  try {
    const res = await fetch(`https://photon.komoot.io/api/?${params.toString()}`, { signal });
    if (!res.ok) return [];
    const data = (await res.json()) as { features?: PhotonFeature[] };
    const seen = new Set<string>();
    const results: SearchSuggestion[] = [];

    for (const f of data.features ?? []) {
      const coords = f.geometry?.coordinates;
      const p = f.properties;
      if (!coords || !p?.name) continue;
      if (p.countrycode && p.countrycode.toUpperCase() !== 'CO') continue;

      const subParts = [p.city, p.county, p.state].filter(
        (v): v is string => Boolean(v && v.toLowerCase() !== p.name?.toLowerCase()),
      );
      const sublabel = subParts.slice(0, 2).join(', ') || 'Colombia';
      const dedupeKey = `${p.name.toLowerCase()}|${sublabel.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      results.push({
        id: `place-${coords[0].toFixed(4)}-${coords[1].toFixed(4)}-${p.name}`,
        label: p.name,
        sublabel,
        kind: 'lugar',
        point: [coords[0], coords[1]],
      });
    }
    return results.slice(0, 5);
  } catch {
    return [];
  }
}
