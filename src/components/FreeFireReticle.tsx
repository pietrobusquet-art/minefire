import React from 'react';
import { WeaponType } from '../types/game';

interface FreeFireReticleProps {
  weaponType?: WeaponType;
  isAiming: boolean;
  isCrouching: boolean;
  isSliding: boolean;
  aimTargetLocked?: boolean;
  aimTargetHead?: boolean;
  crosshairBloom?: number;
  scopeLevel?: 'none' | 'red_dot' | '2x' | '4x' | '8x';
  buildMode?: boolean;
}

/**
 * Authentic Free Fire Crosshair & Scopes:
 * - Curved segmented circular hip-fire reticle that expands on shot/movement & contracts on crouch
 * - Instantly turns bright crimson RED (#FF2424) when locked onto an enemy ("Mira Vermelha / Grudada")
 * - Full-screen 8x Sniper Scope for AWM/Snipers when aiming
 * - Tactical 2x / 4x / Red-Dot optical sight overlay when ADS with AR/SMG/Shotgun/Darts
 */
export const FreeFireReticle: React.FC<FreeFireReticleProps> = ({
  weaponType = 'ar',
  isAiming,
  isCrouching,
  isSliding,
  aimTargetLocked = false,
  aimTargetHead = false,
  crosshairBloom = 0,
  scopeLevel = 'none',
  buildMode = false,
}) => {
  if (buildMode) {
    return (
      <div className="relative w-8 h-8 flex items-center justify-center pointer-events-none">
        <div className="w-6 h-6 border-2 border-cyan-300/95 rotate-45 shadow-[0_0_8px_rgba(34,211,238,0.65)]" />
        <div className="absolute w-1.5 h-1.5 bg-cyan-200 rounded-full" />
      </div>
    );
  }

  const isLocked = !!aimTargetLocked;
  const activeColor = isLocked ? '#FF2424' : '#FFFFFF';
  const strokeOutline = isLocked ? 'rgba(60, 0, 0, 0.95)' : 'rgba(0, 0, 0, 0.9)';

  // 1. Full-screen Free Fire 8x Sniper Scope (AWM)
  if (isAiming && (scopeLevel === '8x' || weaponType === 'sniper')) {
    return (
      <div className="fixed inset-0 pointer-events-none z-10 flex items-center justify-center overflow-hidden">
        {/* Peripheral Scope Vignette Mask */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at center, transparent 27%, rgba(4, 7, 15, 0.88) 33%, rgba(2, 4, 10, 0.98) 54%)',
          }}
        />

        {/* Circular Optical Lens & Mil-Dot Crosshair */}
        <svg
          viewBox="0 0 400 400"
          className="relative w-[min(78vw,78vh)] h-[min(78vw,78vh)] drop-shadow-[0_0_12px_rgba(0,0,0,0.85)]"
        >
          {/* Outer Metallic Scope Bezel */}
          <circle
            cx="200"
            cy="200"
            r="176"
            fill="none"
            stroke="#0F172A"
            strokeWidth="12"
          />
          <circle
            cx="200"
            cy="200"
            r="170"
            fill="none"
            stroke={isLocked ? '#EF4444' : '#334155'}
            strokeWidth="2.2"
            strokeOpacity="0.85"
          />

          {/* Main Thin Mil-Dot Crosshair Lines */}
          <line x1="28" y1="200" x2="180" y2="200" stroke="#090D16" strokeWidth="2.4" />
          <line x1="220" y1="200" x2="372" y2="200" stroke="#090D16" strokeWidth="2.4" />
          <line x1="200" y1="28" x2="200" y2="180" stroke="#090D16" strokeWidth="2.4" />
          <line x1="200" y1="220" x2="200" y2="372" stroke="#090D16" strokeWidth="2.4" />

          {/* Thick Outer Post Bars */}
          <line x1="26" y1="200" x2="92" y2="200" stroke="#020617" strokeWidth="6" />
          <line x1="308" y1="200" x2="374" y2="200" stroke="#020617" strokeWidth="6" />
          <line x1="200" y1="308" x2="200" y2="374" stroke="#020617" strokeWidth="6" />

          {/* Range / Elevation Ticks */}
          {[-72, -52, -32, 32, 52, 72].map((off) => (
            <React.Fragment key={off}>
              <line
                x1={200 + off}
                y1="194"
                x2={200 + off}
                y2="206"
                stroke="#090D16"
                strokeWidth="2"
              />
              <line
                x1="194"
                y1={200 + off}
                x2="206"
                y2={200 + off}
                stroke="#090D16"
                strokeWidth="2"
              />
            </React.Fragment>
          ))}

          {/* Fine Inner Crosshair */}
          <line x1="184" y1="200" x2="195" y2="200" stroke={isLocked ? '#FF2424' : '#090D16'} strokeWidth="1.6" />
          <line x1="205" y1="200" x2="216" y2="200" stroke={isLocked ? '#FF2424' : '#090D16'} strokeWidth="1.6" />
          <line x1="200" y1="184" x2="200" y2="195" stroke={isLocked ? '#FF2424' : '#090D16'} strokeWidth="1.6" />
          <line x1="200" y1="205" x2="200" y2="216" stroke={isLocked ? '#FF2424' : '#090D16'} strokeWidth="1.6" />

          {/* Central Red Laser Dot */}
          <circle
            cx="200"
            cy="200"
            r={isLocked ? 3.8 : 2.6}
            fill="#FF2424"
            stroke="#FFFFFF"
            strokeWidth="0.7"
          />
          {aimTargetHead && (
            <circle
              cx="200"
              cy="200"
              r="11"
              fill="none"
              stroke="#FF2424"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
          )}
        </svg>

        {/* Bottom Scope Lens Badge */}
        <div className="absolute bottom-[16%] left-1/2 -translate-x-1/2 flex items-center gap-2 bg-[#09122B]/85 border border-white/15 px-3 py-0.5 text-[10px] font-mono-num font-extrabold uppercase tracking-wider text-slate-200">
          <span className={isLocked ? 'text-red-400' : 'text-amber-300'}>MIRA 8X</span>
          {isLocked && (
            <span className="text-red-400">{aimTargetHead ? '· ALVO NA CABEÇA' : '· ALVO TRAVADO'}</span>
          )}
        </div>
      </div>
    );
  }

  // 2. Tactical Free Fire 2x / 4x / Red-Dot ADS Reticle (AR, SMG, Darts, RPG, Shotgun ADS)
  if (isAiming) {
    const scopeTag = scopeLevel === '4x' ? '4X' : scopeLevel === '2x' ? '2X' : 'RED DOT';
    return (
      <div className="relative flex items-center justify-center pointer-events-none">
        {/* Subtle Optical Lens Ring around center */}
        <svg viewBox="0 0 140 140" className="w-32 h-32">
          {/* Outer delicate lens border */}
          <circle
            cx="70"
            cy="70"
            r="60"
            fill="none"
            stroke={isLocked ? 'rgba(255, 36, 36, 0.55)' : 'rgba(255, 255, 255, 0.28)'}
            strokeWidth="1.5"
          />
          <circle
            cx="70"
            cy="70"
            r="58"
            fill="none"
            stroke="rgba(0, 0, 0, 0.45)"
            strokeWidth="1"
          />

          {/* 4 Free Fire Tactical Curved Brackets inside the lens */}
          <path
            d="M 46 34 A 42 42 0 0 1 94 34"
            fill="none"
            stroke={activeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 2px ${strokeOutline})` }}
          />
          <path
            d="M 46 106 A 42 42 0 0 0 94 106"
            fill="none"
            stroke={activeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 2px ${strokeOutline})` }}
          />
          <path
            d="M 34 46 A 42 42 0 0 0 34 94"
            fill="none"
            stroke={activeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 2px ${strokeOutline})` }}
          />
          <path
            d="M 106 46 A 42 42 0 0 1 106 94"
            fill="none"
            stroke={activeColor}
            strokeWidth="2.1"
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 2px ${strokeOutline})` }}
          />

          {/* Fine Crosshair Ticks pointing toward dot */}
          <line x1="70" y1="42" x2="70" y2="57" stroke={activeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="70" y1="83" x2="70" y2="98" stroke={activeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="42" y1="70" x2="57" y2="70" stroke={activeColor} strokeWidth="2" strokeLinecap="round" />
          <line x1="83" y1="70" x2="98" y2="70" stroke={activeColor} strokeWidth="2" strokeLinecap="round" />

          {/* Glowing Red / White Center Dot */}
          <circle
            cx="70"
            cy="70"
            r={isLocked ? 3.2 : 2.3}
            fill={isLocked ? '#FF2424' : '#FF4D4D'}
            stroke="#000000"
            strokeWidth="0.9"
          />
          {aimTargetHead && (
            <circle
              cx="70"
              cy="70"
              r="7.5"
              fill="none"
              stroke="#FF2424"
              strokeWidth="1.4"
            />
          )}
        </svg>
        <span
          className={`absolute -bottom-3 text-[9px] font-mono-num font-extrabold uppercase tracking-wider px-1.5 py-0.2 bg-black/55 ${
            isLocked ? 'text-red-400' : 'text-slate-200/90'
          }`}
        >
          {scopeTag}
        </span>
      </div>
    );
  }

  // 3. Signature Free Fire Curved Circular Hip-Fire Reticle (Default / Running / Shooting)
  const isShotgun = weaponType === 'shotgun' || weaponType === 'flamethrower';
  const baseRadius = isShotgun ? 21 : weaponType === 'sniper' ? 18 : 13.5;
  const crouchTighten = isCrouching ? -2.8 : 0;
  const slideExpand = isSliding ? 4.5 : 0;
  const bloomOffset = Math.min(12, Math.max(0, crosshairBloom) * 14);
  const r = Math.max(9.5, baseRadius + crouchTighten + slideExpand + bloomOffset);

  const cx = 48;
  const cy = 48;
  // Angle span for each of the 4 curved Free Fire arcs (degrees)
  const arcHalfDeg = isShotgun ? 24 : 26;
  const polar = (deg: number, rad: number) => {
    const a = (deg * Math.PI) / 180;
    return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
  };
  const arcPath = (centerDeg: number) => {
    const [x1, y1] = polar(centerDeg - arcHalfDeg, r);
    const [x2, y2] = polar(centerDeg + arcHalfDeg, r);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };

  const arcCenters = [0, 90, 180, 270];
  const tickLen = isShotgun ? 4.2 : 5.2;

  return (
    <div className="relative flex items-center justify-center pointer-events-none">
      <svg viewBox="0 0 96 96" className="w-24 h-24">
        {/* Dark Crisp Underlay Stroke for contrast on bright sand/sky/houses */}
        {arcCenters.map((deg) => {
          const [tx1, ty1] = polar(deg, r + 1.5);
          const [tx2, ty2] = polar(deg, r + 1.5 + tickLen);
          return (
            <React.Fragment key={`bg_${deg}`}>
              <path
                d={arcPath(deg)}
                fill="none"
                stroke={strokeOutline}
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              {!isShotgun && (
                <line
                  x1={tx1}
                  y1={ty1}
                  x2={tx2}
                  y2={ty2}
                  stroke={strokeOutline}
                  strokeWidth="3.8"
                  strokeLinecap="round"
                />
              )}
            </React.Fragment>
          );
        })}

        {/* Foreground Curved Reticle Arcs (White -> Bright RED when locked on enemy!) */}
        {arcCenters.map((deg) => {
          const [tx1, ty1] = polar(deg, r + 1.5);
          const [tx2, ty2] = polar(deg, r + 1.5 + tickLen);
          return (
            <React.Fragment key={`fg_${deg}`}>
              <path
                d={arcPath(deg)}
                fill="none"
                stroke={activeColor}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              {!isShotgun && (
                <line
                  x1={tx1}
                  y1={ty1}
                  x2={tx2}
                  y2={ty2}
                  stroke={activeColor}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              )}
            </React.Fragment>
          );
        })}

        {/* Central Free Fire Dot */}
        <circle
          cx={cx}
          cy={cy}
          r={isLocked ? 2.8 : 2.1}
          fill={activeColor}
          stroke={strokeOutline}
          strokeWidth="1.2"
        />

        {/* Headshot Zone Lock Indicator ("Na Mira do Capa") */}
        {aimTargetHead && (
          <circle
            cx={cx}
            cy={cy}
            r={6.2}
            fill="none"
            stroke="#FF2424"
            strokeWidth="1.5"
            strokeDasharray="3 2.5"
          />
        )}
      </svg>
    </div>
  );
};
