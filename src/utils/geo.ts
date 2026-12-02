import type {
  AnyGeometry,
  HydrologicalAnalysis,
  MacroBasinSummary,
  NearbyStream,
  PolygonGeometry,
  Position,
  StreamCollection,
  StreamFeature,
  SubzoneCollection,
  SubzoneFeature,
} from '../types/watershed';

export const COLOMBIA_CONTINENTAL_BOUNDS: [[number, number], [number, number]] = [
  [-79.2, -4.35],
  [-66.7, 12.6],
];

export const MACRO_BASIN_COLORS: Record<string, string> = {
  Caribe: '#2B7A9B',
  'Magdalena Cauca': '#647759',
  Orinoco: '#A67542',
  Amazonas: '#4B7B5B',
  Pacifico: '#3D6B82',
  Pacífico: '#3D6B82',
};

export function fixMojibake(input: string): string {
  if (!input) return input;
  if (!/[ÃÂâ]/.test(input)) return input;
  try {
    const bytes = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const code = input.charCodeAt(i);
      if (code > 255) return input;
      bytes[i] = code;
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return input
      .replace(/Ã¡/g, 'á')
      .replace(/Ã©/g, 'é')
      .replace(/Ã­/g, 'í')
      .replace(/Ã³/g, 'ó')
      .replace(/Ãº/g, 'ú')
      .replace(/Ã±/g, 'ñ')
      .replace(/Ã‘/g, 'Ñ')
      .replace(/Ã/g, 'Á')
      .replace(/Ã‰/g, 'É')
      .replace(/Ã/g, 'Í')
      .replace(/Ã“/g, 'Ó')
      .replace(/Ãš/g, 'Ú')
      .replace(/Ã¼/g, 'ü')
      .replace(/Ãœ/g, 'Ü');
  }
}

export function normalizeText(txt: unknown): string {
  return fixMojibake(String(txt ?? ''))
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function getProp(props: Record<string, unknown> | undefined, key: string): string {
  if (!props) return 'Sin dato';
  const val = props[key] ?? props[key.toUpperCase()] ?? props[key.toLowerCase()];
  if (val === undefined || val === null) return 'Sin dato';
  const clean = fixMojibake(String(val)).trim();
  return clean !== '' ? clean : 'Sin dato';
}

export function getStreamName(props: Record<string, unknown> | undefined): string {
  if (!props) return 'Cauce sin nombre oficial';
  const candidates = [
    'NOMBRE_GEO',
    'nombre_geo',
    'NOMBRE',
    'nombre',
    'NOM_GEO',
    'NOM_C_AGUA',
    'NOM_DREN',
    'NOMBRE_GEOGRAFICO',
    'NAME',
    'name',
  ];
  for (const key of candidates) {
    const val = props[key];
    if (val !== undefined && val !== null) {
      const clean = fixMojibake(String(val)).trim();
      if (clean && !['null', '<null>', 'sin dato'].includes(clean.toLowerCase())) {
        return clean;
      }
    }
  }
  for (const key of Object.keys(props)) {
    const upper = key.toUpperCase();
    if (upper.includes('NOM') || upper.includes('NAME')) {
      const val = props[key];
      if (typeof val === 'string') {
        const clean = fixMojibake(val).trim();
        if (clean && !['null', '<null>', 'sin dato'].includes(clean.toLowerCase()) && !/^\d+$/.test(clean)) {
          return clean;
        }
      }
    }
  }
  return 'Cauce sin nombre oficial';
}

export function formatDistance(meters: number): string {
  if (meters < 15) return 'sobre el cauce';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2).replace('.', ',')} km`;
}

export function formatAreaKm2(areaKm2: number): string {
  if (!Number.isFinite(areaKm2) || areaKm2 <= 0) return '—';
  if (areaKm2 >= 1000) {
    return `${Math.round(areaKm2).toLocaleString('es-CO')} km²`;
  }
  return `${areaKm2.toFixed(1).replace('.', ',')} km²`;
}

export function formatCoords(point: Position): string {
  const [lng, lat] = point;
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'O';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}

export function getDisplayAhName(nomAh: string): string {
  const norm = normalizeText(nomAh);
  if (norm === 'pacifico') return 'Pacífico';
  if (norm === 'magdalena cauca' || norm === 'magdalena-cauca') return 'Magdalena–Cauca';
  return fixMojibake(nomAh);
}

export function getMacroBasinCode(nomAh: string, rawCodAh?: string): string {
  const cleaned = (rawCodAh ?? '').replace(/\.0$/, '').trim();
  if (/^[1-5]$/.test(cleaned)) return cleaned;
  const norm = normalizeText(nomAh);
  if (norm === 'caribe') return '1';
  if (norm === 'magdalena cauca' || norm === 'magdalena-cauca') return '2';
  if (norm === 'orinoco') return '3';
  if (norm === 'amazonas') return '4';
  if (norm === 'pacifico') return '5';
  return cleaned || '—';
}

export function pointInRing(lng: number, lat: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function pointInPolygonGeometry(lng: number, lat: number, geometry: AnyGeometry | undefined): boolean {
  if (!geometry) return false;
  if (geometry.type === 'Polygon') {
    if (!pointInRing(lng, lat, geometry.coordinates[0])) return false;
    for (let i = 1; i < geometry.coordinates.length; i++) {
      if (pointInRing(lng, lat, geometry.coordinates[i])) return false;
    }
    return true;
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some((poly) => {
      if (!pointInRing(lng, lat, poly[0])) return false;
      for (let i = 1; i < poly.length; i++) {
        if (pointInRing(lng, lat, poly[i])) return false;
      }
      return true;
    });
  }
  return false;
}

export function getGeometryBounds(geometry: AnyGeometry | undefined): [[number, number], [number, number]] | null {
  if (!geometry) return null;
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  const visit = (coords: unknown): void => {
    if (!Array.isArray(coords) || coords.length === 0) return;
    if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      const lng = coords[0];
      const lat = coords[1];
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      return;
    }
    for (let i = 0; i < coords.length; i++) {
      visit(coords[i]);
    }
  };

  visit(geometry.coordinates);
  if (!Number.isFinite(minLng)) return null;
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

export function getCollectionBounds(features: Array<{ geometry?: AnyGeometry }>): [[number, number], [number, number]] | null {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  for (const f of features) {
    const b = getGeometryBounds(f.geometry);
    if (!b) continue;
    if (b[0][0] < minLng) minLng = b[0][0];
    if (b[0][1] < minLat) minLat = b[0][1];
    if (b[1][0] > maxLng) maxLng = b[1][0];
    if (b[1][1] > maxLat) maxLat = b[1][1];
  }

  if (!Number.isFinite(minLng)) return null;
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

export function getFeatureInteriorPoint(feature: SubzoneFeature): Position {
  const bounds = getGeometryBounds(feature.geometry);
  if (!bounds) return [-74.1, 4.6];
  const center: Position = [(bounds[0][0] + bounds[1][0]) / 2, (bounds[0][1] + bounds[1][1]) / 2];
  if (pointInPolygonGeometry(center[0], center[1], feature.geometry)) {
    return center;
  }

  // Fallback: sample a 7x7 grid within bounds to guarantee an interior point
  const [minLng, minLat] = bounds[0];
  const [maxLng, maxLat] = bounds[1];
  for (let row = 1; row <= 6; row++) {
    for (let col = 1; col <= 6; col++) {
      const lng = minLng + ((maxLng - minLng) * col) / 7;
      const lat = minLat + ((maxLat - minLat) * row) / 7;
      if (pointInPolygonGeometry(lng, lat, feature.geometry)) {
        return [lng, lat];
      }
    }
  }
  return center;
}

export function findSubzoneAtPoint(
  collection: SubzoneCollection | null,
  lng: number,
  lat: number,
): SubzoneFeature | null {
  if (!collection) return null;
  for (const feature of collection.features) {
    if (pointInPolygonGeometry(lng, lat, feature.geometry)) {
      return feature;
    }
  }
  return null;
}

export function getSubzoneAreaKm2(feature: SubzoneFeature): number {
  const rawHa = Number(feature.properties?.area_ha);
  if (Number.isFinite(rawHa) && rawHa > 0) {
    return rawHa / 100;
  }
  const rawSqm = Number(feature.properties?.shape_area);
  if (Number.isFinite(rawSqm) && rawSqm > 0) {
    return rawSqm / 1_000_000;
  }
  return 0;
}

function nearestPointOnSegment(
  lng: number,
  lat: number,
  lng1: number,
  lat1: number,
  lng2: number,
  lat2: number,
): { distance: number; point: Position } {
  const rad = Math.PI / 180;
  const kx = 111320 * Math.cos(lat * rad);
  const ky = 110540;
  const px = lng * kx;
  const py = lat * ky;
  const ax = lng1 * kx;
  const ay = lat1 * ky;
  const bx = lng2 * kx;
  const by = lat2 * ky;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return {
    distance: Math.hypot(px - cx, py - cy),
    point: [lng1 + t * (lng2 - lng1), lat1 + t * (lat2 - lat1)],
  };
}

export function nearestPointOnGeometry(
  lng: number,
  lat: number,
  geometry: AnyGeometry | undefined,
): { distance: number; point: Position } | null {
  if (!geometry) return null;

  if ((geometry.type === 'Polygon' || geometry.type === 'MultiPolygon') && pointInPolygonGeometry(lng, lat, geometry)) {
    return { distance: 0, point: [lng, lat] };
  }

  let bestDistance = Infinity;
  let bestPoint: Position = [lng, lat];

  const scanCoords = (coords: Position[]): void => {
    for (let i = 0; i < coords.length - 1; i++) {
      const res = nearestPointOnSegment(
        lng,
        lat,
        coords[i][0],
        coords[i][1],
        coords[i + 1][0],
        coords[i + 1][1],
      );
      if (res.distance < bestDistance) {
        bestDistance = res.distance;
        bestPoint = res.point;
      }
    }
  };

  if (geometry.type === 'LineString') {
    scanCoords(geometry.coordinates);
  } else if (geometry.type === 'MultiLineString') {
    for (const line of geometry.coordinates) scanCoords(line);
  } else if (geometry.type === 'Polygon') {
    for (const ring of geometry.coordinates) scanCoords(ring);
  } else if (geometry.type === 'MultiPolygon') {
    for (const poly of geometry.coordinates) {
      for (const ring of poly) scanCoords(ring);
    }
  } else if (geometry.type === 'Point') {
    const res = nearestPointOnSegment(lng, lat, geometry.coordinates[0], geometry.coordinates[1], geometry.coordinates[0], geometry.coordinates[1]);
    bestDistance = res.distance;
    bestPoint = geometry.coordinates;
  }

  if (!Number.isFinite(bestDistance)) return null;
  return { distance: bestDistance, point: bestPoint };
}

function boundsIntersect(
  a: [[number, number], [number, number]],
  b: [[number, number], [number, number]],
  pad = 0.08,
): boolean {
  return !(
    a[1][0] + pad < b[0][0] ||
    a[0][0] - pad > b[1][0] ||
    a[1][1] + pad < b[0][1] ||
    a[0][1] - pad > b[1][1]
  );
}

export function analyzeLocalHydrography(
  point: Position,
  subzone: SubzoneFeature,
  quebradas: StreamCollection | null,
  mainRivers: StreamCollection | null,
): HydrologicalAnalysis {
  const [lng, lat] = point;
  const byName = new Map<string, NearbyStream>();

  const register = (feature: StreamFeature, tipo: 'quebrada' | 'rio', index: number): void => {
    if (!feature.geometry) return;
    const res = nearestPointOnGeometry(lng, lat, feature.geometry);
    if (!res) return;
    const nombre = getStreamName(feature.properties);
    const key = nombre === 'Cauce sin nombre oficial' ? `sin-nombre-${tipo}-${index}` : normalizeText(nombre);
    const existing = byName.get(key);
    if (!existing || res.distance < existing.distanciaMetros) {
      byName.set(key, {
        id: `${tipo}-${key}`,
        nombre,
        tipo,
        distanciaMetros: res.distance,
        puntoCercano: res.point,
        feature,
      });
    }
  };

  if (quebradas?.features) {
    quebradas.features.forEach((f, idx) => register(f, 'quebrada', idx));
  }

  const subzoneBounds = getGeometryBounds(subzone.geometry);
  if (mainRivers?.features && subzoneBounds) {
    mainRivers.features.forEach((f, idx) => {
      const riverBounds = getGeometryBounds(f.geometry);
      if (riverBounds && boundsIntersect(subzoneBounds, riverBounds, 0.12)) {
        register(f, 'rio', idx);
      }
    });
  }

  const all = Array.from(byName.values()).sort((a, b) => a.distanciaMetros - b.distanciaMetros);
  const named = all.filter((c) => c.nombre !== 'Cauce sin nombre oficial');
  const finalList = named.length > 0 ? named : all;

  return {
    caucesOrdenados: finalList,
    totalNombradosSubzona: named.length,
    enRadio1Km: named.filter((c) => c.distanciaMetros <= 1000),
    enRadio5Km: named.filter((c) => c.distanciaMetros <= 5000),
  };
}

/**
 * Collects all fragmented geometry segments sharing the same river/stream name
 * across both local quebradas and main rivers (scoped to the subzone / parent Zona Hidrográfica)
 * so long rivers like Río Bogotá highlight end-to-end instead of a single segment.
 */
export function collectStreamCourseFeatures(
  targetStream: NearbyStream,
  subzone: SubzoneFeature,
  quebradas: StreamCollection | null,
  mainRivers: StreamCollection | null,
  allSubzones?: SubzoneCollection | null,
): StreamFeature[] {
  if (!targetStream?.feature) return [];
  if (targetStream.nombre === 'Cauce sin nombre oficial') {
    return [targetStream.feature];
  }

  const targetNorm = normalizeText(targetStream.nombre).replace(/\s+/g, ' ');
  const collected: StreamFeature[] = [];
  const seen = new Set<StreamFeature>();

  const pushUnique = (f: StreamFeature) => {
    if (!seen.has(f)) {
      seen.add(f);
      collected.push(f);
    }
  };

  // 1. All matching segments inside the active subzone's quebradas layer
  if (quebradas?.features) {
    for (const f of quebradas.features) {
      if (!f.geometry) continue;
      const fNorm = normalizeText(getStreamName(f.properties)).replace(/\s+/g, ' ');
      if (fNorm === targetNorm) {
        pushUnique(f);
      }
    }
  }

  // 2. Matching segments in mainRivers (if this river touches the active subzone)
  const subzoneBounds = getGeometryBounds(subzone.geometry);
  if (mainRivers?.features && subzoneBounds) {
    const matchesInSubzone =
      targetStream.tipo === 'rio' ||
      mainRivers.features.some((f) => {
        if (!f.geometry) return false;
        const fNorm = normalizeText(getStreamName(f.properties)).replace(/\s+/g, ' ');
        if (fNorm !== targetNorm) return false;
        const rb = getGeometryBounds(f.geometry);
        return Boolean(rb && boundsIntersect(subzoneBounds, rb, 0.06));
      });

    if (matchesInSubzone) {
      const nomZh = getProp(subzone.properties, 'nom_zh');
      let scopeBounds = subzoneBounds;
      if (allSubzones?.features && nomZh !== 'Sin dato') {
        const zhSubzones = allSubzones.features.filter(
          (s) => getProp(s.properties, 'nom_zh') === nomZh,
        );
        const zhBounds = getCollectionBounds(zhSubzones);
        if (zhBounds) scopeBounds = zhBounds;
      }

      for (const f of mainRivers.features) {
        if (!f.geometry) continue;
        const fNorm = normalizeText(getStreamName(f.properties)).replace(/\s+/g, ' ');
        if (fNorm !== targetNorm) continue;
        const rb = getGeometryBounds(f.geometry);
        if (rb && boundsIntersect(scopeBounds, rb, 0.08)) {
          pushUnique(f);
        }
      }
    }
  }

  if (collected.length === 0) {
    return [targetStream.feature];
  }
  return collected;
}

/**
 * Builds an inverse spotlight mask polygon (world exterior ring with the selected watershed as holes)
 * so everything outside the selected drainage area dims softly in MapLibre.
 */
export function buildInverseSpotlightMask(subzone: SubzoneFeature): {
  type: 'Feature';
  properties: Record<string, never>;
  geometry: PolygonGeometry;
} {
  const worldRing: Position[] = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ];

  const holes: Position[][] = [];
  if (subzone.geometry.type === 'Polygon') {
    if (subzone.geometry.coordinates[0]) {
      holes.push(subzone.geometry.coordinates[0]);
    }
  } else if (subzone.geometry.type === 'MultiPolygon') {
    for (const poly of subzone.geometry.coordinates) {
      if (poly[0]) holes.push(poly[0]);
    }
  }

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [worldRing, ...holes],
    },
  };
}

/**
 * Builds deduplicated label anchor points for main rivers (which are Polygons in IDEAM/R2)
 * so MapLibre can place crisp collision-free river names at multiple zoom levels.
 */
export function buildRiverLabelCollection(rivers: StreamCollection): {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: { nombre: string; rank: number };
    geometry: { type: 'Point'; coordinates: Position };
  }>;
} {
  const groups = new Map<
    string,
    Array<{ nombre: string; center: Position; span: number }>
  >();

  for (const f of rivers.features) {
    if (!f.geometry) continue;
    const nombre = getStreamName(f.properties);
    if (nombre === 'Cauce sin nombre oficial') continue;
    const bounds = getGeometryBounds(f.geometry);
    if (!bounds) continue;
    const span = Math.hypot(bounds[1][0] - bounds[0][0], bounds[1][1] - bounds[0][1]);
    const center: Position = [
      (bounds[0][0] + bounds[1][0]) / 2,
      (bounds[0][1] + bounds[1][1]) / 2,
    ];
    const key = normalizeText(nombre);
    const list = groups.get(key) ?? [];
    list.push({ nombre, center, span });
    groups.set(key, list);
  }

  const anchors: Array<{ nombre: string; center: Position; span: number }> = [];
  groups.forEach((items) => {
    items.sort((a, b) => b.span - a.span);
    const chosen: Array<{ nombre: string; center: Position; span: number }> = [];
    for (const item of items) {
      const tooClose = chosen.some(
        (prev) => Math.hypot(prev.center[0] - item.center[0], prev.center[1] - item.center[1]) < 0.75,
      );
      if (!tooClose) chosen.push(item);
      if (chosen.length >= 2) break;
    }
    anchors.push(...chosen);
  });

  anchors.sort((a, b) => b.span - a.span);

  return {
    type: 'FeatureCollection',
    features: anchors.map((item, idx) => ({
      type: 'Feature',
      properties: {
        nombre: item.nombre,
        rank: idx < 22 ? 1 : idx < 70 ? 2 : 3,
      },
      geometry: {
        type: 'Point',
        coordinates: item.center,
      },
    })),
  };
}

export function buildMacroBasinSummaries(subzones: SubzoneCollection): MacroBasinSummary[] {
  const byAh = new Map<
    string,
    {
      nomAh: string;
      count: number;
      areaKm2: number;
      features: SubzoneFeature[];
    }
  >();

  for (const f of subzones.features) {
    const rawAh = getProp(f.properties, 'nom_ah');
    if (rawAh === 'Sin dato') continue;
    const entry = byAh.get(rawAh) ?? {
      nomAh: rawAh,
      count: 0,
      areaKm2: 0,
      features: [],
    };
    entry.count += 1;
    entry.areaKm2 += getSubzoneAreaKm2(f);
    entry.features.push(f);
    byAh.set(rawAh, entry);
  }

  const result: MacroBasinSummary[] = [];
  byAh.forEach((entry) => {
    // Filter out insular Caribbean outliers when computing continental bounds for Caribe
    const continental =
      entry.nomAh === 'Caribe'
        ? entry.features.filter((f) => {
            const b = getGeometryBounds(f.geometry);
            return b ? b[0][0] > -78.5 : true;
          })
        : entry.features;

    const bounds = getCollectionBounds(continental.length > 0 ? continental : entry.features) ?? COLOMBIA_CONTINENTAL_BOUNDS;
    result.push({
      nomAh: entry.nomAh,
      subzoneCount: entry.count,
      areaKm2: entry.areaKm2,
      color: MACRO_BASIN_COLORS[entry.nomAh] ?? '#647759',
      bounds,
    });
  });

  return result.sort((a, b) => b.areaKm2 - a.areaKm2);
}

/**
 * Decodes real terrain elevation (m.s.n.m.) directly from AWS Mapzen Terrarium DEM tiles
 * without requiring any API key or backend.
 */
const demTileCache = new Map<string, Promise<ImageData | null>>();

function loadDemTileImageData(url: string): Promise<ImageData | null> {
  const cached = demTileCache.get(url);
  if (cached) return cached;

  const promise = new Promise<ImageData | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, 256, 256);
        resolve(ctx.getImageData(0, 0, 256, 256));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });

  demTileCache.set(url, promise);
  return promise;
}

export async function fetchElevationMeters(lng: number, lat: number): Promise<number | null> {
  const z = 11;
  const n = Math.pow(2, z);
  const latRad = (lat * Math.PI) / 180;
  const exactX = ((lng + 180) / 360) * n;
  const exactY = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

  const tileX = Math.floor(exactX);
  const tileY = Math.floor(exactY);
  const px = Math.min(255, Math.max(0, Math.floor((exactX - tileX) * 256)));
  const py = Math.min(255, Math.max(0, Math.floor((exactY - tileY) * 256)));

  const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${tileX}/${tileY}.png`;
  const imgData = await loadDemTileImageData(url);
  if (!imgData) return null;

  const idx = (py * 256 + px) * 4;
  const r = imgData.data[idx];
  const g = imgData.data[idx + 1];
  const b = imgData.data[idx + 2];
  const meters = r * 256 + g + b / 256 - 32768;
  if (!Number.isFinite(meters) || meters < -500 || meters > 6500) return null;
  return Math.max(0, Math.round(meters));
}

export function getAltitudinalFloor(meters: number | null): string | null {
  if (meters === null) return null;
  if (meters >= 3000) return 'Páramo / alta montaña';
  if (meters >= 2000) return 'Bosque altoandino';
  if (meters >= 1000) return 'Piso templado / andino';
  return 'Tierras bajas / cálido';
}

export function readUrlState(): { lat?: number; lng?: number; szh?: string } {
  try {
    const params = new URLSearchParams(window.location.search);
    const lat = params.get('lat');
    const lng = params.get('lng');
    const szh = params.get('szh') ?? undefined;
    const latNum = lat !== null ? Number(lat) : NaN;
    const lngNum = lng !== null ? Number(lng) : NaN;
    if (Number.isFinite(latNum) && Number.isFinite(lngNum)) {
      return { lat: latNum, lng: lngNum, szh };
    }
    return { szh };
  } catch {
    return {};
  }
}

export function updateUrlState(point: Position | null, codSzh?: string): string {
  try {
    const url = new URL(window.location.href);
    if (point && codSzh) {
      url.searchParams.set('lat', point[1].toFixed(5));
      url.searchParams.set('lng', point[0].toFixed(5));
      url.searchParams.set('szh', codSzh);
    } else {
      url.searchParams.delete('lat');
      url.searchParams.delete('lng');
      url.searchParams.delete('szh');
    }
    window.history.replaceState({}, '', url.toString());
    return url.toString();
  } catch {
    return window.location.href;
  }
}

/**
 * Builds deduplicated label anchor points at the midpoints of local quebradas
 * so MapLibre renders crisp labels even when IDEAM/IGAC geometries are fragmented into short segments.
 */
export function buildQuebradaLabelCollection(quebradas: StreamCollection): {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: { nombre: string; rank: number };
    geometry: { type: 'Point'; coordinates: Position };
  }>;
} {
  const groups = new Map<
    string,
    Array<{ nombre: string; center: Position; length: number }>
  >();

  const measureAndMidpoint = (coords: Position[]): { length: number; mid: Position | null } => {
    if (!coords || coords.length === 0) return { length: 0, mid: null };
    if (coords.length === 1) return { length: 0, mid: coords[0] };
    const segs: number[] = [];
    let total = 0;
    for (let i = 0; i < coords.length - 1; i++) {
      const [x1, y1] = coords[i];
      const [x2, y2] = coords[i + 1];
      const dx = (x2 - x1) * 111320 * Math.cos((((y1 + y2) * 0.5) * Math.PI) / 180);
      const dy = (y2 - y1) * 110540;
      const d = Math.hypot(dx, dy);
      segs.push(d);
      total += d;
    }
    if (total === 0) {
      return { length: 0, mid: coords[Math.floor(coords.length / 2)] };
    }
    const half = total * 0.5;
    let acc = 0;
    for (let i = 0; i < segs.length; i++) {
      const d = segs[i];
      if (acc + d >= half) {
        const t = d > 0 ? (half - acc) / d : 0;
        const [x1, y1] = coords[i];
        const [x2, y2] = coords[i + 1];
        return { length: total, mid: [x1 + t * (x2 - x1), y1 + t * (y2 - y1)] };
      }
      acc += d;
    }
    return { length: total, mid: coords[coords.length - 1] };
  };

  for (const f of quebradas.features ?? []) {
    if (!f.geometry) continue;
    const nombre = getStreamName(f.properties);
    if (nombre === 'Cauce sin nombre oficial') continue;
    const key = normalizeText(nombre);

    const registerLine = (coords: Position[]) => {
      const { length, mid } = measureAndMidpoint(coords);
      if (!mid) return;
      const list = groups.get(key) ?? [];
      list.push({ nombre, center: mid, length });
      groups.set(key, list);
    };

    if (f.geometry.type === 'LineString') {
      registerLine(f.geometry.coordinates);
    } else if (f.geometry.type === 'MultiLineString') {
      for (const line of f.geometry.coordinates) {
        registerLine(line);
      }
    }
  }

  const anchors: Array<{ nombre: string; center: Position; length: number }> = [];
  groups.forEach((items) => {
    items.sort((a, b) => b.length - a.length);
    const chosen: Array<{ nombre: string; center: Position; length: number }> = [];
    for (const item of items) {
      const tooClose = chosen.some(
        (prev) => Math.hypot(prev.center[0] - item.center[0], prev.center[1] - item.center[1]) < 0.045,
      );
      if (!tooClose) chosen.push(item);
      if (chosen.length >= 3) break;
    }
    anchors.push(...chosen);
  });

  anchors.sort((a, b) => b.length - a.length);

  return {
    type: 'FeatureCollection',
    features: anchors.map((item, idx) => ({
      type: 'Feature',
      properties: {
        nombre: item.nombre,
        rank: idx < 18 ? 1 : idx < 45 ? 2 : 3,
      },
      geometry: {
        type: 'Point',
        coordinates: item.center,
      },
    })),
  };
}
