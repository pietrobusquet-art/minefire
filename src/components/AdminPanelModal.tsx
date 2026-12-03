import React, { useState } from 'react';
import {
  Check,
  Clock,
  Coins,
  Crosshair,
  Delete,
  Flame,
  Gamepad2,
  Gift,
  Hammer,
  Heart,
  KeyRound,
  Lock,
  MessageSquare,
  Package,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Shirt,
  Shuffle,
  Snowflake,
  Sparkles,
  Square,
  Sun,
  Swords,
  Trash2,
  UserPlus,
  Users,
  Wand2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  ADMIN_EVENT_CATEGORY_META,
  ADMIN_EVENTS,
  AdminEventCategory,
  AdminEventDef,
} from '../data/adminEvents';
import {
  BACK_BLINGS,
  CREATIVE_FISTS,
  CREATIVE_MODES,
  EMOTES,
  FACES,
  FISTS,
  GLIDERS,
  HAIRS,
  HERO_CHARACTERS,
  MASKS,
  PANTS,
  RARITY_COLORS,
  SHIRTS,
  SHOES,
  SKINS,
  STARTER_KITS,
  WEAPONS,
  WEAPON_SKINS,
} from '../data/catalog';
import { CreativeArenaEngine } from '../game/CreativeArenaEngine';
import { MatchEngine } from '../game/MatchEngine';
import { soundEngine } from '../game/SoundEngine';
import {
  ArenaThemeId,
  CreativeArenaHudState,
  CustomPromoCode,
  Loadout,
  TimeOfDayId,
} from '../types/game';

export interface AdminAccountContext {
  vbucks: number;
  totalXp: number;
  ownedIds: string[];
  loadout: Loadout;
  redeemedCodes: string[];
  customCodes: CustomPromoCode[];
  onGrantVbucks: (amount: number) => void;
  onGrantXp: (amount: number) => void;
  onUnlockAndEquip: (
    itemId: string,
    kind:
      | 'skin'
      | 'hair'
      | 'mask'
      | 'face'
      | 'shirt'
      | 'pants'
      | 'shoes'
      | 'fist'
      | 'weaponSkin'
      | 'backbling'
      | 'glider'
      | 'emote',
    equipNow: boolean
  ) => void;
  onUnlockAllCosmetics: () => void;
  onRedeemCode: (code: string) => { ok: boolean; message: string };
  onCreateCustomCode: (draft: {
    code: string;
    rewardType: 'vbucks' | 'xp' | 'skin' | 'all_cosmetics';
    vbucksAmount?: number;
    xpAmount?: number;
    itemId?: string;
  }) => { ok: boolean; message: string };
  onDeleteCustomCode: (code: string) => void;
}

interface AdminPanelModalProps {
  account: AdminAccountContext;
  hud?: CreativeArenaHudState | null;
  engine?: CreativeArenaEngine | null;
  matchEngine?: MatchEngine | null;
  bypassPin?: boolean;
  onClose: () => void;
}

type AdminTab = 'eventos' | 'economia' | 'geral' | 'poderes' | 'arsenal' | 'mundo' | 'br_match';
type CosmeticTab =
  | 'skins'
  | 'hairs'
  | 'masks'
  | 'faces'
  | 'shirts'
  | 'pants'
  | 'shoes'
  | 'fists'
  | 'weaponSkins'
  | 'backblings'
  | 'gliders'
  | 'emotes';

const SECRET_CODE = '1234';

export const BUILTIN_PROMO_HINTS: { code: string; desc: string }[] = [
  { code: 'FORTZONE2026', desc: '+2.500 V-Bucks & +1.500 XP' },
  { code: 'OURO9999', desc: '+10.000 V-Bucks' },
  { code: 'PODERES45', desc: 'Desbloqueia Todos os 45 Personagens com Poderes' },
  { code: 'CAVALEIRO', desc: 'Skin Cavaleiro Rubro + Escudo' },
  { code: 'SOMBRA', desc: 'Skin Sombra Neon + Asas Cyber' },
  { code: 'BANANINHA', desc: 'Skin Bananinha Dourada' },
  { code: 'OMEGA', desc: 'Skin Patrulheiro Ômega' },
  { code: 'VIPALL', desc: 'Desbloqueia Todas as Skins e Itens' },
];

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  account,
  hud,
  engine,
  matchEngine,
  bypassPin = false,
  onClose,
}) => {
  const isCreative = !!(hud && engine);
  const isUnlocked = bypassPin || !isCreative || !!hud?.adminUnlocked;

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>(isCreative ? 'geral' : 'eventos');
  const [cosmeticTab, setCosmeticTab] = useState<CosmeticTab>('skins');
  const [cosmeticSearch, setCosmeticSearch] = useState('');
  const [onlyPoweredSkins, setOnlyPoweredSkins] = useState(false);

  const [eventCategory, setEventCategory] = useState<'todos' | AdminEventCategory>('todos');
  const [eventFeedback, setEventFeedback] = useState<string | null>(null);
  const [firedEvents, setFiredEvents] = useState<Record<string, number>>({});

  const [hpDraft, setHpDraft] = useState(hud?.maxHp ?? 100);
  const [msgDraft, setMsgDraft] = useState('');

  // Economy & Code states
  const [customVbucksDraft, setCustomVbucksDraft] = useState('5000');
  const [codeInput, setCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [showHintCodes, setShowHintCodes] = useState(false);

  // Create custom code form
  const [newCodeName, setNewCodeName] = useState('');
  const [newCodeType, setNewCodeType] = useState<'vbucks' | 'xp' | 'skin' | 'all_cosmetics'>('vbucks');
  const [newCodeVbucks, setNewCodeVbucks] = useState('3000');
  const [newCodeXp, setNewCodeXp] = useState('2000');
  const [newCodeSkinId, setNewCodeSkinId] = useState(SKINS[1]?.id || SKINS[0].id);

  const handleUnlock = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = pinInput.trim().toUpperCase();
    if (cleaned === SECRET_CODE || cleaned === 'ADMIN') {
      soundEngine.playChestOpen();
      engine?.unlockAdmin();
      setPinError(false);
    } else {
      setPinError(true);
    }
  };

  if (!isUnlocked) {
    return (
      <div className="fixed inset-0 z-50 bg-[#040816]/92 flex items-center justify-center p-4">
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-sm bg-gradient-to-b from-[#101C3F] to-[#081026] border-2 border-rose-500/70 shadow-[0_0_50px_rgba(244,63,94,0.25)] overflow-hidden"
        >
          <div className="h-1.5 w-full bg-gradient-to-r from-rose-500 via-amber-400 to-sky-400" />
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-rose-400">
                <div className="p-2 bg-rose-500/15 border border-rose-400/40">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-extrabold italic uppercase text-white leading-none">
                    Painel Secreto
                  </h2>
                  <span className="text-[11px] uppercase tracking-widest text-rose-300 font-bold">
                    Acesso do Dono
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Digite o código do criador para liberar todos os poderes de Admin (padrão:{' '}
              <strong className="text-yellow-400 font-mono-num">1234</strong>).
            </p>

            <input
              type="password"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError(false);
              }}
              placeholder="••••"
              autoFocus
              className="w-full bg-[#060B1A] border border-white/20 px-4 py-2.5 text-center font-mono-num text-xl tracking-[0.35em] text-yellow-300 outline-none focus:border-sky-400"
            />

            <div className="grid grid-cols-3 gap-1.5 font-mono-num">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'ADMIN', '0'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setPinError(false);
                    if (k === 'ADMIN') setPinInput('ADMIN');
                    else setPinInput((p) => (p.length < 8 ? p + k : p));
                  }}
                  className="py-2 bg-white/5 hover:bg-sky-400/20 border border-white/10 text-sm font-bold text-white cursor-pointer"
                >
                  {k}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setPinInput((p) => p.slice(0, -1));
                }}
                className="py-2 bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/30 text-rose-300 flex items-center justify-center cursor-pointer"
                title="Apagar"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            {pinError && (
              <p className="text-xs text-rose-400 font-bold text-center">
                Código incorreto. Use 1234 ou ADMIN.
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3 bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-400 hover:brightness-105 text-slate-950 font-display text-xl font-extrabold italic uppercase cursor-pointer shadow-lg"
            >
              Desbloquear Painel Admin
            </button>
          </div>
        </form>
      </div>
    );
  }

  const activeModeObj = hud ? CREATIVE_MODES.find((m) => m.id === hud.activeMode) : null;
  const playerLevel = Math.floor(account.totalXp / 500) + 1;

  const weaponOrder = [
    'ar_lendario',
    'ar_raro',
    'shotgun_pump',
    'shotgun_tatica',
    'smg_raro',
    'sniper_lendario',
    'rpg_epico',
    'grenade',
    'flamethrower',
    'darts',
    'mini_shield',
    'shield_pot',
    'medkit',
    'chug_jug',
  ];

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    ...(isCreative
      ? [
          { id: 'geral' as const, label: 'Partida & Modos', icon: <Gamepad2 className="w-4 h-4" /> },
          { id: 'poderes' as const, label: 'Poderes & Física', icon: <Zap className="w-4 h-4" /> },
          { id: 'arsenal' as const, label: 'Arsenal & Kits', icon: <Swords className="w-4 h-4" /> },
          { id: 'mundo' as const, label: 'Arena & Jogadores', icon: <Wand2 className="w-4 h-4" /> },
        ]
      : []),
    { id: 'eventos', label: `Eventos de Admin (${ADMIN_EVENTS.length})`, icon: <Flame className="w-4 h-4 text-amber-400" /> },
    ...(matchEngine
      ? [{ id: 'br_match' as const, label: 'Admin Battle Royale', icon: <Swords className="w-4 h-4" /> }]
      : []),
    { id: 'economia', label: 'Dinheiro, Códigos & Skins', icon: <Coins className="w-4 h-4" /> },
  ];

  const triggerAdminEvent = (ev: AdminEventDef, playClick = true) => {
    if (playClick) soundEngine.playChestOpen();
    if (ev.vbucksReward) account.onGrantVbucks(ev.vbucksReward);
    if (ev.xpReward) account.onGrantXp(ev.xpReward);
    if (matchEngine) {
      matchEngine.adminTriggerEvent(ev.id);
      setEventFeedback(`${ev.emoji} Evento "${ev.name}" ativado ao vivo em Bermuda!`);
    } else if (engine) {
      engine.adminTriggerEvent(ev.id);
      setEventFeedback(`${ev.emoji} Evento "${ev.name}" ativado ao vivo na Arena 1v1!`);
    } else if (ev.vbucksReward || ev.xpReward) {
      setEventFeedback(`${ev.emoji} "${ev.name}" ativado na conta!`);
    } else {
      setEventFeedback(
        `${ev.emoji} "${ev.name}" disponível durante a partida (Bermuda ou Arena 1v1). Inicie uma partida e clique para disparar o efeito 3D!`
      );
    }
    setFiredEvents((prev) => ({ ...prev, [ev.id]: Date.now() }));
  };

  const triggerRandomEvent = () => {
    const pool = matchEngine || engine ? ADMIN_EVENTS : ADMIN_EVENTS.filter((e) => e.vbucksReward || e.xpReward);
    const pick = pool[Math.floor(Math.random() * pool.length)] || ADMIN_EVENTS[0];
    triggerAdminEvent(pick);
  };

  const triggerChaosCombo = () => {
    const inMatch = !!(matchEngine || engine);
    const picks = inMatch
      ? [
          ADMIN_EVENTS.find((e) => e.id === 'chuva_meteoros')!,
          ADMIN_EVENTS.find((e) => e.id === 'gravidade_lunar')!,
          ADMIN_EVENTS.find((e) => e.id === 'furia_3x')!,
        ]
      : [
          ADMIN_EVENTS.find((e) => e.id === 'festa_booyah')!,
          ADMIN_EVENTS.find((e) => e.id === 'chuva_dimas')!,
          ADMIN_EVENTS.find((e) => e.id === 'evento_xp_5x')!,
        ];
    picks.forEach((p, idx) => triggerAdminEvent(p, idx === 0));
    setEventFeedback(
      inMatch
        ? '🔥 MEGA COMBO CAOS ATIVADO: Chuva de Meteoros + Gravidade Lunar + Dano 3x!'
        : '💎 MEGA COMBO RECOMPENSAS: Festa do Booyah + Chuva de Dimas + Chuva de XP!'
    );
  };

  const handleRedeem = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const res = account.onRedeemCode(codeInput);
    setCodeFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      soundEngine.playChestOpen();
      setCodeInput('');
    } else {
      soundEngine.playUiClick();
    }
  };

  const handleCreateCode = (e: React.FormEvent) => {
    e.preventDefault();
    const res = account.onCreateCustomCode({
      code: newCodeName,
      rewardType: newCodeType,
      vbucksAmount: Number(newCodeVbucks) || 1000,
      xpAmount: Number(newCodeXp) || 1000,
      itemId: newCodeSkinId,
    });
    setCodeFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      soundEngine.playChestOpen();
      setNewCodeName('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#040816]/90 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[90vh] bg-gradient-to-b from-[#0E1938] to-[#081024] border-2 border-sky-400/50 flex flex-col shadow-[0_0_60px_rgba(56,189,248,0.2)] overflow-hidden">
        {/* Top Accent Stripe */}
        <div className="h-1.5 w-full bg-gradient-to-r from-yellow-400 via-sky-400 to-purple-500 shrink-0" />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 bg-[#0B1531] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-yellow-400/15 border border-yellow-400/40 text-yellow-400">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-3xl font-extrabold italic uppercase text-white leading-none">
                Painel de Administrador <span className="text-yellow-400">· Dono do Mapa</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Gerador de V-Bucks, códigos promocionais, skins liberadas e comandos avançados
              </p>
            </div>
          </div>

          {/* Live Status Telemetry */}
          <div className="flex items-center gap-2 font-mono-num text-[11px]">
            <div className="px-2.5 py-1 bg-sky-500/15 border border-sky-400/35 text-sky-300 font-bold flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-yellow-400" />
              <span>{account.vbucks.toLocaleString('pt-BR')} V-Bucks</span>
            </div>
            <div className="px-2.5 py-1 bg-white/5 border border-white/10 text-yellow-300 font-bold">
              NV {playerLevel} · {account.totalXp} XP
            </div>
            {hud && (
              <div className="hidden sm:block px-2.5 py-1 bg-white/5 border border-white/10 text-emerald-300 font-bold">
                {activeModeObj?.name}
              </div>
            )}
            <button
              onClick={onClose}
              className="ml-1 p-2 bg-white/5 hover:bg-rose-500 text-slate-300 hover:text-white border border-white/10 cursor-pointer transition-colors"
              title="Fechar Painel"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-6 pt-3 pb-0 bg-[#091229] border-b border-white/10 overflow-x-auto shrink-0">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                soundEngine.playUiClick();
                setActiveTab(tab.id);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider whitespace-nowrap cursor-pointer border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-yellow-400 bg-sky-400/15 text-yellow-300'
                  : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* TAB: ECONOMIA, CÓDIGOS & SKINS */}
          {activeTab === 'economia' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Dar Dinheiro (V-Bucks) & XP */}
                <div className="bg-white/[0.04] border border-white/10 p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-yellow-400 flex items-center gap-2">
                      <Coins className="w-4 h-4" />
                      <span>Dar Dinheiro (V-Bucks) & XP do Passe</span>
                    </h3>
                    <span className="font-mono-num text-xs font-extrabold text-white">
                      Saldo: {account.vbucks.toLocaleString('pt-BR')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[500, 2500, 10000, 50000].map((amt) => (
                      <button
                        key={amt}
                        onClick={() => {
                          soundEngine.playChestOpen();
                          account.onGrantVbucks(amt);
                        }}
                        className="py-2.5 px-2 bg-yellow-400/15 hover:bg-yellow-400 hover:text-slate-950 border border-yellow-400/45 text-yellow-300 font-mono-num text-xs font-extrabold uppercase cursor-pointer transition-colors"
                      >
                        +{amt.toLocaleString('pt-BR')}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={999999}
                      value={customVbucksDraft}
                      onChange={(e) => setCustomVbucksDraft(e.target.value)}
                      placeholder="Quantia..."
                      className="flex-1 bg-[#070C1D] border border-white/15 px-3 py-2 font-mono-num text-sm text-yellow-300 outline-none focus:border-yellow-400"
                    />
                    <button
                      onClick={() => {
                        const val = Math.max(1, Math.min(999999, Number(customVbucksDraft) || 0));
                        soundEngine.playChestOpen();
                        account.onGrantVbucks(val);
                      }}
                      className="px-4 py-2 bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-extrabold uppercase cursor-pointer whitespace-nowrap"
                    >
                      Dar V-Bucks
                    </button>
                  </div>

                  <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        soundEngine.playChestOpen();
                        account.onGrantXp(1000);
                      }}
                      className="py-2 px-3 bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 font-mono-num text-xs font-extrabold uppercase cursor-pointer"
                    >
                      +1.000 XP (Passe)
                    </button>
                    <button
                      onClick={() => {
                        soundEngine.playChestOpen();
                        account.onGrantXp(5000);
                      }}
                      className="py-2 px-3 bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/40 text-purple-200 font-mono-num text-xs font-extrabold uppercase cursor-pointer"
                    >
                      +5.000 XP (Subir Níveis)
                    </button>
                  </div>
                </div>

                {/* Colocar & Criar Códigos */}
                <div className="bg-white/[0.04] border border-white/10 p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-cyan-300 flex items-center gap-2">
                      <KeyRound className="w-4 h-4" />
                      <span>Resgatar & Criar Códigos Secretos</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowHintCodes((v) => !v)}
                      className="text-[11px] font-bold text-sky-300 hover:text-yellow-300 underline cursor-pointer"
                    >
                      {showHintCodes ? 'Ocultar Lista' : 'Ver Códigos Secretos'}
                    </button>
                  </div>

                  <form onSubmit={handleRedeem} className="flex gap-2">
                    <input
                      type="text"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                      placeholder="Digite um código (ex: FORTZONE2026)"
                      className="flex-1 bg-[#070C1D] border border-white/15 px-3 py-2 font-mono-num text-xs uppercase tracking-wider text-white outline-none focus:border-cyan-400"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold uppercase cursor-pointer whitespace-nowrap"
                    >
                      Resgatar
                    </button>
                  </form>

                  {codeFeedback && (
                    <div
                      className={`px-3 py-2 text-xs font-bold border ${
                        codeFeedback.ok
                          ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                          : 'bg-rose-500/15 border-rose-400/50 text-rose-300'
                      }`}
                    >
                      {codeFeedback.text}
                    </div>
                  )}

                  {showHintCodes && (
                    <div className="bg-[#070C1D] border border-white/10 p-2.5 space-y-1.5 max-h-36 overflow-y-auto">
                      {BUILTIN_PROMO_HINTS.map((h) => {
                        const used = account.redeemedCodes.includes(h.code);
                        return (
                          <div key={h.code} className="flex items-center justify-between text-[11px] gap-2">
                            <div>
                              <span className="font-mono-num font-extrabold text-yellow-300">{h.code}</span>
                              <span className="text-slate-400 ml-2">{h.desc}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setCodeInput(h.code)}
                              className={`px-2 py-0.5 text-[10px] font-bold uppercase cursor-pointer ${
                                used
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-white/10 hover:bg-cyan-400 hover:text-slate-950 text-white'
                              }`}
                            >
                              {used ? 'Usado' : 'Usar'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Criar Novo Código Customizado */}
                  <form onSubmit={handleCreateCode} className="pt-2 border-t border-white/10 space-y-2">
                    <div className="text-[11px] font-bold uppercase text-slate-300 flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-yellow-400" />
                      <span>Criar Novo Código de Recompensa</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newCodeName}
                        onChange={(e) => setNewCodeName(e.target.value.toUpperCase())}
                        placeholder="NOME DO CÓDIGO"
                        className="bg-[#070C1D] border border-white/15 px-2.5 py-1.5 font-mono-num text-xs uppercase text-white outline-none focus:border-yellow-400"
                      />
                      <select
                        value={newCodeType}
                        onChange={(e) =>
                          setNewCodeType(e.target.value as 'vbucks' | 'xp' | 'skin' | 'all_cosmetics')
                        }
                        className="bg-[#070C1D] border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none focus:border-yellow-400"
                      >
                        <option value="vbucks">Recompensa: V-Bucks</option>
                        <option value="xp">Recompensa: XP</option>
                        <option value="skin">Recompensa: Skin</option>
                        <option value="all_cosmetics">Todas as Skins</option>
                      </select>

                      {newCodeType === 'vbucks' && (
                        <input
                          type="number"
                          value={newCodeVbucks}
                          onChange={(e) => setNewCodeVbucks(e.target.value)}
                          placeholder="V-Bucks"
                          className="bg-[#070C1D] border border-white/15 px-2.5 py-1.5 font-mono-num text-xs text-yellow-300 outline-none"
                        />
                      )}
                      {newCodeType === 'xp' && (
                        <input
                          type="number"
                          value={newCodeXp}
                          onChange={(e) => setNewCodeXp(e.target.value)}
                          placeholder="XP"
                          className="bg-[#070C1D] border border-white/15 px-2.5 py-1.5 font-mono-num text-xs text-sky-300 outline-none"
                        />
                      )}
                      {newCodeType === 'skin' && (
                        <select
                          value={newCodeSkinId}
                          onChange={(e) => setNewCodeSkinId(e.target.value)}
                          className="bg-[#070C1D] border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
                        >
                          {SKINS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      )}
                      {newCodeType === 'all_cosmetics' && (
                        <div className="bg-[#070C1D] border border-white/10 px-2.5 py-1.5 text-[11px] text-emerald-300 flex items-center">
                          Pacote Completo
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2 bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/45 text-emerald-200 text-xs font-extrabold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Salvar Código Customizado</span>
                    </button>

                    {account.customCodes.length > 0 && (
                      <div className="space-y-1 pt-1 max-h-24 overflow-y-auto">
                        {account.customCodes.map((cc) => (
                          <div
                            key={cc.code}
                            className="flex items-center justify-between bg-[#070C1D] border border-white/10 px-2.5 py-1 text-[11px]"
                          >
                            <div>
                              <span className="font-mono-num font-bold text-yellow-300">{cc.code}</span>
                              <span className="text-slate-400 ml-2">{cc.label}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setCodeInput(cc.code)}
                                className="px-2 py-0.5 bg-cyan-500/20 text-cyan-200 font-bold uppercase text-[10px] cursor-pointer"
                              >
                                Testar
                              </button>
                              <button
                                type="button"
                                onClick={() => account.onDeleteCustomCode(cc.code)}
                                className="p-0.5 text-rose-400 hover:text-rose-300 cursor-pointer"
                                title="Remover"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </form>
                </div>
              </div>

              {/* Dar Pacotes, Roupas, Punhos & Gestos */}
              <div className="bg-white/[0.04] border border-white/10 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Shirt className="w-4 h-4 text-purple-400" />
                    <h3 className="text-xs font-bold uppercase tracking-widest text-purple-300">
                      Dar Pacotes, Roupas, Punhos & Gestos
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={cosmeticSearch}
                        onChange={(e) => setCosmeticSearch(e.target.value)}
                        placeholder="Buscar item..."
                        className="bg-[#080E1E] border border-white/15 focus:border-sky-400 pl-7 pr-2.5 py-1 text-[11px] text-white outline-none w-36"
                      />
                    </div>
                    {(
                      [
                        { id: 'skins', label: `Pacotes (${SKINS.length})` },
                        { id: 'hairs', label: `Cabelos (${HAIRS.length})` },
                        { id: 'masks', label: `Máscaras (${MASKS.length})` },
                        { id: 'faces', label: `Rostos (${FACES.length})` },
                        { id: 'shirts', label: `Camisas (${SHIRTS.length})` },
                        { id: 'pants', label: `Calças (${PANTS.length})` },
                        { id: 'shoes', label: `Tênis (${SHOES.length})` },
                        { id: 'fists', label: `Punhos (${FISTS.length})` },
                        { id: 'weaponSkins', label: `Armas (${WEAPON_SKINS.length})` },
                        { id: 'backblings', label: `Mochilas (${BACK_BLINGS.length})` },
                        { id: 'gliders', label: `Asas (${GLIDERS.length})` },
                        { id: 'emotes', label: `Gestos (${EMOTES.length})` },
                      ] as { id: CosmeticTab; label: string }[]
                    ).map((ct) => (
                      <button
                        key={ct.id}
                        onClick={() => {
                          soundEngine.playUiClick();
                          setCosmeticTab(ct.id);
                        }}
                        className={`px-3 py-1.5 text-[11px] font-extrabold uppercase border cursor-pointer whitespace-nowrap ${
                          cosmeticTab === ct.id
                            ? 'bg-sky-400 text-slate-950 border-white'
                            : 'bg-[#080E1E] text-slate-300 border-white/10 hover:border-white/30'
                        }`}
                      >
                        {ct.label}
                      </button>
                    ))}

                    {cosmeticTab === 'skins' && (
                      <button
                        type="button"
                        onClick={() => setOnlyPoweredSkins((p) => !p)}
                        className={`px-3 py-1.5 text-[11px] font-extrabold uppercase border cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                          onlyPoweredSkins
                            ? 'bg-cyan-400 text-slate-950 border-white'
                            : 'bg-[#080E1E] text-cyan-200 border-cyan-400/40 hover:border-cyan-300'
                        }`}
                      >
                        <Zap className="w-3 h-3" />
                        <span>Poderes ({HERO_CHARACTERS.length})</span>
                      </button>
                    )}

                    <button
                      onClick={() => {
                        soundEngine.playChestOpen();
                        account.onUnlockAllCosmetics();
                      }}
                      className="px-3.5 py-1.5 bg-gradient-to-r from-yellow-400 to-amber-300 text-slate-950 text-[11px] font-extrabold uppercase cursor-pointer whitespace-nowrap"
                    >
                      Desbloquear Tudo
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 max-h-96 overflow-y-auto pr-1">
                  {cosmeticTab === 'skins' &&
                    SKINS.filter((s) => {
                      if (onlyPoweredSkins && !s.power) return false;
                      const q = cosmeticSearch.trim().toLowerCase();
                      return (
                        !q ||
                        s.name.toLowerCase().includes(q) ||
                        (s.power && s.power.name.toLowerCase().includes(q))
                      );
                    }).map((s) => {
                        const owned = account.ownedIds.includes(s.id);
                        const equipped = account.loadout.outfitMode !== 'custom' && account.loadout.skinId === s.id;
                        const r = RARITY_COLORS[s.rarity];
                        return (
                          <div
                            key={s.id}
                            className={`border ${equipped ? 'border-yellow-400 bg-[#17285A]' : `${r.border} bg-[#09122B]`} p-2.5 flex flex-col justify-between gap-2`}
                          >
                            <div>
                              <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                              <div className="flex items-center gap-2 mb-1">
                                <span
                                  className="w-4 h-4 border border-white/30 shrink-0"
                                  style={{ backgroundColor: s.primaryColor }}
                                />
                                <span className="text-[10px] font-extrabold uppercase" style={{ color: r.hex }}>
                                  {r.label}
                                </span>
                              </div>
                              <div className="font-display text-sm font-extrabold uppercase text-white leading-tight">
                                {s.name}
                              </div>
                              {s.power && (
                                <div className="text-[10px] font-bold text-cyan-300 truncate mt-0.5">
                                  ⚡ {s.power.name}
                                </div>
                              )}
                            </div>
                            <button
                              onClick={() => {
                                soundEngine.playChestOpen();
                                account.onUnlockAndEquip(s.id, 'skin', true);
                              }}
                              className={`w-full py-1.5 text-[10px] font-extrabold uppercase cursor-pointer flex items-center justify-center gap-1 ${
                                equipped
                                  ? 'bg-yellow-400 text-slate-950'
                                  : owned
                                  ? 'bg-sky-400/20 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-400/40'
                                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                              }`}
                            >
                              {equipped ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Equipada</span>
                                </>
                              ) : owned ? (
                                <span>Equipar</span>
                              ) : (
                                <span>Dar & Equipar</span>
                              )}
                            </button>
                          </div>
                        );
                      })}

                  {cosmeticTab === 'hairs' &&
                    HAIRS.filter((h) =>
                      !cosmeticSearch.trim() ||
                      h.name.toLowerCase().includes(cosmeticSearch.trim().toLowerCase())
                    ).map((h) => {
                      const owned = account.ownedIds.includes(h.id);
                      const equipped = (account.loadout.hairId || HAIRS[0].id) === h.id;
                      const r = RARITY_COLORS[h.rarity];
                      return (
                        <div
                          key={h.id}
                          className={`border ${equipped ? 'border-yellow-400 bg-[#17285A]' : `${r.border} bg-[#09122B]`} p-2.5 flex flex-col justify-between gap-2`}
                        >
                          <div>
                            <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                            <div className="flex items-center gap-1.5">
                              <span className="w-3 h-3 border border-white/30" style={{ backgroundColor: h.primaryColor }} />
                              <span className="text-[10px] font-extrabold uppercase" style={{ color: r.hex }}>
                                {r.label}
                              </span>
                            </div>
                            <div className="font-display text-sm font-extrabold uppercase text-white leading-tight mt-0.5">
                              {h.name}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              soundEngine.playChestOpen();
                              account.onUnlockAndEquip(h.id, 'hair', true);
                            }}
                            className={`w-full py-1.5 text-[10px] font-extrabold uppercase cursor-pointer ${
                              equipped
                                ? 'bg-yellow-400 text-slate-950'
                                : owned
                                ? 'bg-sky-400/20 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-400/40'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            }`}
                          >
                            {equipped ? 'Equipado' : owned ? 'Equipar' : 'Dar & Equipar'}
                          </button>
                        </div>
                      );
                    })}

                  {cosmeticTab === 'masks' &&
                    MASKS.filter((m) =>
                      !cosmeticSearch.trim() ||
                      m.name.toLowerCase().includes(cosmeticSearch.trim().toLowerCase())
                    ).map((m) => {
                      const owned = account.ownedIds.includes(m.id);
                      const equipped = (account.loadout.maskId || MASKS[0].id) === m.id;
                      const r = RARITY_COLORS[m.rarity];
                      return (
                        <div
                          key={m.id}
                          className={`border ${equipped ? 'border-yellow-400 bg-[#17285A]' : `${r.border} bg-[#09122B]`} p-2.5 flex flex-col justify-between gap-2`}
                        >
                          <div>
                            <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                            <div className="flex items-center gap-1.5">
                              <span className="w-3 h-3 border border-white/30" style={{ backgroundColor: m.primaryColor }} />
                              <span className="text-[10px] font-extrabold uppercase" style={{ color: r.hex }}>
                                {r.label}
                              </span>
                            </div>
                            <div className="font-display text-sm font-extrabold uppercase text-white leading-tight mt-0.5">
                              {m.name}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              soundEngine.playChestOpen();
                              account.onUnlockAndEquip(m.id, 'mask', true);
                            }}
                            className={`w-full py-1.5 text-[10px] font-extrabold uppercase cursor-pointer ${
                              equipped
                                ? 'bg-yellow-400 text-slate-950'
                                : owned
                                ? 'bg-sky-400/20 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-400/40'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            }`}
                          >
                            {equipped ? 'Equipada' : owned ? 'Equipar' : 'Dar & Equipar'}
                          </button>
                        </div>
                      );
                    })}

                  {cosmeticTab === 'faces' &&
                    FACES.filter((f) =>
                      !cosmeticSearch.trim() ||
                      f.name.toLowerCase().includes(cosmeticSearch.trim().toLowerCase())
                    ).map((f) => {
                      const owned = account.ownedIds.includes(f.id);
                      const equipped = (account.loadout.faceId || FACES[0].id) === f.id;
                      const r = RARITY_COLORS[f.rarity];
                      return (
                        <div
                          key={f.id}
                          className={`border ${equipped ? 'border-yellow-400 bg-[#17285A]' : `${r.border} bg-[#09122B]`} p-2.5 flex flex-col justify-between gap-2`}
                        >
                          <div>
                            <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                            <div className="flex items-center gap-1.5">
                              <span className="w-3 h-3 border border-white/30" style={{ backgroundColor: f.eyeColor }} />
                              <span className="text-[10px] font-extrabold uppercase" style={{ color: r.hex }}>
                                {r.label}
                              </span>
                            </div>
                            <div className="font-display text-sm font-extrabold uppercase text-white leading-tight mt-0.5">
                              {f.name}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              soundEngine.playChestOpen();
                              account.onUnlockAndEquip(f.id, 'face', true);
                            }}
                            className={`w-full py-1.5 text-[10px] font-extrabold uppercase cursor-pointer ${
                              equipped
                                ? 'bg-yellow-400 text-slate-950'
                                : owned
                                ? 'bg-sky-400/20 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-400/40'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            }`}
                          >
                            {equipped ? 'Equipado' : owned ? 'Equipar' : 'Dar & Equipar'}
                          </button>
                        </div>
                      );
                    })}

                  {cosmeticTab === 'shirts' &&
                    SHIRTS.filter((s) =>
                      !cosmeticSearch.trim() ||
                      s.name.toLowerCase().includes(cosmeticSearch.trim().toLowerCase())
                    ).map((s) => {
                        const owned = account.ownedIds.includes(s.id);
                        const equipped = account.loadout.outfitMode === 'custom' && account.loadout.shirtId === s.id;
                        const r = RARITY_COLORS[s.rarity];
                        return (
                          <div
                            key={s.id}
                            className={`border ${equipped ? 'border-yellow-400 bg-[#17285A]' : `${r.border} bg-[#09122B]`} p-2.5 flex flex-col justify-between gap-2`}
                          >
                            <div>
                              <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                              <div className="text-[10px] font-extrabold uppercase" style={{ color: r.hex }}>
                                {r.label}
                              </div>
                              <div className="font-display text-sm font-extrabold uppercase text-white leading-tight">
                                {s.name}
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                soundEngine.playChestOpen();
                                account.onUnlockAndEquip(s.id, 'shirt', true);
                              }}
                              className={`w-full py-1.5 text-[10px] font-extrabold uppercase cursor-pointer ${
                                equipped
                                  ? 'bg-yellow-400 text-slate-950'
                                  : owned
                                  ? 'bg-sky-400/20 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-400/40'
                                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                              }`}
                            >
                              {equipped ? 'Equipada' : owned ? 'Equipar' : 'Dar & Equipar'}
                            </button>
                          </div>
                        );
                      })}

                  {cosmeticTab === 'pants' &&
                    PANTS.filter((p) =>
                      !cosmeticSearch.trim() ||
                      p.name.toLowerCase().includes(cosmeticSearch.trim().toLowerCase())
                    ).map((p) => {
                        const owned = account.ownedIds.includes(p.id);
                        const equipped = account.loadout.outfitMode === 'custom' && account.loadout.pantsId === p.id;
                        const r = RARITY_COLORS[p.rarity];
                        return (
                          <div
                            key={p.id}
                            className={`border ${equipped ? 'border-yellow-400 bg-[#17285A]' : `${r.border} bg-[#09122B]`} p-2.5 flex flex-col justify-between gap-2`}
                          >
                            <div>
                              <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                              <div className="text-[10px] font-extrabold uppercase" style={{ color: r.hex }}>
                                {r.label}
                              </div>
                              <div className="font-display text-sm font-extrabold uppercase text-white leading-tight">
                                {p.name}
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                soundEngine.playChestOpen();
                                account.onUnlockAndEquip(p.id, 'pants', true);
                              }}
                              className={`w-full py-1.5 text-[10px] font-extrabold uppercase cursor-pointer ${
                                equipped
                                  ? 'bg-yellow-400 text-slate-950'
                                  : owned
                                  ? 'bg-sky-400/20 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-400/40'
                                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                              }`}
                            >
                              {equipped ? 'Equipada' : owned ? 'Equipar' : 'Dar & Equipar'}
                            </button>
                          </div>
                        );
                      })}

                  {cosmeticTab === 'shoes' &&
                    SHOES.filter((sh) =>
                      !cosmeticSearch.trim() ||
                      sh.name.toLowerCase().includes(cosmeticSearch.trim().toLowerCase())
                    ).map((sh) => {
                        const owned = account.ownedIds.includes(sh.id);
                        const equipped = account.loadout.outfitMode === 'custom' && account.loadout.shoesId === sh.id;
                        const r = RARITY_COLORS[sh.rarity];
                        return (
                          <div
                            key={sh.id}
                            className={`border ${equipped ? 'border-yellow-400 bg-[#17285A]' : `${r.border} bg-[#09122B]`} p-2.5 flex flex-col justify-between gap-2`}
                          >
                            <div>
                              <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                              <div className="text-[10px] font-extrabold uppercase" style={{ color: r.hex }}>
                                {r.label}
                              </div>
                              <div className="font-display text-sm font-extrabold uppercase text-white leading-tight">
                                {sh.name}
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                soundEngine.playChestOpen();
                                account.onUnlockAndEquip(sh.id, 'shoes', true);
                              }}
                              className={`w-full py-1.5 text-[10px] font-extrabold uppercase cursor-pointer ${
                                equipped
                                  ? 'bg-yellow-400 text-slate-950'
                                  : owned
                                  ? 'bg-sky-400/20 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-400/40'
                                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                              }`}
                            >
                              {equipped ? 'Equipado' : owned ? 'Equipar' : 'Dar & Equipar'}
                            </button>
                          </div>
                        );
                      })}

                  {cosmeticTab === 'fists' &&
                    FISTS.filter((f) =>
                      !cosmeticSearch.trim() ||
                      f.name.toLowerCase().includes(cosmeticSearch.trim().toLowerCase())
                    ).map((f) => {
                      const owned = account.ownedIds.includes(f.id);
                      const equipped = (account.loadout.fistId || FISTS[0].id) === f.id;
                      const r = RARITY_COLORS[f.rarity];
                      return (
                        <div
                          key={f.id}
                          className={`border ${equipped ? 'border-yellow-400 bg-[#17285A]' : `${r.border} bg-[#09122B]`} p-2.5 flex flex-col justify-between gap-2`}
                        >
                          <div>
                            <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                            <div className="flex items-center gap-1.5">
                              <span className="w-3 h-3 border border-white/30" style={{ backgroundColor: f.glowColor }} />
                              <span className="text-[10px] font-extrabold uppercase" style={{ color: r.hex }}>
                                {r.label}
                              </span>
                            </div>
                            <div className="font-display text-sm font-extrabold uppercase text-white leading-tight mt-0.5">
                              {f.name}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              soundEngine.playChestOpen();
                              account.onUnlockAndEquip(f.id, 'fist', true);
                            }}
                            className={`w-full py-1.5 text-[10px] font-extrabold uppercase cursor-pointer ${
                              equipped
                                ? 'bg-yellow-400 text-slate-950'
                                : owned
                                ? 'bg-sky-400/20 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-400/40'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            }`}
                          >
                            {equipped ? 'Equipado' : owned ? 'Equipar' : 'Dar & Equipar'}
                          </button>
                        </div>
                      );
                    })}

                  {cosmeticTab === 'weaponSkins' &&
                    WEAPON_SKINS.filter((ws) =>
                      !cosmeticSearch.trim() ||
                      ws.name.toLowerCase().includes(cosmeticSearch.trim().toLowerCase())
                    ).map((ws) => {
                      const owned = account.ownedIds.includes(ws.id);
                      const equipped = (account.loadout.weaponSkinId || WEAPON_SKINS[0].id) === ws.id;
                      const r = RARITY_COLORS[ws.rarity];
                      return (
                        <div
                          key={ws.id}
                          className={`border ${equipped ? 'border-yellow-400 bg-[#17285A]' : `${r.border} bg-[#09122B]`} p-2.5 flex flex-col justify-between gap-2`}
                        >
                          <div>
                            <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                            <div className="flex items-center gap-1.5">
                              <span className="w-3 h-3 border border-white/30" style={{ backgroundColor: ws.accentColor }} />
                              <span className="text-[10px] font-extrabold uppercase" style={{ color: r.hex }}>
                                {r.label}
                              </span>
                            </div>
                            <div className="font-display text-sm font-extrabold uppercase text-white leading-tight mt-0.5">
                              {ws.name}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              soundEngine.playChestOpen();
                              account.onUnlockAndEquip(ws.id, 'weaponSkin', true);
                            }}
                            className={`w-full py-1.5 text-[10px] font-extrabold uppercase cursor-pointer ${
                              equipped
                                ? 'bg-yellow-400 text-slate-950'
                                : owned
                                ? 'bg-sky-400/20 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-400/40'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            }`}
                          >
                            {equipped ? 'Equipada' : owned ? 'Equipar' : 'Dar & Equipar'}
                          </button>
                        </div>
                      );
                    })}

                  {cosmeticTab === 'backblings' &&
                    BACK_BLINGS.filter((b) =>
                      !cosmeticSearch.trim() ||
                      b.name.toLowerCase().includes(cosmeticSearch.trim().toLowerCase())
                    ).map((b) => {
                      const owned = account.ownedIds.includes(b.id);
                      const equipped = account.loadout.backBlingId === b.id;
                      const r = RARITY_COLORS[b.rarity];
                      return (
                        <div
                          key={b.id}
                          className={`border ${equipped ? 'border-yellow-400 bg-[#17285A]' : `${r.border} bg-[#09122B]`} p-2.5 flex flex-col justify-between gap-2`}
                        >
                          <div>
                            <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                            <div className="text-[10px] font-extrabold uppercase" style={{ color: r.hex }}>
                              {r.label}
                            </div>
                            <div className="font-display text-sm font-extrabold uppercase text-white leading-tight">
                              {b.name}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              soundEngine.playChestOpen();
                              account.onUnlockAndEquip(b.id, 'backbling', true);
                            }}
                            className={`w-full py-1.5 text-[10px] font-extrabold uppercase cursor-pointer ${
                              equipped
                                ? 'bg-yellow-400 text-slate-950'
                                : owned
                                ? 'bg-sky-400/20 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-400/40'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            }`}
                          >
                            {equipped ? 'Equipada' : owned ? 'Equipar' : 'Dar & Equipar'}
                          </button>
                        </div>
                      );
                    })}

                  {cosmeticTab === 'gliders' &&
                    GLIDERS.filter((g) =>
                      !cosmeticSearch.trim() ||
                      g.name.toLowerCase().includes(cosmeticSearch.trim().toLowerCase())
                    ).map((g) => {
                      const owned = account.ownedIds.includes(g.id);
                      const equipped = (account.loadout.gliderId || 'asa_padrao') === g.id;
                      const r = RARITY_COLORS[g.rarity];
                      return (
                        <div
                          key={g.id}
                          className={`border ${equipped ? 'border-yellow-400 bg-[#17285A]' : `${r.border} bg-[#09122B]`} p-2.5 flex flex-col justify-between gap-2`}
                        >
                          <div>
                            <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                            <div className="text-[10px] font-extrabold uppercase" style={{ color: r.hex }}>
                              {r.label}
                            </div>
                            <div className="font-display text-sm font-extrabold uppercase text-white leading-tight">
                              {g.name}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              soundEngine.playChestOpen();
                              account.onUnlockAndEquip(g.id, 'glider', true);
                            }}
                            className={`w-full py-1.5 text-[10px] font-extrabold uppercase cursor-pointer ${
                              equipped
                                ? 'bg-yellow-400 text-slate-950'
                                : owned
                                ? 'bg-sky-400/20 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-400/40'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            }`}
                          >
                            {equipped ? 'Equipada' : owned ? 'Equipar' : 'Dar & Equipar'}
                          </button>
                        </div>
                      );
                    })}

                  {cosmeticTab === 'emotes' &&
                    EMOTES.filter((em) =>
                      !cosmeticSearch.trim() ||
                      em.name.toLowerCase().includes(cosmeticSearch.trim().toLowerCase())
                    ).map((em) => {
                      const owned = account.ownedIds.includes(em.id);
                      const equipped = account.loadout.emoteId === em.id;
                      const r = RARITY_COLORS[em.rarity];
                      return (
                        <div
                          key={em.id}
                          className={`border ${equipped ? 'border-yellow-400 bg-[#17285A]' : `${r.border} bg-[#09122B]`} p-2.5 flex flex-col justify-between gap-2`}
                        >
                          <div>
                            <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                            <div className="text-[10px] font-extrabold uppercase" style={{ color: r.hex }}>
                              {r.label}
                            </div>
                            <div className="font-display text-sm font-extrabold uppercase text-white leading-tight">
                              {em.name}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              soundEngine.playChestOpen();
                              account.onUnlockAndEquip(em.id, 'emote', true);
                            }}
                            className={`w-full py-1.5 text-[10px] font-extrabold uppercase cursor-pointer ${
                              equipped
                                ? 'bg-yellow-400 text-slate-950'
                                : owned
                                ? 'bg-sky-400/20 hover:bg-sky-400 hover:text-slate-950 text-sky-200 border border-sky-400/40'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            }`}
                          >
                            {equipped ? 'Equipado' : owned ? 'Equipar' : 'Dar & Equipar'}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {/* TAB: 24 EVENTOS DE ADMIN */}
          {activeTab === 'eventos' && (
            <div className="space-y-5">
              {/* Banner + Quick Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#14234E] via-[#1C1744] to-[#28123A] border border-amber-400/40 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-amber-400 text-slate-950 font-mono-num text-[10px] font-black uppercase">
                      {ADMIN_EVENTS.length} Eventos Reais
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      {matchEngine
                        ? 'Ativo em Bermuda Battle Royale'
                        : engine
                        ? 'Ativo na Arena Criativa 1v1'
                        : 'Lobby · Recompensas imediatas / Efeitos 3D em partida'}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-extrabold italic uppercase text-white mt-1">
                    Central de Eventos Ao Vivo do Administrador
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={triggerRandomEvent}
                    className="px-3.5 py-2.5 bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-extrabold uppercase flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    <Shuffle className="w-4 h-4" />
                    <span>Evento Aleatório</span>
                  </button>
                  <button
                    onClick={triggerChaosCombo}
                    className="px-3.5 py-2.5 bg-gradient-to-r from-rose-500 to-amber-500 hover:brightness-110 text-white text-xs font-extrabold uppercase flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    <Flame className="w-4 h-4" />
                    <span>Mega Combo (3x)</span>
                  </button>
                  {(matchEngine || engine) && (
                    <button
                      onClick={onClose}
                      className="px-3.5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold uppercase cursor-pointer"
                    >
                      Voltar ao Jogo
                    </button>
                  )}
                </div>
              </div>

              {eventFeedback && (
                <div className="px-4 py-2.5 bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
                  <span>{eventFeedback}</span>
                  <button
                    onClick={() => setEventFeedback(null)}
                    className="text-emerald-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Category Filters */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'todos', label: `Todos (${ADMIN_EVENTS.length})` },
                    { id: 'caos', label: 'Caos & Combate' },
                    { id: 'clima', label: 'Clima & Céu' },
                    { id: 'saque', label: 'Saque & Arena' },
                    { id: 'buff', label: 'Poderes & Buffs' },
                    { id: 'recompensa', label: 'Dimas & XP' },
                  ] as { id: 'todos' | AdminEventCategory; label: string }[]
                ).map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => {
                      soundEngine.playUiClick();
                      setEventCategory(cat.id);
                    }}
                    className={`px-3 py-1.5 text-[11px] font-extrabold uppercase border cursor-pointer transition-colors ${
                      eventCategory === cat.id
                        ? 'bg-yellow-400 text-slate-950 border-yellow-300'
                        : 'bg-[#081024] text-slate-300 border-white/15 hover:border-sky-400/50 hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* 24 Event Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {ADMIN_EVENTS.filter((ev) => eventCategory === 'todos' || ev.category === eventCategory).map(
                  (ev, idx) => {
                    const catMeta = ADMIN_EVENT_CATEGORY_META[ev.category];
                    const wasFired = !!firedEvents[ev.id];
                    const isAccountReward = !!(ev.vbucksReward || ev.xpReward);
                    return (
                      <div
                        key={ev.id}
                        className={`flex flex-col justify-between bg-[#081128] border transition-colors p-3.5 ${
                          wasFired
                            ? 'border-yellow-400/80 shadow-[0_0_20px_rgba(250,204,21,0.12)]'
                            : 'border-white/12 hover:border-sky-400/50'
                        }`}
                      >
                        <div>
                          <div className="h-1 w-full mb-2.5" style={{ backgroundColor: ev.accentColor }} />
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-extrabold uppercase border ${catMeta.badgeClass}`}
                            >
                              {catMeta.label}
                            </span>
                            <span className="font-mono-num text-[10px] font-bold text-slate-400">
                              #{String(idx + 1).padStart(2, '0')} ·{' '}
                              {ev.durationSec > 0 ? `${ev.durationSec}s` : 'Instantâneo'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xl leading-none">{ev.emoji}</span>
                            <div>
                              <h4 className="font-display text-lg font-extrabold italic uppercase text-white leading-tight">
                                {ev.name}
                              </h4>
                              <p className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                                {ev.subtitle}
                              </p>
                            </div>
                          </div>
                          <p className="text-xs text-slate-300 mt-2 leading-relaxed">{ev.description}</p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase text-slate-400">
                            {matchEngine || engine
                              ? 'Efeito 3D ao vivo'
                              : isAccountReward
                              ? 'Funciona no Lobby'
                              : 'Usar na Partida'}
                          </span>
                          <button
                            onClick={() => triggerAdminEvent(ev)}
                            className="px-3 py-1.5 text-[11px] font-extrabold uppercase text-slate-950 cursor-pointer transition-transform active:scale-95"
                            style={{ backgroundColor: ev.accentColor }}
                          >
                            {wasFired ? 'Disparar Novamente' : 'Ativar Evento'}
                          </button>
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            </div>
          )}

          {/* TAB: BATTLE ROYALE ADMIN */}
          {activeTab === 'br_match' && matchEngine && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <button
                  onClick={() => matchEngine.adminHealAll()}
                  className="py-3 px-4 bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/45 text-emerald-200 text-xs font-extrabold uppercase flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Heart className="w-4 h-4" />
                  <span>Curar 100% + Escudo</span>
                </button>
                <button
                  onClick={() => matchEngine.adminGiveMats()}
                  className="py-3 px-4 bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-200 text-xs font-extrabold uppercase flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Package className="w-4 h-4" />
                  <span>+999 Materiais & Voxel</span>
                </button>
              </div>

              <div className="bg-white/[0.04] border border-white/10 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300">
                  Entregar Arma na Ilha Agora
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                  {weaponOrder.map((wId) => {
                    const w = WEAPONS[wId];
                    if (!w) return null;
                    const r = RARITY_COLORS[w.rarity];
                    return (
                      <button
                        key={w.id}
                        onClick={() => matchEngine.adminGiveWeapon(w.id)}
                        className={`text-left border ${r.border} bg-[#0A132D] hover:bg-[#162758] p-2.5 cursor-pointer`}
                      >
                        <div className={`h-1.5 w-full bg-gradient-to-r ${r.bg} mb-2`} />
                        <div className="text-[10px] font-bold uppercase text-slate-400">{r.label}</div>
                        <div className="font-display text-sm font-extrabold uppercase text-white leading-tight">
                          {w.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 1 (CREATIVE): GERAL & MODOS */}
          {activeTab === 'geral' && hud && engine && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white/[0.04] border border-white/10 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300">
                  Controle da Partida
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => {
                      engine.adminStartMatch();
                      onClose();
                    }}
                    className="py-3 px-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold uppercase flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Iniciar Agora</span>
                  </button>
                  <button
                    onClick={() => {
                      engine.adminRestartMatch();
                      onClose();
                    }}
                    className="py-3 px-2 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold uppercase flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reiniciar</span>
                  </button>
                  <button
                    onClick={() => {
                      engine.adminEndMatch();
                      onClose();
                    }}
                    className="py-3 px-2 bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold uppercase flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-4 h-4" />
                    <span>Encerrar</span>
                  </button>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => engine.adminTogglePauseWorld()}
                    className={`flex-1 py-2.5 px-3 text-xs font-extrabold uppercase flex items-center justify-center gap-2 cursor-pointer border ${
                      hud.worldPaused
                        ? 'bg-amber-400 text-slate-950 border-amber-200'
                        : 'bg-white/10 text-white border-white/10 hover:bg-white/15'
                    }`}
                  >
                    <Pause className="w-4 h-4" />
                    <span>{hud.worldPaused ? 'Retomar Jogo' : 'Pausar Jogo'}</span>
                  </button>
                  <button
                    onClick={() => engine.adminToggleInfiniteTime()}
                    className={`flex-1 py-2.5 px-3 text-xs font-extrabold uppercase flex items-center justify-center gap-2 cursor-pointer border ${
                      hud.infiniteTime
                        ? 'bg-sky-400 text-slate-950 border-sky-200'
                        : 'bg-white/10 text-white border-white/10 hover:bg-white/15'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    <span>Tempo Infinito: {hud.infiniteTime ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
              </div>

              <div className="bg-white/[0.04] border border-white/10 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300 flex items-center gap-2">
                  <Sun className="w-4 h-4 text-yellow-400" />
                  <span>Iluminação e Horário do Mapa</span>
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'dia', label: 'Dia Claro', desc: 'Sol vibrante' },
                      { id: 'entardecer', label: 'Entardecer', desc: 'Pôr do sol épico' },
                      { id: 'noite', label: 'Noite Neon', desc: 'Clima ciber' },
                    ] as { id: TimeOfDayId; label: string; desc: string }[]
                  ).map((tod) => (
                    <button
                      key={tod.id}
                      onClick={() => engine.adminSetTimeOfDay(tod.id)}
                      className={`p-3 text-left border cursor-pointer transition-colors ${
                        hud.timeOfDay === tod.id
                          ? 'bg-yellow-400 text-slate-950 border-yellow-200'
                          : 'bg-[#080E1E] text-white border-white/10 hover:border-sky-400/50'
                      }`}
                    >
                      <div className="text-xs font-extrabold uppercase">{tod.label}</div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          hud.timeOfDay === tod.id ? 'text-slate-800 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {tod.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white/[0.04] border border-white/10 p-4 space-y-3 md:col-span-2">
                <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300">
                  Trocar Modo de Jogo Instantaneamente
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {CREATIVE_MODES.map((m) => {
                    const active = hud.activeMode === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => engine.adminSelectMode(m.id)}
                        className={`p-3 text-left border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#17285A] border-yellow-400 shadow-[0_0_20px_rgba(250,204,21,0.2)]'
                            : 'bg-[#080E1E] border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="h-1 w-full mb-2" style={{ backgroundColor: m.color }} />
                        <div className="font-display text-base font-extrabold uppercase text-white">
                          {m.name}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 line-clamp-2">{m.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white/[0.04] border border-white/10 p-4 space-y-3 md:col-span-2">
                <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  <span>Dispositivo de Anúncio Global</span>
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={msgDraft}
                    onChange={(e) => setMsgDraft(e.target.value)}
                    placeholder="Digite um aviso que aparecerá no topo da tela..."
                    className="flex-1 bg-[#070C1D] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                  />
                  <button
                    onClick={() => {
                      engine.adminBroadcastMessage(msgDraft);
                      setMsgDraft('');
                    }}
                    className="px-5 py-2 bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-extrabold uppercase cursor-pointer"
                  >
                    Transmitir
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {['1v1 Valendo!', 'Só Espingarda Pump!', 'Build Fight Livre!', 'Sem Derrubar Construção!'].map(
                    (preset) => (
                      <button
                        key={preset}
                        onClick={() => engine.adminBroadcastMessage(preset)}
                        className="px-2.5 py-1 bg-white/5 hover:bg-sky-400/20 border border-white/10 text-[11px] font-semibold text-slate-300 cursor-pointer"
                      >
                        + {preset}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2 (CREATIVE): PODERES & FÍSICA */}
          {activeTab === 'poderes' && hud && engine && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white/[0.04] border border-white/10 p-4 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300">
                  Vida, Escudo e Materiais
                </h3>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 flex items-center gap-1.5">
                      <Heart className="w-4 h-4 text-emerald-400" />
                      Definir Vida Máxima
                    </span>
                    <span className="font-mono-num font-bold text-emerald-400">{hpDraft} HP</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={50}
                      max={500}
                      step={25}
                      value={hpDraft}
                      onChange={(e) => setHpDraft(Number(e.target.value))}
                      className="flex-1 accent-emerald-400 cursor-pointer"
                    />
                    <button
                      onClick={() => engine.adminSetHealth(hpDraft)}
                      className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold uppercase cursor-pointer"
                    >
                      Aplicar
                    </button>
                  </div>
                  <div className="flex gap-1.5">
                    {[100, 150, 200, 500].map((v) => (
                      <button
                        key={v}
                        onClick={() => {
                          setHpDraft(v);
                          engine.adminSetHealth(v);
                        }}
                        className="flex-1 py-1 bg-white/5 hover:bg-emerald-500/20 border border-white/10 font-mono-num text-[11px] font-bold text-slate-200 cursor-pointer"
                      >
                        {v} HP
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    onClick={() => engine.adminHealAll()}
                    className="py-2.5 px-2 bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-200 text-xs font-extrabold uppercase flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Heart className="w-4 h-4" />
                    <span>Curar 100%</span>
                  </button>
                  <button
                    onClick={() => engine.adminAddShield(50)}
                    className="py-2.5 px-2 bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 text-xs font-extrabold uppercase flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Shield className="w-4 h-4" />
                    <span>+50 Escudo</span>
                  </button>
                  <button
                    onClick={() => engine.adminGiveMaxMats()}
                    className="py-2.5 px-2 bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200 text-xs font-extrabold uppercase flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Package className="w-4 h-4" />
                    <span>+999 Mats</span>
                  </button>
                </div>
              </div>

              <div className="bg-white/[0.04] border border-white/10 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300">
                  Super Poderes de Administrador
                </h3>

                <button
                  onClick={() => engine.adminToggleGodMode()}
                  className={`w-full p-3 border flex items-center justify-between cursor-pointer transition-colors ${
                    hud.godMode
                      ? 'bg-yellow-400 text-slate-950 border-yellow-200'
                      : 'bg-[#080E1E] text-white border-white/10 hover:border-yellow-400/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <Sparkles className="w-5 h-5" />
                    <div>
                      <div className="text-xs font-extrabold uppercase">Modo Deus (Invencível)</div>
                      <div className={`text-[11px] ${hud.godMode ? 'text-slate-800' : 'text-slate-400'}`}>
                        Você não sofre nenhum dano de combate
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-num text-xs font-extrabold">{hud.godMode ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  onClick={() => engine.adminToggleInfiniteAmmo()}
                  className={`w-full p-3 border flex items-center justify-between cursor-pointer transition-colors ${
                    hud.infiniteAmmo
                      ? 'bg-sky-400 text-slate-950 border-sky-200'
                      : 'bg-[#080E1E] text-white border-white/10 hover:border-sky-400/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <Flame className="w-5 h-5" />
                    <div>
                      <div className="text-xs font-extrabold uppercase">Munição Infinita</div>
                      <div className={`text-[11px] ${hud.infiniteAmmo ? 'text-slate-800' : 'text-slate-400'}`}>
                        Atire sem gastar pente nem precisar recarregar
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-num text-xs font-extrabold">{hud.infiniteAmmo ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  onClick={() => engine.adminToggleOneShot()}
                  className={`w-full p-3 border flex items-center justify-between cursor-pointer transition-colors ${
                    hud.oneShotKill
                      ? 'bg-rose-500 text-white border-rose-300'
                      : 'bg-[#080E1E] text-white border-white/10 hover:border-rose-400/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <Crosshair className="w-5 h-5" />
                    <div>
                      <div className="text-xs font-extrabold uppercase">Abate em 1 Tiro (Instakill)</div>
                      <div className={`text-[11px] ${hud.oneShotKill ? 'text-rose-100' : 'text-slate-400'}`}>
                        Qualquer disparo causa 999 de dano no oponente
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-num text-xs font-extrabold">{hud.oneShotKill ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              <div className="bg-white/[0.04] border border-white/10 p-4 space-y-3 md:col-span-2">
                <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300 flex items-center gap-2">
                  <Wind className="w-4 h-4" />
                  <span>Modificadores de Física em Tempo Real</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-300">Gravidade da Arena</div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { val: 0.35, label: 'Lua (0.35x)' },
                        { val: 1.0, label: 'Normal (1.0x)' },
                        { val: 1.8, label: 'Pesada (1.8x)' },
                      ].map((g) => (
                        <button
                          key={g.val}
                          onClick={() => engine.adminSetGravity(g.val)}
                          className={`py-2 px-2 text-xs font-extrabold uppercase border cursor-pointer ${
                            Math.abs(hud.gravityMultiplier - g.val) < 0.05
                              ? 'bg-purple-400 text-slate-950 border-purple-200'
                              : 'bg-[#080E1E] text-slate-200 border-white/10 hover:border-purple-400/50'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-300">Velocidade do Administrador</div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { val: 1.0, label: 'Padrão (1.0x)' },
                        { val: 1.5, label: 'Rápida (1.5x)' },
                        { val: 2.2, label: 'Turbo (2.2x)' },
                      ].map((s) => (
                        <button
                          key={s.val}
                          onClick={() => engine.adminSetSpeedBoost(s.val)}
                          className={`py-2 px-2 text-xs font-extrabold uppercase border cursor-pointer ${
                            Math.abs(hud.adminSpeedBoost - s.val) < 0.05
                              ? 'bg-amber-400 text-slate-950 border-amber-200'
                              : 'bg-[#080E1E] text-slate-200 border-white/10 hover:border-amber-400/50'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3 (CREATIVE): ARSENAL & KITS */}
          {activeTab === 'arsenal' && hud && engine && (
            <div className="space-y-5">
              <div className="bg-white/[0.04] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300">
                    Entregar Arma ou Item Instantaneamente
                  </h3>
                  <span className="text-[11px] text-slate-400">Clique para equipar no seu inventário</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                  {weaponOrder.map((wId) => {
                    const w = WEAPONS[wId];
                    if (!w) return null;
                    const r = RARITY_COLORS[w.rarity];
                    return (
                      <button
                        key={w.id}
                        onClick={() => engine.adminGiveWeapon(w.id)}
                        className={`text-left border ${r.border} bg-[#0A132D] hover:bg-[#162758] p-2.5 transition-transform hover:-translate-y-0.5 cursor-pointer`}
                      >
                        <div className={`h-1.5 w-full bg-gradient-to-r ${r.bg} mb-2`} />
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {r.label}
                        </div>
                        <div className="font-display text-sm font-extrabold uppercase text-white leading-tight mt-0.5">
                          {w.name}
                        </div>
                        <div className="font-mono-num text-[11px] text-yellow-300 mt-1.5">
                          {w.type === 'shield' || w.type === 'medkit'
                            ? `+${w.damage} ${w.type === 'shield' ? 'Escudo' : 'Vida'}`
                            : `Dano ${w.damage}${w.pellets > 1 ? `×${w.pellets}` : ''}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white/[0.04] border border-white/10 p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300">
                    Trocar Conjunto Inicial (Kit)
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {STARTER_KITS.map((kit) => (
                      <button
                        key={kit.id}
                        onClick={() => engine.adminSelectKit(kit.id)}
                        className={`p-2.5 text-left border cursor-pointer ${
                          hud.activeKit === kit.id
                            ? 'bg-[#17285A] border-yellow-400'
                            : 'bg-[#080E1E] border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="h-1 w-full mb-1.5" style={{ backgroundColor: kit.color }} />
                        <div className="font-display text-base font-extrabold uppercase text-white">
                          {kit.name}
                        </div>
                        <div className="text-[10px] text-slate-400 line-clamp-2">{kit.subtitle}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-white/[0.04] border border-white/10 p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300 flex items-center gap-2">
                    <Flame className="w-4 h-4" />
                    <span>Trocar Punho Criativo</span>
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {CREATIVE_FISTS.map((pk) => (
                      <button
                        key={pk.id}
                        onClick={() => engine.adminSelectFist(pk.id)}
                        className={`p-2.5 text-left border cursor-pointer ${
                          hud.activeFist === pk.id
                            ? 'bg-[#17285A] border-yellow-400'
                            : 'bg-[#080E1E] border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="h-1 w-full mb-1.5" style={{ backgroundColor: pk.color }} />
                        <div className="font-display text-base font-extrabold uppercase text-white">
                          {pk.name}
                        </div>
                        <div className="font-mono-num text-[10px] text-slate-400 mt-0.5">
                          Vel {pk.speedMultiplier}x · Dano Est. {pk.structureDamage}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4 (CREATIVE): MUNDO & JOGADORES */}
          {activeTab === 'mundo' && hud && engine && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white/[0.04] border border-white/10 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300 flex items-center gap-2">
                  <Palette className="w-4 h-4 text-purple-400" />
                  <span>Tema Visual da Arena 560×560</span>
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'ciber_azul', label: 'Ciber Azul', color: '#38BDF8' },
                      { id: 'vulcanico', label: 'Vulcânico', color: '#F97316' },
                      { id: 'galactico', label: 'Galáctico', color: '#A855F7' },
                    ] as { id: ArenaThemeId; label: string; color: string }[]
                  ).map((th) => (
                    <button
                      key={th.id}
                      onClick={() => engine.adminSetTheme(th.id)}
                      className={`p-3 border text-left cursor-pointer ${
                        hud.arenaTheme === th.id
                          ? 'bg-[#17285A] border-yellow-400 text-white'
                          : 'bg-[#080E1E] border-white/10 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <div className="h-2 w-full mb-2" style={{ backgroundColor: th.color }} />
                      <div className="text-xs font-extrabold uppercase">{th.label}</div>
                    </button>
                  ))}
                </div>

                <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300 pt-2 flex items-center gap-2">
                  <Hammer className="w-4 h-4 text-amber-400" />
                  <span>Gerador Instantâneo de Gelo</span>
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => engine.adminSpawnBuildPreset('box')}
                    className="py-2.5 px-2 bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200 text-xs font-extrabold uppercase cursor-pointer"
                  >
                    Bunker de Gel
                  </button>
                  <button
                    onClick={() => engine.adminSpawnBuildPreset('arena_1v1')}
                    className="py-2.5 px-2 bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 text-xs font-extrabold uppercase cursor-pointer"
                  >
                    Paredes 1v1
                  </button>
                  <button
                    onClick={() => engine.adminSpawnBuildPreset('torre')}
                    className="py-2.5 px-2 bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/40 text-purple-200 text-xs font-extrabold uppercase cursor-pointer"
                  >
                    Bastião Alto
                  </button>
                </div>

                <button
                  onClick={() => engine.adminClearBuilds()}
                  className="w-full py-2.5 bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 text-xs font-extrabold uppercase flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Limpar Todas as Construções ({hud.structuresCount})</span>
                </button>
              </div>

              <div className="bg-white/[0.04] border border-white/10 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300 flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  <span>Jogadores & Oponente IA ({hud.playersList.length}/2)</span>
                </h3>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => engine.adminToggleFreezeBot()}
                    className={`py-2.5 px-3 border text-xs font-extrabold uppercase flex items-center justify-center gap-1.5 cursor-pointer ${
                      hud.botFrozen
                        ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                        : 'bg-[#080E1E] text-cyan-300 border-cyan-400/30 hover:bg-cyan-400/15'
                    }`}
                  >
                    <Snowflake className="w-4 h-4" />
                    <span>{hud.botFrozen ? 'Descongelar Bot' : 'Congelar Bot'}</span>
                  </button>

                  <button
                    onClick={() => engine.adminTeleportOppToPlayer()}
                    className="py-2.5 px-3 bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/40 text-indigo-200 text-xs font-extrabold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Wand2 className="w-4 h-4" />
                    <span>Trazer Oponente</span>
                  </button>
                </div>

                <button
                  onClick={() => engine.adminRespawnOpponent()}
                  className="w-full py-2 bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-200 text-xs font-extrabold uppercase flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Reaparecer / Invocar Oponente com 100% Vida</span>
                </button>

                <div className="space-y-2 pt-1">
                  {hud.playersList.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between bg-[#080E1E] border border-white/10 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white flex items-center gap-2">
                          <span>{p.name}</span>
                          <span className="text-sky-300 font-mono-num text-[11px]">Time {p.team}</span>
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-400">
                          Vida: {Math.ceil(p.hp)} · Escudo: {Math.ceil(p.shield)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => engine.adminSwapTeam(p.id)}
                          className="px-2.5 py-1 bg-white/10 hover:bg-sky-400 hover:text-slate-950 text-[11px] font-bold uppercase cursor-pointer"
                        >
                          Time
                        </button>
                        {p.isBot && (
                          <button
                            onClick={() => engine.adminKickPlayer(p.id)}
                            className="px-2.5 py-1 bg-rose-600/80 hover:bg-rose-500 text-white text-[11px] font-bold uppercase cursor-pointer"
                          >
                            Expulsar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
