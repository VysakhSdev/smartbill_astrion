import React from 'react';

export const ASTRION_LOGO_PATH = '/assets/aistudio/6062154173337245740_09139b3a.jpg';

export function AstrionMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <div
      className={`overflow-hidden rounded-lg border border-[#1B4332] bg-[#05140E] shrink-0 ${className}`}
    >
      <img
        src={ASTRION_LOGO_PATH}
        alt="ASTRION logo"
        className="h-full w-full object-cover"
      />
    </div>
  );
}

export function AstrionBadge({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-[#1B4332] bg-[#05140E] px-3 py-2 text-white">
      <AstrionMark className={compact ? 'h-7 w-7' : 'h-8 w-8'} />
      <div className="min-w-0 leading-tight">
        <p className="font-display text-xs font-bold tracking-[0.18em] text-white">ASTRION</p>
        <p
          className={`truncate text-[#4ADE80] ${
            compact ? 'text-[9px] tracking-[0.02em]' : 'text-[10px] tracking-wider'
          }`}
        >
          TECHNOLOGY · CREATIVITY · INNOVATION
        </p>
      </div>
    </div>
  );
}
