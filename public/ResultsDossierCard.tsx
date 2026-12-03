import { useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Focus,
  Layers,
  MapPin,
  Mountain,
  Share2,
  Waves,
  X,
} from 'lucide-react';
import type {
  NearbyStream,
  PomcaCuencaItem,
  RiverProfile,
  SelectedWatershedState,
} from '../types/watershed';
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

function getBasinKicker(nomSzh: string, origin: SelectedWatershedState['origin']): string {
  if (origin !== 'gps') return 'Cuenca hidrográfica';
  const norm = normalizeText(nomSzh);
  if (/^(quebrada|cienaga|laguna|sierra|isla|bahia|boca|hoyada)\b/.test(norm)) {
    return 'Estás en la cuenca de la';
  }
  if (/^(directos|otros|rios|quebradas|arroyos|canos|islas)\b/.test(norm)) {
    return 'Estás en la cuenca de';
  }
  return 'Estás en la cuenca del';
}

function stripHydroPrefix(name: string): string {
  return normalizeText(name)
    .replace(/^(rio|quebrada|cano|arroyo|cuenca|subzona|vertiente|macrocuenca)\s+/i, '')
    .trim();
}

function getPhaseBadgeStyle(fase: string): string {
  const norm = normalizeText(fase);
  if (norm === 'aprobado') {
    return 'border-[#B8C9AF] bg-[#EDF2EA] text-[#3B4E35]';
  }
  if (
    norm.includes('formulacion') ||
    norm.includes('prospectiva') ||
    norm.includes('diagnostico') ||
    norm.includes('aprestamiento')
  ) {
    return 'border-[#C6DCE3] bg-[#EDF5F8] text-[#15546D]';
  }
  if (norm.includes('actividades previas')) {
    return 'border-[#E2CCB4] bg-[#FBF4EC] text-[#7D4F21]';
  }
  return 'border-[#D4D7D0] bg-[#F3F4F0] text-[#545B57]';
}

/**
 * Cubic Bezier evaluation for the mountain-to-valley river profile curve
 * so the user's elevation marker always rests accurately on the terrain slope.
 */
function evalCubic(t: number, p0: number, p1: number, p2: number, p3: number): number {
  const mt = 1 - t;
  return (
    mt * mt * mt * p0 +
    3 * mt * mt * t * p1 +
    3 * mt * t * t * p2 +
    t * t * t * p3
  );
}

interface AltitudinalProfileGraphicProps {
  riverProfile: RiverProfile | null;
  elevationMeters: number | null;
  altFloor: string | null;
  placeLabel?: string;
}

function AltitudinalProfileGraphic({
  riverProfile,
  elevationMeters,
  altFloor,
  placeLabel,
}: AltitudinalProfileGraphicProps) {
  const highM = riverProfile
    ? Math.max(riverProfile.altitudNacimientoM, riverProfile.altitudDesembocaduraM + 50)
    : 4000;
  const lowM = riverProfile ? Math.min(riverProfile.altitudDesembocaduraM, highM - 50) : 0;

  let t = 0.5;
  if (elevationMeters !== null) {
    const raw = (highM - elevationMeters) / (highM - lowM);
    t = Math.max(0.14, Math.min(0.86, raw));
  }

  // Smooth river descent curve from high mountain origin (56, 44) to valley/mouth (584, 134)
  const x0 = 56, y0 = 44;
  const x1 = 195, y1 = 56;
  const x2 = 340, y2 = 128;
  const x3 = 584, y3 = 134;

  const userX = evalCubic(t, x0, x1, x2, x3);
  const userY = evalCubic(t, y0, y1, y2, y3);

  // Determine badge alignment so it never clips left or right edges
  const badgeAnchor = t < 0.28 ? 'start' : t > 0.72 ? 'end' : 'middle';
  const badgeX = t < 0.28 ? userX - 10 : t > 0.72 ? userX + 10 : userX;

  return (
    <div className="rounded-xl border border-[#E0E3DC] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex flex-wrap items-center gap-1.5 font-display text-xs font-semibold text-[#1C1E1D]">
          <Mountain className="h-3.5 w-3.5 text-[#647759]" aria-hidden="true" />
          <span>
            {riverProfile
              ? `Perfil altitudinal · ${riverProfile.rioPrincipal}`
              : 'Perfil altitudinal del territorio'}
          </span>
          {riverProfile?.longitudKm && riverProfile.longitudKm > 0 && (
            <span className="rounded-full bg-[#EDF2EA] px-2 py-0.5 font-mono-tabular text-[10.5px] font-medium text-[#3F5339]">
              ~{riverProfile.longitudKm.toLocaleString('es-CO')} km de recorrido
            </span>
          )}
        </span>
        {elevationMeters !== null && (
          <span className="font-mono-tabular text-[11px] font-semibold text-[#C84B31]">
            {elevationMeters.toLocaleString('es-CO')} m s. n. m.
            {altFloor ? ` · ${altFloor}` : ''}
          </span>
        )}
      </div>

      {/* Editorial mountain-to-river SVG cross-section */}
      <div className="mt-2.5 w-full overflow-hidden rounded-lg bg-[#F8F9F6]/80">
        <svg
          viewBox="0 0 640 168"
          className="block h-auto w-full"
          role="img"
          aria-label="Perfil topográfico de la cuenca desde el nacimiento hasta la desembocadura"
        >
          <defs>
            <linearGradient id="basin-slope-fill" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#647759" stopOpacity="0.24" />
              <stop offset="52%" stopColor="#B17F4D" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#6BA4AC" stopOpacity="0.22" />
            </linearGradient>
            <linearGradient id="river-line-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4F6648" />
              <stop offset="55%" stopColor="#5596A0" />
              <stop offset="100%" stopColor="#1B5872" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal elevation reference lines */}
          <line x1="20" y1="44" x2="620" y2="44" stroke="#E5E8E0" strokeWidth="1" strokeDasharray="3 4" />
          <line x1="20" y1="90" x2="620" y2="90" stroke="#E5E8E0" strokeWidth="1" strokeDasharray="3 4" />
          <line x1="20" y1="134" x2="620" y2="134" stroke="#E5E8E0" strokeWidth="1" strokeDasharray="3 4" />

          {/* Distant mountain silhouettes in background */}
          <path
            d="M 0 156 L 0 58 Q 34 20 68 38 Q 108 18 158 54 Q 212 74 268 96 Q 340 116 420 124 L 640 132 L 640 156 Z"
            fill="#647759"
            fillOpacity="0.08"
          />

          {/* Primary watershed slope silhouette */}
          <path
            d={`M 0 156 L 0 52 Q 26 36 ${x0} ${y0} C ${x1} ${y1}, ${x2} ${y2}, ${x3} ${y3} L 640 136 L 640 156 Z`}
            fill="url(#basin-slope-fill)"
          />

          {/* Water course descending along the slope */}
          <path
            d={`M ${x0} ${y0} C ${x1} ${y1}, ${x2} ${y2}, ${x3} ${y3}`}
            fill="none"
            stroke="url(#river-line-grad)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          {/* Origin marker (Nacimiento) */}
          <line x1={x0} y1={y0} x2={x0} y2={148} stroke="#647759" strokeWidth="1" strokeDasharray="2 2" opacity="0.65" />
          <circle cx={x0} cy={y0} r="5.5" fill="#4F6648" stroke="#FFFFFF" strokeWidth="2" />
          <text x={x0} y={24} textAnchor="start" fontSize="10.5" fontWeight="700" fill="#3F5339" fontFamily="Outfit, sans-serif">
            Nacimiento
          </text>
          <text x={x0} y={36} textAnchor="start" fontSize="10" fill="#5E6560" fontFamily="IBM Plex Mono, monospace">
            {riverProfile ? `${riverProfile.altitudNacimientoM.toLocaleString('es-CO')} m` : 'Alta montaña'}
          </text>

          {/* Mouth marker (Desembocadura) */}
          <line x1={x3} y1={y3} x2={x3} y2={148} stroke="#1B5872" strokeWidth="1" strokeDasharray="2 2" opacity="0.65" />
          <circle cx={x3} cy={y3} r="5.5" fill="#1B5872" stroke="#FFFFFF" strokeWidth="2" />
          <text x={x3} y={110} textAnchor="end" fontSize="10.5" fontWeight="700" fill="#1B5872" fontFamily="Outfit, sans-serif">
            Desembocadura
          </text>
          <text x={x3} y={122} textAnchor="end" fontSize="10" fill="#5E6560" fontFamily="IBM Plex Mono, monospace">
            {riverProfile ? `${riverProfile.altitudDesembocaduraM.toLocaleString('es-CO')} m` : '0 m'}
          </text>

          {/* User reference location pin */}
          {elevationMeters !== null && (
            <g>
              <line
                x1={userX}
                y1={userY}
                x2={userX}
                y2={148}
                stroke="#C84B31"
                strokeWidth="1.4"
                strokeDasharray="2.5 2.5"
              />
              <circle cx={userX} cy={userY} r="11" fill="#C84B31" fillOpacity="0.18" />
              <circle cx={userX} cy={userY} r="6.5" fill="#C84B31" stroke="#FFFFFF" strokeWidth="2.2" />
              <text
                x={badgeX}
                y={Math.max(22, userY - 24)}
                textAnchor={badgeAnchor}
                fontSize="11"
                fontWeight="700"
                fill="#A83820"
                fontFamily="Outfit, sans-serif"
              >
                {placeLabel && placeLabel.length <= 22 ? placeLabel : 'Tu punto'}
              </text>
              <text
                x={badgeX}
                y={Math.max(34, userY - 12)}
                textAnchor={badgeAnchor}
                fontSize="10.5"
                fontWeight="600"
                fill="#1C1E1D"
                fontFamily="IBM Plex Mono, monospace"
              >
                {elevationMeters.toLocaleString('es-CO')} m
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Concise caption for origin & mouth geography */}
      {riverProfile ? (
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11px] text-[#4A504D]">
          <div>
            <span className="font-semibold text-[#3F5339]">Aguas arriba (Nacimiento): </span>
            <span className="text-[#5E6560]">{riverProfile.nacimiento}</span>
          </div>
          <div className="sm:text-right">
            <span className="font-semibold text-[#1B5872]">Aguas abajo (Desembocadura): </span>
            <span className="text-[#5E6560]">{riverProfile.desembocadura}</span>
          </div>
        </div>
      ) : (
        <div className="mt-2 flex items-center justify-between text-[11px] text-[#5E6560]">
          <span>Zona alta · Recarga (páramos y bosques de niebla)</span>
          <span>Zona baja · Descarga</span>
        </div>
      )}
    </div>
  );
}

function PomcaSubBasinCard({ item }: { item: PomcaCuencaItem }) {
  return (
    <div className="rounded-lg border border-[#E0E3DC] bg-white p-3.5 text-xs text-[#3A3F3D]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 font-mono-tabular text-[11px] text-[#5E6560]">
            <span>Cód. {item.codigo}</span>
            <span aria-hidden="true">·</span>
            <span>
              {item.esNivelSubsiguiente ? 'Nivel Subsiguiente (NSS)' : 'Subzona Hidrográfica (SZH)'}
            </span>
            {item.areaHa && item.areaHa > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{item.areaHa.toLocaleString('es-CO')} ha</span>
              </>
            )}
          </div>
          <div className="mt-0.5 font-display text-sm font-bold text-[#1C1E1D]">
            {item.nombre}
          </div>
        </div>

        <span
          className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 font-display text-[11px] font-semibold ${getPhaseBadgeStyle(item.fase)}`}
        >
          POMCA · {item.fase}
        </span>
      </div>

      <dl className="mt-2.5 grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2 text-[11px]">
        {(item.autoridadLider || item.comisionConjunta) && (
          <div>
            <dt className="text-[#646B66]">Autoridad ambiental</dt>
            <dd className="font-medium text-[#1C1E1D]">
              {item.autoridadLider ? item.autoridadLider : 'Comisión Conjunta'}
              {item.comisionConjunta && item.autoridadLider ? ` · ${item.comisionConjunta}` : ''}
              {item.comisionConjunta && !item.autoridadLider ? ` (${item.comisionConjunta})` : ''}
            </dd>
          </div>
        )}

        {item.departamentos && (
          <div>
            <dt className="text-[#646B66]">Jurisdicción departamental</dt>
            <dd className="font-medium text-[#1C1E1D]">{item.departamentos}</dd>
          </div>
        )}

        {item.resolucion && (
          <div className="sm:col-span-2">
            <dt className="text-[#646B66]">Acto administrativo de adopción</dt>
            <dd className="font-mono-tabular text-[#1C1E1D]">
              {item.resolucion}
              {item.anioResolucion ? ` (${item.anioResolucion})` : ''}
            </dd>
          </div>
        )}
      </dl>

      {item.municipios && item.municipios.length > 0 && (
        <div className="mt-2.5 border-t border-[#ECEEE9] pt-2 text-[11px]">
          <span className="font-semibold text-[#1C1E1D]">Municipios que comparten la cuenca: </span>
          <span className="text-[#4A504D]">{item.municipios.join(', ')}.</span>
        </div>
      )}

      {item.microcuencas && item.microcuencas.length > 0 && (
        <div className="mt-2 text-[11px]">
          <span className="font-semibold text-[#1C1E1D]">Microcuencas principales: </span>
          <span className="text-[#4A504D]">{item.microcuencas.join(', ')}.</span>
        </div>
      )}

      {item.nota && (
        <p className="mt-2 border-t border-[#ECEEE9] pt-2 text-[11px] leading-relaxed text-[#3A3F3D]">
          {item.nota}
        </p>
      )}

      {item.observacion && (
        <p className="mt-1.5 text-[11px] italic text-[#5E6560]">{item.observacion}</p>
      )}
    </div>
  );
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
  const [techExpanded, setTechExpanded] = useState(false);

  const nearest = selection.analysis.caucesOrdenados[0];
  const nearbyList = selection.analysis.caucesOrdenados.slice(0, 4);
  const activeStreamId = selection.highlightedStreamId ?? nearest?.id ?? null;
  const altFloor = getAltitudinalFloor(selection.elevationMeters);
  const pomcaList = selection.pomcaCuencas ?? [];
  const riverProfile = selection.riverProfile ?? null;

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
            <p className="font-mono-tabular text-[11px] text-[#9E6630]">Cuenca hidrográfica</p>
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
                className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[#E9C5BC] bg-[#FDF3F0] px-3 py-2 text-left transition-colors hover:bg-[#FAE7E2]"
              >
                <span className="truncate font-semibold text-[#A83820]">{nearest.nombre}</span>
                <span className="ml-2 shrink-0 font-mono-tabular text-[11px] text-[#C84B31]">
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
      ? `/amenazas-en-cuencas.html?szh=${encodeURIComponent(selection.codSzh)}`
      : '/amenazas-en-cuencas.html';

  const basePointLabel = selection.placeLabel || 'Punto consultado';
  const pointNodeLabel =
    selection.elevationMeters !== null
      ? `${basePointLabel} (${selection.elevationMeters.toLocaleString('es-CO')} m s. n. m.)`
      : basePointLabel;

  const rawFlowSteps: FlowStep[] = [
    {
      id: 'punto',
      label: pointNodeLabel,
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

  const primaryPomca = pomcaList[0];

  return (
    <article
      aria-live="polite"
      className="mt-6 rounded-xl border border-[#D4D7D0] bg-[#F9F9F7] p-5 sm:p-7 shadow-[0_10px_28px_rgba(28,30,29,0.05)]"
    >
      {/* Top row: Clean citizen-focused header + quick map view actions */}
      <div className="flex flex-col gap-4 border-b border-[#D4D7D0] pb-5 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <p className="font-display text-sm sm:text-base font-semibold text-[#9E6630]">
            {getBasinKicker(selection.nomSzh, selection.origin)}
          </p>
          <h3 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-[#1C1E1D]">
            {selection.nomSzh}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5E6560]">
            <span>
              Macrocuenca <strong className="font-semibold text-[#1C1E1D]">{ahDisplay}</strong>
            </span>
            {selection.elevationMeters !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {selection.elevationMeters.toLocaleString('es-CO')} m s. n. m.
                  {altFloor ? ` (${altFloor})` : ''}
                </span>
              </>
            )}
            <button
              type="button"
              onClick={onExploreMacroPedagogy}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#4F6045] underline underline-offset-2 hover:text-[#1C1E1D]"
            >
              <span>Conocer macrocuenca</span>
              <ArrowDown className="h-3 w-3 shrink-0" aria-hidden="true" />
            </button>
          </div>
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

      {/* Main 2-column editorial layout */}
      <div className="mt-5 grid grid-cols-1 gap-7 lg:grid-cols-[1.35fr_1fr] lg:items-start">
        <div className="space-y-6">
          {/* 1. Citizen Narrative */}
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

          {/* 2. Clickable Hydrological Flow Chain */}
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
                        ? 'font-medium text-[#C84B31] decoration-[#C84B31]/60 hover:text-[#982E18]'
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

          {/* 3. Graphic Mountain-to-Mouth Altitudinal Profile */}
          <AltitudinalProfileGraphic
            riverProfile={riverProfile}
            elevationMeters={selection.elevationMeters}
            altFloor={altFloor}
            placeLabel={selection.placeLabel}
          />

          {/* 5. Interactive nearby streams (with matching #C84B31 highlight color) */}
          {nearbyList.length > 0 && (
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs font-semibold text-[#1C1E1D]">
                  Cauces más cercanos al punto
                </p>
                <span className="text-[11px] text-[#646B66]">
                  Haz clic en un cauce para resaltarlo en rojo terracota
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
                          ? 'border-[#C84B31] bg-[#FDF3F0]'
                          : 'border-[#D4D7D0] bg-white hover:border-[#C84B31]/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {isActive && (
                            <span
                              className="h-2 w-2 shrink-0 rounded-full bg-[#C84B31]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate font-display text-sm font-semibold text-[#1C1E1D]">
                            {stream.nombre}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#5E6560]">
                          {stream.tipo === 'rio' ? 'Río principal' : 'Quebrada local'}
                          {i === 0 ? ' · Más cercano' : ''}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-mono-tabular text-xs font-semibold ${
                          isActive ? 'text-[#A83820]' : 'text-[#1B5872]'
                        }`}
                      >
                        {formatDistance(stream.distanciaMetros)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

        </div>

        {/* Right column: Nested Scale Diagram + Community Sharing */}
        <div className="space-y-6">
          {/* 4. Graphic Nested Scale Diagram (Macrocuenca > Zona > Subzona > Tu entorno) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs font-semibold text-[#1C1E1D]">
                Tu lugar dentro de la gran cuenca
              </p>
              <span className="text-[11px] text-[#646B66]">
                Toca cualquier escala para verla en el mapa
              </span>
            </div>

            {/* Level 1: Macrocuenca (outermost territorial container) */}
            <div className="rounded-xl border border-[#C6D5DC] bg-[#F2F7F9] p-3 transition-colors">
              <button
                type="button"
                onClick={onFocusMacrocuenca}
                className="group flex w-full cursor-pointer items-center justify-between gap-2 text-left"
              >
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#1B5872]">
                    Macrocuenca · Gran vertiente
                  </span>
                  <span className="font-display text-sm font-bold text-[#1C1E1D] group-hover:text-[#1B5872]">
                    {ahDisplay}
                  </span>
                </div>
                <span className="shrink-0 text-[11px] font-medium text-[#1B5872] opacity-80 group-hover:opacity-100 group-hover:underline">
                  Ver escala →
                </span>
              </button>

              {/* Level 2: Zona Hidrográfica (nested inside Macrocuenca) */}
              <div className="mt-2.5 rounded-lg border border-[#C8D4C2] bg-[#F5F8F3] p-3">
                <button
                  type="button"
                  onClick={onFocusZona}
                  className="group flex w-full cursor-pointer items-center justify-between gap-2 text-left"
                >
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#4F6045]">
                      Zona hidrográfica · Sistema regional
                    </span>
                    <span className="font-display text-sm font-bold text-[#1C1E1D] group-hover:text-[#4F6045]">
                      {selection.nomZh}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-[#4F6045] opacity-80 group-hover:opacity-100 group-hover:underline">
                    Ver escala →
                  </span>
                </button>

                {/* Level 3: Subzona Hidrográfica (nested inside Zona) */}
                <div className="mt-2.5 rounded-lg border border-[#DFCBB5] bg-[#FCF8F3] p-3">
                  <button
                    type="button"
                    onClick={onZoomToBasin}
                    className="group flex w-full cursor-pointer items-center justify-between gap-2 text-left"
                  >
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#8C5623]">
                        Tu cuenca · Subzona hidrográfica
                      </span>
                      <span className="font-display text-sm font-bold text-[#1C1E1D] group-hover:text-[#8C5623]">
                        {selection.nomSzh}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium text-[#8C5623] opacity-80 group-hover:opacity-100 group-hover:underline">
                      Ver cuenca →
                    </span>
                  </button>

                  {/* Level 4: Local point & nearest stream (innermost core) */}
                  <button
                    type="button"
                    onClick={nearest ? () => onSelectStream(nearest) : onFocusPoint}
                    className="mt-2.5 flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-[#E9C5BC] bg-white px-3 py-2 text-left transition-colors hover:border-[#C84B31] hover:bg-[#FDF3F0]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C84B31]" aria-hidden="true" />
                      <div className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#A83820]">
                          Tu entorno inmediato
                        </span>
                        <span className="block truncate font-display text-xs font-bold text-[#1C1E1D]">
                          {nearest
                            ? `${nearest.nombre} (${formatDistance(nearest.distanciaMetros)})`
                            : basePointLabel}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-semibold text-[#C84B31]">
                      Ubicar →
                    </span>
                  </button>
                </div>
              </div>
            </div>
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

          <div className="mt-2 border-t border-[#E6E9E1] pt-4">
            <div className="rounded-lg border border-[#E2CCB4] bg-[#FBF4EC] p-3.5">
              <p className="font-display text-xs font-bold uppercase tracking-wide text-[#8C5623]">
                Diagnóstico de esta cuenca
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#4F3820]">
                Revisa si el agua alcanza en verano, su desgaste ambiental, páramos, áreas protegidas y población rural.
              </p>
              <a
                href={healthHref}
                className="mt-2.5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#B17F4D] px-4 font-display text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#96673A] whitespace-nowrap"
              >
                <span>Ver amenazas y salud de esta cuenca</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* Full-width bottom accordion: Technical & Regulatory Dossier */}
      <div className="mt-6">
        {/* 6. Collapsible Technical & Regulatory Dossier (IDEAM codes, coords, area, POMCA) */}
          <div className="rounded-xl border border-[#DCE0D8] bg-[#F3F5F0]">
            <button
              type="button"
              onClick={() => setTechExpanded((v) => !v)}
              aria-expanded={techExpanded}
              className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#ECEFE8] rounded-xl"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText className="h-4 w-4 shrink-0 text-[#4F6045]" aria-hidden="true" />
                <div className="min-w-0">
                  <span className="block font-display text-xs font-semibold text-[#1C1E1D]">
                    Información técnica y ordenamiento (IDEAM / POMCA)
                  </span>
                  <span className="block truncate font-mono-tabular text-[11px] text-[#5E6560]">
                    Cód. {selection.codSzh} · {formatAreaKm2(selection.areaKm2)}
                    {primaryPomca ? ` · POMCA ${primaryPomca.fase}` : ''}
                  </span>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 font-display text-xs font-semibold text-[#4F6045]">
                <span>{techExpanded ? 'Ocultar' : 'Ver datos'}</span>
                {techExpanded ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
            </button>

            {techExpanded && (
              <div className="space-y-4 border-t border-[#DCE0D8] px-4 py-4">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 text-xs">
                  <div>
                    <dt className="text-[11px] text-[#646B66]">Área Hidrográfica (IDEAM)</dt>
                    <dd className="mt-0.5 font-mono-tabular font-medium text-[#1C1E1D]">
                      {ahDisplay} · Cód. {selection.codAh}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#646B66]">Zona Hidrográfica (IDEAM)</dt>
                    <dd className="mt-0.5 font-mono-tabular font-medium text-[#1C1E1D]">
                      {selection.nomZh} · Cód. {selection.codZh}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#646B66]">Subzona Hidrográfica (IDEAM)</dt>
                    <dd className="mt-0.5 font-mono-tabular font-medium text-[#1C1E1D]">
                      {selection.nomSzh} · Cód. {selection.codSzh}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#646B66]">Área de drenaje</dt>
                    <dd className="mt-0.5 font-mono-tabular font-medium text-[#1C1E1D]">
                      {formatAreaKm2(selection.areaKm2)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#646B66]">Coordenadas del punto</dt>
                    <dd className="mt-0.5 font-mono-tabular font-medium text-[#1C1E1D]">
                      {formatCoords(selection.point)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#646B66]">Cauces nombrados en subzona</dt>
                    <dd className="mt-0.5 font-mono-tabular font-medium text-[#1C1E1D]">
                      {selection.loadingQuebradas ? '…' : totalNamed > 0 ? totalNamed : '—'}
                    </dd>
                  </div>
                </dl>

                {pomcaList.length > 0 && (
                  <div className="space-y-2 border-t border-[#DCE0D8] pt-3">
                    <p className="font-mono-tabular text-[11px] font-medium text-[#545B57]">
                      Nivel 4 · Cuenca / Nivel subsiguiente objeto de ordenación (POMCA)
                    </p>
                    {pomcaList.map((pomcaItem) => (
                      <PomcaSubBasinCard
                        key={`${pomcaItem.codigo}-${pomcaItem.nombre}`}
                        item={pomcaItem}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
      </div>
    </article>
  );
}
