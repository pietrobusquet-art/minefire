import React from 'react';
import { BuildPieceType, MaterialType, WeaponType } from '../types/game';

interface WeaponIconProps {
  type: WeaponType | 'blueprint';
  className?: string;
}

export const WeaponIcon: React.FC<WeaponIconProps> = ({ type, className = 'w-10 h-6' }) => {
  switch (type) {
    case 'ar':
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className}>
          <path
            d="M4 13h10l3-3h17l3 2h19v3H38l-2 2h-4l-1 8h-5l1-8h-5l-4 7h-4l3-7H8l-4 2v-6z"
            fill="currentColor"
          />
          <rect x="20" y="6" width="11" height="3" rx="0.8" fill="currentColor" opacity="0.85" />
          <rect x="56" y="12.5" width="4" height="2" fill="currentColor" />
        </svg>
      );
    case 'shotgun':
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className}>
          <path
            d="M4 15l8-3h43v3H39l-2 2H26l-2 1H14l-6 5H4v-8z"
            fill="currentColor"
          />
          <rect x="27" y="15.5" width="13" height="3.2" rx="1" fill="currentColor" opacity="0.8" />
          <rect x="17" y="10" width="32" height="2" fill="currentColor" opacity="0.9" />
        </svg>
      );
    case 'smg':
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className}>
          <path
            d="M11 11h31v4H33l-1 10h-5l1-10h-6l-3 7h-4l2-7h-6v-4z"
            fill="currentColor"
          />
          <rect x="42" y="12" width="10" height="2.4" fill="currentColor" />
          <rect x="20" y="7.5" width="11" height="2.6" rx="0.8" fill="currentColor" opacity="0.85" />
        </svg>
      );
    case 'sniper':
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className}>
          <path
            d="M2 14h11l3-2h18l2 1.5h24v2H36l-2 2h-6l-2 6h-4l1.5-6H15l-4 5H6l2-5H2v-3.5z"
            fill="currentColor"
          />
          <rect x="17" y="6" width="16" height="4" rx="1" fill="currentColor" />
          <rect x="21" y="10" width="2" height="2" fill="currentColor" />
          <rect x="28" y="10" width="2" height="2" fill="currentColor" />
        </svg>
      );
    case 'flamethrower':
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className}>
          <rect x="8" y="10" width="28" height="10" rx="2" fill="currentColor" />
          <path d="M36 12h15v4H36v-4z" fill="currentColor" />
          <path d="M51 11l6 3-6 3v-6z" fill="#F97316" />
          <rect x="14" y="20" width="5" height="6" fill="currentColor" opacity="0.85" />
          <rect x="24" y="20" width="5" height="6" fill="currentColor" opacity="0.85" />
        </svg>
      );
    case 'darts':
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className}>
          <path d="M12 12h30v4H30l-2 8h-4l1-8H12v-4z" fill="currentColor" />
          <path d="M42 13h14l4 1-4 1H42v-2z" fill="#22D3EE" />
          <rect x="20" y="8.5" width="9" height="2.5" rx="0.8" fill="currentColor" opacity="0.8" />
        </svg>
      );
    case 'fist':
      return (
        <svg viewBox="0 0 36 32" fill="none" className={className}>
          <path
            d="M11 12v-3a2 2 0 0 1 4 0v2m0-3a2 2 0 0 1 4 0v3m0-2a2 2 0 0 1 4 0v4m0-1a2 2 0 0 1 4 0v6c0 4.5-3.2 8-8 8h-3c-4.2 0-7-3.2-7-7.5V14a2 2 0 0 1 4-2z"
            fill="currentColor"
            opacity="0.92"
          />
          <path d="M12 16h12" stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M7 9l-3-2M29 9l3-2M18 4V1" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className}>
          <rect x="12" y="4" width="8" height="4" rx="1" fill="currentColor" />
          <path
            d="M11 8h10l3 5v11a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4V13l3-5z"
            fill="#38BDF8"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <rect x="11" y="15" width="10" height="3" fill="#E0F2FE" opacity="0.7" />
        </svg>
      );
    case 'medkit':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className}>
          <rect x="11" y="5" width="10" height="4" rx="1" stroke="currentColor" strokeWidth="2" />
          <rect x="5" y="9" width="22" height="17" rx="3" fill="currentColor" />
          <path d="M14 13h4v3h3v4h-3v3h-4v-3h-3v-4h3v-3z" fill="#10B981" />
        </svg>
      );
    case 'blueprint':
      return (
        <svg viewBox="0 0 36 30" fill="none" className={className}>
          <rect x="4" y="5" width="28" height="20" rx="2" fill="#0284C7" stroke="#7DD3FC" strokeWidth="2" />
          <path d="M10 10h16M10 15h16M10 20h10M15 8v14M22 8v14" stroke="#E0F2FE" strokeWidth="1.2" opacity="0.8" />
          <rect x="2" y="4" width="3" height="22" rx="1" fill="#FBBF24" />
          <rect x="31" y="4" width="3" height="22" rx="1" fill="#FBBF24" />
        </svg>
      );
    case 'rpg':
      return (
        <svg viewBox="0 0 64 28" fill="none" className={className}>
          <rect x="8" y="10" width="38" height="7" rx="1.5" fill="currentColor" />
          <path d="M46 9l13 4.5L46 18V9z" fill="#F97316" />
          <rect x="18" y="17" width="5" height="7" fill="currentColor" />
          <rect x="30" y="17" width="4" height="6" fill="currentColor" />
          <rect x="6" y="8" width="4" height="11" fill="currentColor" opacity="0.8" />
        </svg>
      );
    case 'mini_shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className}>
          <rect x="13" y="6" width="6" height="4" rx="1" fill="currentColor" />
          <path
            d="M11 10h10l2 5v8a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3v-8l2-5z"
            fill="#38BDF8"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'chug_jug':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className}>
          <rect x="7" y="6" width="18" height="21" rx="3" fill="#0284C7" stroke="#FACC15" strokeWidth="2" />
          <rect x="7" y="11" width="18" height="3" fill="#FACC15" />
          <rect x="7" y="20" width="18" height="3" fill="#FACC15" />
          <rect x="11" y="3" width="10" height="3" fill="currentColor" />
        </svg>
      );
    case 'grenade':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className}>
          <rect x="13" y="4" width="6" height="4" fill="currentColor" />
          <circle cx="16" cy="18" r="9" fill="currentColor" />
          <path d="M9 15h14M9 21h14M16 9v18" stroke="#0F172A" strokeWidth="1.5" />
        </svg>
      );
  }
};

export const BuildPieceIcon: React.FC<{ piece: BuildPieceType; className?: string }> = ({
  piece,
  className = 'w-4 h-4',
}) => {
  if (piece === 'wall') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className}>
        {/* Curved Minecraft Voxel Ice Gloo Wall */}
        <rect x="2" y="10" width="4" height="10" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.5" />
        <rect x="6" y="7" width="4" height="12" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.5" />
        <rect x="10" y="5" width="4" height="13" fill="currentColor" fillOpacity="0.45" stroke="currentColor" strokeWidth="1.6" />
        <rect x="14" y="7" width="4" height="12" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.5" />
        <rect x="18" y="10" width="4" height="10" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.5" />
        <path d="M11 8l2 2" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (piece === 'ramp') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className}>
        <polygon points="4,19 20,5 20,19" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.18" />
        <path d="M8 16l8-7" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  if (piece === 'floor') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className}>
        <polygon points="4,15 12,10 20,15 12,20" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <polygon points="4,17 12,6 20,17" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.2" />
      <path d="M12 6v11" stroke="currentColor" strokeWidth="1.5" opacity="0.8" />
    </svg>
  );
};

export const MaterialIcon: React.FC<{
  type: MaterialType | 'tronco' | 'pedra' | 'ferro' | 'cristal';
  className?: string;
}> = ({ type, className = 'w-4 h-4' }) => {
  if (type === 'wood') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className}>
        <rect x="4" y="4" width="16" height="16" fill="#7DD3FC" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.7" />
        <path d="M7 8l3-2M12 14l4-3M7 16l2-1.5" stroke="#E0F2FE" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'stone') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className}>
        <rect x="4" y="4" width="16" height="16" fill="#38BDF8" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.7" />
        <rect x="7" y="7" width="5" height="4" fill="currentColor" fillOpacity="0.35" />
        <rect x="13" y="12" width="4" height="5" fill="currentColor" fillOpacity="0.35" />
        <path d="M4 12h16M12 4v16" stroke="currentColor" strokeWidth="1.1" opacity="0.65" />
      </svg>
    );
  }
  if (type === 'metal') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className}>
        <rect x="4" y="4" width="16" height="16" fill="#2563EB" fillOpacity="0.45" stroke="currentColor" strokeWidth="1.8" />
        <rect x="7" y="7" width="10" height="10" fill="#60A5FA" fillOpacity="0.35" stroke="#BAE6FD" strokeWidth="1.2" />
        <path d="M9 10l2 2 4-4" stroke="#E0F2FE" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'tronco') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className}>
        <rect x="3" y="5" width="18" height="5" rx="1" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.8" />
        <rect x="3" y="13" width="18" height="6" rx="1" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.8" />
        <path d="M9 5v5M15 13v6" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  if (type === 'pedra') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className}>
        <polygon points="5,8 12,4 19,8 19,16 12,20 5,16" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.8" />
        <path d="M5 12h14M12 4v8M9 12v7" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    );
  }
  if (type === 'cristal') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className}>
        <polygon points="12,3 19,10 15,21 9,21 5,10" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.8" />
        <path d="M12 3v18M5 10h14" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <rect x="4" y="5" width="16" height="4" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.7" />
      <rect x="9" y="9" width="6" height="6" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.7" />
      <rect x="4" y="15" width="16" height="4" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
};

export function getWeaponCategoryLabel(type: WeaponType): string {
  switch (type) {
    case 'fist':
      return 'Punho';
    case 'medkit':
    case 'shield':
    case 'mini_shield':
    case 'chug_jug':
      return 'Cura';
    case 'grenade':
    case 'rpg':
      return type === 'grenade' ? 'Explosivo' : 'Arma';
    default:
      return 'Arma';
  }
}
