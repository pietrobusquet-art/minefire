import * as THREE from 'three';
import { WEAPONS } from '../data/catalog';
import { VoxelMaterialType, WeaponDef } from '../types/game';
import {
  createBarkAndLeafTextureSets,
  createHouseWallTextureSet,
  createInteriorFloorTextureSet,
  createRockTextureSet,
  createRoofTileTextureSet,
  RealisticMaterialSet,
} from './ThreeUtils';

export interface BermudaPoiDef {
  id: string;
  name: string;
  shortName: string;
  x: number;
  z: number;
  radius: number;
  color: string;
}

export interface BermudaMansionDef {
  id: string;
  name: string;
  x: number;
  z: number;
}

export const BERMUDA_POIS: BermudaPoiDef[] = [
  { id: 'clock_tower', name: 'Clock Tower', shortName: 'CLOCK TOWER', x: 0, z: 90, radius: 165, color: '#FDE68A' },
  { id: 'peak', name: 'Peak', shortName: 'PEAK', x: 240, z: -460, radius: 185, color: '#FDBA74' },
  { id: 'factory', name: 'Factory', shortName: 'FACTORY', x: -320, z: 540, radius: 170, color: '#93C5FD' },
  { id: 'bimasakti', name: 'Bimasakti Strip', shortName: 'BIMASAKTI', x: -360, z: -120, radius: 160, color: '#E2E8F0' },
  { id: 'mill', name: 'Mill', shortName: 'MILL', x: 1100, z: -1060, radius: 165, color: '#FCD34D' },
  { id: 'shipyard', name: 'Shipyard', shortName: 'SHIPYARD', x: 80, z: -1520, radius: 175, color: '#7DD3FC' },
  { id: 'pochinok', name: 'Pochinok', shortName: 'POCHINOK', x: -440, z: 1180, radius: 165, color: '#FCA5A5' },
  { id: 'katulistiwa', name: 'Katulistiwa', shortName: 'KATULISTIWA', x: -1020, z: -740, radius: 165, color: '#C4B5FD' },
  { id: 'observatory', name: 'Observatory', shortName: 'OBSERVATORY', x: -1520, z: -220, radius: 155, color: '#A5F3FC' },
  { id: 'rim_nam', name: 'Rim Nam Village', shortName: 'RIM NAM', x: -1360, z: 1020, radius: 165, color: '#67E8F9' },
  { id: 'cape_town', name: 'Cape Town', shortName: 'CAPE TOWN', x: 1460, z: 310, radius: 165, color: '#6EE7B7' },
  { id: 'mars_electric', name: 'Mars Electric', shortName: 'MARS ELEC.', x: 780, z: 1280, radius: 165, color: '#A7F3D0' },
];

export const BERMUDA_MANSIONS: BermudaMansionDef[] = [
  { id: 'mansion_peak', name: 'Mansão de Peak', x: 240, z: -460 },
  { id: 'mansion_clock', name: 'Mansão Clock Norte', x: 92, z: 215 },
  { id: 'mansion_villa', name: 'Mansão Villa Real', x: -1240, z: -510 },
  { id: 'mansion_cape', name: 'Mansão Costa Dourada', x: 1320, z: 485 },
  { id: 'mansion_south', name: 'Mansão Fazenda Sul', x: 185, z: 1140 },
];

export const BERMUDA_ROADS: [number, number, number, number][] = [
  [0, 90, 240, -460],       // Clock Tower -> Peak
  [0, 90, -320, 540],       // Clock Tower -> Factory
  [0, 90, -360, -120],      // Clock Tower -> Bimasakti
  [-360, -120, -1020, -740],// Bimasakti -> Katulistiwa
  [-1020, -740, -1520, -220],// Katulistiwa -> Observatory
  [-320, 540, -440, 1180],  // Factory -> Pochinok
  [-440, 1180, -1360, 1020],// Pochinok -> Rim Nam
  [240, -460, 1100, -1060], // Peak -> Mill
  [240, -460, 80, -1520],   // Peak -> Shipyard
  [0, 90, 1460, 310],       // Clock Tower -> Cape Town
  [-320, 540, 780, 1280],   // Factory -> Mars Electric
  [780, 1280, 1460, 310],   // Mars Electric -> Cape Town
];

export interface BermudaBuildingBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface BermudaHarvestProp {
  id: string;
  kind: 'wood' | 'stone' | 'metal';
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  hp: number;
  mesh?: THREE.Group;
  instanceType?: 'tree' | 'rock';
  instanceIndex?: number;
  destroyed: boolean;
}

export interface BermudaWorldData {
  buildingColliders: BermudaBuildingBox[];
  buildingGrid: BermudaSpatialGrid;
  harvestProps: BermudaHarvestProp[];
  chestSpots: [number, number, number?][];
  indoorLootSpots: { x: number; y: number; z: number; kind: 'weapon' | 'heal' }[];
  ammoSpots: [number, number][];
  slurpSpots: [number, number][];
  campfireSpots: [number, number][];
  padSpots: [number, number][];
  vendSpots: { pos: [number, number]; weapon: WeaponDef; cost: number }[];
  vanSpots: [number, number][];
  llamaSpots: [number, number][];
  voxelSpots: [number, number][];
  vehicleSpots: { x: number; z: number; yaw: number; kind: 'car' | 'moto' }[];
  disposableTextures: THREE.Texture[];
  destroyInstancedProp: (prop: BermudaHarvestProp) => void;
}

const GRID_MIN = -2400;
const GRID_CELL_SIZE = 36;
const GRID_COLS = Math.ceil(4800 / GRID_CELL_SIZE); // 134 x 134 cells

function toGridCell(v: number): number {
  const c = Math.floor((v - GRID_MIN) / GRID_CELL_SIZE);
  return c < 0 ? 0 : c >= GRID_COLS ? GRID_COLS - 1 : c;
}

export class BermudaSpatialGrid {
  private cells: BermudaBuildingBox[][];

  constructor() {
    this.cells = Array.from({ length: GRID_COLS * GRID_COLS }, () => []);
  }

  public insert(box: BermudaBuildingBox): void {
    const minCX = toGridCell(box.minX);
    const maxCX = toGridCell(box.maxX);
    const minCZ = toGridCell(box.minZ);
    const maxCZ = toGridCell(box.maxZ);
    for (let cz = minCZ; cz <= maxCZ; cz++) {
      const rowOffset = cz * GRID_COLS;
      for (let cx = minCX; cx <= maxCX; cx++) {
        this.cells[rowOffset + cx].push(box);
      }
    }
  }

  public overlapsXZ(x: number, z: number, halfW: number, halfD: number, pad: number): boolean {
    const minX = x - halfW - pad;
    const maxX = x + halfW + pad;
    const minZ = z - halfD - pad;
    const maxZ = z + halfD + pad;
    const minCX = toGridCell(minX);
    const maxCX = toGridCell(maxX);
    const minCZ = toGridCell(minZ);
    const maxCZ = toGridCell(maxZ);
    for (let cz = minCZ; cz <= maxCZ; cz++) {
      const rowOffset = cz * GRID_COLS;
      for (let cx = minCX; cx <= maxCX; cx++) {
        const list = this.cells[rowOffset + cx];
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (maxX > b.minX && minX < b.maxX && maxZ > b.minZ && minZ < b.maxZ) {
            return true;
          }
        }
      }
    }
    return false;
  }

  public isInside(x: number, z: number, pad = 2.0): boolean {
    return this.overlapsXZ(x, z, 0, 0, pad);
  }

  public getRoofHeight(x: number, z: number, currentY: number, baseFloor: number): number {
    let h = baseFloor;
    const minCX = toGridCell(x - 0.35);
    const maxCX = toGridCell(x + 0.35);
    const minCZ = toGridCell(z - 0.35);
    const maxCZ = toGridCell(z + 0.35);
    for (let cz = minCZ; cz <= maxCZ; cz++) {
      const rowOffset = cz * GRID_COLS;
      for (let cx = minCX; cx <= maxCX; cx++) {
        const list = this.cells[rowOffset + cx];
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (
            x >= b.minX - 0.3 &&
            x <= b.maxX + 0.3 &&
            z >= b.minZ - 0.3 &&
            z <= b.maxZ + 0.3 &&
            currentY >= b.maxY - 1.35 &&
            b.maxY > h
          ) {
            h = b.maxY;
          }
        }
      }
    }
    return h;
  }

  public isStandingOnBuilding(x: number, y: number, z: number): boolean {
    const cx = toGridCell(x);
    const cz = toGridCell(z);
    const list = this.cells[cz * GRID_COLS + cx];
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (x >= b.minX - 0.3 && x <= b.maxX + 0.3 && z >= b.minZ - 0.3 && z <= b.maxZ + 0.3 && y >= b.maxY - 0.5) {
        return true;
      }
    }
    return false;
  }

  public collideHorizontal(x: number, y: number, z: number, pad = 0.55): { x: number; z: number } {
    let rx = x;
    let rz = z;
    const minCX = toGridCell(rx - pad - 1.0);
    const maxCX = toGridCell(rx + pad + 1.0);
    const minCZ = toGridCell(rz - pad - 1.0);
    const maxCZ = toGridCell(rz + pad + 1.0);
    for (let cz = minCZ; cz <= maxCZ; cz++) {
      const rowOffset = cz * GRID_COLS;
      for (let cx = minCX; cx <= maxCX; cx++) {
        const list = this.cells[rowOffset + cx];
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (y < b.maxY - 0.98 && y + 1.8 > b.minY) {
            if (rx > b.minX - pad && rx < b.maxX + pad && rz > b.minZ - pad && rz < b.maxZ + pad) {
              const dLeft = Math.abs(rx - (b.minX - pad));
              const dRight = Math.abs(b.maxX + pad - rx);
              const dBack = Math.abs(rz - (b.minZ - pad));
              const dFront = Math.abs(b.maxZ + pad - rz);
              const min = Math.min(dLeft, dRight, dBack, dFront);
              if (min === dLeft) rx = b.minX - pad;
              else if (min === dRight) rx = b.maxX + pad;
              else if (min === dBack) rz = b.minZ - pad;
              else rz = b.maxZ + pad;
            }
          }
        }
      }
    }
    return { x: rx, z: rz };
  }

  public hitTestPoint(x: number, y: number, z: number): boolean {
    const cx = toGridCell(x);
    const cz = toGridCell(z);
    const list = this.cells[cz * GRID_COLS + cx];
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY && z >= b.minZ && z <= b.maxZ) {
        return true;
      }
    }
    return false;
  }

  public raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): number | null {
    let bestT = maxDist;
    let hit = false;
    const invX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e9;
    const invY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e9;
    const invZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e9;

    let cx = toGridCell(origin.x);
    let cz = toGridCell(origin.z);

    const stepX = dir.x > 1e-6 ? 1 : dir.x < -1e-6 ? -1 : 0;
    const stepZ = dir.z > 1e-6 ? 1 : dir.z < -1e-6 ? -1 : 0;

    const tDeltaX = stepX !== 0 ? Math.abs(GRID_CELL_SIZE / dir.x) : 1e9;
    const tDeltaZ = stepZ !== 0 ? Math.abs(GRID_CELL_SIZE / dir.z) : 1e9;

    const nextBoundX = GRID_MIN + (cx + (stepX > 0 ? 1 : 0)) * GRID_CELL_SIZE;
    const nextBoundZ = GRID_MIN + (cz + (stepZ > 0 ? 1 : 0)) * GRID_CELL_SIZE;
    let tMaxX = stepX !== 0 ? Math.max(0, (nextBoundX - origin.x) / dir.x) : 1e9;
    let tMaxZ = stepZ !== 0 ? Math.max(0, (nextBoundZ - origin.z) / dir.z) : 1e9;

    const maxSteps = Math.ceil(maxDist / GRID_CELL_SIZE) * 2 + 8;

    for (let s = 0; s < maxSteps; s++) {
      const list = this.cells[cz * GRID_COLS + cx];
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const tx1 = (b.minX - origin.x) * invX;
        const tx2 = (b.maxX - origin.x) * invX;
        let tmin = Math.min(tx1, tx2);
        let tmax = Math.max(tx1, tx2);

        const ty1 = (b.minY - origin.y) * invY;
        const ty2 = (b.maxY - origin.y) * invY;
        tmin = Math.max(tmin, Math.min(ty1, ty2));
        tmax = Math.min(tmax, Math.max(ty1, ty2));

        const tz1 = (b.minZ - origin.z) * invZ;
        const tz2 = (b.maxZ - origin.z) * invZ;
        tmin = Math.max(tmin, Math.min(tz1, tz2));
        tmax = Math.min(tmax, Math.max(tz1, tz2));

        if (tmax >= Math.max(0.25, tmin) && tmin < bestT) {
          bestT = Math.max(0.25, tmin);
          hit = true;
        }
      }

      const nextExitT = tMaxX < tMaxZ ? tMaxX : tMaxZ;
      if ((hit && bestT <= nextExitT) || nextExitT > maxDist) {
        break;
      }

      if (tMaxX < tMaxZ) {
        tMaxX += tDeltaX;
        cx += stepX;
        if (cx < 0 || cx >= GRID_COLS) break;
      } else {
        tMaxZ += tDeltaZ;
        cz += stepZ;
        if (cz < 0 || cz >= GRID_COLS) break;
      }
    }

    return hit ? bestT : null;
  }
}

const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

function smoothStep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function distToSegment(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
  const vx = x2 - x1;
  const vz = z2 - z1;
  const lenSq = vx * vx + vz * vz || 1;
  const t = THREE.MathUtils.clamp(((px - x1) * vx + (pz - z1) * vz) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + vx * t), pz - (z1 + vz * t));
}

function isNearRoad(x: number, z: number, minDist = 11.5): boolean {
  for (const [x1, z1, x2, z2] of BERMUDA_ROADS) {
    if (distToSegment(x, z, x1, z1, x2, z2) < minDist) return true;
  }
  return false;
}

/**
 * Huge 5200x5200m Free Fire Bermuda terrain elevation function.
 * Includes elevated Peak plateau, Mill & Observatory hills, flattened urban POIs & mansion estates,
 * Rim Nam coastal lagoon, and coastal beaches beyond r = 1850m.
 */
export function bermudaGroundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);

  // Rolling tropical island topography
  let h =
    Math.sin(x * 0.0042) * Math.cos(z * 0.0042) * 9.5 +
    Math.sin(x * 0.011 + 1.4) * Math.sin(z * 0.0095) * 3.8 +
    Math.cos((x - z) * 0.0032) * 4.6 +
    2.4;

  // 1. PEAK Mountain Plateau (240, -460) -> dramatic +25.5m hilltop
  const dPeak = Math.hypot(x - 240, z + 460);
  if (dPeak < 260) {
    const t = 1 - smoothStep(85, 260, dPeak);
    h = THREE.MathUtils.lerp(h, 25.5, t);
  }

  // 2. MILL Hilltop (1100, -1060) -> +16m
  const dMill = Math.hypot(x - 1100, z + 1060);
  if (dMill < 210) {
    const t = 1 - smoothStep(65, 210, dMill);
    h = THREE.MathUtils.lerp(h, 16.0, t);
  }

  // 3. OBSERVATORY Cliff (-1520, -220) -> +14m
  const dObs = Math.hypot(x + 1520, z + 220);
  if (dObs < 180) {
    const t = 1 - smoothStep(55, 180, dObs);
    h = THREE.MathUtils.lerp(h, 14.0, t);
  }

  // 4. RIM NAM Shallow Lagoon (-1360, 1020) -> -1.45m water bay
  const dRim = Math.hypot(x + 1360, z - 1020);
  if (dRim < 165) {
    const t = 1 - smoothStep(65, 165, dRim);
    h = THREE.MathUtils.lerp(h, -1.45, t);
  }

  // 5. Flattened Urban & Mansion Pads
  const flatPads: [number, number, number, number][] = [
    [0, 90, 145, 2.2],         // Clock Tower
    [-320, 540, 140, 2.0],     // Factory
    [-360, -120, 130, 2.2],    // Bimasakti
    [-440, 1180, 125, 2.4],    // Pochinok
    [-1020, -740, 125, 3.0],   // Katulistiwa
    [1460, 310, 125, 1.8],     // Cape Town
    [780, 1280, 125, 2.0],     // Mars Electric
    [80, -1520, 135, 0.8],     // Shipyard shoreline
    [92, 215, 72, 2.4],        // Mansão Clock Norte
    [-1240, -510, 76, 6.2],    // Mansão Villa Real
    [1320, 485, 76, 3.2],      // Mansão Costa Dourada
    [185, 1140, 76, 3.4],      // Mansão Fazenda Sul
  ];
  for (const [px, pz, rad, targetH] of flatPads) {
    const d = Math.hypot(x - px, z - pz);
    if (d < rad) {
      const t = 1 - smoothStep(rad * 0.48, rad, d);
      h = THREE.MathUtils.lerp(h, targetH, t);
    }
  }

  // 6. Island coastline slope beyond r = 1780m (huge ~3600m wide Bermuda island)
  const coastEdge = 1780 + Math.sin(Math.atan2(z, x) * 5) * 95 + Math.cos(Math.atan2(z, x) * 3) * 70;
  if (dist > coastEdge) {
    h -= (dist - coastEdge) * 0.11;
  }

  return Math.max(-3.2, h);
}

export function getBermudaPoiName(x: number, z: number): string {
  for (const m of BERMUDA_MANSIONS) {
    if (Math.hypot(x - m.x, z - m.z) <= 52) {
      return m.name;
    }
  }
  for (const poi of BERMUDA_POIS) {
    if (Math.hypot(x - poi.x, z - poi.z) <= poi.radius) {
      return poi.name;
    }
  }
  if (Math.hypot(x, z) > 1680) return 'Costa de Bermuda';
  return 'Ilha de Bermuda';
}

export function buildBermudaWorld(
  scene: THREE.Scene,
  buildTextureSets: Record<'wood' | 'stone' | 'metal', RealisticMaterialSet>,
  buildMaterials: Record<'wood' | 'stone' | 'metal', THREE.MeshStandardMaterial>,
  maxAniso = 4
): BermudaWorldData {
  const buildingColliders: BermudaBuildingBox[] = [];
  const buildingGrid = new BermudaSpatialGrid();
  const exclusionGrid = new BermudaSpatialGrid();
  const addCollider = (box: BermudaBuildingBox) => {
    buildingColliders.push(box);
    buildingGrid.insert(box);
  };
  const addExclusion = (box: BermudaBuildingBox) => {
    exclusionGrid.insert(box);
  };
  const harvestProps: BermudaHarvestProp[] = [];
  const chestSpots: [number, number, number?][] = [];
  const indoorLootSpots: { x: number; y: number; z: number; kind: 'weapon' | 'heal' }[] = [];

  const wallTex = createHouseWallTextureSet(maxAniso);
  const roofTex = createRoofTileTextureSet(maxAniso);
  const floorTex = createInteriorFloorTextureSet(maxAniso);
  const rockTex = createRockTextureSet(maxAniso);
  const foliageTex = createBarkAndLeafTextureSets(maxAniso);
  const disposableTextures: THREE.Texture[] = [
    wallTex.map,
    wallTex.bumpMap,
    roofTex.map,
    roofTex.bumpMap,
    floorTex.map,
    floorTex.bumpMap,
    rockTex.map,
    rockTex.bumpMap,
    foliageTex.bark.map,
    foliageTex.bark.bumpMap,
    foliageTex.leaf.map,
    foliageTex.leaf.bumpMap,
  ];

  // Shared Architectural Materials
  const wallCreamMat = new THREE.MeshStandardMaterial({
    color: '#EDE9DC',
    map: wallTex.map,
    bumpMap: wallTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.78,
  });
  const wallOchreMat = new THREE.MeshStandardMaterial({
    color: '#D9A760',
    map: wallTex.map,
    bumpMap: wallTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.76,
  });
  const brickRedMat = new THREE.MeshStandardMaterial({
    color: '#9A3412',
    map: buildTextureSets.stone.map,
    bumpMap: buildTextureSets.stone.bumpMap,
    bumpScale: 0.06,
    roughness: 0.82,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: '#64748B',
    map: buildTextureSets.stone.map,
    bumpMap: buildTextureSets.stone.bumpMap,
    bumpScale: 0.05,
    roughness: 0.84,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: '#F8FAFC',
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.35,
    metalness: 0.08,
  });
  const poolWaterMat = new THREE.MeshStandardMaterial({
    color: '#06B6D4',
    emissive: '#0891B2',
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.35,
  });
  const roofTerracottaMat = new THREE.MeshStandardMaterial({
    color: '#B91C1C',
    map: roofTex.map,
    bumpMap: roofTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.7,
  });
  const roofSlateMat = new THREE.MeshStandardMaterial({
    color: '#1E293B',
    map: roofTex.map,
    bumpMap: roofTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.62,
    metalness: 0.25,
  });
  const roofTealMat = new THREE.MeshStandardMaterial({
    color: '#0F766E',
    map: roofTex.map,
    bumpMap: roofTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.66,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    map: buildTextureSets.metal.map,
    bumpMap: buildTextureSets.metal.bumpMap,
    bumpScale: 0.04,
    roughness: 0.4,
    metalness: 0.75,
  });
  const rustOrangeMat = new THREE.MeshStandardMaterial({
    color: '#C2410C',
    map: buildTextureSets.metal.map,
    bumpMap: buildTextureSets.metal.bumpMap,
    bumpScale: 0.04,
    roughness: 0.5,
    metalness: 0.6,
  });
  const greenSiloMat = new THREE.MeshStandardMaterial({
    color: '#15803D',
    map: buildTextureSets.metal.map,
    roughness: 0.45,
    metalness: 0.35,
  });
  const glassWinMat = new THREE.MeshStandardMaterial({ color: '#93C5FD', roughness: 0.18, metalness: 0.7 });
  const goldClockMat = new THREE.MeshStandardMaterial({
    color: '#FEF08A',
    emissive: '#F59E0B',
    emissiveIntensity: 0.7,
    roughness: 0.2,
  });
  const whiteDomeMat = new THREE.MeshStandardMaterial({
    color: '#F8FAFC',
    map: wallTex.map,
    roughness: 0.38,
    metalness: 0.18,
  });

  const addSolidBox = (
    parent: THREE.Object3D,
    wx: number,
    baseY: number,
    wz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    localX = 0,
    localY = h / 2,
    localZ = 0,
    collide = true
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(localX, localY, localZ);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    if (collide) {
      const worldCenterY = baseY + localY;
      addCollider({
        minX: wx + localX - w / 2,
        maxX: wx + localX + w / 2,
        minY: worldCenterY - h / 2,
        maxY: worldCenterY + h / 2,
        minZ: wz + localZ - d / 2,
        maxZ: wz + localZ + d / 2,
      });
    }
    return m;
  };

  // =========================================================
  // 0. ROAD NETWORK CONNECTING ALL 12 BERMUDA POIs
  // =========================================================
  const roadMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    bumpMap: buildTextureSets.stone.bumpMap,
    bumpScale: 0.04,
    roughness: 0.9,
  });
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#FDE047' });
  for (const [x1, z1, x2, z2] of BERMUDA_ROADS) {
    const steps = 16;
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      const mx = THREE.MathUtils.lerp(x1, x2, (t0 + t1) * 0.5);
      const mz = THREE.MathUtils.lerp(z1, z2, (t0 + t1) * 0.5);
      const p0y = bermudaGroundHeightAt(THREE.MathUtils.lerp(x1, x2, t0), THREE.MathUtils.lerp(z1, z2, t0));
      const p1y = bermudaGroundHeightAt(THREE.MathUtils.lerp(x1, x2, t1), THREE.MathUtils.lerp(z1, z2, t1));
      const my = (p0y + p1y) * 0.5;
      if (my < -0.4) continue;
      const dx = (x2 - x1) / steps;
      const dz = (z2 - z1) / steps;
      const segLen = Math.hypot(dx, p1y - p0y, dz) + 1.2;
      const yaw = Math.atan2(dx, dz);
      const pitch = -Math.atan2(p1y - p0y, Math.hypot(dx, dz));

      const seg = new THREE.Mesh(new THREE.BoxGeometry(11, 0.24, segLen), roadMat);
      seg.position.set(mx, my + 0.06, mz);
      seg.rotation.order = 'YXZ';
      seg.rotation.y = yaw;
      seg.rotation.x = pitch;
      seg.receiveShadow = true;
      scene.add(seg);

      if (s % 2 === 0) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, segLen * 0.55), stripeMat);
        line.position.copy(seg.position);
        line.position.y += 0.03;
        line.rotation.copy(seg.rotation);
        scene.add(line);
      }
    }
  }

  // =========================================================
  // 5 GRAND MANSIONS (MANSÕES ICÔNICAS DE BERMUDA)
  // =========================================================
  const buildGrandMansion = (
    mx: number,
    mz: number,
    wallMat: THREE.Material,
    accentMat: THREE.Material,
    roofMat: THREE.Material,
    variant: 'colonial' | 'aristocrat' | 'modern' | 'coastal' | 'hacienda'
  ) => {
    const baseY = bermudaGroundHeightAt(mx, mz);
    const grp = new THREE.Group();
    grp.position.set(mx, baseY, mz);

    // Grand Marble Courtyard Plinth (walkable floor at localY = 0.8)
    addSolidBox(grp, mx, baseY, mz, 42, 0.8, 34, concreteMat, 0, 0.4, 0);
    // Front Courtyard Approach Step so uphill/downhill approaches always climb smoothly
    addSolidBox(grp, mx, baseY, mz, 10, 0.65, 2.2, marbleMat, 0, 0.05, 17.6);

    // --- ENTERABLE CENTRAL MANSION HALL (24m x 10.5m x 16m centered at z = -2, i.e. X=-12..12, Z=-10..+6) ---
    // Ground Floor Walls (height 5.4m, from y=0.8 to y=6.2)
    // Front wall (z = +5.8) with grand 4.4m wide central archway
    addSolidBox(grp, mx, baseY, mz, 9.8, 5.4, 0.48, wallMat, -7.1, 3.5, 5.8);
    addSolidBox(grp, mx, baseY, mz, 9.8, 5.4, 0.48, wallMat, 7.1, 3.5, 5.8);
    addSolidBox(grp, mx, baseY, mz, 4.4, 1.4, 0.48, wallMat, 0, 5.5, 5.8);
    // Back wall (z = -9.8) with 3.4m rear garden doorway
    addSolidBox(grp, mx, baseY, mz, 10.3, 5.4, 0.48, wallMat, -6.85, 3.5, -9.8);
    addSolidBox(grp, mx, baseY, mz, 10.3, 5.4, 0.48, wallMat, 6.85, 3.5, -9.8);
    addSolidBox(grp, mx, baseY, mz, 3.4, 1.4, 0.48, wallMat, 0, 5.5, -9.8);
    // Side walls (x = ±11.76) with 3.6m wide archways into Left & Right Mansion Wings
    for (const sx of [-11.76, 11.76]) {
      addSolidBox(grp, mx, baseY, mz, 0.48, 5.4, 6.2, wallMat, sx, 3.5, -6.9);
      addSolidBox(grp, mx, baseY, mz, 0.48, 5.4, 6.2, wallMat, sx, 3.5, 2.9);
      addSolidBox(grp, mx, baseY, mz, 0.48, 1.4, 3.6, wallMat, sx, 5.5, -2.0);
    }

    // Interior Grand Staircase inside Central Hall up to 2nd Floor (leaving stairwell clear on right)
    for (let st = 0; st < 8; st++) {
      addSolidBox(grp, mx, baseY, mz, 2.6, 0.65, 1.6, marbleMat, 7.8, 1.12 + st * 0.62, 3.2 - st * 1.35);
    }

    // 2nd Floor Slab (y=5.8) inside Central Hall (split around stairwell at x=6.5..9.1, z=-7.5..+3.5)
    addSolidBox(grp, mx, baseY, mz, 17.5, 0.55, 15.6, marbleMat, -3.0, 5.8, -2.0);
    addSolidBox(grp, mx, baseY, mz, 5.8, 0.55, 3.2, marbleMat, 8.8, 5.8, -8.2);
    addSolidBox(grp, mx, baseY, mz, 5.8, 0.55, 2.6, marbleMat, 8.8, 5.8, 4.5);

    // 2nd Floor Walls (from y=6.05 to y=11.3) with Balcony Doorway (z=+5.8) + Back Windows
    addSolidBox(grp, mx, baseY, mz, 9.8, 5.2, 0.48, wallMat, -7.1, 8.65, 5.8);
    addSolidBox(grp, mx, baseY, mz, 9.8, 5.2, 0.48, wallMat, 7.1, 8.65, 5.8);
    addSolidBox(grp, mx, baseY, mz, 4.4, 1.3, 0.48, wallMat, 0, 10.6, 5.8);
    addSolidBox(grp, mx, baseY, mz, 24, 1.4, 0.48, wallMat, 0, 6.75, -9.8);
    addSolidBox(grp, mx, baseY, mz, 24, 1.6, 0.48, wallMat, 0, 10.5, -9.8);
    addSolidBox(grp, mx, baseY, mz, 0.48, 5.2, 16, wallMat, -11.76, 8.65, -2);
    addSolidBox(grp, mx, baseY, mz, 0.48, 5.2, 16, wallMat, 11.76, 8.65, -2);
    // 2nd Floor Ceiling Slab (walkable penthouse roof floor)
    addSolidBox(grp, mx, baseY, mz, 24, 0.55, 16, marbleMat, 0, 11.3, -2);

    // --- ENTERABLE LEFT & RIGHT WINGS (9m x 8.2m x 13m at x=±15.5, z=0) ---
    for (const sideSign of [-1, 1]) {
      const wx = sideSign * 15.5;
      const outerX = sideSign * 19.76;
      // Front & Back Wing walls with 2.8m doorways
      addSolidBox(grp, mx, baseY, mz, 3.1, 8.2, 0.45, accentMat, wx - 2.95, 4.9, 6.28);
      addSolidBox(grp, mx, baseY, mz, 3.1, 8.2, 0.45, accentMat, wx + 2.95, 4.9, 6.28);
      addSolidBox(grp, mx, baseY, mz, 2.8, 4.6, 0.45, accentMat, wx, 6.7, 6.28);
      addSolidBox(grp, mx, baseY, mz, 9, 8.2, 0.45, accentMat, wx, 4.9, -6.28);
      // Outer Wing wall with open window
      addSolidBox(grp, mx, baseY, mz, 0.45, 2.0, 13, accentMat, outerX, 1.8, 0);
      addSolidBox(grp, mx, baseY, mz, 0.45, 3.4, 13, accentMat, outerX, 7.3, 0);
      // Wing roof slab
      addSolidBox(grp, mx, baseY, mz, 9, 0.5, 13, accentMat, wx, 8.85, 0);
    }

    // Grand 2nd-Floor Front Balcony Terrace (walkable)
    addSolidBox(grp, mx, baseY, mz, 26, 0.65, 5.2, marbleMat, 0, 5.8, 8.5);
    // Portico Columns supporting front balcony
    for (const px of [-10, -4, 4, 10]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 5.2, 10), marbleMat);
      col.position.set(px, 3.2, 10.2);
      col.castShadow = true;
      grp.add(col);
    }

    // Climbable Grand Exterior Staircase (left-front up to 2nd floor terrace & wing roof)
    for (let st = 0; st < 8; st++) {
      addSolidBox(grp, mx, baseY, mz, 4.0, 0.72, 1.85, marbleMat, -15.5, 1.15 + st * 0.66, 9.5 + (7 - st) * 1.45);
    }
    // Second Stair Flight to Central Rooftop Penthouse Terrace
    for (let st = 0; st < 7; st++) {
      addSolidBox(grp, mx, baseY, mz, 3.2, 0.72, 1.85, concreteMat, 14.5, 6.2 + st * 0.7, -8.5 + st * 1.75);
    }

    // Double-story Window Trim Bands (non-blocking)
    for (const wy of [3.8, 8.5]) {
      const wBand = new THREE.Mesh(new THREE.BoxGeometry(24.15, 0.25, 16.15), goldClockMat);
      wBand.position.set(0, wy, -2);
      grp.add(wBand);
    }

    // Main Mansions Roofs (variant styles)
    if (variant === 'modern') {
      // Modern cantilevered pergola + glass penthouse skylight
      addSolidBox(grp, mx, baseY, mz, 26, 0.6, 18, concreteMat, 0, 11.6, -2);
      addSolidBox(grp, mx, baseY, mz, 10, 3.2, 8, glassWinMat, 0, 13.5, -2);
      addSolidBox(grp, mx, baseY, mz, 12, 0.45, 10, marbleMat, 0, 15.3, -2);
    } else {
      const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(18.5, 5.6, 4), roofMat);
      mainRoof.position.set(0, 14.4, -2);
      mainRoof.rotation.y = Math.PI / 4;
      mainRoof.castShadow = true;
      grp.add(mainRoof);

      for (const wx of [-15.5, 15.5]) {
        const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(9.2, 3.6, 4), roofMat);
        wingRoof.position.set(wx, 10.9, 0);
        wingRoof.rotation.y = Math.PI / 4;
        wingRoof.castShadow = true;
        grp.add(wingRoof);
      }

      if (variant === 'aristocrat' || variant === 'hacienda') {
        // Twin ornamental corner lookout turrets
        for (const tx of [-15.5, 15.5]) {
          const spire = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.8, 6), goldClockMat);
          spire.position.set(tx, 14.4, -4);
          grp.add(spire);
        }
      }
    }

    // Front Courtyard Swimming Pool & Low Perimeter Walls
    const poolFrame = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.45, 6.8), marbleMat);
    poolFrame.position.set(0, 0.9, 13.8);
    grp.add(poolFrame);
    const poolWater = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.52, 5.4), poolWaterMat);
    poolWater.position.set(0, 0.92, 13.8);
    grp.add(poolWater);

    // Courtyard Low Cover Walls
    addSolidBox(grp, mx, baseY, mz, 12, 1.7, 0.8, wallMat, -13.5, 1.65, 16.5);
    addSolidBox(grp, mx, baseY, mz, 12, 1.7, 0.8, wallMat, 13.5, 1.65, 16.5);

    scene.add(grp);

    // Guaranteed High-Value Mansion Loot Chests (indoor lobby + 2nd floor + terrace)
    chestSpots.push([mx - 2.5, mz - 2.0, baseY + 0.82]);
    chestSpots.push([mx, mz + 9.2, baseY + 6.15]);
    chestSpots.push([mx - 15.5, mz, baseY + 0.82]);
    chestSpots.push([mx + 8, mz + 13.5, baseY + 0.85]);
  };

  // Build the 5 Grand Mansions across Bermuda!
  buildGrandMansion(240, -460, wallCreamMat, marbleMat, roofTerracottaMat, 'colonial');     // 1. Mansão de Peak
  buildGrandMansion(92, 215, brickRedMat, wallCreamMat, roofSlateMat, 'aristocrat');       // 2. Mansão Clock Tower Norte
  buildGrandMansion(-1240, -510, marbleMat, concreteMat, roofSlateMat, 'modern');          // 3. Mansão Villa Real
  buildGrandMansion(1320, 485, wallCreamMat, wallOchreMat, roofTealMat, 'coastal');        // 4. Mansão Costa Dourada
  buildGrandMansion(185, 1140, wallOchreMat, brickRedMat, roofTerracottaMat, 'hacienda');  // 5. Mansão Fazenda Sul

  // =========================================================
  // 1. CLOCK TOWER (0, 90) — Iconic Center of Bermuda
  // =========================================================
  {
    const cx = 0;
    const cz = 90;
    const baseY = bermudaGroundHeightAt(cx, cz);
    const grp = new THREE.Group();
    grp.position.set(cx, baseY, cz);

    addSolidBox(grp, cx, baseY, cz, 12, 14, 12, brickRedMat, 0, 7, 0);
    addSolidBox(grp, cx, baseY, cz, 8.4, 12, 8.4, wallCreamMat, 0, 20, 0);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(6.6, 8.5, 4), roofSlateMat);
    spire.position.y = 30.2;
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = true;
    grp.add(spire);

    for (const [ox, oz, ry] of [
      [0, 4.3, 0],
      [0, -4.3, 0],
      [4.3, 0, Math.PI / 2],
      [-4.3, 0, Math.PI / 2],
    ]) {
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.25, 16), goldClockMat);
      dial.rotation.x = Math.PI / 2;
      dial.rotation.z = ry;
      dial.position.set(ox, 22, oz);
      grp.add(dial);
    }
    scene.add(grp);
  }

  // =========================================================
  // 2. FACTORY (-320, 540) — Giant Warehouse + Climbable Roof + Smokestacks
  // =========================================================
  {
    const fx = -320;
    const fz = 540;
    const baseY = bermudaGroundHeightAt(fx, fz);
    const grp = new THREE.Group();
    grp.position.set(fx, baseY, fz);

    addSolidBox(grp, fx, baseY, fz, 48, 11, 36, concreteMat, 0, 5.5, 0);
    addSolidBox(grp, fx, baseY, fz, 4.5, 2.2, 4.5, rustOrangeMat, -12, 12.1, -6);
    addSolidBox(grp, fx, baseY, fz, 5.5, 2.2, 3.2, steelMat, 10, 12.1, 7);
    addSolidBox(grp, fx, baseY, fz, 3.6, 1.8, 3.6, buildMaterials.wood, 0, 11.9, 0);

    for (let s = 0; s < 15; s++) {
      addSolidBox(
        grp,
        fx,
        baseY,
        fz,
        4.6,
        0.74,
        2.2,
        rustOrangeMat,
        26.3,
        0.37 + s * 0.74,
        15 - s * 1.9
      );
    }

    for (const sx of [-18, -8]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.3, 32, 12), brickRedMat);
      stack.position.set(sx, 16, -24);
      stack.castShadow = true;
      grp.add(stack);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 3, 12), goldClockMat);
      band.position.set(sx, 28, -24);
      grp.add(band);
    }

    for (let i = 0; i < 3; i++) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 15, 14), greenSiloMat);
      silo.position.set(-31, 7.5, -10 + i * 10);
      silo.castShadow = true;
      grp.add(silo);
      addCollider({
        minX: fx - 34.4,
        maxX: fx - 27.6,
        minY: baseY,
        maxY: baseY + 15,
        minZ: fz - 10 + i * 10 - 3.4,
        maxZ: fz - 10 + i * 10 + 3.4,
      });
    }

    addSolidBox(grp, fx, baseY, fz, 8, 3.4, 3.5, steelMat, -12, 1.7, 26);
    addSolidBox(grp, fx, baseY, fz, 8, 3.4, 3.5, rustOrangeMat, 6, 1.7, 27);
    scene.add(grp);
  }

  // =========================================================
  // 3. BIMASAKTI STRIP (-360, -120) — Iconic Central Spire Tower
  // =========================================================
  {
    const bx = -360;
    const bz = -120;
    const baseY = bermudaGroundHeightAt(bx, bz);
    const grp = new THREE.Group();
    grp.position.set(bx, baseY, bz);

    addSolidBox(grp, bx, baseY, bz, 6.5, 22, 6.5, steelMat, 0, 11, 0);
    addSolidBox(grp, bx, baseY, bz, 8.5, 2.4, 8.5, rustOrangeMat, 0, 23.2, 0);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.1, 13, 8), rustOrangeMat);
    antenna.position.y = 30.5;
    grp.add(antenna);
    scene.add(grp);
  }

  // =========================================================
  // 4. MILL (1100, -1060) — Enterable Timber Mill Warehouse
  // =========================================================
  {
    const mx = 1100;
    const mz = -1060;
    const baseY = bermudaGroundHeightAt(mx, mz);
    const grp = new THREE.Group();
    grp.position.set(mx, baseY, mz);

    // Deep floor slab (walkable at baseY + 0.35) + front/back entry steps
    addSolidBox(grp, mx, baseY, mz, 30, 3.2, 22, concreteMat, 0, -1.25, 0);
    addSolidBox(grp, mx, baseY, mz, 7.0, 2.6, 1.4, concreteMat, 0, -1.55, 11.6);
    addSolidBox(grp, mx, baseY, mz, 7.0, 2.6, 1.4, concreteMat, 0, -1.55, -11.6);
    // Front & Back hollow walls with wide 5.6m warehouse archways
    addSolidBox(grp, mx, baseY, mz, 12.2, 9.2, 0.55, wallOchreMat, -8.9, 4.9, 10.72);
    addSolidBox(grp, mx, baseY, mz, 12.2, 9.2, 0.55, wallOchreMat, 8.9, 4.9, 10.72);
    addSolidBox(grp, mx, baseY, mz, 5.6, 4.4, 0.55, wallOchreMat, 0, 7.3, 10.72);
    addSolidBox(grp, mx, baseY, mz, 12.2, 9.2, 0.55, wallOchreMat, -8.9, 4.9, -10.72);
    addSolidBox(grp, mx, baseY, mz, 12.2, 9.2, 0.55, wallOchreMat, 8.9, 4.9, -10.72);
    addSolidBox(grp, mx, baseY, mz, 5.6, 4.4, 0.55, wallOchreMat, 0, 7.3, -10.72);
    // Side walls with open side bays
    for (const sx of [-14.72, 14.72]) {
      addSolidBox(grp, mx, baseY, mz, 0.55, 9.2, 8.2, wallOchreMat, sx, 4.9, -6.9);
      addSolidBox(grp, mx, baseY, mz, 0.55, 9.2, 8.2, wallOchreMat, sx, 4.9, 6.9);
      addSolidBox(grp, mx, baseY, mz, 0.55, 4.6, 5.6, wallOchreMat, sx, 7.2, 0);
    }
    // Ceiling slab & pitched roof
    addSolidBox(grp, mx, baseY, mz, 30.4, 0.5, 22.4, concreteMat, 0, 9.65, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(22, 5.5, 4), roofSlateMat);
    roof.position.y = 12.4;
    roof.rotation.y = Math.PI / 4;
    grp.add(roof);

    chestSpots.push([mx - 6, mz, baseY + 0.36]);
    indoorLootSpots.push({ x: mx + 5, y: baseY + 0.36, z: mz + 2, kind: 'weapon' });

    for (const sz of [-18, 18]) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 16, 14), steelMat);
      silo.position.set(20, 8, sz);
      silo.castShadow = true;
      grp.add(silo);
    }
    for (let s = 0; s < 10; s++) {
      addSolidBox(grp, mx, baseY, mz, 3.8, 0.95, 2.2, buildMaterials.wood, -18, 0.48 + s * 0.92, -10 + s * 2);
    }
    scene.add(grp);
  }

  // =========================================================
  // 5. SHIPYARD (80, -1520)
  // =========================================================
  {
    const sx = 80;
    const sz = -1520;
    const baseY = bermudaGroundHeightAt(sx, sz);
    const grp = new THREE.Group();
    grp.position.set(sx, baseY, sz);

    addSolidBox(grp, sx, baseY, sz, 48, 2.2, 26, concreteMat, 0, 0.5, -18);
    addSolidBox(grp, sx, baseY, sz, 56, 6.2, 15, rustOrangeMat, 6, 2.8, -42);
    addSolidBox(grp, sx, baseY, sz, 11, 8.0, 12, whiteDomeMat, 26, 9.5, -42);

    addSolidBox(grp, sx, baseY, sz, 3.2, 22, 3.2, roofTerracottaMat, -14, 11, -18);
    addSolidBox(grp, sx, baseY, sz, 22, 2.2, 3.0, roofTerracottaMat, -6, 21.5, -24, false);

    addSolidBox(grp, sx, baseY, sz, 9, 3.4, 3.6, steelMat, -12, 3.3, 6);
    addSolidBox(grp, sx, baseY, sz, 9, 3.4, 3.6, greenSiloMat, -12, 3.3, 11);
    addSolidBox(grp, sx, baseY, sz, 9, 3.4, 3.6, rustOrangeMat, 12, 3.3, 8);
    scene.add(grp);
  }

  // =========================================================
  // 6. OBSERVATORY (-1520, -220)
  // =========================================================
  {
    const ox = -1520;
    const oz = -220;
    const baseY = bermudaGroundHeightAt(ox, oz);
    const grp = new THREE.Group();
    grp.position.set(ox, baseY, oz);

    addSolidBox(grp, ox, baseY, oz, 22, 6.5, 22, concreteMat, 0, 3.25, 0);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(9.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      whiteDomeMat
    );
    dome.position.y = 6.5;
    dome.castShadow = true;
    grp.add(dome);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 8, 10), steelMat);
    scope.rotation.z = -0.65;
    scope.position.set(6, 12.5, 0);
    grp.add(scope);
    addSolidBox(grp, ox, baseY, oz, 14, 0.5, 14, steelMat, 26, 0.25, 0);
    scene.add(grp);
  }

  // =========================================================
  // 7. RIM NAM VILLAGE (-1360, 1020)
  // =========================================================
  {
    const rx = -1360;
    const rz = 1020;
    const grp = new THREE.Group();
    grp.position.set(rx, 0, rz);
    addSolidBox(grp, rx, 0, rz, 64, 0.6, 7, buildMaterials.wood, 0, 0.2, 0);
    addSolidBox(grp, rx, 0, rz, 7, 0.6, 56, buildMaterials.wood, 0, 0.2, 0);
    scene.add(grp);

    const stiltSpots: [number, number][] = [
      [rx - 22, rz - 18],
      [rx + 22, rz - 18],
      [rx - 22, rz + 18],
      [rx + 22, rz + 18],
    ];
    for (const [hx, hz] of stiltSpots) {
      const hGrp = new THREE.Group();
      hGrp.position.set(hx, 0.4, hz);
      const stiltFloorY = 0.4;
      // Floor deck
      addSolidBox(hGrp, hx, stiltFloorY, hz, 11, 0.35, 9, buildMaterials.wood, 0, 0.17, 0);
      // Front wall (+Z) with 2.8m wide open doorway facing boardwalk
      addSolidBox(hGrp, hx, stiltFloorY, hz, 4.1, 4.6, 0.36, buildMaterials.wood, -3.45, 2.45, 4.32);
      addSolidBox(hGrp, hx, stiltFloorY, hz, 4.1, 4.6, 0.36, buildMaterials.wood, 3.45, 2.45, 4.32);
      addSolidBox(hGrp, hx, stiltFloorY, hz, 2.8, 1.2, 0.36, buildMaterials.wood, 0, 4.15, 4.32);
      // Back wall (-Z) with 2.6m rear doorway
      addSolidBox(hGrp, hx, stiltFloorY, hz, 4.2, 4.6, 0.36, buildMaterials.wood, -3.4, 2.45, -4.32);
      addSolidBox(hGrp, hx, stiltFloorY, hz, 4.2, 4.6, 0.36, buildMaterials.wood, 3.4, 2.45, -4.32);
      addSolidBox(hGrp, hx, stiltFloorY, hz, 2.6, 1.2, 0.36, buildMaterials.wood, 0, 4.15, -4.32);
      // Side walls (X = ±5.32) with open windows
      for (const sx of [-5.32, 5.32]) {
        addSolidBox(hGrp, hx, stiltFloorY, hz, 0.36, 1.1, 9, buildMaterials.wood, sx, 0.72, 0);
        addSolidBox(hGrp, hx, stiltFloorY, hz, 0.36, 1.8, 2.6, buildMaterials.wood, sx, 2.15, -3.2);
        addSolidBox(hGrp, hx, stiltFloorY, hz, 0.36, 1.8, 2.6, buildMaterials.wood, sx, 2.15, 3.2);
        addSolidBox(hGrp, hx, stiltFloorY, hz, 0.36, 1.6, 9, buildMaterials.wood, sx, 3.95, 0);
      }
      // Ceiling slab & roof
      addSolidBox(hGrp, hx, stiltFloorY, hz, 11.2, 0.4, 9.2, buildMaterials.wood, 0, 4.95, 0);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3.4, 4), roofTealMat);
      roof.position.y = 6.9;
      roof.rotation.y = Math.PI / 4;
      hGrp.add(roof);
      scene.add(hGrp);
      chestSpots.push([hx, hz, 0.76]);
      indoorLootSpots.push({ x: hx + 2.2, y: 0.76, z: hz - 1.2, kind: 'weapon' });
    }
  }

  // =========================================================
  // 8. CAPE TOWN LIGHTHOUSE (1460, 310)
  // =========================================================
  {
    const cx = 1460;
    const cz = 310;
    const baseY = bermudaGroundHeightAt(cx, cz);
    const grp = new THREE.Group();
    grp.position.set(cx, baseY, cz);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.6, 26, 12), whiteDomeMat);
    tower.position.set(34, 13, 0);
    tower.castShadow = true;
    grp.add(tower);
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.2, 12), goldClockMat);
    beacon.position.set(34, 27, 0);
    grp.add(beacon);
    scene.add(grp);
    addCollider({
      minX: cx + 30.5,
      maxX: cx + 37.5,
      minY: baseY,
      maxY: baseY + 26,
      minZ: cz - 3.5,
      maxZ: cz + 3.5,
    });
  }

  // =========================================================
  // 9. MARS ELECTRIC (780, 1280) — Enterable Power Station Hall
  // =========================================================
  {
    const mx = 780;
    const mz = 1280;
    const baseY = bermudaGroundHeightAt(mx, mz);
    const grp = new THREE.Group();
    grp.position.set(mx, baseY, mz);

    addSolidBox(grp, mx, baseY, mz, 32, 3.2, 22, concreteMat, 0, -1.25, 0);
    addSolidBox(grp, mx, baseY, mz, 7.2, 2.6, 1.4, concreteMat, 0, -1.55, 11.6);
    addSolidBox(grp, mx, baseY, mz, 7.2, 2.6, 1.4, concreteMat, 0, -1.55, -11.6);
    addSolidBox(grp, mx, baseY, mz, 13.0, 9.2, 0.55, steelMat, -9.5, 4.9, 10.72);
    addSolidBox(grp, mx, baseY, mz, 13.0, 9.2, 0.55, steelMat, 9.5, 4.9, 10.72);
    addSolidBox(grp, mx, baseY, mz, 6.0, 4.4, 0.55, steelMat, 0, 7.3, 10.72);
    addSolidBox(grp, mx, baseY, mz, 13.0, 9.2, 0.55, steelMat, -9.5, 4.9, -10.72);
    addSolidBox(grp, mx, baseY, mz, 13.0, 9.2, 0.55, steelMat, 9.5, 4.9, -10.72);
    addSolidBox(grp, mx, baseY, mz, 6.0, 4.4, 0.55, steelMat, 0, 7.3, -10.72);
    for (const sx of [-15.72, 15.72]) {
      addSolidBox(grp, mx, baseY, mz, 0.55, 9.2, 8.2, steelMat, sx, 4.9, -6.9);
      addSolidBox(grp, mx, baseY, mz, 0.55, 9.2, 8.2, steelMat, sx, 4.9, 6.9);
      addSolidBox(grp, mx, baseY, mz, 0.55, 4.6, 5.6, steelMat, sx, 7.2, 0);
    }
    addSolidBox(grp, mx, baseY, mz, 32.4, 0.5, 22.4, concreteMat, 0, 9.65, 0);
    chestSpots.push([mx + 6, mz, baseY + 0.36]);
    indoorLootSpots.push({ x: mx - 5, y: baseY + 0.36, z: mz - 2, kind: 'weapon' });

    for (const tx of [-24, 24]) {
      const cool = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 6.2, 16, 14), concreteMat);
      cool.position.set(tx, 8, -18);
      cool.castShadow = true;
      grp.add(cool);
      addCollider({
        minX: mx + tx - 5.5,
        maxX: mx + tx + 5.5,
        minY: baseY,
        maxY: baseY + 16,
        minZ: mz - 23.5,
        maxZ: mz - 12.5,
      });
    }
    scene.add(grp);
  }

  // Keep iconic mansion courtyards & Rim Nam boardwalk clear of random houses
  for (const m of BERMUDA_MANSIONS) {
    addExclusion({
      minX: m.x - 24,
      maxX: m.x + 24,
      minY: -10,
      maxY: 40,
      minZ: m.z - 22,
      maxZ: m.z + 22,
    });
  }
  addExclusion({
    minX: -1360 - 36,
    maxX: -1360 + 36,
    minY: -10,
    maxY: 40,
    minZ: 1020 - 34,
    maxZ: 1020 + 34,
  });

  // =========================================================
  // PRNG & FAST SPATIAL-HASH PLACEMENT FOR WHOLE-MAP URBAN BERMUDA
  // =========================================================
  let seed = 7721;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const overlapsBuildings = (x: number, z: number, halfW: number, halfD: number, pad = 3.2): boolean => {
    return (
      buildingGrid.overlapsXZ(x, z, halfW, halfD, pad) ||
      exclusionGrid.overlapsXZ(x, z, halfW, halfD, pad)
    );
  };

  // =========================================================
  // 10. 48 MULTI-STORY URBAN BUILDINGS / PRÉDIOS & TORRES (INSTANCED!)
  // =========================================================
  interface BuildingSpec {
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    d: number;
    floors: number;
    isGlassTower: boolean;
    colorHex: string;
  }

  const buildingSpecs: BuildingSpec[] = [];
  const buildingPalette = ['#CBD5E1', '#E2E8F0', '#D6B88D', '#B87A56', '#94A3B8', '#DCE4EC', '#64748B'];
  const towerPalette = ['#1E3A5F', '#0F4C75', '#243B55', '#334155', '#1E40AF'];

  const urbanCenters: { x: number; z: number; count: number; minR: number; maxR: number; glassChance: number }[] = [
    { x: 0, z: 90, count: 16, minR: 30, maxR: 155, glassChance: 0.45 },       // Clock Tower Downtown
    { x: -360, z: -120, count: 14, minR: 26, maxR: 145, glassChance: 0.5 },   // Bimasakti Strip
    { x: -320, z: 540, count: 9, minR: 48, maxR: 145, glassChance: 0.2 },     // Factory District
    { x: -440, z: 1180, count: 8, minR: 26, maxR: 130, glassChance: 0.2 },    // Pochinok
    { x: -1020, z: -740, count: 8, minR: 26, maxR: 130, glassChance: 0.25 },  // Katulistiwa
    { x: 1460, z: 310, count: 8, minR: 26, maxR: 130, glassChance: 0.25 },    // Cape Town
    { x: 780, z: 1280, count: 8, minR: 42, maxR: 135, glassChance: 0.25 },    // Mars Electric
    { x: 240, z: -460, count: 8, minR: 48, maxR: 145, glassChance: 0.2 },     // Peak Estates
    { x: 1100, z: -1060, count: 7, minR: 42, maxR: 135, glassChance: 0.2 },   // Mill
    { x: 80, z: -1520, count: 6, minR: 52, maxR: 140, glassChance: 0.18 },    // Shipyard
    { x: -1520, z: -220, count: 6, minR: 38, maxR: 130, glassChance: 0.22 },  // Observatory
    { x: 640, z: -320, count: 10, minR: 20, maxR: 220, glassChance: 0.25 },   // Mid-East District
    { x: -780, z: 120, count: 10, minR: 20, maxR: 220, glassChance: 0.25 },   // Mid-West District
    { x: 420, z: 580, count: 10, minR: 20, maxR: 220, glassChance: 0.25 },    // Mid-South District
    { x: -580, z: -640, count: 10, minR: 20, maxR: 220, glassChance: 0.25 },  // Mid-North District
  ];

  for (const uc of urbanCenters) {
    let placed = 0;
    for (let attempt = 0; attempt < uc.count * 14 && placed < uc.count; attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = uc.minR + rand() * (uc.maxR - uc.minR);
      const bx = Math.round((uc.x + Math.cos(ang) * dist) / 2) * 2;
      const bz = Math.round((uc.z + Math.sin(ang) * dist) / 2) * 2;
      if (Math.hypot(bx, bz) > 1720 || isNearRoad(bx, bz, 13.5)) continue;
      const by = bermudaGroundHeightAt(bx, bz);
      if (by < 0.6) continue;

      const isGlassTower = rand() < uc.glassChance;
      const floors = isGlassTower ? 5 + Math.floor(rand() * 3) : 3 + Math.floor(rand() * 2);
      const w = isGlassTower ? 13 + Math.floor(rand() * 5) : 14 + Math.floor(rand() * 7);
      const d = isGlassTower ? 13 + Math.floor(rand() * 5) : 11 + Math.floor(rand() * 6);
      const h = floors * 3.8;

      if (overlapsBuildings(bx, bz, w / 2, d / 2, 5.2)) continue;

      // Register building exclusion + exact hollow ground-floor lobby colliders + solid upper floors
      addExclusion({
        minX: bx - w / 2 - 0.5,
        maxX: bx + w / 2 + 0.5,
        minY: by - 2.2,
        maxY: by + h,
        minZ: bz - d / 2 - 0.5,
        maxZ: bz + d / 2 + 0.5,
      });

      // Ground lobby floor slab (top at by + 0.35, deep base by - 2.2) + front/back entry steps
      addCollider({
        minX: bx - w / 2,
        maxX: bx + w / 2,
        minY: by - 2.4,
        maxY: by + 0.35,
        minZ: bz - d / 2,
        maxZ: bz + d / 2,
      });
      addCollider({
        minX: bx - 2.2,
        maxX: bx + 2.2,
        minY: by - 1.4,
        maxY: by - 0.25,
        minZ: bz + d / 2,
        maxZ: bz + d / 2 + 1.2,
      });
      addCollider({
        minX: bx - 2.2,
        maxX: bx + 2.2,
        minY: by - 1.4,
        maxY: by - 0.25,
        minZ: bz - d / 2 - 1.2,
        maxZ: bz - d / 2,
      });
      // Ground lobby left & right solid walls
      addCollider({
        minX: bx - w / 2,
        maxX: bx - w / 2 + 0.45,
        minY: by + 0.3,
        maxY: by + 3.85,
        minZ: bz - d / 2,
        maxZ: bz + d / 2,
      });
      addCollider({
        minX: bx + w / 2 - 0.45,
        maxX: bx + w / 2,
        minY: by + 0.3,
        maxY: by + 3.85,
        minZ: bz - d / 2,
        maxZ: bz + d / 2,
      });
      // Front & Back ground lobby walls with 3.4m wide central doorways
      const sideDoorW = (w - 3.4) * 0.5;
      for (const wallZ of [bz + d / 2 - 0.22, bz - d / 2 + 0.22]) {
        addCollider({
          minX: bx - w / 2,
          maxX: bx - w / 2 + sideDoorW,
          minY: by + 0.3,
          maxY: by + 3.85,
          minZ: wallZ - 0.22,
          maxZ: wallZ + 0.22,
        });
        addCollider({
          minX: bx + w / 2 - sideDoorW,
          maxX: bx + w / 2,
          minY: by + 0.3,
          maxY: by + 3.85,
          minZ: wallZ - 0.22,
          maxZ: wallZ + 0.22,
        });
      }
      // Upper tower solid block (from y = by + 3.65 to by + h)
      addCollider({
        minX: bx - w / 2,
        maxX: bx + w / 2,
        minY: by + 3.65,
        maxY: by + h,
        minZ: bz - d / 2,
        maxZ: bz + d / 2,
      });

      buildingSpecs.push({
        x: bx,
        y: by,
        z: bz,
        w,
        h,
        d,
        floors,
        isGlassTower,
        colorHex: isGlassTower
          ? towerPalette[Math.floor(rand() * towerPalette.length)]
          : buildingPalette[Math.floor(rand() * buildingPalette.length)],
      });
      placed++;
    }
  }

  if (buildingSpecs.length > 0) {
    const bDummy = new THREE.Object3D();
    const bColor = new THREE.Color();

    const bldgBodyMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: wallTex.map,
      bumpMap: wallTex.bumpMap,
      bumpScale: 0.05,
      roughness: 0.72,
      metalness: 0.12,
    });
    const bldgRoofTrimMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.55, metalness: 0.4 });
    const bldgHvacMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.45, metalness: 0.65 });
    const bldgLobbyFloorMat = new THREE.MeshStandardMaterial({
      color: '#64748B',
      map: floorTex.map,
      roughness: 0.8,
    });

    // Upper tower blocks + ground lobby floors & 4 ground wall segments per building
    const bldgUpperInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bldgBodyMat, buildingSpecs.length);
    const bldgLobbyWallInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bldgBodyMat, buildingSpecs.length * 6);
    const bldgLobbyFloorInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bldgLobbyFloorMat, buildingSpecs.length * 3);
    const bldgParapetInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bldgRoofTrimMat, buildingSpecs.length);
    const bldgHvacInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bldgHvacMat, buildingSpecs.length);

    let totalWinBands = 0;
    for (const b of buildingSpecs) totalWinBands += Math.max(1, b.floors - 1);
    const bldgWinInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), glassWinMat, totalWinBands);

    bldgUpperInst.castShadow = true;
    bldgUpperInst.receiveShadow = true;
    bldgLobbyWallInst.castShadow = true;
    bldgLobbyWallInst.receiveShadow = true;
    bldgLobbyFloorInst.receiveShadow = true;
    bldgParapetInst.castShadow = true;

    let winIdx = 0;
    let lwIdx = 0;
    let lfIdx = 0;
    buildingSpecs.forEach((b, i) => {
      // Upper tower body (y = by + 3.65 to by + h)
      const upperH = Math.max(1, b.h - 3.65);
      bDummy.position.set(b.x, b.y + 3.65 + upperH * 0.5, b.z);
      bDummy.rotation.set(0, 0, 0);
      bDummy.scale.set(b.w, upperH, b.d);
      bDummy.updateMatrix();
      bldgUpperInst.setMatrixAt(i, bDummy.matrix);
      bldgUpperInst.setColorAt(i, bColor.set(b.colorHex));

      // Ground lobby floor slab + front/back entry steps
      bDummy.position.set(b.x, b.y - 1.025, b.z);
      bDummy.scale.set(b.w, 2.75, b.d);
      bDummy.updateMatrix();
      bldgLobbyFloorInst.setMatrixAt(lfIdx++, bDummy.matrix);

      bDummy.position.set(b.x, b.y - 0.85, b.z + b.d * 0.5 + 0.6);
      bDummy.scale.set(4.4, 1.2, 1.2);
      bDummy.updateMatrix();
      bldgLobbyFloorInst.setMatrixAt(lfIdx++, bDummy.matrix);

      bDummy.position.set(b.x, b.y - 0.85, b.z - b.d * 0.5 - 0.6);
      bDummy.scale.set(4.4, 1.2, 1.2);
      bDummy.updateMatrix();
      bldgLobbyFloorInst.setMatrixAt(lfIdx++, bDummy.matrix);

      // Ground lobby side walls + front/back doorway walls (3.4m wide central doorways)
      const sideDoorW = (b.w - 3.4) * 0.5;
      for (const wx of [b.x - b.w * 0.5 + 0.22, b.x + b.w * 0.5 - 0.22]) {
        bDummy.position.set(wx, b.y + 2.0, b.z);
        bDummy.scale.set(0.45, 3.4, b.d);
        bDummy.updateMatrix();
        bldgLobbyWallInst.setMatrixAt(lwIdx, bDummy.matrix);
        bldgLobbyWallInst.setColorAt(lwIdx++, bColor.set(b.colorHex));
      }
      for (const wz of [b.z + b.d * 0.5 - 0.22, b.z - b.d * 0.5 + 0.22]) {
        bDummy.position.set(b.x - b.w * 0.5 + sideDoorW * 0.5, b.y + 2.0, wz);
        bDummy.scale.set(sideDoorW, 3.4, 0.45);
        bDummy.updateMatrix();
        bldgLobbyWallInst.setMatrixAt(lwIdx, bDummy.matrix);
        bldgLobbyWallInst.setColorAt(lwIdx++, bColor.set(b.colorHex));

        bDummy.position.set(b.x + b.w * 0.5 - sideDoorW * 0.5, b.y + 2.0, wz);
        bDummy.scale.set(sideDoorW, 3.4, 0.45);
        bDummy.updateMatrix();
        bldgLobbyWallInst.setMatrixAt(lwIdx, bDummy.matrix);
        bldgLobbyWallInst.setColorAt(lwIdx++, bColor.set(b.colorHex));
      }

      // Rooftop parapet trim
      bDummy.position.set(b.x, b.y + b.h + 0.35, b.z);
      bDummy.scale.set(b.w + 0.55, 0.75, b.d + 0.55);
      bDummy.updateMatrix();
      bldgParapetInst.setMatrixAt(i, bDummy.matrix);

      // Rooftop HVAC / water tank unit
      bDummy.position.set(b.x + b.w * 0.18, b.y + b.h + 1.35, b.z - b.d * 0.15);
      bDummy.scale.set(Math.min(3.8, b.w * 0.28), 1.6, Math.min(3.4, b.d * 0.28));
      bDummy.updateMatrix();
      bldgHvacInst.setMatrixAt(i, bDummy.matrix);

      // Upper floor window bands (skip ground lobby so doors remain clear)
      for (let f = 1; f < b.floors; f++) {
        bDummy.position.set(b.x, b.y + 2.1 + f * 3.65, b.z);
        bDummy.scale.set(b.w + 0.22, b.isGlassTower ? 2.2 : 1.45, b.d + 0.22);
        bDummy.updateMatrix();
        bldgWinInst.setMatrixAt(winIdx++, bDummy.matrix);
      }

      if (i % 3 === 0) {
        chestSpots.push([b.x, b.z, b.y + 0.36]);
        indoorLootSpots.push({ x: b.x + 2.2, y: b.y + 0.36, z: b.z - 1.5, kind: 'weapon' });
      }
      if (i % 4 === 0) {
        chestSpots.push([b.x, b.z, b.y + b.h + 0.75]);
      }
    });

    bldgUpperInst.instanceMatrix.needsUpdate = true;
    if (bldgUpperInst.instanceColor) bldgUpperInst.instanceColor.needsUpdate = true;
    bldgLobbyWallInst.instanceMatrix.needsUpdate = true;
    if (bldgLobbyWallInst.instanceColor) bldgLobbyWallInst.instanceColor.needsUpdate = true;
    bldgLobbyFloorInst.instanceMatrix.needsUpdate = true;
    bldgParapetInst.instanceMatrix.needsUpdate = true;
    bldgHvacInst.instanceMatrix.needsUpdate = true;
    bldgWinInst.instanceMatrix.needsUpdate = true;
    bldgUpperInst.computeBoundingSphere();
    bldgLobbyWallInst.computeBoundingSphere();
    bldgLobbyFloorInst.computeBoundingSphere();
    bldgParapetInst.computeBoundingSphere();
    bldgHvacInst.computeBoundingSphere();
    bldgWinInst.computeBoundingSphere();
    scene.add(bldgUpperInst, bldgLobbyWallInst, bldgLobbyFloorInst, bldgParapetInst, bldgHvacInst, bldgWinInst);
  }

  // =========================================================
  // 11. 100% CASAS ENTRÁVEIS EM TODO O MAPA BERMUDA (ZERO CASAS FECHADAS!)
  // =========================================================
  type HouseVariant = 'compact' | 'standard' | 'sobrado';
  interface EnterableHouseSpec {
    x: number;
    y: number;
    z: number;
    variant: HouseVariant;
    rotY: number;
    wallHex: string;
    roofHex: string;
  }

  const enterableHouses: EnterableHouseSpec[] = [];
  const houseWallColors = [
    '#EDE9DC', // Bermuda Cream
    '#D9A760', // Warm Ochre
    '#C97C5D', // Terracotta Stucco
    '#E2D4B7', // Sandstone
    '#CBD5C0', // Sage Pastel
    '#D0DCE8', // Coastal Blue-Gray
    '#F3ECE1', // Chalk White
    '#B56345', // Brick Orange
    '#F5D0A9', // Warm Apricot
    '#A3B18A', // Olive Stucco
  ];
  const houseRoofColors = [
    '#B91C1C', // Classic Terracotta Red
    '#1E293B', // Dark Slate
    '#0F766E', // Coastal Teal
    '#9A3412', // Burnt Tile
    '#78350F', // Timber Brown
    '#475569', // Zinc Gray
  ];
  const cardinalAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

  const tryAddEnterableHouse = (cx: number, cz: number, variant: HouseVariant): boolean => {
    const x = Math.round(cx * 2) / 2;
    const z = Math.round(cz * 2) / 2;
    if (Math.hypot(x, z) > 1755) return false;
    if (isNearRoad(x, z, 12.0)) return false;

    const span = variant === 'sobrado' ? 6.6 : variant === 'standard' ? 6.0 : 5.0;
    const yC = bermudaGroundHeightAt(x, z);
    const yN = bermudaGroundHeightAt(x, z + span);
    const yS = bermudaGroundHeightAt(x, z - span);
    const yE = bermudaGroundHeightAt(x + span, z);
    const yW = bermudaGroundHeightAt(x - span, z);
    const minGY = Math.min(yC, yN, yS, yE, yW);
    const maxGY = Math.max(yC, yN, yS, yE, yW);
    if (minGY < 0.45 || maxGY - minGY > 2.25) return false;

    // Anchor floor slightly above the highest terrain point so grass never pokes inside,
    // while deep foundations & dual front/back 2-step porches handle downhill approaches smoothly!
    const y = maxGY - 0.15;

    const rotY = cardinalAngles[Math.floor(rand() * 4)];
    const w = variant === 'sobrado' ? 13 : variant === 'standard' ? 12 : 9.5;
    // Include generous allowance for front/back entrance steps (and sobrado 2nd-floor balcony)
    const d = variant === 'sobrado' ? 15.2 : variant === 'standard' ? 13.8 : 12.2;
    const rotated90 = Math.abs(Math.round(rotY / (Math.PI / 2))) % 2 === 1;
    const boxW = rotated90 ? d : w;
    const boxD = rotated90 ? w : d;

    if (overlapsBuildings(x, z, boxW / 2, boxD / 2, 2.7)) return false;

    addExclusion({
      minX: x - boxW / 2 - 0.4,
      maxX: x + boxW / 2 + 0.4,
      minY: y - 4.2,
      maxY: y + 12.5,
      minZ: z - boxD / 2 - 0.4,
      maxZ: z + boxD / 2 + 0.4,
    });

    enterableHouses.push({
      x,
      y,
      z,
      variant,
      rotY,
      wallHex: houseWallColors[Math.floor(rand() * houseWallColors.length)],
      roofHex: houseRoofColors[Math.floor(rand() * houseRoofColors.length)],
    });
    return true;
  };

  // Tier 1: Dense Enterable Neighborhoods across ALL 12 Bermuda POIs
  for (const poi of BERMUDA_POIS) {
    let placed = 0;
    const target = poi.id === 'clock_tower' || poi.id === 'peak' || poi.id === 'pochinok' || poi.id === 'bimasakti' ? 26 : 20;
    for (let attempt = 0; attempt < 420 && placed < target; attempt++) {
      const ang = rand() * Math.PI * 2;
      const minR = poi.id === 'rim_nam' ? 62 : 22;
      const dist = minR + rand() * 190;
      const variant: HouseVariant = placed % 4 === 0 ? 'sobrado' : placed % 2 === 0 ? 'standard' : 'compact';
      if (tryAddEnterableHouse(poi.x + Math.cos(ang) * dist, poi.z + Math.sin(ang) * dist, variant)) {
        placed++;
      }
    }
  }

  // Tier 2: Enterable Roadside Houses lining all 12 Bermuda highways
  let roadHouses = 0;
  for (let attempt = 0; attempt < 1150 && roadHouses < 140; attempt++) {
    const [x1, z1, x2, z2] = BERMUDA_ROADS[attempt % BERMUDA_ROADS.length];
    const t = 0.06 + rand() * 0.88;
    const rx = THREE.MathUtils.lerp(x1, x2, t);
    const rz = THREE.MathUtils.lerp(z1, z2, t);
    const segAng = Math.atan2(x2 - x1, z2 - z1);
    const side = rand() > 0.5 ? 1 : -1;
    const offsetDist = 17 + rand() * 28;
    const variant: HouseVariant = roadHouses % 4 === 0 ? 'sobrado' : roadHouses % 2 === 0 ? 'standard' : 'compact';
    if (
      tryAddEnterableHouse(
        rx + Math.cos(segAng) * side * offsetDist,
        rz - Math.sin(segAng) * side * offsetDist,
        variant
      )
    ) {
      roadHouses++;
    }
  }

  // Tier 3: Full-Island Enterable Village Grid — covers hills, valleys, and coasts of Bermuda!
  for (let gx = -1700; gx <= 1700 && enterableHouses.length < 1350; gx += 34) {
    for (let gz = -1700; gz <= 1700 && enterableHouses.length < 1350; gz += 34) {
      if (rand() < 0.14) continue;
      const jx = gx + (rand() - 0.5) * 10;
      const jz = gz + (rand() - 0.5) * 10;
      const roll = rand();
      const variant: HouseVariant = roll < 0.2 ? 'sobrado' : roll < 0.55 ? 'standard' : 'compact';
      tryAddEnterableHouse(jx, jz, variant);
    }
  }

  // Tier 4: Enterable Cottage filler in remaining open island spots
  for (let attempt = 0; attempt < 1600 && enterableHouses.length < 1500; attempt++) {
    const ang = rand() * Math.PI * 2;
    const dist = 45 + Math.sqrt(rand()) * 1680;
    tryAddEnterableHouse(Math.cos(ang) * dist, Math.sin(ang) * dist, 'compact');
  }

  // Emit geometry instances + exact wall/floor/stair colliders for ALL Enterable Houses!
  if (enterableHouses.length > 0) {
    interface EntBoxPart {
      wx: number;
      wy: number;
      wz: number;
      bw: number;
      bh: number;
      bd: number;
      rotY: number;
      colorHex: string;
    }
    const entFloors: EntBoxPart[] = [];
    const entWalls: EntBoxPart[] = [];
    const entTrims: EntBoxPart[] = [];
    const entRoofs: { x: number; y: number; z: number; sx: number; sy: number; sz: number; rotY: number; colorHex: string }[] = [];

    const pushPart = (
      hs: EnterableHouseSpec,
      lx: number,
      ly: number,
      lz: number,
      w: number,
      h: number,
      d: number,
      bucket: EntBoxPart[],
      colorHex: string,
      collide = true
    ) => {
      const cosR = Math.cos(hs.rotY);
      const sinR = Math.sin(hs.rotY);
      const wx = hs.x + lx * cosR + lz * sinR;
      const wz = hs.z - lx * sinR + lz * cosR;
      const wy = hs.y + ly;
      const rotated90 = Math.abs(Math.round(hs.rotY / (Math.PI / 2))) % 2 === 1;
      const bw = rotated90 ? d : w;
      const bd = rotated90 ? w : d;

      bucket.push({ wx, wy, wz, bw: w, bh: h, bd: d, rotY: hs.rotY, colorHex });

      if (collide) {
        addCollider({
          minX: wx - bw / 2,
          maxX: wx + bw / 2,
          minY: wy - h / 2,
          maxY: wy + h / 2,
          minZ: wz - bd / 2,
          maxZ: wz + bd / 2,
        });
      }
    };

    const toWorldXZ = (hs: EnterableHouseSpec, lx: number, lz: number): [number, number] => {
      const cosR = Math.cos(hs.rotY);
      const sinR = Math.sin(hs.rotY);
      return [hs.x + lx * cosR + lz * sinR, hs.z - lx * sinR + lz * cosR];
    };

    enterableHouses.forEach((hs, idx) => {
      if (hs.variant === 'compact') {
        // --- TYPE A: CASA COMPACTA ENTRÁVEL (9.5m x 8.5m, Portas Frente & Fundos + Janelas Abertas) ---
        // Deep foundation/floor slab (top = y + 0.35, bottom = y - 4.05) + 2-step front & back porches
        pushPart(hs, 0, -1.85, 0, 9.7, 4.4, 8.7, entFloors, '#475569');
        for (const zDir of [1, -1]) {
          pushPart(hs, 0, -2.2, zDir * 4.75, 3.2, 3.7, 1.0, entFloors, '#64748B');  // Step 1 top: y - 0.35
          pushPart(hs, 0, -2.6, zDir * 5.65, 3.2, 2.9, 0.9, entFloors, '#64748B');  // Step 2 top: y - 1.15
        }

        // Front (+Z = +4.07) & Back (-Z = -4.07) walls with wide 2.7m x 3.15m doorways
        for (const zWall of [4.07, -4.07]) {
          pushPart(hs, -3.05, 2.2, zWall, 3.4, 3.7, 0.36, entWalls, hs.wallHex);
          pushPart(hs, 3.05, 2.2, zWall, 3.4, 3.7, 0.36, entWalls, hs.wallHex);
          pushPart(hs, 0, 3.77, zWall, 2.7, 0.56, 0.36, entWalls, hs.wallHex);
        }

        // Left & Right side walls (X = ±4.57) with open shoot-through windows
        for (const sx of [-4.57, 4.57]) {
          pushPart(hs, sx, 0.87, 0, 0.36, 1.05, 8.5, entWalls, hs.wallHex);
          pushPart(hs, sx, 2.12, -2.98, 0.36, 1.45, 2.55, entWalls, hs.wallHex);
          pushPart(hs, sx, 2.12, 2.98, 0.36, 1.45, 2.55, entWalls, hs.wallHex);
          pushPart(hs, sx, 3.48, 0, 0.36, 1.15, 8.5, entWalls, hs.wallHex);
        }

        // Ceiling slab + Hip Roof
        pushPart(hs, 0, 4.18, 0, 9.9, 0.42, 8.9, entFloors, '#334155');
        entRoofs.push({
          x: hs.x,
          y: hs.y + 4.35 + 1.6,
          z: hs.z,
          sx: 10.5,
          sy: 3.2,
          sz: 9.5,
          rotY: hs.rotY,
          colorHex: hs.roofHex,
        });

        if (idx < 280 || idx % 6 === 0) {
          const [cx, cz] = toWorldXZ(hs, -2.2, -1.8);
          chestSpots.push([cx, cz, hs.y + 0.36]);
        }
        if (idx < 220 || idx % 6 === 0) {
          const [lx1, lz1] = toWorldXZ(hs, 1.9, 1.1);
          indoorLootSpots.push({ x: lx1, y: hs.y + 0.36, z: lz1, kind: idx % 2 === 0 ? 'weapon' : 'heal' });
        }
      } else if (hs.variant === 'standard') {
        // --- TYPE B: CASA PADRÃO FREE FIRE (12m x 10m, 4.0m ceiling, Portas Frente & Fundos + Janelas Abertas + Cobertura) ---
        pushPart(hs, 0, -1.85, 0, 12.2, 4.4, 10.2, entFloors, '#475569');
        for (const zDir of [1, -1]) {
          pushPart(hs, 0, -2.2, zDir * 5.55, 3.4, 3.7, 1.05, entFloors, '#64748B'); // Step 1 top: y - 0.35
          pushPart(hs, 0, -2.6, zDir * 6.5, 3.4, 2.9, 0.95, entFloors, '#64748B');  // Step 2 top: y - 1.15
        }

        // Front wall (+Z = +4.82) with wide 2.8m doorway + awning
        pushPart(hs, -3.7, 2.18, 4.82, 4.6, 3.65, 0.36, entWalls, hs.wallHex);
        pushPart(hs, 3.7, 2.18, 4.82, 4.6, 3.65, 0.36, entWalls, hs.wallHex);
        pushPart(hs, 0, 3.72, 4.82, 2.8, 0.56, 0.36, entWalls, hs.wallHex);
        pushPart(hs, 0, 3.35, 5.55, 3.4, 0.2, 1.35, entTrims, '#334155', false);

        // Back wall (-Z = -4.82) with 2.6m back doorway
        pushPart(hs, -3.65, 2.18, -4.82, 4.7, 3.65, 0.36, entWalls, hs.wallHex);
        pushPart(hs, 3.65, 2.18, -4.82, 4.7, 3.65, 0.36, entWalls, hs.wallHex);
        pushPart(hs, 0, 3.72, -4.82, 2.6, 0.56, 0.36, entWalls, hs.wallHex);

        // Left & Right side walls (X = ±5.82) with open shoot-through windows
        for (const sx of [-5.82, 5.82]) {
          pushPart(hs, sx, 0.85, 0, 0.36, 1.0, 10.0, entWalls, hs.wallHex);
          pushPart(hs, sx, 2.1, -3.4, 0.36, 1.5, 3.2, entWalls, hs.wallHex);
          pushPart(hs, sx, 2.1, 3.4, 0.36, 1.5, 3.2, entWalls, hs.wallHex);
          pushPart(hs, sx, 3.43, 0, 0.36, 1.15, 10.0, entWalls, hs.wallHex);
          pushPart(hs, sx, 1.38, 0, 0.44, 0.12, 3.65, entTrims, '#451A03', false);
        }

        // Interior partition wall & wooden cover table
        pushPart(hs, -1.0, 2.18, -1.4, 0.28, 3.65, 4.2, entWalls, hs.wallHex);
        pushPart(hs, 2.7, 0.85, -1.2, 1.8, 1.0, 1.1, entTrims, '#78350F');

        // Ceiling slab + Hip Roof
        pushPart(hs, 0, 4.18, 0, 12.4, 0.42, 10.4, entFloors, '#334155');
        entRoofs.push({
          x: hs.x,
          y: hs.y + 4.35 + 1.85,
          z: hs.z,
          sx: 13.0,
          sy: 3.7,
          sz: 11.0,
          rotY: hs.rotY,
          colorHex: hs.roofHex,
        });

        if (idx < 280 || idx % 6 === 0) {
          const [cx, cz] = toWorldXZ(hs, -3.3, -2.5);
          chestSpots.push([cx, cz, hs.y + 0.36]);
        }
        if (idx < 220 || idx % 6 === 0) {
          const [lx1, lz1] = toWorldXZ(hs, 2.4, 1.4);
          const [lx2, lz2] = toWorldXZ(hs, -3.1, 1.6);
          indoorLootSpots.push({ x: lx1, y: hs.y + 0.36, z: lz1, kind: 'weapon' });
          indoorLootSpots.push({ x: lx2, y: hs.y + 0.36, z: lz2, kind: 'heal' });
        }
      } else {
        // --- TYPE C: SOBRADO 2 ANDARES FREE FIRE (13m x 11m + Escada Interna + Sacada 2º Andar) ---
        pushPart(hs, 0, -1.85, 0, 13.2, 4.4, 11.2, entFloors, '#475569');
        for (const zDir of [1, -1]) {
          pushPart(hs, 0, -2.2, zDir * 6.05, 3.6, 3.7, 1.05, entFloors, '#64748B'); // Step 1 top: y - 0.35
          pushPart(hs, 0, -2.6, zDir * 7.0, 3.6, 2.9, 0.95, entFloors, '#64748B');  // Step 2 top: y - 1.15
        }

        // Ground Front & Back Walls (Z = ±5.32) with 2.8m wide doors
        for (const zWall of [5.32, -5.32]) {
          pushPart(hs, -3.9, 2.1, zWall, 5.2, 3.5, 0.36, entWalls, hs.wallHex);
          pushPart(hs, 3.9, 2.1, zWall, 5.2, 3.5, 0.36, entWalls, hs.wallHex);
          pushPart(hs, 0, 3.62, zWall, 2.8, 0.56, 0.36, entWalls, hs.wallHex);
        }

        // Ground Side Walls (X = ±6.32) with open windows
        for (const sx of [-6.32, 6.32]) {
          pushPart(hs, sx, 0.85, 0, 0.36, 1.0, 11.0, entWalls, hs.wallHex);
          pushPart(hs, sx, 2.1, -3.6, 0.36, 1.5, 3.8, entWalls, hs.wallHex);
          pushPart(hs, sx, 2.1, 3.6, 0.36, 1.5, 3.8, entWalls, hs.wallHex);
          pushPart(hs, sx, 3.35, 0, 0.36, 1.0, 11.0, entWalls, hs.wallHex);
        }

        // Interior Walkable Staircase along right side (X = +4.55, rising Z = +3.0 to -2.5)
        for (let st = 0; st < 6; st++) {
          pushPart(
            hs,
            4.55,
            0.62 + st * 0.56,
            3.0 - st * 1.1,
            2.3,
            0.56,
            1.25,
            entTrims,
            '#78350F'
          );
        }

        // 2nd Floor Slab (top at y + 3.86) — leaves right stairwell open
        pushPart(hs, -1.6, 3.68, 0, 9.8, 0.36, 11.0, entFloors, '#64748B');
        pushPart(hs, 4.7, 3.68, -4.45, 3.0, 0.36, 2.1, entFloors, '#64748B');
        pushPart(hs, 4.7, 3.68, 4.45, 3.0, 0.36, 2.1, entFloors, '#64748B');

        // Front 2nd-Floor Walkable Sniper Balcony (Z = +5.5..+7.9) + Parapet Railing
        pushPart(hs, -0.8, 3.68, 6.7, 11.0, 0.36, 2.6, entFloors, '#64748B');
        pushPart(hs, -0.8, 4.35, 7.86, 11.0, 1.0, 0.28, entTrims, '#334155');
        pushPart(hs, -6.16, 4.35, 6.7, 0.28, 1.0, 2.6, entTrims, '#334155');
        pushPart(hs, 4.56, 4.35, 6.7, 0.28, 1.0, 2.6, entTrims, '#334155');

        // 2nd Floor Front Wall (Z = +5.32) with balcony doorway
        pushPart(hs, -3.9, 5.65, 5.32, 5.2, 3.6, 0.36, entWalls, hs.wallHex);
        pushPart(hs, 3.9, 5.65, 5.32, 5.2, 3.6, 0.36, entWalls, hs.wallHex);
        pushPart(hs, 0, 7.05, 5.32, 2.8, 0.8, 0.36, entWalls, hs.wallHex);

        // 2nd Floor Back & Side Walls with open sniper windows
        pushPart(hs, 0, 4.35, -5.32, 13.0, 1.0, 0.36, entWalls, hs.wallHex);
        pushPart(hs, -4.4, 5.6, -5.32, 4.2, 1.5, 0.36, entWalls, hs.wallHex);
        pushPart(hs, 4.4, 5.6, -5.32, 4.2, 1.5, 0.36, entWalls, hs.wallHex);
        pushPart(hs, 0, 6.9, -5.32, 13.0, 1.1, 0.36, entWalls, hs.wallHex);
        for (const sx of [-6.32, 6.32]) {
          pushPart(hs, sx, 4.35, 0, 0.36, 1.0, 11.0, entWalls, hs.wallHex);
          pushPart(hs, sx, 5.6, -3.6, 0.36, 1.5, 3.8, entWalls, hs.wallHex);
          pushPart(hs, sx, 5.6, 3.6, 0.36, 1.5, 3.8, entWalls, hs.wallHex);
          pushPart(hs, sx, 6.9, 0, 0.36, 1.1, 11.0, entWalls, hs.wallHex);
        }

        // 2nd Floor Ceiling & Roof
        pushPart(hs, 0, 7.62, 0, 13.4, 0.42, 11.4, entFloors, '#334155');
        entRoofs.push({
          x: hs.x,
          y: hs.y + 7.8 + 2.1,
          z: hs.z,
          sx: 14.0,
          sy: 4.2,
          sz: 12.0,
          rotY: hs.rotY,
          colorHex: hs.roofHex,
        });

        if (idx < 280 || idx % 6 === 0) {
          const [cx, cz] = toWorldXZ(hs, -2.8, -1.8);
          chestSpots.push([cx, cz, hs.y + 3.87]);
          if (idx % 10 === 0) {
            const [cxG, czG] = toWorldXZ(hs, -2.2, 2.2);
            chestSpots.push([cxG, czG, hs.y + 0.36]);
          }
        }
        if (idx < 220 || idx % 6 === 0) {
          const [lx1, lz1] = toWorldXZ(hs, -2.5, 1.6);
          const [lx2, lz2] = toWorldXZ(hs, -1.0, 6.6);
          indoorLootSpots.push({ x: lx1, y: hs.y + 0.36, z: lz1, kind: 'weapon' });
          indoorLootSpots.push({ x: lx2, y: hs.y + 3.87, z: lz2, kind: 'heal' });
        }
      }
    });

    const eDummy = new THREE.Object3D();
    const eCol = new THREE.Color();
    const eFloorMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: floorTex.map,
      bumpMap: floorTex.bumpMap,
      bumpScale: 0.03,
      roughness: 0.8,
    });
    const eWallMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: wallTex.map,
      bumpMap: wallTex.bumpMap,
      bumpScale: 0.05,
      roughness: 0.78,
    });
    const eTrimMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: buildTextureSets.wood.map,
      roughness: 0.7,
    });
    const eRoofMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: roofTex.map,
      bumpMap: roofTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.68,
    });

    const emitInst = (parts: EntBoxPart[], mat: THREE.Material, castShadow: boolean) => {
      if (parts.length === 0) return;
      const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, parts.length);
      inst.castShadow = castShadow;
      inst.receiveShadow = true;
      parts.forEach((p, i) => {
        eDummy.position.set(p.wx, p.wy, p.wz);
        eDummy.rotation.set(0, p.rotY, 0);
        eDummy.scale.set(p.bw, p.bh, p.bd);
        eDummy.updateMatrix();
        inst.setMatrixAt(i, eDummy.matrix);
        inst.setColorAt(i, eCol.set(p.colorHex));
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      scene.add(inst);
    };

    emitInst(entFloors, eFloorMat, false);
    emitInst(entWalls, eWallMat, true);
    emitInst(entTrims, eTrimMat, false);

    if (entRoofs.length > 0) {
      const eRoofGeo = new THREE.ConeGeometry(0.74, 1, 4);
      eRoofGeo.rotateY(Math.PI / 4);
      const eRoofInst = new THREE.InstancedMesh(eRoofGeo, eRoofMat, entRoofs.length);
      eRoofInst.castShadow = true;
      entRoofs.forEach((r, i) => {
        eDummy.position.set(r.x, r.y, r.z);
        eDummy.rotation.set(0, r.rotY, 0);
        eDummy.scale.set(r.sx, r.sy, r.sz);
        eDummy.updateMatrix();
        eRoofInst.setMatrixAt(i, eDummy.matrix);
        eRoofInst.setColorAt(i, eCol.set(r.colorHex));
      });
      eRoofInst.instanceMatrix.needsUpdate = true;
      if (eRoofInst.instanceColor) eRoofInst.instanceColor.needsUpdate = true;
      eRoofInst.computeBoundingSphere();
      scene.add(eRoofInst);
    }
  }

  // =========================================================
  // INSTANCED TREES (420) & ROCKS (160) — Placed OUTSIDE all 500+ houses/buildings/mansions!
  // =========================================================
  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    map: foliageTex.bark.map,
    bumpMap: foliageTex.bark.bumpMap,
    bumpScale: 0.06,
    roughness: 0.88,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    map: foliageTex.leaf.map,
    bumpMap: foliageTex.leaf.bumpMap,
    bumpScale: 0.05,
    roughness: 0.78,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    map: rockTex.map,
    bumpMap: rockTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.82,
    flatShading: true,
  });

  const isInsideBuilding = (x: number, z: number) =>
    buildingGrid.isInside(x, z, 3.6) || exclusionGrid.isInside(x, z, 2.8);

  const findClearSpot = (bx: number, bz: number, pad = 2.2): [number, number] => {
    if (!buildingGrid.isInside(bx, bz, pad) && !exclusionGrid.isInside(bx, bz, pad)) {
      return [bx, bz];
    }
    for (let r = 6; r <= 34; r += 6) {
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        const tx = bx + Math.cos(ang) * r;
        const tz = bz + Math.sin(ang) * r;
        if (
          bermudaGroundHeightAt(tx, tz) > 0.2 &&
          !buildingGrid.isInside(tx, tz, pad) &&
          !exclusionGrid.isInside(tx, tz, pad)
        ) {
          return [tx, tz];
        }
      }
    }
    return [bx, bz];
  };

  const treeCoords: { x: number; y: number; z: number; s: number }[] = [];
  for (let i = 0; i < 2400 && treeCoords.length < 380; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 45 + Math.sqrt(rand()) * 1680;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    const y = bermudaGroundHeightAt(x, z);
    if (y < 0.2 || isNearRoad(x, z, 9.5) || isInsideBuilding(x, z)) continue;
    treeCoords.push({ x, y, z, s: 1.05 + rand() * 0.85 });
  }

  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.36, 0.52, 3.2, 7), trunkMat, treeCoords.length);
  const cone1Inst = new THREE.InstancedMesh(new THREE.ConeGeometry(2.35, 3.6, 7), leafMat, treeCoords.length);
  const cone2Inst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.65, 2.9, 7), leafMat, treeCoords.length);
  trunkInst.castShadow = true;
  cone1Inst.castShadow = true;
  cone2Inst.castShadow = true;

  const dummy = new THREE.Object3D();
  const cLeafA = new THREE.Color('#2F6E31');
  const cLeafB = new THREE.Color('#3F8D3F');
  const cLeafC = new THREE.Color('#4A9D46');

  treeCoords.forEach((tr, idx) => {
    dummy.position.set(tr.x, tr.y + 1.6 * tr.s, tr.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(tr.s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tr.x, tr.y + 3.9 * tr.s, tr.z);
    dummy.updateMatrix();
    cone1Inst.setMatrixAt(idx, dummy.matrix);
    cone1Inst.setColorAt(idx, idx % 3 === 0 ? cLeafA : idx % 3 === 1 ? cLeafB : cLeafC);

    dummy.position.set(tr.x, tr.y + 5.6 * tr.s, tr.z);
    dummy.updateMatrix();
    cone2Inst.setMatrixAt(idx, dummy.matrix);
    cone2Inst.setColorAt(idx, idx % 2 === 0 ? cLeafB : cLeafC);

    harvestProps.push({
      id: `tree_${idx}`,
      kind: 'wood',
      x: tr.x,
      y: tr.y,
      z: tr.z,
      radius: 0.9 * tr.s,
      height: 6.5 * tr.s,
      hp: 100,
      instanceType: 'tree',
      instanceIndex: idx,
      destroyed: false,
    });
  });
  trunkInst.computeBoundingSphere();
  cone1Inst.computeBoundingSphere();
  cone2Inst.computeBoundingSphere();
  scene.add(trunkInst, cone1Inst, cone2Inst);

  // Rocks (140 instanced boulders)
  const rockCoords: { x: number; y: number; z: number; s: number; rx: number; ry: number }[] = [];
  for (let i = 0; i < 1200 && rockCoords.length < 140; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 45 + Math.sqrt(rand()) * 1720;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    const y = bermudaGroundHeightAt(x, z);
    if (y < -0.2 || isNearRoad(x, z, 9.0) || isInsideBuilding(x, z)) continue;
    rockCoords.push({ x, y, z, s: 1.0 + rand() * 1.1, rx: rand() * 2, ry: rand() * 3 });
  }
  const rockInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.35, 0), rockMat, rockCoords.length);
  rockInst.castShadow = true;
  const rockColA = new THREE.Color('#64748B');
  const rockColB = new THREE.Color('#788292');
  rockCoords.forEach((rk, idx) => {
    dummy.position.set(rk.x, rk.y + 0.75 * rk.s, rk.z);
    dummy.rotation.set(rk.rx, rk.ry, 0);
    dummy.scale.setScalar(rk.s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
    rockInst.setColorAt(idx, idx % 2 === 0 ? rockColA : rockColB);
    harvestProps.push({
      id: `rock_${idx}`,
      kind: 'stone',
      x: rk.x,
      y: rk.y,
      z: rk.z,
      radius: 1.35 * rk.s,
      height: 1.9 * rk.s,
      hp: 120,
      instanceType: 'rock',
      instanceIndex: idx,
      destroyed: false,
    });
  });
  rockInst.computeBoundingSphere();
  scene.add(rockInst);

  // Metal Containers scattered near roads/industrial POIs (50)
  const crateMat = new THREE.MeshStandardMaterial({
    color: '#0369A1',
    bumpMap: buildTextureSets.metal.bumpMap,
    bumpScale: 0.05,
    roughness: 0.35,
    metalness: 0.75,
  });
  for (let i = 0; i < 50; i++) {
    const poi = BERMUDA_POIS[i % BERMUDA_POIS.length];
    const ang = rand() * Math.PI * 2;
    const dist = 28 + rand() * 85;
    const x = poi.x + Math.cos(ang) * dist;
    const z = poi.z + Math.sin(ang) * dist;
    const y = bermudaGroundHeightAt(x, z);
    if (y < 0 || isNearRoad(x, z, 9.5) || isInsideBuilding(x, z)) continue;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rand() * Math.PI;
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.4, 4.6), crateMat);
    box.position.y = 1.2;
    box.castShadow = true;
    g.add(box);
    scene.add(g);
    harvestProps.push({
      id: `metal_${i}`,
      kind: 'metal',
      x,
      y,
      z,
      radius: 1.7,
      height: 2.4,
      hp: 140,
      mesh: g,
      destroyed: false,
    });
  }

  const destroyInstancedProp = (prop: BermudaHarvestProp) => {
    if (prop.instanceType === 'tree' && prop.instanceIndex !== undefined) {
      trunkInst.setMatrixAt(prop.instanceIndex, _zeroMat);
      cone1Inst.setMatrixAt(prop.instanceIndex, _zeroMat);
      cone2Inst.setMatrixAt(prop.instanceIndex, _zeroMat);
      trunkInst.instanceMatrix.needsUpdate = true;
      cone1Inst.instanceMatrix.needsUpdate = true;
      cone2Inst.instanceMatrix.needsUpdate = true;
    } else if (prop.instanceType === 'rock' && prop.instanceIndex !== undefined) {
      rockInst.setMatrixAt(prop.instanceIndex, _zeroMat);
      rockInst.instanceMatrix.needsUpdate = true;
    } else if (prop.mesh) {
      prop.mesh.visible = false;
    }
  };

  // =========================================================
  // LANDMARK LOOT CHESTS + AMMO BOXES + SLURP BARRELS + LAUNCH PADS
  // =========================================================
  const baseChestSpots: [number, number, number?][] = [
    // Clock Tower
    [0, 74], [14, 90], [-14, 90], [-34, 78], [34, 78], [0, 118],
    // Factory (includes famous Factory Roof!)
    [-320, 540, bermudaGroundHeightAt(-320, 540) + 11.1],
    [-332, 535, bermudaGroundHeightAt(-320, 540) + 11.1],
    [-304, 546, bermudaGroundHeightAt(-320, 540) + 11.1],
    [-290, 566], [-345, 565], [-320, 505],
    // Bimasakti Strip
    [-360, -106], [-386, -138], [-334, -102], [-386, -104], [-334, -136],
    // Mill
    [1100, -1036], [1074, -1060], [1124, -1060], [1066, -1036],
    // Shipyard
    [80, -1505], [56, -1525], [106, -1515], [86, -1562, bermudaGroundHeightAt(80, -1520) + 5.95],
    // Pochinok
    [-440, 1180], [-464, 1160], [-418, 1162], [-462, 1202], [-416, 1204],
    // Katulistiwa
    [-1020, -740], [-1042, -756], [-996, -754], [-1038, -718],
    // Observatory
    [-1520, -195], [-1494, -220], [-1544, -220], [-1504, -192],
    // Rim Nam Village (on boardwalk)
    [-1360, 1020, 0.52], [-1382, 1020, 0.52], [-1338, 1020, 0.52], [-1360, 998, 0.52],
    // Cape Town
    [1460, 310], [1442, 290], [1442, 330], [1494, 310],
    // Mars Electric
    [780, 1255], [756, 1280], [804, 1280], [754, 1304],
  ];
  for (const spot of baseChestSpots) {
    if (spot[2] !== undefined || !isInsideBuilding(spot[0], spot[1])) {
      chestSpots.push(spot);
    }
  }

  // Scatter 75 extra wilderness, hilltop, roadside & coastal chests across the whole island
  let islandChests = 0;
  for (let i = 0; i < 600 && islandChests < 75; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 140 + Math.sqrt(rand()) * 1580;
    const cx = Math.round((Math.cos(ang) * dist) * 2) / 2;
    const cz = Math.round((Math.sin(ang) * dist) * 2) / 2;
    const cy = bermudaGroundHeightAt(cx, cz);
    if (cy < 0.25 || isNearRoad(cx, cz, 9.0) || isInsideBuilding(cx, cz)) continue;
    chestSpots.push([cx, cz, cy]);
    islandChests++;
  }

  const ammoSpots: [number, number][] = [];
  BERMUDA_POIS.forEach((p, idx) => {
    ammoSpots.push(
      findClearSpot(p.x + 18, p.z + 14, 1.2),
      findClearSpot(p.x - 19, p.z - 15, 1.2),
      findClearSpot(p.x + (idx % 2 === 0 ? -24 : 24), p.z, 1.2)
    );
  });

  const slurpSpots: [number, number][] = [];
  BERMUDA_POIS.forEach((p, idx) => {
    slurpSpots.push(
      findClearSpot(p.x + 11, p.z - 12, 1.2),
      findClearSpot(p.x - 14, p.z + 11 + (idx % 3), 1.2)
    );
  });

  const campfireSpots: [number, number][] = (
    [
      [0, 66], [240, -420], [-300, 505], [-360, -88], [1100, -1020],
      [80, -1485], [-440, 1145], [-1020, -705], [-1520, -180], [-1360, 1045],
      [1460, 275], [780, 1240], [420, 150], [-680, 220],
    ] as [number, number][]
  ).map(([cx, cz]) => findClearSpot(cx, cz, 1.6));

  // 16 Launch Pads for fast Bermuda rotations
  const padSpots: [number, number][] = (
    [
      [0, 48], [0, 136],
      [240, -412], [272, -460],
      [-280, 540], [-362, 540],
      [-360, -78], [1072, -1060],
      [80, -1475], [-440, 1135],
      [-1020, -695], [-1490, -220],
      [-1330, 1020], [1425, 310],
      [780, 1235], [520, -180],
    ] as [number, number][]
  ).map(([px, pz]) => findClearSpot(px, pz, 2.2));

  const vendSpots: { pos: [number, number]; weapon: WeaponDef; cost: number }[] = [
    { pos: findClearSpot(20, 96, 1.8), weapon: WEAPONS.rpg_epico, cost: 150 },
    { pos: findClearSpot(222, -432, 1.8), weapon: WEAPONS.ar_lendario, cost: 100 },
    { pos: findClearSpot(-295, 520, 1.8), weapon: WEAPONS.shotgun_pump, cost: 90 },
    { pos: findClearSpot(-340, -110, 1.8), weapon: WEAPONS.chug_jug, cost: 120 },
    { pos: findClearSpot(1082, -1042, 1.8), weapon: WEAPONS.sniper_lendario, cost: 140 },
    { pos: findClearSpot(-422, 1168, 1.8), weapon: WEAPONS.smg_raro, cost: 80 },
  ];

  const vanSpots: [number, number][] = (
    [
      [18, 72],
      [215, -435],
      [-296, 565],
      [-342, -135],
      [-424, 1196],
    ] as [number, number][]
  ).map(([vx, vz]) => findClearSpot(vx, vz, 2.8));

  const llamaSpots: [number, number][] = (
    [
      [95, -160],
      [-190, 320],
      [480, -740],
      [-720, -420],
      [-860, 740],
      [920, -420],
      [440, 960],
      [-1240, 260],
    ] as [number, number][]
  ).map(([lx, lz]) => findClearSpot(lx, lz, 1.5));

  const voxelSpots: [number, number][] = [];
  BERMUDA_POIS.forEach((p) => {
    voxelSpots.push(findClearSpot(p.x + 16, p.z + 16, 1.6), findClearSpot(p.x - 16, p.z - 16, 1.6));
  });
  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * Math.PI * 2;
    const dist = 190 + (i % 5) * 280;
    voxelSpots.push(findClearSpot(Math.cos(ang) * dist, Math.sin(ang) * dist, 1.6));
  }

  const vehicleSpots: { x: number; z: number; yaw: number; kind: 'car' | 'moto' }[] = [];
  for (let i = 0; i < 16; i++) {
    const [x1, z1, x2, z2] = BERMUDA_ROADS[i % BERMUDA_ROADS.length];
    const tRoad = i < BERMUDA_ROADS.length ? 0.36 : 0.68;
    const rx = THREE.MathUtils.lerp(x1, x2, tRoad);
    const rz = THREE.MathUtils.lerp(z1, z2, tRoad);
    const segAng = Math.atan2(x2 - x1, z2 - z1);
    const side = i % 2 === 0 ? 1 : -1;
    const vx = rx + Math.cos(segAng) * side * 6.8;
    const vz = rz - Math.sin(segAng) * side * 6.8;
    if (bermudaGroundHeightAt(vx, vz) > 0.1) {
      vehicleSpots.push({
        x: vx,
        z: vz,
        yaw: segAng,
        kind: i % 2 === 0 ? 'car' : 'moto',
      });
    }
  }

  return {
    buildingColliders,
    buildingGrid,
    harvestProps,
    chestSpots,
    indoorLootSpots,
    ammoSpots,
    slurpSpots,
    campfireSpots,
    padSpots,
    vendSpots,
    vanSpots,
    llamaSpots,
    voxelSpots,
    vehicleSpots,
    disposableTextures,
    destroyInstancedProp,
  };
}
