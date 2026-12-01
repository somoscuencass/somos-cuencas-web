import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { EditorialDialogType } from './EditorialModals';

interface TopBarProps {
  onOpenModal: (modal: Exclude<EditorialDialogType, null>) => void;
  onScrollToVisor: () => void;
}

const LOGO_PRIMARY = '/assets/aistudio/logo-somos-cuencas-horizontal-color_8541c270.svg';
const LOGO_FALLBACK = '/logo-somos-cuencas-horizontal-color.svg';

export function TopBar({ onOpenModal, onScrollToVisor }: TopBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoSrc, setLogoSrc] = useState(LOGO_PRIMARY);

  return (
    <header className="sticky top-0 z-40 h-[76px] w-full border-b border-[#D4D7D0] bg-[#F9F9F7]/96 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1180px] items-center justify-between gap-6 px-6 sm:px-10 lg:px-16">
        {/* Izquierda: Logo oficial horizontal */}
        <a
          href="#inicio"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            setMobileOpen(false);
          }}
          className="inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#647759]"
          aria-label="Inicio Somos Cuencas"
        >
          <img
            src={logoSrc}
            onError={() => {
              if (logoSrc !== LOGO_FALLBACK) setLogoSrc(LOGO_FALLBACK);
            }}
            alt="Somos Cuencas — Comunidad, agua y territorio"
            className="block h-9 sm:h-11 w-auto"
          />
        </a>

        {/* Derecha: Navegación editorial limpia */}
        <nav
          className="hidden md:flex items-center gap-8 font-display text-[15px] font-semibold text-[#1C1E1D]"
          aria-label="Navegación principal"
        >
          <button
            type="button"
            onClick={onScrollToVisor}
            className="cursor-pointer whitespace-nowrap shrink-0 border-b-2 border-transparent pb-0.5 transition-colors hover:border-[#647759] hover:text-[#647759]"
          >
            Visor
          </button>
          <a
            href="/manifiesto.html"
            className="whitespace-nowrap shrink-0 border-b-2 border-transparent pb-0.5 transition-colors hover:border-[#647759] hover:text-[#647759]"
          >
            Manifiesto
          </a>
          <a
            href="/quienes-somos.html"
            className="whitespace-nowrap shrink-0 border-b-2 border-transparent pb-0.5 transition-colors hover:border-[#647759] hover:text-[#647759]"
          >
            Quiénes somos
          </a>
          <button
            type="button"
            onClick={() => onOpenModal('metodologia')}
            className="cursor-pointer whitespace-nowrap shrink-0 border-b-2 border-transparent pb-0.5 text-[#3A3F3D] transition-colors hover:border-[#647759] hover:text-[#647759]"
          >
            Metodología
          </button>
        </nav>

        {/* Botón hamburguesa solo en móvil */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-[#1C1E1D] hover:text-[#647759] md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Menú desplegable en móvil */}
      {mobileOpen && (
        <nav
          aria-label="Navegación móvil"
          className="border-b border-[#D4D7D0] bg-[#F9F9F7] px-6 py-4 shadow-md md:hidden"
        >
          <div className="flex flex-col items-end gap-3 font-display text-base font-semibold text-[#1C1E1D]">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onScrollToVisor();
              }}
              className="cursor-pointer py-1 hover:text-[#647759]"
            >
              Visor de cuencas
            </button>
            <a
              href="/manifiesto.html"
              onClick={() => setMobileOpen(false)}
              className="py-1 hover:text-[#647759]"
            >
              Manifiesto
            </a>
            <a
              href="/quienes-somos.html"
              onClick={() => setMobileOpen(false)}
              className="py-1 hover:text-[#647759]"
            >
              Quiénes somos
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenModal('metodologia');
              }}
              className="cursor-pointer py-1 text-[#3A3F3D] hover:text-[#647759]"
            >
              Metodología
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}