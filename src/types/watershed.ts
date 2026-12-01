export type Position = [number, number];

export interface PolygonGeometry {
  type: 'Polygon';
  coordinates: Position[][];
}

export interface MultiPolygonGeometry {
  type: 'MultiPolygon';
  coordinates: Position[][][];
}

export interface LineStringGeometry {
  type: 'LineString';
  coordinates: Position[];
}

export interface MultiLineStringGeometry {
  type: 'MultiLineString';
  coordinates: Position[][];
}

export interface PointGeometry {
  type: 'Point';
  coordinates: Position;
}

export type AnyGeometry =
  | PolygonGeometry
  | MultiPolygonGeometry
  | LineStringGeometry
  | MultiLineStringGeometry
  | PointGeometry;

export interface SubzoneProperties {
  cod_ah?: string | number;
  nom_ah?: string;
  cod_zh?: string | number;
  nom_zh?: string;
  cod_szh?: string | number;
  nom_szh?: string;
  area_ha?: string | number;
  shape_area?: string | number;
  shape_length?: string | number;
  [key: string]: unknown;
}

export interface SubzoneFeature {
  type: 'Feature';
  id?: string | number;
  properties: SubzoneProperties;
  geometry: PolygonGeometry | MultiPolygonGeometry;
}

export interface SubzoneCollection {
  type: 'FeatureCollection';
  features: SubzoneFeature[];
}

export interface StreamProperties {
  NOMBRE_GEO?: string;
  cod_szh?: string | number;
  [key: string]: unknown;
}

export interface StreamFeature {
  type: 'Feature';
  id?: string | number;
  properties: StreamProperties;
  geometry: AnyGeometry;
}

export interface StreamCollection {
  type: 'FeatureCollection';
  features: StreamFeature[];
}

export interface NearbyStream {
  id: string;
  nombre: string;
  tipo: 'quebrada' | 'rio';
  distanciaMetros: number;
  puntoCercano: Position;
  feature: StreamFeature;
}

export interface HydrologicalAnalysis {
  caucesOrdenados: NearbyStream[];
  totalNombradosSubzona: number;
  enRadio1Km: NearbyStream[];
  enRadio5Km: NearbyStream[];
}

export interface SelectedWatershedState {
  point: Position; // [lng, lat]
  origin: 'clic' | 'gps' | 'busqueda' | 'enlace' | 'arrastre' | 'ejemplo';
  placeLabel?: string;
  subzone: SubzoneFeature;
  codSzh: string;
  nomSzh: string;
  codZh: string;
  nomZh: string;
  codAh: string;
  nomAh: string;
  areaKm2: number;
  elevationMeters: number | null;
  loadingElevation: boolean;
  loadingQuebradas: boolean;
  quebradas: StreamCollection | null;
  analysis: HydrologicalAnalysis;
  highlightedStreamId: string | null;
}

export interface MacroBasinSummary {
  nomAh: string;
  subzoneCount: number;
  areaKm2: number;
  color: string;
  bounds: [[number, number], [number, number]];
}

export interface SearchSuggestion {
  id: string;
  label: string;
  sublabel: string;
  kind: 'cuenca' | 'rio' | 'lugar';
  point: Position;
  codSzh?: string;
}
