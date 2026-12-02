import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { TopographicCurves } from './TopographicCurves';

interface SocialChannel {
  name: string;
  handle: string;
  href: string;
  icon: ReactNode;
}

const CHANNELS: SocialChannel[] = [
  {
    name: 'Canal de WhatsApp',
    handle: 'Alertas y comunidad',
    href: 'https://whatsapp.com/channel/0029VbFICPpCMY0DvbivVi32',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 shrink-0" aria-hidden="true">
        <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.1.824zm-3.423-14.416c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm.029 18.88c-1.161 0-2.305-.292-3.318-.844l-3.677.964.984-3.595c-.607-1.052-.927-2.246-.926-3.468.001-3.825 3.113-6.937 6.937-6.937 1.856.001 3.598.723 4.907 2.034 1.31 1.311 2.031 3.054 2.03 4.908-.001 3.825-3.113 6.938-6.937 6.938z" />
      </svg>
    ),
  },
  {
    name: 'Substack · Ensayos',
    handle: 'somoscuencass.substack.com',
    href: 'https://somoscuencass.substack.com/',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 shrink-0" aria-hidden="true">
        <path d="M22.539 8.242H1.46V5.406h21.08v2.836zM1.46 10.812V24L12 18.11 22.54 24V10.812H1.46zM22.54 0H1.46v2.836h21.08V0z" />
      </svg>
    ),
  },
  {
    name: 'YouTube',
    handle: '@SomosCuencas',
    href: 'https://www.youtube.com/@SomosCuencas',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 shrink-0" aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
  },
  {
    name: 'Spotify · Pódcast',
    handle: 'Somos Cuencas',
    href: 'https://open.spotify.com/show/0THDQTHHoqALBUAKeLkORF?si=e4d1802f10e3433f',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 shrink-0" aria-hidden="true">
        <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    handle: '@somoscuencass',
    href: 'https://www.instagram.com/somoscuencass/',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 shrink-0" aria-hidden="true">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
      </svg>
    ),
  },
  {
    name: 'Facebook',
    handle: '/somoscuencas',
    href: 'https://www.facebook.com/somoscuencas',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 shrink-0" aria-hidden="true">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
  },
];

export function SiteFooter() {
  return (
    <footer
      id="canales"
      className="relative overflow-hidden border-t border-[#D4D7D0] bg-[#F8F9F6] py-16 sm:py-20 text-[#1C1E1D]"
    >
      <TopographicCurves position="bottom-left" />

      <div className="relative z-10 mx-auto max-w-[1180px] px-6 sm:px-10 lg:px-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-[0.95fr_1.25fr] md:gap-16 items-start">
          {/* Columna izquierda: Identidad editorial y contacto directo */}
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#1C1E1D]">
              Somos Cuencas
            </h2>
            <p className="mt-3 max-w-[44ch] text-[15px] leading-relaxed text-[#3A3F3D]">
              Iniciativa ciudadana independiente dedicada a la defensa territorial, cartografía
              social y control social en torno al agua.
            </p>
            <p className="mt-4 font-display text-sm font-semibold text-[#4F6045]">
              Comunidad, agua y territorio
            </p>
            <a
              href="mailto:contacto@somoscuencas.com"
              className="mt-4 inline-block border-b border-[#647759] pb-0.5 font-display text-[15px] font-semibold text-[#647759] transition-colors hover:border-[#1C1E1D] hover:text-[#1C1E1D]"
            >
              contacto@somoscuencas.com
            </a>
          </div>

          {/* Columna derecha: Canales reales sin formularios ni suscripciones de pago */}
          <div className="flex flex-col gap-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#1C1E1D]">
                Sigue las investigaciones, ensayos y episodios en tu canal preferido
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#5E6560]">
                Acceso abierto sin suscripciones de pago: alertas directas en WhatsApp, ensayos en
                Substack, video-ensayos en YouTube, pódcast en Spotify y cartografía cotidiana en
                redes.
              </p>
            </div>

            <div
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
              aria-label="Canales oficiales de Somos Cuencas"
            >
              {CHANNELS.map((ch) => (
                <a
                  key={ch.name}
                  href={ch.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-3 rounded-lg border border-[#D4D7D0] bg-white/95 px-3.5 py-2.5 text-left transition-colors hover:border-[#647759] hover:bg-white"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="text-[#1C1E1D] transition-colors group-hover:text-[#647759]">
                      {ch.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-display text-xs font-bold text-[#1C1E1D] group-hover:text-[#4F6045]">
                        {ch.name}
                      </div>
                      <div className="truncate font-mono-tabular text-[11px] text-[#5E6560]">
                        {ch.handle}
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-[#8A928C] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#647759]"
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
