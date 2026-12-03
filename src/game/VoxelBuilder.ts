import * as THREE from 'three';
import { CRAFTING_RECIPES } from '../data/catalog';
import { VoxelBlueprintId, VoxelMaterialType } from '../types/game';
import { createPixelArtTexture, createVoxelMaterial } from './ThreeUtils';

export const VOXEL_UNIT = 2.0;

export interface VoxelBlockMaterials {
  tronco: THREE.MeshStandardMaterial;
  pedra: THREE.MeshStandardMaterial;
  ferro: THREE.MeshStandardMaterial;
  cristal: THREE.MeshStandardMaterial;
  textures: THREE.CanvasTexture[];
}

export interface VoxelResourceNode {
  id: string;
  kind: VoxelMaterialType;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  collected: boolean;
  respawnTimer: number;
  mesh: THREE.Group;
}

export interface VoxelBoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  mat: VoxelMaterialType;
}

export interface CraftedStructureInstance {
  id: string;
  blueprintId: VoxelBlueprintId;
  primaryMat: VoxelMaterialType;
  hp: number;
  maxHp: number;
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  colliders: VoxelBoxCollider[];
}

export function createVoxelBlockMaterials(): VoxelBlockMaterials {
  const texWood = createPixelArtTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#9A6324';
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? '#7C4D18' : '#B57B35';
      ctx.fillRect(0, y, 16, 1);
    }
    for (let x = 0; x < 16; x += 4) {
      ctx.fillStyle = '#6B3E10';
      ctx.fillRect(x, 0, 1, 16);
    }
    ctx.strokeStyle = '#522E0A';
    ctx.strokeRect(0, 0, 16, 16);
  });

  const texStone = createPixelArtTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#71717A';
    ctx.fillRect(0, 0, 16, 16);
    const rects = [
      [1, 1, 6, 4, '#8A8A94'],
      [8, 1, 7, 5, '#5C5C66'],
      [1, 6, 8, 4, '#63636D'],
      [10, 7, 5, 4, '#8E8E98'],
      [2, 11, 6, 4, '#5E5E68'],
      [9, 12, 6, 3, '#7E7E88'],
    ] as const;
    for (const [rx, ry, rw, rh, col] of rects) {
      ctx.fillStyle = col;
      ctx.fillRect(rx, ry, rw, rh);
    }
    ctx.fillStyle = '#3F3F46';
    ctx.fillRect(0, 5, 16, 1);
    ctx.fillRect(0, 10, 16, 1);
  });

  const texIron = createPixelArtTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(2, 2, 12, 12);
    // Rivets in corners
    ctx.fillStyle = '#475569';
    ctx.fillRect(2, 2, 2, 2);
    ctx.fillRect(12, 2, 2, 2);
    ctx.fillRect(2, 12, 2, 2);
    ctx.fillRect(12, 12, 2, 2);
    // Diagonal metallic highlight
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(4, 4, 3, 2);
    ctx.fillRect(9, 9, 3, 2);
  });

  const texCrystal = createPixelArtTexture(16, 16, (ctx) => {
    ctx.fillStyle = '#0891B2';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(2, 2, 12, 12);
    ctx.fillStyle = '#A5F3FC';
    ctx.fillRect(4, 4, 8, 8);
    ctx.fillStyle = '#ECFEFF';
    ctx.fillRect(5, 5, 3, 3);
    ctx.fillRect(9, 9, 2, 2);
  });

  return {
    tronco: createVoxelMaterial({ map: texWood, roughness: 0.9 }),
    pedra: createVoxelMaterial({ map: texStone, roughness: 0.92 }),
    ferro: createVoxelMaterial({ map: texIron, roughness: 0.38, metalness: 0.65 }),
    cristal: createVoxelMaterial({
      map: texCrystal,
      emissive: '#06B6D4',
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.35,
    }),
    textures: [texWood, texStone, texIron, texCrystal],
  };
}

export function spawnVoxelResourceNode(
  scene: THREE.Scene,
  mats: VoxelBlockMaterials,
  id: string,
  kind: VoxelMaterialType,
  x: number,
  y: number,
  z: number
): VoxelResourceNode {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const cube = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), mats[kind]);
  cube.position.y = 0.95;
  cube.castShadow = true;
  cube.receiveShadow = true;
  g.add(cube);

  const ringColor =
    kind === 'tronco' ? '#F59E0B' : kind === 'pedra' ? '#CBD5E1' : kind === 'ferro' ? '#E2E8F0' : '#22D3EE';
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.92, 4),
    new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.rotation.z = Math.PI / 4;
  ring.position.y = 0.06;
  g.add(ring);

  scene.add(g);
  return {
    id,
    kind,
    x,
    y,
    z,
    hp: 60,
    maxHp: 60,
    collected: false,
    respawnTimer: 0,
    mesh: g,
  };
}

interface LocalVoxelCell {
  gx: number; // grid units (multiplied by VOXEL_UNIT)
  gy: number;
  gz: number;
  mat: VoxelMaterialType;
}

function getBlueprintCells(id: VoxelBlueprintId): LocalVoxelCell[] {
  switch (id) {
    case 'voxel_wood':
      return [{ gx: 0, gy: 0, gz: 0, mat: 'tronco' }];
    case 'voxel_stone':
      return [{ gx: 0, gy: 0, gz: 0, mat: 'pedra' }];
    case 'voxel_iron':
      return [{ gx: 0, gy: 0, gz: 0, mat: 'ferro' }];
    case 'voxel_crystal':
      return [{ gx: 0, gy: 0, gz: 0, mat: 'cristal' }];

    case 'struct_staircase': {
      // 4-step climbable voxel staircase extending forward (-gz in local space)
      const cells: LocalVoxelCell[] = [];
      for (let step = 0; step < 4; step++) {
        for (let w = -0.5; w <= 0.5; w += 1) {
          cells.push({ gx: w, gy: step, gz: -step, mat: step === 3 ? 'pedra' : 'tronco' });
          if (step >= 2) {
            cells.push({ gx: w, gy: step - 1, gz: -step, mat: 'pedra' });
          }
        }
      }
      return cells;
    }

    case 'struct_bridge': {
      // 5-block elevated voxel bridge (2 blocks wide) with side curbs
      const cells: LocalVoxelCell[] = [];
      for (let z = 0; z < 5; z++) {
        cells.push({ gx: -0.5, gy: 0, gz: -z, mat: z % 2 === 0 ? 'tronco' : 'ferro' });
        cells.push({ gx: 0.5, gy: 0, gz: -z, mat: z % 2 === 0 ? 'tronco' : 'ferro' });
      }
      return cells;
    }

    case 'struct_bunker': {
      // 3x3 Bunker with 2-tall walls and doorway opening on player side (+gz = 1)
      const cells: LocalVoxelCell[] = [];
      for (let x = -1; x <= 1; x++) {
        for (let z = -1; z <= 1; z++) {
          const isEdge = Math.abs(x) === 1 || Math.abs(z) === 1;
          if (!isEdge) continue;
          const isDoor = x === 0 && z === 1;
          if (!isDoor) {
            cells.push({ gx: x, gy: 0, gz: z, mat: 'pedra' });
            cells.push({ gx: x, gy: 1, gz: z, mat: Math.abs(x) === 1 && Math.abs(z) === 1 ? 'tronco' : 'pedra' });
          }
          // Battlement corners
          if (Math.abs(x) === 1 && Math.abs(z) === 1) {
            cells.push({ gx: x, gy: 2, gz: z, mat: 'tronco' });
          }
        }
      }
      return cells;
    }

    case 'struct_shield_wall': {
      // 3-wide, 2-tall armored wall with crystal core
      const cells: LocalVoxelCell[] = [];
      for (let x = -1; x <= 1; x++) {
        for (let y = 0; y <= 1; y++) {
          cells.push({
            gx: x,
            gy: y,
            gz: 0,
            mat: x === 0 && y === 1 ? 'cristal' : y === 0 ? 'pedra' : 'ferro',
          });
        }
      }
      return cells;
    }

    case 'struct_tower': {
      // 3-level Watchtower + exterior climbable steps on left side
      const cells: LocalVoxelCell[] = [];
      for (let y = 0; y < 3; y++) {
        cells.push({ gx: 0, gy: y, gz: 0, mat: 'pedra' });
        cells.push({ gx: 1, gy: y, gz: 0, mat: 'pedra' });
      }
      // Top platform 3x2
      for (let x = -0.5; x <= 1.5; x += 1) {
        for (let z = -0.5; z <= 0.5; z += 1) {
          cells.push({ gx: x, gy: 3, gz: z, mat: 'ferro' });
        }
      }
      // Climbable stair steps leading up
      cells.push({ gx: -1, gy: 0, gz: 1, mat: 'tronco' });
      cells.push({ gx: -1, gy: 1, gz: 0, mat: 'tronco' });
      cells.push({ gx: -1, gy: 2, gz: -1, mat: 'tronco' });
      return cells;
    }

    case 'struct_fortress': {
      // 3x3 Fortress with 3-tall armored corners, battlements, and glowing crystal beacon
      const cells: LocalVoxelCell[] = [];
      for (let x = -1; x <= 1; x++) {
        for (let z = -1; z <= 1; z++) {
          const isEdge = Math.abs(x) === 1 || Math.abs(z) === 1;
          if (!isEdge) continue;
          const isDoor = x === 0 && z === 1;
          if (!isDoor) {
            cells.push({ gx: x, gy: 0, gz: z, mat: 'ferro' });
            cells.push({ gx: x, gy: 1, gz: z, mat: 'pedra' });
          }
          if (Math.abs(x) === 1 && Math.abs(z) === 1) {
            cells.push({ gx: x, gy: 2, gz: z, mat: 'ferro' });
            cells.push({ gx: x, gy: 3, gz: z, mat: 'cristal' });
          }
        }
      }
      return cells;
    }
  }
}

export function buildCraftedVoxelStructure(
  scene: THREE.Scene,
  mats: VoxelBlockMaterials,
  blueprintId: VoxelBlueprintId,
  originX: number,
  originY: number,
  originZ: number,
  playerYaw: number
): CraftedStructureInstance {
  const recipe = CRAFTING_RECIPES.find((r) => r.id === blueprintId)!;
  const cells = getBlueprintCells(blueprintId);
  const snapYaw = Math.round(playerYaw / (Math.PI / 2)) * (Math.PI / 2);

  const cos = Math.cos(snapYaw);
  const sin = Math.sin(snapYaw);

  const group = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const colliders: VoxelBoxCollider[] = [];
  const boxGeo = new THREE.BoxGeometry(VOXEL_UNIT, VOXEL_UNIT, VOXEL_UNIT);
  const half = VOXEL_UNIT / 2;

  for (const cell of cells) {
    const lx = cell.gx * VOXEL_UNIT;
    const lz = cell.gz * VOXEL_UNIT;
    // Rotate local offset into world XZ
    const wx = originX + (lx * cos + lz * sin);
    const wz = originZ + (-lx * sin + lz * cos);
    const wy = originY + cell.gy * VOXEL_UNIT + half;

    const mesh = new THREE.Mesh(boxGeo, mats[cell.mat]);
    mesh.position.set(wx, wy, wz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    hitMeshes.push(mesh);

    colliders.push({
      minX: wx - half,
      maxX: wx + half,
      minY: wy - half,
      maxY: wy + half,
      minZ: wz - half,
      maxZ: wz + half,
      mat: cell.mat,
    });
  }

  scene.add(group);
  return {
    id: `vox_${Date.now()}_${Math.random()}`,
    blueprintId,
    primaryMat: cells[0]?.mat || 'pedra',
    hp: recipe.hp,
    maxHp: recipe.hp,
    group,
    hitMeshes,
    colliders,
  };
}

export function getVoxelStructuresFloorHeight(
  structures: CraftedStructureInstance[],
  x: number,
  z: number,
  curY: number
): number {
  let h = -Infinity;
  for (const st of structures) {
    for (const c of st.colliders) {
      if (x >= c.minX - 0.32 && x <= c.maxX + 0.32 && z >= c.minZ - 0.32 && z <= c.maxZ + 0.32) {
        if (curY >= c.maxY - 1.35) {
          h = Math.max(h, c.maxY);
        }
      }
    }
  }
  return h;
}

export function getVoxelStandingMaterial(
  structures: CraftedStructureInstance[],
  x: number,
  z: number,
  curY: number
): VoxelMaterialType | null {
  let bestY = -Infinity;
  let bestMat: VoxelMaterialType | null = null;
  for (const st of structures) {
    for (const c of st.colliders) {
      if (x >= c.minX - 0.35 && x <= c.maxX + 0.35 && z >= c.minZ - 0.35 && z <= c.maxZ + 0.35) {
        if (Math.abs(curY - c.maxY) < 0.35 && c.maxY > bestY) {
          bestY = c.maxY;
          bestMat = c.mat;
        }
      }
    }
  }
  return bestMat;
}

export function collideVoxelStructuresHorizontal(
  structures: CraftedStructureInstance[],
  x: number,
  y: number,
  z: number
): { x: number; z: number } {
  let rx = x;
  let rz = z;
  const pad = 0.45;
  for (const st of structures) {
    for (const c of st.colliders) {
      if (y < c.maxY - 0.85 && y + 1.75 > c.minY) {
        if (rx > c.minX - pad && rx < c.maxX + pad && rz > c.minZ - pad && rz < c.maxZ + pad) {
          const dLeft = Math.abs(rx - (c.minX - pad));
          const dRight = Math.abs(c.maxX + pad - rx);
          const dBack = Math.abs(rz - (c.minZ - pad));
          const dFront = Math.abs(c.maxZ + pad - rz);
          const min = Math.min(dLeft, dRight, dBack, dFront);
          if (min === dLeft) rx = c.minX - pad;
          else if (min === dRight) rx = c.maxX + pad;
          else if (min === dBack) rz = c.minZ - pad;
          else rz = c.maxZ + pad;
        }
      }
    }
  }
  return { x: rx, z: rz };
}
