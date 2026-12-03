import * as THREE from 'three';
import { MaterialType } from '../types/game';
import { createPixelArtTexture } from './ThreeUtils';

export interface GlooWallMaterials {
  wood: THREE.MeshStandardMaterial; // Gelo Comum (Minecraft Ice)
  stone: THREE.MeshStandardMaterial; // Gelo Compactado (Minecraft Packed Ice)
  metal: THREE.MeshStandardMaterial; // Gelo Azul (Minecraft Blue Ice)
  trim: THREE.MeshStandardMaterial;
  ghostValid: THREE.MeshBasicMaterial;
  ghostInvalid: THREE.MeshBasicMaterial;
  textures: THREE.CanvasTexture[];
}

export interface GlooColumnCollider {
  x: number;
  z: number;
  minY: number;
  maxY: number;
  halfW: number;
}

export interface CurvedGlooWallBuild {
  group: THREE.Group;
  columns: GlooColumnCollider[];
  hitMeshes: THREE.Mesh[];
}

const GLOO_ARC_RADIUS = 2.95;
const GLOO_BLOCK_W = 0.78;
const GLOO_BLOCK_H = 0.94;
const GLOO_BLOCK_D = 0.76;

// 7 columns along a concave curved shield arc (~108 degrees)
const GLOO_COLUMN_OFFSETS: { angle: number; heightBlocks: number }[] = [
  { angle: -0.92, heightBlocks: 2 },
  { angle: -0.61, heightBlocks: 3 },
  { angle: -0.31, heightBlocks: 3 },
  { angle: 0.0, heightBlocks: 3 },
  { angle: 0.31, heightBlocks: 3 },
  { angle: 0.61, heightBlocks: 3 },
  { angle: 0.92, heightBlocks: 2 },
];

export function createGlooWallMaterials(): GlooWallMaterials {
  // Minecraft-style 16x16 Ice texture (translucent cyan with crisp frost scratches)
  const texIce = createPixelArtTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#7DD3FC';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#93E2FD';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#BAE6FD';
    ctx.fillRect(2, 2, 12, 12);
    // Crisp Minecraft pixel diagonal frost streaks
    ctx.fillStyle = '#F0F9FF';
    ctx.fillRect(2, 3, 2, 1);
    ctx.fillRect(3, 2, 2, 1);
    ctx.fillRect(4, 4, 2, 1);
    ctx.fillRect(9, 8, 3, 1);
    ctx.fillRect(10, 7, 2, 1);
    ctx.fillRect(4, 11, 3, 1);
    // Subtle dark-ice border for Minecraft voxel block readability
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
  });

  // Minecraft-style Packed Ice texture
  const texPacked = createPixelArtTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#60A5FA';
    ctx.fillRect(1, 1, 14, 14);
    const patches = [
      [2, 2, 5, 4, '#93C5FD'],
      [8, 3, 5, 5, '#7DD3FC'],
      [3, 8, 6, 5, '#7DD3FC'],
      [10, 10, 4, 4, '#BAE6FD'],
    ] as const;
    for (const [px, py, pw, ph, col] of patches) {
      ctx.fillStyle = col;
      ctx.fillRect(px, py, pw, ph);
    }
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(3, 3, 2, 1);
    ctx.fillRect(10, 5, 2, 1);
    ctx.fillRect(5, 11, 2, 1);
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
  });

  // Minecraft-style Blue Ice (Gelo Azul Titã)
  const texBlue = createPixelArtTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#3B82F6';
    ctx.fillRect(2, 2, 12, 12);
    ctx.fillStyle = '#60A5FA';
    ctx.fillRect(3, 4, 4, 4);
    ctx.fillRect(8, 8, 5, 4);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(4, 3, 3, 1);
    ctx.fillRect(10, 10, 2, 2);
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
  });

  const wood = new THREE.MeshStandardMaterial({
    map: texIce,
    color: '#E0F7FF',
    emissive: '#0EA5E9',
    emissiveIntensity: 0.22,
    roughness: 0.18,
    metalness: 0.1,
    transparent: true,
    opacity: 0.9,
  });

  const stone = new THREE.MeshStandardMaterial({
    map: texPacked,
    color: '#CFE8FF',
    emissive: '#0284C7',
    emissiveIntensity: 0.28,
    roughness: 0.24,
    metalness: 0.15,
  });

  const metal = new THREE.MeshStandardMaterial({
    map: texBlue,
    color: '#DBEAFE',
    emissive: '#22D3EE',
    emissiveIntensity: 0.36,
    roughness: 0.14,
    metalness: 0.28,
  });

  const trim = new THREE.MeshStandardMaterial({
    color: '#F0F9FF',
    emissive: '#38BDF8',
    emissiveIntensity: 0.32,
    roughness: 0.25,
    metalness: 0.12,
  });

  const ghostValid = new THREE.MeshBasicMaterial({
    map: texIce,
    color: '#38BDF8',
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  const ghostInvalid = new THREE.MeshBasicMaterial({
    map: texIce,
    color: '#EF4444',
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  return {
    wood,
    stone,
    metal,
    trim,
    ghostValid,
    ghostInvalid,
    textures: [texIce, texPacked, texBlue],
  };
}

let _sharedIceBlockGeo: THREE.BoxGeometry | null = null;
let _sharedCrestGeo: THREE.BoxGeometry | null = null;
let _sharedFrostBaseGeo: THREE.BoxGeometry | null = null;

function getIceGeometries() {
  if (!_sharedIceBlockGeo) {
    _sharedIceBlockGeo = new THREE.BoxGeometry(GLOO_BLOCK_W, GLOO_BLOCK_H, GLOO_BLOCK_D);
    _sharedCrestGeo = new THREE.BoxGeometry(GLOO_BLOCK_W * 0.88, 0.24, GLOO_BLOCK_D * 0.88);
    _sharedFrostBaseGeo = new THREE.BoxGeometry(GLOO_BLOCK_W * 1.12, 0.18, GLOO_BLOCK_D * 1.12);
  }
  return {
    blockGeo: _sharedIceBlockGeo,
    crestGeo: _sharedCrestGeo!,
    baseGeo: _sharedFrostBaseGeo!,
  };
}

/**
 * Computes the player-centered curved Gloo Wall arc anchor transform.
 * `centerX, centerZ` is the center of the arc circle (near the player) so the wall curves around the player's front.
 */
export function computeCurvedGlooAnchor(
  playerX: number,
  playerY: number,
  playerZ: number,
  playerYaw: number,
  groundAt: (x: number, z: number) => number
): { centerX: number; centerY: number; centerZ: number; rotY: number } {
  const dirX = -Math.sin(playerYaw);
  const dirZ = -Math.cos(playerYaw);
  const frontX = playerX + dirX * GLOO_ARC_RADIUS;
  const frontZ = playerZ + dirZ * GLOO_ARC_RADIUS;
  const gY = groundAt(frontX, frontZ);
  const centerY = Math.max(gY, Math.floor(playerY / 0.5) * 0.5);
  return {
    centerX: playerX,
    centerY,
    centerZ: playerZ,
    rotY: playerYaw,
  };
}

/**
 * Builds a Free Fire Gloo Wall composed of curved Minecraft-style voxel ice cubes.
 * Local space: placed at (centerX, centerY, centerZ) with rotation.y = rotY,
 * curving across -Z (in front of player).
 */
export function createCurvedMinecraftGlooWall(
  mats: GlooWallMaterials,
  tier: MaterialType,
  options?: {
    centerX: number;
    centerY: number;
    centerZ: number;
    rotY: number;
    isGhost?: boolean;
    ghostValid?: boolean;
    groundAt?: (x: number, z: number) => number;
  }
): CurvedGlooWallBuild {
  const { blockGeo, crestGeo, baseGeo } = getIceGeometries();
  const group = new THREE.Group();
  const isGhost = !!options?.isGhost;
  const iceMat = isGhost
    ? options?.ghostValid === false
      ? mats.ghostInvalid
      : mats.ghostValid
    : mats[tier];

  const centerX = options?.centerX ?? 0;
  const centerY = options?.centerY ?? 0;
  const centerZ = options?.centerZ ?? 0;
  const rotY = options?.rotY ?? 0;

  group.position.set(centerX, centerY, centerZ);
  group.rotation.y = rotY;

  const hitMeshes: THREE.Mesh[] = [];
  const columns: GlooColumnCollider[] = [];

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);

  GLOO_COLUMN_OFFSETS.forEach((col, colIdx) => {
    // In Three.js local space with player facing -Z when rotY=0:
    // lx = sin(angle) * R, lz = -cos(angle) * R
    const lx = Math.sin(col.angle) * GLOO_ARC_RADIUS;
    const lz = -Math.cos(col.angle) * GLOO_ARC_RADIUS;

    // World coordinates of this column (for exact curved collision & floor stepping)
    const wx = centerX + (lx * cos + lz * sin);
    const wz = centerZ + (-lx * sin + lz * cos);

    // Slight terrain conform for sloped hills (Peak / hillsides)
    const localBaseOffset = options?.groundAt
      ? THREE.MathUtils.clamp(options.groundAt(wx, wz) - centerY, -1.2, 1.2)
      : 0;

    // Frosty snow/ice ground trim block
    if (!isGhost) {
      const baseMesh = new THREE.Mesh(baseGeo, mats.trim);
      baseMesh.position.set(lx, localBaseOffset + 0.09, lz);
      baseMesh.rotation.y = -col.angle;
      baseMesh.receiveShadow = true;
      group.add(baseMesh);
    }

    for (let row = 0; row < col.heightBlocks; row++) {
      const block = new THREE.Mesh(blockGeo, iceMat);
      block.position.set(lx, localBaseOffset + GLOO_BLOCK_H * 0.5 + row * GLOO_BLOCK_H, lz);
      block.rotation.y = -col.angle;
      if (!isGhost) {
        block.castShadow = true;
        block.receiveShadow = true;
      }
      group.add(block);
      hitMeshes.push(block);
    }

    // Center & inner crest frost cap for Free Fire shield silhouette
    if (!isGhost && (colIdx === 2 || colIdx === 3 || colIdx === 4)) {
      const crest = new THREE.Mesh(crestGeo, mats.trim);
      crest.position.set(
        lx,
        localBaseOffset + col.heightBlocks * GLOO_BLOCK_H + (colIdx === 3 ? 0.14 : 0.08),
        lz
      );
      crest.rotation.y = -col.angle;
      group.add(crest);
    }

    const totalH = col.heightBlocks * GLOO_BLOCK_H;
    columns.push({
      x: wx,
      z: wz,
      minY: centerY + localBaseOffset,
      maxY: centerY + localBaseOffset + totalH,
      halfW: GLOO_BLOCK_W * 0.52,
    });
  });

  return { group, columns, hitMeshes };
}

export function setGlooGhostMaterial(group: THREE.Group, mat: THREE.Material) {
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      (child as THREE.Mesh).material = mat;
    }
  });
}

export function collideGlooColumnsHorizontal(
  columnsList: GlooColumnCollider[][],
  x: number,
  y: number,
  z: number
): { x: number; z: number } {
  let rx = x;
  let rz = z;
  const pad = 0.44;
  for (const cols of columnsList) {
    for (const c of cols) {
      if (y < c.maxY - 0.65 && y + 1.7 > c.minY) {
        const hw = c.halfW + pad;
        if (rx > c.x - hw && rx < c.x + hw && rz > c.z - hw && rz < c.z + hw) {
          const dLeft = Math.abs(rx - (c.x - hw));
          const dRight = Math.abs(c.x + hw - rx);
          const dBack = Math.abs(rz - (c.z - hw));
          const dFront = Math.abs(c.z + hw - rz);
          const min = Math.min(dLeft, dRight, dBack, dFront);
          if (min === dLeft) rx = c.x - hw;
          else if (min === dRight) rx = c.x + hw;
          else if (min === dBack) rz = c.z - hw;
          else rz = c.z + hw;
        }
      }
    }
  }
  return { x: rx, z: rz };
}

export function getGlooColumnsFloorHeight(
  columnsList: GlooColumnCollider[][],
  x: number,
  z: number,
  curY: number
): number {
  let h = -Infinity;
  for (const cols of columnsList) {
    for (const c of cols) {
      const hw = c.halfW + 0.25;
      if (x >= c.x - hw && x <= c.x + hw && z >= c.z - hw && z <= c.z + hw) {
        if (curY >= c.maxY - 1.2) {
          h = Math.max(h, c.maxY);
        }
      }
    }
  }
  return h;
}
