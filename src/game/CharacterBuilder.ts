import * as THREE from 'three';
import {
  BACK_BLINGS,
  FACES,
  FISTS,
  GLIDERS,
  HAIRS,
  MASKS,
  PANTS,
  SHIRTS,
  SHOES,
  SKINS,
  WEAPON_SKINS,
} from '../data/catalog';
import {
  EmoteAnimId,
  FaceItem,
  FistItem,
  HairItem,
  Loadout,
  MaskItem,
  PantsItem,
  ShirtItem,
  ShoesItem,
  SkinItem,
  WeaponSkinItem,
  WeaponType,
} from '../types/game';
import { createPixelArtTexture, createVoxelMaterial } from './ThreeUtils';

export type HeldItemKind = WeaponType | 'blueprint';

export interface FistAnimNode {
  mesh: THREE.Object3D;
  baseY: number;
  baseScale: number;
  orbitRadius: number;
  speed: number;
  phase: number;
}

export interface CharacterRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  handItemGroup: THREE.Group;
  leftHandItemGroup: THREE.Group;
  gliderGroup: THREE.Group;
  contrailGroup: THREE.Group;
  emoteFlagGroup: THREE.Group;
  emoteFlagCloth: THREE.Mesh;
  muzzleFlash: THREE.Mesh;
  fistAnimNodes: FistAnimNode[];
  heldKind: HeldItemKind;
  recoilOffset: number;
  shootPulse: number;
  buildPulse: number;
  dispose: () => void;
}

export function createBooyahFlagMesh(): {
  group: THREE.Group;
  clothMesh: THREE.Mesh;
  dispose: () => void;
} {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(o: T): T => {
    disposables.push(o);
    return o;
  };

  const group = new THREE.Group();

  // Golden base plate & pole
  const baseMat = track(
    new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      roughness: 0.28,
      metalness: 0.78,
    })
  );
  const baseRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.25, 0.06, 12)), baseMat);
  baseRing.position.y = 0.03;
  group.add(baseRing);

  const poleMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FDE047',
      roughness: 0.25,
      metalness: 0.82,
    })
  );
  const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.042, 2.25, 10)), poleMat);
  pole.position.y = 1.125;
  pole.castShadow = true;
  group.add(pole);

  // Spearhead finial
  const tip = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.085, 0.24, 6)),
    track(
      new THREE.MeshStandardMaterial({
        color: '#FEF08A',
        emissive: '#F59E0B',
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.88,
      })
    )
  );
  tip.position.y = 2.34;
  group.add(tip);

  // BOOYAH! Banner CanvasTexture (256x128)
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 128);
    grad.addColorStop(0, '#991B1B');
    grad.addColorStop(0.5, '#DC2626');
    grad.addColorStop(1, '#EA580C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    // Gold border & trim stripes
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(0, 14, 256, 5);
    ctx.fillRect(0, 109, 256, 5);

    // Crown motif top-center
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(106, 40);
    ctx.lineTo(112, 23);
    ctx.lineTo(122, 33);
    ctx.lineTo(128, 20);
    ctx.lineTo(134, 33);
    ctx.lineTo(144, 23);
    ctx.lineTo(150, 40);
    ctx.closePath();
    ctx.fill();

    // Bold BOOYAH! text
    ctx.font = '900 44px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#450A0A';
    ctx.strokeText('BOOYAH!', 128, 76);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('BOOYAH!', 128, 76);
  }

  const flagTex = track(new THREE.CanvasTexture(canvas));
  flagTex.colorSpace = THREE.SRGBColorSpace;
  flagTex.needsUpdate = true;

  const clothGeo = track(new THREE.BoxGeometry(1.18, 0.62, 0.035));
  clothGeo.translate(0.59, 0, 0); // Pivot cleanly at flagpole edge
  const clothMat = track(
    new THREE.MeshStandardMaterial({
      map: flagTex,
      emissive: '#B91C1C',
      emissiveIntensity: 0.18,
      roughness: 0.55,
      metalness: 0.12,
    })
  );
  const clothMesh = new THREE.Mesh(clothGeo, clothMat);
  clothMesh.position.set(0.03, 1.88, 0);
  clothMesh.castShadow = true;
  group.add(clothMesh);

  return {
    group,
    clothMesh,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

// Subtle clean pixel shading for crisp voxel characters
function drawPixelShading(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseColor: string,
  seedOffset = 1
) {
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hash = ((x * 73 + y * 137 + seedOffset * 31) & 15) / 15;
      if (hash < 0.18) {
        ctx.fillStyle = 'rgba(0,0,0,0.06)';
        ctx.fillRect(x, y, 1, 1);
      } else if (hash > 0.84) {
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

function createMinecraftFaceTex(
  skin: SkinItem,
  faceItem?: FaceItem,
  hairItem?: HairItem
): THREE.CanvasTexture {
  return createPixelArtTexture(8, 8, (ctx) => {
    const px = (x: number, y: number, col: string, w = 1, h = 1) => {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, w, h);
    };

    const hasCustomFace = !!faceItem && faceItem.style !== 'skin_default';
    const hasCustomHair = !!hairItem && hairItem.style !== 'skin_default';

    if (!hasCustomFace && skin.headStyle === 'banana_peel') {
      drawPixelShading(ctx, 8, 8, '#FACC15', 7);
      px(0, 0, '#EAB308', 8, 1);
      px(1, 3, '#0F172A', 1, 1);
      px(5, 3, '#0F172A', 1, 1);
      px(2, 5, '#78350F', 3, 1);
      px(3, 6, '#92400E', 1, 1);
      return;
    }

    if (!hasCustomFace && (skin.headStyle === 'visor_omega' || skin.headStyle === 'helmet_knight')) {
      drawPixelShading(ctx, 8, 8, skin.primaryColor, 3);
      px(0, 0, skin.secondaryColor, 8, 2);
      px(1, 3, skin.accentColor, 6, 1);
      px(2, 3, '#FFFFFF', 1, 1);
      px(5, 3, '#FFFFFF', 1, 1);
      px(2, 5, '#0F172A', 4, 2);
      px(3, 6, skin.secondaryColor, 2, 1);
      return;
    }

    const baseSkinTone = faceItem?.skinToneOverride || skin.skinTone;
    drawPixelShading(ctx, 8, 8, baseSkinTone, 5);
    const hairCol = hasCustomHair
      ? hairItem!.primaryColor
      : skin.headStyle === 'hood_neon'
      ? skin.secondaryColor
      : '#3B2818';
    px(0, 0, hairCol, 8, 2);
    px(0, 2, hairCol, 1, 1);
    px(7, 2, hairCol, 1, 1);

    const iris = hasCustomFace
      ? faceItem!.eyeColor
      : skin.headStyle === 'hood_neon'
      ? '#22D3EE'
      : '#2563EB';

    if (faceItem?.style === 'robotic') {
      drawPixelShading(ctx, 8, 8, faceItem.skinToneOverride || '#94A3B8', 9);
      px(0, 0, '#334155', 8, 2);
      px(1, 3, '#0F172A', 6, 1);
      px(2, 3, faceItem.eyeColor, 1, 1);
      px(5, 3, faceItem.eyeColor, 1, 1);
      px(2, 5, '#334155', 4, 2);
      px(3, 6, faceItem.accentColor, 2, 1);
      return;
    }

    if (faceItem?.style === 'sunglasses') {
      px(1, 3, '#0F172A', 2, 1);
      px(3, 3, faceItem.accentColor, 2, 1);
      px(5, 3, '#0F172A', 2, 1);
    } else if (faceItem?.style === 'eyepatch') {
      px(1, 3, '#FFFFFF', 1, 1);
      px(2, 3, iris, 1, 1);
      px(4, 2, faceItem.accentColor, 3, 2);
      px(4, 1, faceItem.accentColor, 1, 1);
      px(7, 2, faceItem.accentColor, 1, 1);
    } else {
      px(1, 3, '#FFFFFF', 1, 1);
      px(2, 3, iris, 1, 1);
      px(5, 3, iris, 1, 1);
      px(6, 3, '#FFFFFF', 1, 1);
    }

    if (faceItem?.style === 'scar') {
      px(5, 1, faceItem.accentColor, 1, 5);
    }
    if (faceItem?.style === 'fierce') {
      px(1, 2, '#1E293B', 2, 1);
      px(5, 2, '#1E293B', 2, 1);
      px(2, 5, '#7C2D12', 4, 1);
      px(3, 6, '#FFFFFF', 2, 1);
    } else {
      px(3, 4, 'rgba(110, 55, 25, 0.22)', 2, 1);
      px(2, 5, '#5C3A21', 4, 1);
      px(3, 6, '#9A3412', 2, 1);
    }
  });
}

function createMinecraftHeadBackSideTex(
  skin: SkinItem,
  isTop = false,
  hairItem?: HairItem
): THREE.CanvasTexture {
  return createPixelArtTexture(8, 8, (ctx) => {
    const hasCustomHair = !!hairItem && hairItem.style !== 'skin_default';
    const base = hasCustomHair
      ? hairItem!.primaryColor
      : skin.headStyle === 'banana_peel'
      ? '#FACC15'
      : skin.headStyle === 'helmet_knight' || skin.headStyle === 'visor_omega'
      ? skin.primaryColor
      : skin.headStyle === 'hood_neon'
      ? skin.secondaryColor
      : '#3B2818';
    drawPixelShading(ctx, 8, 8, base, isTop ? 11 : 17);

    if (
      !isTop &&
      (hasCustomHair ||
        (skin.headStyle !== 'banana_peel' &&
          skin.headStyle !== 'hood_neon' &&
          skin.headStyle !== 'helmet_knight' &&
          skin.headStyle !== 'visor_omega'))
    ) {
      ctx.fillStyle = skin.skinTone;
      ctx.fillRect(0, 5, 8, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(2, 4, 4, 1);
    }
    if (!hasCustomHair && (skin.headStyle === 'helmet_knight' || skin.headStyle === 'visor_omega')) {
      ctx.fillStyle = skin.accentColor;
      ctx.fillRect(3, 1, 2, 6);
    }
  });
}

interface ResolvedGarments {
  shirtPrimary: string;
  shirtSecondary: string;
  shirtAccent: string;
  shirtStyle: ShirtItem['style'];
  pantsPrimary: string;
  pantsSecondary: string;
  pantsAccent: string;
  pantsStyle: PantsItem['style'];
  isAngelical: boolean;
  shoesPrimary: string;
  shoesSecondary: string;
  shoesAccent: string;
  shoesStyle: ShoesItem['style'];
  metalness: number;
}

function resolveOutfitGarments(skin: SkinItem, loadout: Loadout): ResolvedGarments {
  if (loadout.outfitMode === 'custom') {
    const shirt = SHIRTS.find((s) => s.id === loadout.shirtId) || SHIRTS[0];
    const pants = PANTS.find((p) => p.id === loadout.pantsId) || PANTS[0];
    const shoes = SHOES.find((sh) => sh.id === loadout.shoesId) || SHOES[0];
    return {
      shirtPrimary: shirt.primaryColor,
      shirtSecondary: shirt.secondaryColor,
      shirtAccent: shirt.accentColor,
      shirtStyle: shirt.style,
      pantsPrimary: pants.primaryColor,
      pantsSecondary: pants.secondaryColor,
      pantsAccent: pants.accentColor,
      pantsStyle: pants.style,
      isAngelical: pants.id.includes('angelical') || pants.name.toLowerCase().includes('angelical'),
      shoesPrimary: shoes.primaryColor,
      shoesSecondary: shoes.secondaryColor,
      shoesAccent: shoes.accentColor,
      shoesStyle: shoes.style,
      metalness: shirt.style === 'vest' ? 0.45 : 0.18,
    };
  }
  return {
    shirtPrimary: skin.primaryColor,
    shirtSecondary: skin.secondaryColor,
    shirtAccent: skin.accentColor,
    shirtStyle: 'tactical',
    pantsPrimary: skin.secondaryColor,
    pantsSecondary: skin.primaryColor,
    pantsAccent: skin.accentColor,
    pantsStyle: 'tactical',
    isAngelical: false,
    shoesPrimary: '#1E293B',
    shoesSecondary: '#020617',
    shoesAccent: skin.accentColor,
    shoesStyle: 'boot',
    metalness: skin.metalness,
  };
}

function createMinecraftTorsoTex(
  skin: SkinItem,
  garments: ResolvedGarments,
  side: 'front' | 'back' | 'side'
): THREE.CanvasTexture {
  const w = side === 'side' ? 4 : 8;
  return createPixelArtTexture(w, 12, (ctx) => {
    drawPixelShading(ctx, w, 12, garments.shirtPrimary, side === 'front' ? 21 : 29);

    if (side === 'front') {
      if (garments.shirtStyle === 'jacket' || garments.shirtStyle === 'hoodie') {
        ctx.fillStyle = garments.shirtSecondary;
        ctx.fillRect(0, 1, 2, 9);
        ctx.fillRect(6, 1, 2, 9);
        ctx.fillStyle = garments.shirtAccent;
        ctx.fillRect(3, 1, 2, 7);
      } else if (garments.shirtStyle === 'jersey') {
        ctx.fillStyle = garments.shirtSecondary;
        ctx.fillRect(0, 0, 8, 2);
        ctx.fillStyle = garments.shirtAccent;
        ctx.fillRect(2, 3, 4, 4);
      } else if (garments.shirtStyle === 'street') {
        ctx.fillStyle = skin.headStyle === 'banana_peel' ? '#FACC15' : skin.skinTone;
        ctx.fillRect(2, 0, 4, 2);
        ctx.fillStyle = garments.shirtAccent;
        ctx.fillRect(2, 4, 4, 2);
      } else {
        ctx.fillStyle = garments.shirtSecondary;
        ctx.fillRect(1, 1, 6, 6);
        ctx.fillStyle = garments.shirtAccent;
        ctx.fillRect(3, 2, 2, 3);
      }
      ctx.fillStyle = skin.headStyle === 'banana_peel' ? '#FACC15' : skin.skinTone;
      ctx.fillRect(3, 0, 2, 1);
      // Belt
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 9, 8, 2);
      ctx.fillStyle = garments.shirtAccent;
      ctx.fillRect(3, 9, 2, 2);
    } else if (side === 'back') {
      ctx.fillStyle = garments.shirtSecondary;
      ctx.fillRect(2, 1, 4, 7);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 9, 8, 2);
      ctx.fillStyle = garments.shirtAccent;
      ctx.fillRect(3, 2, 2, 3);
    } else {
      ctx.fillStyle = garments.shirtSecondary;
      ctx.fillRect(1, 2, 2, 5);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 9, 4, 2);
    }
  });
}

function createMinecraftArmTex(skin: SkinItem, garments: ResolvedGarments): THREE.CanvasTexture {
  return createPixelArtTexture(4, 12, (ctx) => {
    const isShortSleeve = garments.shirtStyle === 'street' || garments.shirtStyle === 'jersey';
    if (isShortSleeve) {
      drawPixelShading(ctx, 4, 4, garments.shirtPrimary, 37);
      ctx.fillStyle = garments.shirtAccent;
      ctx.fillRect(0, 3, 4, 1);
      ctx.fillStyle = skin.skinTone;
      ctx.fillRect(0, 4, 4, 8);
    } else {
      drawPixelShading(ctx, 4, 7, garments.shirtPrimary, 37);
      ctx.fillStyle = garments.shirtSecondary;
      ctx.fillRect(0, 6, 4, 1);
      const handCol =
        skin.headStyle === 'visor_omega' || skin.headStyle === 'helmet_knight'
          ? garments.shirtSecondary
          : skin.skinTone;
      ctx.fillStyle = handCol;
      ctx.fillRect(0, 7, 4, 5);
    }
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 9, 4, 2);
    ctx.fillStyle = garments.shirtAccent;
    ctx.fillRect(1, 9, 2, 1);
  });
}

function createMinecraftLegTex(skin: SkinItem, garments: ResolvedGarments): THREE.CanvasTexture {
  if (garments.isAngelical) {
    return createPixelArtTexture(8, 24, (ctx) => {
      drawPixelShading(ctx, 8, 18, garments.pantsPrimary, 53);
      // Waistband belt
      ctx.fillStyle = garments.pantsSecondary;
      ctx.fillRect(0, 0, 8, 2);
      ctx.fillStyle = garments.pantsAccent;
      ctx.fillRect(3, 0, 2, 2);
      // Iconic Angelical wing feathers on thighs & shins
      ctx.fillStyle = garments.pantsAccent;
      ctx.fillRect(0, 4, 5, 2);
      ctx.fillRect(3, 6, 4, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(1, 5, 3, 1);
      ctx.fillRect(0, 9, 6, 2);
      ctx.fillStyle = garments.pantsAccent;
      ctx.fillRect(2, 11, 5, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(1, 13, 4, 1);
      ctx.fillStyle = garments.pantsAccent;
      ctx.fillRect(3, 15, 3, 2);
      // Shoes section (bottom 6 rows)
      ctx.fillStyle = garments.shoesPrimary;
      ctx.fillRect(0, 18, 8, 4);
      ctx.fillStyle = garments.shoesAccent;
      ctx.fillRect(2, 18, 4, 2);
      ctx.fillStyle = garments.shoesSecondary;
      ctx.fillRect(0, 22, 8, 2);
    });
  }
  return createPixelArtTexture(4, 12, (ctx) => {
    if (garments.pantsStyle === 'shorts') {
      drawPixelShading(ctx, 4, 5, garments.pantsPrimary, 53);
      ctx.fillStyle = garments.pantsAccent;
      ctx.fillRect(0, 4, 4, 1);
      ctx.fillStyle = skin.skinTone;
      ctx.fillRect(0, 5, 4, 4);
    } else {
      drawPixelShading(ctx, 4, 9, garments.pantsPrimary, 53);
      ctx.fillStyle = garments.pantsSecondary;
      ctx.fillRect(0, 2, 1, 6);
      ctx.fillStyle = garments.pantsAccent;
      if (garments.pantsStyle === 'joggers' || garments.pantsStyle === 'cyber') {
        ctx.fillRect(0, 3, 1, 5);
        ctx.fillRect(3, 3, 1, 5);
      } else {
        ctx.fillRect(1, 4, 2, 2);
      }
    }
    // Shoes section (bottom 3 rows)
    ctx.fillStyle = garments.shoesPrimary;
    ctx.fillRect(0, 9, 4, 2);
    ctx.fillStyle = garments.shoesAccent;
    ctx.fillRect(1, 9, 2, 1);
    ctx.fillStyle = garments.shoesSecondary;
    ctx.fillRect(0, 11, 4, 1);
  });
}

function createCleanPropTex(baseColor: string, accentColor: string, seed = 61): THREE.CanvasTexture {
  return createPixelArtTexture(8, 8, (ctx) => {
    drawPixelShading(ctx, 8, 8, baseColor, seed);
    ctx.fillStyle = accentColor;
    ctx.fillRect(1, 1, 6, 1);
    ctx.fillRect(3, 3, 2, 2);
  });
}

function createBlueprintMapTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Rich Fortnite-style cyan blueprint paper
  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#0284C7');
  grad.addColorStop(0.5, '#0369A1');
  grad.addColorStop(1, '#075985');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Drafting grid
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }

  // White/cyan isometric architectural blueprint drawing
  ctx.strokeStyle = '#E0F2FE';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(8, 8, 112, 112);

  // Isometric wall + ramp schematic
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(24, 28, 38, 42);
  ctx.beginPath();
  ctx.moveTo(24, 70);
  ctx.lineTo(62, 28);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(72, 86);
  ctx.lineTo(106, 42);
  ctx.lineTo(106, 86);
  ctx.closePath();
  ctx.stroke();

  // Golden drafting corner marks
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(12, 12, 8, 8);
  ctx.fillRect(108, 108, 8, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

let cachedBlueprintMapTex: THREE.CanvasTexture | null = null;
function getBlueprintMapTexture(): THREE.CanvasTexture {
  if (!cachedBlueprintMapTex) {
    cachedBlueprintMapTex = createBlueprintMapTexture();
  }
  return cachedBlueprintMapTex;
}

export function buildCharacterRig(loadout: Loadout, showFist = true): CharacterRig {
  const skin = SKINS.find((s) => s.id === loadout.skinId) || SKINS[0];
  const garments = resolveOutfitGarments(skin, loadout);
  const backBling = BACK_BLINGS.find((b) => b.id === loadout.backBlingId) || BACK_BLINGS[0];
  const fistId = loadout.fistId || loadout.pickaxeId || 'punho_padrao';
  const fist = FISTS.find((f) => f.id === fistId) || FISTS[0];
  const hairItem = HAIRS.find((h) => h.id === loadout.hairId) || HAIRS[0];
  const maskItem = MASKS.find((m) => m.id === loadout.maskId) || MASKS[0];
  const faceItem = FACES.find((f) => f.id === loadout.faceId) || FACES[0];

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };
  const fistAnimNodes: FistAnimNode[] = [];

  const faceTex = track(createMinecraftFaceTex(skin, faceItem, hairItem));
  const headBackTex = track(createMinecraftHeadBackSideTex(skin, false, hairItem));
  const headTopTex = track(createMinecraftHeadBackSideTex(skin, true, hairItem));
  const torsoFrontTex = track(createMinecraftTorsoTex(skin, garments, 'front'));
  const torsoBackTex = track(createMinecraftTorsoTex(skin, garments, 'back'));
  const torsoSideTex = track(createMinecraftTorsoTex(skin, garments, 'side'));
  const armTex = track(createMinecraftArmTex(skin, garments));
  const legTex = track(createMinecraftLegTex(skin, garments));
  const hatTex = track(createCleanPropTex(skin.secondaryColor, skin.accentColor, 71));
  const accentTex = track(createCleanPropTex(garments.shirtAccent, '#FFFFFF', 83));

  const matFace = track(createVoxelMaterial({ map: faceTex, roughness: 0.72 }));
  const matHeadSide = track(createVoxelMaterial({ map: headBackTex, roughness: 0.76 }));
  const matHeadTop = track(createVoxelMaterial({ map: headTopTex, roughness: 0.76 }));

  const matTorsoFront = track(
    createVoxelMaterial({ map: torsoFrontTex, roughness: 0.68, metalness: garments.metalness * 0.35 })
  );
  const matTorsoBack = track(
    createVoxelMaterial({ map: torsoBackTex, roughness: 0.68, metalness: garments.metalness * 0.35 })
  );
  const matTorsoSide = track(
    createVoxelMaterial({ map: torsoSideTex, roughness: 0.72, metalness: garments.metalness * 0.3 })
  );

  const matArm = track(createVoxelMaterial({ map: armTex, roughness: 0.72 }));
  const matLeg = track(createVoxelMaterial({ map: legTex, roughness: 0.76 }));
  const matHat = track(createVoxelMaterial({ map: hatTex, roughness: 0.7 }));
  const matAccent = track(
    createVoxelMaterial({
      map: accentTex,
      emissive: garments.shirtAccent,
      emissiveIntensity: 0.24,
      roughness: 0.45,
      metalness: 0.42,
    })
  );

  const matShoeUpper = track(
    new THREE.MeshStandardMaterial({ color: garments.shoesPrimary, roughness: 0.55, metalness: 0.15 })
  );
  const matShoeSole = track(
    new THREE.MeshStandardMaterial({
      color: garments.shoesSecondary,
      emissive: garments.shoesStyle === 'cyber' ? garments.shoesAccent : '#000000',
      emissiveIntensity: garments.shoesStyle === 'cyber' ? 0.55 : 0,
      roughness: 0.65,
    })
  );
  const matShoeAccent = track(
    new THREE.MeshStandardMaterial({
      color: garments.shoesAccent,
      emissive: garments.shoesAccent,
      emissiveIntensity: 0.25,
      roughness: 0.4,
    })
  );

  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.74;
  root.add(hips);

  const makeBlockyLeg = (xOffset: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOffset, 0, 0);

    const legBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.23, 0.74, 0.23)), matLeg);
    legBox.position.y = -0.37;
    legBox.castShadow = true;
    legBox.receiveShadow = true;
    legGroup.add(legBox);

    // 3D Sneaker / Boot toe box & sole cap
    const shoeUpperH = garments.shoesStyle === 'boot' || garments.shoesStyle === 'high_top' ? 0.19 : 0.13;
    const shoeUpper = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, shoeUpperH, 0.29)), matShoeUpper);
    shoeUpper.position.set(0, -0.74 + shoeUpperH * 0.5 + 0.03, 0.028);
    shoeUpper.castShadow = true;
    legGroup.add(shoeUpper);

    const shoeSole = new THREE.Mesh(track(new THREE.BoxGeometry(0.255, 0.04, 0.305)), matShoeSole);
    shoeSole.position.set(0, -0.72, 0.03);
    legGroup.add(shoeSole);

    const shoeStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.03, 0.12)), matShoeAccent);
    shoeStripe.position.set(0, -0.66, 0.04);
    legGroup.add(shoeStripe);

    return legGroup;
  };

  const leftLeg = makeBlockyLeg(-0.12);
  const rightLeg = makeBlockyLeg(0.12);
  hips.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.y = 0;
  hips.add(torso);

  const chestMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.48, 0.72, 0.26)),
    [matTorsoSide, matTorsoSide, matTorsoSide, matTorsoSide, matTorsoFront, matTorsoBack]
  );
  chestMesh.position.y = 0.36;
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torso.add(chestMesh);

  // Back Bling
  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0.4, -0.2);
  const bbMainTex = track(createCleanPropTex(backBling.primaryColor, backBling.accentColor, 97));
  const bbAccentTex = track(createCleanPropTex(backBling.accentColor, '#FFFFFF', 103));
  const matBbMain = track(createVoxelMaterial({ map: bbMainTex, roughness: 0.65, metalness: 0.2 }));
  const matBbAccent = track(
    createVoxelMaterial({
      map: bbAccentTex,
      emissive: backBling.accentColor,
      emissiveIntensity: 0.4,
      roughness: 0.45,
    })
  );

  if (backBling.shape === 'wings') {
    for (const dir of [-1, 1]) {
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.18, 0.08)), matBbMain);
      wing.position.set(dir * 0.28, 0.1, 0);
      wing.rotation.z = dir * 0.35;
      backGroup.add(wing);
      const tip = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.08, 0.09)), matBbAccent);
      tip.position.set(dir * 0.34, 0.02, 0);
      tip.rotation.z = dir * 0.25;
      backGroup.add(tip);
    }
  } else if (backBling.shape === 'shield') {
    const shield = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.48, 0.09)), matBbMain);
    backGroup.add(shield);
    const cross = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.24, 0.11)), matBbAccent);
    backGroup.add(cross);
  } else if (backBling.shape === 'reactor') {
    const box = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.32, 0.14)), matBbMain);
    backGroup.add(box);
    const core = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.16, 0.17)), matBbAccent);
    backGroup.add(core);
  } else {
    const pack = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.44, 0.16)), matBbMain);
    backGroup.add(pack);
    const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.1, 0.18)), matBbAccent);
    buckle.position.y = 0.08;
    backGroup.add(buckle);
  }
  torso.add(backGroup);

  // Cubic Head
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0);
  torso.add(head);

  const headCube = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.46, 0.46, 0.46)),
    [matHeadSide, matHeadSide, matHeadTop, matHeadSide, matFace, matHeadSide]
  );
  headCube.position.y = 0.23;
  headCube.castShadow = true;
  headCube.receiveShadow = true;
  head.add(headCube);

  const hasCustomHair = hairItem.style !== 'skin_default';
  if (!hasCustomHair) {
    if (skin.headStyle === 'helmet_knight') {
      const rim = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 0.14, 0.5)), matHat);
      rim.position.y = 0.44;
      head.add(rim);
      const crest = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.16, 0.44)), matAccent);
      crest.position.y = 0.54;
      head.add(crest);
    } else if (skin.headStyle === 'banana_peel') {
      const stemTex = track(createCleanPropTex('#EAB308', '#854D0E', 109));
      const matStem = track(createVoxelMaterial({ map: stemTex, roughness: 0.75 }));
      const topStem = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.26, 0.22)), matStem);
      topStem.position.y = 0.58;
      head.add(topStem);
      const tip = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.12, 0.1)), matHat);
      tip.position.y = 0.74;
      head.add(tip);
    } else if (skin.headStyle === 'ushanka_arctic') {
      const hat = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.18, 0.52)), matHat);
      hat.position.y = 0.42;
      head.add(hat);
      const goggles = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.12, 0.12)), matAccent);
      goggles.position.set(0, 0.36, 0.22);
      head.add(goggles);
    } else if (skin.headStyle === 'hood_neon') {
      const hood = new THREE.Mesh(track(new THREE.BoxGeometry(0.51, 0.5, 0.44)), matHat);
      hood.position.set(0, 0.24, -0.04);
      head.add(hood);
    } else if (skin.headStyle === 'visor_omega') {
      const visor = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.14, 0.1)), matAccent);
      visor.position.set(0, 0.26, 0.22);
      head.add(visor);
    }
  } else {
    // 3D Custom Hair Meshes
    const matHairMain = track(
      new THREE.MeshStandardMaterial({ color: hairItem.primaryColor, roughness: 0.65, metalness: 0.15 })
    );
    const matHairAcc = track(
      new THREE.MeshStandardMaterial({
        color: hairItem.accentColor,
        emissive: hairItem.accentColor,
        emissiveIntensity: 0.22,
        roughness: 0.45,
      })
    );
    const hairCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.49, 0.12, 0.49)), matHairMain);
    hairCap.position.y = 0.45;
    hairCap.castShadow = true;
    head.add(hairCap);

    if (hairItem.style === 'spiky') {
      for (let i = 0; i < 6; i++) {
        const spike = new THREE.Mesh(
          track(new THREE.ConeGeometry(0.09, 0.24, 4)),
          i % 2 === 0 ? matHairMain : matHairAcc
        );
        spike.position.set(((i % 3) - 1) * 0.15, 0.56 + (i % 2) * 0.04, i < 3 ? 0.1 : -0.1);
        spike.rotation.x = i < 3 ? 0.35 : -0.35;
        spike.rotation.z = ((i % 3) - 1) * -0.28;
        head.add(spike);
      }
    } else if (hairItem.style === 'mohawk') {
      const ridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.24, 0.52)), matHairMain);
      ridge.position.set(0, 0.58, 0);
      head.add(ridge);
      const ridgeTip = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.08, 0.48)), matHairAcc);
      ridgeTip.position.set(0, 0.71, 0);
      head.add(ridgeTip);
    } else if (hairItem.style === 'afro') {
      const crown = new THREE.Mesh(track(new THREE.BoxGeometry(0.64, 0.36, 0.6)), matHairMain);
      crown.position.set(0, 0.56, -0.03);
      crown.castShadow = true;
      head.add(crown);
      const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.06, 0.52)), matHairAcc);
      band.position.set(0, 0.42, 0);
      head.add(band);
    } else if (hairItem.style === 'long') {
      const backCurtain = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.56, 0.14)), matHairMain);
      backCurtain.position.set(0, 0.18, -0.24);
      head.add(backCurtain);
      for (const sx of [-0.25, 0.25]) {
        const sideLock = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.46, 0.16)), matHairAcc);
        sideLock.position.set(sx, 0.22, 0.05);
        head.add(sideLock);
      }
    } else if (hairItem.style === 'ponytail') {
      const tie = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.1, 0.14)), matHairAcc);
      tie.position.set(0, 0.44, -0.24);
      head.add(tie);
      const tail = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.44, 0.14)), matHairMain);
      tail.position.set(0, 0.24, -0.32);
      tail.rotation.x = 0.28;
      head.add(tail);
    } else if (hairItem.style === 'samurai') {
      const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.49, 0.07, 0.49)), matHairAcc);
      band.position.set(0, 0.37, 0);
      head.add(band);
      const bun = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.12, 0.2, 8)), matHairMain);
      bun.position.set(0, 0.57, -0.08);
      head.add(bun);
    } else if (hairItem.style === 'dreads') {
      for (let i = -2; i <= 2; i++) {
        const strand = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.48, 0.09)), matHairMain);
        strand.position.set(i * 0.11, 0.24, -0.24);
        strand.rotation.x = 0.14;
        head.add(strand);
        const tip = new THREE.Mesh(track(new THREE.BoxGeometry(0.085, 0.08, 0.095)), matHairAcc);
        tip.position.set(i * 0.11, 0.02, -0.27);
        head.add(tip);
      }
    } else if (hairItem.style === 'pompadour') {
      const wave = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.22, 0.56)), matHairMain);
      wave.position.set(0, 0.54, 0.08);
      wave.rotation.x = -0.18;
      head.add(wave);
      const streak = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.08, 0.54)), matHairAcc);
      streak.position.set(0.08, 0.62, 0.08);
      head.add(streak);
    } else if (hairItem.style === 'buns') {
      for (const sx of [-0.26, 0.26]) {
        const bun = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 10, 10)), matHairMain);
        bun.position.set(sx, 0.53, -0.02);
        head.add(bun);
        const ring = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.05, 0.18)), matHairAcc);
        ring.position.set(sx, 0.46, -0.02);
        head.add(ring);
      }
    }
  }

  // 3D Face Eyewear Detail (for Sunglasses / Neon Eyes glow)
  if (faceItem.style === 'sunglasses') {
    const shadeMat = track(
      new THREE.MeshStandardMaterial({ color: faceItem.eyeColor, roughness: 0.15, metalness: 0.7 })
    );
    const frameMat = track(
      new THREE.MeshStandardMaterial({
        color: faceItem.accentColor,
        emissive: faceItem.accentColor,
        emissiveIntensity: 0.25,
        roughness: 0.3,
      })
    );
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(0.49, 0.11, 0.05)), frameMat);
    frame.position.set(0, 0.26, 0.235);
    head.add(frame);
    const lenses = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.08, 0.06)), shadeMat);
    lenses.position.set(0, 0.26, 0.24);
    head.add(lenses);
  }

  // 3D Mask Overlay
  if (maskItem.style !== 'none') {
    const mPrim = track(
      new THREE.MeshStandardMaterial({
        color: maskItem.primaryColor,
        roughness: 0.48,
        metalness: maskItem.style === 'cyber_visor' || maskItem.style === 'crown_mask' ? 0.65 : 0.25,
      })
    );
    const mSec = track(
      new THREE.MeshStandardMaterial({ color: maskItem.secondaryColor, roughness: 0.55, metalness: 0.25 })
    );
    const mAcc = track(
      new THREE.MeshStandardMaterial({
        color: maskItem.accentColor,
        emissive: maskItem.accentColor,
        emissiveIntensity: maskItem.style === 'cyber_visor' ? 0.85 : 0.35,
        roughness: 0.25,
        metalness: 0.5,
      })
    );

    if (maskItem.style === 'bandana' || maskItem.style === 'ninja') {
      const wrap = new THREE.Mesh(track(new THREE.BoxGeometry(0.49, 0.2, 0.49)), mPrim);
      wrap.position.set(0, 0.1, 0.005);
      head.add(wrap);
      const plate = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.1, 0.04)), mAcc);
      plate.position.set(0, 0.11, 0.255);
      head.add(plate);
    } else if (maskItem.style === 'oni') {
      const jaw = new THREE.Mesh(track(new THREE.BoxGeometry(0.49, 0.21, 0.1)), mPrim);
      jaw.position.set(0, 0.11, 0.22);
      head.add(jaw);
      for (const sx of [-0.14, 0.14]) {
        const fang = new THREE.Mesh(track(new THREE.ConeGeometry(0.045, 0.14, 4)), mAcc);
        fang.position.set(sx, 0.17, 0.27);
        head.add(fang);
      }
      const chin = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.08, 0.08)), mSec);
      chin.position.set(0, 0.06, 0.26);
      head.add(chin);
    } else if (maskItem.style === 'skull') {
      const faceplate = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.26, 0.08)), mPrim);
      faceplate.position.set(0, 0.13, 0.225);
      head.add(faceplate);
      const nose = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.07, 0.04)), mSec);
      nose.position.set(0, 0.18, 0.26);
      head.add(nose);
      for (let t = -1; t <= 1; t++) {
        const tooth = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.06, 0.04)), mAcc);
        tooth.position.set(t * 0.1, 0.07, 0.265);
        head.add(tooth);
      }
    } else if (maskItem.style === 'kitsune') {
      const foxFace = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.34, 0.08)), mPrim);
      foxFace.position.set(0, 0.22, 0.225);
      head.add(foxFace);
      const snout = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.1, 0.12)), mSec);
      snout.position.set(0, 0.14, 0.28);
      head.add(snout);
      for (const sx of [-0.17, 0.17]) {
        const ear = new THREE.Mesh(track(new THREE.ConeGeometry(0.08, 0.18, 4)), mAcc);
        ear.position.set(sx, 0.44, 0.22);
        head.add(ear);
      }
    } else if (maskItem.style === 'cyber_visor') {
      const visor = new THREE.Mesh(track(new THREE.BoxGeometry(0.51, 0.14, 0.12)), mAcc);
      visor.position.set(0, 0.26, 0.225);
      head.add(visor);
      const frame = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.16, 0.28)), mPrim);
      frame.position.set(0, 0.26, 0.08);
      head.add(frame);
    } else if (maskItem.style === 'gas_mask') {
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.49, 0.24, 0.1)), mPrim);
      body.position.set(0, 0.14, 0.22);
      head.add(body);
      for (const sx of [-0.15, 0.15]) {
        const filter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.075, 0.11, 8)), mSec);
        filter.rotation.x = Math.PI / 2;
        filter.position.set(sx, 0.09, 0.29);
        head.add(filter);
        const lens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 8)), mAcc);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(sx * 0.85, 0.25, 0.25);
        head.add(lens);
      }
    } else if (maskItem.style === 'crown_mask') {
      const maskBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.49, 0.16, 0.09)), mPrim);
      maskBand.position.set(0, 0.27, 0.225);
      head.add(maskBand);
      const crest = new THREE.Mesh(track(new THREE.ConeGeometry(0.07, 0.14, 4)), mAcc);
      crest.position.set(0, 0.4, 0.25);
      head.add(crest);
    }
  }

  const makeBlockyArm = (xOffset: number) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(xOffset, 0.68, 0);

    const armBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.21, 0.68, 0.21)), matArm);
    armBox.position.y = -0.34;
    armBox.castShadow = true;
    armBox.receiveShadow = true;
    armGroup.add(armBox);

    return armGroup;
  };

  const leftArm = makeBlockyArm(-0.35);
  const rightArm = makeBlockyArm(0.35);
  torso.add(leftArm, rightArm);

  // Right Hand Attachment: located right at fist center (-0.61 Y)
  const handItemGroup = new THREE.Group();
  handItemGroup.position.set(0, -0.61, 0.04);
  handItemGroup.rotation.x = Math.PI / 2;
  rightArm.add(handItemGroup);

  // Persistent Muzzle Flash attached to rightArm (preserved across weapon swaps)
  const muzzleFlashMat = track(
    new THREE.MeshBasicMaterial({
      color: '#FDE047',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const muzzleFlash = new THREE.Mesh(track(new THREE.ConeGeometry(0.14, 0.42, 6)), muzzleFlashMat);
  muzzleFlash.rotation.x = Math.PI;
  muzzleFlash.position.set(0, -1.46, 0.135);
  muzzleFlash.visible = false;
  rightArm.add(muzzleFlash);

  // In-hand BOOYAH! Flag (visible during flag_booyah emote & booyah victory pose)
  const booyahFlag = createBooyahFlagMesh();
  track({ dispose: booyahFlag.dispose });
  booyahFlag.group.scale.setScalar(0.78);
  booyahFlag.group.position.set(0.02, -0.58, 0.1);
  booyahFlag.group.rotation.set(0.28, 0.16, 0);
  booyahFlag.group.visible = false;
  rightArm.add(booyahFlag.group);

  // Left Hand Attachment: used for Construction Drafting Pencil / Support
  const leftHandItemGroup = new THREE.Group();
  leftHandItemGroup.position.set(0, -0.61, 0.04);
  leftHandItemGroup.rotation.x = Math.PI / 2;
  leftArm.add(leftHandItemGroup);

  if (showFist) {
    attachFistEffects(handItemGroup, leftHandItemGroup, fist, track, fistAnimNodes);
  }

  // Custom Asa-Delta (Glider) + Handlebar Struts
  const gliderDef = GLIDERS.find((g) => g.id === loadout.gliderId) || GLIDERS[0];
  const gliderGroup = new THREE.Group();
  gliderGroup.position.set(0, 2.02, 0);
  gliderGroup.visible = false;
  const gliderTex = track(createCleanPropTex(gliderDef.primaryColor, gliderDef.accentColor, 127));
  const gliderAccTex = track(createCleanPropTex(gliderDef.accentColor, '#FFFFFF', 141));
  const matGlider = track(
    createVoxelMaterial({
      map: gliderTex,
      roughness: gliderDef.style === 'golden' ? 0.28 : 0.55,
      metalness: gliderDef.style === 'golden' ? 0.72 : 0.28,
    })
  );
  const matGliderAcc = track(
    createVoxelMaterial({
      map: gliderAccTex,
      emissive: gliderDef.accentColor,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    })
  );

  if (gliderDef.style === 'golden') {
    const canopy = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 1.35, 0.42, 8)), matGlider);
    canopy.position.y = 0.08;
    gliderGroup.add(canopy);
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6)), matGliderAcc);
    pole.position.y = -0.22;
    gliderGroup.add(pole);
  } else {
    const centerDeck = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 0.14, 1.05)), matGlider);
    gliderGroup.add(centerDeck);
    for (const dir of [-1, 1]) {
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(1.05, 0.09, 0.78)), matGlider);
      wing.position.set(dir * 0.88, -0.04, -0.05);
      wing.rotation.z = dir * -0.14;
      wing.rotation.y = dir * 0.12;
      gliderGroup.add(wing);

      const trim = new THREE.Mesh(track(new THREE.BoxGeometry(1.0, 0.1, 0.16)), matGliderAcc);
      trim.position.set(dir * 0.88, -0.04, 0.3);
      trim.rotation.z = dir * -0.14;
      trim.rotation.y = dir * 0.12;
      gliderGroup.add(trim);

      const strut = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.48, 0.05)), matGliderAcc);
      strut.position.set(dir * 0.34, -0.24, 0);
      gliderGroup.add(strut);
    }
    const handleBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.05, 0.05)), matGliderAcc);
    handleBar.position.set(0, -0.46, 0);
    gliderGroup.add(handleBar);
  }
  root.add(gliderGroup);

  // Skydive Contrails (Wind/Plasma trails from hands & feet)
  const contrailGroup = new THREE.Group();
  contrailGroup.visible = false;
  const trailMat = track(
    new THREE.MeshBasicMaterial({
      color: gliderDef.accentColor,
      transparent: true,
      opacity: 0.52,
    })
  );
  for (const sx of [-0.55, 0.55]) {
    const streak = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.08, 1.65, 6)), trailMat);
    streak.position.set(sx, 1.25, -0.85);
    streak.rotation.x = Math.PI / 2.2;
    contrailGroup.add(streak);
  }
  root.add(contrailGroup);

  return {
    root,
    hips,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    handItemGroup,
    leftHandItemGroup,
    gliderGroup,
    contrailGroup,
    emoteFlagGroup: booyahFlag.group,
    emoteFlagCloth: booyahFlag.clothMesh,
    muzzleFlash,
    fistAnimNodes,
    heldKind: showFist ? 'fist' : 'ar',
    recoilOffset: 0,
    shootPulse: 0,
    buildPulse: 0,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function attachFistEffects(
  rightParent: THREE.Group,
  leftParent: THREE.Group,
  fist: FistItem,
  track: <T extends { dispose: () => void }>(o: T) => T,
  animNodes: FistAnimNode[]
) {
  const matGauntlet = track(
    new THREE.MeshStandardMaterial({
      color: fist.primaryColor,
      roughness: 0.35,
      metalness: 0.65,
    })
  );
  const matTrim = track(
    new THREE.MeshStandardMaterial({
      color: fist.secondaryColor,
      emissive: fist.glowColor,
      emissiveIntensity: 0.4,
      roughness: 0.3,
      metalness: 0.5,
    })
  );
  const matAura = track(
    new THREE.MeshBasicMaterial({
      color: fist.glowColor,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const matShard = track(
    new THREE.MeshStandardMaterial({
      color: fist.glowColor,
      emissive: fist.glowColor,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );

  const buildHandGauntlet = (parent: THREE.Group, sidePhase: number) => {
    // Knuckle armor cuff around fist (local Y points along arm down-axis; parent rotated +90X)
    const cuff = new THREE.Mesh(track(new THREE.BoxGeometry(0.245, 0.24, 0.245)), matGauntlet);
    cuff.position.set(0, -0.02, -0.01);
    parent.add(cuff);

    const knucklePlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.255, 0.08, 0.255)), matTrim);
    knucklePlate.position.set(0, 0.07, -0.01);
    parent.add(knucklePlate);

    // Core glowing energy sphere / halo around fist
    const coreAura = new THREE.Mesh(track(new THREE.SphereGeometry(0.185, 10, 10)), matAura);
    coreAura.position.set(0, 0.02, -0.01);
    parent.add(coreAura);
    animNodes.push({
      mesh: coreAura,
      baseY: 0.02,
      baseScale: 1,
      orbitRadius: 0,
      speed: 4.5,
      phase: sidePhase,
    });

    // Style-specific effect geometry (flames, lightning spikes, ice crystals, dragon claws, void ring)
    const shardCount = fist.effectStyle === 'flame' || fist.effectStyle === 'dragon' ? 5 : 4;
    for (let i = 0; i < shardCount; i++) {
      const p = sidePhase + (i / shardCount) * Math.PI * 2;
      let geo: THREE.BufferGeometry;
      if (fist.effectStyle === 'lightning' || fist.effectStyle === 'crystal' || fist.effectStyle === 'frost') {
        geo = track(new THREE.OctahedronGeometry(0.052, 0));
      } else if (fist.effectStyle === 'flame' || fist.effectStyle === 'dragon') {
        geo = track(new THREE.ConeGeometry(0.048, 0.14, 5));
      } else {
        geo = track(new THREE.BoxGeometry(0.055, 0.055, 0.055));
      }
      const shard = new THREE.Mesh(geo, matShard);
      shard.position.set(Math.cos(p) * 0.21, 0.02, Math.sin(p) * 0.21);
      parent.add(shard);
      animNodes.push({
        mesh: shard,
        baseY: 0.02,
        baseScale: 1,
        orbitRadius: 0.21,
        speed: fist.effectStyle === 'lightning' ? 7.5 : fist.effectStyle === 'frost' ? 3.2 : 5.0,
        phase: p,
      });
    }

    if (fist.effectStyle === 'void' || fist.effectStyle === 'cosmic' || fist.effectStyle === 'golden' || fist.effectStyle === 'cyber') {
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.22, 0.022, 6, 16)), matShard);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.02, -0.01);
      parent.add(ring);
      animNodes.push({
        mesh: ring,
        baseY: 0.02,
        baseScale: 1,
        orbitRadius: 0,
        speed: 3.8,
        phase: sidePhase,
      });
    }
  };

  buildHandGauntlet(rightParent, 0);
  buildHandGauntlet(leftParent, Math.PI * 0.5);
}

function attachBlueprintInHands(rightParent: THREE.Group, leftParent: THREE.Group) {
  // Right hand: Unfolded Architectural Blueprint Map with rollers & glowing cyan grid
  const mapTex = getBlueprintMapTexture();
  const mapMat = new THREE.MeshStandardMaterial({
    map: mapTex,
    emissive: '#0EA5E9',
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.15,
  });
  const rollerMat = new THREE.MeshStandardMaterial({
    color: '#D97706',
    roughness: 0.55,
    metalness: 0.2,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: '#38BDF8',
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });

  // Map sheet held horizontally in front of chest (wide X, flat along Z, facing +Y/+Z)
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.42), mapMat);
  sheet.position.set(-0.14, 0.08, 0.16);
  sheet.rotation.x = -0.25;
  rightParent.add(sheet);

  for (const sx of [-0.43, 0.15]) {
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.46, 10), rollerMat);
    roller.rotation.x = Math.PI / 2 - 0.25;
    roller.position.set(sx, 0.08, 0.16);
    rightParent.add(roller);

    for (const sz of [-0.23, 0.23]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 10), capMat);
      cap.rotation.x = Math.PI / 2 - 0.25;
      cap.position.set(sx, 0.08 - sz * 0.24, 0.16 + sz);
      rightParent.add(cap);
    }
  }

  // Tiny floating holographic projection prism above the blueprint
  const holoMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.55,
    wireframe: true,
  });
  const holoBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.14), holoMat);
  holoBox.position.set(-0.14, 0.18, 0.16);
  rightParent.add(holoBox);

  // Left hand: Construction Drafting Pencil
  const pencilBodyMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.45 });
  const ferruleMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.3, metalness: 0.8 });
  const tipMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.8 });

  const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.34, 6), pencilBodyMat);
  pencil.position.set(0, 0.06, 0.14);
  pencil.rotation.x = Math.PI / 2;
  leftParent.add(pencil);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.08, 6), tipMat);
  tip.position.set(0, 0.06, 0.35);
  tip.rotation.x = Math.PI / 2;
  leftParent.add(tip);

  const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 6), ferruleMat);
  eraser.position.set(0, 0.06, -0.05);
  eraser.rotation.x = Math.PI / 2;
  leftParent.add(eraser);
}

function createWeaponSkinTexture(skin: WeaponSkinItem): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = skin.primaryColor;
  ctx.fillRect(0, 0, 64, 32);

  if (skin.pattern === 'camo') {
    ctx.fillStyle = skin.secondaryColor;
    for (let i = 0; i < 14; i++) {
      ctx.fillRect((i * 11) % 58, (i * 7) % 24, 9, 7);
    }
    ctx.fillStyle = skin.accentColor;
    for (let i = 0; i < 6; i++) {
      ctx.fillRect((i * 17 + 4) % 58, (i * 13 + 3) % 26, 5, 4);
    }
  } else if (skin.pattern === 'neon' || skin.pattern === 'cyber') {
    ctx.fillStyle = skin.secondaryColor;
    ctx.fillRect(0, 8, 64, 16);
    ctx.fillStyle = skin.accentColor;
    ctx.fillRect(0, 12, 64, 3);
    ctx.fillRect(10, 4, 14, 2);
    ctx.fillRect(38, 24, 16, 2);
  } else if (skin.pattern === 'dragon' || skin.pattern === 'flame') {
    ctx.fillStyle = skin.secondaryColor;
    for (let x = 0; x < 64; x += 8) {
      ctx.beginPath();
      ctx.moveTo(x, 32);
      ctx.lineTo(x + 4, 10 + (x % 16) * 0.4);
      ctx.lineTo(x + 8, 32);
      ctx.fill();
    }
    ctx.fillStyle = skin.accentColor;
    for (let x = 2; x < 64; x += 10) {
      ctx.fillRect(x, 14 + (x % 6), 4, 8);
    }
  } else if (skin.pattern === 'frost') {
    ctx.fillStyle = skin.secondaryColor;
    ctx.fillRect(0, 0, 64, 10);
    ctx.fillStyle = skin.accentColor;
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(i * 8, (i % 2) * 14 + 4, 5, 5);
    }
  } else if (skin.pattern === 'gold') {
    const grad = ctx.createLinearGradient(0, 0, 64, 32);
    grad.addColorStop(0, skin.secondaryColor);
    grad.addColorStop(0.5, skin.primaryColor);
    grad.addColorStop(1, skin.accentColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 32);
    ctx.fillStyle = skin.accentColor;
    ctx.fillRect(0, 14, 64, 3);
  } else {
    ctx.fillStyle = skin.secondaryColor;
    ctx.fillRect(0, 20, 64, 12);
    ctx.fillStyle = skin.accentColor;
    ctx.fillRect(4, 13, 56, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function attachFirearmMesh(parent: THREE.Group, weaponType: WeaponType, weaponSkin?: WeaponSkinItem) {
  // Built in hand-aligned coordinates:
  //   Grip centered at (0, 0, 0)
  //   Barrel points toward +Z
  //   Top sight/rail points toward +Y
  //   Stock extends toward -Z
  // Combined with handItemGroup.rotation.x = +Math.PI/2 and rightArm.rotation.x = -Math.PI/2,
  // +Z maps directly to World Forward and +Y maps directly to World Up!
  const isSniper = weaponType === 'sniper';
  const isShotgun = weaponType === 'shotgun';
  const isFlame = weaponType === 'flamethrower';
  const isSmg = weaponType === 'smg';
  const isDarts = weaponType === 'darts';

  const bodyLen = isSniper ? 0.62 : isShotgun ? 0.48 : isFlame ? 0.52 : isSmg ? 0.34 : 0.46;
  const fallbackTrim = isSniper
    ? '#F59E0B'
    : isShotgun
    ? '#22C55E'
    : isFlame
    ? '#F97316'
    : isSmg
    ? '#A855F7'
    : isDarts
    ? '#10B981'
    : '#38BDF8';

  const skin = weaponSkin || WEAPON_SKINS[0];
  const useCustomSkin = !!weaponSkin && weaponSkin.id !== 'arma_padrao';
  const trimColor = useCustomSkin ? skin.accentColor : fallbackTrim;
  const skinTex = useCustomSkin ? createWeaponSkinTexture(skin) : null;

  const darkMat = new THREE.MeshStandardMaterial({
    color: useCustomSkin ? skin.secondaryColor : '#1E293B',
    roughness: 0.42,
    metalness: useCustomSkin ? Math.max(0.35, skin.metalness * 0.85) : 0.65,
  });
  const gunMetalMat = new THREE.MeshStandardMaterial({
    color: useCustomSkin ? '#FFFFFF' : '#334155',
    map: skinTex,
    roughness: useCustomSkin ? Math.max(0.18, 0.55 - skin.metalness * 0.35) : 0.38,
    metalness: useCustomSkin ? skin.metalness : 0.78,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    emissive: trimColor,
    emissiveIntensity: useCustomSkin ? skin.glowIntensity : 0.25,
    roughness: 0.3,
    metalness: 0.5,
  });

  // Pistol grip right inside character fist (0, 0, 0)
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.08), darkMat);
  grip.position.set(0, -0.04, -0.02);
  grip.rotation.x = 0.24;
  parent.add(grip);

  // Main Receiver
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.13, bodyLen), gunMetalMat);
  receiver.position.set(0, 0.075, bodyLen * 0.32);
  receiver.castShadow = true;
  parent.add(receiver);

  // Tactical Shoulder Stock (-Z)
  if (!isSmg) {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.26), darkMat);
    stock.position.set(0, 0.055, -0.18);
    parent.add(stock);
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.04), accentMat);
    buttPad.position.set(0, 0.045, -0.31);
    parent.add(buttPad);
  }

  // Barrel & Muzzle (+Z)
  const barrelLen = isSniper ? 0.55 : isShotgun ? 0.38 : isSmg ? 0.2 : 0.34;
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.03, barrelLen, 8),
    gunMetalMat
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.095, bodyLen * 0.78 + barrelLen * 0.45);
  parent.add(barrel);

  const muzzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.034, 0.06, 8),
    accentMat
  );
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.095, bodyLen * 0.78 + barrelLen * 0.92);
  parent.add(muzzle);

  // Foregrip / Pump under barrel (+Z)
  if (isShotgun) {
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.075, 0.24), accentMat);
    pump.position.set(0, 0.02, bodyLen * 0.72);
    parent.add(pump);
  } else {
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.22), darkMat);
    handguard.position.set(0, 0.065, bodyLen * 0.72);
    parent.add(handguard);
    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, isSmg ? 0.22 : 0.18, 0.08),
      accentMat
    );
    mag.position.set(0, -0.06, bodyLen * 0.42);
    mag.rotation.x = -0.18;
    parent.add(mag);
  }

  // Optic / Sniper Scope (+Y)
  if (isSniper) {
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.32, 10), darkMat);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.19, bodyLen * 0.32);
    parent.add(scopeTube);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 10), accentMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.19, bodyLen * 0.32 + 0.16);
    parent.add(lens);
  } else {
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.11), darkMat);
    optic.position.set(0, 0.165, bodyLen * 0.26);
    parent.add(optic);
    const reticleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), accentMat);
    reticleGlow.position.set(0, 0.17, bodyLen * 0.26 + 0.045);
    parent.add(reticleGlow);
  }
}

export function setCharacterHandWeapon(
  rig: CharacterRig,
  weaponType: HeldItemKind,
  loadout: Loadout
) {
  while (rig.handItemGroup.children.length > 0) {
    rig.handItemGroup.remove(rig.handItemGroup.children[0]);
  }
  while (rig.leftHandItemGroup.children.length > 0) {
    rig.leftHandItemGroup.remove(rig.leftHandItemGroup.children[0]);
  }
  rig.fistAnimNodes.length = 0;
  rig.heldKind = weaponType;

  const fistId = loadout.fistId || loadout.pickaxeId || 'punho_padrao';
  const fist = FISTS.find((f) => f.id === fistId) || FISTS[0];
  const dummyTrack = <T extends { dispose: () => void }>(o: T): T => o;

  if (weaponType === 'blueprint') {
    rig.handItemGroup.rotation.set(Math.PI / 2, 0, 0);
    rig.leftHandItemGroup.rotation.set(Math.PI / 2, 0, 0);
    attachBlueprintInHands(rig.handItemGroup, rig.leftHandItemGroup);
  } else if (weaponType === 'fist') {
    rig.handItemGroup.rotation.set(Math.PI / 2, 0, 0);
    rig.leftHandItemGroup.rotation.set(Math.PI / 2, 0, 0);
    attachFistEffects(rig.handItemGroup, rig.leftHandItemGroup, fist, dummyTrack, rig.fistAnimNodes);
  } else if (weaponType === 'shield' || weaponType === 'mini_shield' || weaponType === 'medkit' || weaponType === 'chug_jug' || weaponType === 'grenade') {
    rig.handItemGroup.rotation.set(0, 0, 0);
    if (weaponType === 'grenade') {
      const gMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 10),
        new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.45, metalness: 0.6 })
      );
      gMesh.position.set(0, 0.02, 0.08);
      rig.handItemGroup.add(gMesh);
    } else if (weaponType === 'chug_jug') {
      const jug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.3, 10),
        new THREE.MeshStandardMaterial({ color: '#0284C7', emissive: '#38BDF8', emissiveIntensity: 0.35 })
      );
      jug.position.set(0, 0.04, 0.1);
      rig.handItemGroup.add(jug);
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.06, 10),
        new THREE.MeshStandardMaterial({ color: '#FACC15', metalness: 0.7, roughness: 0.25 })
      );
      band.position.set(0, 0.04, 0.1);
      rig.handItemGroup.add(band);
    } else {
      const col = weaponType === 'medkit' ? '#22C55E' : '#38BDF8';
      const sz = weaponType === 'mini_shield' ? 0.14 : 0.18;
      const tex = createCleanPropTex(col, '#FFFFFF', 157);
      const bottle = new THREE.Mesh(
        new THREE.BoxGeometry(sz, weaponType === 'mini_shield' ? 0.19 : 0.24, sz),
        createVoxelMaterial({ map: tex, emissive: col, emissiveIntensity: 0.45, roughness: 0.35 })
      );
      bottle.position.set(0, 0.02, 0.08);
      rig.handItemGroup.add(bottle);
    }
  } else if (weaponType === 'rpg') {
    const weaponSkin = WEAPON_SKINS.find((ws) => ws.id === loadout.weaponSkinId) || WEAPON_SKINS[0];
    const useCustom = weaponSkin.id !== 'arma_padrao';
    rig.handItemGroup.rotation.set(Math.PI / 2, 0, 0);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: useCustom ? weaponSkin.primaryColor : '#334155',
      roughness: 0.38,
      metalness: useCustom ? weaponSkin.metalness : 0.75,
    });
    const warheadMat = new THREE.MeshStandardMaterial({
      color: useCustom ? weaponSkin.accentColor : '#F97316',
      emissive: useCustom ? weaponSkin.accentColor : '#EA580C',
      emissiveIntensity: useCustom ? weaponSkin.glowIntensity : 0.3,
    });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.95, 10), tubeMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.12, 0.22);
    rig.handItemGroup.add(tube);
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 10), warheadMat);
    warhead.rotation.x = Math.PI / 2;
    warhead.position.set(0, 0.12, 0.78);
    rig.handItemGroup.add(warhead);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.08), tubeMat);
    grip.position.set(0, -0.02, 0);
    rig.handItemGroup.add(grip);
  } else {
    const weaponSkin = WEAPON_SKINS.find((ws) => ws.id === loadout.weaponSkinId) || WEAPON_SKINS[0];
    rig.handItemGroup.rotation.set(Math.PI / 2, 0, 0);
    attachFirearmMesh(rig.handItemGroup, weaponType, weaponSkin);
  }
}

export function triggerRigRecoil(rig: CharacterRig, amount = 0.22) {
  rig.recoilOffset = Math.min(0.45, rig.recoilOffset + amount);
}

export function triggerRigShoot(rig: CharacterRig, strength = 1.0) {
  rig.shootPulse = Math.min(1.0, Math.max(rig.shootPulse, strength));
  triggerRigRecoil(rig, 0.22 * strength);
}

export function triggerRigBuildPulse(rig: CharacterRig) {
  rig.buildPulse = 1.0;
}

function dampRot(
  obj: THREE.Object3D,
  tx: number,
  ty: number,
  tz: number,
  lambda: number,
  dt: number
) {
  obj.rotation.x = THREE.MathUtils.damp(obj.rotation.x, tx, lambda, dt);
  obj.rotation.y = THREE.MathUtils.damp(obj.rotation.y, ty, lambda, dt);
  obj.rotation.z = THREE.MathUtils.damp(obj.rotation.z, tz, lambda, dt);
}

export function animateCharacterRig(
  rig: CharacterRig,
  time: number,
  state:
    | 'idle'
    | 'run'
    | 'sprint'
    | 'jump'
    | 'crouch'
    | 'slide'
    | 'skydive'
    | 'glide'
    | 'aim'
    | 'swing'
    | 'emote'
    | 'build'
    | 'open_chest'
    | 'booyah'
    | 'enter_car'
    | 'enter_moto'
    | 'drive_car'
    | 'drive_moto',
  emoteId?: EmoteAnimId,
  swingPhase = 0,
  dt = 0.016,
  isBuilding = false
) {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  rig.gliderGroup.visible = state === 'glide';
  rig.contrailGroup.visible = state === 'skydive';
  rig.recoilOffset = THREE.MathUtils.damp(rig.recoilOffset, 0, 18, safeDt);
  rig.shootPulse = THREE.MathUtils.damp(rig.shootPulse, 0, 24, safeDt);
  rig.buildPulse = THREE.MathUtils.damp(rig.buildPulse, 0, 12, safeDt);

  const showFlag = (state === 'emote' && emoteId === 'flag_booyah') || state === 'booyah';
  rig.emoteFlagGroup.visible = showFlag;
  if (showFlag) {
    rig.emoteFlagCloth.rotation.y = Math.sin(time * 9.5) * 0.24;
  }

  // Animate equipped Fist elemental particles / rings
  for (let i = 0; i < rig.fistAnimNodes.length; i++) {
    const n = rig.fistAnimNodes[i];
    const ang = time * n.speed + n.phase;
    if (n.orbitRadius > 0) {
      n.mesh.position.x = Math.cos(ang) * n.orbitRadius;
      n.mesh.position.z = Math.sin(ang) * n.orbitRadius;
      n.mesh.position.y = n.baseY + Math.sin(ang * 1.6) * 0.045;
      n.mesh.rotation.y = ang;
      n.mesh.rotation.x = ang * 0.7;
    } else {
      const pulse = n.baseScale * (0.9 + Math.sin(ang) * 0.16);
      n.mesh.scale.setScalar(pulse);
      n.mesh.rotation.z = ang * 0.6;
    }
  }

  const isGun =
    rig.heldKind !== 'fist' &&
    rig.heldKind !== 'shield' &&
    rig.heldKind !== 'mini_shield' &&
    rig.heldKind !== 'medkit' &&
    rig.heldKind !== 'chug_jug' &&
    rig.heldKind !== 'grenade' &&
    rig.heldKind !== 'blueprint';
  const holdingBlueprint = isBuilding || state === 'build' || rig.heldKind === 'blueprint';

  const canFlash =
    isGun &&
    rig.shootPulse > 0.08 &&
    state !== 'emote' &&
    state !== 'booyah' &&
    state !== 'open_chest' &&
    state !== 'drive_car' &&
    state !== 'drive_moto' &&
    state !== 'enter_car' &&
    state !== 'enter_moto';
  rig.muzzleFlash.visible = canFlash;
  if (canFlash) {
    const s = 0.7 + rig.shootPulse * 0.75;
    rig.muzzleFlash.scale.set(s, s * 1.25, s);
    rig.muzzleFlash.rotation.y = time * 42;
  }

  let hipsY = 0.74;
  let hipsRx = 0;
  let hipsRy = 0;
  let torsoRx = 0;
  let torsoRy = 0;
  let torsoRz = 0;
  let headRx = 0;
  let headRy = 0;
  let lLegRx = 0;
  let lLegRz = 0;
  let rLegRx = 0;
  let rLegRz = 0;
  let lArmRx = 0;
  let lArmRy = 0;
  let lArmRz = 0.06;
  let rArmRx = -0.1;
  let rArmRy = 0;
  let rArmRz = -0.06;
  let lambda = 16;

  const shootKick = isGun ? rig.shootPulse * 0.28 : 0;

  if (state === 'idle') {
    const breath = Math.sin(time * 2.2) * 0.015;
    hipsY = 0.74 + breath;
    if (isGun) {
      torsoRy = 0.1 - shootKick * 0.25;
      torsoRx = -shootKick * 0.22;
      rArmRx = -1.16 + breath * 1.4 - rig.recoilOffset - shootKick;
      rArmRy = -0.08;
      rArmRz = -0.04;
      lArmRx = -1.04 + breath * 1.4 - shootKick * 0.7;
      lArmRy = 0.48;
      lArmRz = 0.14;
    } else {
      lArmRz = 0.06 + breath;
      rArmRx = -0.14 - rig.recoilOffset;
      rArmRz = -0.06 - breath;
    }
  } else if (state === 'run') {
    const s = time * 11.8;
    hipsY = 0.73 + Math.abs(Math.sin(s)) * 0.065;
    torsoRx = 0.15 - shootKick * 0.18;
    lLegRx = Math.sin(s) * 0.86;
    rLegRx = -Math.sin(s) * 0.86;
    if (isGun) {
      torsoRy = 0.12 - shootKick * 0.2;
      rArmRx = -1.12 + Math.sin(s) * 0.1 - rig.recoilOffset - shootKick;
      rArmRy = -0.12;
      rArmRz = -0.05;
      lArmRx = -1.0 - Math.sin(s) * 0.1 - shootKick * 0.6;
      lArmRy = 0.48;
      lArmRz = 0.12;
    } else {
      lArmRx = -Math.sin(s) * 0.82;
      rArmRx = Math.sin(s) * 0.78 - 0.14;
    }
    lambda = 22;
  } else if (state === 'sprint') {
    const s = time * 14.5;
    hipsY = 0.71 + Math.abs(Math.sin(s)) * 0.085;
    torsoRx = 0.26 - shootKick * 0.2;
    headRx = -0.18;
    lLegRx = Math.sin(s) * 1.05;
    rLegRx = -Math.sin(s) * 1.05;
    if (isGun) {
      torsoRy = 0.18 + Math.sin(s) * 0.08;
      rArmRx = -1.02 + Math.sin(s) * 0.16 - rig.recoilOffset - shootKick;
      rArmRy = 0.32;
      rArmRz = -0.12;
      lArmRx = -0.78 - Math.sin(s) * 0.55;
      lArmRy = 0.25;
      lArmRz = 0.14;
    } else {
      torsoRy = Math.sin(s) * 0.14;
      lArmRx = -0.35 - Math.sin(s) * 1.02;
      lArmRz = 0.14;
      rArmRx = -0.35 + Math.sin(s) * 1.02;
      rArmRz = -0.14;
    }
    lambda = 26;
  } else if (state === 'crouch') {
    const walkS = time * 7.4;
    const isMoving = Math.abs(Math.sin(walkS)) > 0.001 && time > 0;
    hipsY = 0.45 + (isMoving ? Math.abs(Math.sin(walkS)) * 0.03 : 0);
    torsoRx = 0.34 - shootKick * 0.18;
    headRx = -0.22;
    lLegRx = -0.62 + Math.sin(walkS) * 0.3;
    lLegRz = 0.06;
    rLegRx = -0.62 - Math.sin(walkS) * 0.3;
    rLegRz = -0.06;
    if (isGun) {
      rArmRx = -1.32 - rig.recoilOffset - shootKick;
      rArmRy = -0.08;
      lArmRx = -1.18 - shootKick * 0.6;
      lArmRy = 0.46;
      lArmRz = 0.14;
    } else {
      lArmRx = -0.45 - Math.sin(walkS) * 0.25;
      lArmRz = 0.15;
      rArmRx = -0.82 + Math.sin(walkS) * 0.25;
      rArmRz = -0.12;
    }
    lambda = 24;
  } else if (state === 'slide') {
    hipsY = 0.27;
    hipsRx = -0.6;
    headRx = 0.48;
    lLegRx = 1.22;
    lLegRz = 0.12;
    rLegRx = 0.72;
    rLegRz = -0.18;
    if (isGun) {
      rArmRx = -1.12 - rig.recoilOffset - shootKick;
      rArmRy = -0.1;
      lArmRx = -0.96 - shootKick * 0.6;
      lArmRy = 0.42;
      lArmRz = 0.12;
    } else {
      lArmRx = 0.48;
      lArmRz = 0.52;
      rArmRx = -0.68;
      rArmRz = -0.22;
    }
    lambda = 26;
  } else if (state === 'aim') {
    torsoRy = 0.14 - shootKick * 0.2;
    torsoRx = -shootKick * 0.24;
    lLegRx = -0.1;
    rLegRx = 0.1;
    rArmRx = -1.56 - rig.recoilOffset * 1.15 - shootKick;
    rArmRy = -0.06;
    rArmRz = -0.02;
    lArmRx = -1.42 - rig.recoilOffset * 0.8 - shootKick * 0.8;
    lArmRy = 0.46;
    lArmRz = 0.12;
    lambda = 28;
  } else if (state === 'swing') {
    const punchArc = Math.sin(swingPhase * Math.PI);
    const useRight = Math.floor(time * 3.5) % 2 === 0;
    torsoRy = useRight ? -0.45 * punchArc : 0.45 * punchArc;
    torsoRx = 0.18 * punchArc;
    if (useRight) {
      rArmRx = -1.65 * punchArc - 0.35;
      rArmRy = 0.25 * punchArc;
      rArmRz = -0.08;
      lArmRx = -0.85;
      lArmRy = 0.35;
      lArmRz = 0.16;
    } else {
      lArmRx = -1.65 * punchArc - 0.35;
      lArmRy = -0.25 * punchArc;
      lArmRz = 0.08;
      rArmRx = -0.85;
      rArmRy = -0.35;
      rArmRz = -0.16;
    }
    lambda = 30;
  } else if (state === 'jump') {
    hipsY = 0.78;
    torsoRx = 0.12 - shootKick * 0.18;
    lLegRx = 0.62;
    rLegRx = -0.48;
    if (isGun) {
      rArmRx = -1.2 - rig.recoilOffset - shootKick;
      rArmRy = -0.08;
      lArmRx = -1.06 - shootKick * 0.6;
      lArmRy = 0.46;
      lArmRz = 0.12;
    } else {
      lArmRx = -0.72;
      lArmRz = 0.42;
      rArmRx = -0.45;
      rArmRz = -0.42;
    }
    lambda = 22;
  } else if (state === 'open_chest') {
    const p = swingPhase > 0 ? swingPhase : (time * 1.4) % 1;
    const reach = Math.sin(Math.min(1, p) * Math.PI);
    hipsY = 0.5 - reach * 0.08;
    torsoRx = 0.44 + reach * 0.18;
    headRx = -0.2;
    lLegRx = -0.58;
    lLegRz = 0.1;
    rLegRx = -0.48;
    rLegRz = -0.1;
    lArmRx = -1.05 - reach * 0.62;
    lArmRy = 0.26;
    lArmRz = 0.14;
    rArmRx = -1.05 - reach * 0.62;
    rArmRy = -0.26;
    rArmRz = -0.14;
    lambda = 24;
  } else if (state === 'enter_car') {
    const p = swingPhase > 0 ? swingPhase : (time * 1.8) % 1;
    const duck = Math.sin(Math.min(1, p) * Math.PI);
    hipsY = THREE.MathUtils.lerp(0.72, 0.44, p) - duck * 0.1;
    hipsRy = -0.45 * duck;
    torsoRx = 0.34 * duck;
    lLegRx = THREE.MathUtils.lerp(0.25, -1.25, p);
    rLegRx = THREE.MathUtils.lerp(-0.45, -1.25, p);
    lArmRx = THREE.MathUtils.lerp(-0.6, -1.15, p);
    rArmRx = THREE.MathUtils.lerp(-0.9, -1.15, p);
    lambda = 26;
  } else if (state === 'enter_moto') {
    const p = swingPhase > 0 ? swingPhase : (time * 1.8) % 1;
    const swing = Math.sin(Math.min(1, p) * Math.PI);
    hipsY = 0.62 + swing * 0.14;
    hipsRy = -0.25 * swing;
    torsoRx = 0.28;
    lLegRx = -0.82;
    lLegRz = 0.36;
    rLegRx = -0.45 - swing * 0.85;
    rLegRz = -0.48 - swing * 0.65;
    lArmRx = -1.15;
    rArmRx = -1.15;
    lambda = 26;
  } else if (state === 'drive_car') {
    const steer = Math.sin(time * 2.4) * 0.12;
    hipsY = 0.44;
    torsoRx = -0.06;
    headRy = steer * 0.45;
    lLegRx = -1.26;
    lLegRz = 0.08;
    rLegRx = -1.26;
    rLegRz = -0.08;
    lArmRx = -1.16 + steer * 0.5;
    lArmRy = 0.3;
    lArmRz = 0.08;
    rArmRx = -1.16 - steer * 0.5;
    rArmRy = -0.3;
    rArmRz = -0.08;
    lambda = 22;
  } else if (state === 'drive_moto') {
    const lean = Math.sin(time * 2.6) * 0.08;
    hipsY = 0.56;
    torsoRx = 0.38;
    torsoRz = lean;
    headRx = -0.28;
    lLegRx = -0.88;
    lLegRz = 0.34;
    rLegRx = -0.88;
    rLegRz = -0.34;
    lArmRx = -1.24;
    lArmRy = 0.14;
    lArmRz = 0.22;
    rArmRx = -1.24;
    rArmRy = -0.14;
    rArmRz = -0.22;
    lambda = 24;
  } else if (state === 'booyah') {
    const pulse = time * 7.2;
    const bounce = Math.abs(Math.sin(pulse * 0.65));
    hipsY = 0.76 + bounce * 0.22;
    hipsRy = Math.sin(time * 1.6) * 0.25;
    torsoRx = -0.08;
    torsoRy = Math.sin(pulse * 0.5) * 0.22;
    lLegRx = Math.sin(pulse) * 0.24;
    lLegRz = 0.18;
    rLegRx = -Math.sin(pulse) * 0.24;
    rLegRz = -0.18;
    // Left fist pumps in victory, right arm hoists the BOOYAH! flag high
    lArmRx = -2.45 + Math.sin(pulse * 1.4) * 0.35;
    lArmRz = 0.48;
    rArmRx = -2.35 + Math.sin(pulse * 0.9) * 0.18;
    rArmRy = -0.15;
    rArmRz = -0.32;
    lambda = 24;
  } else if (state === 'skydive') {
    hipsRx = 1.25;
    hipsY = 0.95 + Math.sin(time * 8) * 0.05;
    lArmRx = 0.2;
    lArmRz = 1.0 + Math.sin(time * 10) * 0.1;
    rArmRx = 0.2;
    rArmRz = -1.0 - Math.sin(time * 10) * 0.1;
    lLegRx = 0.15;
    lLegRz = 0.16;
    rLegRx = -0.15;
    rLegRz = -0.16;
  } else if (state === 'glide') {
    hipsY = 0.8 + Math.sin(time * 3) * 0.04;
    lArmRx = -2.75;
    lArmRz = 0.15;
    rArmRx = -2.75;
    rArmRz = -0.15;
    lLegRx = 0.18;
    rLegRx = -0.18;
  } else if (state === 'emote') {
    const t = time * 6.5;
    if (emoteId === 'flag_booyah') {
      const p = swingPhase > 0 ? swingPhase : (time * 0.4) % 1;
      if (p < 0.65) {
        // Wave the BOOYAH! banner proudly aloft
        const w = Math.sin(time * 7.5);
        hipsY = 0.75 + Math.abs(Math.sin(time * 4.5)) * 0.08;
        torsoRy = w * 0.22;
        lArmRx = -2.2 + w * 0.25;
        lArmRz = 0.4;
        rArmRx = -2.15 + w * 0.25;
        rArmRy = -0.18;
        rArmRz = -0.28 + w * 0.12;
        lLegRz = 0.14;
        rLegRz = -0.14;
      } else {
        // Plunge the pole firmly downward to plant the flag!
        const slam = Math.min(1, (p - 0.65) / 0.22);
        hipsY = 0.74 - slam * 0.14;
        torsoRx = 0.28 * slam;
        lArmRx = -0.55;
        lArmRz = 0.22;
        rArmRx = THREE.MathUtils.lerp(-2.15, -0.78, slam);
        rArmRy = 0.1;
        rArmRz = -0.1;
        lLegRx = -0.28 * slam;
        rLegRx = 0.24 * slam;
      }
      lambda = 24;
    } else if (emoteId === 'epic_beat') {
      hipsY = 0.74 + Math.abs(Math.sin(t * 2)) * 0.12;
      torsoRz = Math.sin(t) * 0.2;
      lArmRx = -1.3;
      lArmRz = 0.8 + Math.sin(t * 2) * 0.45;
      rArmRx = -1.3;
      rArmRz = -0.8 - Math.sin(t * 2) * 0.45;
      lLegRz = 0.2 + Math.sin(t) * 0.18;
      rLegRz = -0.2 + Math.sin(t) * 0.18;
    } else if (emoteId === 'tactical_salute') {
      hipsY = 0.75;
      lArmRz = 0.08;
      rArmRx = -2.4;
      rArmRy = -0.3;
      rArmRz = -0.2;
      headRy = Math.sin(time * 1.5) * 0.15;
    } else if (emoteId === 'ninja_spin') {
      hipsRy = time * 7.5;
      hipsY = 0.8 + Math.abs(Math.sin(t)) * 0.16;
      lArmRz = 1.35;
      rArmRz = -1.35;
      lLegRx = 0.35;
      lLegRz = 0.15;
      rLegRx = -0.35;
      rLegRz = -0.15;
    } else {
      const clap = Math.sin(t * 1.6);
      hipsY = 0.74 + Math.abs(Math.sin(t * 1.6)) * 0.1;
      torsoRy = Math.sin(t * 0.8) * 0.35;
      lArmRx = -1.1 + clap * 0.4;
      lArmRy = 0.45;
      lArmRz = 0.35;
      rArmRx = -1.1 - clap * 0.4;
      rArmRy = -0.45;
      rArmRz = -0.35;
      lLegRx = Math.sin(t * 1.6) * 0.45;
      lLegRz = 0.12;
      rLegRx = -Math.sin(t * 1.6) * 0.45;
      rLegRz = -0.12;
    }
  }

  // Blueprint Map & Drafting Pencil upper-body override while walking/crouching/jumping in Build Mode
  if (
    holdingBlueprint &&
    state !== 'skydive' &&
    state !== 'glide' &&
    state !== 'emote' &&
    state !== 'slide' &&
    state !== 'open_chest' &&
    state !== 'booyah' &&
    state !== 'drive_car' &&
    state !== 'drive_moto' &&
    state !== 'enter_car' &&
    state !== 'enter_moto'
  ) {
    const sketchSwipe = rig.buildPulse * Math.sin(time * 28) * 0.28;
    rArmRx = -1.25;
    rArmRy = 0.15;
    rArmRz = -0.08;
    lArmRx = -1.22 + sketchSwipe;
    lArmRy = 0.45 - rig.buildPulse * 0.25;
    lArmRz = 0.12;
    torsoRy = 0.08;
    lambda = 22;
  }

  rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, hipsY, lambda, safeDt);
  dampRot(rig.hips, hipsRx, hipsRy, 0, lambda, safeDt);
  dampRot(rig.torso, torsoRx, torsoRy, torsoRz, lambda, safeDt);
  dampRot(rig.head, headRx, headRy, 0, lambda, safeDt);
  dampRot(rig.leftLeg, lLegRx, 0, lLegRz, lambda, safeDt);
  dampRot(rig.rightLeg, rLegRx, 0, rLegRz, lambda, safeDt);
  dampRot(rig.leftArm, lArmRx, lArmRy, lArmRz, lambda, safeDt);
  dampRot(rig.rightArm, rArmRx, rArmRy, rArmRz, lambda, safeDt);
}
