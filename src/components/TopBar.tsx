import { useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import type { EditorialDialogType } from './EditorialModals';

interface TopBarProps {
  onOpenModal?: (modal: Exclude<EditorialDialogType, null>) => void;
  onScrollToVisor?: () => void;
}

const LOGO_PRIMARY = '/logo-somos-cuencas-horizontal-color.svg';
const LOGO_FALLBACK = '/assets/aistudio/logo-somos-cuencas-horizontal-color_8541c270.svg';
const SUBSTACK_BLOG_URL = 'https://somoscuencass.substack.com/';

export function TopBar(_props: TopBarProps) {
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

        {/* Derecha: Navegación unificada en todo el sitio */}
        <nav
          className="hidden md:flex items-center gap-8 font-display text-[15px] font-semibold text-[#1C1E1D]"
          aria-label="Navegación principal"
        >
          <a
            href="/amenazas-en-cuencas.html"
            className="whitespace-nowrap shrink-0 border-b-2 border-transparent pb-0.5 transition-colors hover:border-[#647759] hover:text-[#647759]"
          >
            Amenazas en cuencas
          </a>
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
          <a
            href={SUBSTACK_BLOG_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 border-b-2 border-transparent pb-0.5 transition-colors hover:border-[#647759] hover:text-[#647759]"
          >
            <span>Blog</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
          </a>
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
            <a
              href="/amenazas-en-cuencas.html"
              onClick={() => setMobileOpen(false)}
              className="py-1 hover:text-[#647759]"
            >
              Amenazas en cuencas
            </a>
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
            <a
              href={SUBSTACK_BLOG_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center gap-1 py-1 hover:text-[#647759]"
            >
              <span>Blog</span>
              <ArrowUpRight className="h-4 w-4 shrink-0 opacity-75" aria-hidden="true" />
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
