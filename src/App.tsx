import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Coins,
  Crown,
  LogOut,
  Music,
  Play,
  Settings,
  User,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { AdminAccountContext, AdminPanelModal } from './components/AdminPanelModal';
import { CraftingModal } from './components/CraftingModal';
import { CreateItemModal, CustomItemDraft } from './components/CreateItemModal';
import { CreativeArenaHud } from './components/CreativeArenaHud';
import { CarreiraView, LojaView, PasseView, VestiarioView } from './components/LobbyViews';
import { LoginScreen } from './components/LoginScreen';
import { MatchHud } from './components/MatchHud';
import { SettingsModal } from './components/SettingsModal';
import {
  BACK_BLINGS,
  BATTLE_PASS_TIERS,
  DEFAULT_LOADOUT,
  DEFAULT_SETTINGS,
  EMOTES,
  FACES,
  FISTS,
  GAME_MODES,
  GLIDERS,
  HAIRS,
  HERO_CHARACTERS,
  INITIAL_CAREER,
  INITIAL_OWNED_IDS,
  INITIAL_QUESTS,
  ITEM_CREATION_COST,
  MASKS,
  PANTS,
  SHIRTS,
  SHOES,
  SKINS,
  syncCustomItemsToCatalog,
  WEAPON_SKINS,
} from './data/catalog';
import { CreativeArenaEngine } from './game/CreativeArenaEngine';
import { LobbySceneController } from './game/LobbyScene';
import { MatchEngine } from './game/MatchEngine';
import { soundEngine } from './game/SoundEngine';
import {
  AuthUser,
  CareerStats,
  CreativeArenaHudState,
  CustomCreatedItem,
  CustomPromoCode,
  DamagePopup,
  GameModeId,
  GameSettings,
  Loadout,
  LobbyTab,
  MatchHudState,
  QuestItem,
  SavedProfile,
} from './types/game';

function createDefaultProfile(): SavedProfile {
  return {
    loadout: DEFAULT_LOADOUT,
    ownedIds: INITIAL_OWNED_IDS,
    vbucks: 1850,
    totalXp: 650,
    claimedTiers: [1],
    quests: INITIAL_QUESTS,
    career: INITIAL_CAREER,
    settings: DEFAULT_SETTINGS,
    bonusClaimed: false,
    redeemedCodes: [],
    customCodes: [],
    customItems: [],
  };
}

function mergeSavedProfile(parsed: Partial<SavedProfile> | null | undefined): SavedProfile {
  const base = createDefaultProfile();
  if (!parsed || typeof parsed !== 'object') return base;
  return {
    loadout: { ...DEFAULT_LOADOUT, ...(parsed.loadout || {}) },
    ownedIds: Array.isArray(parsed.ownedIds)
      ? Array.from(new Set([...INITIAL_OWNED_IDS, ...parsed.ownedIds]))
      : INITIAL_OWNED_IDS,
    vbucks: typeof parsed.vbucks === 'number' ? parsed.vbucks : base.vbucks,
    totalXp: typeof parsed.totalXp === 'number' ? parsed.totalXp : base.totalXp,
    claimedTiers: Array.isArray(parsed.claimedTiers) ? parsed.claimedTiers : base.claimedTiers,
    quests: Array.isArray(parsed.quests) ? parsed.quests : INITIAL_QUESTS,
    career: { ...INITIAL_CAREER, ...(parsed.career || {}) },
    settings: {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings || {}),
      keybinds: { ...DEFAULT_SETTINGS.keybinds, ...(parsed.settings?.keybinds || {}) },
    },
    bonusClaimed: !!parsed.bonusClaimed,
    redeemedCodes: Array.isArray(parsed.redeemedCodes) ? parsed.redeemedCodes : [],
    customCodes: Array.isArray(parsed.customCodes) ? parsed.customCodes : [],
    customItems: Array.isArray(parsed.customItems) ? parsed.customItems : [],
  };
}

export default function App() {
  const initial = useRef<SavedProfile>(createDefaultProfile());

  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const [loadout, setLoadout] = useState<Loadout>(initial.current.loadout);
  const [ownedIds, setOwnedIds] = useState<string[]>(initial.current.ownedIds);
  const [vbucks, setVbucks] = useState<number>(initial.current.vbucks);
  const [totalXp, setTotalXp] = useState<number>(initial.current.totalXp);
  const [claimedTiers, setClaimedTiers] = useState<number[]>(initial.current.claimedTiers);
  const [quests, setQuests] = useState<QuestItem[]>(initial.current.quests);
  const [career, setCareer] = useState<CareerStats>(initial.current.career);
  const [settings, setSettings] = useState<GameSettings>(initial.current.settings);
  const [bonusClaimed, setBonusClaimed] = useState<boolean>(initial.current.bonusClaimed);
  const [redeemedCodes, setRedeemedCodes] = useState<string[]>(initial.current.redeemedCodes);
  const [customCodes, setCustomCodes] = useState<CustomPromoCode[]>(initial.current.customCodes);
  const [customItems, setCustomItems] = useState<CustomCreatedItem[]>(initial.current.customItems || []);

  const [activeTab, setActiveTab] = useState<LobbyTab>('jogar');
  const [selectedModeId, setSelectedModeId] = useState<GameModeId>('criativo_1v1');
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [craftingModalOpen, setCraftingModalOpen] = useState(false);
  const [createItemOpen, setCreateItemOpen] = useState(false);
  const [queueStatus, setQueueStatus] = useState<string | null>(null);

  // Match state
  const [inMatch, setInMatch] = useState(false);
  const [matchPaused, setMatchPaused] = useState(false);
  const [matchHud, setMatchHud] = useState<MatchHudState | null>(null);
  const [creativeHud, setCreativeHud] = useState<CreativeArenaHudState | null>(null);
  const [popups, setPopups] = useState<DamagePopup[]>([]);

  const lobbyMountRef = useRef<HTMLDivElement | null>(null);
  const lobbyCtrlRef = useRef<LobbySceneController | null>(null);
  const matchMountRef = useRef<HTMLDivElement | null>(null);
  const matchEngineRef = useRef<MatchEngine | null>(null);
  const creativeEngineRef = useRef<CreativeArenaEngine | null>(null);

  const selectedMode = GAME_MODES.find((m) => m.id === selectedModeId) || GAME_MODES[0];
  const playerLevel = Math.floor(totalXp / 500) + 1;
  const equippedSkin = SKINS.find((s) => s.id === loadout.skinId) || SKINS[0];
  const rankInfo =
    career.wins >= 15 || playerLevel >= 20
      ? { name: 'Desafiante', color: 'text-rose-300 border-rose-400/60 bg-rose-500/15' }
      : career.wins >= 8 || playerLevel >= 12
      ? { name: 'Mestre', color: 'text-red-300 border-red-400/55 bg-red-500/15' }
      : career.wins >= 4 || playerLevel >= 7
      ? { name: 'Diamante', color: 'text-cyan-300 border-cyan-400/55 bg-cyan-500/15' }
      : career.wins >= 2 || playerLevel >= 4
      ? { name: 'Platina', color: 'text-emerald-300 border-emerald-400/55 bg-emerald-500/15' }
      : playerLevel >= 2
      ? { name: 'Ouro', color: 'text-amber-300 border-amber-400/55 bg-amber-500/15' }
      : { name: 'Prata', color: 'text-slate-200 border-slate-400/45 bg-slate-500/15' };

  // Persist authenticated profile to backend server
  useEffect(() => {
    if (!authToken || !currentUser) return;
    const payload: SavedProfile = {
      loadout,
      ownedIds,
      vbucks,
      totalXp,
      claimedTiers,
      quests,
      career,
      settings,
      bonusClaimed,
      redeemedCodes,
      customCodes,
      customItems,
    };
    const timer = window.setTimeout(() => {
      fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ profile: payload }),
      }).catch(() => {
        // Ignore transient background save failure
      });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [
    authToken,
    currentUser,
    loadout,
    ownedIds,
    vbucks,
    totalXp,
    claimedTiers,
    quests,
    career,
    settings,
    bonusClaimed,
    redeemedCodes,
    customCodes,
    customItems,
  ]);

  // Sync audio volumes
  useEffect(() => {
    soundEngine.applySettings(settings);
  }, [settings]);

  // Mount 3D Lobby Scene when not in match
  useEffect(() => {
    if (inMatch || !lobbyMountRef.current) return;

    const ctrl = new LobbySceneController(lobbyMountRef.current, loadout, settings);
    ctrl.updateSquadSize(selectedMode.teamSize);
    lobbyCtrlRef.current = ctrl;

    return () => {
      ctrl.dispose();
      lobbyCtrlRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inMatch]);

  // Update Character live when loadout changes (Lobby + Active Matches)
  useEffect(() => {
    if (!inMatch && lobbyCtrlRef.current) {
      lobbyCtrlRef.current.updateLoadout(loadout);
    }
    if (inMatch && matchEngineRef.current) {
      matchEngineRef.current.updateLoadout(loadout);
    }
    if (inMatch && creativeEngineRef.current) {
      creativeEngineRef.current.updateLoadout(loadout);
    }
  }, [loadout, inMatch]);

  // Update Lobby Squad size when mode changes
  useEffect(() => {
    if (!inMatch && lobbyCtrlRef.current) {
      lobbyCtrlRef.current.updateSquadSize(selectedMode.teamSize);
    }
  }, [selectedMode.teamSize, inMatch]);

  // Update Lobby Camera focus for Vestiário vs Jogar
  useEffect(() => {
    if (!inMatch && lobbyCtrlRef.current) {
      lobbyCtrlRef.current.setFocusMode(activeTab === 'vestiario' ? 'locker' : 'lobby');
    }
  }, [activeTab, inMatch]);

  // Apply settings live to active 3D scene
  useEffect(() => {
    if (lobbyCtrlRef.current) lobbyCtrlRef.current.applySettings(settings);
    if (matchEngineRef.current) matchEngineRef.current.applySettings(settings);
    if (creativeEngineRef.current) creativeEngineRef.current.applySettings(settings);
  }, [settings]);

  // Lobby keyboard shortcut for Emote (B), Admin Panel (Tab) and Escape
  useEffect(() => {
    if (inMatch || !currentUser) return;
    const onKey = (e: KeyboardEvent) => {
      if (createItemOpen) {
        if (e.code === 'Escape') setCreateItemOpen(false);
        return;
      }
      if (settingsOpen) {
        if (e.code === 'Escape') setSettingsOpen(false);
        return;
      }
      if (adminModalOpen) {
        if (e.code === 'Escape') setAdminModalOpen(false);
        return;
      }
      if (e.code === 'Tab') {
        e.preventDefault();
        setAdminModalOpen((prev) => !prev);
        return;
      }
      if (e.code === settings.keybinds.emote) {
        setEmoteWheelOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inMatch, currentUser, createItemOpen, settingsOpen, adminModalOpen, settings.keybinds.emote]);

  const handleTriggerLobbyEmote = (emoteId: string) => {
    const em = EMOTES.find((e) => e.id === emoteId) || EMOTES[0];
    setEmoteWheelOpen(false);
    lobbyCtrlRef.current?.playEmote(em.animId, 5.5);
    soundEngine.startEmoteMusic(em.animId, em.bpm);
    window.setTimeout(() => {
      soundEngine.stopEmoteMusic();
    }, 5400);
  };

  const handleQuestProgress = useCallback((questId: string, delta: number) => {
    setQuests((prev) =>
      prev.map((q) => {
        if (q.id !== questId || q.completed) return q;
        const nextProg = Math.min(q.target, q.progress + delta);
        const nowDone = nextProg >= q.target;
        if (nowDone) {
          setTotalXp((xp) => xp + q.xpReward);
        }
        return { ...q, progress: nextProg, completed: nowDone };
      })
    );
  }, []);

  const handleMatchFinish = useCallback(
    (summary: { placement: number; elims: number; damage: number; built: number; xp: number }) => {
      setTotalXp((xp) => xp + summary.xp);
      setCareer((prev) => ({
        wins: prev.wins + (summary.placement === 1 ? 1 : 0),
        crowns: (prev.crowns || 0) + (summary.placement === 1 ? 1 : 0),
        eliminations: prev.eliminations + summary.elims,
        matchesPlayed: prev.matchesPlayed + 1,
        top10: prev.top10 + (summary.placement <= 10 ? 1 : 0),
        damageDealt: prev.damageDealt + summary.damage,
        structuresBuilt: prev.structuresBuilt + summary.built,
        history: [
          {
            id: `m_${Date.now()}`,
            mode: selectedMode.name,
            placement: summary.placement,
            elims: summary.elims,
            damage: summary.damage,
            date: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          },
          ...prev.history.slice(0, 14),
        ],
      }));
    },
    [selectedMode.name]
  );

  // Mount Playable 3D Match or Creative 1v1 Engine
  useEffect(() => {
    if (!inMatch || !matchMountRef.current) return;
    soundEngine.stopEmoteMusic();

    if (selectedModeId === 'criativo_1v1') {
      const cEngine = new CreativeArenaEngine({
        mount: matchMountRef.current,
        loadout,
        settings,
        playerName: currentUser?.username || 'Jogador',
        onHudUpdate: (hud) => setCreativeHud(hud),
        onDamagePopup: (popup) => {
          setPopups((prev) => [...prev.slice(-6), popup]);
          window.setTimeout(() => {
            setPopups((prev) => prev.filter((p) => p.id !== popup.id));
          }, 700);
        },
        onOpenAdminPrompt: () => {
          cEngine.setMenuPaused(true);
          setCraftingModalOpen(false);
          setAdminModalOpen(true);
        },
        onOpenCraftingPrompt: () => {
          cEngine.setMenuPaused(true);
          setAdminModalOpen(false);
          setCraftingModalOpen(true);
        },
        onPauseMenuToggle: () => {
          setCraftingModalOpen(false);
          setMatchPaused((prev) => {
            const next = !prev;
            cEngine.setMenuPaused(next);
            return next;
          });
        },
      });
      creativeEngineRef.current = cEngine;
      return () => {
        cEngine.dispose();
        creativeEngineRef.current = null;
        setCreativeHud(null);
        setAdminModalOpen(false);
        setCraftingModalOpen(false);
        setPopups([]);
      };
    }

    const engine = new MatchEngine({
      mount: matchMountRef.current,
      loadout,
      settings,
      mode: selectedMode,
      playerName: currentUser?.username || 'Jogador',
      hasCrown: (career.crowns || 0) > 0,
      onHudUpdate: (hud) => setMatchHud(hud),
      onDamagePopup: (popup) => {
        setPopups((prev) => [...prev.slice(-6), popup]);
        window.setTimeout(() => {
          setPopups((prev) => prev.filter((p) => p.id !== popup.id));
        }, 700);
      },
      onQuestProgress: handleQuestProgress,
      onMatchFinish: handleMatchFinish,
      onOpenCraftingPrompt: () => {
        engine.setPaused(true);
        setCraftingModalOpen(true);
      },
      onPauseToggle: () => {
        setCraftingModalOpen(false);
        setMatchPaused((prev) => {
          const next = !prev;
          engine.setPaused(next);
          return next;
        });
      },
    });
    matchEngineRef.current = engine;

    return () => {
      engine.dispose();
      matchEngineRef.current = null;
      setMatchHud(null);
      setCraftingModalOpen(false);
      setPopups([]);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inMatch]);

  const startMatchmaking = () => {
    if (queueStatus) return;
    soundEngine.playReadyUp();
    setModeMenuOpen(false);
    setEmoteWheelOpen(false);
    setQueueStatus('Buscando partida...');

    window.setTimeout(() => {
      setQueueStatus(
        selectedModeId === 'criativo_1v1'
          ? 'Entrando no Lobby 20×15...'
          : `Conectando à Ilha (${settings.region})...`
      );
    }, 650);

    window.setTimeout(() => {
      setQueueStatus(null);
      setMatchPaused(false);
      setInMatch(true);
    }, 1350);
  };

  const handleExitMatch = () => {
    soundEngine.playUiClick();
    setMatchPaused(false);
    setSettingsOpen(false);
    setAdminModalOpen(false);
    setCraftingModalOpen(false);
    setInMatch(false);
  };

  const applyProfileState = (next: SavedProfile) => {
    syncCustomItemsToCatalog(next.customItems || []);
    setCustomItems(next.customItems || []);
    setLoadout(next.loadout);
    setOwnedIds(next.ownedIds);
    setVbucks(next.vbucks);
    setTotalXp(next.totalXp);
    setClaimedTiers(next.claimedTiers);
    setQuests(next.quests);
    setCareer(next.career);
    setSettings(next.settings);
    setBonusClaimed(next.bonusClaimed);
    setRedeemedCodes(next.redeemedCodes);
    setCustomCodes(next.customCodes);
  };

  const handleAuthenticated = ({
    token,
    user,
    profile,
  }: {
    token: string;
    user: AuthUser;
    profile: Partial<SavedProfile> | null;
  }) => {
    const merged = mergeSavedProfile(profile);
    applyProfileState(merged);
    setAuthToken(token);
    setCurrentUser(user);
    setActiveTab('jogar');
  };

  const handleLogout = () => {
    soundEngine.playUiClick();
    soundEngine.stopEmoteMusic();
    setAuthToken(null);
    setCurrentUser(null);
    setInMatch(false);
    setMatchPaused(false);
    setModeMenuOpen(false);
    setEmoteWheelOpen(false);
    setFriendsOpen(false);
    setSettingsOpen(false);
    setAdminModalOpen(false);
    setCraftingModalOpen(false);
    setCreateItemOpen(false);
    setQueueStatus(null);
    applyProfileState(createDefaultProfile());
  };

  const handleBuyItem = (itemId: string, price: number) => {
    if (ownedIds.includes(itemId) || vbucks < price) return;
    setVbucks((v) => v - price);
    setOwnedIds((prev) => [...prev, itemId]);
  };

  const handleCreateCustomItem = (draft: CustomItemDraft) => {
    if (vbucks < ITEM_CREATION_COST) return;
    const id = `custom_user_${draft.kind}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const created: CustomCreatedItem = {
      id,
      kind: draft.kind,
      name: draft.name,
      description: draft.description,
      rarity: draft.rarity,
      style: draft.style,
      primaryColor: draft.primaryColor,
      secondaryColor: draft.secondaryColor,
      accentColor: draft.accentColor,
      skinTone: draft.skinTone,
      powerEffect: draft.powerEffect,
      powerName: draft.powerName,
      createdAt: Date.now(),
    };
    const nextCustomItems = [created, ...customItems];
    syncCustomItemsToCatalog(nextCustomItems);
    setCustomItems(nextCustomItems);
    setVbucks((v) => Math.max(0, v - ITEM_CREATION_COST));
    setOwnedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));

    if (draft.equipNow) {
      setLoadout((prev) => ({
        ...prev,
        ...(draft.kind === 'skin' ? { outfitMode: 'pacote' as const, skinId: id } : {}),
        ...(draft.kind === 'shirt'
          ? {
              outfitMode: 'custom' as const,
              shirtId: id,
              pantsId: prev.pantsId || PANTS[0].id,
              shoesId: prev.shoesId || SHOES[0].id,
            }
          : {}),
        ...(draft.kind === 'pants'
          ? {
              outfitMode: 'custom' as const,
              shirtId: prev.shirtId || SHIRTS[0].id,
              pantsId: id,
              shoesId: prev.shoesId || SHOES[0].id,
            }
          : {}),
        ...(draft.kind === 'shoes'
          ? {
              outfitMode: 'custom' as const,
              shirtId: prev.shirtId || SHIRTS[0].id,
              pantsId: prev.pantsId || PANTS[0].id,
              shoesId: id,
            }
          : {}),
        ...(draft.kind === 'fist' ? { fistId: id } : {}),
        ...(draft.kind === 'hair' ? { hairId: id } : {}),
        ...(draft.kind === 'mask' ? { maskId: id } : {}),
        ...(draft.kind === 'face' ? { faceId: id } : {}),
        ...(draft.kind === 'backbling' ? { backBlingId: id } : {}),
        ...(draft.kind === 'weaponSkin' ? { weaponSkinId: id } : {}),
      }));
    }
  };

  const handleClaimTier = (tierNum: number) => {
    const tier = BATTLE_PASS_TIERS.find((t) => t.tier === tierNum);
    if (!tier || claimedTiers.includes(tierNum) || totalXp < tier.xpRequired) return;
    setClaimedTiers((prev) => [...prev, tierNum]);
    if (tier.rewardType === 'vbucks' && tier.vbucksAmount) {
      setVbucks((v) => v + tier.vbucksAmount!);
    } else if (tier.itemId && !ownedIds.includes(tier.itemId)) {
      setOwnedIds((prev) => [...prev, tier.itemId!]);
    }
  };

  const unlockIds = useCallback((ids: string[]) => {
    setOwnedIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(id));
      return Array.from(next);
    });
  }, []);

  const allCosmeticIds = useCallback(
    () => [
      ...SKINS.map((s) => s.id),
      ...HAIRS.map((h) => h.id),
      ...MASKS.map((m) => m.id),
      ...FACES.map((f) => f.id),
      ...SHIRTS.map((s) => s.id),
      ...PANTS.map((p) => p.id),
      ...SHOES.map((sh) => sh.id),
      ...FISTS.map((f) => f.id),
      ...WEAPON_SKINS.map((w) => w.id),
      ...BACK_BLINGS.map((b) => b.id),
      ...GLIDERS.map((g) => g.id),
      ...EMOTES.map((e) => e.id),
    ],
    []
  );

  const adminAccountContext: AdminAccountContext = {
    vbucks,
    totalXp,
    ownedIds,
    loadout,
    redeemedCodes,
    customCodes,
    onGrantVbucks: (amount) => setVbucks((v) => Math.max(0, v + amount)),
    onGrantXp: (amount) => setTotalXp((xp) => Math.max(0, xp + amount)),
    onUnlockAndEquip: (itemId, kind, equipNow) => {
      unlockIds([itemId]);
      if (equipNow) {
        setLoadout((prev) => ({
          ...prev,
          ...(kind === 'skin' ? { outfitMode: 'pacote' as const, skinId: itemId } : {}),
          ...(kind === 'hair' ? { hairId: itemId } : {}),
          ...(kind === 'mask' ? { maskId: itemId } : {}),
          ...(kind === 'face' ? { faceId: itemId } : {}),
          ...(kind === 'shirt'
            ? {
                outfitMode: 'custom' as const,
                shirtId: itemId,
                pantsId: prev.pantsId || PANTS[0].id,
                shoesId: prev.shoesId || SHOES[0].id,
              }
            : {}),
          ...(kind === 'pants'
            ? {
                outfitMode: 'custom' as const,
                shirtId: prev.shirtId || SHIRTS[0].id,
                pantsId: itemId,
                shoesId: prev.shoesId || SHOES[0].id,
              }
            : {}),
          ...(kind === 'shoes'
            ? {
                outfitMode: 'custom' as const,
                shirtId: prev.shirtId || SHIRTS[0].id,
                pantsId: prev.pantsId || PANTS[0].id,
                shoesId: itemId,
              }
            : {}),
          ...(kind === 'fist' ? { fistId: itemId } : {}),
          ...(kind === 'weaponSkin' ? { weaponSkinId: itemId } : {}),
          ...(kind === 'backbling' ? { backBlingId: itemId } : {}),
          ...(kind === 'glider' ? { gliderId: itemId } : {}),
          ...(kind === 'emote' ? { emoteId: itemId } : {}),
        }));
      }
    },
    onUnlockAllCosmetics: () => {
      unlockIds(allCosmeticIds());
    },
    onRedeemCode: (rawCode) => {
      const code = rawCode.trim().toUpperCase();
      if (!code) return { ok: false, message: 'Digite um código válido.' };
      if (redeemedCodes.includes(code)) {
        return { ok: false, message: `O código "${code}" já foi resgatado nesta conta.` };
      }

      if (code === 'FORTZONE2026') {
        setVbucks((v) => v + 2500);
        setTotalXp((xp) => xp + 1500);
        setRedeemedCodes((prev) => [...prev, code]);
        return { ok: true, message: 'Resgatado! +2.500 V-Bucks e +1.500 XP adicionados.' };
      }
      if (code === 'OURO9999') {
        setVbucks((v) => v + 10000);
        setRedeemedCodes((prev) => [...prev, code]);
        return { ok: true, message: 'Resgatado! +10.000 V-Bucks adicionados à conta.' };
      }
      if (code === 'PODERES45') {
        unlockIds(HERO_CHARACTERS.map((h) => h.id));
        setRedeemedCodes((prev) => [...prev, code]);
        return { ok: true, message: 'Todos os 45 Personagens com Poderes Especiais [H] desbloqueados!' };
      }
      if (code === 'CAVALEIRO') {
        unlockIds(['cavaleiro_rubro', 'escudo_rubro']);
        setLoadout((prev) => ({ ...prev, skinId: 'cavaleiro_rubro', backBlingId: 'escudo_rubro' }));
        setRedeemedCodes((prev) => [...prev, code]);
        return { ok: true, message: 'Skin Cavaleiro Rubro + Escudo do Rei desbloqueados e equipados!' };
      }
      if (code === 'SOMBRA') {
        unlockIds(['sombra_neon', 'asas_cyber']);
        setLoadout((prev) => ({ ...prev, skinId: 'sombra_neon', backBlingId: 'asas_cyber' }));
        setRedeemedCodes((prev) => [...prev, code]);
        return { ok: true, message: 'Skin Sombra Neon + Asas Cibernéticas desbloqueadas e equipadas!' };
      }
      if (code === 'BANANINHA') {
        unlockIds(['bananinha_dourada']);
        setLoadout((prev) => ({ ...prev, skinId: 'bananinha_dourada' }));
        setRedeemedCodes((prev) => [...prev, code]);
        return { ok: true, message: 'Skin Bananinha Dourada desbloqueada e equipada!' };
      }
      if (code === 'OMEGA') {
        unlockIds(['patrulheiro_omega']);
        setLoadout((prev) => ({ ...prev, skinId: 'patrulheiro_omega' }));
        setRedeemedCodes((prev) => [...prev, code]);
        return { ok: true, message: 'Skin Patrulheiro Ômega desbloqueada e equipada!' };
      }
      if (code === 'VIPALL') {
        unlockIds(allCosmeticIds());
        setRedeemedCodes((prev) => [...prev, code]);
        return { ok: true, message: 'VIP ativado! Todos os pacotes, cabelos, máscaras, rostos, roupas, punhos e gestos liberados.' };
      }

      const custom = customCodes.find((c) => c.code === code);
      if (custom) {
        if (custom.rewardType === 'vbucks' && custom.vbucksAmount) {
          setVbucks((v) => v + custom.vbucksAmount!);
        } else if (custom.rewardType === 'xp' && custom.xpAmount) {
          setTotalXp((xp) => xp + custom.xpAmount!);
        } else if (custom.rewardType === 'skin' && custom.itemId) {
          unlockIds([custom.itemId]);
          setLoadout((prev) => ({ ...prev, skinId: custom.itemId! }));
        } else if (custom.rewardType === 'all_cosmetics') {
          unlockIds(allCosmeticIds());
        }
        setRedeemedCodes((prev) => [...prev, code]);
        return { ok: true, message: `Código "${code}" resgatado: ${custom.label}!` };
      }

      return { ok: false, message: `Código "${code}" inválido ou inexistente.` };
    },
    onCreateCustomCode: (draft) => {
      const code = draft.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (code.length < 3) {
        return { ok: false, message: 'Use pelo menos 3 letras/números para criar o código.' };
      }
      const builtins = ['FORTZONE2026', 'OURO9999', 'PODERES45', 'CAVALEIRO', 'SOMBRA', 'BANANINHA', 'OMEGA', 'VIPALL'];
      if (builtins.includes(code) || customCodes.some((c) => c.code === code)) {
        return { ok: false, message: `O código "${code}" já existe.` };
      }
      let label = '';
      if (draft.rewardType === 'vbucks') label = `+${(draft.vbucksAmount || 1000).toLocaleString('pt-BR')} V-Bucks`;
      else if (draft.rewardType === 'xp') label = `+${(draft.xpAmount || 1000).toLocaleString('pt-BR')} XP`;
      else if (draft.rewardType === 'skin') {
        const s = SKINS.find((sk) => sk.id === draft.itemId);
        label = `Skin ${s?.name || 'Especial'}`;
      } else {
        label = 'Todas as Skins e Itens';
      }
      const created: CustomPromoCode = {
        code,
        label,
        rewardType: draft.rewardType,
        vbucksAmount: draft.vbucksAmount,
        xpAmount: draft.xpAmount,
        itemId: draft.itemId,
        createdAt: Date.now(),
      };
      setCustomCodes((prev) => [created, ...prev]);
      return { ok: true, message: `Código "${code}" criado (${label})! Agora já pode ser resgatado.` };
    },
    onDeleteCustomCode: (code) => {
      setCustomCodes((prev) => prev.filter((c) => c.code !== code));
    },
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#080E1E] text-white">
      {/* ACTIVE MATCH VIEW */}
      {inMatch && (
        <>
          <div ref={matchMountRef} className="fixed inset-0 w-full h-full" />
          {selectedModeId === 'criativo_1v1' && creativeHud && creativeEngineRef.current && (
            <CreativeArenaHud
              hud={creativeHud}
              settings={settings}
              engine={creativeEngineRef.current}
              playerName={currentUser?.username || 'Jogador'}
              popups={popups}
              menuPaused={matchPaused}
              onResume={() => {
                soundEngine.playUiClick();
                setMatchPaused(false);
                creativeEngineRef.current?.setMenuPaused(false);
                creativeEngineRef.current?.requestLock();
              }}
              onOpenSettings={() => {
                soundEngine.playUiClick();
                setSettingsOpen(true);
              }}
              onOpenAdmin={() => {
                soundEngine.playUiClick();
                creativeEngineRef.current?.setMenuPaused(true);
                setAdminModalOpen(true);
              }}
              onOpenCrafting={() => {
                soundEngine.playUiClick();
                setMatchPaused(false);
                creativeEngineRef.current?.setMenuPaused(true);
                setCraftingModalOpen(true);
              }}
              onExitToMainMenu={handleExitMatch}
            />
          )}
          {selectedModeId !== 'criativo_1v1' && matchHud && (
            <MatchHud
              hud={matchHud}
              settings={settings}
              mode={selectedMode}
              playerName={currentUser?.username || 'Jogador'}
              popups={popups}
              paused={matchPaused}
              onResume={() => {
                soundEngine.playUiClick();
                setMatchPaused(false);
                matchEngineRef.current?.setPaused(false);
                matchEngineRef.current?.requestLock();
              }}
              onOpenSettings={() => {
                soundEngine.playUiClick();
                setSettingsOpen(true);
              }}
              onOpenCrafting={() => {
                soundEngine.playUiClick();
                setMatchPaused(false);
                matchEngineRef.current?.setPaused(true);
                setCraftingModalOpen(true);
              }}
              onOpenAdmin={() => {
                soundEngine.playUiClick();
                setMatchPaused(false);
                matchEngineRef.current?.setPaused(true);
                setAdminModalOpen(true);
              }}
              onPlaceCrafted={() => matchEngineRef.current?.placeActiveCraftedStructure()}
              onQuickHeal={() => matchEngineRef.current?.tryQuickHeal()}
              onActivatePower={() => matchEngineRef.current?.activatePower()}
              onSelectSlot={(idx) => matchEngineRef.current?.selectSlot(idx)}
              onSelectMaterial={(mat) => matchEngineRef.current?.selectMaterial(mat)}
              onSelectBuildPiece={(piece) => matchEngineRef.current?.selectBuildPiece(piece)}
              onExitMatch={handleExitMatch}
              onRequestLock={() => matchEngineRef.current?.requestLock()}
            />
          )}
          {craftingModalOpen && creativeHud && creativeEngineRef.current && (
            <CraftingModal
              voxelMats={creativeHud.voxelMats}
              craftedItems={creativeHud.craftedItems}
              activeBlueprint={creativeHud.activeBlueprint}
              placeKeyCode={settings.keybinds.placeCrafted}
              openKeyCode={settings.keybinds.openCrafting}
              onCraft={(id, buildNow) => {
                const ok = creativeEngineRef.current?.craftRecipe(id, buildNow);
                if (ok && buildNow) {
                  setCraftingModalOpen(false);
                  creativeEngineRef.current?.setMenuPaused(false);
                  creativeEngineRef.current?.requestLock();
                }
              }}
              onSelectBlueprint={(id) => creativeEngineRef.current?.selectCraftedBlueprint(id)}
              onClose={() => {
                setCraftingModalOpen(false);
                if (!matchPaused) {
                  creativeEngineRef.current?.setMenuPaused(false);
                  creativeEngineRef.current?.requestLock();
                }
              }}
            />
          )}
          {craftingModalOpen && matchHud && matchEngineRef.current && (
            <CraftingModal
              voxelMats={matchHud.voxelMats}
              craftedItems={matchHud.craftedItems}
              activeBlueprint={matchHud.activeBlueprint}
              placeKeyCode={settings.keybinds.placeCrafted}
              openKeyCode={settings.keybinds.openCrafting}
              onCraft={(id, buildNow) => {
                const ok = matchEngineRef.current?.craftRecipe(id, buildNow);
                if (ok && buildNow) {
                  setCraftingModalOpen(false);
                  matchEngineRef.current?.setPaused(false);
                  matchEngineRef.current?.requestLock();
                }
              }}
              onSelectBlueprint={(id) => matchEngineRef.current?.selectCraftedBlueprint(id)}
              onClose={() => {
                setCraftingModalOpen(false);
                if (!matchPaused) {
                  matchEngineRef.current?.setPaused(false);
                  matchEngineRef.current?.requestLock();
                }
              }}
            />
          )}
        </>
      )}

      {/* LOBBY VIEW */}
      {!inMatch && (
        <>
          {/* Isolated 3D Lobby Canvas */}
          <div ref={lobbyMountRef} className="fixed inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

          {/* Login Gate right on entry */}
          {!currentUser && <LoginScreen onAuthenticated={handleAuthenticated} />}

          {/* Lobby Overlay Chrome */}
          {currentUser && (
          <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
            {/* Top Navigation Bar */}
            <header className="pointer-events-auto relative flex items-center justify-between gap-6 px-6 py-3 bg-gradient-to-r from-[#0A0C12]/95 via-[#131722]/95 to-[#0A0C12]/95 border-b-2 border-amber-400/40 shadow-[0_6px_30px_rgba(0,0,0,0.65)]">
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300" />
              {/* Brand */}
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 font-display text-xl font-extrabold italic px-2 py-0.5">
                  FFZ
                </div>
                <div className="font-display text-2xl font-extrabold italic tracking-wider text-white whitespace-nowrap">
                  FORT<span className="text-amber-400">FIRE</span>
                </div>
              </div>

              {/* Navigation Links */}
              <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
                {(
                  [
                    { id: 'jogar', label: 'Jogar' },
                    { id: 'vestiario', label: 'Cofre' },
                    { id: 'passe', label: 'Passe Booyah' },
                    { id: 'loja', label: 'Loja' },
                    { id: 'carreira', label: 'Patente' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      soundEngine.playUiClick();
                      setActiveTab(item.id);
                    }}
                    className={`px-4 py-2 font-display text-lg font-extrabold italic uppercase tracking-wide whitespace-nowrap shrink-0 border-b-2 transition-all cursor-pointer ${
                      activeTab === item.id
                        ? 'bg-gradient-to-b from-amber-300 to-orange-400 text-slate-950 border-white shadow-[0_0_18px_rgba(245,158,11,0.45)]'
                        : 'text-slate-200 border-transparent hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>

              {/* Right Utility Cluster */}
              <div className="flex items-center gap-2.5 shrink-0">
                <div
                  className="hidden sm:flex items-center gap-1.5 bg-[#131722] border border-white/15 px-3 py-1.5 text-xs font-extrabold text-white max-w-[160px]"
                  title={`Conectado como ${currentUser.username}`}
                >
                  <User className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">{currentUser.username}</span>
                </div>

                <div className="hidden sm:flex items-center gap-2 bg-[#131722] border border-amber-400/40 px-3 py-1.5 font-mono-num text-xs font-extrabold">
                  <Coins className="w-4 h-4 text-amber-400" />
                  <span className="text-white">{vbucks.toLocaleString('pt-BR')}</span>
                </div>

                <div className={`hidden md:flex items-center gap-1.5 border px-3 py-1.5 font-mono-num text-xs font-extrabold uppercase whitespace-nowrap ${rankInfo.color}`}>
                  <span>{rankInfo.name} · NV {playerLevel}</span>
                </div>

                {(career.crowns || 0) > 0 && (
                  <div
                    className="hidden md:flex items-center gap-1 bg-yellow-400/15 border border-yellow-400/50 px-2.5 py-1.5 font-mono-num text-xs font-extrabold text-yellow-300"
                    title="Coroas da Vitória Royale"
                  >
                    <Crown className="w-3.5 h-3.5 text-yellow-400" />
                    <span>{career.crowns}</span>
                  </div>
                )}

                <button
                  onClick={() => {
                    soundEngine.playUiClick();
                    setFriendsOpen((p) => !p);
                  }}
                  className="p-2 bg-[#0F1B3D] border border-white/15 hover:border-sky-400 text-slate-200 hover:text-white cursor-pointer"
                  aria-label="Amigos e Grupo"
                  title="Amigos e Grupo"
                >
                  <Users className="w-4 h-4" />
                </button>

                <button
                  onClick={() => {
                    soundEngine.playUiClick();
                    setAdminModalOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 bg-[#161E3D] border border-yellow-400/50 hover:bg-yellow-400 hover:text-slate-950 text-yellow-300 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
                  aria-label="Painel Admin e Códigos"
                  title="Painel Admin · Dinheiro, Códigos e Skins (Tab)"
                >
                  <Wrench className="w-4 h-4" />
                  <span className="hidden md:inline">Admin · Códigos</span>
                </button>

                <button
                  onClick={() => {
                    soundEngine.playUiClick();
                    setSettingsOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 bg-[#0F1B3D] border border-sky-400/40 hover:bg-sky-400 hover:text-slate-950 text-sky-300 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                  aria-label="Configurações"
                >
                  <Settings className="w-4 h-4" />
                  <span className="hidden lg:inline">Config</span>
                </button>

                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-3 py-2 bg-[#1A1024] border border-rose-400/40 hover:bg-rose-500 hover:text-white text-rose-300 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
                  aria-label="Sair da conta"
                  title="Sair / Trocar de conta"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden xl:inline">Sair</span>
                </button>
              </div>
            </header>

            {/* Main Viewport Body */}
            <div className="flex-1 flex items-center justify-between px-6 py-4 overflow-hidden">
              {activeTab === 'jogar' && (
                <div className="w-full h-full flex flex-col justify-between">
                  {/* Top-Left Quests & Equipped Info */}
                  <div className="flex items-start justify-between">
                    <div className="pointer-events-auto w-80 bg-gradient-to-b from-[#0E111A]/95 to-[#090B11]/95 border-2 border-amber-400/35 p-4 shadow-[0_10px_32px_rgba(0,0,0,0.65)]">
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10">
                        <span className="font-display text-lg font-extrabold italic uppercase text-amber-400">
                          Missões Diárias
                        </span>
                        <span className="text-[11px] font-mono-num bg-amber-400/15 border border-amber-400/35 px-2 py-0.5 text-amber-300 font-bold">
                          {quests.filter((q) => q.completed).length}/{quests.length}
                        </span>
                      </div>
                      <div className="space-y-3">
                        {quests.map((q) => (
                          <div key={q.id} className="space-y-1">
                            <div className="flex items-center justify-between text-xs gap-2">
                              <span className={q.completed ? 'text-emerald-400 line-through' : 'text-slate-100 font-medium'}>
                                {q.title}
                              </span>
                              <span className="font-mono-num text-amber-400 shrink-0 text-[11px] font-bold">
                                +{q.xpReward} XP
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 flex-1 bg-slate-900 border border-white/10 overflow-hidden">
                                <div
                                  className={`h-full ${
                                    q.completed ? 'bg-emerald-400' : 'bg-gradient-to-r from-amber-500 to-yellow-300'
                                  }`}
                                  style={{ width: `${Math.min(100, (q.progress / q.target) * 100)}%` }}
                                />
                              </div>
                              <span className="font-mono-num text-[10px] text-slate-400 shrink-0">
                                {q.progress}/{q.target}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Friends Drawer */}
                    {friendsOpen && (
                      <div className="pointer-events-auto w-72 bg-[#09122B]/95 border-2 border-sky-400/35 p-4 shadow-2xl">
                        <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/10">
                          <span className="font-display text-lg font-extrabold uppercase text-white">
                            Esquadrão · Online
                          </span>
                          <button
                            onClick={() => setFriendsOpen(false)}
                            className="text-slate-400 hover:text-white cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="space-y-2 text-xs">
                          <div className="flex items-center justify-between bg-white/5 border border-white/10 px-3 py-2">
                            <div>
                              <div className="font-bold text-white">{currentUser.username} (Líder)</div>
                              <div className="text-sky-300">{equippedSkin.name}</div>
                            </div>
                            <span className="text-emerald-400 font-bold uppercase">Pronto</span>
                          </div>
                          {selectedMode.teamSize > 1 ? (
                            Array.from({ length: selectedMode.teamSize - 1 }).map((_, idx) => (
                              <div key={idx} className="flex items-center justify-between bg-white/5 border border-white/10 px-3 py-2">
                                <div>
                                  <div className="font-bold text-slate-200">Aliado_IA_{idx + 1}</div>
                                  <div className="text-slate-400">No grupo</div>
                                </div>
                                <span className="text-emerald-400 font-bold uppercase">Pronto</span>
                              </div>
                            ))
                          ) : (
                            <p className="text-slate-400 py-2">
                              Selecione Duplas ou Esquadrão para jogar com aliados de IA no seu time.
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bottom Lobby Controls */}
                  <div className="flex flex-wrap items-end justify-between gap-4 pb-2">
                    {/* Left: Emote Wheel & Character Rotate Hint */}
                    <div className="pointer-events-auto flex flex-col items-start gap-2">
                      {emoteWheelOpen && (
                        <div className="bg-[#09122B]/95 border-2 border-sky-400/45 p-3 grid grid-cols-2 gap-2 shadow-2xl mb-1 max-h-64 w-72 sm:w-80 overflow-y-auto">
                          {EMOTES.filter((em) => ownedIds.includes(em.id)).map((em) => (
                            <button
                              key={em.id}
                              onClick={() => handleTriggerLobbyEmote(em.id)}
                              className="px-3 py-2 bg-white/5 border border-white/10 hover:bg-sky-400 hover:text-slate-950 text-left text-xs font-extrabold uppercase transition-colors cursor-pointer truncate"
                            >
                              {em.name}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => {
                            soundEngine.playUiClick();
                            setEmoteWheelOpen((p) => !p);
                          }}
                          className="flex items-center gap-2 px-4 py-2.5 bg-[#0F1B3D]/95 border-2 border-sky-400/40 hover:border-yellow-400 text-xs font-extrabold uppercase tracking-wider cursor-pointer whitespace-nowrap"
                        >
                          <Music className="w-4 h-4 text-sky-400" />
                          <span>Gestos [B]</span>
                        </button>
                        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                          <span className="text-yellow-400 font-extrabold uppercase">{equippedSkin.name}</span>
                          {equippedSkin.power && (
                            <>
                              <span className="text-white/30">·</span>
                              <span className="text-cyan-300 font-bold">⚡ {equippedSkin.power.name} [H]</span>
                            </>
                          )}
                          <span className="text-white/30">·</span>
                          <span className="text-slate-300">Arraste para girar 360°</span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Mode Selector + Slanted PLAY CTA */}
                    <div className="pointer-events-auto flex flex-col items-end gap-2.5 relative">
                      {modeMenuOpen && (
                        <div className="w-84 bg-[#0D1018]/98 border-2 border-amber-400/50 p-2 space-y-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.8)]">
                          {GAME_MODES.map((m) => (
                            <button
                              key={m.id}
                              onClick={() => {
                                soundEngine.playUiClick();
                                setSelectedModeId(m.id);
                                setModeMenuOpen(false);
                              }}
                              className={`w-full text-left px-3 py-2.5 border transition-colors cursor-pointer ${
                                m.id === selectedModeId
                                  ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 border-white'
                                  : 'bg-white/5 text-white border-white/5 hover:bg-white/10 hover:border-amber-400/35'
                              }`}
                            >
                              <div className="font-display text-lg font-extrabold italic uppercase leading-none">
                                {m.name}
                              </div>
                              <div
                                className={`text-[11px] mt-1 ${
                                  m.id === selectedModeId ? 'text-slate-900 font-semibold' : 'text-slate-400'
                                }`}
                              >
                                {m.subtitle}
                              </div>
                            </button>
                          ))}
                        </div>
                      )}

                      <button
                        onClick={() => {
                          soundEngine.playUiClick();
                          setModeMenuOpen((p) => !p);
                        }}
                        className="w-84 bg-gradient-to-r from-[#111520]/95 to-[#181D2B]/95 border-2 border-amber-400/50 hover:border-yellow-300 px-4 py-2.5 flex items-center justify-between text-left cursor-pointer shadow-lg"
                      >
                        <div>
                          <div className="text-[10px] font-extrabold uppercase tracking-widest text-amber-300">
                            Modo de Jogo · Patente {rankInfo.name}
                          </div>
                          <div className="font-display text-xl font-extrabold italic uppercase text-white leading-tight">
                            {selectedMode.name}
                          </div>
                        </div>
                        <ChevronDown className="w-5 h-5 text-amber-400 shrink-0" />
                      </button>

                      <button
                        onClick={startMatchmaking}
                        disabled={!!queueStatus}
                        className="w-84 py-4 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 hover:brightness-105 border-2 border-amber-100 text-slate-950 font-display text-3xl font-extrabold italic uppercase tracking-wider shadow-[0_0_36px_rgba(245,158,11,0.5)] flex items-center justify-center gap-3 cursor-pointer disabled:opacity-80 -skew-x-6"
                      >
                        <span className="skew-x-6 flex items-center gap-3">
                          {queueStatus ? (
                            <span className="text-xl tracking-wide">{queueStatus}</span>
                          ) : (
                            <>
                              <Play className="w-6 h-6 fill-current" />
                              <span>COMEÇAR!</span>
                            </>
                          )}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'vestiario' && (
                <VestiarioView
                  loadout={loadout}
                  ownedIds={ownedIds}
                  onEquip={(next) => setLoadout(next)}
                  onPreviewEmote={(id) => handleTriggerLobbyEmote(id)}
                  onOpenCreateItem={() => setCreateItemOpen(true)}
                />
              )}

              {activeTab === 'loja' && (
                <div className="w-full flex justify-center">
                  <LojaView
                    vbucks={vbucks}
                    ownedIds={ownedIds}
                    onBuy={(id, price) => handleBuyItem(id, price)}
                    onClaimBonus={() => {
                      if (!bonusClaimed) {
                        setVbucks((v) => v + 1000);
                        setBonusClaimed(true);
                      }
                    }}
                    bonusClaimed={bonusClaimed}
                    onOpenCreateItem={() => setCreateItemOpen(true)}
                  />
                </div>
              )}

              {activeTab === 'passe' && (
                <div className="w-full flex justify-center">
                  <PasseView
                    totalXp={totalXp}
                    claimedTiers={claimedTiers}
                    onClaimTier={handleClaimTier}
                  />
                </div>
              )}

              {activeTab === 'carreira' && (
                <div className="w-full flex justify-center">
                  <CarreiraView stats={career} />
                </div>
              )}
            </div>
          </div>
          )}
        </>
      )}

      {/* ADMIN PANEL MODAL (Accessible in Lobby, Battle Royale & Creative 1v1) */}
      {adminModalOpen && (
        <AdminPanelModal
          account={adminAccountContext}
          hud={inMatch && selectedModeId === 'criativo_1v1' ? creativeHud : null}
          engine={inMatch && selectedModeId === 'criativo_1v1' ? creativeEngineRef.current : null}
          matchEngine={inMatch && selectedModeId !== 'criativo_1v1' ? matchEngineRef.current : null}
          bypassPin={!inMatch || selectedModeId !== 'criativo_1v1'}
          onClose={() => {
            setAdminModalOpen(false);
            if (inMatch && !matchPaused) {
              if (selectedModeId === 'criativo_1v1') {
                creativeEngineRef.current?.setMenuPaused(false);
                creativeEngineRef.current?.requestLock();
              } else {
                matchEngineRef.current?.setPaused(false);
                matchEngineRef.current?.requestLock();
              }
            }
          }}
        />
      )}

      {/* CREATE CUSTOM ITEM MODAL (1.500 Dimas) */}
      {createItemOpen && currentUser && (
        <CreateItemModal
          vbucks={vbucks}
          onCreateItem={handleCreateCustomItem}
          onClose={() => setCreateItemOpen(false)}
        />
      )}

      {/* SETTINGS MODAL (Accessible in Lobby or Mid-Match) */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onUpdate={(next) => setSettings(next)}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
