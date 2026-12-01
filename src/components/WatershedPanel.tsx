import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Focus,
  Layers,
  MapPin,
  Share2,
  Waves,
  X,
} from 'lucide-react';
import type { NearbyStream, Position, SelectedWatershedState } from '../types/watershed';
import {
  formatAreaKm2,
  formatCoords,
  formatDistance,
  getAltitudinalFloor,
  getDisplayAhName,
  normalizeText,
} from '../utils/geo';
import { downloadWatershedCard } from '../utils/shareCard';

export interface QuickExample {
  name: string;
  region: string;
  point: Position;
}

export const QUICK_EXAMPLES: QuickExample[] = [
  { name: 'Río Mocoa', region: 'Putumayo', point: [-76.649, 1.152] },
  { name: 'Valle de Aburrá', region: 'Antioquia', point: [-75.5636, 6.2518] },
  { name: 'Sabana de Bogotá', region: 'Cundinamarca', point: [-74.0721, 4.6097] },
  { name: 'Salento · Quindío', region: 'Eje Cafetero', point: [-75.5703, 4.6375] },
  { name: 'Cali · Farallones', region: 'Valle del Cauca', point: [-76.532, 3.4516] },
  { name: 'Mompox · Magdalena', region: 'Bolívar', point: [-74.4264, 9.2414] },
];

interface WatershedPanelProps {
  selection: SelectedWatershedState | null;
  descriptions: Record<string, string>;
  shareUrl: string;
  showZhContext: boolean;
  isFullscreen: boolean;
  notice: string | null;
  onDismissNotice: () => void;
  onToggleZhContext: () => void;
  onZoomToBasin: () => void;
  onZoomToStreams: () => void;
  onSelectStream: (stream: NearbyStream) => void;
  onSelectExample: (example: QuickExample) => void;
  onClearSelection: () => void;
}

export function WatershedPanel({
  selection,
  descriptions,
  shareUrl,
  showZhContext,
  isFullscreen,
  notice,
  onDismissNotice,
  onToggleZhContext,
  onZoomToBasin,
  onZoomToStreams,
  onSelectStream,
  onSelectExample,
  onClearSelection,
}: WatershedPanelProps) {
  const [copied, setCopied] = useState(false);
  const [collapsedInFullscreen, setCollapsedInFullscreen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  // Fullscreen compact floating drawer (fixes original bug where fullscreen hid results)
  if (isFullscreen) {
    if (!selection) return null;
    const nearest = selection.analysis.caucesOrdenados[0];
    return (
      <aside
        aria-label="Ficha resumida de cuenca"
        className="fixed bottom-4 right-4 z-30 w-[calc(100vw-2rem)] max-w-sm rounded-xl border border-[#DCDFD8] bg-[#F8F9F6]/96 shadow-xl backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            <p className="font-mono-tabular text-[11px] text-[#9E6630]">
              Cuenca · SZH {selection.codSzh}
            </p>
            <h3 className="truncate font-display text-base font-bold text-[#1C1E1D]">
              {selection.nomSzh}
            </h3>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setCollapsedInFullscreen((v) => !v)}
              aria-label={collapsedInFullscreen ? 'Expandir ficha' : 'Minimizar ficha'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#4A504D] hover:bg-black/5"
            >
              {collapsedInFullscreen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Limpiar selección"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#4A504D] hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!collapsedInFullscreen && (
          <div className="border-t border-[#DCDFD8] px-4 py-3 space-y-3 text-xs text-[#3A3F3D]">
            <div className="flex items-center justify-between gap-2 font-mono-tabular text-[#545B57]">
              <span>{formatAreaKm2(selection.areaKm2)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {selection.elevationMeters !== null
                  ? `${selection.elevationMeters.toLocaleString('es-CO')} m s.n.m.`
                  : 'Altitud —'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{getDisplayAhName(selection.nomAh)}</span>
            </div>

            {nearest && (
              <button
                type="button"
                onClick={() => onSelectStream(nearest)}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[#D4E2E8] bg-[#EDF5F8] px-3 py-2 text-left transition-colors hover:bg-[#E1EFF4]"
              >
                <span className="truncate font-semibold text-[#15546D]">
                  {nearest.nombre}
                </span>
                <span className="ml-2 shrink-0 font-mono-tabular text-[11px] text-[#216C8A]">
                  {formatDistance(nearest.distanciaMetros)}
                </span>
              </button>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onZoomToBasin}
                className="flex-1 cursor-pointer rounded-md border border-[#DCDFD8] bg-white py-1.5 font-semibold text-[#1C1E1D] hover:border-[#4F6648]"
              >
                Toda la cuenca
              </button>
              <button
                type="button"
                onClick={onZoomToStreams}
                className="flex-1 cursor-pointer rounded-md border border-[#DCDFD8] bg-white py-1.5 font-semibold text-[#1C1E1D] hover:border-[#1F6A87]"
              >
                Mis quebradas
              </button>
            </div>
          </div>
        )}
      </aside>
    );
  }

  // Build editorial narrative
  const buildNarrative = (sel: SelectedWatershedState): string => {
    const custom = descriptions[sel.codSzh];
    if (custom) return custom;

    const total = sel.analysis.totalNombradosSubzona;
    const countPhrase =
      total > 1
        ? `reúne ${total} quebradas y ríos nombrados`
        : 'recoge las aguas de lluvia y nacimientos de estas laderas';

    const sameZhAh = normalizeText(sel.nomZh) === normalizeText(sel.nomAh);
    const ahDisplay = getDisplayAhName(sel.nomAh);

    if (sel.nomZh !== 'Sin dato' && sel.nomAh !== 'Sin dato' && !sameZhAh) {
      return `Este territorio hídrico ${countPhrase} y desciende hacia el sistema de ${sel.nomZh}, alimentando la gran vertiente ${ahDisplay}.`;
    }
    if (sel.nomAh !== 'Sin dato') {
      return `Este territorio hídrico ${countPhrase} y desemboca en la gran vertiente ${ahDisplay}, conectando comunidades aguas arriba y aguas abajo.`;
    }
    return `Territorio hídrico que ${countPhrase}, sosteniendo los ecosistemas y comunidades de la región.`;
  };

  const renderBody = () => {
    if (!selection) {
      return (
        <div className="flex h-full flex-col justify-between p-6">
          <div>
            <p className="font-mono-tabular text-xs text-[#646B66]">
              Cartografía hidrográfica abierta · Colombia
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight text-[#1C1E1D] text-balance">
              Ubica tu cuenca
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#4A504D]">
              Descubre tu río más cercano, la altitud donde corre el agua y el sistema fluvial al
              que entregas el agua después de usarla.
            </p>

            {notice && (
              <div
                role="alert"
                className="mt-4 flex items-start justify-between gap-2 rounded-lg border border-[#DFC7AE] bg-[#FBF4EC] px-3.5 py-2.5 text-xs text-[#6E451B]"
              >
                <span>{notice}</span>
                <button
                  type="button"
                  onClick={onDismissNotice}
                  aria-label="Cerrar aviso"
                  className="shrink-0 cursor-pointer text-[#6E451B]/70 hover:text-[#6E451B]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="mt-6 border-t border-[#DCDFD8] pt-5">
              <p className="text-xs font-semibold text-[#1C1E1D]">Cómo explorar</p>
              <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#4A504D]">
                <li>1. Toca cualquier punto sobre el relieve o busca un municipio en la barra superior.</li>
                <li>2. Arrastra el marcador sobre una montaña para ver cómo cambia la divisoria de aguas.</li>
                <li>3. Activa <strong className="font-semibold text-[#1C1E1D]">Terreno 3D</strong> para observar las cordilleras que delimitan la cuenca.</li>
              </ol>
            </div>

            <div className="mt-6 border-t border-[#DCDFD8] pt-5">
              <p className="text-xs font-semibold text-[#1C1E1D]">Explora lugares de referencia</p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {QUICK_EXAMPLES.map((ex) => (
                  <button
                    key={ex.name}
                    type="button"
                    onClick={() => onSelectExample(ex)}
                    className="group cursor-pointer rounded-lg border border-[#DCDFD8] bg-white px-3 py-2 text-left transition-colors hover:border-[#4F6648] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6648]"
                  >
                    <div className="truncate font-display text-xs font-semibold text-[#1C1E1D] group-hover:text-[#4F6648]">
                      {ex.name}
                    </div>
                    <div className="truncate text-[11px] text-[#6A716C]">{ex.region}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-8 border-t border-[#DCDFD8] pt-4 text-xs italic text-[#5E6560]">
            “Entrega a los de abajo el agua que quieres recibir de los de arriba.”
          </p>
        </div>
      );
    }

    const nearest = selection.analysis.caucesOrdenados[0];
    const nearbyList = selection.analysis.caucesOrdenados.slice(0, 5);
    const activeStreamId = selection.highlightedStreamId ?? nearest?.id ?? null;
    const altFloor = getAltitudinalFloor(selection.elevationMeters);

    const waStreamPart = nearest
      ? ` Mi cauce más cercano es *${nearest.nombre}* (${formatDistance(nearest.distanciaMetros)}).`
      : '';
    const waText = `Estoy explorando la cuenca del *${selection.nomSzh}* (vertiente ${getDisplayAhName(selection.nomAh)}).${waStreamPart} Mira este punto exacto en Somos Cuencas: ${shareUrl}`;
    const waHref = `https://wa.me/?text=${encodeURIComponent(waText)}`;

    const chainSteps = [
      {
        label: 'Punto consultado',
        value: selection.placeLabel || formatCoords(selection.point),
        meta:
          selection.elevationMeters !== null
            ? `${selection.elevationMeters.toLocaleString('es-CO')} m s. n. m.`
            : undefined,
      },
      ...(nearest
        ? [
            {
              label: nearest.tipo === 'rio' ? 'Río más cercano' : 'Quebrada más cercana',
              value: nearest.nombre,
              meta: formatDistance(nearest.distanciaMetros),
            },
          ]
        : []),
      {
        label: 'Subzona hidrográfica',
        value: selection.nomSzh,
        meta: `Cód. ${selection.codSzh}`,
      },
      ...(selection.nomZh !== 'Sin dato' &&
      normalizeText(selection.nomZh) !== normalizeText(selection.nomSzh)
        ? [
            {
              label: 'Sistema / Zona hidrográfica',
              value: selection.nomZh,
              meta: undefined,
            },
          ]
        : []),
      {
        label: 'Gran vertiente',
        value: getDisplayAhName(selection.nomAh),
        meta: undefined,
      },
    ];

    return (
      <div className="p-5 sm:p-6 space-y-5">
        {notice && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded-lg border border-[#DFC7AE] bg-[#FBF4EC] px-3 py-2 text-xs text-[#6E451B]"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={onDismissNotice}
              aria-label="Cerrar aviso"
              className="shrink-0 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Header & Kicker */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-[#646B66] font-mono-tabular">
              <span className="font-medium text-[#9E6630]">
                {selection.origin === 'gps' ? 'Tu ubicación' : `Subzona ${selection.codSzh}`}
              </span>
              <span aria-hidden="true">·</span>
              <span>{getDisplayAhName(selection.nomAh)}</span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold leading-tight tracking-tight text-[#1C1E1D] text-balance">
              {selection.nomSzh}
            </h2>
            <p className="mt-1 font-mono-tabular text-[11px] text-[#6A716C]">
              {formatCoords(selection.point)}
              {altFloor ? ` · ${altFloor}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClearSelection}
            aria-label="Cerrar ficha y limpiar punto"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#DCDFD8] bg-white text-[#5E6560] hover:text-[#1C1E1D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scale view controls (solves fixed zoom 11.5 issue) */}
        <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#ECEEE8] p-1">
          <button
            type="button"
            onClick={onZoomToBasin}
            className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-white px-2.5 text-xs font-semibold text-[#1C1E1D] shadow-xs transition-colors hover:text-[#4F6648] whitespace-nowrap"
          >
            <Focus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Toda la cuenca</span>
          </button>
          <button
            type="button"
            onClick={onZoomToStreams}
            className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-semibold text-[#4A504D] transition-colors hover:bg-white/70 hover:text-[#1F6A87] whitespace-nowrap"
          >
            <Waves className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Mis quebradas</span>
          </button>
        </div>

        {/* Tabular Territorial Metrics */}
        <dl className="grid grid-cols-3 divide-x divide-[#DCDFD8] border-y border-[#DCDFD8] py-3">
          <div className="pr-3">
            <dt className="text-[11px] text-[#6A716C]">Área drenaje</dt>
            <dd className="mt-0.5 font-mono-tabular text-sm font-medium text-[#1C1E1D]">
              {formatAreaKm2(selection.areaKm2)}
            </dd>
          </div>
          <div className="px-3">
            <dt className="text-[11px] text-[#6A716C]">Altitud punto</dt>
            <dd className="mt-0.5 font-mono-tabular text-sm font-medium text-[#1C1E1D]">
              {selection.loadingElevation
                ? '…'
                : selection.elevationMeters !== null
                  ? `${selection.elevationMeters.toLocaleString('es-CO')} m`
                  : '—'}
            </dd>
          </div>
          <div className="pl-3">
            <dt className="text-[11px] text-[#6A716C]">Cauces subzona</dt>
            <dd className="mt-0.5 font-mono-tabular text-sm font-medium text-[#1C1E1D]">
              {selection.loadingQuebradas
                ? '…'
                : selection.analysis.totalNombradosSubzona > 0
                  ? selection.analysis.totalNombradosSubzona
                  : '—'}
            </dd>
          </div>
        </dl>

        {/* Territorial Narrative */}
        <p className="text-sm leading-relaxed text-[#3A3F3D]">
          {buildNarrative(selection)}
          {selection.analysis.enRadio1Km.length > 0 && (
            <>
              {' '}
              A menos de 1 km fluyen{' '}
              <strong className="font-semibold text-[#1C1E1D]">
                {selection.analysis.enRadio1Km.length}{' '}
                {selection.analysis.enRadio1Km.length === 1
                  ? 'corriente nombrada'
                  : 'quebradas y ríos nombrados'}
              </strong>
              .
            </>
          )}
        </p>

        {/* Nearest Streams (Interactive — clicking highlights the stream & connector on the map) */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xs font-semibold text-[#1C1E1D]">
              Cauces más cercanos al punto
            </h3>
            <span className="text-[11px] text-[#6A716C]">Toca para resaltar</span>
          </div>

          {selection.loadingQuebradas && nearbyList.length === 0 ? (
            <p className="text-xs text-[#6A716C]">Analizando quebradas locales…</p>
          ) : nearbyList.length === 0 ? (
            <p className="text-xs text-[#6A716C]">
              No se encontraron cauces nombrados registrados en este tramo.
            </p>
          ) : (
            <ul className="divide-y divide-[#E7EAE3] rounded-lg border border-[#DCDFD8] bg-white">
              {nearbyList.map((stream, index) => {
                const isSelected = stream.id === activeStreamId;
                return (
                  <li key={stream.id}>
                    <button
                      type="button"
                      onClick={() => onSelectStream(stream)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                        isSelected ? 'bg-[#EDF5F8]' : 'hover:bg-[#F8F9F6]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className={`truncate text-xs font-semibold ${
                            isSelected ? 'text-[#0E5A72]' : 'text-[#1C1E1D]'
                          }`}
                        >
                          {index === 0 ? `${stream.nombre}` : stream.nombre}
                        </div>
                        <div className="text-[11px] text-[#646B66]">
                          {stream.tipo === 'rio' ? 'Río principal' : 'Quebrada local'}
                          {index === 0 ? ' · Más cercano' : ''}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-mono-tabular text-xs ${
                          isSelected ? 'font-semibold text-[#0E7490]' : 'text-[#4A504D]'
                        }`}
                      >
                        {formatDistance(stream.distanciaMetros)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Hydrological Chain ("De aquí hasta el mar") */}
        <section className="space-y-2.5 border-t border-[#DCDFD8] pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xs font-semibold text-[#1C1E1D]">
              Recorrido del agua
            </h3>
            <button
              type="button"
              onClick={onToggleZhContext}
              aria-pressed={showZhContext}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                showZhContext
                  ? 'border-[#1F6A87] bg-[#EDF5F8] text-[#15546D]'
                  : 'border-[#DCDFD8] bg-white text-[#4A504D] hover:border-[#1F6A87]'
              }`}
            >
              <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{showZhContext ? 'Ocultar zona mayor' : 'Ver zona hidrográfica'}</span>
            </button>
          </div>

          <ol className="relative ml-2 space-y-2.5 border-l border-[#CBD3CC] pl-4">
            {chainSteps.map((step, i) => (
              <li key={`${step.label}-${i}`} className="relative">
                <span
                  className={`absolute -left-[20.5px] top-1.5 h-2 w-2 rounded-full border border-[#F8F9F6] ${
                    i === 0
                      ? 'bg-[#9E6630]'
                      : i === chainSteps.length - 1
                        ? 'bg-[#1F6A87]'
                        : 'bg-[#647759]'
                  }`}
                  aria-hidden="true"
                />
                <div className="text-[11px] text-[#6A716C]">{step.label}</div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#1C1E1D]">{step.value}</span>
                  {step.meta && (
                    <span className="shrink-0 font-mono-tabular text-[11px] text-[#545B57]">
                      {step.meta}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Share & Export Actions */}
        <section className="space-y-2 border-t border-[#DCDFD8] pt-4">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#4F6648] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#3F5339] whitespace-nowrap"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Compartir esta cuenca por WhatsApp</span>
          </a>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#DCDFD8] bg-white px-3 text-xs font-semibold text-[#1C1E1D] transition-colors hover:border-[#4F6648] whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#4F6648] shrink-0" aria-hidden="true" />
                  <span className="text-[#4F6648]">Enlace copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Copiar enlace</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => downloadWatershedCard(selection)}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#DCDFD8] bg-white px-3 text-xs font-semibold text-[#1C1E1D] transition-colors hover:border-[#1F6A87] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Tarjeta PNG</span>
            </button>
          </div>
        </section>
      </div>
    );
  };

  return (
    <>
      {/* Desktop right-hand editorial dossier */}
      <aside
        aria-label="Ficha de cuenca hidrográfica"
        className="hidden lg:flex h-full w-[396px] xl:w-[424px] shrink-0 flex-col border-l border-[#DCDFD8] bg-[#F8F9F6] overflow-y-auto editorial-scroll"
      >
        {renderBody()}
      </aside>

      {/* Mobile collapsible bottom sheet */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-[#DCDFD8] bg-[#F8F9F6] shadow-[0_-8px_24px_rgba(28,30,29,0.10)]">
        <button
          type="button"
          onClick={() => setMobileExpanded((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left"
          aria-expanded={mobileExpanded}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <MapPin
              className={`h-4 w-4 shrink-0 ${selection ? 'text-[#9E6630]' : 'text-[#4F6648]'}`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-[#1C1E1D]">
                {selection ? selection.nomSzh : 'Toca el mapa para ubicar tu cuenca'}
              </p>
              <p className="truncate text-[11px] text-[#5E6560]">
                {selection
                  ? `${getDisplayAhName(selection.nomAh)} · ${formatAreaKm2(selection.areaKm2)}`
                  : 'O despliega para ver lugares de ejemplo'}
              </p>
            </div>
          </div>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#ECEEE8] text-[#2E3330]">
            {mobileExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </span>
        </button>

        {mobileExpanded && (
          <div className="max-h-[68vh] overflow-y-auto border-t border-[#DCDFD8] editorial-scroll">
            {renderBody()}
          </div>
        )}
      </div>
    </>
  );
}
