import React, { useEffect, useState } from 'react';
import { Boxes, Hammer, Layers, Shield, Sparkles, X } from 'lucide-react';
import { CRAFTING_RECIPES, VOXEL_MAT_INFO, formatKeyCode } from '../data/catalog';
import { soundEngine } from '../game/SoundEngine';
import { VoxelBlueprintId, VoxelMaterialType, VoxelMats } from '../types/game';

interface CraftingModalProps {
  voxelMats: VoxelMats;
  craftedItems: Record<VoxelBlueprintId, number>;
  activeBlueprint: VoxelBlueprintId;
  placeKeyCode: string;
  openKeyCode: string;
  onCraft: (id: VoxelBlueprintId, buildNow: boolean) => void;
  onSelectBlueprint: (id: VoxelBlueprintId) => void;
  onClose: () => void;
}

type FilterTab = 'todos' | 'bloco' | 'estrutura';

const MAT_ORDER: VoxelMaterialType[] = ['tronco', 'pedra', 'ferro', 'cristal'];

const VoxelCubeGlyph: React.FC<{ top: string; left: string; right: string; size?: number }> = ({
  top,
  left,
  right,
  size = 24,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
    <polygon points="12,2 22,7 12,12 2,7" fill={top} />
    <polygon points="2,7 12,12 12,22 2,17" fill={left} />
    <polygon points="22,7 12,12 12,22 22,17" fill={right} />
  </svg>
);

const MAT_PALETTE: Record<VoxelMaterialType, { top: string; left: string; right: string }> = {
  tronco: { top: '#C2823A', left: '#9A6324', right: '#7C4D18' },
  pedra: { top: '#94A3B8', left: '#64748B', right: '#475569' },
  ferro: { top: '#F1F5F9', left: '#CBD5E1', right: '#94A3B8' },
  cristal: { top: '#A5F3FC', left: '#22D3EE', right: '#0891B2' },
};

const BlueprintPreviewSvg: React.FC<{ id: VoxelBlueprintId }> = ({ id }) => {
  if (id === 'voxel_wood') return <VoxelCubeGlyph {...MAT_PALETTE.tronco} size={42} />;
  if (id === 'voxel_stone') return <VoxelCubeGlyph {...MAT_PALETTE.pedra} size={42} />;
  if (id === 'voxel_iron') return <VoxelCubeGlyph {...MAT_PALETTE.ferro} size={42} />;
  if (id === 'voxel_crystal') return <VoxelCubeGlyph {...MAT_PALETTE.cristal} size={42} />;

  return (
    <svg width="46" height="46" viewBox="0 0 48 48" className="shrink-0">
      {id === 'struct_staircase' && (
        <g>
          <rect x="6" y="34" width="10" height="8" fill="#9A6324" stroke="#522E0A" strokeWidth="1" />
          <rect x="14" y="26" width="10" height="16" fill="#B57B35" stroke="#522E0A" strokeWidth="1" />
          <rect x="22" y="18" width="10" height="24" fill="#71717A" stroke="#3F3F46" strokeWidth="1" />
          <rect x="30" y="10" width="12" height="32" fill="#94A3B8" stroke="#3F3F46" strokeWidth="1" />
        </g>
      )}
      {id === 'struct_bridge' && (
        <g>
          <rect x="4" y="22" width="10" height="8" fill="#9A6324" stroke="#522E0A" strokeWidth="1" />
          <rect x="14" y="22" width="10" height="8" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
          <rect x="24" y="22" width="10" height="8" fill="#9A6324" stroke="#522E0A" strokeWidth="1" />
          <rect x="34" y="22" width="10" height="8" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
        </g>
      )}
      {id === 'struct_bunker' && (
        <g>
          <rect x="8" y="18" width="32" height="22" fill="#64748B" stroke="#334155" strokeWidth="1.5" />
          <rect x="8" y="12" width="8" height="8" fill="#9A6324" stroke="#522E0A" strokeWidth="1" />
          <rect x="32" y="12" width="8" height="8" fill="#9A6324" stroke="#522E0A" strokeWidth="1" />
          <rect x="19" y="26" width="10" height="14" fill="#0F172A" />
        </g>
      )}
      {id === 'struct_shield_wall' && (
        <g>
          <rect x="6" y="26" width="12" height="14" fill="#64748B" stroke="#334155" strokeWidth="1" />
          <rect x="18" y="26" width="12" height="14" fill="#64748B" stroke="#334155" strokeWidth="1" />
          <rect x="30" y="26" width="12" height="14" fill="#64748B" stroke="#334155" strokeWidth="1" />
          <rect x="6" y="12" width="12" height="14" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
          <rect x="18" y="12" width="12" height="14" fill="#22D3EE" stroke="#0891B2" strokeWidth="1" />
          <rect x="30" y="12" width="12" height="14" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
        </g>
      )}
      {id === 'struct_tower' && (
        <g>
          <rect x="8" y="28" width="8" height="14" fill="#9A6324" stroke="#522E0A" strokeWidth="1" />
          <rect x="16" y="16" width="16" height="26" fill="#64748B" stroke="#334155" strokeWidth="1.2" />
          <rect x="12" y="10" width="24" height="8" fill="#CBD5E1" stroke="#475569" strokeWidth="1.2" />
        </g>
      )}
      {id === 'struct_fortress' && (
        <g>
          <rect x="6" y="18" width="36" height="24" fill="#64748B" stroke="#334155" strokeWidth="1.2" />
          <rect x="6" y="10" width="9" height="10" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
          <rect x="33" y="10" width="9" height="10" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
          <rect x="7" y="4" width="7" height="6" fill="#22D3EE" />
          <rect x="34" y="4" width="7" height="6" fill="#22D3EE" />
          <rect x="19" y="26" width="10" height="16" fill="#0F172A" />
        </g>
      )}
    </svg>
  );
};

export const CraftingModal: React.FC<CraftingModalProps> = ({
  voxelMats,
  craftedItems,
  activeBlueprint,
  placeKeyCode,
  openKeyCode,
  onCraft,
  onSelectBlueprint,
  onClose,
}) => {
  const [filter, setFilter] = useState<FilterTab>('todos');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === openKeyCode) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [openKeyCode, onClose]);

  const recipes = CRAFTING_RECIPES.filter((r) => (filter === 'todos' ? true : r.category === filter));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040816]/90 p-3 md:p-6">
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#09122B] border-2 border-cyan-400/45 flex flex-col shadow-[0_24px_60px_rgba(0,0,0,0.8)]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10 bg-[#0D1A3D]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-cyan-400 text-slate-950 flex items-center justify-center">
              <Hammer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl md:text-3xl font-extrabold italic uppercase text-white tracking-wide leading-none">
                Bancada de Crafting Voxel
              </h2>
              <p className="text-xs text-cyan-300/85 mt-0.5">
                Colete cubos brilhantes pelo mapa e construa estruturas instantâneas com [{formatKeyCode(placeKeyCode)}]
              </p>
            </div>
          </div>

          {/* Collected Voxel Resources */}
          <div className="flex flex-wrap items-center gap-2">
            {MAT_ORDER.map((matKey) => {
              const info = VOXEL_MAT_INFO[matKey];
              return (
                <div
                  key={matKey}
                  className="flex items-center gap-2 bg-[#060C1D] border border-white/15 px-3 py-1.5"
                >
                  <VoxelCubeGlyph {...MAT_PALETTE[matKey]} size={18} />
                  <div className="leading-tight">
                    <div className="text-[10px] font-bold uppercase text-slate-400">{info.shortName}</div>
                    <div className="font-mono-num text-sm font-extrabold text-white">{voxelMats[matKey]}</div>
                  </div>
                </div>
              );
            })}
            <button
              onClick={() => {
                soundEngine.playUiClick();
                onClose();
              }}
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Fechar Bancada de Crafting"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center justify-between gap-4 px-5 py-2.5 border-b border-white/10 bg-[#070E23]">
          <div className="flex items-center gap-2">
            {(
              [
                { id: 'todos', label: 'Todos', icon: <Layers className="w-3.5 h-3.5" /> },
                { id: 'bloco', label: 'Blocos Voxel', icon: <Boxes className="w-3.5 h-3.5" /> },
                { id: 'estrutura', label: 'Estruturas Customizadas', icon: <Sparkles className="w-3.5 h-3.5" /> },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  soundEngine.playUiClick();
                  setFilter(t.id);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  filter === t.id
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-300">
            <span>Atalho Bancada:</span>
            <span className="font-mono-num font-bold text-cyan-300 bg-white/5 border border-white/15 px-2 py-0.5">
              {formatKeyCode(openKeyCode)}
            </span>
            <span>Construir Ativo:</span>
            <span className="font-mono-num font-bold text-yellow-300 bg-white/5 border border-white/15 px-2 py-0.5">
              {formatKeyCode(placeKeyCode)}
            </span>
          </div>
        </div>

        {/* Recipes Grid */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {recipes.map((recipe) => {
            const stock = craftedItems[recipe.id] || 0;
            const isSelected = activeBlueprint === recipe.id;
            const costEntries = Object.entries(recipe.cost) as [VoxelMaterialType, number][];
            const canAfford = costEntries.every(([k, amt]) => voxelMats[k] >= amt);

            return (
              <div
                key={recipe.id}
                className={`p-3.5 border transition-colors flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-[#10214D] border-cyan-400'
                    : 'bg-[#0C1736] border-white/12 hover:border-white/25'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-14 h-14 bg-[#060C1D] border border-white/15 flex items-center justify-center shrink-0">
                    <BlueprintPreviewSvg id={recipe.id} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-extrabold italic uppercase text-white truncate">
                        {recipe.name}
                      </h3>
                      <span className="font-mono-num text-xs font-extrabold text-yellow-300 shrink-0">
                        +{recipe.outputCount}x
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5 leading-snug">{recipe.description}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] font-mono-num">
                      <span className="flex items-center gap-1 text-slate-300">
                        <Shield className="w-3 h-3 text-cyan-300" />
                        {recipe.hp} HP
                      </span>
                      <span className={stock > 0 ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
                        Estoque: {stock}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Ingredient Cost + Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <div className="flex flex-wrap items-center gap-2">
                    {costEntries.map(([matKey, amt]) => {
                      const owned = voxelMats[matKey];
                      const ok = owned >= amt;
                      return (
                        <div
                          key={matKey}
                          className={`flex items-center gap-1.5 px-2 py-1 border text-[11px] font-mono-num font-bold ${
                            ok
                              ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-300'
                              : 'bg-rose-500/10 border-rose-400/35 text-rose-300'
                          }`}
                        >
                          <VoxelCubeGlyph {...MAT_PALETTE[matKey]} size={13} />
                          <span>
                            {owned}/{amt} {VOXEL_MAT_INFO[matKey].shortName}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      onClick={() => onCraft(recipe.id, false)}
                      disabled={!canAfford}
                      className="px-3 py-1.5 bg-white/10 hover:bg-cyan-400 hover:text-slate-950 disabled:opacity-35 disabled:hover:bg-white/10 disabled:hover:text-white text-white text-xs font-extrabold uppercase whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      Craftar
                    </button>
                    <button
                      onClick={() => onCraft(recipe.id, true)}
                      disabled={!canAfford}
                      className="px-3 py-1.5 bg-yellow-400 hover:bg-yellow-300 disabled:opacity-35 disabled:hover:bg-yellow-400 text-slate-950 text-xs font-extrabold uppercase whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      Craftar e Construir
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Hotbar Blueprint Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-white/10 bg-[#0D1A3D]">
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
            <span className="text-[11px] font-bold uppercase text-slate-400 mr-1 shrink-0">
              Ativo [{formatKeyCode(placeKeyCode)}]:
            </span>
            {CRAFTING_RECIPES.filter((r) => (craftedItems[r.id] || 0) > 0 || r.id === activeBlueprint).map((r) => {
              const count = craftedItems[r.id] || 0;
              const active = r.id === activeBlueprint;
              return (
                <button
                  key={r.id}
                  onClick={() => {
                    soundEngine.playUiClick();
                    onSelectBlueprint(r.id);
                  }}
                  className={`px-2.5 py-1 border text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-cyan-400 text-slate-950 border-white'
                      : 'bg-[#060C1D] text-slate-200 border-white/15 hover:border-cyan-400/50'
                  }`}
                >
                  {r.name} <span className="font-mono-num">({count})</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
            className="px-5 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-base font-extrabold italic uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            Voltar ao Jogo
          </button>
        </div>
      </div>
    </div>
  );
};
