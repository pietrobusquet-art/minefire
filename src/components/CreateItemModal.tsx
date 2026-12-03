import React, { useMemo, useState } from 'react';
import { Coins, Sparkles, X } from 'lucide-react';
import { ITEM_CREATION_COST, RARITY_COLORS } from '../data/catalog';
import { HERO_CHARACTERS } from '../data/heroCharacters';
import { soundEngine } from '../game/SoundEngine';
import {
  CustomCreatedItem,
  CustomItemKind,
  PowerEffectType,
  Rarity,
} from '../types/game';
import { VoxelItemPreview } from './LobbyViews';

export type CustomItemDraft = Omit<CustomCreatedItem, 'id' | 'createdAt'> & {
  equipNow: boolean;
};

interface CreateItemModalProps {
  vbucks: number;
  onCreateItem: (draft: CustomItemDraft) => void;
  onClose: () => void;
}

const ALL_KINDS: { id: CustomItemKind; label: string; defaultName: string }[] = [
  { id: 'skin', label: 'Pacote', defaultName: 'Pacote Guardião' },
  { id: 'shirt', label: 'Camisa', defaultName: 'Jaqueta Forjada' },
  { id: 'pants', label: 'Calça', defaultName: 'Calça Hyper' },
  { id: 'shoes', label: 'Tênis', defaultName: 'Tênis Neon' },
  { id: 'fist', label: 'Punho', defaultName: 'Punho Chama' },
  { id: 'hair', label: 'Cabelo', defaultName: 'Cabelo Estilizado' },
  { id: 'mask', label: 'Máscara', defaultName: 'Máscara Lendária' },
  { id: 'face', label: 'Rosto', defaultName: 'Olhar Místico' },
  { id: 'backbling', label: 'Mochila', defaultName: 'Mochila Turbo' },
  { id: 'weaponSkin', label: 'Pintura Arma', defaultName: 'Pintura Cromada' },
];

const STYLE_OPTIONS: Record<CustomItemKind, { value: string; label: string }[]> = {
  skin: [
    { value: 'hair_spiky', label: 'Espetado Clássico' },
    { value: 'hood_neon', label: 'Capuz Neon' },
    { value: 'visor_omega', label: 'Capacete Visor' },
    { value: 'helmet_knight', label: 'Elmo Cavaleiro' },
    { value: 'ushanka_arctic', label: 'Gorro Ártico' },
  ],
  shirt: [
    { value: 'jacket', label: 'Jaqueta' },
    { value: 'hoodie', label: 'Moletom' },
    { value: 'tactical', label: 'Tático' },
    { value: 'jersey', label: 'Jersey Esporte' },
    { value: 'vest', label: 'Colete' },
    { value: 'street', label: 'Streetwear' },
  ],
  pants: [
    { value: 'joggers', label: 'Joggers' },
    { value: 'cargo', label: 'Cargo' },
    { value: 'cyber', label: 'Cyber' },
    { value: 'tactical', label: 'Tática' },
    { value: 'jeans', label: 'Jeans' },
    { value: 'shorts', label: 'Short' },
  ],
  shoes: [
    { value: 'cyber', label: 'Cyber Neon' },
    { value: 'sneaker', label: 'Sneaker' },
    { value: 'high_top', label: 'Cano Alto' },
    { value: 'boot', label: 'Bota Tática' },
    { value: 'runner', label: 'Corrida' },
  ],
  fist: [
    { value: 'flame', label: 'Chama Solar' },
    { value: 'lightning', label: 'Raio Relâmpago' },
    { value: 'frost', label: 'Gelo Glacial' },
    { value: 'void', label: 'Vazio Sombrio' },
    { value: 'cyber', label: 'Ciber Energia' },
    { value: 'dragon', label: 'Dragão Rubi' },
    { value: 'golden', label: 'Ouro Puro' },
    { value: 'cosmic', label: 'Cósmico' },
  ],
  hair: [
    { value: 'spiky', label: 'Espetado' },
    { value: 'mohawk', label: 'Moicano' },
    { value: 'afro', label: 'Black Power' },
    { value: 'long', label: 'Longo' },
    { value: 'ponytail', label: 'Rabo de Cavalo' },
    { value: 'samurai', label: 'Coque Samurai' },
    { value: 'dreads', label: 'Dreads' },
    { value: 'pompadour', label: 'Topete Clássico' },
    { value: 'buns', label: 'Coques Duplos' },
  ],
  mask: [
    { value: 'oni', label: 'Máscara Oni' },
    { value: 'ninja', label: 'Bandana Ninja' },
    { value: 'skull', label: 'Caveira Tática' },
    { value: 'kitsune', label: 'Raposa Kitsune' },
    { value: 'cyber_visor', label: 'Visor Cyber' },
    { value: 'bandana', label: 'Bandana Rua' },
    { value: 'gas_mask', label: 'Máscara de Gás' },
    { value: 'crown_mask', label: 'Coroa Imperial' },
  ],
  face: [
    { value: 'neon_eyes', label: 'Olhos Neon' },
    { value: 'scar', label: 'Cicatriz Épica' },
    { value: 'sunglasses', label: 'Óculos Escuros' },
    { value: 'eyepatch', label: 'Tapa-Olho Pirata' },
    { value: 'gold_eyes', label: 'Olhos Dourados' },
    { value: 'fierce', label: 'Olhar Feroz' },
    { value: 'robotic', label: 'Rosto Cibernético' },
    { value: 'classic', label: 'Clássico' },
  ],
  backbling: [
    { value: 'wings', label: 'Asas' },
    { value: 'reactor', label: 'Reator Arc' },
    { value: 'shield', label: 'Escudo Real' },
    { value: 'pack', label: 'Mochila Tática' },
  ],
  weaponSkin: [
    { value: 'neon', label: 'Neon' },
    { value: 'gold', label: 'Ouro' },
    { value: 'dragon', label: 'Dragão' },
    { value: 'cyber', label: 'Cyber' },
    { value: 'frost', label: 'Glacial' },
    { value: 'flame', label: 'Chamas' },
    { value: 'camo', label: 'Camuflado' },
  ],
};

const RARITY_LIST: Rarity[] = ['incomum', 'raro', 'epico', 'lendario'];

const POWER_EFFECT_OPTIONS: { id: PowerEffectType; label: string; presetName: string }[] = [
  { id: 'heal_aura', label: 'Aura de Cura (Suporte)', presetName: 'Chama Restauradora' },
  { id: 'shield_surge', label: 'Pulso de Colete (Defesa)', presetName: 'Barreira Instantânea' },
  { id: 'dash_blink', label: 'Avanço Relâmpago (Mobilidade)', presetName: 'Salto Dimensional' },
  { id: 'speed_overdrive', label: 'Super Velocidade (Mobilidade)', presetName: 'Turbo Supremo' },
  { id: 'shockwave_aoe', label: 'Onda de Choque (Ataque)', presetName: 'Impacto Sísmico' },
  { id: 'damage_frenzy', label: 'Fúria de Dano +35% (Ataque)', presetName: 'Modo Fúria' },
  { id: 'gloo_fortress', label: 'Fortaleza de Gel (Defesa)', presetName: 'Muralha Real' },
  { id: 'vampire_drain', label: 'Roubo de Vida (Suporte)', presetName: 'Sifão Vampírico' },
  { id: 'gravity_leap', label: 'Salto Gravitacional (Mobilidade)', presetName: 'Pulo Lunar' },
  { id: 'frost_freeze', label: 'Congelamento Glacial (Ataque)', presetName: 'Sopro Polar' },
];

const QUICK_PALETTES = [
  { label: 'Chama', primary: '#EA580C', secondary: '#1E1B4B', accent: '#FACC15' },
  { label: 'Ciber Azul', primary: '#0284C7', secondary: '#0F172A', accent: '#38BDF8' },
  { label: 'Rubro Real', primary: '#DC2626', secondary: '#111827', accent: '#FDE047' },
  { label: 'Esmeralda', primary: '#059669', secondary: '#064E3B', accent: '#6EE7B7' },
  { label: 'Sombra Roxo', primary: '#7C3AED', secondary: '#1E1B4B', accent: '#F472B6' },
  { label: 'Ouro Branco', primary: '#F8FAFC', secondary: '#1E293B', accent: '#F59E0B' },
];

const SKIN_TONES = ['#F5CBA7', '#E8B896', '#D4A373', '#9A6B4C', '#6B4423', '#94A3B8'];

export const CreateItemModal: React.FC<CreateItemModalProps> = ({
  vbucks,
  onCreateItem,
  onClose,
}) => {
  const [kind, setKind] = useState<CustomItemKind>('skin');
  const [name, setName] = useState('Pacote Guardião');
  const [description, setDescription] = useState('Item exclusivo forjado no Ateliê.');
  const [rarity, setRarity] = useState<Rarity>('epico');
  const [style, setStyle] = useState<string>(STYLE_OPTIONS.skin[0].value);
  const [primaryColor, setPrimaryColor] = useState('#0284C7');
  const [secondaryColor, setSecondaryColor] = useState('#0F172A');
  const [accentColor, setAccentColor] = useState('#38BDF8');
  const [skinTone, setSkinTone] = useState('#E8B896');
  const [enablePower, setEnablePower] = useState(true);
  const [powerEffect, setPowerEffect] = useState<PowerEffectType>('shockwave_aoe');
  const [powerName, setPowerName] = useState('Impacto Sísmico');
  const [equipNow, setEquipNow] = useState(true);

  const canAfford = vbucks >= ITEM_CREATION_COST;
  const trimmedName = name.trim();

  const handleKindChange = (nextKind: CustomItemKind) => {
    soundEngine.playUiClick();
    setKind(nextKind);
    setStyle(STYLE_OPTIONS[nextKind][0].value);
    const kInfo = ALL_KINDS.find((k) => k.id === nextKind);
    if (kInfo) {
      setName(`${kInfo.defaultName} #${Math.floor(10 + Math.random() * 89)}`);
    }
  };

  const previewProps = useMemo(() => {
    if (kind === 'skin') {
      return {
        previewKind: 'skin' as const,
        skin: {
          id: 'preview',
          name: trimmedName || 'Custom',
          description,
          rarity,
          price: 0,
          primaryColor,
          secondaryColor,
          accentColor,
          skinTone,
          headStyle: (style as never) || 'hair_spiky',
          metalness: 0.45,
        },
      };
    }
    if (kind === 'shirt') {
      return {
        previewKind: 'shirt' as const,
        shirt: {
          id: 'preview',
          name: trimmedName || 'Camisa',
          description,
          rarity,
          price: 0,
          style: (style as never) || 'jacket',
          primaryColor,
          secondaryColor,
          accentColor,
        },
      };
    }
    if (kind === 'pants') {
      return {
        previewKind: 'pants' as const,
        pants: {
          id: 'preview',
          name: trimmedName || 'Calça',
          description,
          rarity,
          price: 0,
          style: (style as never) || 'joggers',
          primaryColor,
          secondaryColor,
          accentColor,
        },
      };
    }
    if (kind === 'shoes') {
      return {
        previewKind: 'shoes' as const,
        shoes: {
          id: 'preview',
          name: trimmedName || 'Tênis',
          description,
          rarity,
          price: 0,
          style: (style as never) || 'cyber',
          primaryColor,
          secondaryColor,
          accentColor,
        },
      };
    }
    if (kind === 'fist') {
      return {
        previewKind: 'fist' as const,
        fist: {
          id: 'preview',
          name: trimmedName || 'Punho',
          description,
          rarity,
          price: 0,
          effectStyle: (style as never) || 'flame',
          primaryColor,
          secondaryColor,
          glowColor: accentColor,
        },
      };
    }
    if (kind === 'hair') {
      return {
        previewKind: 'hair' as const,
        hair: {
          id: 'preview',
          name: trimmedName || 'Cabelo',
          description,
          rarity,
          price: 0,
          style: (style as never) || 'spiky',
          primaryColor,
          accentColor,
        },
      };
    }
    if (kind === 'mask') {
      return {
        previewKind: 'mask' as const,
        mask: {
          id: 'preview',
          name: trimmedName || 'Máscara',
          description,
          rarity,
          price: 0,
          style: (style as never) || 'oni',
          primaryColor,
          secondaryColor,
          accentColor,
        },
      };
    }
    if (kind === 'face') {
      return {
        previewKind: 'face' as const,
        face: {
          id: 'preview',
          name: trimmedName || 'Rosto',
          description,
          rarity,
          price: 0,
          style: (style as never) || 'neon_eyes',
          eyeColor: accentColor,
          accentColor: primaryColor,
          skinToneOverride: skinTone,
        },
      };
    }
    if (kind === 'backbling') {
      return {
        previewKind: 'backbling' as const,
        backBling: {
          id: 'preview',
          name: trimmedName || 'Mochila',
          description,
          rarity,
          price: 0,
          shape: (style as never) || 'wings',
          primaryColor,
          accentColor,
        },
      };
    }
    return {
      previewKind: 'weaponSkin' as const,
      weaponSkin: {
        id: 'preview',
        name: trimmedName || 'Pintura',
        description,
        rarity,
        price: 0,
        pattern: (style as never) || 'neon',
        primaryColor,
        secondaryColor,
        accentColor,
        glowIntensity: 0.7,
        metalness: 0.55,
      },
    };
  }, [kind, trimmedName, description, rarity, style, primaryColor, secondaryColor, accentColor, skinTone]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAfford || trimmedName.length < 2) return;
    soundEngine.playChestOpen();
    onCreateItem({
      kind,
      name: trimmedName,
      description: description.trim() || 'Item exclusivo forjado no Ateliê.',
      rarity,
      style,
      primaryColor,
      secondaryColor,
      accentColor,
      skinTone: kind === 'skin' || kind === 'face' ? skinTone : undefined,
      powerEffect: kind === 'skin' && enablePower ? powerEffect : undefined,
      powerName: kind === 'skin' && enablePower ? (powerName.trim() || 'Poder Forjado') : undefined,
      equipNow,
    });
    onClose();
  };

  const heroPresetOptions = HERO_CHARACTERS.slice(0, 8);
  void heroPresetOptions;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040816]/90 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-4xl max-h-[90vh] bg-[#0B142E] border-2 border-amber-400/50 flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#101C3F] border-b border-white/10">
          <div className="flex items-center gap-3">
            <Sparkles className="w-6 h-6 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-2xl font-extrabold italic uppercase text-white leading-none">
                Ateliê de Criação — Forjar Item Próprio
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Crie seu próprio pacote, camisa, calça, tênis, punho, cabelo, máscara ou rosto por {ITEM_CREATION_COST} Dimas.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-[#081024] border border-yellow-400/40 px-3 py-1.5 font-mono-num text-sm font-extrabold text-yellow-300 whitespace-nowrap">
              <Coins className="w-4 h-4 text-yellow-400" />
              <span>{vbucks.toLocaleString('pt-BR')} Dimas</span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                onClose();
              }}
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Fechar Ateliê"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
          {/* Left: Live Preview */}
          <div className="flex flex-col gap-3">
            <div
              className="border-2 p-4 flex flex-col items-center justify-center bg-[#070E22]"
              style={{ borderColor: RARITY_COLORS[rarity].hex }}
            >
              <span
                className="text-[10px] font-extrabold uppercase tracking-wider mb-2"
                style={{ color: RARITY_COLORS[rarity].hex }}
              >
                {RARITY_COLORS[rarity].label}
              </span>
              <div className="w-40 h-40 flex items-center justify-center">
                <VoxelItemPreview {...previewProps} sizeClass="w-36 h-36" />
              </div>
              <div className="mt-3 text-center">
                <div className="font-display text-xl font-extrabold italic uppercase text-white">
                  {trimmedName || 'Sem Nome'}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{description}</div>
              </div>
            </div>

            <div className="bg-[#081024] border border-white/10 p-3 space-y-2">
              <div className="text-[10px] font-extrabold uppercase text-sky-300 tracking-wider">
                Paletas Rápidas
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {QUICK_PALETTES.map((pal) => (
                  <button
                    key={pal.label}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiClick();
                      setPrimaryColor(pal.primary);
                      setSecondaryColor(pal.secondary);
                      setAccentColor(pal.accent);
                    }}
                    className="flex items-center gap-1.5 px-2 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    <span className="w-3 h-3 border border-white/30 shrink-0" style={{ backgroundColor: pal.primary }} />
                    <span className="w-3 h-3 border border-white/30 shrink-0" style={{ backgroundColor: pal.accent }} />
                    <span className="truncate">{pal.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Configurator */}
          <div className="space-y-4">
            {/* Kind */}
            <div>
              <label className="block text-[11px] font-extrabold uppercase text-sky-300 tracking-wider mb-1.5">
                Categoria do Item
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {ALL_KINDS.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => handleKindChange(k.id)}
                    className={`px-2.5 py-2 text-xs font-extrabold uppercase border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      kind === k.id
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-[#081024] text-slate-200 border-white/15 hover:bg-white/10'
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Name & Rarity */}
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-3">
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
                  Nome do Item
                </label>
                <input
                  type="text"
                  maxLength={32}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#081024] border border-white/20 text-sm text-white focus:border-amber-400 outline-none"
                  placeholder="Ex: Calça Dragão Azul"
                />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
                  Raridade
                </label>
                <select
                  value={rarity}
                  onChange={(e) => setRarity(e.target.value as Rarity)}
                  className="w-full px-3 py-2 bg-[#081024] border border-white/20 text-sm font-bold text-white focus:border-amber-400 outline-none"
                >
                  {RARITY_LIST.map((r) => (
                    <option key={r} value={r}>
                      {RARITY_COLORS[r].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Style & Description */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
                  Estilo / Modelo 3D
                </label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full px-3 py-2 bg-[#081024] border border-white/20 text-sm font-bold text-white focus:border-amber-400 outline-none"
                >
                  {STYLE_OPTIONS[kind].map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1">
                  Descrição Curta
                </label>
                <input
                  type="text"
                  maxLength={70}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-[#081024] border border-white/20 text-sm text-white focus:border-amber-400 outline-none"
                />
              </div>
            </div>

            {/* Color Pickers */}
            <div className="grid grid-cols-3 gap-3">
              <label className="bg-[#081024] border border-white/15 p-2.5 flex items-center justify-between cursor-pointer">
                <span className="text-xs font-bold text-slate-200">Cor Principal</span>
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-8 h-7 bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="bg-[#081024] border border-white/15 p-2.5 flex items-center justify-between cursor-pointer">
                <span className="text-xs font-bold text-slate-200">Cor Secundária</span>
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="w-8 h-7 bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="bg-[#081024] border border-white/15 p-2.5 flex items-center justify-between cursor-pointer">
                <span className="text-xs font-bold text-slate-200">Brilho / Detalhe</span>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-8 h-7 bg-transparent border-0 cursor-pointer"
                />
              </label>
            </div>

            {(kind === 'skin' || kind === 'face') && (
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-slate-300 mb-1.5">
                  Tom de Pele
                </label>
                <div className="flex items-center gap-2">
                  {SKIN_TONES.map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setSkinTone(tone)}
                      className={`w-8 h-8 border-2 cursor-pointer ${
                        skinTone === tone ? 'border-amber-400 scale-110' : 'border-white/25'
                      }`}
                      style={{ backgroundColor: tone }}
                      aria-label={`Tom ${tone}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Power Config for Pacote/Skin */}
            {kind === 'skin' && (
              <div className="bg-[#081024] border border-cyan-400/35 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase text-cyan-300">
                    Incluir Poder Especial no Pacote [H]
                  </span>
                  <input
                    type="checkbox"
                    checked={enablePower}
                    onChange={(e) => setEnablePower(e.target.checked)}
                    className="w-4 h-4 accent-cyan-400 cursor-pointer"
                  />
                </div>
                {enablePower && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      value={powerEffect}
                      onChange={(e) => {
                        const eff = e.target.value as PowerEffectType;
                        setPowerEffect(eff);
                        const opt = POWER_EFFECT_OPTIONS.find((p) => p.id === eff);
                        if (opt) setPowerName(opt.presetName);
                      }}
                      className="px-2.5 py-2 bg-[#0B142E] border border-white/20 text-xs font-bold text-white outline-none"
                    >
                      {POWER_EFFECT_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      maxLength={28}
                      value={powerName}
                      onChange={(e) => setPowerName(e.target.value)}
                      placeholder="Nome do Poder"
                      className="px-2.5 py-2 bg-[#0B142E] border border-white/20 text-xs font-bold text-white outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={equipNow}
                onChange={(e) => setEquipNow(e.target.checked)}
                className="w-4 h-4 accent-amber-400 cursor-pointer"
              />
              <span>Equipar automaticamente no Cofre após forjar</span>
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#101C3F] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          {!canAfford ? (
            <span className="text-xs font-bold text-rose-300">
              Dimas insuficientes: você tem {vbucks.toLocaleString('pt-BR')} e precisa de {ITEM_CREATION_COST.toLocaleString('pt-BR')} Dimas.
            </span>
          ) : (
            <span className="text-xs text-slate-300">
              O item criado fica salvo na sua conta e aparece no Cofre em 3D.
            </span>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/15 text-xs font-bold uppercase text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canAfford || trimmedName.length < 2}
              className={`px-6 py-2.5 font-display text-lg font-extrabold italic uppercase flex items-center gap-2 whitespace-nowrap shrink-0 transition-all ${
                canAfford && trimmedName.length >= 2
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-105 text-slate-950 cursor-pointer shadow-lg'
                  : 'bg-slate-700 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Coins className="w-4 h-4" />
              <span>Criar Item · {ITEM_CREATION_COST.toLocaleString('pt-BR')} Dimas</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
