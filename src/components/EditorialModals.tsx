import { X } from 'lucide-react';
import { useEffect } from 'react';

export type EditorialDialogType = 'manifiesto' | 'quienes-somos' | 'metodologia' | null;

interface EditorialModalsProps {
  activeModal: EditorialDialogType;
  onClose: () => void;
}

export function EditorialModals({ activeModal, onClose }: EditorialModalsProps) {
  useEffect(() => {
    if (!activeModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal, onClose]);

  if (!activeModal) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1E1D]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editorial-modal-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#D4D7D0] bg-[#F8F9F6] p-6 sm:p-8 shadow-2xl editorial-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#D4D7D0] pb-4">
          <div>
            <p className="font-mono-tabular text-xs text-[#647759]">
              {activeModal === 'manifiesto' && 'Somos Cuencas · Manifiesto'}
              {activeModal === 'quienes-somos' && 'Somos Cuencas · Iniciativa ciudadana'}
              {activeModal === 'metodologia' && 'Cartografía abierta · Metodología y fuentes'}
            </p>
            <h2
              id="editorial-modal-title"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-[#1C1E1D]"
            >
              {activeModal === 'manifiesto' && 'El agua nos conecta más allá de las fronteras administrativas'}
              {activeModal === 'quienes-somos' && 'Defensa territorial, cartografía social y control social del agua'}
              {activeModal === 'metodologia' && 'Cómo funciona este visor hidrográfico'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#D4D7D0] bg-white text-[#3A3F3D] hover:text-[#1C1E1D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {activeModal === 'manifiesto' && (
          <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-[#3A3F3D]">
            <p>
              Las fronteras municipales y departamentales rara vez siguen el curso del agua. En
              cambio, las divisorias de aguas definen comunidades reales: quienes habitan la parte
              alta cuidan —o degradan— el agua que beberán quienes viven aguas abajo.
            </p>
            <p>
              <strong>Somos Cuencas</strong> nace para volver visible ese vínculo cotidiano. Saber
              en qué cuenca vives, cómo se llama la quebrada que pasa a pocos metros de tu casa y
              hacia qué gran río entrega sus aguas es el primer paso para ejercer ciudadanía
              territorial y control social.
            </p>
            <p className="border-t border-[#D4D7D0] pt-4 font-display text-base font-semibold text-[#1C1E1D]">
              Entrega a los de abajo el agua que quieres recibir de los de arriba.
            </p>
          </div>
        )}

        {activeModal === 'quienes-somos' && (
          <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-[#3A3F3D]">
            <p>
              Somos una iniciativa ciudadana independiente dedicada a la defensa territorial, la
              cartografía social y el control social en torno al agua en Colombia.
            </p>
            <p>
              Construimos herramientas abiertas y comprensibles para que comunidades, organizaciones
              ambientales, docentes y ciudadanía general puedan reconocer su territorio hídrico y
              participar informadamente en las decisiones sobre sus ríos y cuencas.
            </p>
            <div className="border-t border-[#D4D7D0] pt-4 text-sm">
              <span className="text-[#5E6560]">Contacto editorial y alianzas: </span>
              <a
                href="mailto:contacto@somoscuencas.com"
                className="font-display font-semibold text-[#4F6045] underline underline-offset-2 hover:text-[#1C1E1D]"
              >
                contacto@somoscuencas.com
              </a>
            </div>
          </div>
        )}

        {activeModal === 'metodologia' && (
          <div className="mt-5 space-y-5 text-sm leading-relaxed text-[#3A3F3D]">
            <section>
              <h3 className="font-display text-base font-semibold text-[#1C1E1D]">
                1. Zonificación hidrográfica oficial (IDEAM)
              </h3>
              <p className="mt-1">
                Se consultan las 319 Subzonas Hidrográficas (SZH), 40 Zonas Hidrográficas (ZH) y 5
                Áreas Hidrográficas (vertientes) de Colombia. Al ubicar un punto se identifica su
                subzona y se aísla su divisoria de aguas con máscara de enfoque.
              </p>
            </section>
            <section>
              <h3 className="font-display text-base font-semibold text-[#1C1E1D]">
                2. Red hídrica y distancia al cauce más cercano
              </h3>
              <p className="mt-1">
                Al activar una subzona se descargan bajo demanda sus quebradas locales y se evalúan
                junto con la red de ríos principales, calculando la distancia exacta al tramo o
                cauce más próximo y trazando la conexión directa sobre el mapa.
              </p>
            </section>
            <section>
              <h3 className="font-display text-base font-semibold text-[#1C1E1D]">
                3. Relieve topográfico y altitud
              </h3>
              <p className="mt-1">
                El sombreado orográfico, el modo de terreno 3D y la altitud del punto (m s. n. m.)
                se calculan directamente sobre teselas abiertas de elevación (Terrarium DEM) y mapa
                base vectorial abierto armonizado para lectura hidrográfica.
              </p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}