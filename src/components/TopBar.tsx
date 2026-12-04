import { useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import type { EditorialDialogType } from './EditorialModals';

interface TopBarProps {
  onOpenModal?: (modal: EditorialDialogType) => void;
  onScrollToVisor?: () => void;
}

const NAV_ITEMS = [
  { label: 'Amenazas en cuencas', href: '/amenazas-en-cuencas.html', external: false },
  { label: 'Participa', href: '/participa.html', external: false },
  { label: 'Manifiesto', href: '/manifiesto.html', external: false },
  { label: 'Quiénes somos', href: '/quienes-somos.html', external: false },
  { label: 'Blog', href: 'https://somoscuencass.substack.com/', external: true },
];

export function TopBar(_props: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 h-[76px] w-full border-b border-[#D4D7D0] bg-[#F9F9F7]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1180px] items-center justify-between gap-6 px-6 sm:px-10 lg:px-16">
        <a
          href="/"
          className="inline-flex h-[40px] sm:h-[44px] shrink-0 items-center"
          aria-label="Inicio Somos Cuencas"
        >
          <img
            src="/logo-somos-cuencas-horizontal-color.svg"
            alt="Somos Cuencas — Comunidad, agua y territorio"
            className="h-full w-auto"
          />
        </a>

        <nav
          className="hidden items-center gap-7 md:flex"
          aria-label="Navegación principal"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.label}
              href={item.href}
              target={item.external ? '_blank' : undefined}
              rel={item.external ? 'noopener noreferrer' : undefined}
              className="inline-flex items-center gap-1 border-b-2 border-transparent pb-0.5 font-display text-[15px] font-semibold tracking-[0.01em] text-[#1C1E1D] transition-colors hover:border-[#647759] hover:text-[#647759] whitespace-nowrap"
            >
              <span>{item.label}</span>
              {item.external && (
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
              )}
            </a>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-controls="nav-movil-home"
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#1C1E1D] transition-colors hover:text-[#647759] md:hidden"
        >
          {menuOpen ? (
            <X className="h-6 w-6" aria-hidden="true" />
          ) : (
            <Menu className="h-6 w-6" aria-hidden="true" />
          )}
        </button>
      </div>

      {menuOpen && (
        <nav
          id="nav-movil-home"
          aria-label="Navegación móvil"
          className="flex flex-col items-end gap-4 border-b border-[#D4D7D0] bg-[#F9F9F7] px-6 py-5 md:hidden"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.label}
              href={item.href}
              target={item.external ? '_blank' : undefined}
              rel={item.external ? 'noopener noreferrer' : undefined}
              onClick={() => setMenuOpen(false)}
              className="inline-flex items-center gap-1.5 font-display text-[17px] font-semibold text-[#1C1E1D] transition-colors hover:text-[#647759]"
            >
              <span>{item.label}</span>
              {item.external && (
                <ArrowUpRight className="h-4 w-4 shrink-0 opacity-75" aria-hidden="true" />
              )}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
