import type {
  MunicipioRecord,
  PomcaBySzhMap,
  PomcaCuencaItem,
  QuebradaIndexTuple,
  RiverProfile,
  RiverProfilesMap,
  SearchSuggestion,
  StreamCollection,
  SubzoneCollection,
} from '../types/watershed';
import { fixMojibake, normalizeText } from '../utils/geo';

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
let municipiosPromise: Promise<MunicipioRecord[]> | null = null;
let indiceQuebradasPromise: Promise<QuebradaIndexTuple[]> | null = null;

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

function sanitizePomcaItem(item: PomcaCuencaItem): PomcaCuencaItem {
  return {
    ...item,
    codigo: fixMojibake(String(item.codigo ?? '')),
    nombre: fixMojibake(String(item.nombre ?? '')),
    fase: fixMojibake(String(item.fase ?? '')),
    resolucion: item.resolucion ? fixMojibake(item.resolucion) : undefined,
    autoridadLider: item.autoridadLider ? fixMojibake(item.autoridadLider) : undefined,
    comisionConjunta: item.comisionConjunta ? fixMojibake(item.comisionConjunta) : undefined,
    departamentos: item.departamentos ? fixMojibake(item.departamentos) : undefined,
    municipios: item.municipios?.map((m) => fixMojibake(m)),
    microcuencas: item.microcuencas?.map((m) => fixMojibake(m)),
    nota: item.nota ? fixMojibake(item.nota) : undefined,
    observacion: item.observacion ? fixMojibake(item.observacion) : undefined,
  };
}

function sanitizeRiverProfile(profile: RiverProfile): RiverProfile {
  const lenKm = Number(profile.longitudKm);
  return {
    ...profile,
    rioPrincipal: fixMojibake(profile.rioPrincipal),
    nacimiento: fixMojibake(profile.nacimiento),
    desembocadura: fixMojibake(profile.desembocadura),
    longitudKm: Number.isFinite(lenKm) && lenKm > 0 ? Math.round(lenKm) : undefined,
  };
}

export async function loadInitialCartography(): Promise<{
  subzones: SubzoneCollection;
  mainRivers: StreamCollection | null;
  descriptions: Record<string, string>;
  pomcaMap: PomcaBySzhMap;
  riverProfiles: RiverProfilesMap;
}> {
  const [rawSubzones, rawRivers, rawDescriptions, rawPomca, rawProfiles] = await Promise.all([
    fetchFirstAvailable<SubzoneCollection>(URLS_CUENCAS),
    fetchFirstAvailable<StreamCollection>(URLS_RIOS).catch(() => null),
    fetch(`${BASE_R2}/descripciones-cuencas.json`)
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : {}))
      .catch(() => ({} as Record<string, string>)),
    fetch(`${BASE_R2}/pomca-cuencas.json`)
      .then((r) => (r.ok ? (r.json() as Promise<PomcaBySzhMap>) : {}))
      .catch(() => ({} as PomcaBySzhMap)),
    fetch(`${BASE_R2}/perfiles-rios.json`)
      .then((r) => (r.ok ? (r.json() as Promise<RiverProfilesMap>) : {}))
      .catch(() => ({} as RiverProfilesMap)),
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

  const cleanPomca: PomcaBySzhMap = {};
  for (const [k, v] of Object.entries(rawPomca ?? {})) {
    if (v && Array.isArray(v.cuencas)) {
      cleanPomca[k] = {
        cuencas: v.cuencas.map(sanitizePomcaItem),
      };
    }
  }

  const cleanProfiles: RiverProfilesMap = {};
  for (const [k, v] of Object.entries(rawProfiles ?? {})) {
    if (v && typeof v.rioPrincipal === 'string') {
      cleanProfiles[k] = sanitizeRiverProfile(v);
    }
  }

  return {
    subzones: cleanSubzones,
    mainRivers: cleanRivers,
    descriptions: cleanDescriptions,
    pomcaMap: cleanPomca,
    riverProfiles: cleanProfiles,
  };
}

export function loadMunicipiosColombia(): Promise<MunicipioRecord[]> {
  if (municipiosPromise) return municipiosPromise;

  municipiosPromise = fetch(`${BASE_R2}/municipios-colombia.json`)
    .then(async (res) => {
      if (!res.ok) return [];
      const raw = (await res.json()) as MunicipioRecord[];
      if (!Array.isArray(raw)) return [];
      return raw
        .filter((m) => m && typeof m.n === 'string' && Number.isFinite(m.lng) && Number.isFinite(m.lat))
        .map((m) => ({
          ...m,
          n: fixMojibake(m.n),
          d: fixMojibake(m.d),
          t: m.t ? fixMojibake(m.t) : undefined,
        }));
    })
    .catch(() => {
      municipiosPromise = null;
      return [];
    });

  return municipiosPromise;
}

export function loadIndiceQuebradas(): Promise<QuebradaIndexTuple[]> {
  if (indiceQuebradasPromise) return indiceQuebradasPromise;

  indiceQuebradasPromise = fetch(`${BASE_R2}/indice-quebradas.json`)
    .then(async (res) => {
      if (!res.ok) return [];
      const raw = (await res.json()) as QuebradaIndexTuple[];
      if (!Array.isArray(raw)) return [];
      const cleaned: QuebradaIndexTuple[] = [];
      for (const item of raw) {
        if (!Array.isArray(item) || item.length < 3) continue;
        const name = fixMojibake(String(item[0] ?? '')).trim();
        const norm = normalizeText(name);
        if (!name || norm === 'null' || norm === '<null>' || norm === 'sin dato') continue;
        const lng = Number(item[1]);
        const lat = Number(item[2]);
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
        cleaned.push([name, lng, lat]);
      }
      return cleaned;
    })
    .catch(() => {
      indiceQuebradasPromise = null;
      return [];
    });

  return indiceQuebradasPromise;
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
    osm_key?: string;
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
    limit: '8',
    bbox: '-81.8,-4.3,-66.7,14.6',
  });

  try {
    const res = await fetch(`https://photon.komoot.io/api/?${params.toString()}`, { signal });
    if (!res.ok) return [];
    const data = (await res.json()) as { features?: PhotonFeature[] };
    const seen = new Set<string>();
    const scored: Array<{ score: number; item: SearchSuggestion }> = [];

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

      const isSettlement =
        p.osm_key === 'place' ||
        p.osm_key === 'boundary' ||
        ['town', 'village', 'hamlet', 'suburb', 'neighbourhood', 'locality', 'city'].includes(
          String(p.osm_value ?? ''),
        );
      const score = isSettlement ? 2 : 1;

      scored.push({
        score,
        item: {
          id: `place-${coords[0].toFixed(4)}-${coords[1].toFixed(4)}-${p.name}`,
          label: p.name,
          sublabel: `${sublabel} · Sitio o vereda`,
          kind: 'lugar',
          point: [coords[0], coords[1]],
          zoom: 13.0,
        },
      });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 4).map((s) => s.item);
  } catch {
    return [];
  }
}
