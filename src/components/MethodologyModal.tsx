import { X } from 'lucide-react';
import { useEffect } from 'react';

interface MethodologyModalProps {
  open: boolean;
  onClose: () => void;
}

export function MethodologyModal({ open, onClose }: MethodologyModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1E1D]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-metodologia"
      onClick={onClose}
    >
      <div
        className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#DCDFD8] bg-[#F8F9F6] p-6 sm:p-8 shadow-2xl editorial-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#DCDFD8] pb-4">
          <div>
            <p className="font-mono-tabular text-xs text-[#646B66]">
              Cartografía abierta · Metodología y fuentes
            </p>
            <h2
              id="titulo-metodologia"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-[#1C1E1D]"
            >
              Cómo se calcula tu cuenca y tu cauce más cercano
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar metodología"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#DCDFD8] bg-white text-[#4A504D] hover:text-[#1C1E1D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm leading-relaxed text-[#3A3F3D]">
          <section>
            <h3 className="font-display text-base font-semibold text-[#1C1E1D]">
              1. Zonificación hidrográfica oficial (IDEAM)
            </h3>
            <p className="mt-1.5">
              El visor consulta la zonificación hidrográfica nacional de Colombia en tres niveles
              jerárquicos: <strong>Área Hidrográfica</strong> (5 grandes vertientes),{' '}
              <strong>Zona Hidrográfica</strong> (40 sistemas fluviales mayores) y{' '}
              <strong>Subzona Hidrográfica</strong> (319 unidades de drenaje). Al seleccionar
              cualquier coordenada, se identifica geométricamente la subzona que la contiene y se
              aísla su divisoria de aguas.
            </p>
          </section>

          <section>
            <h3 className="font-display text-base font-semibold text-[#1C1E1D]">
              2. Red hídrica y cálculo de cercanía real
            </h3>
            <p className="mt-1.5">
              Al activar una cuenca, se cargan bajo demanda las quebradas locales de esa subzona y se
              evalúan junto con los polígonos de ríos principales (drenaje doble) cercanos. El motor
              calcula la distancia mínima euclidiana corregida por latitud desde tu punto hasta cada
              segmento de cauce o margen fluvial, permitiendo trazar la conexión directa al cuerpo de
              agua más próximo.
            </p>
          </section>

          <section>
            <h3 className="font-display text-base font-semibold text-[#1C1E1D]">
              3. Relieve topográfico y altitud
            </h3>
            <p className="mt-1.5">
              El sombreado orográfico (<em>hillshade</em>), la vista de terreno 3D y la altitud del
              punto en metros sobre el nivel del mar (m s. n. m.) se derivan en tiempo real de
              teselas de elevación abiertas (Terrarium DEM). El mapa base utiliza cartografía
              vectorial abierta (Carto / OpenStreetMap) armonizada para resaltar el relieve y las
              divisorias de agua.
            </p>
          </section>

          <section className="border-t border-[#DCDFD8] pt-4 text-xs text-[#5E6560]">
            <p>
              <strong>Nota técnica:</strong> Esta herramienta delimita la Subzona Hidrográfica
              oficial correspondiente al punto elegido. Para estudios de microcuenca estrictamente
              aguas arriba de una bocatoma o punto específico se requiere modelación de flujo sobre
              modelos digitales de elevación de alta resolución.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
