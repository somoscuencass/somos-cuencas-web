import { useState } from 'react';
import { Check } from 'lucide-react';
import { TopographicCurves } from './TopographicCurves';

export function SiteFooter() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail('');
  };

  return (
    <footer
      id="suscripcion"
      className="relative overflow-hidden border-t border-[#D4D7D0] bg-[#F8F9F6] py-16 sm:py-20 text-[#1C1E1D]"
    >
      <TopographicCurves position="bottom-left" />

      <div className="relative z-10 mx-auto max-w-[1180px] px-6 sm:px-10 lg:px-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-[1.1fr_1fr] md:gap-16 items-start">
          {/* Left column: Brand description & contact */}
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#1C1E1D]">
              Somos Cuencas
            </h2>
            <p className="mt-3 max-w-[44ch] text-[15px] leading-relaxed text-[#3A3F3D]">
              Iniciativa ciudadana independiente dedicada a la defensa territorial, cartografía
              social y control social en torno al agua.
            </p>
            <a
              href="mailto:contacto@somoscuencas.com"
              className="mt-5 inline-block border-b border-[#647759] pb-0.5 font-display text-[15px] font-semibold text-[#647759] transition-colors hover:border-[#1C1E1D] hover:text-[#1C1E1D]"
            >
              contacto@somoscuencas.com
            </a>
          </div>

          {/* Right column: Monochromatic channels + Newsletter */}
          <div className="flex flex-col gap-7">
            <div className="flex items-center gap-5" aria-label="Canales de Somos Cuencas">
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube Somos Cuencas"
                title="YouTube"
                className="inline-flex h-10 w-10 items-center justify-center text-[#1C1E1D] transition-transform duration-150 hover:-translate-y-0.5 hover:text-[#647759]"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6" aria-hidden="true">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
              </a>

              <a
                href="https://open.spotify.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Spotify Somos Cuencas"
                title="Spotify"
                className="inline-flex h-10 w-10 items-center justify-center text-[#1C1E1D] transition-transform duration-150 hover:-translate-y-0.5 hover:text-[#647759]"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6" aria-hidden="true">
                  <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                </svg>
              </a>

              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram Somos Cuencas"
                title="Instagram"
                className="inline-flex h-10 w-10 items-center justify-center text-[#1C1E1D] transition-transform duration-150 hover:-translate-y-0.5 hover:text-[#647759]"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6" aria-hidden="true">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
              </a>

              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook Somos Cuencas"
                title="Facebook"
                className="inline-flex h-10 w-10 items-center justify-center text-[#1C1E1D] transition-transform duration-150 hover:-translate-y-0.5 hover:text-[#647759]"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6" aria-hidden="true">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </a>
            </div>

            <div className="flex flex-col gap-2.5">
              <label
                htmlFor="correo-boletin"
                className="font-display text-[15px] font-semibold text-[#1C1E1D]"
              >
                Recibe nuevas publicaciones y actualizaciones del visor
              </label>

              {subscribed ? (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-lg border border-[#C8D4C2] bg-[#EFF4EC] px-4 py-3 text-sm font-medium text-[#3F5339]"
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Gracias por suscribirte a Somos Cuencas.</span>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    id="correo-boletin"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Tu correo electrónico"
                    className="h-12 flex-1 rounded-lg border border-[#1C1E1D] bg-white px-4 text-sm text-[#1C1E1D] placeholder:text-[#78807B] focus:border-[#647759] focus:outline-none focus:ring-2 focus:ring-[#647759]/20"
                  />
                  <button
                    type="submit"
                    className="h-12 cursor-pointer whitespace-nowrap rounded-lg bg-[#1C1E1D] px-6 font-display text-sm font-semibold text-white transition-colors hover:bg-[#4F6648]"
                  >
                    Suscribirme
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
