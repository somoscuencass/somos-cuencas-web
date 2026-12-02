import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

maplibregl.setWorkerUrl(maplibreWorkerUrl);
import {
  Compass,
  Globe,
  Loader2,
  Maximize2,
  Minimize2,
  Mountain,
  AlertTriangle,
} from 'lucide-react';
import type {
  NearbyStream,
  Position,
  SearchSuggestion,
  SelectedWatershedState,
  StreamCollection,
  SubzoneCollection,
} from '../types/watershed';
import {
  COLOMBIA_CONTINENTAL_BOUNDS,
  MACRO_BASIN_COLORS,
  buildInverseSpotlightMask,
  buildQuebradaLabelCollection,
  buildRiverLabelCollection,
  collectStreamCourseFeatures,
  getGeometryBounds,
  getProp,
} from '../utils/geo';
import { SearchBar } from './SearchBar';

const BASEMAP_STYLE_URL = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';
const TERRARIUM_DEM_TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

type GeoJSONData = Parameters<maplibregl.GeoJSONSource['setData']>[0];

const EMPTY_FC: GeoJSONData = { type: 'FeatureCollection', features: [] };

export interface MapCameraCommand {
  id: number;
  type: 'fit-colombia' | 'fit-bounds' | 'fly-point';
  bounds?: [[number, number], [number, number]];
  point?: Position;
  zoom?: number;
}

interface WatershedMapProps {
  subzones: SubzoneCollection | null;
  mainRivers: StreamCollection | null;
  selection: SelectedWatershedState | null;
  activeMacroAh: string | null;
  showZhContext: boolean;
  isFullscreen: boolean;
  loadingInitial: boolean;
  cameraCommand: MapCameraCommand | null;
  showRelief?: boolean;
  is3D?: boolean;
  hideFloatingChrome?: boolean;
  onToggleFullscreen: () => void;
  onMapPointSelect: (point: Position, origin: 'clic' | 'arrastre', currentZoom?: number) => void;
  onSearchSelect: (suggestion: SearchSuggestion) => void;
  onResetColombia: () => void;
  panelPaddingRight?: number;
}

function checkWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}

function buildMarkerElement(): HTMLDivElement {
  const el = document.createElement('div');
  el.setAttribute('aria-label', 'Punto consultado (arrastrable)');
  el.style.width = '28px';
  el.style.height = '28px';
  el.style.cursor = 'grab';
  el.style.display = 'flex';
  el.style.alignItems = 'center';
  el.style.justifyContent = 'center';
  el.innerHTML = `
    <span style="
      width: 24px;
      height: 24px;
      border-radius: 999px;
      background: rgba(158, 102, 48, 0.22);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 8px rgba(28, 30, 29, 0.25);
    ">
      <span style="
        width: 13px;
        height: 13px;
        border-radius: 999px;
        background: #9E6630;
        border: 2.5px solid #FFFFFF;
        display: block;
      "></span>
    </span>
  `;
  return el;
}

export function WatershedMap({
  subzones,
  mainRivers,
  selection,
  activeMacroAh,
  showZhContext,
  isFullscreen,
  loadingInitial,
  cameraCommand,
  showRelief: controlledRelief,
  is3D: controlled3D,
  hideFloatingChrome = false,
  onToggleFullscreen,
  onMapPointSelect,
  onSearchSelect,
  onResetColombia,
  panelPaddingRight = 0,
}: WatershedMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const hoveredIdRef = useRef<string | number | null>(null);
  const onMapPointSelectRef = useRef(onMapPointSelect);
  onMapPointSelectRef.current = onMapPointSelect;

  const [webglOk] = useState<boolean>(() => checkWebGLSupport());
  const [styleReady, setStyleReady] = useState(false);
  const [internalRelief, setInternalRelief] = useState(true);
  const [internal3D, setInternal3D] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{ nomSzh: string; nomAh: string } | null>(null);

  const showRelief = controlledRelief ?? internalRelief;
  const is3D = controlled3D ?? internal3D;

  // Initialize MapLibre GL JS
  useEffect(() => {
    if (!webglOk || !containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: BASEMAP_STYLE_URL,
      bounds: COLOMBIA_CONTINENTAL_BOUNDS,
      fitBoundsOptions: { padding: { top: 44, bottom: 44, left: 44, right: 44 } },
      minZoom: 4,
      maxZoom: 17,
      maxPitch: 68,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-right');
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: 'IDEAM · IGAC · Terrarium DEM',
      }),
      'bottom-right',
    );

    map.on('style.load', () => {
      // Harmonize Carto Positron palette to Somos Cuencas archival editorial paper
      const layers = map.getStyle()?.layers ?? [];
      let firstSymbolLayerId: string | undefined;
      let firstWaterLayerId: string | undefined;

      for (const layer of layers) {
        if (!firstSymbolLayerId && layer.type === 'symbol') {
          firstSymbolLayerId = layer.id;
        }
        if (!firstWaterLayerId && layer.id.toLowerCase().includes('water')) {
          firstWaterLayerId = layer.id;
        }
        try {
          if (layer.type === 'background') {
            map.setPaintProperty(layer.id, 'background-color', '#F4F4EF');
          } else if (layer.id === 'water' && layer.type === 'fill') {
            map.setPaintProperty(layer.id, 'fill-color', '#DCE8EC');
          } else if (layer.id.includes('waterway') && layer.type === 'line') {
            map.setPaintProperty(layer.id, 'line-color', '#C3D7DF');
          }
        } catch {
          // Ignore incompatible layer properties
        }
      }

      // 1. Add Terrarium DEM sources (separate sources for hillshade and 3D terrain)
      map.addSource('dem-hillshade', {
        type: 'raster-dem',
        tiles: [TERRARIUM_DEM_TILES],
        tileSize: 256,
        maxzoom: 14,
        encoding: 'terrarium',
      });

      map.addSource('dem-terrain', {
        type: 'raster-dem',
        tiles: [TERRARIUM_DEM_TILES],
        tileSize: 256,
        maxzoom: 14,
        encoding: 'terrarium',
      });

      // Add subtle Swiss topographic hillshade beneath water & labels
      map.addLayer(
        {
          id: 'andina-hillshade',
          type: 'hillshade',
          source: 'dem-hillshade',
          paint: {
            'hillshade-illumination-direction': 315,
            'hillshade-exaggeration': 0.44,
            'hillshade-shadow-color': '#5C6659',
            'hillshade-highlight-color': '#FFFFFF',
            'hillshade-accent-color': '#7A8375',
          },
        },
        firstWaterLayerId ?? firstSymbolLayerId,
      );

      // 2. Cartographic data sources
      map.addSource('subzones', { type: 'geojson', data: EMPTY_FC });
      map.addSource('zh-context', { type: 'geojson', data: EMPTY_FC });
      map.addSource('main-rivers', { type: 'geojson', data: EMPTY_FC });
      map.addSource('river-labels', { type: 'geojson', data: EMPTY_FC });
      map.addSource('spotlight-mask', { type: 'geojson', data: EMPTY_FC });
      map.addSource('selected-subzone', { type: 'geojson', data: EMPTY_FC });
      map.addSource('quebradas', { type: 'geojson', data: EMPTY_FC });
      map.addSource('quebradas-point-labels', { type: 'geojson', data: EMPTY_FC });
      map.addSource('highlighted-stream', { type: 'geojson', data: EMPTY_FC });
      map.addSource('connector-line', { type: 'geojson', data: EMPTY_FC });

      // All polygon & river layers inserted BEFORE basemap city/place labels
      const beforeLabels = firstSymbolLayerId;

      // Subzones subtle fill (hover + optional macro-basin tinting)
      map.addLayer(
        {
          id: 'subzones-fill',
          type: 'fill',
          source: 'subzones',
          paint: {
            'fill-color': [
              'case',
              ['boolean', ['feature-state', 'hover'], false],
              '#647759',
              '#647759',
            ],
            'fill-opacity': [
              'case',
              ['boolean', ['feature-state', 'hover'], false],
              0.12,
              0,
            ],
          },
        },
        beforeLabels,
      );

      // Subzones whisper-thin hairline dividers (no spaghetti cobweb!)
      map.addLayer(
        {
          id: 'subzones-outline',
          type: 'line',
          source: 'subzones',
          paint: {
            'line-color': '#5F6C5D',
            'line-width': ['interpolate', ['linear'], ['zoom'], 4.5, 0.45, 8, 0.8, 12, 1.15],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 4.5, 0.24, 8, 0.36, 12, 0.45],
          },
        },
        beforeLabels,
      );

      // Main rivers (Polygon & Line waterbodies from IDEAM/R2 — deeper blue & thicker stroke)
      map.addLayer(
        {
          id: 'main-rivers-fill',
          type: 'fill',
          source: 'main-rivers',
          paint: {
            'fill-color': '#1B5872',
            'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4.5, 0.72, 8, 0.88, 12, 0.94],
          },
        },
        beforeLabels,
      );

      map.addLayer(
        {
          id: 'main-rivers-outline',
          type: 'line',
          source: 'main-rivers',
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': '#1B5872',
            'line-width': ['interpolate', ['linear'], ['zoom'], 4.5, 1.25, 8, 2.1, 13, 3.0],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 4.5, 0.78, 8, 0.88, 13, 0.94],
          },
        },
        beforeLabels,
      );

      // Inverse spotlight mask (dims everything outside the selected watershed)
      map.addLayer(
        {
          id: 'spotlight-mask-fill',
          type: 'fill',
          source: 'spotlight-mask',
          paint: {
            'fill-color': '#F4F4EF',
            'fill-opacity': 0.68,
          },
        },
        beforeLabels,
      );

      // Optional parent Zona Hidrográfica context overlay
      map.addLayer(
        {
          id: 'zh-context-fill',
          type: 'fill',
          source: 'zh-context',
          paint: {
            'fill-color': '#2B7A9B',
            'fill-opacity': 0.06,
          },
        },
        beforeLabels,
      );

      map.addLayer(
        {
          id: 'zh-context-outline',
          type: 'line',
          source: 'zh-context',
          paint: {
            'line-color': '#246E8C',
            'line-width': 1.4,
            'line-dasharray': [4, 3],
            'line-opacity': 0.72,
          },
        },
        beforeLabels,
      );

      // Selected watershed fill + crisp ochre divide (divisoria de aguas)
      map.addLayer(
        {
          id: 'selected-subzone-fill',
          type: 'fill',
          source: 'selected-subzone',
          paint: {
            'fill-color': '#647759',
            'fill-opacity': 0.08,
          },
        },
        beforeLabels,
      );

      map.addLayer(
        {
          id: 'selected-subzone-casing',
          type: 'line',
          source: 'selected-subzone',
          paint: {
            'line-color': '#9E6630',
            'line-width': ['interpolate', ['linear'], ['zoom'], 5, 5, 12, 7],
            'line-opacity': 0.18,
          },
        },
        beforeLabels,
      );

      map.addLayer(
        {
          id: 'selected-subzone-outline',
          type: 'line',
          source: 'selected-subzone',
          paint: {
            'line-color': '#9E6630',
            'line-width': ['interpolate', ['linear'], ['zoom'], 5, 2.0, 10, 2.6, 14, 3.2],
            'line-opacity': 0.96,
          },
        },
        beforeLabels,
      );

      // Local quebradas (LineStrings) — finer aquamarine stroke distinct from main rivers
      map.addLayer(
        {
          id: 'quebradas-line',
          type: 'line',
          source: 'quebradas',
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': '#5596A0',
            'line-width': ['interpolate', ['linear'], ['zoom'], 7.5, 0.75, 10.5, 1.15, 14, 1.65],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0.65, 10, 0.88, 14, 0.95],
          },
        },
        beforeLabels,
      );

      // Highlighted consulted stream (halo underneath fill & line so both wide river polygons and thin quebradas read crisply)
      map.addLayer(
        {
          id: 'highlighted-stream-casing',
          type: 'line',
          source: 'highlighted-stream',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#FFFFFF',
            'line-width': ['interpolate', ['linear'], ['zoom'], 8, 5.2, 14, 7.8],
            'line-opacity': 0.92,
          },
        },
        beforeLabels,
      );

      map.addLayer(
        {
          id: 'highlighted-stream-fill',
          type: 'fill',
          source: 'highlighted-stream',
          filter: ['==', ['geometry-type'], 'Polygon'],
          paint: {
            'fill-color': '#C84B31',
            'fill-opacity': 0.92,
          },
        },
        beforeLabels,
      );

      map.addLayer(
        {
          id: 'highlighted-stream-line',
          type: 'line',
          source: 'highlighted-stream',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#C84B31',
            'line-width': ['interpolate', ['linear'], ['zoom'], 8, 2.8, 14, 4.4],
            'line-opacity': 1,
          },
        },
        beforeLabels,
      );

      // Connector line from clicked point to nearest point on stream
      map.addLayer({
        id: 'connector-line-layer',
        type: 'line',
        source: 'connector-line',
        filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round' },
        paint: {
          'line-color': '#C84B31',
          'line-width': 2,
          'line-dasharray': [2.2, 2.2],
          'line-opacity': 0.92,
        },
      });

      map.addLayer({
        id: 'connector-target-dot',
        type: 'circle',
        source: 'connector-line',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-radius': 4.5,
          'circle-color': '#C84B31',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#FFFFFF',
        },
      });

      // Collision-free point anchor labels for fragmented local quebradas (e.g. Quebrada El Hato / El Fical)
      map.addLayer({
        id: 'quebradas-point-labels',
        type: 'symbol',
        source: 'quebradas-point-labels',
        minzoom: 9.2,
        filter: [
          'any',
          ['==', ['get', 'rank'], 1],
          ['all', ['==', ['get', 'rank'], 2], ['>=', ['zoom'], 10.4]],
          ['>=', ['zoom'], 11.4],
        ],
        layout: {
          'text-field': ['get', 'nombre'],
          'text-font': ['Open Sans Italic', 'Montserrat Regular Italic'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 9.2, 10.2, 13, 12.2],
          'text-padding': 8,
          'text-max-width': 11,
          'text-optional': true,
        },
        paint: {
          'text-color': '#185A74',
          'text-halo-color': 'rgba(248, 249, 246, 0.96)',
          'text-halo-width': 1.7,
        },
      });

      // Curved native labels along straight stretches of local quebradas at higher zoom
      map.addLayer({
        id: 'quebradas-labels',
        type: 'symbol',
        source: 'quebradas',
        minzoom: 12.2,
        filter: [
          'all',
          ['has', 'NOMBRE_GEO'],
          ['!=', ['get', 'NOMBRE_GEO'], ''],
          ['!=', ['get', 'NOMBRE_GEO'], '<Null>'],
        ],
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 320,
          'text-field': ['coalesce', ['get', 'NOMBRE_GEO'], ['get', 'NOMBRE'], ['get', 'NOM_GEO']],
          'text-font': ['Open Sans Italic', 'Montserrat Regular Italic'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 12.2, 10.5, 14.5, 12.5],
          'text-max-angle': 32,
          'text-padding': 8,
        },
        paint: {
          'text-color': '#185A74',
          'text-halo-color': 'rgba(248, 249, 246, 0.96)',
          'text-halo-width': 1.6,
        },
      });

      // Collision-free major river labels
      map.addLayer({
        id: 'river-labels-layer',
        type: 'symbol',
        source: 'river-labels',
        minzoom: 5.3,
        filter: [
          'any',
          ['==', ['get', 'rank'], 1],
          ['all', ['==', ['get', 'rank'], 2], ['>=', ['zoom'], 7.2]],
          ['>=', ['zoom'], 8.8],
        ],
        layout: {
          'text-field': ['get', 'nombre'],
          'text-font': ['Montserrat SemiBold Italic', 'Open Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 5.3, 10.5, 10, 12.5],
          'text-padding': 8,
          'text-optional': true,
        },
        paint: {
          'text-color': '#15546D',
          'text-halo-color': 'rgba(248, 249, 246, 0.94)',
          'text-halo-width': 1.8,
        },
      });

      // Hover state on subzones
      map.on('mousemove', 'subzones-fill', (e: maplibregl.MapLayerMouseEvent) => {
        map.getCanvas().style.cursor = 'pointer';
        const f = e.features?.[0];
        if (!f || f.id === undefined) return;
        if (hoveredIdRef.current !== null && hoveredIdRef.current !== f.id) {
          map.setFeatureState({ source: 'subzones', id: hoveredIdRef.current }, { hover: false });
        }
        hoveredIdRef.current = f.id;
        map.setFeatureState({ source: 'subzones', id: f.id }, { hover: true });
        setHoverInfo({
          nomSzh: getProp(f.properties as Record<string, unknown>, 'nom_szh'),
          nomAh: getProp(f.properties as Record<string, unknown>, 'nom_ah'),
        });
      });

      map.on('mouseleave', 'subzones-fill', () => {
        map.getCanvas().style.cursor = '';
        if (hoveredIdRef.current !== null) {
          map.setFeatureState({ source: 'subzones', id: hoveredIdRef.current }, { hover: false });
          hoveredIdRef.current = null;
        }
        setHoverInfo(null);
      });

      // Click anywhere on map to query watershed
      map.on('click', (e: maplibregl.MapMouseEvent) => {
        onMapPointSelectRef.current([e.lngLat.lng, e.lngLat.lat], 'clic', map.getZoom());
      });

      setStyleReady(true);
    });

    mapRef.current = map;

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
      setStyleReady(false);
    };
  }, [webglOk]);

  // Populate subzones & main rivers when fetched
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady) return;

    const subzonesSource = map.getSource('subzones') as maplibregl.GeoJSONSource | undefined;
    if (subzonesSource && subzones) {
      subzonesSource.setData(subzones as unknown as GeoJSONData);
    }

    const riversSource = map.getSource('main-rivers') as maplibregl.GeoJSONSource | undefined;
    const riverLabelsSource = map.getSource('river-labels') as maplibregl.GeoJSONSource | undefined;
    if (riversSource && mainRivers) {
      riversSource.setData(mainRivers as unknown as GeoJSONData);
    }
    if (riverLabelsSource && mainRivers) {
      riverLabelsSource.setData(buildRiverLabelCollection(mainRivers) as unknown as GeoJSONData);
    }
  }, [subzones, mainRivers, styleReady]);

  // Update macro-basin (vertientes) tinting
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady) return;
    if (!map.getLayer('subzones-fill')) return;

    if (activeMacroAh) {
      const color = MACRO_BASIN_COLORS[activeMacroAh] ?? '#647759';
      map.setPaintProperty('subzones-fill', 'fill-color', [
        'case',
        ['==', ['get', 'nom_ah'], activeMacroAh],
        color,
        '#9AA098',
      ]);
      map.setPaintProperty('subzones-fill', 'fill-opacity', [
        'case',
        ['==', ['get', 'nom_ah'], activeMacroAh],
        ['case', ['boolean', ['feature-state', 'hover'], false], 0.34, 0.2],
        0.04,
      ]);
      map.setPaintProperty('subzones-outline', 'line-opacity', [
        'case',
        ['==', ['get', 'nom_ah'], activeMacroAh],
        0.55,
        0.15,
      ]);
    } else {
      map.setPaintProperty('subzones-fill', 'fill-color', '#647759');
      map.setPaintProperty('subzones-fill', 'fill-opacity', [
        'case',
        ['boolean', ['feature-state', 'hover'], false],
        0.13,
        0,
      ]);
      map.setPaintProperty('subzones-outline', 'line-opacity', [
        'interpolate',
        ['linear'],
        ['zoom'],
        4.5,
        0.24,
        8,
        0.36,
        12,
        0.45,
      ]);
    }
  }, [activeMacroAh, styleReady]);

  // Update selection overlays (spotlight mask, selected watershed, ZH context, quebradas, nearest stream, draggable pin)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady) return;

    const maskSrc = map.getSource('spotlight-mask') as maplibregl.GeoJSONSource | undefined;
    const selectedSrc = map.getSource('selected-subzone') as maplibregl.GeoJSONSource | undefined;
    const zhSrc = map.getSource('zh-context') as maplibregl.GeoJSONSource | undefined;
    const quebradasSrc = map.getSource('quebradas') as maplibregl.GeoJSONSource | undefined;
    const quebradasPointLabelsSrc = map.getSource('quebradas-point-labels') as maplibregl.GeoJSONSource | undefined;
    const hlSrc = map.getSource('highlighted-stream') as maplibregl.GeoJSONSource | undefined;
    const connSrc = map.getSource('connector-line') as maplibregl.GeoJSONSource | undefined;

    if (!selection) {
      maskSrc?.setData(EMPTY_FC);
      selectedSrc?.setData(EMPTY_FC);
      zhSrc?.setData(EMPTY_FC);
      quebradasSrc?.setData(EMPTY_FC);
      quebradasPointLabelsSrc?.setData(EMPTY_FC);
      hlSrc?.setData(EMPTY_FC);
      connSrc?.setData(EMPTY_FC);
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    // 1. Inverse spotlight mask + selected polygon (lift mask when viewing full macrobasin)
    if (activeMacroAh) {
      maskSrc?.setData(EMPTY_FC);
    } else {
      maskSrc?.setData(buildInverseSpotlightMask(selection.subzone) as unknown as GeoJSONData);
    }
    selectedSrc?.setData({
      type: 'FeatureCollection',
      features: [selection.subzone],
    } as unknown as GeoJSONData);

    // 2. Parent Zona Hidrográfica context
    if (showZhContext && subzones) {
      const siblings = subzones.features.filter(
        (f) =>
          getProp(f.properties, 'nom_zh') === selection.nomZh &&
          getProp(f.properties, 'cod_szh').replace(/\.0$/, '') !== selection.codSzh,
      );
      zhSrc?.setData({
        type: 'FeatureCollection',
        features: siblings,
      } as unknown as GeoJSONData);
    } else {
      zhSrc?.setData(EMPTY_FC);
    }

    // 3. Quebradas for selected watershed + collision-free point labels
    quebradasSrc?.setData((selection.quebradas ?? EMPTY_FC) as unknown as GeoJSONData);
    if (selection.quebradas) {
      quebradasPointLabelsSrc?.setData(buildQuebradaLabelCollection(selection.quebradas) as unknown as GeoJSONData);
    } else {
      quebradasPointLabelsSrc?.setData(EMPTY_FC);
    }

    // 4. Highlighted stream (explicitly clicked or nearest stream) + dashed connector line
    const targetStream: NearbyStream | undefined =
      selection.analysis.caucesOrdenados.find((s) => s.id === selection.highlightedStreamId) ??
      selection.analysis.caucesOrdenados[0];

    if (targetStream) {
      const fullCourseFeatures = collectStreamCourseFeatures(
        targetStream,
        selection.subzone,
        selection.quebradas,
        mainRivers,
        subzones,
      );
      hlSrc?.setData({
        type: 'FeatureCollection',
        features: fullCourseFeatures,
      } as unknown as GeoJSONData);
      connSrc?.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: [selection.point, targetStream.puntoCercano],
            },
          },
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'Point',
              coordinates: targetStream.puntoCercano,
            },
          },
        ],
      });
    } else {
      hlSrc?.setData(EMPTY_FC);
      connSrc?.setData(EMPTY_FC);
    }

    // 5. Draggable editorial marker
    if (!markerRef.current) {
      const marker = new maplibregl.Marker({
        element: buildMarkerElement(),
        draggable: true,
        anchor: 'center',
      })
        .setLngLat(selection.point)
        .addTo(map);

      marker.on('dragend', () => {
        const lngLat = marker.getLngLat();
        onMapPointSelectRef.current([lngLat.lng, lngLat.lat], 'arrastre', map.getZoom());
      });

      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat(selection.point);
    }
  }, [selection, showZhContext, subzones, mainRivers, activeMacroAh, styleReady]);

  // Toggle Hillshade visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady || !map.getLayer('andina-hillshade')) return;
    map.setLayoutProperty('andina-hillshade', 'visibility', showRelief ? 'visible' : 'none');
  }, [showRelief, styleReady]);

  // Toggle 3D Terrain
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady) return;
    if (is3D) {
      map.setTerrain({ source: 'dem-terrain', exaggeration: 1.65 });
      map.easeTo({ pitch: 52, duration: 700 });
    } else {
      map.setTerrain(null);
      map.easeTo({ pitch: 0, bearing: 0, duration: 600 });
    }
  }, [is3D, styleReady]);

  // Handle imperative camera commands (fit watershed, zoom to quebradas, fit Colombia, fit macro-basin)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady || !cameraCommand) return;

    const rightPad = panelPaddingRight > 0 ? panelPaddingRight + 32 : 44;

    if (cameraCommand.type === 'fit-colombia') {
      map.fitBounds(COLOMBIA_CONTINENTAL_BOUNDS, {
        padding: { top: 44, bottom: 44, left: 44, right: rightPad },
        duration: 850,
      });
    } else if (cameraCommand.type === 'fit-bounds' && cameraCommand.bounds) {
      map.fitBounds(cameraCommand.bounds, {
        padding: { top: 64, bottom: 64, left: 56, right: rightPad },
        maxZoom: cameraCommand.zoom ?? 12.2,
        duration: 950,
      });
    } else if (cameraCommand.type === 'fly-point' && cameraCommand.point) {
      map.flyTo({
        center: cameraCommand.point,
        zoom: cameraCommand.zoom ?? 12.8,
        padding: { top: 40, bottom: 40, left: 40, right: panelPaddingRight },
        duration: 950,
      });
    }
  }, [cameraCommand, styleReady, panelPaddingRight]);

  // Resize map cleanly on fullscreen toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const timer = window.setTimeout(() => map.resize(), 80);
    return () => window.clearTimeout(timer);
  }, [isFullscreen]);

  // Helper: fit selected watershed when clicking map directly isn't enough? Handled via cameraCommand!
  // Let's also allow double-clicking a highlighted stream? No extra bloat needed.

  if (!webglOk) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#F3F4EF] p-8 text-center">
        <AlertTriangle className="h-8 w-8 text-[#9E6630]" aria-hidden="true" />
        <h2 className="mt-3 font-display text-xl font-semibold text-[#1C1E1D]">
          Tu navegador no tiene aceleración gráfica WebGL activa
        </h2>
        <p className="mt-2 max-w-md text-sm text-[#4A504D]">
          Este visor cartográfico utiliza MapLibre GL para renderizar el relieve andino y las
          etiquetas curvas de ríos. Activa la aceleración por hardware en tu navegador o ábrelo en
          una versión reciente de Chrome, Firefox, Edge o Safari.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#DCE8EC]">
      <div ref={containerRef} className="h-full w-full" aria-label="Mapa interactivo de cuencas hidrográficas de Colombia" />

      {/* Floating exit fullscreen button (only in standalone mode without external toolbar) */}
      {isFullscreen && !hideFloatingChrome && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label="Contraer mapa y volver a la vista normal"
          className="absolute left-1/2 top-3.5 z-30 inline-flex -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full border border-[#1C1E1D] bg-[#1C1E1D]/92 px-4 py-2 font-display text-xs font-semibold text-white shadow-lg backdrop-blur-sm transition-colors hover:bg-[#4F6045] hover:border-[#4F6045] whitespace-nowrap"
        >
          <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Contraer mapa</span>
        </button>
      )}

      {/* Floating top-left Search Bar (standalone mode) & live loading indicator */}
      <div className="pointer-events-none absolute left-3 right-14 top-3 z-20 flex flex-col items-start gap-2 sm:left-4 sm:right-auto sm:top-4 sm:w-[370px]">
        {!hideFloatingChrome && (
          <div className="pointer-events-auto w-full">
            <SearchBar
              subzones={subzones}
              mainRivers={mainRivers}
              activeSelection={selection}
              onSelectSuggestion={onSearchSelect}
            />
          </div>
        )}

        {(loadingInitial || selection?.loadingQuebradas) && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-md border border-[#DCDFD8] bg-white/95 px-3 py-1.5 text-xs font-medium text-[#3A3F3D] shadow-sm backdrop-blur-sm"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4F6648]" aria-hidden="true" />
            <span>
              {loadingInitial
                ? 'Cargando cartografía nacional de cuencas…'
                : 'Cargando quebradas locales de esta cuenca…'}
            </span>
          </div>
        )}
      </div>

      {/* Floating map utility buttons (only when not embedded in external viewer bar) */}
      {!hideFloatingChrome && (
        <>
          <div className="absolute right-14 top-3 z-20 hidden sm:flex items-center gap-1.5 sm:top-4">
            <button
              type="button"
              onClick={() => setInternalRelief((v) => !v)}
              aria-pressed={showRelief}
              title="Activar o desactivar sombreado de relieve orográfico"
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-sm backdrop-blur-sm transition-colors whitespace-nowrap ${
                showRelief
                  ? 'border-[#4F6648] bg-[#4F6648] text-white'
                  : 'border-[#DCDFD8] bg-white/95 text-[#2E3330] hover:border-[#B5BBB0]'
              }`}
            >
              <Mountain className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Relieve</span>
            </button>

            <button
              type="button"
              onClick={() => setInternal3D((v) => !v)}
              aria-pressed={is3D}
              title="Alternar vista de terreno 3D"
              className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-sm backdrop-blur-sm transition-colors whitespace-nowrap ${
                is3D
                  ? 'border-[#1F6A87] bg-[#1F6A87] text-white'
                  : 'border-[#DCDFD8] bg-white/95 text-[#2E3330] hover:border-[#B5BBB0]'
              }`}
            >
              <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Terreno 3D</span>
            </button>

            <button
              type="button"
              onClick={onResetColombia}
              title="Volver a la vista nacional de Colombia"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCDFD8] bg-white/95 px-3 text-xs font-semibold text-[#2E3330] shadow-sm backdrop-blur-sm transition-colors hover:border-[#4F6648] hover:text-[#4F6648] whitespace-nowrap"
            >
              <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Colombia</span>
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-expanded={isFullscreen}
              title={isFullscreen ? 'Salir de pantalla completa (Esc)' : 'Ampliar mapa a pantalla completa'}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCDFD8] bg-white/95 px-3 text-xs font-semibold text-[#2E3330] shadow-sm backdrop-blur-sm transition-colors hover:border-[#4F6648] hover:text-[#4F6648] whitespace-nowrap"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Reducir</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Ampliar</span>
                </>
              )}
            </button>
          </div>

          <div className="absolute right-3 top-28 z-20 flex flex-col gap-1.5 sm:hidden">
            <button
              type="button"
              onClick={() => setInternal3D((v) => !v)}
              aria-label="Alternar Terreno 3D"
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border text-xs font-bold shadow-sm ${
                is3D
                  ? 'border-[#1F6A87] bg-[#1F6A87] text-white'
                  : 'border-[#DCDFD8] bg-white/95 text-[#2E3330]'
              }`}
            >
              3D
            </button>
            <button
              type="button"
              onClick={onResetColombia}
              aria-label="Vista nacional de Colombia"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#DCDFD8] bg-white/95 text-[#2E3330] shadow-sm"
            >
              <Globe className="h-4 w-4" />
            </button>
          </div>
        </>
      )}

      {/* Hover watershed preview + optional standalone legend (bottom-left) */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-col items-start gap-1.5 sm:bottom-4 sm:left-4">
        {hoverInfo && (
          <div className="rounded-md border border-[#DCDFD8] bg-[#F8F9F6]/95 px-3 py-1 text-xs text-[#2E3330] shadow-sm backdrop-blur-sm">
            <span className="font-display font-semibold">{hoverInfo.nomSzh}</span>
            <span className="mx-1.5 text-[#9AA098]" aria-hidden="true">
              ·
            </span>
            <span className="text-[#5E6560]">{hoverInfo.nomAh}</span>
          </div>
        )}

        {!hideFloatingChrome && (
          <div
            aria-label="Convenciones cartográficas"
            className="pointer-events-auto hidden md:flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-[#DCDFD8] bg-[#F8F9F6]/92 px-3.5 py-2 text-[11px] font-medium text-[#4A504D] shadow-sm backdrop-blur-sm"
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[4px] w-4 rounded-full bg-[#1B5872]" aria-hidden="true" />
              Ríos principales
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[1.5px] w-4 bg-[#5596A0]" aria-hidden="true" />
              Quebradas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-3 w-3 rounded-[2px] border-[1.8px] border-[#9E6630] bg-[#647759]/15"
                aria-hidden="true"
              />
              Divisoria de cuenca
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-0 w-4 border-t-2 border-dashed border-[#C84B31]"
                aria-hidden="true"
              />
              Cauce consultado
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// Re-export helper so App can build bounds cleanly
export { getGeometryBounds };
