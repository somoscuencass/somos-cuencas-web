import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Compass,
  Globe,
  Layers,
  Loader2,
  LocateFixed,
  Maximize2,
  Minimize2,
  Mountain,
  RefreshCw,
  X,
} from 'lucide-react';
import type {
  NearbyStream,
  PomcaBySzhMap,
  Position,
  RiverProfilesMap,
  SearchSuggestion,
  SelectedWatershedState,
  StreamCollection,
  SubzoneCollection,
  SubzoneFeature,
} from './types/watershed';
import {
  analyzeLocalHydrography,
  buildMacroBasinSummaries,
  collectStreamCourseFeatures,
  fetchElevationMeters,
  findSubzoneAtPoint,
  getCollectionBounds,
  getFeatureInteriorPoint,
  getGeometryBounds,
  getMacroBasinCode,
  getProp,
  normalizeText,
  getSubzoneAreaKm2,
  readUrlState,
  updateUrlState,
} from './utils/geo';
import {
  fetchQuebradasForSubzone,
  loadInitialCartography,
} from './services/watershedData';
import { TopBar } from './components/TopBar';
import { TopographicCurves } from './components/TopographicCurves';
import { SearchBar } from './components/SearchBar';
import { MacroBasinsBar } from './components/MacroBasinsBar';
import { WatershedMap, type MapCameraCommand } from './components/WatershedMap';
import { ResultsDossierCard } from './components/ResultsDossierCard';
import { MacroBasinPedagogyCard } from './components/MacroBasinPedagogyCard';
import { EditorialModals, type EditorialDialogType } from './components/EditorialModals';
import { SiteFooter } from './components/SiteFooter';

interface QuickExample {
  name: string;
  region: string;
  point: Position;
}

const QUICK_EXAMPLES: QuickExample[] = [
  { name: 'Río Mocoa', region: 'Putumayo', point: [-76.649, 1.152] },
  { name: 'Valle de Aburrá', region: 'Antioquia', point: [-75.5636, 6.2518] },
  { name: 'Sabana de Bogotá', region: 'Cundinamarca', point: [-74.0721, 4.6097] },
  { name: 'Salento · Quindío', region: 'Eje Cafetero', point: [-75.5703, 4.6375] },
  { name: 'Cali · Farallones', region: 'Valle del Cauca', point: [-76.532, 3.4516] },
  { name: 'Mompox · Magdalena', region: 'Bolívar', point: [-74.4264, 9.2414] },
];

const HERO_IMAGE = '/hero-rio.jpg';

export default function App() {
  const [subzones, setSubzones] = useState<SubzoneCollection | null>(null);
  const [mainRivers, setMainRivers] = useState<StreamCollection | null>(null);
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const [pomcaMap, setPomcaMap] = useState<PomcaBySzhMap>({});
  const [riverProfiles, setRiverProfiles] = useState<RiverProfilesMap>({});
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selection, setSelection] = useState<SelectedWatershedState | null>(null);
  const [shareUrl, setShareUrl] = useState<string>(() => window.location.href);
  const [showVertientes, setShowVertientes] = useState(false);
  const [activeMacroAh, setActiveMacroAh] = useState<string | null>(null);
  const [showZhContext, setShowZhContext] = useState(false);
  const [pedagogyExpanded, setPedagogyExpanded] = useState(false);
  const [showRelief, setShowRelief] = useState(true);
  const [is3D, setIs3D] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeModal, setActiveModal] = useState<EditorialDialogType>(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [cameraCommand, setCameraCommand] = useState<MapCameraCommand | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const visorSectionRef = useRef<HTMLElement>(null);
  const resultsAnchorRef = useRef<HTMLDivElement>(null);
  const pedagogyAnchorRef = useRef<HTMLDivElement>(null);
  const selectionRef = useRef<SelectedWatershedState | null>(null);
  selectionRef.current = selection;
  const cmdCounterRef = useRef(0);
  const requestSeqRef = useRef(0);
  const initialDeepLinkHandledRef = useRef(false);

  const issueCamera = useCallback((cmd: Omit<MapCameraCommand, 'id'>) => {
    cmdCounterRef.current += 1;
    setCameraCommand({ ...cmd, id: cmdCounterRef.current });
  }, []);

  const macroSummaries = useMemo(
    () => (subzones ? buildMacroBasinSummaries(subzones) : []),
    [subzones],
  );

  const scrollToVisor = useCallback(() => {
    visorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // Selección principal: identifica subzona, actualiza URL y descarga quebradas + altitud DEM
  const selectSubzoneAtPoint = useCallback(
    async (
      point: Position,
      origin: SelectedWatershedState['origin'],
      options?: {
        explicitSubzone?: SubzoneFeature;
        placeLabel?: string;
        preferredStreamName?: string;
        cameraMode?: 'fit-basin' | 'fly-point' | 'none';
        zoom?: number;
        currentZoom?: number;
      },
    ) => {
      if (!subzones) return;

      const found = options?.explicitSubzone ?? findSubzoneAtPoint(subzones, point[0], point[1]);
      if (!found) {
        setNotice(
          'El punto elegido está fuera de las cuencas hidrográficas registradas para Colombia.',
        );
        return;
      }

      setNotice(null);
      setActiveMacroAh(null);
      setShowZhContext(false);

      const props = found.properties;
      const codSzh = getProp(props, 'cod_szh').replace(/\.0$/, '');
      const nomSzh = getProp(props, 'nom_szh');
      const codZh = getProp(props, 'cod_zh').replace(/\.0$/, '');
      const nomZh = getProp(props, 'nom_zh');
      const nomAh = getProp(props, 'nom_ah');
      const codAh = getMacroBasinCode(nomAh, getProp(props, 'cod_ah'));
      const areaKm2 = getSubzoneAreaKm2(found);

      const newUrl = updateUrlState(point, codSzh);
      setShareUrl(newUrl);

      const initialAnalysis = analyzeLocalHydrography(point, found, null, mainRivers);
      const seq = ++requestSeqRef.current;
      const pomcaCuencas = pomcaMap[codSzh]?.cuencas ?? [];
      const riverProfile = riverProfiles[`szh:${codSzh}`] ?? riverProfiles[`zh:${codZh}`] ?? null;

      setSelection({
        point,
        origin,
        placeLabel: options?.placeLabel,
        subzone: found,
        codSzh,
        nomSzh,
        codZh,
        nomZh,
        codAh,
        nomAh,
        areaKm2,
        elevationMeters: null,
        loadingElevation: true,
        loadingQuebradas: true,
        quebradas: null,
        analysis: initialAnalysis,
        highlightedStreamId: initialAnalysis.caucesOrdenados[0]?.id ?? null,
        pomcaCuencas,
        riverProfile,
      });

      const sameSubzone = selectionRef.current?.codSzh === codSzh;
      const isMicroZoom = typeof options?.currentZoom === 'number' && options.currentZoom >= 10.0;
      const defaultCameraMode: 'fit-basin' | 'none' =
        origin === 'arrastre' || (origin === 'clic' && (isMicroZoom || sameSubzone))
          ? 'none'
          : 'fit-basin';
      const cameraMode = options?.cameraMode ?? defaultCameraMode;
      if (cameraMode === 'fit-basin') {
        const bounds = getGeometryBounds(found.geometry);
        if (bounds) {
          issueCamera({ type: 'fit-bounds', bounds });
        }
      } else if (cameraMode === 'fly-point') {
        issueCamera({ type: 'fly-point', point, zoom: options?.zoom ?? 12.6 });
      }

      fetchElevationMeters(point[0], point[1]).then((meters) => {
        if (requestSeqRef.current !== seq) return;
        setSelection((prev) =>
          prev ? { ...prev, elevationMeters: meters, loadingElevation: false } : prev,
        );
      });

      fetchQuebradasForSubzone(codSzh).then((quebradas) => {
        if (requestSeqRef.current !== seq) return;
        const fullAnalysis = analyzeLocalHydrography(point, found, quebradas, mainRivers);
        let targetStreamId = fullAnalysis.caucesOrdenados[0]?.id ?? null;
        if (options?.preferredStreamName) {
          const wanted = normalizeText(options.preferredStreamName);
          const matchedStream = fullAnalysis.caucesOrdenados.find(
            (s) => normalizeText(s.nombre) === wanted || normalizeText(s.nombre).includes(wanted),
          );
          if (matchedStream) {
            targetStreamId = matchedStream.id;
          }
        }
        setSelection((prev) =>
          prev
            ? {
                ...prev,
                quebradas,
                loadingQuebradas: false,
                analysis: fullAnalysis,
                highlightedStreamId: targetStreamId,
              }
            : prev,
        );
      });
    },
    [subzones, mainRivers, pomcaMap, riverProfiles, issueCamera],
  );

  const fetchCartography = useCallback(async () => {
    setLoadingInitial(true);
    setLoadError(null);
    try {
      const data = await loadInitialCartography();
      setSubzones(data.subzones);
      setMainRivers(data.mainRivers);
      setDescriptions(data.descriptions);
      setPomcaMap(data.pomcaMap);
      setRiverProfiles(data.riverProfiles);
    } catch {
      setLoadError(
        'No se pudieron descargar las capas cartográficas desde el repositorio. Verifica tu conexión e inténtalo nuevamente.',
      );
    } finally {
      setLoadingInitial(false);
    }
  }, []);

  useEffect(() => {
    fetchCartography();
  }, [fetchCartography]);

  // Lectura de parámetros compartidos en la URL (?lat=...&lng=...&szh=...)
  useEffect(() => {
    if (!subzones || initialDeepLinkHandledRef.current) return;
    initialDeepLinkHandledRef.current = true;

    const urlState = readUrlState();
    if (urlState.lat !== undefined && urlState.lng !== undefined) {
      scrollToVisor();
      selectSubzoneAtPoint([urlState.lng, urlState.lat], 'enlace', {
        cameraMode: 'fit-basin',
      });
    } else if (urlState.szh) {
      const match = subzones.features.find(
        (f) => getProp(f.properties, 'cod_szh').replace(/\.0$/, '') === urlState.szh,
      );
      if (match) {
        scrollToVisor();
        const pt = getFeatureInteriorPoint(match);
        selectSubzoneAtPoint(pt, 'enlace', {
          explicitSubzone: match,
          cameraMode: 'fit-basin',
        });
      }
    }
  }, [subzones, selectSubzoneAtPoint, scrollToVisor]);

  // Bloqueo de scroll y salida con tecla Escape en pantalla completa
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isFullscreen]);

  const handleResetColombia = useCallback(() => {
    setSelection(null);
    setActiveMacroAh(null);
    setShowZhContext(false);
    setNotice(null);
    setShareUrl(updateUrlState(null));
    issueCamera({ type: 'fit-colombia' });
  }, [issueCamera]);

  const handleGeolocate = useCallback(() => {
    if (!navigator.geolocation) {
      setNotice('Tu navegador no admite geolocalización GPS.');
      return;
    }
    setLocating(true);
    setNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const point: Position = [pos.coords.longitude, pos.coords.latitude];
        selectSubzoneAtPoint(point, 'gps', {
          placeLabel: 'Tu ubicación GPS',
          cameraMode: 'fit-basin',
        });
      },
      () => {
        setLocating(false);
        setNotice(
          'No se obtuvo permiso de ubicación GPS. Puedes buscar tu municipio o tocar cualquier punto del mapa.',
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, [selectSubzoneAtPoint]);

  const handleSearchSelect = useCallback(
    (suggestion: SearchSuggestion) => {
      if (!subzones) return;
      if (suggestion.kind === 'cuenca' && suggestion.codSzh) {
        const match = subzones.features.find(
          (f) => getProp(f.properties, 'cod_szh').replace(/\.0$/, '') === suggestion.codSzh,
        );
        if (match) {
          selectSubzoneAtPoint(suggestion.point, 'busqueda', {
            explicitSubzone: match,
            placeLabel: suggestion.label,
            cameraMode: 'fit-basin',
          });
          return;
        }
      }

      if (suggestion.kind === 'quebrada' || suggestion.kind === 'rio') {
        selectSubzoneAtPoint(suggestion.point, 'busqueda', {
          placeLabel: suggestion.label,
          preferredStreamName: suggestion.label,
          cameraMode: 'fly-point',
          zoom: suggestion.zoom ?? 13.5,
        });
        return;
      }

      if (suggestion.kind === 'municipio' || suggestion.kind === 'lugar') {
        selectSubzoneAtPoint(suggestion.point, 'busqueda', {
          placeLabel: suggestion.label,
          cameraMode: 'fly-point',
          zoom: suggestion.zoom ?? 11.8,
        });
        return;
      }

      selectSubzoneAtPoint(suggestion.point, 'busqueda', {
        placeLabel: suggestion.label,
        cameraMode: 'fit-basin',
      });
    },
    [subzones, selectSubzoneAtPoint],
  );

  const handleSelectExample = useCallback(
    (example: QuickExample) => {
      selectSubzoneAtPoint(example.point, 'ejemplo', {
        placeLabel: `${example.name}, ${example.region}`,
        cameraMode: 'fit-basin',
      });
    },
    [selectSubzoneAtPoint],
  );

  const handleSelectMacroAh = useCallback(
    (ah: string | null) => {
      setActiveMacroAh(ah);
      setSelection(null);
      setShowZhContext(false);
      setShareUrl(updateUrlState(null));
      if (!ah) {
        issueCamera({ type: 'fit-colombia' });
        return;
      }
      const match = macroSummaries.find((m) => m.nomAh === ah);
      if (match) {
        issueCamera({ type: 'fit-bounds', bounds: match.bounds });
      }
    },
    [macroSummaries, issueCamera],
  );

  const handleToggleZhContext = useCallback(() => {
    setShowZhContext((prev) => {
      const next = !prev;
      if (next && selection && subzones) {
        const zhFeatures = subzones.features.filter(
          (f) => getProp(f.properties, 'nom_zh') === selection.nomZh,
        );
        const zhBounds = getCollectionBounds(zhFeatures);
        if (zhBounds) {
          issueCamera({ type: 'fit-bounds', bounds: zhBounds });
        }
      } else if (!next && selection) {
        const bounds = getGeometryBounds(selection.subzone.geometry);
        if (bounds) {
          issueCamera({ type: 'fit-bounds', bounds });
        }
      }
      return next;
    });
  }, [selection, subzones, issueCamera]);

  const handleZoomToBasin = useCallback(() => {
    if (!selection) return;
    setActiveMacroAh(null);
    scrollToVisor();
    const bounds = getGeometryBounds(selection.subzone.geometry);
    if (bounds) {
      issueCamera({ type: 'fit-bounds', bounds });
    }
  }, [selection, issueCamera, scrollToVisor]);

  const handleZoomToStreams = useCallback(() => {
    if (!selection) return;
    setActiveMacroAh(null);
    scrollToVisor();
    issueCamera({ type: 'fly-point', point: selection.point, zoom: 13.0 });
  }, [selection, issueCamera, scrollToVisor]);

  const handleFocusPoint = useCallback(() => {
    if (!selection) return;
    setActiveMacroAh(null);
    scrollToVisor();
    issueCamera({ type: 'fly-point', point: selection.point, zoom: 13.5 });
  }, [selection, issueCamera, scrollToVisor]);

  const handleFocusZona = useCallback(() => {
    if (!selection || !subzones) return;
    setActiveMacroAh(null);
    setShowZhContext(true);
    scrollToVisor();
    const zhFeatures = subzones.features.filter(
      (f) => getProp(f.properties, 'nom_zh') === selection.nomZh,
    );
    const zhBounds = getCollectionBounds(zhFeatures);
    if (zhBounds) {
      issueCamera({ type: 'fit-bounds', bounds: zhBounds });
    }
  }, [selection, subzones, issueCamera, scrollToVisor]);

  const handleFocusMacrocuenca = useCallback(() => {
    if (!selection) return;
    setActiveMacroAh(selection.nomAh);
    scrollToVisor();
    const match = macroSummaries.find((m) => m.nomAh === selection.nomAh);
    if (match) {
      issueCamera({ type: 'fit-bounds', bounds: match.bounds });
    }
  }, [selection, macroSummaries, issueCamera, scrollToVisor]);

  const handleExploreMacroPedagogy = useCallback(() => {
    setPedagogyExpanded(true);
    window.setTimeout(() => {
      pedagogyAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  const handleSelectStream = useCallback(
    (stream: NearbyStream) => {
      setActiveMacroAh(null);
      setSelection((prev) => (prev ? { ...prev, highlightedStreamId: stream.id } : prev));
      scrollToVisor();
      const courseFeatures = selection
        ? collectStreamCourseFeatures(
            stream,
            selection.subzone,
            selection.quebradas,
            mainRivers,
            subzones,
          )
        : [stream.feature];
      const courseBounds =
        getCollectionBounds(courseFeatures) ?? getGeometryBounds(stream.feature.geometry);
      if (courseBounds) {
        issueCamera({ type: 'fit-bounds', bounds: courseBounds });
        return;
      }
      const midPoint: Position = [
        (selection ? selection.point[0] + stream.puntoCercano[0] : stream.puntoCercano[0] * 2) / 2,
        (selection ? selection.point[1] + stream.puntoCercano[1] : stream.puntoCercano[1] * 2) / 2,
      ];
      issueCamera({ type: 'fly-point', point: midPoint, zoom: 13.2 });
    },
    [selection, mainRivers, subzones, issueCamera, scrollToVisor],
  );

  return (
    <div id="inicio" className="min-h-screen bg-[#F8F9F6] text-[#1C1E1D]">
      {/* 1. Franja de encabezado dedicada (76px · #F9F9F7) */}
      <TopBar
        onOpenModal={(modal) => setActiveModal(modal)}
        onScrollToVisor={scrollToVisor}
      />

      {/* 2. Portada inmersiva full-bleed (Río Mocoa) */}
      <section
        aria-label="Portada"
        className="relative flex h-[calc(86vh-76px)] min-h-[480px] max-h-[780px] w-full flex-col justify-end overflow-hidden bg-[#263128] text-white"
      >
        {!heroImgFailed ? (
          <img
            src={HERO_IMAGE}
            alt="Río Mocoa descendiendo entre bosques andino-amazónicos en Putumayo, Colombia"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#2B3A2E] via-[#223438] to-[#1C1E1D]" />
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#1C1E1D]/10 via-[#1C1E1D]/30 to-[#1C1E1D]/88"
        />

        <div className="relative z-10 mx-auto flex w-full max-w-[1180px] flex-col items-start justify-between gap-6 px-6 pb-12 sm:px-10 sm:pb-16 lg:flex-row lg:items-end lg:px-16">
          <div className="max-w-3xl">
            <h1 className="font-display text-3xl font-bold leading-[1.09] tracking-[-0.025em] text-white sm:text-5xl lg:text-[3.5rem] text-balance">
              El agua que corre por los ríos es la misma que atraviesa nuestros cuerpos: somos
              cuencas.
            </h1>

            <div className="mt-6 flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={scrollToVisor}
                className="inline-flex cursor-pointer items-center gap-2 border-b border-white/75 pb-1 font-display text-sm font-semibold text-white transition-colors hover:border-white hover:text-[#DCE8EC]"
              >
                <span>Ubica tu cuenca en el mapa</span>
                <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              scrollToVisor();
              handleSelectExample(QUICK_EXAMPLES[0]);
            }}
            title="Ver la cuenca del Río Mocoa en el visor"
            className="cursor-pointer whitespace-nowrap font-display text-xs font-medium uppercase tracking-[0.08em] text-white/80 transition-colors hover:text-white"
          >
            Río Mocoa · Putumayo
          </button>
        </div>
      </section>

      {/* 3. Sección del Visor en una sola columna editorial (Título -> Párrafo -> Mapa -> Ficha) */}
      <main>
        <section
          ref={visorSectionRef}
          id="visor"
          className={
            isFullscreen
              ? 'relative bg-[#F8F9F6]'
              : 'relative overflow-hidden bg-[#F8F9F6] py-16 sm:py-24'
          }
        >
          {!isFullscreen && <TopographicCurves position="top-right" />}

          <div
            className={
              isFullscreen
                ? 'mx-auto max-w-[1180px] px-6 sm:px-10 lg:px-16'
                : 'relative z-10 mx-auto max-w-[1180px] px-6 sm:px-10 lg:px-16'
            }
          >
            <header className="mb-8 max-w-3xl">
              <span className="inline-flex items-center rounded-full bg-[#647759] px-3.5 py-1 font-display text-xs font-semibold tracking-wide text-white">
                Cartografía abierta
              </span>
              <h2 className="mt-3 font-display text-3xl font-bold leading-tight tracking-[-0.02em] text-[#1C1E1D] sm:text-5xl">
                Ubica tu cuenca
              </h2>
              <p className="mt-3.5 max-w-[66ch] text-base leading-relaxed text-[#3A3F3D] sm:text-[17px]">
                Descubre tu río más cercano, de dónde viene el agua que usas y a dónde va luego de
                pasar por tu casa y por tu cuerpo.
              </p>
              <div className="mt-3.5">
                <button
                  type="button"
                  onClick={() => setActiveModal('metodologia')}
                  className="inline-flex cursor-pointer items-center gap-1.5 border-b border-[#647759]/60 pb-0.5 font-display text-xs font-semibold text-[#4F6045] transition-colors hover:border-[#1C1E1D] hover:text-[#1C1E1D]"
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Metodología del visor</span>
                </button>
              </div>
            </header>

            {loadError && (
              <div
                role="alert"
                className="mb-4 flex items-center justify-between gap-4 rounded-lg border border-[#DFC7AE] bg-[#FBF4EC] px-4 py-3 text-xs text-[#6E451B]"
              >
                <span>{loadError}</span>
                <button
                  type="button"
                  onClick={fetchCartography}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[#C6A17A] bg-white px-3 py-1.5 font-semibold text-[#6E451B] hover:bg-[#F8F9F6]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reintentar</span>
                </button>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-[#DFC7AE] bg-[#FBF4EC] px-4 py-2.5 text-xs font-medium text-[#6E451B]"
              >
                <span>{notice}</span>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  aria-label="Cerrar aviso"
                  className="shrink-0 cursor-pointer text-[#6E451B]/80 hover:text-[#6E451B]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Contenedor del Visor Cartográfico */}
            <div
              role="region"
              aria-label="Visor nacional de cuencas, ríos y quebradas de Colombia"
              className={
                isFullscreen
                  ? 'fixed inset-0 z-[100] flex h-[100dvh] w-screen flex-col bg-[#F9F9F7]'
                  : 'flex flex-col overflow-hidden rounded-xl border border-[#D4D7D0] bg-[#F9F9F7] shadow-[0_12px_32px_rgba(28,30,29,0.06)]'
              }
            >
              {/* Barra superior del visor: Buscador híbrido + Herramientas cartográficas */}
              <div className="relative z-30 flex flex-col gap-2.5 border-b border-[#D4D7D0] bg-[#F9F9F7] px-3.5 py-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="w-full lg:max-w-sm">
                  <SearchBar
                    subzones={subzones}
                    mainRivers={mainRivers}
                    activeSelection={selection}
                    onSelectSuggestion={handleSearchSelect}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleGeolocate}
                    disabled={locating}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#647759] px-3 font-display text-xs font-semibold text-white transition-colors hover:bg-[#4F6045] disabled:opacity-65 whitespace-nowrap"
                  >
                    {locating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                    ) : (
                      <LocateFixed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>Mi ubicación</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowVertientes((v) => {
                        if (v) setActiveMacroAh(null);
                        return !v;
                      });
                    }}
                    aria-pressed={showVertientes}
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 font-display text-xs font-semibold transition-colors whitespace-nowrap ${
                      showVertientes
                        ? 'border-[#1C1E1D] bg-[#1C1E1D] text-white'
                        : 'border-[#D4D7D0] bg-white text-[#1C1E1D] hover:border-[#647759] hover:text-[#4F6045]'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Vertientes</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowRelief((v) => !v)}
                    aria-pressed={showRelief}
                    title="Mostrar u ocultar relieve orográfico"
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 font-display text-xs font-semibold transition-colors whitespace-nowrap ${
                      showRelief
                        ? 'border-[#647759] bg-[#EDF2EA] text-[#3F5339]'
                        : 'border-[#D4D7D0] bg-white text-[#3A3F3D] hover:border-[#647759]'
                    }`}
                  >
                    <Mountain className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Relieve</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIs3D((v) => !v)}
                    aria-pressed={is3D}
                    title="Alternar vista de terreno 3D"
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 font-display text-xs font-semibold transition-colors whitespace-nowrap ${
                      is3D
                        ? 'border-[#246E8C] bg-[#246E8C] text-white'
                        : 'border-[#D4D7D0] bg-white text-[#1C1E1D] hover:border-[#246E8C] hover:text-[#246E8C]'
                    }`}
                  >
                    <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>3D</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetColombia}
                    title="Volver a la vista nacional de Colombia"
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D4D7D0] bg-white px-3 font-display text-xs font-semibold text-[#1C1E1D] transition-colors hover:border-[#647759] hover:text-[#4F6045] whitespace-nowrap"
                  >
                    <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Colombia</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsFullscreen((v) => !v)}
                    aria-expanded={isFullscreen}
                    title={isFullscreen ? 'Contraer mapa y volver a la vista normal (Esc)' : 'Ampliar mapa a pantalla completa'}
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 font-display text-xs font-semibold transition-colors whitespace-nowrap ${
                      isFullscreen
                        ? 'border-[#1C1E1D] bg-[#1C1E1D] text-white hover:bg-[#4F6045] hover:border-[#4F6045]'
                        : 'border-[#D4D7D0] bg-white text-[#1C1E1D] hover:border-[#647759] hover:text-[#4F6045]'
                    }`}
                  >
                    {isFullscreen ? (
                      <>
                        <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Contraer mapa</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Ampliar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {showVertientes && (
                <MacroBasinsBar
                  summaries={macroSummaries}
                  activeAh={activeMacroAh}
                  onSelectAh={handleSelectMacroAh}
                  onClose={() => {
                    setShowVertientes(false);
                    setActiveMacroAh(null);
                  }}
                />
              )}

              <div
                className={
                  isFullscreen
                    ? 'relative min-h-0 flex-1 w-full'
                    : 'relative h-[500px] sm:h-[600px] lg:h-[650px] w-full'
                }
              >
                <WatershedMap
                  subzones={subzones}
                  mainRivers={mainRivers}
                  selection={selection}
                  activeMacroAh={activeMacroAh}
                  showZhContext={showZhContext}
                  isFullscreen={isFullscreen}
                  loadingInitial={loadingInitial}
                  cameraCommand={cameraCommand}
                  showRelief={showRelief}
                  is3D={is3D}
                  hideFloatingChrome
                  onToggleFullscreen={() => setIsFullscreen((v) => !v)}
                  onMapPointSelect={(point, origin, currentZoom) => selectSubzoneAtPoint(point, origin, { currentZoom })}
                  onSearchSelect={handleSearchSelect}
                  onResetColombia={handleResetColombia}
                />
              </div>

              <div
                aria-label="Convenciones de la red hídrica"
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[#D4D7D0] bg-[#F9F9F7] px-4 py-2.5 font-display text-xs font-semibold text-[#3A3F3D]"
              >
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-[4px] w-5 rounded-full bg-[#1B5872]" aria-hidden="true" />
                    Ríos principales
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-[1.5px] w-5 bg-[#5596A0]" aria-hidden="true" />
                    Quebradas locales
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 rounded-[3px] border-2 border-[#9E6630] bg-[#647759]/15"
                      aria-hidden="true"
                    />
                    Divisoria de cuenca
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-0 w-4 border-t-2 border-dashed border-[#C84B31]"
                      aria-hidden="true"
                    />
                    Cauce consultado
                  </span>
                </div>

                <span className="font-sans text-[11px] font-normal text-[#5E6560]">
                  Toca cualquier punto o arrastra el marcador para explorar
                </span>
              </div>
            </div>



            <div ref={resultsAnchorRef}>
              {selection && (
                <ResultsDossierCard
                  selection={selection}
                  descriptions={descriptions}
                  shareUrl={shareUrl}
                  showZhContext={showZhContext}
                  isFullscreen={isFullscreen}
                  onToggleZhContext={handleToggleZhContext}
                  onZoomToBasin={handleZoomToBasin}
                  onZoomToStreams={handleZoomToStreams}
                  onFocusPoint={handleFocusPoint}
                  onFocusZona={handleFocusZona}
                  onFocusMacrocuenca={handleFocusMacrocuenca}
                  onExploreMacroPedagogy={handleExploreMacroPedagogy}
                  onSelectStream={handleSelectStream}
                  onClearSelection={handleResetColombia}
                />
              )}
            </div>

            {/* Invitación editorial hacia Participa (cartografía social comunitaria) */}
            {!isFullscreen && (
              <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-xl border border-[#C6D3BF] bg-[#EDF2EA] px-5 py-5 sm:flex-row sm:items-center sm:px-7">
                <div className="max-w-2xl">
                  <span className="font-display text-[11px] font-bold uppercase tracking-[0.07em] text-[#4F6045]">
                    Cartografía social abierta
                  </span>
                  <h3 className="mt-1 font-display text-lg font-bold leading-snug text-[#1C1E1D] sm:text-xl">
                    {selection
                      ? `Mapea y comparte lo que ocurre en ${selection.nomSzh}`
                      : 'Mapea y comparte lo que ocurre en tu cuenca'}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#3A3F3D]">
                    Registra sistemas de cohabitación, alertas hídricas, procesos de restauración, videos o convocatorias comunitarias sobre ríos y quebradas de Colombia.
                  </p>
                </div>

                <a
                  href={selection ? `/participa.html?szh=${encodeURIComponent(selection.codSzh)}` : '/participa.html'}
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[#647759] px-4 font-display text-sm font-semibold text-white transition-colors hover:bg-[#4F6045] whitespace-nowrap"
                >
                  <span>Ir a Participa</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              </div>
            )}

            {!isFullscreen && (selection || activeMacroAh) && (
              <div ref={pedagogyAnchorRef}>
                <MacroBasinPedagogyCard
                  nomAh={selection ? selection.nomAh : (activeMacroAh as string)}
                  expanded={pedagogyExpanded}
                  onToggleExpanded={() => setPedagogyExpanded((v) => !v)}
                  onLocateMacroBasin={() => {
                    const targetAh = selection ? selection.nomAh : activeMacroAh;
                    if (!targetAh) return;
                    setActiveMacroAh(targetAh);
                    scrollToVisor();
                    const match = macroSummaries.find((m) => m.nomAh === targetAh);
                    if (match) {
                      issueCamera({ type: 'fit-bounds', bounds: match.bounds });
                    }
                  }}
                />
              </div>
            )}
          </div>
        </section>
      </main>

      {/* 4. Pie de página minimalista compartido */}
      <SiteFooter />

      {/* Modal de metodología */}
      <EditorialModals activeModal={activeModal} onClose={() => setActiveModal(null)} />
    </div>
  );
}