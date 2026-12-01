import { useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Focus,
  Layers,
  Share2,
  Waves,
  X,
} from 'lucide-react';
import type { NearbyStream, SelectedWatershedState } from '../types/watershed';
import {
  formatAreaKm2,
  formatCoords,
  formatDistance,
  getAltitudinalFloor,
  getDisplayAhName,
  normalizeText,
} from '../utils/geo';
import { downloadWatershedCard } from '../utils/shareCard';

interface ResultsDossierCardProps {
  selection: SelectedWatershedState;
  descriptions: Record<string, string>;
  shareUrl: string;
  showZhContext: boolean;
  isFullscreen: boolean;
  onToggleZhContext: () => void;
  onZoomToBasin: () => void;
  onZoomToStreams: () => void;
  onFocusPoint: () => void;
  onFocusZona: () => void;
  onFocusMacrocuenca: () => void;
  onExploreMacroPedagogy: () => void;
  onSelectStream: (stream: NearbyStream) => void;
  onClearSelection: () => void;
}

interface FlowStep {
  id: string;
  label: string;
  role: 'punto' | 'cauce' | 'subzona' | 'zona' | 'macrocuenca';
  onClick: () => void;
}

function stripHydroPrefix(name: string): string {
  return normalizeText(name)
    .replace(/^(rio|quebrada|cano|arroyo|cuenca|subzona|vertiente|macrocuenca)\s+/i, '')
    .trim();
}

export function ResultsDossierCard({
  selection,
  descriptions,
  shareUrl,
  showZhContext,
  isFullscreen,
  onToggleZhContext,
  onZoomToBasin,
  onZoomToStreams,
  onFocusPoint,
  onFocusZona,
  onFocusMacrocuenca,
  onExploreMacroPedagogy,
  onSelectStream,
  onClearSelection,
}: ResultsDossierCardProps) {
  const [copied, setCopied] = useState(false);
  const [collapsedFs, setCollapsedFs] = useState(false);

  const nearest = selection.analysis.caucesOrdenados[0];
  const nearbyList = selection.analysis.caucesOrdenados.slice(0, 4);
  const activeStreamId = selection.highlightedStreamId ?? nearest?.id ?? null;
  const altFloor = getAltitudinalFloor(selection.elevationMeters);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  if (isFullscreen) {
    return (
      <aside
        aria-label="Ficha resumida de cuenca"
        className="fixed bottom-4 right-4 z-[110] w-[calc(100vw-2rem)] max-w-sm rounded-xl border border-[#D4D7D0] bg-[#F9F9F7]/96 shadow-xl backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            <p className="font-mono-tabular text-[11px] text-[#9E6630]">
              Subzona Hidrográfica · Cód. {selection.codSzh}
            </p>
            <h3 className="truncate font-display text-base font-bold text-[#1C1E1D]">
              {selection.nomSzh}
            </h3>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setCollapsedFs((v) => !v)}
              aria-label={collapsedFs ? 'Expandir ficha' : 'Minimizar ficha'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#3A3F3D] hover:bg-black/5"
            >
              {collapsedFs ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Limpiar selección"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#3A3F3D] hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!collapsedFs && (
          <div className="space-y-3 border-t border-[#D4D7D0] px-4 py-3 text-xs text-[#3A3F3D]">
            <div className="flex items-center justify-between gap-2 font-mono-tabular text-[#545B57]">
              <span>{formatAreaKm2(selection.areaKm2)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {selection.elevationMeters !== null
                  ? `${selection.elevationMeters.toLocaleString('es-CO')} m s. n. m.`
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
                <span className="truncate font-semibold text-[#15546D]">{nearest.nombre}</span>
                <span className="ml-2 shrink-0 font-mono-tabular text-[11px] text-[#1B5872]">
                  {formatDistance(nearest.distanciaMetros)}
                </span>
              </button>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onZoomToBasin}
                className="flex-1 cursor-pointer rounded-md border border-[#D4D7D0] bg-white py-1.5 font-semibold text-[#1C1E1D] hover:border-[#647759]"
              >
                Toda la cuenca
              </button>
              <button
                type="button"
                onClick={onZoomToStreams}
                className="flex-1 cursor-pointer rounded-md border border-[#D4D7D0] bg-white py-1.5 font-semibold text-[#1C1E1D] hover:border-[#246E8C]"
              >
                Mis quebradas
              </button>
            </div>
          </div>
        )}
      </aside>
    );
  }

  const customDesc = descriptions[selection.codSzh];
  const totalNamed = selection.analysis.totalNombradosSubzona;
  const countPhrase =
    totalNamed > 1
      ? `donde convergen ${totalNamed} quebradas y ríos nombrados`
      : 'que recoge las aguas de lluvia y nacimientos de estas laderas';
  const sameZhAh = normalizeText(selection.nomZh) === normalizeText(selection.nomAh);
  const ahDisplay = getDisplayAhName(selection.nomAh);

  const narrative =
    customDesc ??
    (selection.nomZh !== 'Sin dato' && selection.nomAh !== 'Sin dato' && !sameZhAh
      ? `Territorio hídrico ${countPhrase} y desciende hacia el sistema de ${selection.nomZh} y la macrocuenca ${ahDisplay}, conectando comunidades aguas arriba y aguas abajo.`
      : `Territorio hídrico ${countPhrase} y alimenta la macrocuenca ${ahDisplay}, uniendo territorios aguas arriba y aguas abajo.`);

  const waStreamPart = nearest
    ? ` Mi cauce más cercano es *${nearest.nombre}* (${formatDistance(nearest.distanciaMetros)}).`
    : '';
  const waText = `Estoy en la cuenca del *${selection.nomSzh}* (macrocuenca ${ahDisplay}).${waStreamPart} Descubre tu cuenca y quiénes se conectan con tu agua en Somos Cuencas: ${shareUrl}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(waText)}`;
  const healthHref =
    selection.codSzh && selection.codSzh !== 'Sin dato'
      ? `visualizador.html?cuenca=${encodeURIComponent(selection.codSzh)}`
      : 'visualizador.html';

  // Build deduplicated & clickable hydrological flow steps
  const rawFlowSteps: FlowStep[] = [
    {
      id: 'punto',
      label: selection.placeLabel || 'Punto consultado',
      role: 'punto',
      onClick: onFocusPoint,
    },
    ...(nearest
      ? [
          {
            id: `cauce-${nearest.id}`,
            label: nearest.nombre,
            role: 'cauce' as const,
            onClick: () => onSelectStream(nearest),
          },
        ]
      : []),
    {
      id: `szh-${selection.codSzh}`,
      label: selection.nomSzh,
      role: 'subzona',
      onClick: onZoomToBasin,
    },
    ...(selection.nomZh !== 'Sin dato'
      ? [
          {
            id: `zh-${selection.codZh}`,
            label: selection.nomZh,
            role: 'zona' as const,
            onClick: onFocusZona,
          },
        ]
      : []),
    {
      id: `ah-${selection.codAh}`,
      label: `Macrocuenca ${ahDisplay}`,
      role: 'macrocuenca',
      onClick: onFocusMacrocuenca,
    },
  ];

  // Remove consecutive duplicate river/basin names (e.g., Río Mocoa -> Río Mocoa)
  const chainSteps: FlowStep[] = [];
  for (const step of rawFlowSteps) {
    const prev = chainSteps[chainSteps.length - 1];
    if (prev) {
      const prevNorm = normalizeText(prev.label);
      const currNorm = normalizeText(step.label);
      const prevCore = stripHydroPrefix(prev.label);
      const currCore = stripHydroPrefix(step.label);
      if (
        prevNorm === currNorm ||
        (prev.role !== 'punto' && prevCore.length >= 4 && prevCore === currCore)
      ) {
        continue;
      }
    }
    chainSteps.push(step);
  }

  return (
    <article
      aria-live="polite"
      className="mt-6 rounded-xl border border-[#D4D7D0] bg-[#F9F9F7] p-5 sm:p-7 shadow-[0_10px_28px_rgba(28,30,29,0.05)]"
    >
      {/* Top row: Header + Scale & Zona toggles */}
      <div className="flex flex-col gap-4 border-b border-[#D4D7D0] pb-5 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono-tabular text-[#5E6560]">
            <span className="font-semibold text-[#9E6630]">
              {selection.origin === 'gps' ? 'Estás en la subzona hidrográfica' : 'Subzona Hidrográfica'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Código {selection.codSzh}</span>
            <span aria-hidden="true">·</span>
            <span>{formatCoords(selection.point)}</span>
          </div>
          <h3 className="mt-1 font-display text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-[#1C1E1D]">
            {selection.nomSzh}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onZoomToBasin}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D4D7D0] bg-white px-3 text-xs font-semibold text-[#1C1E1D] transition-colors hover:border-[#647759] hover:text-[#4F6045] whitespace-nowrap"
          >
            <Focus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Toda la cuenca</span>
          </button>
          <button
            type="button"
            onClick={onZoomToStreams}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D4D7D0] bg-white px-3 text-xs font-semibold text-[#1C1E1D] transition-colors hover:border-[#246E8C] hover:text-[#246E8C] whitespace-nowrap"
          >
            <Waves className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Mis quebradas</span>
          </button>
          <button
            type="button"
            onClick={onToggleZhContext}
            aria-pressed={showZhContext}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
              showZhContext
                ? 'border-[#246E8C] bg-[#EDF5F8] text-[#15546D]'
                : 'border-[#D4D7D0] bg-white text-[#3A3F3D] hover:border-[#246E8C]'
            }`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{showZhContext ? 'Ocultar zona mayor' : 'Ver zona hidrográfica'}</span>
          </button>
        </div>
      </div>

      {/* Main 2-column horizontal layout */}
      <div className="mt-5 grid grid-cols-1 gap-7 lg:grid-cols-[1.45fr_0.9fr] lg:items-start">
        <div className="space-y-5">
          {/* Tabular metrics row */}
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4 border-b border-[#E4E7DF] pb-4">
            <div>
              <dt className="text-[11px] text-[#646B66]">Área de drenaje</dt>
              <dd className="mt-0.5 font-mono-tabular text-base font-medium text-[#1C1E1D]">
                {formatAreaKm2(selection.areaKm2)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#646B66]">Altitud del punto</dt>
              <dd className="mt-0.5 font-mono-tabular text-base font-medium text-[#1C1E1D]">
                {selection.loadingElevation
                  ? '…'
                  : selection.elevationMeters !== null
                    ? `${selection.elevationMeters.toLocaleString('es-CO')} m`
                    : '—'}
              </dd>
              {altFloor && <p className="text-[11px] text-[#646B66]">{altFloor}</p>}
            </div>
            <div>
              <dt className="text-[11px] text-[#646B66]">Cauces nombrados</dt>
              <dd className="mt-0.5 font-mono-tabular text-base font-medium text-[#1C1E1D]">
                {selection.loadingQuebradas ? '…' : totalNamed > 0 ? totalNamed : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#646B66]">Área Hidrográfica</dt>
              <dd className="mt-0.5 font-display text-base font-semibold text-[#1C1E1D]">
                {ahDisplay}
              </dd>
              <button
                type="button"
                onClick={onExploreMacroPedagogy}
                className="mt-0.5 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#4F6045] underline underline-offset-2 hover:text-[#1C1E1D]"
              >
                <span>Conocer macrocuenca</span>
                <ArrowDown className="h-3 w-3 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </dl>

          {/* Narrative */}
          <p className="max-w-[68ch] text-[15px] leading-relaxed text-[#3A3F3D]">
            {narrative}
            {selection.analysis.enRadio1Km.length > 0 && (
              <>
                {' '}
                A 1 km a la redonda fluyen{' '}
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

          {/* Clickable Hydrological flow chain */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs font-semibold text-[#1C1E1D]">Recorrido del agua</p>
              <span className="text-[11px] text-[#646B66]">
                Haz clic en cada tramo para ubicarlo en el mapa
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-y-1.5 text-xs text-[#3A3F3D]">
              {chainSteps.map((step, idx) => (
                <span key={`${step.id}-${idx}`} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={step.onClick}
                    title={`Ubicar "${step.label}" en el mapa`}
                    className={`cursor-pointer underline decoration-dotted underline-offset-4 transition-colors hover:decoration-solid ${
                      step.role === 'punto'
                        ? 'font-medium text-[#9E6630] decoration-[#9E6630]/60 hover:text-[#6E451B]'
                        : step.role === 'macrocuenca'
                          ? 'font-semibold text-[#1B5872] decoration-[#1B5872]/60 hover:text-[#0E3F54]'
                          : 'font-medium text-[#1C1E1D] decoration-[#647759]/70 hover:text-[#4F6045]'
                    }`}
                  >
                    {step.label}
                  </button>
                  {idx < chainSteps.length - 1 && (
                    <span className="mx-2 text-[#9AA098]" aria-hidden="true">
                      →
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>

          {/* Interactive nearby streams */}
          {nearbyList.length > 0 && (
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs font-semibold text-[#1C1E1D]">
                  Cauces más cercanos al punto
                </p>
                <span className="text-[11px] text-[#646B66]">
                  Haz clic en un cauce para resaltarlo en el mapa
                </span>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {nearbyList.map((stream, i) => {
                  const isActive = stream.id === activeStreamId;
                  return (
                    <button
                      key={stream.id}
                      type="button"
                      onClick={() => onSelectStream(stream)}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'border-[#246E8C] bg-[#EDF5F8]'
                          : 'border-[#D4D7D0] bg-white hover:border-[#246E8C]/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-display text-sm font-semibold text-[#1C1E1D]">
                          {stream.nombre}
                        </div>
                        <div className="text-[11px] text-[#5E6560]">
                          {stream.tipo === 'rio' ? 'Río principal' : 'Quebrada local'}
                          {i === 0 ? ' · Más cercano' : ''}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono-tabular text-xs font-semibold text-[#1B5872]">
                        {formatDistance(stream.distanciaMetros)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Community Sharing & Actions */}
        <div className="flex flex-col gap-3 rounded-xl border border-[#E2E5DD] bg-white p-5">
          <p className="font-display text-sm font-semibold text-[#1C1E1D]">
            Comparte y profundiza
          </p>
          <p className="text-xs leading-relaxed text-[#5E6560]">
            El enlace compartido abre exactamente este punto y su divisoria de aguas para cualquier
            persona que lo reciba.
          </p>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#647759] px-4 font-display text-sm font-semibold text-white transition-colors hover:bg-[#4F6045] whitespace-nowrap"
          >
            <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Compartir cuenca</span>
          </a>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#D4D7D0] bg-[#F9F9F7] px-3 font-display text-xs font-semibold text-[#1C1E1D] transition-colors hover:border-[#647759] whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#4F6045] shrink-0" aria-hidden="true" />
                  <span className="text-[#4F6045]">Copiado</span>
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
              onClick={() => downloadWatershedCard(selection, customDesc)}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#D4D7D0] bg-[#F9F9F7] px-3 font-display text-xs font-semibold text-[#1C1E1D] transition-colors hover:border-[#246E8C] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Tarjeta PNG</span>
            </button>
          </div>

          <div className="mt-2 border-t border-[#E6E9E1] pt-3.5 flex items-center justify-between gap-2">
            <a
              href={healthHref}
              onClick={(e) => {
                if (window.location.hostname.includes('run.app') || window.location.hostname === 'localhost') {
                  e.preventDefault();
                  onToggleZhContext();
                }
              }}
              className="inline-flex items-center gap-1.5 border-b border-[#1C1E1D] pb-0.5 font-display text-sm font-semibold text-[#1C1E1D] transition-colors hover:border-[#647759] hover:text-[#647759]"
            >
              <span>Averigua la salud de tu cuenca</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
