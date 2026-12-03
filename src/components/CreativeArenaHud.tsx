import React from 'react';
import {
  Hammer,
  Heart,
  LogOut,
  Play,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  Trash2,
  Trophy,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  CRAFTING_RECIPES,
  CREATIVE_FISTS,
  CREATIVE_MODES,
  STARTER_KITS,
  RARITY_COLORS,
  formatKeyCode,
} from '../data/catalog';
import { CreativeArenaEngine } from '../game/CreativeArenaEngine';
import { CreativeArenaHudState, DamagePopup, GameSettings } from '../types/game';
import { DamageFeedbackEdges, HitMarkerReticle } from './CombatFeedbackOverlay';
import { FreeFireReticle } from './FreeFireReticle';
import { BuildPieceIcon, getWeaponCategoryLabel, MaterialIcon, WeaponIcon } from './WeaponIcon';

interface CreativeArenaHudProps {
  hud: CreativeArenaHudState;
  settings: GameSettings;
  engine: CreativeArenaEngine;
  playerName: string;
  popups: DamagePopup[];
  menuPaused: boolean;
  onResume: () => void;
  onOpenSettings: () => void;
  onOpenAdmin: () => void;
  onOpenCrafting: () => void;
  onExitToMainMenu: () => void;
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

export const CreativeArenaHud: React.FC<CreativeArenaHudProps> = ({
  hud,
  settings,
  engine,
  playerName,
  popups,
  menuPaused,
  onResume,
  onOpenSettings,
  onOpenAdmin,
  onOpenCrafting,
  onExitToMainMenu,
}) => {
  const modeObj = CREATIVE_MODES.find((m) => m.id === hud.activeMode)!;
  const kitObj = STARTER_KITS.find((k) => k.id === hud.activeKit)!;
  const pkObj = CREATIVE_FISTS.find((p) => p.id === hud.activeFist)!;
  const activeRecipe = CRAFTING_RECIPES.find((r) => r.id === hud.activeBlueprint) || CRAFTING_RECIPES[0];
  const activeStock = hud.craftedItems[hud.activeBlueprint] || 0;
  const activeSlotObj = hud.slots[hud.activeSlot];
  const reloadPct = Math.round((hud.reloadProgress ?? 0) * 100);
  const canAffordBuild = modeObj.infiniteMats || hud.mats[hud.activeMaterial] >= 10;

  const statusText =
    hud.stage === 'lobby_waiting'
      ? `${hud.playersConnected}/2 — Aguardando oponente...`
      : hud.stage === 'lobby_ready'
      ? '2/2 — Pronto! Escolha seu Modo e Conjunto'
      : hud.stage === 'countdown'
      ? `INICIANDO EM ${hud.countdownSec}...`
      : hud.stage === 'arena'
      ? hud.infiniteTime
        ? 'ARENA 1v1 · TEMPO INFINITO'
        : `ARENA 1v1 · ${Math.floor(hud.matchTimerSec / 60)}:${String(hud.matchTimerSec % 60).padStart(2, '0')}`
      : 'FIM DE ROUND';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      <DamageFeedbackEdges
        damageFlashAt={hud.damageFlashAt ?? 0}
        damageAngleRad={hud.damageAngleRad}
        hp={hud.hp}
      />

      {/* Top Status Bar: Players Counter, Mode, Admin Modifiers */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
        <div className="flex items-center gap-3 bg-gradient-to-r from-[#09122B]/95 via-[#10204A]/95 to-[#09122B]/95 border-2 border-sky-400/45 px-5 py-1.5 shadow-[0_6px_28px_rgba(0,0,0,0.55)] whitespace-nowrap">
          <span className="font-display text-xl font-extrabold italic uppercase text-yellow-400 tracking-wide font-mono-num">
            {statusText}
          </span>
          <span className="text-white/25">|</span>
          <span className="text-xs font-bold uppercase text-sky-300">
            {modeObj.name} · {kitObj.name} · {pkObj.name}
          </span>
        </div>

        {(hud.godMode ||
          hud.infiniteAmmo ||
          hud.oneShotKill ||
          hud.botFrozen ||
          Math.abs(hud.gravityMultiplier - 1) > 0.05 ||
          Math.abs(hud.adminSpeedBoost - 1) > 0.05) && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {hud.godMode && (
              <span className="bg-yellow-400 text-slate-950 px-2 py-0.5 text-[10px] font-extrabold uppercase">
                MODO DEUS
              </span>
            )}
            {hud.infiniteAmmo && (
              <span className="bg-sky-400 text-slate-950 px-2 py-0.5 text-[10px] font-extrabold uppercase">
                MUNIÇÃO ∞
              </span>
            )}
            {hud.oneShotKill && (
              <span className="bg-rose-500 text-white px-2 py-0.5 text-[10px] font-extrabold uppercase">
                1-TIRO
              </span>
            )}
            {hud.botFrozen && (
              <span className="bg-cyan-300 text-slate-950 px-2 py-0.5 text-[10px] font-extrabold uppercase">
                BOT CONGELADO
              </span>
            )}
            {Math.abs(hud.gravityMultiplier - 1) > 0.05 && (
              <span className="bg-purple-400 text-slate-950 px-2 py-0.5 text-[10px] font-extrabold uppercase font-mono-num">
                GRAV {hud.gravityMultiplier}x
              </span>
            )}
            {Math.abs(hud.adminSpeedBoost - 1) > 0.05 && (
              <span className="bg-amber-400 text-slate-950 px-2 py-0.5 text-[10px] font-extrabold uppercase font-mono-num">
                VEL {hud.adminSpeedBoost}x
              </span>
            )}
          </div>
        )}
      </div>

      {/* Top Left Controls + FPS */}
      <div className="absolute top-4 left-4 flex flex-col items-start gap-1.5">
        <div className="bg-[#09122B]/90 border border-white/15 px-3 py-1.5 text-[11px] text-slate-200 flex items-center gap-2.5 whitespace-nowrap shadow-lg">
          <span>
            <strong className="text-rose-300 font-mono-num">[Tab]</strong> Admin
          </span>
          <span>·</span>
          <span>
            <strong className="text-cyan-300 font-mono-num">[{formatKeyCode(settings.keybinds.openCrafting)}]</strong> Crafting
          </span>
          <span>·</span>
          <span>
            <strong className="text-slate-100 font-mono-num">[{formatKeyCode(settings.keybinds.crouch)}]</strong> Deslizar
          </span>
          {hud.stage === 'arena' && modeObj.allowEdit && (
            <>
              <span>·</span>
              <span>
                <strong className="text-sky-300 font-mono-num">[{formatKeyCode(settings.keybinds.editBuild)}]</strong> Recolher Gel
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          {settings.showFps && (
            <div className="bg-[#09122B]/88 border border-white/10 px-2.5 py-0.5 text-[11px] font-mono-num text-emerald-400 font-bold">
              {hud.fps} FPS · Estruturas: {hud.structuresCount}
            </div>
          )}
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
          {hud.stage === 'arena' && hud.buildMode && modeObj.allowBuild && (
            <div className="bg-cyan-400 text-slate-950 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
              Modo Gel Curvado Ativo
            </div>
          )}
        </div>
      </div>

      {/* Top Right Scoreboard + Quick Admin Button */}
      <div className="absolute top-4 right-4 flex flex-col items-end gap-2">
        <div className="bg-[#09122B]/94 border border-sky-400/30 px-4 py-2 flex items-center gap-4 font-mono-num text-xs shadow-lg">
          <div className="text-center">
            <div className="text-slate-400 text-[10px] font-bold">VOCÊ</div>
            <div className="text-lg font-extrabold text-sky-300 leading-tight">{hud.playerElims}</div>
          </div>
          <div className="text-slate-500 font-extrabold">VS</div>
          <div className="text-center">
            <div className="text-slate-400 text-[10px] font-bold">{hud.opponentName}</div>
            <div className="text-lg font-extrabold text-rose-400 leading-tight">{hud.opponentElims}</div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={onOpenAdmin}
            className="bg-[#0F1B3D]/95 border border-rose-400/50 hover:bg-rose-500 hover:text-white text-rose-300 px-3 py-1.5 text-xs font-bold uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Admin [Tab]</span>
          </button>
          {hud.adminUnlocked && (
            <button
              onClick={() => engine.adminClearBuilds()}
              className="bg-[#0F1B3D]/95 border border-sky-400/40 hover:bg-sky-400 hover:text-slate-950 text-sky-300 px-3 py-1.5 text-xs font-bold uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpar</span>
            </button>
          )}
        </div>
      </div>

      {/* Global Announcement Banner */}
      {hud.announcement && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-[#09122B]/95 border border-yellow-400/70 px-6 py-2 text-sm font-bold text-yellow-300 shadow-2xl whitespace-nowrap">
          {hud.announcement}
        </div>
      )}

      {/* World Paused Banner */}
      {hud.worldPaused && (
        <div className="absolute top-32 left-1/2 -translate-x-1/2 bg-rose-600/95 px-6 py-2 font-display text-2xl font-extrabold italic uppercase text-white">
          JOGO PAUSADO PELO ADMINISTRADOR
        </div>
      )}

      {/* Center Free Fire Dynamic Crosshair, Optical Scopes, Reload Bar & Interact Prompt */}
      {!menuPaused && hud.stage !== 'victory' && (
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
              buildMode={hud.stage === 'arena' && hud.buildMode}
            />
            <HitMarkerReticle
              hitMarkerAt={hud.hitMarkerAt}
              isKill={hud.hitMarkerKill}
              isHeadshot={hud.hitMarkerHeadshot}
              isShield={hud.hitMarkerShield}
            />
          </div>

          {hud.stage === 'arena' && hud.buildMode && (
            <div
              className={`-mt-4 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider border ${
                canAffordBuild
                  ? 'bg-[#09122B]/92 border-cyan-400/70 text-cyan-300'
                  : 'bg-rose-950/92 border-rose-400 text-rose-200'
              }`}
            >
              {PIECE_LABELS[hud.activeBuildPiece]} · {MAT_LABELS[hud.activeMaterial]} (
              {modeObj.infiniteMats ? '∞' : hud.mats[hud.activeMaterial]})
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
            <span className="mt-2 bg-[#09122B]/95 border border-yellow-400 px-4 py-1.5 text-xs font-extrabold uppercase text-yellow-300 shadow-lg whitespace-nowrap">
              {hud.interactPrompt}
            </span>
          )}
        </div>
      )}

      {/* Damage Popups (Free Fire Red Headshot / White Body / Blue Shield) */}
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

      {/* Click-to-Lock Pointer */}
      {!hud.isPointerLocked && !menuPaused && hud.stage !== 'victory' && (
        <button
          onClick={() => engine.requestLock()}
          className="pointer-events-auto absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-14 bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-display text-lg font-extrabold italic uppercase px-6 py-2.5 shadow-2xl cursor-pointer whitespace-nowrap"
        >
          Clique para Mover e Mirar
        </button>
      )}

      {/* Bottom Left: Character Power Card + Segmented Shield & HP */}
      <div className="absolute bottom-5 left-5 w-76 flex flex-col gap-2">
        {hud.stage === 'arena' && hud.powerState && (() => {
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
              onClick={() => engine.activatePower()}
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

        <div className="bg-gradient-to-r from-[#080F24]/95 to-[#0D1938]/92 border-2 border-sky-400/35 p-3 space-y-2 shadow-[0_8px_28px_rgba(0,0,0,0.6)]">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="relative flex-1 h-3 bg-slate-950 border border-white/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all"
                style={{ width: `${Math.min(100, hud.shield)}%` }}
              />
              <div className="absolute inset-0 grid grid-cols-4 pointer-events-none">
                <div className="border-r border-slate-950/50" />
                <div className="border-r border-slate-950/50" />
                <div className="border-r border-slate-950/50" />
              </div>
            </div>
            <span className="w-10 text-right font-mono-num text-xs font-extrabold text-sky-300">{hud.shield}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Heart className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="flex-1 h-4 bg-slate-950 border border-white/15 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  hud.hp <= Math.ceil(hud.maxHp * 0.25)
                    ? 'bg-gradient-to-r from-rose-600 to-red-400'
                    : 'bg-gradient-to-r from-emerald-500 to-lime-400'
                }`}
                style={{ width: `${Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100)}%` }}
              />
            </div>
            <span className="w-10 text-right font-mono-num text-sm font-extrabold text-white">{hud.hp}</span>
          </div>
        </div>
      </div>

      {/* Bottom Right: Voxel Crafting, Materials, Build Bar, Weapon Hotbar */}
      <div className="absolute bottom-5 right-5 flex flex-col items-end gap-2">
        {/* Voxel Crafting Strip */}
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
            onClick={() => engine.placeActiveCraftedStructure()}
            className="bg-[#0B1636]/95 border border-yellow-400/45 hover:bg-yellow-400 hover:text-slate-950 text-yellow-300 px-2.5 py-1 text-[11px] font-extrabold uppercase flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <span className="font-mono-num">[{formatKeyCode(settings.keybinds.placeCrafted)}]</span>
            <span>{activeRecipe.name}</span>
            <span className="font-mono-num">({activeStock})</span>
          </button>
          <button
            onClick={onOpenCrafting}
            className="bg-cyan-400 hover:bg-cyan-300 text-slate-950 px-3 py-1 text-[11px] font-extrabold uppercase flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Hammer className="w-3.5 h-3.5" />
            <span>Crafting [{formatKeyCode(settings.keybinds.openCrafting)}]</span>
          </button>
        </div>

        {/* Active Ammo / Gloo Blueprint Cue + Ice Tiers */}
        <div className="flex items-center gap-2">
          {hud.stage === 'arena' && hud.buildMode && modeObj.allowBuild ? (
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
                    !hud.infiniteAmmo && activeSlotObj.ammoInMag <= Math.ceil(activeSlotObj.weapon.magSize * 0.25)
                      ? 'text-rose-400'
                      : 'text-white'
                  }`}
                >
                  {hud.infiniteAmmo ? '∞' : activeSlotObj.ammoInMag}
                </span>
                <span className="text-xs font-bold text-slate-400">
                  / {hud.infiniteAmmo ? '∞' : activeSlotObj.reserveAmmo}
                </span>
              </div>
            )
          )}

          {modeObj.allowBuild && (
            <div className="pointer-events-auto flex items-center gap-1.5">
              {(
                [
                  {
                    id: 'wood',
                    label: 'Gelo Comum',
                    count: modeObj.infiniteMats ? '∞' : hud.mats.wood,
                    accent: 'text-cyan-200 border-cyan-300',
                  },
                  {
                    id: 'stone',
                    label: 'Compactado',
                    count: modeObj.infiniteMats ? '∞' : hud.mats.stone,
                    accent: 'text-sky-300 border-sky-400',
                  },
                  {
                    id: 'metal',
                    label: 'Gelo Azul',
                    count: modeObj.infiniteMats ? '∞' : hud.mats.metal,
                    accent: 'text-blue-300 border-blue-400',
                  },
                ] as const
              ).map((m) => {
                const isMatActive = hud.activeMaterial === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => engine.selectMaterial(m.id)}
                    className={`px-2.5 py-1.5 border flex items-center gap-1.5 font-mono-num text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      isMatActive
                        ? `bg-[#122B59] ${m.accent} shadow-md`
                        : 'bg-[#09122B]/92 border-white/15 text-slate-300 hover:border-white/35'
                    }`}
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

        {/* Curved Minecraft Gloo Wall Toggle Bar */}
        {hud.stage === 'arena' && modeObj.allowBuild && (
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => engine.selectBuildPiece('wall')}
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

        {/* 5 Visual Inventory Slots (Weapons, Heals, Pickaxe) */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {hud.slots.map((slot, idx) => {
            const isActive = !hud.buildMode && hud.activeSlot === idx;
            const rarity = slot ? RARITY_COLORS[slot.weapon.rarity] : null;
            const rBorder = rarity ? rarity.border : 'border-white/10';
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
                onClick={() => engine.selectSlot(idx)}
                className={`w-26 h-20 p-1.5 border-2 flex flex-col justify-between text-left transition-transform cursor-pointer ${rBorder} ${
                  isActive
                    ? 'bg-gradient-to-b from-[#1B2F6E] to-[#111E47] -translate-y-1.5 shadow-[0_8px_20px_rgba(56,189,248,0.28)]'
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
                      {hud.infiniteAmmo ? '∞' : slot.ammoInMag}
                      {!hud.infiniteAmmo && (
                        <span className="text-slate-400 font-semibold">/{slot.reserveAmmo}</span>
                      )}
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
                    <span className="text-[10px] font-bold text-white leading-none truncate">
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
      {menuPaused && hud.stage !== 'victory' && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-[#040816]/88 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#0B142E] border-2 border-sky-400/35 p-6 space-y-3 shadow-2xl">
            <h2 className="font-display text-3xl font-extrabold italic uppercase text-white text-center mb-3">
              Menu do Criativo 1v1
            </h2>
            <button
              onClick={onResume}
              className="w-full py-3 bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-display text-xl font-extrabold italic uppercase flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Continuar</span>
            </button>
            <button
              onClick={onOpenCrafting}
              className="w-full py-3 bg-cyan-500/20 border border-cyan-400/40 hover:bg-cyan-500/35 text-cyan-200 font-bold uppercase text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Hammer className="w-4 h-4" />
              <span>Bancada de Crafting</span>
            </button>
            <button
              onClick={onOpenAdmin}
              className="w-full py-3 bg-rose-500/20 border border-rose-400/40 hover:bg-rose-500/35 text-rose-200 font-bold uppercase text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              <span>Painel de Admin</span>
            </button>
            <button
              onClick={onOpenSettings}
              className="w-full py-3 bg-white/10 hover:bg-white/15 text-white font-bold uppercase text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span>Configurações</span>
            </button>
            <button
              onClick={onExitToMainMenu}
              className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold uppercase text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sair para o Menu Principal</span>
            </button>
          </div>
        </div>
      )}

      {/* VICTORY BOARD WITH [REVANCHE] & [VOLTAR AO LOBBY] */}
      {hud.stage === 'victory' && (
        <div className="pointer-events-auto fixed inset-0 z-40 bg-[#040816]/90 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#0B142E] border-2 border-yellow-400 p-8 text-center shadow-2xl space-y-5">
            <div className="flex justify-center">
              <Trophy className="w-16 h-16 text-yellow-400" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-amber-300">Contra Squad 1v1</div>
              <h2 className="font-display text-5xl font-extrabold italic uppercase text-amber-400 mt-1">
                {hud.winnerName === playerName || hud.winnerName?.startsWith(`${playerName} (`)
                  ? 'BOOYAH!'
                  : `${hud.winnerName} VENCEU!`}
              </h2>
              <p className="text-sm text-slate-300 mt-2 font-mono-num">
                Placar: {playerName} {hud.playerElims} × {hud.opponentElims} {hud.opponentName}
              </p>
            </div>

            <div className="flex flex-col gap-3 pt-2">
              <button
                onClick={() => engine.triggerRematch()}
                className="w-full py-3.5 bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-display text-2xl font-extrabold italic uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Revanche</span>
              </button>
              <button
                onClick={() => engine.returnToLobby()}
                className="w-full py-3 bg-sky-400/20 border border-sky-400/40 hover:bg-sky-400 hover:text-slate-950 text-sky-200 font-display text-xl font-extrabold italic uppercase cursor-pointer"
              >
                Voltar ao Lobby 20×15
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
