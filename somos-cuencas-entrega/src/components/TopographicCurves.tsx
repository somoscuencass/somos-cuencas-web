import { useState } from 'react';

interface TopographicCurvesProps {
  position: 'top-right' | 'bottom-left';
}

const CURVES_PRIMARY = '/curvas-nivel.svg';
const CURVES_FALLBACK = '/assets/aistudio/curvas-nivel_9d77c81f.svg';

export function TopographicCurves({ position }: TopographicCurvesProps) {
  const isTopRight = position === 'top-right';
  const [src, setSrc] = useState(CURVES_PRIMARY);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute z-0 overflow-hidden select-none ${
        isTopRight
          ? 'top-0 right-0 h-[380px] w-[min(66vw,940px)] sm:h-[680px]'
          : 'bottom-0 left-0 h-[340px] w-[min(62vw,880px)] sm:h-[600px]'
      }`}
      style={{
        WebkitMaskImage: isTopRight
          ? 'radial-gradient(ellipse at 92% 10%, rgba(0,0,0,1) 42%, rgba(0,0,0,0.55) 68%, rgba(0,0,0,0) 90%)'
          : 'radial-gradient(ellipse at 8% 92%, rgba(0,0,0,1) 42%, rgba(0,0,0,0.55) 68%, rgba(0,0,0,0) 90%)',
        maskImage: isTopRight
          ? 'radial-gradient(ellipse at 92% 10%, rgba(0,0,0,1) 42%, rgba(0,0,0,0.55) 68%, rgba(0,0,0,0) 90%)'
          : 'radial-gradient(ellipse at 8% 92%, rgba(0,0,0,1) 42%, rgba(0,0,0,0.55) 68%, rgba(0,0,0,0) 90%)',
      }}
    >
      <img
        src={src}
        onError={() => {
          if (src !== CURVES_FALLBACK) setSrc(CURVES_FALLBACK);
        }}
        alt=""
        referrerPolicy="no-referrer"
        className="block h-full w-full object-cover opacity-55"
      />
    </div>
  );
}
