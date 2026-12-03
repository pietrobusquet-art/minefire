export type Rarity = 'comum' | 'incomum' | 'raro' | 'epico' | 'lendario';

export type LobbyTab = 'jogar' | 'vestiario' | 'passe' | 'loja' | 'carreira';

export type GameModeId = 'criativo_1v1' | 'solo' | 'duplas' | 'esquadrao' | 'zero_build' | 'treino';

export interface GameModeInfo {
  id: GameModeId;
  name: string;
  subtitle: string;
  teamSize: number;
  allowBuild: boolean;
  botsCount: number;
}

export type HeadStyle = 'hair_spiky' | 'helmet_knight' | 'hood_neon' | 'ushanka_arctic' | 'banana_peel' | 'visor_omega';

export type PowerCategory = 'ataque' | 'defesa' | 'mobilidade' | 'suporte';

export type PowerEffectType =
  | 'heal_aura'
  | 'shield_surge'
  | 'dash_blink'
  | 'speed_overdrive'
  | 'shockwave_aoe'
  | 'damage_frenzy'
  | 'gloo_fortress'
  | 'vampire_drain'
  | 'gravity_leap'
  | 'frost_freeze';

export interface CharacterPower {
  id: string;
  name: string;
  description: string;
  category: PowerCategory;
  effectType: PowerEffectType;
  cooldownSec: number;
  durationSec: number;
  powerValue: number;
  radius?: number;
  color: string;
}

export interface HudPowerState {
  name: string;
  description: string;
  category: PowerCategory;
  color: string;
  cooldownLeft: number;
  cooldownTotal: number;
  activeLeft: number;
  activeTotal: number;
}

export interface SkinItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  price: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skinTone: string;
  headStyle: HeadStyle;
  metalness: number;
  power?: CharacterPower;
}

export interface BackBlingItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  price: number;
  shape: 'pack' | 'wings' | 'shield' | 'reactor';
  primaryColor: string;
  accentColor: string;
}

export type ShirtStyle = 'tactical' | 'hoodie' | 'jersey' | 'jacket' | 'vest' | 'street';

export interface ShirtItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  price: number;
  style: ShirtStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export type PantsStyle = 'cargo' | 'jeans' | 'joggers' | 'tactical' | 'shorts' | 'cyber';

export interface PantsItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  price: number;
  style: PantsStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export type ShoesStyle = 'sneaker' | 'boot' | 'runner' | 'cyber' | 'high_top';

export interface ShoesItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  price: number;
  style: ShoesStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export type FistEffectStyle =
  | 'flame'
  | 'lightning'
  | 'frost'
  | 'void'
  | 'cyber'
  | 'dragon'
  | 'golden'
  | 'cosmic'
  | 'toxic'
  | 'crystal';

export interface FistItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  price: number;
  effectStyle: FistEffectStyle;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
}

export type EmoteAnimId = 'victory_dance' | 'epic_beat' | 'tactical_salute' | 'ninja_spin' | 'flag_booyah';

export type HairStyle =
  | 'skin_default'
  | 'spiky'
  | 'mohawk'
  | 'afro'
  | 'long'
  | 'ponytail'
  | 'samurai'
  | 'dreads'
  | 'pompadour'
  | 'buns';

export interface HairItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  price: number;
  style: HairStyle;
  primaryColor: string;
  accentColor: string;
  isCustom?: boolean;
}

export type MaskStyle =
  | 'none'
  | 'bandana'
  | 'ninja'
  | 'oni'
  | 'skull'
  | 'kitsune'
  | 'cyber_visor'
  | 'gas_mask'
  | 'crown_mask';

export interface MaskItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  price: number;
  style: MaskStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  isCustom?: boolean;
}

export type FaceStyle =
  | 'skin_default'
  | 'classic'
  | 'scar'
  | 'neon_eyes'
  | 'sunglasses'
  | 'eyepatch'
  | 'gold_eyes'
  | 'fierce'
  | 'robotic';

export interface FaceItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  price: number;
  style: FaceStyle;
  eyeColor: string;
  accentColor: string;
  skinToneOverride?: string;
  isCustom?: boolean;
}

export type CustomItemKind =
  | 'skin'
  | 'shirt'
  | 'pants'
  | 'shoes'
  | 'fist'
  | 'hair'
  | 'mask'
  | 'face'
  | 'backbling'
  | 'weaponSkin';

export interface CustomCreatedItem {
  id: string;
  kind: CustomItemKind;
  name: string;
  description: string;
  rarity: Rarity;
  style: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skinTone?: string;
  powerEffect?: PowerEffectType;
  powerName?: string;
  createdAt: number;
}

export interface EmoteItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  price: number;
  animId: EmoteAnimId;
  bpm: number;
}

export type WeaponType =
  | 'fist'
  | 'ar'
  | 'shotgun'
  | 'smg'
  | 'sniper'
  | 'flamethrower'
  | 'darts'
  | 'rpg'
  | 'shield'
  | 'mini_shield'
  | 'medkit'
  | 'chug_jug'
  | 'grenade';

export interface GliderItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  price: number;
  style: 'classic' | 'cyber' | 'golden' | 'shadow';
  primaryColor: string;
  accentColor: string;
}

export interface WeaponSkinItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  price: number;
  pattern: 'solid' | 'camo' | 'neon' | 'gold' | 'dragon' | 'cyber' | 'frost' | 'flame';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glowIntensity: number;
  metalness: number;
}

export interface WeaponDef {
  id: string;
  type: WeaponType;
  name: string;
  rarity: Rarity;
  damage: number;
  fireRate: number; // shots per second
  magSize: number;
  reloadTime: number;
  spread: number;
  range: number;
  pellets: number;
  color: string;
}

export interface InventorySlot {
  weapon: WeaponDef;
  ammoInMag: number;
  reserveAmmo: number;
  count: number;
}

export type BuildPieceType = 'wall' | 'ramp' | 'floor' | 'roof';
export type MaterialType = 'wood' | 'stone' | 'metal';

export type VoxelMaterialType = 'tronco' | 'pedra' | 'ferro' | 'cristal';
export type VoxelMats = Record<VoxelMaterialType, number>;
export type VoxelBlueprintId =
  | 'voxel_wood'
  | 'voxel_stone'
  | 'voxel_iron'
  | 'voxel_crystal'
  | 'struct_staircase'
  | 'struct_bridge'
  | 'struct_bunker'
  | 'struct_shield_wall'
  | 'struct_tower'
  | 'struct_fortress';

export interface CraftingRecipe {
  id: VoxelBlueprintId;
  name: string;
  category: 'bloco' | 'estrutura';
  description: string;
  outputCount: number;
  hp: number;
  accentColor: string;
  cost: Partial<VoxelMats>;
}

export interface Keybinds {
  forward: string;
  backward: string;
  left: string;
  right: string;
  jump: string;
  sprint: string;
  crouch: string;
  interact: string;
  reload: string;
  buildToggle: string;
  buildWall: string;
  buildRamp: string;
  buildFloor: string;
  buildRoof: string;
  editBuild: string;
  switchMaterial: string;
  openCrafting: string;
  placeCrafted: string;
  emote: string;
  usePower: string;
}

export interface GameSettings {
  // Vídeo
  quality: 'baixa' | 'media' | 'alta' | 'epica';
  fov: number;
  fpsLimit: 30 | 60 | 120 | 0; // 0 = ilimitado
  shadows: boolean;
  showFps: boolean;
  brightness: number;
  // Áudio
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  visualizeSfx: boolean;
  // Jogo
  autoSprint: boolean;
  autoPickup: boolean;
  turboBuild: boolean;
  damageNumbers: boolean;
  // Controles
  sensX: number;
  sensY: number;
  adsSens: number;
  invertY: boolean;
  aimMode?: 'padrao' | 'precisa' | 'controle_total';
  keybinds: Keybinds;
  // Conta & Região
  region: 'SA' | 'NAE' | 'EU';
  anonymousMode: boolean;
}

export interface Loadout {
  outfitMode?: 'pacote' | 'custom';
  skinId: string;
  shirtId?: string;
  pantsId?: string;
  shoesId?: string;
  hairId?: string;
  maskId?: string;
  faceId?: string;
  backBlingId: string;
  fistId?: string;
  pickaxeId?: string;
  weaponSkinId?: string;
  emoteId: string;
  gliderId?: string;
}

export interface QuestItem {
  id: string;
  title: string;
  target: number;
  progress: number;
  xpReward: number;
  completed: boolean;
}

export interface CareerStats {
  wins: number;
  crowns?: number;
  eliminations: number;
  matchesPlayed: number;
  top10: number;
  damageDealt: number;
  structuresBuilt: number;
  history: {
    id: string;
    mode: string;
    placement: number;
    elims: number;
    damage: number;
    date: string;
  }[];
}

export interface CustomPromoCode {
  code: string;
  label: string;
  rewardType: 'vbucks' | 'xp' | 'skin' | 'all_cosmetics';
  vbucksAmount?: number;
  xpAmount?: number;
  itemId?: string;
  createdAt: number;
}

export interface KillFeedEntry {
  id: string;
  killer: string;
  victim: string;
  weapon: string;
  isPlayerKiller: boolean;
  isPlayerVictim: boolean;
  timestamp: number;
}

export interface DamagePopup {
  id: string;
  amount: number;
  isShield: boolean;
  isHeadshot: boolean;
  x: number; // screen %
  y: number;
  createdAt: number;
}

export interface SoundIndicator {
  id: string;
  angleRad: number; // relative to camera look
  kind: 'footstep' | 'gunshot' | 'chest';
  intensity: number;
}

export interface VehicleHudState {
  kind: 'car' | 'moto';
  name: string;
  speedKmh: number;
  nitro: number;
  hp: number;
  maxHp: number;
}

export interface MatchHudState {
  phase: 'bus' | 'skydiving' | 'gliding' | 'ground' | 'ended';
  hp: number;
  shield: number;
  aliveCount: number;
  totalPlayers: number;
  eliminations: number;
  damageDealt: number;
  structuresBuilt: number;
  goldBars: number;
  hasCrown: boolean;
  currentPoi: string;
  supplyDropPos: { x: number; z: number; landed: boolean } | null;
  rebootVans: { x: number; z: number; ready: boolean }[];
  fallenAllies: number;
  allies?: { id: string; name: string; x: number; z: number; alive: boolean; hp: number }[];
  mats: {
    wood: number;
    stone: number;
    metal: number;
  };
  slots: (InventorySlot | null)[];
  activeSlot: number;
  buildMode: boolean;
  activeBuildPiece: BuildPieceType;
  activeMaterial: MaterialType;
  isReloading: boolean;
  reloadProgress?: number;
  isAiming: boolean;
  aimTargetLocked?: boolean;
  aimTargetHead?: boolean;
  crosshairBloom?: number;
  scopeLevel?: 'none' | 'red_dot' | '2x' | '4x' | '8x';
  isCrouching: boolean;
  isSliding: boolean;
  isPointerLocked: boolean;
  stormPhase: number;
  stormTimer: number;
  stormProgress?: number;
  stormShrinking: boolean;
  inStorm: boolean;
  gasDps?: number;
  distToSafe?: number;
  safeZoneAlert?: { title: string; subtitle: string; at: number } | null;
  stormRadius: number;
  stormCenter: { x: number; z: number };
  nextStormRadius: number;
  nextStormCenter: { x: number; z: number };
  playerPos: { x: number; y: number; z: number; yaw: number };
  interactPrompt: string | null;
  killFeed: KillFeedEntry[];
  hitMarkerAt: number;
  hitMarkerKill: boolean;
  hitMarkerHeadshot?: boolean;
  hitMarkerShield?: boolean;
  damageFlashAt: number;
  damageAngleRad?: number | null;
  killBanner?: { title: string; victim: string; weapon: string; at: number } | null;
  fps: number;
  placement: number | null;
  killedBy: string | null;
  xpEarned: number;
  soundIndicators: SoundIndicator[];
  busProgress: number;
  altitude: number;
  emotingName: string | null;
  voxelMats: VoxelMats;
  craftedItems: Record<VoxelBlueprintId, number>;
  activeBlueprint: VoxelBlueprintId;
  craftBanner: string | null;
  powerState?: HudPowerState | null;
  powerBanner?: string | null;
  vehicle?: VehicleHudState | null;
}

// ==========================================
// CREATIVE 1v1 LOBBY & ARENA TYPES
// ==========================================

export type CreativeModeId = 'classico' | 'sem_construcao' | 'alta_velocidade' | 'apenas_espingarda' | 'modo_pratica';
export type StarterKitId = 'equilibrio' | 'agressivo' | 'controle' | 'defensivo';
export type CreativeFistId = 'padrao' | 'leve' | 'rapida' | 'pesada';
export type ArenaThemeId = 'ciber_azul' | 'vulcanico' | 'galactico';
export type TimeOfDayId = 'dia' | 'entardecer' | 'noite';

export interface CreativeModeRule {
  id: CreativeModeId;
  name: string;
  description: string;
  color: string;
  allowBuild: boolean;
  allowEdit: boolean;
  respawn: boolean;
  infiniteHp: boolean;
  infiniteMats: boolean;
  speedMultiplier: number;
  reloadMultiplier: number;
  damageMultiplier: number;
  shotgunOnly: boolean;
  baseHp: number;
  baseShield: number;
}

export interface StarterKitDef {
  id: StarterKitId;
  name: string;
  subtitle: string;
  color: string;
  weapons: string[];
  mats: { wood: number; stone: number; metal: number };
}

export interface CreativeFistDef {
  id: CreativeFistId;
  name: string;
  speedMultiplier: number;
  structureDamage: number;
  color: string;
}

export interface CreativePlayerInfo {
  id: string;
  name: string;
  team: 1 | 2;
  hp: number;
  shield: number;
  isBot: boolean;
  connected: boolean;
}

export interface CreativeArenaHudState {
  stage: 'lobby_waiting' | 'lobby_ready' | 'countdown' | 'arena' | 'victory';
  playersConnected: number;
  countdownSec: number;
  matchTimerSec: number;
  infiniteTime: boolean;
  activeMode: CreativeModeId;
  activeKit: StarterKitId;
  activeFist: CreativeFistId;
  hp: number;
  maxHp: number;
  shield: number;
  opponentHp: number;
  opponentShield: number;
  opponentName: string;
  playerElims: number;
  opponentElims: number;
  structuresCount: number;
  mats: { wood: number; stone: number; metal: number };
  slots: (InventorySlot | null)[];
  activeSlot: number;
  buildMode: boolean;
  activeBuildPiece: BuildPieceType;
  activeMaterial: MaterialType;
  isReloading: boolean;
  reloadProgress?: number;
  isAiming: boolean;
  aimTargetLocked?: boolean;
  aimTargetHead?: boolean;
  crosshairBloom?: number;
  scopeLevel?: 'none' | 'red_dot' | '2x' | '4x' | '8x';
  isCrouching: boolean;
  isSliding: boolean;
  isPointerLocked: boolean;
  interactPrompt: string | null;
  announcement: string | null;
  winnerName: string | null;
  godMode: boolean;
  adminUnlocked: boolean;
  arenaTheme: ArenaThemeId;
  timeOfDay: TimeOfDayId;
  worldPaused: boolean;
  gravityMultiplier: number;
  adminSpeedBoost: number;
  botFrozen: boolean;
  infiniteAmmo: boolean;
  oneShotKill: boolean;
  voxelMats: VoxelMats;
  craftedItems: Record<VoxelBlueprintId, number>;
  activeBlueprint: VoxelBlueprintId;
  playersList: CreativePlayerInfo[];
  hitMarkerAt: number;
  hitMarkerKill?: boolean;
  hitMarkerHeadshot?: boolean;
  hitMarkerShield?: boolean;
  damageFlashAt?: number;
  damageAngleRad?: number | null;
  fps: number;
  powerState?: HudPowerState | null;
}

export interface AuthUser {
  id: string;
  username: string;
}

export interface SavedProfile {
  loadout: Loadout;
  ownedIds: string[];
  vbucks: number;
  totalXp: number;
  claimedTiers: number[];
  quests: QuestItem[];
  career: CareerStats;
  settings: GameSettings;
  bonusClaimed: boolean;
  redeemedCodes: string[];
  customCodes: CustomPromoCode[];
  customItems?: CustomCreatedItem[];
}

