import { X } from 'lucide-react';
import type { MacroBasinSummary } from '../types/watershed';
import { formatAreaKm2, getDisplayAhName } from '../utils/geo';

interface MacroBasinsBarProps {
  summaries: MacroBasinSummary[];
  activeAh: string | null;
  onSelectAh: (ah: string | null) => void;
  onClose: () => void;
}

export function MacroBasinsBar({
  summaries,
  activeAh,
  onSelectAh,
  onClose,
}: MacroBasinsBarProps) {
  if (summaries.length === 0) return null;

  return (
    <div className="border-b border-[#DCDFD8] bg-[#F3F4EF]">
      <div className="mx-auto max-w-[1600px] px-4 py-3 sm:px-6 lg:px-8">
        <div className="mb-2.5 flex items-center justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 className="font-display text-sm font-semibold text-[#1C1E1D]">
              Cinco grandes vertientes hidrográficas de Colombia
            </h2>
            <span className="text-xs text-[#5E6560]">
              Selecciona una vertiente para aislarla y explorar sus subzonas
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {activeAh && (
              <button
                type="button"
                onClick={() => onSelectAh(null)}
                className="cursor-pointer whitespace-nowrap text-xs font-medium text-[#4F6648] underline underline-offset-2 hover:text-[#1C1E1D]"
              >
                Ver todas
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar selector de vertientes"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#5E6560] hover:bg-black/5 hover:text-[#1C1E1D]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {summaries.map((item) => {
            const isSelected = activeAh === item.nomAh;
            return (
              <button
                key={item.nomAh}
                type="button"
                onClick={() => onSelectAh(isSelected ? null : item.nomAh)}
                className={`cursor-pointer rounded-lg border px-3.5 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6648] ${
                  isSelected
                    ? 'border-[#1C1E1D] bg-white shadow-sm'
                    : 'border-[#DCDFD8] bg-[#F8F9F6] hover:border-[#B5BBB0] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-semibold text-[#1C1E1D] truncate">
                    {getDisplayAhName(item.nomAh)}
                  </span>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-xs"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#5E6560] font-mono-tabular">
                  <span>{item.subzoneCount} subzonas</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatAreaKm2(item.areaKm2)}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
