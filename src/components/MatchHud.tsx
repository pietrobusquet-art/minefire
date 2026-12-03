import React, { useEffect, useState } from 'react';
import { Car, Coins, Crown, Hammer, Heart, LogOut, Map, Play, Settings, Shield, Skull, Trophy, Volume2, Wrench, X, Zap } from 'lucide-react';
import { CRAFTING_RECIPES, formatKeyCode, RARITY_COLORS } from '../data/catalog';
import { BERMUDA_MANSIONS, BERMUDA_POIS, BERMUDA_ROADS } from '../game/BermudaMapBuilder';
import { BuildPieceType, DamagePopup, GameModeInfo, GameSettings, MatchHudState, MaterialType } from '../types/game';
import { DamageFeedbackEdges, HitMarkerReticle } from './CombatFeedbackOverlay';
import { FreeFireReticle } from './FreeFireReticle';
import { BuildPieceIcon, getWeaponCategoryLabel, MaterialIcon, WeaponIcon } from './WeaponIcon';

interface MatchHudProps {
  hud: MatchHudState;
  settings: GameSettings;
  mode: GameModeInfo;
  playerName: string;
  popups: DamagePopup[];
  paused: boolean;
  onResume: () => void;
  onOpenSettings: () => void;
  onOpenCrafting: () => void;
  onOpenAdmin: () => void;
  onPlaceCrafted: () => void;
  onQuickHeal?: () => void;
  onActivatePower?: () => void;
  onSelectSlot?: (idx: number) => void;
  onSelectMaterial?: (mat: MaterialType) => void;
  onSelectBuildPiece?: (piece: BuildPieceType) => void;
  onExitMatch: () => void;
  onRequestLock: () => void;
}

const MAT_LABELS = {
  wood: 'Gelo Comum',
  stone: 'Compactado',
  metal: 'Gelo Azul',
} as const;

const PIECE_LABELS = {
  wall: 'Parede de Gel',
  ramp: 'Parede de Gel',
  floor: 'Parede de Gel',
  roof: 'Parede de Gel',
} as const;

export const MatchHud: React.FC<MatchHudProps> = ({
  hud,
  settings,
  mode,
  playerName,
  popups,
  paused,
  onResume,
  onOpenSettings,
  onOpenCrafting,
  onOpenAdmin,
  onPlaceCrafted,
  onQuickHeal,
  onActivatePower,
  onSelectSlot,
  onSelectMaterial,
  onSelectBuildPiece,
  onExitMatch,
  onRequestLock,
}) => {
  const [showFullMap, setShowFullMap] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && !paused && hud.phase !== 'ended') {
        setShowFullMap((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paused, hud.phase]);

  // Map Bermuda coordinates (-2050..2050) to circular minimap SVG (0..176, center 88,88)
  const mapScale = (val: number) => 88 + (val / 2050) * 82;
  const mapRadius = (r: number) => Math.max(0, (r / 2050) * 82);
  // Full tactical map coordinates (-2050..2050 -> 0..400, center 200,200)
  const fullScale = (val: number) => 200 + (val / 2050) * 186;
  const fullRadius = (r: number) => Math.max(0, (r / 2050) * 186);

  const activeSlotObj = hud.slots[hud.activeSlot];
  const activeRecipe = CRAFTING_RECIPES.find((r) => r.id === hud.activeBlueprint) || CRAFTING_RECIPES[0];
  const activeStock = hud.craftedItems[hud.activeBlueprint] || 0;
  const reloadPct = Math.round((hud.reloadProgress ?? 0) * 100);
  const canAffordBuild = hud.mats[hud.activeMaterial] >= 10;
  const stormProgressPct = Math.min(100, Math.max(0, hud.stormProgress ?? 0));
  const distToNextSafe = Math.hypot(
    hud.playerPos.x - hud.nextStormCenter.x,
    hud.playerPos.z - hud.nextStormCenter.z
  );
  const showSafeGuideLine = hud.phase === 'ground' && distToNextSafe > hud.nextStormRadius;
  const aliveAllies = hud.allies ? hud.allies.filter((a) => a.alive).length : 0;
  const healItemsCount = hud.slots.reduce((sum, s) => {
    if (!s) return sum;
    if (
      s.weapon.type === 'medkit' ||
      s.weapon.type === 'mini_shield' ||
      s.weapon.type === 'shield' ||
      s.weapon.type === 'chug_jug'
    ) {
      return sum + s.count;
    }
    return sum;
  }, 0);
  const coleteLevel = hud.shield >= 75 ? 3 : hud.shield >= 35 ? 2 : hud.shield > 0 ? 1 : 0;
  const showKillBanner = hud.killBanner && performance.now() - hud.killBanner.at < 2600;

  const bearingDeg = (((-hud.playerPos.yaw * 180) / Math.PI) % 360 + 360) % 360;
  const compassLabels = [
    { deg: 0, label: 'N' },
    { deg: 45, label: 'NE' },
    { deg: 90, label: 'L' },
    { deg: 135, label: 'SE' },
    { deg: 180, label: 'S' },
    { deg: 225, label: 'SO' },
    { deg: 270, label: 'O' },
    { deg: 315, label: 'NO' },
  ];
  const shortestAngleDiff = (a: number, b: number) => ((a - b + 540) % 360) - 180;
  const supplyBearing = hud.supplyDropPos
    ? (((Math.atan2(hud.supplyDropPos.x - hud.playerPos.x, -(hud.supplyDropPos.z - hud.playerPos.z)) * 180) / Math.PI) % 360 + 360) % 360
    : null;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Storm or Damage Edge Vignette + Directional Damage Indicator */}
      {hud.inStorm && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 95px rgba(147, 51, 234, 0.72)',
          }}
        />
      )}
      <DamageFeedbackEdges
        damageFlashAt={hud.damageFlashAt}
        damageAngleRad={hud.damageAngleRad}
        hp={hud.hp}
      />

      {/* Top Center Fortnite Compass Bar */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 w-88 sm:w-96 flex flex-col items-center gap-1">
        <div className="w-full h-7 bg-[#09122B]/90 border border-sky-400/30 relative overflow-hidden flex items-center justify-center shadow-lg">
          <div className="w-0.5 h-2.5 bg-yellow-400 absolute top-0 left-1/2 -translate-x-1/2 z-10" />
          {compassLabels.map((c) => {
            const diff = shortestAngleDiff(c.deg, bearingDeg);
            if (Math.abs(diff) > 78) return null;
            return (
              <span
                key={c.label}
                className={`absolute font-mono-num text-[11px] font-extrabold ${
                  c.label.length === 1 ? 'text-white' : 'text-slate-400'
                }`}
                style={{ left: `calc(50% + ${diff * 2.1}px)`, transform: 'translateX(-50%)' }}
              >
                {c.label}
              </span>
            );
          })}
          {supplyBearing !== null && Math.abs(shortestAngleDiff(supplyBearing, bearingDeg)) <= 78 && (
            <span
              className="absolute bottom-0.5 w-2 h-2 bg-cyan-300 rotate-45 border border-slate-950"
              style={{
                left: `calc(50% + ${shortestAngleDiff(supplyBearing, bearingDeg) * 2.1}px)`,
                transform: 'translateX(-50%) rotate(45deg)',
              }}
            />
          )}
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono-num font-bold text-slate-300 bg-[#09122B]/85 px-2.5 py-0.5 border border-white/10">
          <span>{Math.round(bearingDeg)}°</span>
          {hud.currentPoi && (
            <>
              <span className="text-white/25">·</span>
              <span className="text-sky-300 uppercase tracking-wider font-sans font-extrabold">{hud.currentPoi}</span>
            </>
          )}
        </div>
      </div>

      {/* Top Left: Mode Badge, Key Hints & Posture Status */}
      <div className="absolute top-4 left-4 flex flex-col items-start gap-1.5">
        <div className="bg-[#09122B]/92 border border-sky-400/30 px-3.5 py-1.5 flex items-center gap-3 shadow-lg">
          <span className="font-display font-extrabold italic uppercase text-yellow-400 text-sm tracking-wide whitespace-nowrap">
            {mode.name}
          </span>
          {hud.hasCrown && (
            <span className="flex items-center gap-1 bg-yellow-400/20 border border-yellow-400/60 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-yellow-300 whitespace-nowrap">
              <Crown className="w-3 h-3" />
              <span>Coroa</span>
            </span>
          )}
          <span className="text-white/20">|</span>
          <div className="hidden lg:flex items-center gap-2.5 text-[11px] text-slate-300 font-medium whitespace-nowrap">
            <span>
              <strong className="text-cyan-300 font-mono-num">[{formatKeyCode(settings.keybinds.openCrafting)}]</strong> Crafting
            </span>
            {mode.allowBuild && (
              <>
                <span>
                  <strong className="text-sky-300 font-mono-num">[{formatKeyCode(settings.keybinds.buildToggle)}]</strong> Gel
                </span>
                <span>
                  <strong className="text-amber-300 font-mono-num">[{formatKeyCode(settings.keybinds.editBuild)}]</strong> Recolher
                </span>
              </>
            )}
            <span>
              <strong className="text-emerald-300 font-mono-num">[M]</strong> Mapa
            </span>
            <span>
              <strong className="text-slate-100 font-mono-num">[{formatKeyCode(settings.keybinds.crouch)}]</strong> Deslizar
            </span>
            <span>
              <strong className="text-slate-100 font-mono-num">[ESC]</strong> Pausa
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {settings.showFps && (
            <div className="bg-[#09122B]/88 border border-white/15 px-2.5 py-0.5 text-[11px] font-mono-num text-emerald-400 font-bold">
              {hud.fps} FPS · {settings.region}
            </div>
          )}
          <div className="bg-[#09122B]/88 border border-yellow-400/35 px-2.5 py-0.5 text-[11px] font-mono-num text-yellow-300 font-extrabold flex items-center gap-1">
            <Coins className="w-3 h-3 text-yellow-400" />
            <span>{hud.goldBars ?? 0} Ouro</span>
          </div>
          {hud.isSliding && (
            <div className="bg-sky-400 text-slate-950 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
              Deslizando
            </div>
          )}
          {!hud.isSliding && hud.isCrouching && (
            <div className="bg-amber-400 text-slate-950 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
              Agachado
            </div>
          )}
          {hud.buildMode && mode.allowBuild && (
            <div className="bg-cyan-400 text-slate-950 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
              Modo Gel Curvado Ativo
            </div>
          )}
        </div>
      </div>

      {/* Top Right: Circular Battle Royale Minimap + Storm Progression & Match Telemetry */}
      <div className="absolute top-4 right-4 flex flex-col items-end gap-2">
        <div className="pointer-events-auto relative w-44 h-44 flex items-center justify-center">
          {/* Outer Circular Radar Bezel (click or [M] to open full Bermuda map) */}
          <button
            type="button"
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock();
              setShowFullMap(true);
            }}
            title="Abrir Mapa Tático de Bermuda [M]"
            className={`w-44 h-44 rounded-full bg-[#071128]/95 border-2 relative overflow-hidden cursor-pointer shadow-[0_10px_28px_rgba(2,6,23,0.85)] ${
              hud.inStorm
                ? 'border-purple-400 ring-2 ring-purple-500/45'
                : 'border-sky-400/65 ring-1 ring-sky-300/20 hover:border-amber-300'
            }`}
          >
            <svg viewBox="0 0 176 176" className="w-full h-full">
              <defs>
                <clipPath id="br-circular-minimap-clip">
                  <circle cx="88" cy="88" r="88" />
                </clipPath>
                <mask id="br-storm-safe-hole">
                  <rect width="176" height="176" fill="#FFFFFF" />
                  <circle
                    cx={mapScale(hud.stormCenter.x)}
                    cy={mapScale(hud.stormCenter.z)}
                    r={mapRadius(hud.stormRadius)}
                    fill="#000000"
                  />
                </mask>
              </defs>

              <g clipPath="url(#br-circular-minimap-clip)">
                {/* Ocean & Bermuda Island Base */}
                <rect width="176" height="176" fill="#064E77" />
                <polygon
                  points="88,16 124,22 152,44 160,88 150,132 122,154 78,158 34,142 18,96 24,52 54,24"
                  fill="#3B7A38"
                  stroke="#D9B978"
                  strokeWidth="2.6"
                />

                {/* Peak Mountain Highlight */}
                <circle cx={mapScale(240)} cy={mapScale(-460)} r="10.5" fill="#4D8A46" stroke="#6BA35E" strokeWidth="0.7" />

                {/* Rim Nam Coastal Lagoon */}
                <circle cx={mapScale(-1360)} cy={mapScale(1020)} r="7.5" fill="#0284C7" stroke="#7DD3FC" strokeWidth="0.6" />

                {/* Interconnecting Bermuda Roads */}
                {BERMUDA_ROADS.map(([x1, z1, x2, z2], idx) => (
                  <line
                    key={`rd_${idx}`}
                    x1={mapScale(x1)}
                    y1={mapScale(z1)}
                    x2={mapScale(x2)}
                    y2={mapScale(z2)}
                    stroke="#64748B"
                    strokeWidth="1.45"
                    strokeOpacity="0.88"
                  />
                ))}

                {/* Iconic Bermuda POI Markers */}
                {BERMUDA_POIS.filter((p) =>
                  ['clock_tower', 'peak', 'factory', 'bimasakti', 'mill', 'shipyard', 'pochinok', 'rim_nam'].includes(p.id)
                ).map((poi) => (
                  <text
                    key={poi.id}
                    x={mapScale(poi.x)}
                    y={mapScale(poi.z) - 2.5}
                    fontSize="4.4"
                    fill={poi.color}
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {poi.shortName}
                  </text>
                ))}

                {/* 5 Grand Mansions */}
                {BERMUDA_MANSIONS.map((m) => (
                  <polygon
                    key={m.id}
                    points="0,-2.6 2.6,0 0,2.6 -2.6,0"
                    transform={`translate(${mapScale(m.x)}, ${mapScale(m.z)})`}
                    fill="#FBBF24"
                    stroke="#451A03"
                    strokeWidth="0.6"
                  />
                ))}

                {/* Purple Storm Zone Shading Outside Safe Circle */}
                <rect
                  width="176"
                  height="176"
                  fill="#9333EA"
                  fillOpacity="0.46"
                  mask="url(#br-storm-safe-hole)"
                />

                {/* Next Safe Zone Ring (Dashed White) */}
                <circle
                  cx={mapScale(hud.nextStormCenter.x)}
                  cy={mapScale(hud.nextStormCenter.z)}
                  r={mapRadius(hud.nextStormRadius)}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.25"
                  strokeDasharray="3.5 2.5"
                  strokeOpacity="0.92"
                />

                {/* Current Storm Border Ring */}
                <circle
                  cx={mapScale(hud.stormCenter.x)}
                  cy={mapScale(hud.stormCenter.z)}
                  r={mapRadius(hud.stormRadius)}
                  fill="none"
                  stroke="#D8B4FE"
                  strokeWidth="2.1"
                />

                {/* Directional Safe Zone Guide Line */}
                {showSafeGuideLine && (
                  <line
                    x1={mapScale(hud.playerPos.x)}
                    y1={mapScale(hud.playerPos.z)}
                    x2={mapScale(hud.nextStormCenter.x)}
                    y2={mapScale(hud.nextStormCenter.z)}
                    stroke="#F8FAFC"
                    strokeWidth="1.1"
                    strokeDasharray="2.5 2.5"
                    strokeOpacity="0.72"
                  />
                )}

                {/* Reboot Vans */}
                {hud.rebootVans?.map((rv, i) => (
                  <g key={`rv_${i}`} transform={`translate(${mapScale(rv.x)}, ${mapScale(rv.z)})`}>
                    <rect
                      x="-2.4"
                      y="-2.4"
                      width="4.8"
                      height="4.8"
                      rx="1"
                      fill={rv.ready ? '#38BDF8' : '#64748B'}
                      stroke="#0F172A"
                      strokeWidth="0.8"
                    />
                  </g>
                ))}

                {/* Supply Drop */}
                {hud.supplyDropPos && (
                  <g transform={`translate(${mapScale(hud.supplyDropPos.x)}, ${mapScale(hud.supplyDropPos.z)})`}>
                    <rect
                      x="-3.2"
                      y="-3.2"
                      width="6.4"
                      height="6.4"
                      fill="#22D3EE"
                      stroke="#0F172A"
                      strokeWidth="1"
                    />
                  </g>
                )}

                {/* Ally Markers (Duplas / Esquadrão) */}
                {hud.allies?.map((ally, idx) => {
                  const ax = mapScale(ally.x);
                  const az = mapScale(ally.z);
                  return ally.alive ? (
                    <g key={ally.id} transform={`translate(${ax}, ${az})`}>
                      <polygon
                        points="0,-4.4 4.2,0 0,4.4 -4.2,0"
                        fill="#34D399"
                        stroke="#022C22"
                        strokeWidth="1"
                      />
                      <text
                        x="0"
                        y="-6"
                        fontSize="5.2"
                        fill="#A7F3D0"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        A{idx + 1}
                      </text>
                    </g>
                  ) : (
                    <g key={ally.id} transform={`translate(${ax}, ${az})`}>
                      <path
                        d="M-3,-3 L3,3 M3,-3 L-3,3"
                        stroke="#FB7185"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}

                {/* Player FOV Cone + Directional Marker */}
                <g
                  transform={`translate(${mapScale(hud.playerPos.x)}, ${mapScale(hud.playerPos.z)}) rotate(${
                    (-hud.playerPos.yaw * 180) / Math.PI
                  })`}
                >
                  <polygon points="0,0 -11,-24 11,-24" fill="#FDE047" fillOpacity="0.2" />
                  <polygon points="0,-6.2 4.6,4.8 0,2.5 -4.6,4.8" fill="#FDE047" stroke="#0F172A" strokeWidth="0.9" />
                </g>
              </g>
            </svg>

            {/* Cardinal Markers */}
            <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-mono-num font-extrabold text-white/85 bg-[#09122B]/80 px-1 leading-none">
              N
            </span>
            <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[8px] font-mono-num font-bold text-slate-300/80 leading-none">
              S
            </span>
            <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[8px] font-mono-num font-bold text-slate-300/80 leading-none">
              O
            </span>
            <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[8px] font-mono-num font-bold text-slate-300/80 leading-none">
              L
            </span>
          </button>
          <span className="absolute -bottom-1.5 right-0 bg-[#09122B] border border-sky-400/50 px-1.5 py-0.5 text-[9px] font-mono-num font-extrabold text-sky-300 flex items-center gap-1 shadow">
            <Map className="w-2.5 h-2.5" />
            <span>[M]</span>
          </span>
        </div>

        {/* Storm Progression & Match Telemetry */}
        <div className="w-52 bg-[#09122B]/94 border border-white/15 shadow-lg overflow-hidden">
          <div className="px-2.5 py-1.5 space-y-1 border-b border-white/10">
            <div className="flex items-center justify-between text-[10px] font-mono-num">
              <span
                className={`font-extrabold uppercase whitespace-nowrap ${
                  hud.stormShrinking ? 'text-purple-300' : 'text-sky-300'
                }`}
              >
                {hud.stormShrinking ? `Temp. Fechando · Z${hud.stormPhase}` : `Zona Segura ${hud.stormPhase}`}
              </span>
              <span className="font-extrabold text-white whitespace-nowrap">
                {hud.stormTimer}s · {Math.round(hud.stormRadius)}m
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-950 overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  hud.stormShrinking ? 'bg-purple-400' : 'bg-sky-400'
                }`}
                style={{ width: `${stormProgressPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between divide-x divide-white/15 font-mono-num">
            {hud.allies && hud.allies.length > 0 && (
              <div className="px-2.5 py-1 flex items-center gap-1 whitespace-nowrap">
                <span className="text-[9px] text-emerald-300 font-bold uppercase">Aliados</span>
                <span className="text-xs font-extrabold text-emerald-300">{aliveAllies}</span>
              </div>
            )}
            <div className="px-2.5 py-1 flex items-center gap-1.5 flex-1 justify-center whitespace-nowrap">
              <span className="text-[10px] text-slate-400 font-bold">VIVOS</span>
              <span className="text-sm font-extrabold text-white">{hud.aliveCount}</span>
            </div>
            <div className="px-2.5 py-1 flex items-center gap-1.5 flex-1 justify-center whitespace-nowrap">
              <Skull className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
              <span className="text-sm font-extrabold text-yellow-400">{hud.eliminations}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Battle Helicopter / Skydiving Prompt */}
      {hud.phase === 'bus' && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-[#0D1018]/95 border-2 border-amber-400 px-8 py-3 text-center shadow-2xl">
          <div className="font-display text-2xl font-extrabold italic uppercase text-amber-400">
            ROTA DE BERMUDA · HELICÓPTERO
          </div>
          <div className="text-sm font-bold text-white mt-0.5">
            Pressione [{formatKeyCode(settings.keybinds.jump)}] ou Clique para Saltar de Paraquedas
          </div>
        </div>
      )}

      {(hud.phase === 'skydiving' || hud.phase === 'gliding') && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-[#0D1018]/92 border border-amber-400/55 px-5 py-2 text-center shadow-lg">
          <div className="text-xs font-mono-num font-bold text-amber-300">
            ALTITUDE: {hud.altitude}m · [{formatKeyCode(settings.keybinds.jump)}] {hud.phase === 'gliding' ? 'Mergulhar' : 'Abrir Paraquedas'}
          </div>
        </div>
      )}

      {/* Free Fire Kill Streak / ABATE Banner */}
      {showKillBanner && hud.killBanner && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#1A0D0E]/95 via-[#2D1114]/95 to-[#1A0D0E]/95 border-2 border-amber-400 px-6 py-2 flex items-center gap-3 shadow-[0_0_28px_rgba(245,158,11,0.45)]">
          <Skull className="w-6 h-6 text-amber-400 shrink-0" />
          <div className="text-left">
            <div className="font-display text-2xl font-extrabold italic uppercase text-amber-300 leading-none">
              {hud.killBanner.title}
            </div>
            <div className="text-[11px] font-bold text-slate-200 mt-0.5 whitespace-nowrap">
              {hud.killBanner.victim} · <span className="text-rose-300">{hud.killBanner.weapon}</span>
            </div>
          </div>
        </div>
      )}

      {/* Emote, Power & Crafting Banner */}
      {hud.powerBanner && (
        <div className="absolute top-36 left-1/2 -translate-x-1/2 bg-[#09122B]/95 border-2 border-amber-400 px-5 py-1.5 text-xs font-extrabold uppercase text-amber-300 shadow-2xl flex items-center gap-2 whitespace-nowrap">
          <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{hud.powerBanner}</span>
        </div>
      )}
      {hud.emotingName && (
        <div className="absolute top-28 left-1/2 -translate-x-1/2 bg-[#09122B]/92 border border-yellow-400/55 px-4 py-1.5 text-xs font-bold uppercase text-yellow-300">
          Dançando: {hud.emotingName}
        </div>
      )}
      {hud.craftBanner && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-[#081024]/95 border border-cyan-400/75 px-5 py-1.5 text-xs font-extrabold uppercase text-cyan-300 shadow-2xl">
          {hud.craftBanner}
        </div>
      )}

      {/* Visualized Sound Effects Radial Compass */}
      {settings.visualizeSfx && hud.phase === 'ground' && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 pointer-events-none">
          {hud.soundIndicators.map((ind) => (
            <div
              key={ind.id}
              className="absolute inset-0 flex justify-center"
              style={{ transform: `rotate(${ind.angleRad}rad)` }}
            >
              <div
                className={`mt-1 px-1.5 py-0.5 ${
                  ind.kind === 'gunshot' ? 'text-rose-400' : 'text-amber-300'
                }`}
                style={{ opacity: Math.max(0.35, ind.intensity) }}
              >
                <Volume2 className="w-4 h-4" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dynamic Free Fire Crosshair & Optical Scopes + Reload Progress */}
      {hud.phase === 'ground' && !paused && !hud.vehicle && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
          <div className="relative w-24 h-24 flex items-center justify-center">
            <FreeFireReticle
              weaponType={activeSlotObj?.weapon.type}
              isAiming={hud.isAiming}
              isCrouching={hud.isCrouching}
              isSliding={hud.isSliding}
              aimTargetLocked={hud.aimTargetLocked}
              aimTargetHead={hud.aimTargetHead}
              crosshairBloom={hud.crosshairBloom}
              scopeLevel={hud.scopeLevel}
              buildMode={hud.buildMode}
            />

            <HitMarkerReticle
              hitMarkerAt={hud.hitMarkerAt}
              isKill={hud.hitMarkerKill}
              isHeadshot={hud.hitMarkerHeadshot}
              isShield={hud.hitMarkerShield}
            />
          </div>

          {hud.buildMode && (
            <div
              className={`-mt-4 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider border ${
                canAffordBuild
                  ? 'bg-[#09122B]/92 border-cyan-400/70 text-cyan-300'
                  : 'bg-rose-950/92 border-rose-400 text-rose-200'
              }`}
            >
              {PIECE_LABELS[hud.activeBuildPiece]} · {MAT_LABELS[hud.activeMaterial]} ({hud.mats[hud.activeMaterial]})
            </div>
          )}

          {hud.isReloading && (
            <div className="-mt-2 w-28 bg-[#09122B]/92 border border-yellow-400/45 p-1 flex flex-col gap-0.5">
              <div className="flex justify-between text-[9px] font-bold uppercase text-yellow-300 font-mono-num">
                <span>Recarregando</span>
                <span>{reloadPct}%</span>
              </div>
              <div className="h-1 w-full bg-slate-900 overflow-hidden">
                <div className="h-full bg-yellow-400" style={{ width: `${reloadPct}%` }} />
              </div>
            </div>
          )}

          {hud.interactPrompt && (
            <span className="mt-2 bg-[#09122B]/95 border border-yellow-400 px-3.5 py-1 text-xs font-extrabold uppercase text-yellow-300 shadow-lg whitespace-nowrap">
              {hud.interactPrompt}
            </span>
          )}
        </div>
      )}

      {/* Floating Damage Numbers (Free Fire Red Headshot / White Body / Blue Armor) */}
      {popups.map((p) => (
        <div
          key={p.id}
          className={`absolute font-display text-2xl font-extrabold italic pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
            p.isHeadshot
              ? 'text-red-500 scale-135 drop-shadow-[0_0_8px_rgba(239,68,68,0.85)]'
              : p.isShield
              ? 'text-sky-400'
              : 'text-white'
          }`}
          style={{ left: `${p.x}%`, top: `${p.y}%`, transform: 'translate(-50%, -100%)' }}
        >
          {p.amount}
        </div>
      ))}

      {/* Click-to-Lock Pointer Banner */}
      {!hud.isPointerLocked && !paused && hud.phase !== 'ended' && (
        <button
          onClick={onRequestLock}
          className="pointer-events-auto absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-14 bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-display text-lg font-extrabold italic uppercase px-6 py-2.5 shadow-2xl cursor-pointer whitespace-nowrap"
        >
          Clique na Tela para Travar a Mira
        </button>
      )}

      {/* Bottom Left: Kill Feed + Free Fire Tactical HP / EP-Colete / Quick-Heal Dock */}
      <div className="absolute bottom-5 left-5 flex flex-col gap-2.5 w-84 max-w-[44vw]">
        <div className="flex flex-col gap-1">
          {hud.killFeed.map((kf) => (
            <div
              key={kf.id}
              className="bg-[#0D1018]/88 border-l-2 border-amber-400 px-2.5 py-1 text-xs flex items-center gap-1.5 truncate"
            >
              <span className={kf.isPlayerKiller ? 'text-amber-300 font-bold' : 'text-slate-200'}>
                {kf.killer}
              </span>
              <span className="text-slate-400 text-[10px]">[{kf.weapon}]</span>
              <span className={kf.isPlayerVictim ? 'text-rose-400 font-bold' : 'text-slate-300'}>
                {kf.victim}
              </span>
            </div>
          ))}
        </div>

        {/* Vehicle HUD Card when driving Car or Moto */}
        {hud.vehicle && (
          <div className="bg-[#09122B]/95 border-2 border-sky-400/65 p-2.5 shadow-xl space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Car className="w-4 h-4 text-sky-300 shrink-0" />
                <span className="font-display text-sm font-extrabold uppercase text-white truncate">
                  {hud.vehicle.name}
                </span>
              </div>
              <span className="font-mono-num text-sm font-extrabold text-amber-300 whitespace-nowrap shrink-0">
                {hud.vehicle.speedKmh} km/h
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="flex justify-between text-[9px] font-mono-num font-bold text-cyan-300 mb-0.5">
                  <span>NITRO [SHIFT]</span>
                  <span>{Math.round(hud.vehicle.nitro)}%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-950 border border-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-sky-300"
                    style={{ width: `${Math.min(100, Math.max(0, hud.vehicle.nitro))}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[9px] font-mono-num font-bold text-emerald-300 mb-0.5">
                  <span>CHASSI</span>
                  <span>{Math.round(hud.vehicle.hp)}/{hud.vehicle.maxHp}</span>
                </div>
                <div className="h-1.5 w-full bg-slate-950 border border-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-lime-300"
                    style={{ width: `${Math.min(100, (hud.vehicle.hp / Math.max(1, hud.vehicle.maxHp)) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
            <div className="text-[10px] text-slate-300 font-bold uppercase tracking-wider">
              [{formatKeyCode(settings.keybinds.interact)}] Sair · [W/S] Acelerar/Ré · [A/D] Virar
            </div>
          </div>
        )}

        {/* Character Active Power Card */}
        {hud.phase === 'ground' && hud.powerState && (() => {
          const ps = hud.powerState;
          const isActive = ps.activeLeft > 0;
          const isReady = !isActive && ps.cooldownLeft <= 0;
          const pct = isActive
            ? (ps.activeLeft / Math.max(0.1, ps.activeTotal)) * 100
            : isReady
            ? 100
            : ((ps.cooldownTotal - ps.cooldownLeft) / Math.max(0.1, ps.cooldownTotal)) * 100;
          const statusLabel = isActive
            ? `ATIVO ${ps.activeLeft.toFixed(1)}s`
            : isReady
            ? 'PRONTO'
            : `RECARGA ${Math.ceil(ps.cooldownLeft)}s`;

          return (
            <button
              type="button"
              onClick={() => onActivatePower?.()}
              className={`pointer-events-auto w-full text-left border-2 p-2.5 shadow-xl cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#1D1838]/95 border-yellow-300'
                  : isReady
                  ? 'bg-[#0C1838]/95 border-amber-400 hover:border-white'
                  : 'bg-[#0A0E1B]/92 border-white/15 opacity-90'
              }`}
              title={`${ps.name}: ${ps.description}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="px-1.5 py-0.5 bg-amber-400 text-slate-950 font-mono-num text-[10px] font-extrabold leading-none shrink-0">
                    [{formatKeyCode(settings.keybinds.usePower)}]
                  </span>
                  <Zap className="w-3.5 h-3.5 shrink-0" style={{ color: ps.color }} />
                  <span className="font-display text-sm font-extrabold uppercase text-white truncate">
                    {ps.name}
                  </span>
                </div>
                <span
                  className={`font-mono-num text-[10px] font-extrabold uppercase whitespace-nowrap shrink-0 ${
                    isActive ? 'text-yellow-300' : isReady ? 'text-emerald-300' : 'text-slate-300'
                  }`}
                >
                  {statusLabel}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full bg-slate-950 border border-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.min(100, Math.max(0, pct))}%`,
                    backgroundColor: isActive ? '#FACC15' : isReady ? ps.color : '#64748B',
                  }}
                />
              </div>
            </button>
          );
        })()}

        <div className="bg-[#0C0F18]/94 border-2 border-amber-400/40 p-3 shadow-xl flex items-center gap-3">
          <div className="flex-1 space-y-2 min-w-0">
            {/* EP / Colete Bar */}
            <div className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <div className="relative flex-1 h-2.5 bg-slate-950 border border-white/15 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-150"
                  style={{ width: `${Math.min(100, hud.shield)}%` }}
                />
              </div>
              <span className="text-[10px] font-mono-num font-extrabold text-amber-300 whitespace-nowrap shrink-0">
                EP {hud.shield} · Nv.{coleteLevel}
              </span>
            </div>

            {/* HP Bar */}
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-rose-400 shrink-0" />
              <div className="flex-1 h-4 bg-slate-950 border border-white/15 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.hp <= 30
                      ? 'bg-gradient-to-r from-rose-600 to-red-400'
                      : 'bg-gradient-to-r from-slate-100 to-emerald-300'
                  }`}
                  style={{ width: `${Math.min(100, hud.hp)}%` }}
                />
              </div>
              <span className="w-12 text-right font-mono-num text-sm font-extrabold text-white whitespace-nowrap shrink-0">
                {hud.hp}/100
              </span>
            </div>
          </div>

          {/* Quick-Heal [Y] Free Fire Shortcut */}
          {hud.phase === 'ground' && (
            <button
              type="button"
              onClick={() => onQuickHeal?.()}
              className="pointer-events-auto px-2.5 py-2 bg-[#171C2B] border border-emerald-400/50 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 flex flex-col items-center justify-center cursor-pointer transition-colors shrink-0"
              title="Usar Kit Médico / Inalador Rápido [Y]"
            >
              <span className="text-[10px] font-mono-num font-extrabold leading-none">[Y]</span>
              <span className="text-[9px] font-extrabold uppercase mt-0.5 leading-none">Cura</span>
              <span className="text-[11px] font-mono-num font-extrabold text-white mt-0.5 leading-none">
                x{healItemsCount}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom Right: Visual Inventory HUD (Crafting -> Voxel & Build Materials -> Build Pieces -> 5 Hotbar Slots) */}
      <div className="absolute bottom-5 right-5 flex flex-col items-end gap-2">
        {hud.phase === 'ground' && (
          <div className="pointer-events-auto flex items-center gap-1.5">
            <div className="bg-[#09122B]/92 border border-cyan-400/35 px-2.5 py-1 flex items-center gap-2.5 font-mono-num text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 text-amber-400" title="Troncos Voxel">
                <MaterialIcon type="tronco" className="w-3.5 h-3.5" />
                <span>{hud.voxelMats.tronco}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-slate-300" title="Pedra Voxel">
                <MaterialIcon type="pedra" className="w-3.5 h-3.5" />
                <span>{hud.voxelMats.pedra}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-sky-200" title="Ferro Voxel">
                <MaterialIcon type="ferro" className="w-3.5 h-3.5" />
                <span>{hud.voxelMats.ferro}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-cyan-300" title="Cristal Voxel">
                <MaterialIcon type="cristal" className="w-3.5 h-3.5" />
                <span>{hud.voxelMats.cristal}</span>
              </span>
            </div>
            <button
              onClick={onPlaceCrafted}
              className="bg-[#0C1838]/95 border border-yellow-400/50 hover:bg-yellow-400 hover:text-slate-950 text-yellow-300 px-2.5 py-1 text-[11px] font-extrabold uppercase flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <span className="font-mono-num">[{formatKeyCode(settings.keybinds.placeCrafted)}]</span>
              <span>{activeRecipe.name}</span>
              <span className="font-mono-num">({activeStock})</span>
            </button>
            <button
              onClick={onOpenCrafting}
              className="bg-cyan-400 hover:bg-cyan-300 text-slate-950 px-3 py-1 text-[11px] font-extrabold uppercase flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Crafting [{formatKeyCode(settings.keybinds.openCrafting)}]</span>
            </button>
          </div>
        )}

        {/* Active Ammo + Gloo Wall Indicator + Visual Ice Tiers */}
        <div className="flex items-center gap-2">
          {hud.buildMode && mode.allowBuild ? (
            <div className="bg-cyan-500/20 border border-cyan-400 px-3 py-1.5 flex items-center gap-2 text-cyan-200">
              <BuildPieceIcon piece="wall" className="w-5 h-5 text-cyan-300" />
              <div className="text-xs font-extrabold uppercase tracking-wide whitespace-nowrap">
                Parede de Gel · [{formatKeyCode(settings.keybinds.switchMaterial)}] Gelo · [{formatKeyCode(settings.keybinds.editBuild)}] Recolher
              </div>
            </div>
          ) : (
            activeSlotObj &&
            activeSlotObj.weapon.magSize > 0 && (
              <div className="bg-[#09122B]/94 border border-white/20 px-3.5 py-1.5 flex items-baseline gap-1.5 font-mono-num shadow-lg">
                <span
                  className={`text-xl font-extrabold leading-none ${
                    activeSlotObj.ammoInMag <= Math.ceil(activeSlotObj.weapon.magSize * 0.25)
                      ? 'text-rose-400'
                      : 'text-white'
                  }`}
                >
                  {activeSlotObj.ammoInMag}
                </span>
                <span className="text-xs font-bold text-slate-400">/ {activeSlotObj.reserveAmmo}</span>
              </div>
            )
          )}

          {mode.allowBuild && (
            <div className="pointer-events-auto flex items-center gap-1.5">
              {(
                [
                  { id: 'wood', label: 'Gelo Comum', count: hud.mats.wood, accent: 'text-cyan-200 border-cyan-300' },
                  { id: 'stone', label: 'Compactado', count: hud.mats.stone, accent: 'text-sky-300 border-sky-400' },
                  { id: 'metal', label: 'Gelo Azul', count: hud.mats.metal, accent: 'text-blue-300 border-blue-400' },
                ] as const
              ).map((m) => {
                const isMatActive = hud.activeMaterial === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMaterial?.(m.id)}
                    className={`px-2.5 py-1.5 border flex items-center gap-1.5 font-mono-num text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      isMatActive
                        ? `bg-[#122B59] ${m.accent} shadow-md`
                        : 'bg-[#09122B]/92 border-white/15 text-slate-300 hover:border-white/35'
                    }`}
                    title={`Selecionar ${m.label}`}
                  >
                    <MaterialIcon type={m.id} className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-[10px] font-sans uppercase tracking-wider opacity-85">{m.label}</span>
                    <span className="font-extrabold">{m.count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Curved Minecraft Gloo Wall Action Bar */}
        {mode.allowBuild && (
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectBuildPiece?.('wall')}
              className={`px-3 py-1.5 border text-[11px] font-extrabold uppercase flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                hud.buildMode
                  ? 'bg-cyan-400 text-slate-950 border-white -translate-y-0.5 shadow-lg'
                  : 'bg-[#09122B]/88 text-cyan-200 border-cyan-400/40 hover:border-cyan-300'
              }`}
            >
              <BuildPieceIcon piece="wall" className="w-4 h-4" />
              <span className="font-mono-num opacity-85">[{formatKeyCode(settings.keybinds.buildToggle)}]</span>
              <span>Parede de Gel (Minecraft Curvada)</span>
            </button>
          </div>
        )}

        {/* 5 Visual Inventory Slots (Weapons, Heals, Explosives & Pickaxe) - Switch via Keys 1-5 or Click */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {hud.slots.map((slot, idx) => {
            const isActive = !hud.buildMode && hud.activeSlot === idx;
            const rarity = slot ? RARITY_COLORS[slot.weapon.rarity] : null;
            const rarityBorder = rarity ? rarity.border : 'border-white/10';
            const category = slot ? getWeaponCategoryLabel(slot.weapon.type) : null;
            const isHealOrUtility =
              slot &&
              (slot.weapon.type === 'shield' ||
                slot.weapon.type === 'medkit' ||
                slot.weapon.type === 'mini_shield' ||
                slot.weapon.type === 'chug_jug' ||
                slot.weapon.type === 'grenade');

            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectSlot?.(idx)}
                className={`w-26 h-20 p-1.5 border-2 flex flex-col justify-between text-left transition-transform cursor-pointer ${rarityBorder} ${
                  isActive
                    ? 'bg-gradient-to-b from-[#1A2F6C] to-[#0E1A3E] -translate-y-1.5 shadow-[0_8px_18px_rgba(56,189,248,0.28)]'
                    : 'bg-[#09122B]/90 opacity-88 hover:opacity-100 hover:-translate-y-0.5'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num text-slate-300 w-full">
                  <span
                    className={`px-1 py-0.5 leading-none font-extrabold ${
                      isActive ? 'bg-yellow-400 text-slate-950' : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  {slot && slot.weapon.magSize > 0 && (
                    <span className="font-extrabold text-white whitespace-nowrap">
                      {slot.ammoInMag}
                      <span className="text-slate-400 font-semibold">/{slot.reserveAmmo}</span>
                    </span>
                  )}
                  {isHealOrUtility && (
                    <span className="font-extrabold text-emerald-300 bg-emerald-500/15 px-1 py-0.5 leading-none">
                      x{slot.count}
                    </span>
                  )}
                  {slot && slot.weapon.type === 'fist' && (
                    <span className="text-[9px] font-sans font-bold uppercase text-amber-300">∞</span>
                  )}
                </div>

                <div className="flex items-center justify-center my-auto text-white w-full">
                  {slot ? (
                    <WeaponIcon type={slot.weapon.type} className="w-12 h-6" />
                  ) : (
                    <span className="text-[10px] text-slate-600 font-bold uppercase">—</span>
                  )}
                </div>

                <div className="space-y-0.5 w-full">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold text-slate-100 leading-none truncate">
                      {slot ? slot.weapon.name : 'Vazio'}
                    </span>
                    {category && (
                      <span className="text-[8px] font-bold uppercase text-slate-400 leading-none shrink-0">
                        {category}
                      </span>
                    )}
                  </div>
                  <div
                    className="h-0.5 w-full"
                    style={{ backgroundColor: rarity ? rarity.hex : 'transparent' }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pause Menu (ESC) */}
      {paused && hud.phase !== 'ended' && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-[#040816]/88 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#0B142E] border-2 border-sky-400/35 p-6 space-y-3 shadow-2xl">
            <h2 className="font-display text-3xl font-extrabold italic uppercase text-white text-center mb-4">
              Menu da Partida
            </h2>
            <button
              onClick={onResume}
              className="w-full py-3 bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-display text-xl font-extrabold italic uppercase flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Continuar</span>
            </button>
            {hud.phase === 'ground' && (
              <button
                onClick={onOpenCrafting}
                className="w-full py-3 bg-cyan-500/20 border border-cyan-400/45 hover:bg-cyan-500/35 text-cyan-200 font-bold uppercase text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Hammer className="w-4 h-4" />
                <span>Bancada de Crafting</span>
              </button>
            )}
            <button
              onClick={onOpenAdmin}
              className="w-full py-3 bg-amber-500/20 border border-amber-400/45 hover:bg-amber-500/35 text-amber-200 font-bold uppercase text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              <span>Painel Admin · Códigos & Skins</span>
            </button>
            <button
              onClick={onOpenSettings}
              className="w-full py-3 bg-white/10 hover:bg-white/15 text-white font-bold uppercase text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span>Configurações</span>
            </button>
            <button
              onClick={onExitMatch}
              className="w-full py-3 bg-rose-600/85 hover:bg-rose-500 text-white font-bold uppercase text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Voltar ao Lobby</span>
            </button>
          </div>
        </div>
      )}

      {/* BOOYAH! / Eliminated Screen */}
      {hud.phase === 'ended' && hud.placement !== null && (
        <div className="pointer-events-auto fixed inset-0 z-40 bg-[#05060B]/92 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#0D1018] border-2 border-amber-400 p-8 text-center shadow-[0_0_50px_rgba(245,158,11,0.35)]">
            <div className="flex justify-center mb-3">
              {hud.placement === 1 ? (
                <Trophy className="w-16 h-16 text-amber-400" />
              ) : (
                <Skull className="w-14 h-14 text-rose-400" />
              )}
            </div>
            <div className="text-xs font-extrabold uppercase tracking-widest text-amber-300/85">
              {hud.placement === 1 ? '#1 SOBREVIVENTE · BERMUDA' : 'FIM DE PARTIDA'}
            </div>
            <h2
              className={`font-display text-6xl font-extrabold italic uppercase tracking-wide mt-1 ${
                hud.placement === 1 ? 'text-amber-400' : 'text-white'
              }`}
            >
              {hud.placement === 1 ? 'BOOYAH!' : `ELIMINADO · #${hud.placement}`}
            </h2>
            {hud.killedBy && (
              <p className="text-sm text-rose-300 mt-1">Eliminado por {hud.killedBy}</p>
            )}

            <div className="grid grid-cols-3 gap-3 my-6">
              <div className="bg-white/5 border border-white/10 p-3">
                <div className="font-mono-num text-2xl font-extrabold text-amber-400">
                  {hud.eliminations}
                </div>
                <div className="text-xs text-slate-400">Abates</div>
              </div>
              <div className="bg-white/5 border border-white/10 p-3">
                <div className="font-mono-num text-2xl font-extrabold text-orange-300">
                  {hud.damageDealt}
                </div>
                <div className="text-xs text-slate-400">Dano Causado</div>
              </div>
              <div className="bg-white/5 border border-white/10 p-3">
                <div className="font-mono-num text-2xl font-extrabold text-emerald-400">
                  {hud.structuresBuilt}
                </div>
                <div className="text-xs text-slate-400">Gelo / Estruturas</div>
              </div>
            </div>

            <button
              onClick={onExitMatch}
              className="w-full py-3.5 bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-slate-950 font-display text-2xl font-extrabold italic uppercase cursor-pointer"
            >
              Voltar ao Lobby
            </button>
          </div>
        </div>
      )}

      {/* Full Tactical Bermuda Map Overlay ([M]) */}
      {showFullMap && !paused && hud.phase !== 'ended' && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-[#040918]/88 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#09122B] border-2 border-amber-400/60 p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div>
                <h3 className="font-display text-2xl font-extrabold italic uppercase text-amber-400 leading-none">
                  Mapa Tático de Bermuda (5200 × 5200m)
                </h3>
                <p className="text-[11px] text-slate-300 mt-1">
                  12 Regiões · 5 Mansões · +3.000 Casas por Todo o Mapa · Veículos · Peak (+25m), Factory, Clock Tower, Bimasakti e mais
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFullMap(false)}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-extrabold uppercase flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Fechar [M]</span>
              </button>
            </div>

            <div className="relative aspect-square w-full max-h-[68vh] mx-auto bg-[#064E77] border border-sky-400/35 overflow-hidden">
              <svg viewBox="0 0 400 400" className="w-full h-full">
                <defs>
                  <mask id="br-full-storm-hole">
                    <rect width="400" height="400" fill="#FFFFFF" />
                    <circle
                      cx={fullScale(hud.stormCenter.x)}
                      cy={fullScale(hud.stormCenter.z)}
                      r={fullRadius(hud.stormRadius)}
                      fill="#000000"
                    />
                  </mask>
                </defs>

                {/* Bermuda Island Coastline */}
                <polygon
                  points="200,34 282,48 346,100 364,200 342,302 278,350 176,360 76,324 42,218 54,118 122,52"
                  fill="#3B7A38"
                  stroke="#E5C88B"
                  strokeWidth="5"
                />

                {/* Grid Lines */}
                {[80, 140, 200, 260, 320].map((g) => (
                  <g key={`grid_${g}`} opacity="0.14">
                    <line x1={g} y1="0" x2={g} y2="400" stroke="#FFFFFF" strokeWidth="0.8" />
                    <line x1="0" y1={g} x2="400" y2={g} stroke="#FFFFFF" strokeWidth="0.8" />
                  </g>
                ))}

                {/* Peak Elevation Plateau & Mill Hill */}
                <circle cx={fullScale(240)} cy={fullScale(-460)} r="24" fill="#4D8A46" stroke="#86EFAC" strokeWidth="1" strokeDasharray="3 2" />
                <circle cx={fullScale(1100)} cy={fullScale(-1060)} r="18" fill="#4D8A46" stroke="#86EFAC" strokeWidth="0.8" />

                {/* Rim Nam Bay */}
                <circle cx={fullScale(-1360)} cy={fullScale(1020)} r="16" fill="#0284C7" stroke="#7DD3FC" strokeWidth="1.2" />

                {/* Road Network */}
                {BERMUDA_ROADS.map(([x1, z1, x2, z2], idx) => (
                  <line
                    key={`full_rd_${idx}`}
                    x1={fullScale(x1)}
                    y1={fullScale(z1)}
                    x2={fullScale(x2)}
                    y2={fullScale(z2)}
                    stroke="#64748B"
                    strokeWidth="2.8"
                  />
                ))}

                {/* All 12 Bermuda POIs */}
                {BERMUDA_POIS.map((poi) => {
                  const px = fullScale(poi.x);
                  const pz = fullScale(poi.z);
                  return (
                    <g key={`full_poi_${poi.id}`}>
                      <circle cx={px} cy={pz} r="3.2" fill={poi.color} stroke="#09122B" strokeWidth="1" />
                      <text
                        x={px}
                        y={pz - 6}
                        fontSize="8.2"
                        fill={poi.color}
                        fontWeight="bold"
                        textAnchor="middle"
                        stroke="#040814"
                        strokeWidth="2.2"
                        paintOrder="stroke"
                      >
                        {poi.name}
                      </text>
                    </g>
                  );
                })}

                {/* 5 Grand Mansions */}
                {BERMUDA_MANSIONS.map((m) => (
                  <g key={`full_${m.id}`} transform={`translate(${fullScale(m.x)}, ${fullScale(m.z)})`}>
                    <polygon points="0,-5 5,0 0,5 -5,0" fill="#FBBF24" stroke="#451A03" strokeWidth="1.2" />
                    <text
                      x="0"
                      y="11"
                      fontSize="6.4"
                      fill="#FDE68A"
                      fontWeight="bold"
                      textAnchor="middle"
                      stroke="#040814"
                      strokeWidth="1.8"
                      paintOrder="stroke"
                    >
                      {m.name}
                    </text>
                  </g>
                ))}

                {/* Storm Overlay */}
                <rect width="400" height="400" fill="#9333EA" fillOpacity="0.4" mask="url(#br-full-storm-hole)" />
                <circle
                  cx={fullScale(hud.nextStormCenter.x)}
                  cy={fullScale(hud.nextStormCenter.z)}
                  r={fullRadius(hud.nextStormRadius)}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                  strokeDasharray="6 4"
                />
                <circle
                  cx={fullScale(hud.stormCenter.x)}
                  cy={fullScale(hud.stormCenter.z)}
                  r={fullRadius(hud.stormRadius)}
                  fill="none"
                  stroke="#D8B4FE"
                  strokeWidth="2.4"
                />

                {/* Reboot Vans */}
                {hud.rebootVans?.map((rv, i) => (
                  <rect
                    key={`full_rv_${i}`}
                    x={fullScale(rv.x) - 3.5}
                    y={fullScale(rv.z) - 3.5}
                    width="7"
                    height="7"
                    rx="1.5"
                    fill={rv.ready ? '#38BDF8' : '#64748B'}
                    stroke="#0F172A"
                    strokeWidth="1.2"
                  />
                ))}

                {/* Supply Drop */}
                {hud.supplyDropPos && (
                  <rect
                    x={fullScale(hud.supplyDropPos.x) - 4.5}
                    y={fullScale(hud.supplyDropPos.z) - 4.5}
                    width="9"
                    height="9"
                    fill="#22D3EE"
                    stroke="#0F172A"
                    strokeWidth="1.4"
                  />
                )}

                {/* Allies */}
                {hud.allies?.map((ally, idx) =>
                  ally.alive ? (
                    <g key={`full_ally_${ally.id}`} transform={`translate(${fullScale(ally.x)}, ${fullScale(ally.z)})`}>
                      <polygon points="0,-6 5.5,0 0,6 -5.5,0" fill="#34D399" stroke="#022C22" strokeWidth="1.2" />
                      <text x="0" y="-8" fontSize="8" fill="#A7F3D0" fontWeight="bold" textAnchor="middle">
                        A{idx + 1}
                      </text>
                    </g>
                  ) : null
                )}

                {/* Player Position + FOV Cone */}
                <g
                  transform={`translate(${fullScale(hud.playerPos.x)}, ${fullScale(hud.playerPos.z)}) rotate(${
                    (-hud.playerPos.yaw * 180) / Math.PI
                  })`}
                >
                  <polygon points="0,0 -14,-34 14,-34" fill="#FDE047" fillOpacity="0.25" />
                  <polygon points="0,-8 6,6 0,3 -6,6" fill="#FDE047" stroke="#0F172A" strokeWidth="1.3" />
                </g>
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 font-mono-num">
              <div className="flex items-center gap-3">
                <span className="text-yellow-300 font-bold">▲ {playerName}</span>
                <span className="text-sky-300 font-bold">■ Van Reviver</span>
                <span className="text-cyan-300 font-bold">■ Caixa Aérea</span>
                <span className="text-purple-300 font-bold">○ Tempestade</span>
              </div>
              <span>Local: {hud.currentPoi || 'Ilha Bermuda'}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
