import React, { useEffect, useState } from 'react';

interface DamageFeedbackEdgesProps {
  damageFlashAt: number;
  damageAngleRad?: number | null;
  hp: number;
}

export const DamageFeedbackEdges: React.FC<DamageFeedbackEdgesProps> = ({
  damageFlashAt,
  damageAngleRad,
  hp,
}) => {
  const [flashAlpha, setFlashAlpha] = useState(0);

  useEffect(() => {
    if (!damageFlashAt) {
      setFlashAlpha(0);
      return;
    }
    let rafId = 0;
    const duration = 420;
    const tick = () => {
      const elapsed = performance.now() - damageFlashAt;
      if (elapsed >= duration) {
        setFlashAlpha(0);
        return;
      }
      const norm = Math.max(0, 1 - elapsed / duration);
      setFlashAlpha(norm * norm);
      rafId = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(rafId);
  }, [damageFlashAt]);

  const lowHpAlpha = hp > 0 && hp <= 30 ? ((30 - hp) / 30) * 0.36 + 0.14 : 0;
  const edgeAlpha = Math.min(0.88, Math.max(flashAlpha * 0.85, lowHpAlpha));

  return (
    <>
      {/* Red Edge Flash & Vignette on Damage */}
      {edgeAlpha > 0.01 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 ${Math.round(95 + flashAlpha * 75)}px rgba(239, 68, 68, ${edgeAlpha.toFixed(3)})`,
            border: flashAlpha > 0.05 ? `4px solid rgba(248, 113, 113, ${(flashAlpha * 0.82).toFixed(3)})` : undefined,
          }}
        >
          {flashAlpha > 0.04 && (
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(circle at center, transparent 52%, rgba(220, 38, 38, ${(
                  flashAlpha * 0.42
                ).toFixed(3)}) 100%)`,
              }}
            />
          )}
        </div>
      )}

      {/* Directional Attacker Damage Arc Around Crosshair */}
      {flashAlpha > 0.04 && damageAngleRad !== null && damageAngleRad !== undefined && (
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 pointer-events-none"
          style={{
            transform: `translate(-50%, -50%) rotate(${damageAngleRad}rad)`,
            opacity: Math.min(1, flashAlpha * 1.15),
          }}
        >
          <svg viewBox="0 0 120 120" className="w-full h-full">
            <path
              d="M36 16 Q60 4 84 16 L77 25 Q60 17 43 25 Z"
              fill="#EF4444"
              stroke="#FECACA"
              strokeWidth="1.2"
            />
          </svg>
        </div>
      )}
    </>
  );
};

interface HitMarkerReticleProps {
  hitMarkerAt: number;
  isKill?: boolean;
  isHeadshot?: boolean;
  isShield?: boolean;
}

export const HitMarkerReticle: React.FC<HitMarkerReticleProps> = ({
  hitMarkerAt,
  isKill,
  isHeadshot,
  isShield,
}) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!hitMarkerAt) {
      setProgress(0);
      return;
    }
    let rafId = 0;
    const duration = isKill ? 260 : 200;
    const tick = () => {
      const elapsed = performance.now() - hitMarkerAt;
      if (elapsed >= duration) {
        setProgress(0);
        return;
      }
      setProgress(Math.max(0, 1 - elapsed / duration));
      rafId = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(rafId);
  }, [hitMarkerAt, isKill]);

  if (progress <= 0.01) return null;

  const color = isHeadshot
    ? '#FF2424'
    : isKill
    ? '#FB7185'
    : isShield
    ? '#38BDF8'
    : '#FFFFFF';

  const scale = isHeadshot ? 1.1 + progress * 0.34 : isKill ? 1.05 + progress * 0.3 : 0.92 + progress * 0.22;

  return (
    <div
      className="absolute inset-0 flex items-center justify-center pointer-events-none"
      style={{
        opacity: Math.min(1, progress * 1.35),
        transform: `scale(${scale.toFixed(3)})`,
      }}
    >
      <svg viewBox="0 0 40 40" className="w-9 h-9 drop-shadow-[0_0_4px_rgba(0,0,0,0.95)]">
        {/* 4 Diagonal Hit Marker Ticks */}
        <line x1="8" y1="8" x2="15" y2="15" stroke={color} strokeWidth={isKill || isHeadshot ? 2.8 : 2.3} strokeLinecap="round" />
        <line x1="32" y1="8" x2="25" y2="15" stroke={color} strokeWidth={isKill || isHeadshot ? 2.8 : 2.3} strokeLinecap="round" />
        <line x1="8" y1="32" x2="15" y2="25" stroke={color} strokeWidth={isKill || isHeadshot ? 2.8 : 2.3} strokeLinecap="round" />
        <line x1="32" y1="32" x2="25" y2="25" stroke={color} strokeWidth={isKill || isHeadshot ? 2.8 : 2.3} strokeLinecap="round" />

        {/* Extra Outer Accent Ticks on Elimination or Headshot */}
        {(isKill || isHeadshot) && (
          <>
            <line x1="4" y1="4" x2="7.5" y2="7.5" stroke={color} strokeWidth="2" strokeLinecap="round" />
            <line x1="36" y1="4" x2="32.5" y2="7.5" stroke={color} strokeWidth="2" strokeLinecap="round" />
            <line x1="4" y1="36" x2="7.5" y2="32.5" stroke={color} strokeWidth="2" strokeLinecap="round" />
            <line x1="36" y1="36" x2="32.5" y2="32.5" stroke={color} strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>
    </div>
  );
};
