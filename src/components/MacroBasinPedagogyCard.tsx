import type { MouseEvent } from 'react';
import { ArrowDown, ChevronDown, ChevronUp, Compass, Layers, MessageCircle } from 'lucide-react';
import { getMacroBasinPedagogy } from '../data/macroBasinsPedagogy';

interface MacroBasinPedagogyCardProps {
  nomAh: string;
  expanded: boolean;
  onToggleExpanded: () => void;
  onLocateMacroBasin?: () => void;
}

const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029VbFICPpCMY0DvbivVi32';

export function MacroBasinPedagogyCard({
  nomAh,
  expanded,
  onToggleExpanded,
  onLocateMacroBasin,
}: MacroBasinPedagogyCardProps) {
  const data = getMacroBasinPedagogy(nomAh);
  if (!data) return null;

  const handleScrollToChannels = (e: MouseEvent<HTMLAnchorElement>) => {
    const footerEl = document.getElementById('canales');
    if (footerEl) {
      e.preventDefault();
      footerEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      id="pedagogia-macrocuenca"
      aria-labelledby="titulo-pedagogia-macrocuenca"
      className="mt-6 rounded-xl border border-[#D4D7D0] bg-[#F9F9F7] p-5 sm:p-7 shadow-[0_8px_24px_rgba(28,30,29,0.04)]"
    >
      <div className="flex flex-col gap-4 border-b border-[#D4D7D0] pb-5 md:flex-row md:items-start md:justify-between">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 font-display text-xs font-semibold text-white"
              style={{ backgroundColor: data.color }}
            >
              <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Pedagogía de cuenca</span>
            </span>
            <span className="font-mono-tabular text-xs text-[#5E6560]">
              Área Hidrográfica (Macrocuenca) · Código {data.codAh}
            </span>
          </div>

          <h3
            id="titulo-pedagogia-macrocuenca"
            className="mt-2 font-display text-xl sm:text-2xl font-bold tracking-tight text-[#1C1E1D]"
          >
            Macrocuenca {data.nombre}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#3A3F3D]">{data.tagline}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onLocateMacroBasin && (
            <button
              type="button"
              onClick={onLocateMacroBasin}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#D4D7D0] bg-white px-3 text-xs font-semibold text-[#1C1E1D] transition-colors hover:border-[#647759] hover:text-[#4F6045] whitespace-nowrap"
            >
              <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Ubicar en el mapa</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-expanded={expanded}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#647759]/40 bg-[#EDF2EA] px-3.5 text-xs font-semibold text-[#3F5339] transition-colors hover:bg-[#E1EAD9] whitespace-nowrap"
          >
            <span>{expanded ? 'Contraer lectura territorial' : 'Profundizar lectura territorial'}</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Síntesis siempre visible */}
      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div>
          <h4 className="font-display text-sm font-semibold text-[#1C1E1D]">
            Cómo fluye el agua (gradiente altitudinal)
          </h4>
          <p className="mt-1.5 text-sm leading-relaxed text-[#3A3F3D]">
            {data.gradienteHidrico}
          </p>
        </div>
        <div>
          <h4 className="font-display text-sm font-semibold text-[#1C1E1D]">
            Por qué es vital para la cohabitación territorial
          </h4>
          <p className="mt-1.5 text-sm leading-relaxed text-[#3A3F3D]">
            {data.porQueImporta}
          </p>
        </div>
      </div>

      {/* Bloque expandible de lectura por escala y vinculación en canales */}
      {expanded && (
        <div className="mt-6 space-y-6 border-t border-[#E4E7DF] pt-6">
          <div>
            <h4 className="font-display text-sm font-semibold text-[#1C1E1D]">
              Lectura según tu posición en la cuenca
            </h4>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-[#E2E5DD] bg-white p-4">
                <p className="font-mono-tabular text-[11px] font-medium text-[#4F6045]">
                  01 · Parte alta (zona de recarga)
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#3A3F3D]">
                  {data.lecturaEscala.alta}
                </p>
              </div>
              <div className="rounded-lg border border-[#E2E5DD] bg-white p-4">
                <p className="font-mono-tabular text-[11px] font-medium text-[#9E6630]">
                  02 · Parte media (zona de tránsito)
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#3A3F3D]">
                  {data.lecturaEscala.media}
                </p>
              </div>
              <div className="rounded-lg border border-[#E2E5DD] bg-white p-4">
                <p className="font-mono-tabular text-[11px] font-medium text-[#1B5872]">
                  03 · Parte baja (zona de descarga)
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#3A3F3D]">
                  {data.lecturaEscala.baja}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.15fr]">
            <div className="rounded-lg border border-[#E6D5C3] bg-[#FBF6F0] p-4">
              <h4 className="font-display text-sm font-semibold text-[#6E451B]">
                Tensiones socioambientales frecuentes
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4F3820]">
                {data.tensionesSocioambientales}
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-lg border border-[#D4DDD0] bg-[#F2F5EF] p-4">
              <div>
                <h4 className="font-display text-sm font-semibold text-[#2E3D28]">
                  Sigue el pulso de tu cuenca
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-[#3A3F3D]">
                  El cuidado del agua no termina en el mapa: compartimos investigaciones sobre
                  conflictos hídricos, ensayos escritos y herramientas abiertas de control social.
                  Únete a nuestro Canal de WhatsApp o síguenos en Substack, YouTube, Spotify y
                  redes sociales —encontrarás todos los enlaces directos abajo en el pie de página—.
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <a
                  href={WHATSAPP_CHANNEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#647759] px-3.5 font-display text-xs font-semibold text-white transition-colors hover:bg-[#4F6045] whitespace-nowrap"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Unirme al Canal de WhatsApp</span>
                </a>

                <a
                  href="#canales"
                  onClick={handleScrollToChannels}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#C8D4C2] bg-white px-3.5 font-display text-xs font-semibold text-[#2E3D28] transition-colors hover:border-[#647759] hover:text-[#4F6045] whitespace-nowrap"
                >
                  <span>Ver canales en el pie de página</span>
                  <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
