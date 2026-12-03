import React, { useState } from 'react';
import {
  Check,
  Coins,
  Crosshair,
  Eye,
  Flame,
  Footprints,
  Layers,
  Lock,
  Music,
  Package,
  Scissors,
  Search,
  Shield,
  Shirt,
  ShoppingBag,
  Smile,
  Sparkles,
  Trophy,
  Wind,
  Zap,
} from 'lucide-react';
import {
  BACK_BLINGS,
  BATTLE_PASS_TIERS,
  EMOTES,
  FACES,
  FISTS,
  GLIDERS,
  HAIRS,
  HERO_CHARACTERS,
  ITEM_CREATION_COST,
  MASKS,
  PANTS,
  RARITY_COLORS,
  SHIRTS,
  SHOES,
  SKINS,
  WEAPON_SKINS,
} from '../data/catalog';
import { soundEngine } from '../game/SoundEngine';
import {
  BackBlingItem,
  CareerStats,
  FaceItem,
  FistItem,
  GliderItem,
  HairItem,
  Loadout,
  MaskItem,
  PantsItem,
  Rarity,
  ShirtItem,
  ShoesItem,
  SkinItem,
  WeaponSkinItem,
} from '../types/game';

type PreviewKind =
  | 'skin'
  | 'shirt'
  | 'pants'
  | 'shoes'
  | 'fist'
  | 'hair'
  | 'mask'
  | 'face'
  | 'weaponSkin'
  | 'backbling'
  | 'glider'
  | 'emote';

interface VoxelPreviewProps {
  kind?: PreviewKind;
  previewKind?: PreviewKind;
  skin?: SkinItem;
  shirt?: ShirtItem;
  pants?: PantsItem;
  shoes?: ShoesItem;
  fist?: FistItem;
  hair?: HairItem;
  mask?: MaskItem;
  face?: FaceItem;
  weaponSkin?: WeaponSkinItem;
  backbling?: BackBlingItem;
  backBling?: BackBlingItem;
  glider?: GliderItem;
  sizeClass?: string;
}

const FIST_STYLE_LABEL: Record<FistItem['effectStyle'], string> = {
  flame: 'Chama',
  lightning: 'Raio',
  frost: 'Gelo',
  void: 'Abismo',
  cyber: 'Ciber',
  dragon: 'Dragão',
  golden: 'Ouro',
  cosmic: 'Cósmico',
  toxic: 'Tóxico',
  crystal: 'Cristal',
};

export const VoxelItemPreview: React.FC<VoxelPreviewProps> = ({
  kind,
  previewKind,
  skin,
  shirt,
  pants,
  shoes,
  fist,
  hair,
  mask,
  face,
  weaponSkin,
  backbling,
  backBling,
  glider,
  sizeClass = 'w-16 h-16',
}) => {
  const activeKind = kind || previewKind;
  const activeBackBling = backbling || backBling;

  if (activeKind === 'skin' && skin) {
    return (
      <svg viewBox="0 0 64 64" className={`${sizeClass} drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]`}>
        {/* Voxel Torso */}
        <rect x="18" y="38" width="28" height="22" fill={skin.primaryColor} stroke="#0F172A" strokeWidth="2" />
        <rect x="26" y="40" width="12" height="16" fill={skin.secondaryColor} />
        <rect x="20" y="54" width="24" height="4" fill={skin.accentColor} />
        {/* Voxel Head */}
        <rect x="16" y="10" width="32" height="28" fill={skin.skinTone} stroke="#0F172A" strokeWidth="2" />
        {skin.headStyle === 'helmet_knight' && (
          <>
            <rect x="14" y="8" width="36" height="16" fill={skin.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="28" y="4" width="8" height="10" fill={skin.accentColor} />
            <rect x="20" y="22" width="24" height="6" fill="#0F172A" />
            <rect x="22" y="23" width="6" height="4" fill={skin.accentColor} />
            <rect x="36" y="23" width="6" height="4" fill={skin.accentColor} />
          </>
        )}
        {skin.headStyle === 'hood_neon' && (
          <>
            <rect x="14" y="8" width="36" height="12" fill={skin.secondaryColor} />
            <rect x="14" y="16" width="6" height="22" fill={skin.secondaryColor} />
            <rect x="44" y="16" width="6" height="22" fill={skin.secondaryColor} />
            <rect x="21" y="21" width="7" height="5" fill={skin.accentColor} />
            <rect x="36" y="21" width="7" height="5" fill={skin.accentColor} />
          </>
        )}
        {skin.headStyle === 'visor_omega' && (
          <>
            <rect x="15" y="8" width="34" height="30" fill={skin.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="20" y="19" width="24" height="7" fill={skin.accentColor} />
          </>
        )}
        {skin.headStyle === 'banana_peel' && (
          <>
            <rect x="20" y="4" width="24" height="34" fill={skin.primaryColor} stroke="#854D0E" strokeWidth="2" />
            <rect x="28" y="2" width="8" height="4" fill="#713F12" />
            <rect x="23" y="17" width="5" height="5" fill="#1E293B" />
            <rect x="36" y="17" width="5" height="5" fill="#1E293B" />
            <rect x="26" y="27" width="12" height="3" fill="#1E293B" />
          </>
        )}
        {skin.headStyle === 'ushanka_arctic' && (
          <>
            <rect x="14" y="6" width="36" height="12" fill={skin.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="22" y="21" width="5" height="5" fill="#0F172A" />
            <rect x="37" y="21" width="5" height="5" fill="#0F172A" />
            <rect x="20" y="14" width="24" height="5" fill={skin.accentColor} />
          </>
        )}
        {skin.headStyle === 'hair_spiky' && (
          <>
            <rect x="15" y="6" width="34" height="10" fill="#B45309" />
            <rect x="20" y="2" width="8" height="6" fill="#D97706" />
            <rect x="34" y="3" width="9" height="5" fill="#D97706" />
            <rect x="21" y="21" width="5" height="5" fill="#0F172A" />
            <rect x="38" y="21" width="5" height="5" fill="#0F172A" />
            <rect x="26" y="30" width="12" height="3" fill="#9A3412" />
          </>
        )}
      </svg>
    );
  }

  if (activeKind === 'shirt' && shirt) {
    return (
      <svg viewBox="0 0 64 64" className={`${sizeClass} drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]`}>
        {/* Sleeves */}
        <path
          d={
            shirt.style === 'street'
              ? 'M18 14h28v40H18z'
              : 'M8 18l10-6h28l10 6-4 15-6-2v23H18V31l-6 2-4-15z'
          }
          fill={shirt.primaryColor}
          stroke="#0F172A"
          strokeWidth="2.2"
        />
        {/* Collar / Hood */}
        <path d="M24 12c2 5 14 5 16 0" fill="#0F172A" />
        {/* Chest panel / Zipper */}
        <rect x="24" y="20" width="16" height="24" fill={shirt.secondaryColor} opacity="0.85" />
        <rect x="29" y="18" width="6" height="32" fill={shirt.accentColor} />
        <rect x="20" y="47" width="24" height="4" fill={shirt.accentColor} />
      </svg>
    );
  }

  if (activeKind === 'pants' && pants) {
    const isAngelical =
      pants.id.includes('angelical') || pants.name.toLowerCase().includes('angelical');
    return (
      <svg viewBox="0 0 64 64" className={`${sizeClass} drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]`}>
        {/* Waistband */}
        <rect x="17" y="10" width="30" height="7" fill={pants.secondaryColor} stroke="#0F172A" strokeWidth="2" />
        <rect x="28" y="11" width="8" height="5" fill={pants.accentColor} />
        {/* Left & Right Legs */}
        <polygon
          points={
            pants.style === 'shorts'
              ? '17,17 47,17 49,38 35,38 32,27 29,38 15,38'
              : '17,17 47,17 49,54 35,54 32,29 29,54 15,54'
          }
          fill={pants.primaryColor}
          stroke="#0F172A"
          strokeWidth="2.2"
        />
        {isAngelical ? (
          <>
            {/* Left Angelical Wing */}
            <polygon points="15,24 27,28 24,33 16,31" fill={pants.accentColor} />
            <polygon points="15,31 26,35 23,40 16,38" fill="#FFFFFF" opacity="0.92" />
            <polygon points="16,39 24,42 22,46 16,45" fill={pants.accentColor} />
            {/* Right Angelical Wing */}
            <polygon points="49,24 37,28 40,33 48,31" fill={pants.accentColor} />
            <polygon points="49,31 38,35 41,40 48,38" fill="#FFFFFF" opacity="0.92" />
            <polygon points="48,39 40,42 42,46 48,45" fill={pants.accentColor} />
          </>
        ) : (
          <>
            {/* Side stripes / cargo pockets */}
            <rect x="17" y="22" width="4" height={pants.style === 'shorts' ? 12 : 24} fill={pants.accentColor} />
            <rect x="43" y="22" width="4" height={pants.style === 'shorts' ? 12 : 24} fill={pants.accentColor} />
          </>
        )}
      </svg>
    );
  }

  if (activeKind === 'shoes' && shoes) {
    return (
      <svg viewBox="0 0 64 64" className={`${sizeClass} drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]`}>
        {/* Sneaker side silhouette */}
        <path
          d={
            shoes.style === 'boot' || shoes.style === 'high_top'
              ? 'M14 14h16l5 14 17 5c3 1 4 4 4 7v6H12V14z'
              : 'M14 24h14l6 8 18 4c3 1 4 4 4 7v5H12V24z'
          }
          fill={shoes.primaryColor}
          stroke="#0F172A"
          strokeWidth="2.2"
        />
        {/* Sole */}
        <rect x="11" y="44" width="46" height="7" rx="2" fill={shoes.secondaryColor} stroke="#0F172A" strokeWidth="1.5" />
        {/* Accent stripe & laces */}
        <path d="M22 36h18" stroke={shoes.accentColor} strokeWidth="4" strokeLinecap="round" />
        <rect x="15" y="45" width="38" height="2" fill={shoes.accentColor} />
      </svg>
    );
  }

  if (activeKind === 'fist' && fist) {
    return (
      <svg viewBox="0 0 64 64" className={`${sizeClass} drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]`}>
        {/* Outer Energy Aura */}
        <circle cx="32" cy="32" r="24" fill={fist.glowColor} opacity="0.24" />
        <circle cx="32" cy="32" r="18" fill="none" stroke={fist.glowColor} strokeWidth="2.5" strokeDasharray="6 4" />
        {/* Gauntlet Fist */}
        <path
          d="M21 26v-5a3 3 0 0 1 6 0v3m0-4a3 3 0 0 1 6 0v4m0-3a3 3 0 0 1 6 0v5m0-1a3 3 0 0 1 6 0v9c0 8-5 14-13 14h-4c-7 0-12-5.5-12-13V28a3 3 0 0 1 5-2z"
          fill={fist.primaryColor}
          stroke="#0F172A"
          strokeWidth="2.2"
        />
        {/* Glowing Knuckle Plate */}
        <rect x="20" y="30" width="22" height="5" rx="2" fill={fist.glowColor} />
        <rect x="23" y="40" width="16" height="5" rx="1" fill={fist.secondaryColor} />
        {/* Elemental Sparks */}
        <polygon points="10,16 15,20 11,24 7,20" fill={fist.glowColor} />
        <polygon points="52,14 57,19 52,24 47,19" fill={fist.glowColor} />
        <polygon points="32,4 36,11 32,15 28,11" fill="#FFFFFF" opacity="0.85" />
      </svg>
    );
  }

  if (activeKind === 'hair' && hair) {
    return (
      <svg viewBox="0 0 64 64" className={`${sizeClass} drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]`}>
        <rect x="18" y="22" width="28" height="28" fill="#E2B996" stroke="#0F172A" strokeWidth="2" opacity="0.55" />
        {hair.style === 'skin_default' ? (
          <rect x="17" y="16" width="30" height="8" fill={hair.primaryColor} stroke="#0F172A" strokeWidth="1.8" strokeDasharray="4 2" />
        ) : hair.style === 'mohawk' ? (
          <>
            <rect x="26" y="6" width="12" height="24" fill={hair.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="28" y="8" width="8" height="6" fill={hair.accentColor} />
          </>
        ) : hair.style === 'afro' ? (
          <>
            <circle cx="32" cy="21" r="17" fill={hair.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="18" y="23" width="28" height="4" fill={hair.accentColor} />
          </>
        ) : hair.style === 'buns' ? (
          <>
            <circle cx="17" cy="14" r="8" fill={hair.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <circle cx="47" cy="14" r="8" fill={hair.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="17" y="14" width="30" height="12" fill={hair.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="24" y="18" width="16" height="4" fill={hair.accentColor} />
          </>
        ) : hair.style === 'long' || hair.style === 'dreads' ? (
          <>
            <rect x="14" y="12" width="36" height="36" fill={hair.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="20" y="24" width="24" height="24" fill="#E2B996" opacity="0.6" />
            <rect x="16" y="14" width="32" height="5" fill={hair.accentColor} />
          </>
        ) : (
          <>
            <polygon points="14,22 20,8 30,14 36,6 44,14 50,10 50,24 14,24" fill={hair.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="17" y="20" width="30" height="4" fill={hair.accentColor} />
          </>
        )}
      </svg>
    );
  }

  if (activeKind === 'mask' && mask) {
    return (
      <svg viewBox="0 0 64 64" className={`${sizeClass} drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]`}>
        {mask.style === 'none' ? (
          <circle cx="32" cy="32" r="18" fill="none" stroke="#64748B" strokeWidth="3" strokeDasharray="5 4" />
        ) : mask.style === 'cyber_visor' ? (
          <>
            <rect x="12" y="22" width="40" height="16" rx="3" fill={mask.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="16" y="26" width="32" height="8" fill={mask.accentColor} />
          </>
        ) : mask.style === 'crown_mask' ? (
          <>
            <polygon points="14,34 14,16 24,24 32,12 40,24 50,16 50,34" fill={mask.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="16" y="34" width="32" height="16" fill={mask.secondaryColor} stroke="#0F172A" strokeWidth="2" />
            <circle cx="32" cy="24" r="3" fill={mask.accentColor} />
          </>
        ) : (
          <>
            <polygon points="16,18 48,18 50,38 32,52 14,38" fill={mask.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="20" y="26" width="8" height="5" fill={mask.accentColor} />
            <rect x="36" y="26" width="8" height="5" fill={mask.accentColor} />
            <rect x="22" y="37" width="20" height="6" fill={mask.secondaryColor} />
          </>
        )}
      </svg>
    );
  }

  if (activeKind === 'face' && face) {
    return (
      <svg viewBox="0 0 64 64" className={`${sizeClass} drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]`}>
        <rect x="16" y="14" width="32" height="36" fill={face.skinToneOverride || '#E8B896'} stroke="#0F172A" strokeWidth="2" />
        {face.style === 'sunglasses' ? (
          <>
            <rect x="18" y="24" width="12" height="8" fill="#0F172A" stroke={face.accentColor} strokeWidth="1.8" />
            <rect x="34" y="24" width="12" height="8" fill="#0F172A" stroke={face.accentColor} strokeWidth="1.8" />
            <rect x="30" y="26" width="4" height="2" fill={face.accentColor} />
          </>
        ) : face.style === 'eyepatch' ? (
          <>
            <rect x="20" y="25" width="9" height="7" fill="#0F172A" />
            <line x1="16" y1="22" x2="34" y2="34" stroke="#0F172A" strokeWidth="2.5" />
            <rect x="36" y="25" width="6" height="6" fill={face.eyeColor} />
          </>
        ) : (
          <>
            <rect x="21" y="25" width="6" height="6" fill={face.eyeColor} />
            <rect x="37" y="25" width="6" height="6" fill={face.eyeColor} />
          </>
        )}
        {face.style === 'scar' && <line x1="20" y1="19" x2="29" y2="39" stroke={face.accentColor} strokeWidth="2.5" />}
        <rect x="25" y="40" width="14" height="3" fill="#1E293B" />
      </svg>
    );
  }

  if (activeKind === 'weaponSkin' && weaponSkin) {
    return (
      <svg viewBox="0 0 64 64" className={`${sizeClass} drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]`}>
        {/* Glow Aura */}
        {weaponSkin.glowIntensity > 0.35 && (
          <ellipse cx="32" cy="34" rx="26" ry="12" fill={weaponSkin.accentColor} opacity="0.22" />
        )}
        {/* Stock */}
        <polygon points="6,29 18,29 18,38 9,42 6,42" fill={weaponSkin.secondaryColor} stroke="#0F172A" strokeWidth="1.8" />
        {/* Main Receiver */}
        <rect x="17" y="25" width="27" height="10" rx="1.5" fill={weaponSkin.primaryColor} stroke="#0F172A" strokeWidth="1.8" />
        {/* Barrel & Muzzle */}
        <rect x="44" y="27" width="14" height="4" fill={weaponSkin.secondaryColor} stroke="#0F172A" strokeWidth="1.5" />
        <rect x="55" y="26" width="4" height="6" fill={weaponSkin.accentColor} />
        {/* Optic */}
        <rect x="24" y="20" width="11" height="5" fill={weaponSkin.secondaryColor} stroke="#0F172A" strokeWidth="1.4" />
        <rect x="27" y="21.5" width="5" height="2" fill={weaponSkin.accentColor} />
        {/* Grip & Curved Mag */}
        <polygon points="20,35 25,35 23,46 18,46" fill={weaponSkin.secondaryColor} stroke="#0F172A" strokeWidth="1.5" />
        <polygon points="31,35 37,35 40,48 34,49" fill={weaponSkin.accentColor} stroke="#0F172A" strokeWidth="1.5" />
        {/* Accent Stripe */}
        <rect x="19" y="29" width="23" height="2.4" fill={weaponSkin.accentColor} />
      </svg>
    );
  }

  if (activeKind === 'backbling' && activeBackBling) {
    return (
      <svg viewBox="0 0 64 64" className={`${sizeClass} drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]`}>
        {activeBackBling.shape === 'wings' && (
          <>
            <polygon points="8,16 28,26 24,48 6,36" fill={activeBackBling.primaryColor} stroke={activeBackBling.accentColor} strokeWidth="2" />
            <polygon points="56,16 36,26 40,48 58,36" fill={activeBackBling.primaryColor} stroke={activeBackBling.accentColor} strokeWidth="2" />
            <rect x="26" y="22" width="12" height="20" fill={activeBackBling.accentColor} />
          </>
        )}
        {activeBackBling.shape === 'shield' && (
          <>
            <polygon points="14,10 50,10 50,38 32,56 14,38" fill={activeBackBling.primaryColor} stroke={activeBackBling.accentColor} strokeWidth="3" />
            <rect x="28" y="18" width="8" height="24" fill={activeBackBling.accentColor} />
            <rect x="20" y="24" width="24" height="8" fill={activeBackBling.accentColor} />
          </>
        )}
        {activeBackBling.shape === 'reactor' && (
          <>
            <rect x="16" y="14" width="32" height="36" fill={activeBackBling.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <circle cx="32" cy="32" r="10" fill={activeBackBling.accentColor} />
            <circle cx="32" cy="32" r="5" fill="#FFFFFF" />
          </>
        )}
        {activeBackBling.shape === 'pack' && (
          <>
            <rect x="16" y="12" width="32" height="40" fill={activeBackBling.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="20" y="20" width="24" height="8" fill={activeBackBling.accentColor} />
            <rect x="20" y="34" width="24" height="12" fill="#1E293B" />
          </>
        )}
      </svg>
    );
  }

  if (activeKind === 'glider' && glider) {
    return (
      <svg viewBox="0 0 64 64" className={`${sizeClass} drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]`}>
        {glider.style === 'golden' ? (
          <>
            <polygon points="8,30 32,12 56,30" fill={glider.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <rect x="30" y="30" width="4" height="22" fill={glider.accentColor} />
            <rect x="24" y="50" width="16" height="4" fill="#0F172A" />
          </>
        ) : (
          <>
            <polygon points="6,28 32,16 58,28 48,38 16,38" fill={glider.primaryColor} stroke="#0F172A" strokeWidth="2" />
            <polygon points="22,22 32,14 42,22 32,32" fill={glider.accentColor} />
            <rect x="22" y="38" width="4" height="10" fill="#1E293B" />
            <rect x="38" y="38" width="4" height="10" fill="#1E293B" />
            <rect x="20" y="48" width="24" height="4" fill={glider.accentColor} />
          </>
        )}
      </svg>
    );
  }

  return (
    <div className="w-14 h-14 bg-white/10 border-2 border-white/40 flex items-center justify-center shadow-lg">
      <Music className="w-7 h-7 text-yellow-300" />
    </div>
  );
};

interface LockerProps {
  loadout: Loadout;
  ownedIds: string[];
  onEquip: (next: Loadout) => void;
  onPreviewEmote: (emoteId: string) => void;
  onOpenCreateItem?: () => void;
}

type LockerCat =
  | 'pacotes'
  | 'cabelos'
  | 'mascaras'
  | 'rostos'
  | 'camisas'
  | 'calcas'
  | 'tenis'
  | 'punhos'
  | 'armas'
  | 'mochilas'
  | 'asas'
  | 'gestos';

export const VestiarioView: React.FC<LockerProps> = ({
  loadout,
  ownedIds,
  onEquip,
  onPreviewEmote,
  onOpenCreateItem,
}) => {
  const [cat, setCat] = useState<LockerCat>('pacotes');
  const [query, setQuery] = useState('');
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [onlyPowers, setOnlyPowers] = useState(false);
  const [limit, setLimit] = useState(48);

  const isCustomMode = loadout.outfitMode === 'custom';
  const activeSkin = SKINS.find((s) => s.id === loadout.skinId) || SKINS[0];
  const activeHair = HAIRS.find((h) => h.id === (loadout.hairId || HAIRS[0].id)) || HAIRS[0];
  const activeMask = MASKS.find((m) => m.id === (loadout.maskId || MASKS[0].id)) || MASKS[0];
  const activeFace = FACES.find((f) => f.id === (loadout.faceId || FACES[0].id)) || FACES[0];
  const activeShirt = SHIRTS.find((s) => s.id === loadout.shirtId) || SHIRTS[0];
  const activePants = PANTS.find((p) => p.id === loadout.pantsId) || PANTS[0];
  const activeShoes = SHOES.find((sh) => sh.id === loadout.shoesId) || SHOES[0];
  const activeFist = FISTS.find((f) => f.id === (loadout.fistId || loadout.pickaxeId)) || FISTS[0];
  const activeWeaponSkin = WEAPON_SKINS.find((w) => w.id === loadout.weaponSkinId) || WEAPON_SKINS[0];

  const categories: { id: LockerCat; label: string; total: number; icon: React.ReactNode }[] = [
    { id: 'pacotes', label: 'Pacotes', total: SKINS.length, icon: <Package className="w-4 h-4" /> },
    { id: 'cabelos', label: 'Cabelos', total: HAIRS.length, icon: <Scissors className="w-4 h-4" /> },
    { id: 'mascaras', label: 'Máscaras', total: MASKS.length, icon: <Smile className="w-4 h-4" /> },
    { id: 'rostos', label: 'Rostos', total: FACES.length, icon: <Eye className="w-4 h-4" /> },
    { id: 'camisas', label: 'Camisas', total: SHIRTS.length, icon: <Shirt className="w-4 h-4" /> },
    { id: 'calcas', label: 'Calças', total: PANTS.length, icon: <Layers className="w-4 h-4" /> },
    { id: 'tenis', label: 'Tênis', total: SHOES.length, icon: <Footprints className="w-4 h-4" /> },
    { id: 'punhos', label: 'Punhos', total: FISTS.length, icon: <Flame className="w-4 h-4" /> },
    { id: 'armas', label: 'Armas', total: WEAPON_SKINS.length, icon: <Crosshair className="w-4 h-4" /> },
    { id: 'mochilas', label: 'Mochilas', total: BACK_BLINGS.length, icon: <Shield className="w-4 h-4" /> },
    { id: 'asas', label: 'Asas-Delta', total: GLIDERS.length, icon: <Wind className="w-4 h-4" /> },
    { id: 'gestos', label: 'Gestos', total: EMOTES.length, icon: <Music className="w-4 h-4" /> },
  ];

  const q = query.trim().toLowerCase();
  const matchFilter = (id: string, name: string, extraText?: string) => {
    if (onlyOwned && !ownedIds.includes(id)) return false;
    if (q && !name.toLowerCase().includes(q) && !(extraText && extraText.toLowerCase().includes(q))) return false;
    return true;
  };

  const renderRarityCard = (
    id: string,
    name: string,
    desc: string,
    rarity: Rarity,
    preview: React.ReactNode,
    isEquipped: boolean,
    isOwned: boolean,
    onClick: () => void,
    badge?: string
  ) => {
    const r = RARITY_COLORS[rarity];
    return (
      <button
        key={id}
        onClick={onClick}
        disabled={!isOwned}
        className={`group relative text-left p-2.5 border-2 transition-all duration-150 ${
          isEquipped
            ? 'border-amber-400 bg-gradient-to-b from-[#231C12] to-[#11131D] shadow-[0_0_24px_rgba(245,158,11,0.25)]'
            : isOwned
            ? 'border-white/15 bg-gradient-to-b from-[#161B29] to-[#0D1018] hover:border-amber-400 hover:-translate-y-0.5 cursor-pointer'
            : 'border-white/5 bg-[#0A0C14]/85 opacity-60 cursor-not-allowed'
        }`}
      >
        <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
        <div className={`h-24 w-full bg-gradient-to-br ${r.bg} flex items-center justify-center relative overflow-hidden mb-2.5`}>
          {preview}
          {badge && (
            <span className="absolute bottom-1.5 left-1.5 max-w-[90%] truncate bg-black/75 text-amber-300 border border-amber-400/40 px-1.5 py-0.5 text-[9px] font-extrabold uppercase">
              {badge}
            </span>
          )}
          {isEquipped && (
            <span className="absolute top-1.5 right-1.5 bg-amber-400 text-slate-950 px-1.5 py-0.5 text-[10px] font-extrabold uppercase flex items-center gap-0.5">
              <Check className="w-3 h-3 stroke-[3]" />
              <span>Em Uso</span>
            </span>
          )}
          {!isOwned && (
            <span className="absolute inset-0 bg-slate-950/65 flex items-center justify-center">
              <Lock className="w-5 h-5 text-slate-300" />
            </span>
          )}
        </div>
        <div className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: r.hex }}>
          {r.label}
        </div>
        <div className="font-display text-lg font-extrabold uppercase tracking-wide text-white truncate">
          {name}
        </div>
        <div className="text-xs text-slate-400 line-clamp-1">{desc}</div>
      </button>
    );
  };

  const renderPagedList = () => {
    let items: React.ReactNode[] = [];
    if (cat === 'pacotes') {
      items = SKINS.filter((s) => {
        if (onlyPowers && !s.power) return false;
        return matchFilter(s.id, s.name, s.power?.name);
      }).map((s) =>
        renderRarityCard(
          s.id,
          s.name,
          s.power ? `${s.power.name}: ${s.power.description}` : s.description,
          s.rarity,
          <VoxelItemPreview kind="skin" skin={s} />,
          !isCustomMode && loadout.skinId === s.id,
          ownedIds.includes(s.id),
          () => {
            soundEngine.playUiClick();
            onEquip({ ...loadout, outfitMode: 'pacote', skinId: s.id });
          },
          s.id.startsWith('custom_user_')
            ? s.power
              ? `Custom · ${s.power.name}`
              : 'Custom'
            : s.power
            ? `Poder: ${s.power.name}`
            : 'Pacote'
        )
      );
    } else if (cat === 'cabelos') {
      items = HAIRS.filter((h) => matchFilter(h.id, h.name)).map((h) =>
        renderRarityCard(
          h.id,
          h.name,
          h.description,
          h.rarity,
          <VoxelItemPreview kind="hair" hair={h} />,
          (loadout.hairId || HAIRS[0].id) === h.id,
          ownedIds.includes(h.id),
          () => {
            soundEngine.playUiClick();
            onEquip({ ...loadout, hairId: h.id });
          },
          h.isCustom ? 'Custom' : undefined
        )
      );
    } else if (cat === 'mascaras') {
      items = MASKS.filter((m) => matchFilter(m.id, m.name)).map((m) =>
        renderRarityCard(
          m.id,
          m.name,
          m.description,
          m.rarity,
          <VoxelItemPreview kind="mask" mask={m} />,
          (loadout.maskId || MASKS[0].id) === m.id,
          ownedIds.includes(m.id),
          () => {
            soundEngine.playUiClick();
            onEquip({ ...loadout, maskId: m.id });
          },
          m.isCustom ? 'Custom' : undefined
        )
      );
    } else if (cat === 'rostos') {
      items = FACES.filter((f) => matchFilter(f.id, f.name)).map((f) =>
        renderRarityCard(
          f.id,
          f.name,
          f.description,
          f.rarity,
          <VoxelItemPreview kind="face" face={f} />,
          (loadout.faceId || FACES[0].id) === f.id,
          ownedIds.includes(f.id),
          () => {
            soundEngine.playUiClick();
            onEquip({ ...loadout, faceId: f.id });
          },
          f.isCustom ? 'Custom' : undefined
        )
      );
    } else if (cat === 'camisas') {
      items = SHIRTS.filter((s) => matchFilter(s.id, s.name)).map((s) =>
        renderRarityCard(
          s.id,
          s.name,
          s.description,
          s.rarity,
          <VoxelItemPreview kind="shirt" shirt={s} />,
          isCustomMode && (loadout.shirtId || SHIRTS[0].id) === s.id,
          ownedIds.includes(s.id),
          () => {
            soundEngine.playUiClick();
            onEquip({
              ...loadout,
              outfitMode: 'custom',
              shirtId: s.id,
              pantsId: loadout.pantsId || PANTS[0].id,
              shoesId: loadout.shoesId || SHOES[0].id,
            });
          },
          s.id.startsWith('custom_user_') ? 'Custom' : undefined
        )
      );
    } else if (cat === 'calcas') {
      items = PANTS.filter((p) => matchFilter(p.id, p.name)).map((p) =>
        renderRarityCard(
          p.id,
          p.name,
          p.description,
          p.rarity,
          <VoxelItemPreview kind="pants" pants={p} />,
          isCustomMode && (loadout.pantsId || PANTS[0].id) === p.id,
          ownedIds.includes(p.id),
          () => {
            soundEngine.playUiClick();
            onEquip({
              ...loadout,
              outfitMode: 'custom',
              shirtId: loadout.shirtId || SHIRTS[0].id,
              pantsId: p.id,
              shoesId: loadout.shoesId || SHOES[0].id,
            });
          },
          p.id.startsWith('custom_user_') ? 'Custom' : undefined
        )
      );
    } else if (cat === 'tenis') {
      items = SHOES.filter((sh) => matchFilter(sh.id, sh.name)).map((sh) =>
        renderRarityCard(
          sh.id,
          sh.name,
          sh.description,
          sh.rarity,
          <VoxelItemPreview kind="shoes" shoes={sh} />,
          isCustomMode && (loadout.shoesId || SHOES[0].id) === sh.id,
          ownedIds.includes(sh.id),
          () => {
            soundEngine.playUiClick();
            onEquip({
              ...loadout,
              outfitMode: 'custom',
              shirtId: loadout.shirtId || SHIRTS[0].id,
              pantsId: loadout.pantsId || PANTS[0].id,
              shoesId: sh.id,
            });
          },
          sh.id.startsWith('custom_user_') ? 'Custom' : undefined
        )
      );
    } else if (cat === 'punhos') {
      items = FISTS.filter((f) => matchFilter(f.id, f.name)).map((f) =>
        renderRarityCard(
          f.id,
          f.name,
          f.description,
          f.rarity,
          <VoxelItemPreview kind="fist" fist={f} />,
          (loadout.fistId || FISTS[0].id) === f.id,
          ownedIds.includes(f.id),
          () => {
            soundEngine.playUiClick();
            onEquip({ ...loadout, fistId: f.id });
          },
          f.id.startsWith('custom_user_') ? `Custom · ${FIST_STYLE_LABEL[f.effectStyle]}` : `Efeito ${FIST_STYLE_LABEL[f.effectStyle]}`
        )
      );
    } else if (cat === 'armas') {
      items = WEAPON_SKINS.filter((ws) => matchFilter(ws.id, ws.name)).map((ws) =>
        renderRarityCard(
          ws.id,
          ws.name,
          ws.description,
          ws.rarity,
          <VoxelItemPreview kind="weaponSkin" weaponSkin={ws} />,
          (loadout.weaponSkinId || WEAPON_SKINS[0].id) === ws.id,
          ownedIds.includes(ws.id),
          () => {
            soundEngine.playUiClick();
            onEquip({ ...loadout, weaponSkinId: ws.id });
          },
          ws.id.startsWith('custom_user_') ? 'Custom' : ws.pattern.toUpperCase()
        )
      );
    } else if (cat === 'mochilas') {
      items = BACK_BLINGS.filter((b) => matchFilter(b.id, b.name)).map((b) =>
        renderRarityCard(
          b.id,
          b.name,
          b.description,
          b.rarity,
          <VoxelItemPreview kind="backbling" backbling={b} />,
          loadout.backBlingId === b.id,
          ownedIds.includes(b.id),
          () => {
            soundEngine.playUiClick();
            onEquip({ ...loadout, backBlingId: b.id });
          },
          b.id.startsWith('custom_user_') ? 'Custom' : undefined
        )
      );
    } else if (cat === 'asas') {
      items = GLIDERS.filter((g) => matchFilter(g.id, g.name)).map((g) =>
        renderRarityCard(
          g.id,
          g.name,
          g.description,
          g.rarity,
          <VoxelItemPreview kind="glider" glider={g} />,
          (loadout.gliderId || 'asa_padrao') === g.id,
          ownedIds.includes(g.id),
          () => {
            soundEngine.playUiClick();
            onEquip({ ...loadout, gliderId: g.id });
          }
        )
      );
    } else if (cat === 'gestos') {
      items = EMOTES.filter((e) => matchFilter(e.id, e.name)).map((e) =>
        renderRarityCard(
          e.id,
          e.name,
          e.description,
          e.rarity,
          <VoxelItemPreview kind="emote" />,
          loadout.emoteId === e.id,
          ownedIds.includes(e.id),
          () => {
            soundEngine.playUiClick();
            onEquip({ ...loadout, emoteId: e.id });
            onPreviewEmote(e.id);
          }
        )
      );
    }

    const visible = items.slice(0, limit);
    return (
      <>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {visible}
        </div>
        {visible.length < items.length && (
          <div className="flex justify-center py-4">
            <button
              type="button"
              onClick={() => setLimit((l) => l + 48)}
              className="px-6 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-base font-extrabold italic uppercase cursor-pointer"
            >
              Carregar Mais ({items.length - visible.length} restantes)
            </button>
          </div>
        )}
      </>
    );
  };

  return (
    <div className="w-full max-w-3xl h-[calc(100vh-140px)] bg-gradient-to-b from-[#11141E]/95 to-[#090B11]/95 border-2 border-amber-400/40 flex flex-col p-5 shadow-[0_0_50px_rgba(0,0,0,0.7)] pointer-events-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="font-display text-3xl font-extrabold italic uppercase text-white leading-none">
            Cofre <span className="text-amber-400">· Estilo Free Fire</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {SKINS.length} Pacotes ({HERO_CHARACTERS.length} com Poderes) · {HAIRS.length} Cabelos · {MASKS.length} Máscaras · {FACES.length} Rostos
          </p>
        </div>

        {/* Toggle Pacote vs Combinação Modular + Criar Item */}
        <div className="flex flex-wrap items-center gap-1.5">
          {onOpenCreateItem && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                onOpenCreateItem();
              }}
              className="px-3 py-1.5 text-[11px] font-extrabold uppercase border border-amber-200 bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 hover:brightness-105 cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Criar Item · {ITEM_CREATION_COST.toLocaleString('pt-BR')} Dimas</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              onEquip({ ...loadout, outfitMode: 'pacote' });
            }}
            className={`px-3 py-1.5 text-[11px] font-extrabold uppercase border cursor-pointer whitespace-nowrap shrink-0 ${
              !isCustomMode
                ? 'bg-amber-400 text-slate-950 border-white'
                : 'bg-white/5 text-slate-300 border-white/15 hover:bg-white/10'
            }`}
          >
            Pacote Inteiro
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              onEquip({
                ...loadout,
                outfitMode: 'custom',
                shirtId: loadout.shirtId || SHIRTS[0].id,
                pantsId: loadout.pantsId || PANTS[0].id,
                shoesId: loadout.shoesId || SHOES[0].id,
              });
            }}
            className={`px-3 py-1.5 text-[11px] font-extrabold uppercase border cursor-pointer whitespace-nowrap shrink-0 ${
              isCustomMode
                ? 'bg-sky-400 text-slate-950 border-white'
                : 'bg-white/5 text-slate-300 border-white/15 hover:bg-white/10'
            }`}
          >
            Combinar Peças
          </button>
        </div>
      </div>

      {/* Active Loadout Quick-Slot Strip */}
      <div className="flex items-stretch gap-1.5 mb-2.5 overflow-x-auto pb-1">
        {[
          { cat: 'pacotes' as const, label: 'Pacote', value: activeSkin.name, color: activeSkin.primaryColor },
          { cat: 'cabelos' as const, label: 'Cabelo', value: activeHair.name, color: activeHair.primaryColor },
          { cat: 'mascaras' as const, label: 'Máscara', value: activeMask.name, color: activeMask.primaryColor },
          { cat: 'rostos' as const, label: 'Rosto', value: activeFace.name, color: activeFace.eyeColor },
          { cat: 'camisas' as const, label: 'Camisa', value: activeShirt.name, color: activeShirt.primaryColor },
          { cat: 'calcas' as const, label: 'Calça', value: activePants.name, color: activePants.primaryColor },
          { cat: 'tenis' as const, label: 'Tênis', value: activeShoes.name, color: activeShoes.primaryColor },
          { cat: 'punhos' as const, label: 'Punho', value: activeFist.name, color: activeFist.glowColor },
          { cat: 'armas' as const, label: 'Arma', value: activeWeaponSkin.name, color: activeWeaponSkin.accentColor },
        ].map((slot) => (
          <button
            key={slot.cat}
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              setCat(slot.cat);
              setLimit(48);
            }}
            className={`min-w-[84px] max-w-[104px] shrink-0 px-2 py-1.5 text-left border cursor-pointer transition-colors ${
              cat === slot.cat
                ? 'bg-[#1B2236] border-amber-400'
                : 'bg-white/[0.04] border-white/10 hover:border-white/30'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 border border-white/30 shrink-0" style={{ backgroundColor: slot.color }} />
              <span className="text-[9px] font-extrabold uppercase text-amber-300">{slot.label}</span>
            </div>
            <div className="text-[11px] font-bold text-white truncate mt-0.5">{slot.value}</div>
          </button>
        ))}
      </div>

      {/* Active Character Power Summary Bar */}
      {activeSkin.power && (
        <div className="mb-2.5 px-3 py-1.5 bg-[#0A132D] border border-cyan-400/35 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Zap className="w-4 h-4 shrink-0" style={{ color: activeSkin.power.color }} />
            <span className="font-extrabold uppercase text-amber-300 shrink-0">
              Poder [H]: {activeSkin.power.name}
            </span>
            <span className="text-slate-300 truncate">— {activeSkin.power.description}</span>
          </div>
          <span className="font-mono-num text-[10px] font-bold text-cyan-300 whitespace-nowrap shrink-0">
            Recarga {activeSkin.power.cooldownSec}s
          </span>
        </div>
      )}

      <div className="flex items-center gap-1.5 mb-3 overflow-x-auto pb-1">
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => {
              soundEngine.playUiClick();
              setCat(c.id);
              setLimit(48);
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
              cat === c.id
                ? 'bg-amber-400 text-slate-950 border-white'
                : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
            }`}
          >
            {c.icon}
            <span>{c.label}</span>
            <span className="font-mono-num opacity-80">({c.total})</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(48);
            }}
            placeholder="Buscar pacote, poder, cabelo, máscara, rosto ou roupa..."
            className="w-full bg-[#090B11] border border-white/15 focus:border-amber-400 outline-none pl-8 pr-3 py-1.5 text-xs text-white"
          />
        </div>
        {cat === 'pacotes' && (
          <button
            type="button"
            onClick={() => {
              setOnlyPowers((p) => !p);
              setLimit(48);
            }}
            className={`px-3 py-1.5 text-xs font-extrabold uppercase border cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0 ${
              onlyPowers
                ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Com Poderes ({HERO_CHARACTERS.length})</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setOnlyOwned((p) => !p)}
          className={`px-3 py-1.5 text-xs font-extrabold uppercase border cursor-pointer whitespace-nowrap shrink-0 ${
            onlyOwned
              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
              : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
          }`}
        >
          {onlyOwned ? 'Só Desbloqueados' : 'Mostrar Todos'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pr-1">
        {renderPagedList()}
      </div>
    </div>
  );
};

type ShopKind =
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
  | 'emote';

interface ShopProps {
  vbucks: number;
  ownedIds: string[];
  onBuy: (itemId: string, price: number, kind: ShopKind) => void;
  onClaimBonus: () => void;
  bonusClaimed: boolean;
  onOpenCreateItem?: () => void;
}

export const LojaView: React.FC<ShopProps> = ({
  vbucks,
  ownedIds,
  onBuy,
  onClaimBonus,
  bonusClaimed,
  onOpenCreateItem,
}) => {
  const [shopCat, setShopCat] = useState<'all' | 'power' | ShopKind>('skin');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(48);

  const allShopItems = [
    ...SKINS.filter((s) => s.price > 0).map((s) => ({
      ...s,
      kind: 'skin' as const,
      hasPower: !!s.power,
      powerLabel: s.power ? `${s.power.name} (${s.power.category})` : undefined,
      description: s.power ? `Poder [H]: ${s.power.name} — ${s.power.description}` : s.description,
      preview: <VoxelItemPreview kind="skin" skin={s} />,
    })),
    ...HAIRS.filter((h) => h.price > 0).map((h) => ({
      ...h,
      kind: 'hair' as const,
      hasPower: false,
      powerLabel: undefined,
      preview: <VoxelItemPreview kind="hair" hair={h} />,
    })),
    ...MASKS.filter((m) => m.price > 0).map((m) => ({
      ...m,
      kind: 'mask' as const,
      hasPower: false,
      powerLabel: undefined,
      preview: <VoxelItemPreview kind="mask" mask={m} />,
    })),
    ...FACES.filter((f) => f.price > 0).map((f) => ({
      ...f,
      kind: 'face' as const,
      hasPower: false,
      powerLabel: undefined,
      preview: <VoxelItemPreview kind="face" face={f} />,
    })),
    ...SHIRTS.filter((s) => s.price > 0).map((s) => ({
      ...s,
      kind: 'shirt' as const,
      hasPower: false,
      powerLabel: undefined,
      preview: <VoxelItemPreview kind="shirt" shirt={s} />,
    })),
    ...PANTS.filter((p) => p.price > 0).map((p) => ({
      ...p,
      kind: 'pants' as const,
      hasPower: false,
      powerLabel: undefined,
      preview: <VoxelItemPreview kind="pants" pants={p} />,
    })),
    ...SHOES.filter((sh) => sh.price > 0).map((sh) => ({
      ...sh,
      kind: 'shoes' as const,
      hasPower: false,
      powerLabel: undefined,
      preview: <VoxelItemPreview kind="shoes" shoes={sh} />,
    })),
    ...FISTS.filter((f) => f.price > 0).map((f) => ({
      ...f,
      kind: 'fist' as const,
      hasPower: false,
      powerLabel: undefined,
      preview: <VoxelItemPreview kind="fist" fist={f} />,
    })),
    ...WEAPON_SKINS.filter((ws) => ws.price > 0).map((ws) => ({
      ...ws,
      kind: 'weaponSkin' as const,
      hasPower: false,
      powerLabel: undefined,
      preview: <VoxelItemPreview kind="weaponSkin" weaponSkin={ws} />,
    })),
    ...BACK_BLINGS.filter((b) => b.price > 0).map((b) => ({
      ...b,
      kind: 'backbling' as const,
      hasPower: false,
      powerLabel: undefined,
      preview: <VoxelItemPreview kind="backbling" backbling={b} />,
    })),
    ...GLIDERS.filter((g) => g.price > 0).map((g) => ({
      ...g,
      kind: 'glider' as const,
      hasPower: false,
      powerLabel: undefined,
      preview: <VoxelItemPreview kind="glider" glider={g} />,
    })),
    ...EMOTES.filter((e) => e.price > 0).map((e) => ({
      ...e,
      kind: 'emote' as const,
      hasPower: false,
      powerLabel: undefined,
      preview: <VoxelItemPreview kind="emote" />,
    })),
  ];

  const q = query.trim().toLowerCase();
  const filteredShop = allShopItems.filter((item) => {
    if (shopCat === 'power') {
      if (!item.hasPower) return false;
    } else if (shopCat !== 'all' && item.kind !== shopCat) {
      return false;
    }
    if (
      q &&
      !item.name.toLowerCase().includes(q) &&
      !(item.powerLabel && item.powerLabel.toLowerCase().includes(q))
    ) {
      return false;
    }
    return true;
  });
  const visibleItems = filteredShop.slice(0, limit);

  const shopTabs = [
    { id: 'skin' as const, label: 'Pacotes', count: SKINS.filter((s) => s.price > 0).length },
    { id: 'power' as const, label: 'Com Poderes', count: HERO_CHARACTERS.filter((s) => s.price > 0).length },
    { id: 'hair' as const, label: 'Cabelos', count: HAIRS.filter((h) => h.price > 0).length },
    { id: 'mask' as const, label: 'Máscaras', count: MASKS.filter((m) => m.price > 0).length },
    { id: 'face' as const, label: 'Rostos', count: FACES.filter((f) => f.price > 0).length },
    { id: 'shirt' as const, label: 'Camisas', count: SHIRTS.filter((s) => s.price > 0).length },
    { id: 'pants' as const, label: 'Calças', count: PANTS.filter((p) => p.price > 0).length },
    { id: 'shoes' as const, label: 'Tênis', count: SHOES.filter((sh) => sh.price > 0).length },
    { id: 'fist' as const, label: 'Punhos', count: FISTS.filter((f) => f.price > 0).length },
    { id: 'weaponSkin' as const, label: 'Armas', count: WEAPON_SKINS.filter((ws) => ws.price > 0).length },
    { id: 'backbling' as const, label: 'Mochilas', count: BACK_BLINGS.filter((b) => b.price > 0).length },
    { id: 'glider' as const, label: 'Asas-Delta', count: GLIDERS.filter((g) => g.price > 0).length },
    { id: 'emote' as const, label: 'Gestos', count: EMOTES.filter((e) => e.price > 0).length },
    { id: 'all' as const, label: 'Todos', count: allShopItems.length },
  ];

  return (
    <div className="w-full max-w-5xl h-[calc(100vh-140px)] bg-gradient-to-b from-[#11141E]/95 to-[#090B11]/95 border-2 border-amber-400/40 flex flex-col p-6 shadow-2xl pointer-events-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4 pb-3 border-b border-white/10">
        <div>
          <h2 className="font-display text-3xl font-extrabold italic uppercase text-white flex items-center gap-2.5">
            <ShoppingBag className="w-6 h-6 text-amber-400" />
            <span>Loja Free Fire</span>
          </h2>
          <p className="text-xs text-slate-400">
            {allShopItems.length} itens · 45 Personagens com Poderes, cabelos, máscaras, rostos, roupas, punhos e gestos
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenCreateItem && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                onOpenCreateItem();
              }}
              className="px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 cursor-pointer border bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 border-amber-100 hover:brightness-105 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>Criar Meu Item · {ITEM_CREATION_COST.toLocaleString('pt-BR')} Dimas</span>
            </button>
          )}
          <button
            onClick={() => {
              soundEngine.playChestOpen();
              onClaimBonus();
            }}
            disabled={bonusClaimed}
            className={`px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 cursor-pointer border whitespace-nowrap shrink-0 ${
              bonusClaimed
                ? 'bg-white/5 text-slate-400 border-white/10 cursor-default'
                : 'bg-gradient-to-r from-emerald-400 to-green-500 text-slate-950 border-emerald-200 hover:brightness-105'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>{bonusClaimed ? 'Bônus Diário Resgatado' : 'Resgatar +1.000 Moedas Grátis'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {shopTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                soundEngine.playUiClick();
                setShopCat(t.id);
                setLimit(48);
              }}
              className={`px-3 py-1.5 text-xs font-extrabold uppercase border cursor-pointer whitespace-nowrap shrink-0 ${
                shopCat === t.id
                  ? 'bg-amber-400 text-slate-950 border-white'
                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
              }`}
            >
              {t.label} <span className="font-mono-num opacity-80">({t.count})</span>
            </button>
          ))}
        </div>

        <div className="relative w-56">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(48);
            }}
            placeholder="Filtrar loja ou poder..."
            className="w-full bg-[#090B11] border border-white/15 focus:border-amber-400 outline-none pl-8 pr-3 py-1.5 text-xs text-white"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-1">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {visibleItems.map((item) => {
            const owned = ownedIds.includes(item.id);
            const canAfford = vbucks >= item.price;
            const r = RARITY_COLORS[item.rarity];
            return (
              <div
                key={item.id}
                className={`border-2 ${r.border} bg-gradient-to-b from-[#161B29] to-[#0D1018] flex flex-col justify-between p-3`}
              >
                <div>
                  <div className="h-1 w-full mb-2" style={{ backgroundColor: r.hex }} />
                  <div className={`h-28 w-full bg-gradient-to-br ${r.bg} flex items-center justify-center mb-3 relative`}>
                    {item.preview}
                    <span className="absolute bottom-1.5 left-2 text-[10px] font-extrabold uppercase tracking-wider bg-black/65 px-1.5 py-0.5 text-white">
                      {r.label}
                    </span>
                    {item.powerLabel && (
                      <span className="absolute top-1.5 right-1.5 max-w-[85%] truncate text-[9px] font-extrabold uppercase bg-cyan-400 text-slate-950 px-1.5 py-0.5 flex items-center gap-0.5">
                        <Zap className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">{item.powerLabel}</span>
                      </span>
                    )}
                  </div>
                  <div className="font-display text-xl font-extrabold uppercase text-white leading-tight truncate">
                    {item.name}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{item.description}</p>
                </div>

                <button
                  onClick={() => {
                    if (!owned && canAfford) {
                      soundEngine.playChestOpen();
                      onBuy(item.id, item.price, item.kind);
                    }
                  }}
                  disabled={owned || !canAfford}
                  className={`mt-4 w-full py-2 text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors ${
                    owned
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 cursor-default'
                      : canAfford
                      ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
                      : 'bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {owned ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Adquirido</span>
                    </>
                  ) : (
                    <>
                      <Coins className="w-3.5 h-3.5" />
                      <span className="font-mono-num">{item.price} Moedas</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {visibleItems.length < filteredShop.length && (
          <div className="flex justify-center py-4">
            <button
              type="button"
              onClick={() => setLimit((l) => l + 48)}
              className="px-6 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-lg font-extrabold italic uppercase cursor-pointer"
            >
              Carregar Mais ({filteredShop.length - visibleItems.length} restantes)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

interface PasseProps {
  totalXp: number;
  claimedTiers: number[];
  onClaimTier: (tier: number) => void;
}

export const PasseView: React.FC<PasseProps> = ({ totalXp, claimedTiers, onClaimTier }) => {
  const currentLevel = Math.floor(totalXp / 500) + 1;
  const xpProgressPct = ((totalXp % 500) / 500) * 100;

  return (
    <div className="w-full max-w-5xl h-[calc(100vh-140px)] bg-gradient-to-b from-[#0E1938]/95 to-[#081024]/95 border-2 border-sky-400/35 flex flex-col p-6 shadow-2xl pointer-events-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-white/10">
        <div>
          <h2 className="font-display text-3xl font-extrabold italic uppercase text-white">
            Passe Booyah · <span className="text-yellow-400">Temporada Zero</span>
          </h2>
          <p className="text-xs text-slate-400">
            Ganhe XP jogando em Bermuda ou Contra Squad 1v1 para desbloquear pacotes e punhos lendários
          </p>
        </div>
        <div className="text-right min-w-[180px]">
          <div className="flex items-center justify-between text-xs font-bold uppercase mb-1">
            <span className="text-sky-300">Nível {currentLevel}</span>
            <span className="font-mono-num text-yellow-400">{totalXp} XP</span>
          </div>
          <div className="h-2 w-full bg-slate-900 border border-white/10 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-sky-400 to-yellow-400" style={{ width: `${xpProgressPct}%` }} />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        {BATTLE_PASS_TIERS.map((t) => {
          const unlocked = totalXp >= t.xpRequired;
          const claimed = claimedTiers.includes(t.tier);
          const r = RARITY_COLORS[t.rarity];
          return (
            <div
              key={t.tier}
              className={`border-2 p-3 flex flex-col justify-between ${
                unlocked ? `${r.border} bg-[#12204A]` : 'border-white/10 bg-[#0B142E]/70 opacity-70'
              }`}
            >
              <div>
                <div className="flex items-center justify-between text-xs font-mono-num mb-2">
                  <span className="font-extrabold text-yellow-400">NÍVEL {t.tier}</span>
                  <span className="text-slate-400">{t.xpRequired} XP</span>
                </div>
                <div className={`h-20 w-full bg-gradient-to-br ${r.bg} flex items-center justify-center mb-2`}>
                  <span className="font-display text-sm font-extrabold uppercase text-white text-center px-2 drop-shadow">
                    {t.rewardName}
                  </span>
                </div>
                <div className="text-[10px] uppercase font-extrabold" style={{ color: r.hex }}>
                  {r.label}
                </div>
              </div>

              <button
                onClick={() => {
                  if (unlocked && !claimed) {
                    soundEngine.playChestOpen();
                    onClaimTier(t.tier);
                  }
                }}
                disabled={!unlocked || claimed}
                className={`mt-3 w-full py-1.5 text-xs font-extrabold uppercase ${
                  claimed
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                    : unlocked
                    ? 'bg-yellow-400 text-slate-950 hover:bg-yellow-300 cursor-pointer'
                    : 'bg-white/5 text-slate-500'
                }`}
              >
                {claimed ? 'Resgatado' : unlocked ? 'Resgatar' : 'Bloqueado'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const CarreiraView: React.FC<{ stats: CareerStats }> = ({ stats }) => {
  const kpis = [
    { label: 'Booyah!', value: stats.wins, accent: 'text-yellow-400', border: 'border-yellow-400/40' },
    { label: 'Coroas da Vitória', value: stats.crowns || 0, accent: 'text-amber-300', border: 'border-amber-400/40' },
    { label: 'Eliminações', value: stats.eliminations, accent: 'text-sky-400', border: 'border-sky-400/40' },
    { label: 'Partidas Jogadas', value: stats.matchesPlayed, accent: 'text-white', border: 'border-white/20' },
    { label: 'Top 10', value: stats.top10, accent: 'text-emerald-400', border: 'border-emerald-400/40' },
    { label: 'Dano Total', value: stats.damageDealt, accent: 'text-orange-400', border: 'border-orange-400/40' },
    { label: 'Gelo / Estruturas', value: stats.structuresBuilt, accent: 'text-purple-400', border: 'border-purple-400/40' },
  ];

  return (
    <div className="w-full max-w-5xl h-[calc(100vh-140px)] bg-gradient-to-b from-[#0E1938]/95 to-[#081024]/95 border-2 border-sky-400/35 flex flex-col p-6 shadow-2xl pointer-events-auto">
      <div className="flex items-center gap-3 mb-5 pb-4 border-b border-white/10">
        <Trophy className="w-6 h-6 text-yellow-400" />
        <div>
          <h2 className="font-display text-3xl font-extrabold italic uppercase text-white">
            Patente & Carreira
          </h2>
          <p className="text-xs text-slate-400">Histórico completo da Temporada Zero</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
        {kpis.map((k) => (
          <div key={k.label} className={`bg-[#0F1B3D] border ${k.border} p-4`}>
            <div className={`font-mono-num text-3xl font-extrabold ${k.accent}`}>{k.value}</div>
            <div className="text-xs text-slate-400 mt-1">{k.label}</div>
          </div>
        ))}
      </div>

      <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300 mb-2">
        Últimas Partidas
      </h3>
      <div className="flex-1 overflow-y-auto border border-white/10 bg-[#081024]">
        {stats.history.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-400 p-8">
            Nenhuma partida registrada ainda. Clique em COMEÇAR para entrar na partida!
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Modo</th>
                <th className="px-4 py-2.5">Colocação</th>
                <th className="px-4 py-2.5">Eliminações</th>
                <th className="px-4 py-2.5">Dano</th>
                <th className="px-4 py-2.5">Horário</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono-num">
              {stats.history.map((h) => (
                <tr key={h.id} className="hover:bg-white/5">
                  <td className="px-4 py-2.5 font-sans font-semibold text-white">{h.mode}</td>
                  <td className={`px-4 py-2.5 font-bold ${h.placement === 1 ? 'text-yellow-400' : 'text-slate-200'}`}>
                    #{h.placement}
                  </td>
                  <td className="px-4 py-2.5 text-sky-300">{h.elims}</td>
                  <td className="px-4 py-2.5 text-slate-300">{h.damage}</td>
                  <td className="px-4 py-2.5 text-slate-400 text-xs">{h.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
