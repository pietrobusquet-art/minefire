import * as THREE from 'three';
import {
  CRAFTING_RECIPES,
  EMOTES,
  FISTS,
  RARITY_COLORS,
  SKINS,
  VOXEL_MAT_INFO,
  WEAPONS,
  createInitialCraftedInventory,
} from '../data/catalog';
import {
  BuildPieceType,
  CharacterPower,
  DamagePopup,
  GameModeInfo,
  GameSettings,
  HudPowerState,
  InventorySlot,
  KillFeedEntry,
  Loadout,
  MatchHudState,
  MaterialType,
  PowerEffectType,
  SoundIndicator,
  VehicleHudState,
  VoxelBlueprintId,
  VoxelMaterialType,
  VoxelMats,
  WeaponDef,
} from '../types/game';
import {
  BERMUDA_POIS,
  BERMUDA_ROADS,
  BermudaHarvestProp,
  BermudaSpatialGrid,
  BermudaWorldData,
  bermudaGroundHeightAt,
  buildBermudaWorld,
  getBermudaPoiName,
} from './BermudaMapBuilder';
import {
  animateCharacterRig,
  buildCharacterRig,
  CharacterRig,
  createBooyahFlagMesh,
  setCharacterHandWeapon,
  triggerRigBuildPulse,
  triggerRigRecoil,
  triggerRigShoot,
} from './CharacterBuilder';
import {
  GlooColumnCollider,
  GlooWallMaterials,
  collideGlooColumnsHorizontal,
  computeCurvedGlooAnchor,
  createCurvedMinecraftGlooWall,
  createGlooWallMaterials,
  getGlooColumnsFloorHeight,
  setGlooGhostMaterial,
} from './GlooWallBuilder';
import { soundEngine, TerrainSurface } from './SoundEngine';
import {
  afterDraw,
  applyStudioEnvironment,
  createBuildTextureSet,
  createGrassTerrainSet,
  createRoadTextureSet,
  createStudioRenderer,
  createWaterTextureSet,
  detectSoftwareWebGL,
  RealisticMaterialSet,
} from './ThreeUtils';
import {
  buildCraftedVoxelStructure,
  collideVoxelStructuresHorizontal,
  CraftedStructureInstance,
  createVoxelBlockMaterials,
  getVoxelStandingMaterial,
  getVoxelStructuresFloorHeight,
  spawnVoxelResourceNode,
  VoxelBlockMaterials,
  VoxelResourceNode,
} from './VoxelBuilder';

type HarvestProp = BermudaHarvestProp;

interface PlayerBuildPiece {
  id: string;
  type: BuildPieceType;
  mat: MaterialType;
  editShape?: 'full' | 'door' | 'window' | 'half';
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  mesh: THREE.Object3D;
  glooColumns?: GlooColumnCollider[];
}

interface ChestObj {
  id: string;
  x: number;
  y: number;
  z: number;
  opened: boolean;
  openAnim: number;
  mesh: THREE.Group;
  lid?: THREE.Object3D;
  beacon?: THREE.Object3D;
  aura?: THREE.Object3D;
}

interface LootLlamaObj {
  id: string;
  x: number;
  y: number;
  z: number;
  opened: boolean;
  mesh: THREE.Group;
}

interface AmmoBoxObj {
  id: string;
  x: number;
  y: number;
  z: number;
  opened: boolean;
  mesh: THREE.Group;
  lid: THREE.Object3D;
}

interface SlurpBarrelObj {
  id: string;
  x: number;
  y: number;
  z: number;
  destroyed: boolean;
  mesh: THREE.Group;
}

interface CampfireObj {
  id: string;
  x: number;
  y: number;
  z: number;
  lit: boolean;
  timer: number;
  mesh: THREE.Group;
  flame: THREE.Object3D;
}

interface LaunchPadObj {
  id: string;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
}

interface SupplyDropObj {
  x: number;
  y: number;
  z: number;
  targetY: number;
  landed: boolean;
  opened: boolean;
  mesh: THREE.Group;
  balloon: THREE.Object3D;
  beacon: THREE.Object3D;
}

interface VendingMachineObj {
  id: string;
  x: number;
  y: number;
  z: number;
  weapon: WeaponDef;
  cost: number;
  used: boolean;
  mesh: THREE.Group;
}

interface RebootVanObj {
  id: string;
  x: number;
  y: number;
  z: number;
  cooldown: number;
  mesh: THREE.Group;
  beacon: THREE.Object3D;
}

interface ActiveProjectile {
  kind: 'rpg' | 'grenade';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
  radius: number;
  mesh: THREE.Mesh;
}

interface ExplosionVfx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface LootDrop {
  id: string;
  x: number;
  y: number;
  z: number;
  startX: number;
  startY: number;
  startZ: number;
  popProgress: number;
  pickupDelay: number;
  weapon: WeaponDef;
  ammo: number;
  mesh: THREE.Group;
  itemMesh: THREE.Object3D;
}

interface TracerBeam {
  mesh: THREE.Mesh;
  life: number;
}

interface BotActor {
  id: string;
  name: string;
  isAlly: boolean;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  shield: number;
  alive: boolean;
  weapon: WeaponDef;
  fireCooldown: number;
  aiTimer: number;
  targetX: number;
  targetZ: number;
  hitFlash: number;
  builtCoverAt: number;
  frozenTimer?: number;
}

interface VehicleObj {
  id: string;
  kind: 'car' | 'moto';
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  hp: number;
  maxHp: number;
  nitro: number;
  mesh: THREE.Group;
  wheels: THREE.Object3D[];
  nitroFlames: THREE.Object3D[];
}

const BOT_NAMES = [
  'NinjaBR_99', 'TropaDoCapa', 'LendaSombria', 'VortexX', 'GatoGalatico', 'BananinhaPro',
  'SniperCarioca', 'FuriaAzul', 'CaveiraGold', 'Kitsune_PT', 'ReiDaIlha', 'Tempestade77',
  'MestreRampa', 'TiroCerto', 'ZeroPing_BR', 'PinguimTatico', 'DracoNeon', 'LoboAlfa',
  'PixelMaster', 'CyberViper', 'FlashEdit', 'CorvoNoturno', 'TigreDeAco', 'NuvemRoxa',
];

// Reusable math temporaries (zero GC in loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

export function groundHeightAt(x: number, z: number): number {
  return bermudaGroundHeightAt(x, z);
}

export class MatchEngine {
  private mount: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private envTex: THREE.Texture;

  private settings: GameSettings;
  private loadout: Loadout;
  private mode: GameModeInfo;
  private playerName: string;
  private onHudUpdate: (hud: MatchHudState) => void;
  private onDamagePopup: (popup: DamagePopup) => void;
  private onQuestProgress: (questId: string, delta: number) => void;
  private onMatchFinish: (summary: { placement: number; elims: number; damage: number; built: number; xp: number }) => void;
  private onOpenCraftingPrompt?: () => void;
  private onPauseToggle: () => void;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private paused = false;

  // Textures & Shared Materials
  private buildTextureSets: Record<MaterialType, RealisticMaterialSet>;
  private grassTerrainSet!: RealisticMaterialSet;
  private waterTexSet!: RealisticMaterialSet;
  private roadTexSet!: RealisticMaterialSet;
  private worldTextures: THREE.Texture[] = [];
  private buildMaterials: Record<MaterialType, THREE.MeshStandardMaterial>;
  private glooMaterials: GlooWallMaterials;
  private ghostGlooGroup: THREE.Group;

  // Player state
  private playerRig: CharacterRig;
  private playerPos = new THREE.Vector3(-1780, 225, -1480);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private charYaw = Math.PI;
  private playerPitch = 0.22;
  private onGround = false;
  private isCrouching = false;
  private isSliding = false;
  private isSprinting = false;
  private slideTimer = 0;
  private slideJumpBoost = 0;
  private combatFaceTimer = 0;
  private slideDirX = 0;
  private slideDirZ = -1;
  private camHeightOffset = 0;
  private stepTimer = 0;
  private hp = 100;
  private shield = 50;
  private eliminations = 0;
  private damageDealt = 0;
  private structuresBuilt = 0;
  private mats = { wood: 80, stone: 40, metal: 20 };

  private phase: MatchHudState['phase'] = 'bus';
  private busProgress = 0.1;
  private busMesh: THREE.Group;
  private heliMainRotor: THREE.Object3D | null = null;
  private heliTailRotor: THREE.Object3D | null = null;

  private slots: (InventorySlot | null)[] = [null, null, null, null, null];
  private activeSlot = 0;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private reloadTotal = 1;
  private isReloading = false;
  private swingTimer = 0;
  private emoteTimer = 0;
  private emotingName: string | null = null;

  private buildMode = false;
  private activeBuildPiece: BuildPieceType = 'wall';
  private activeMaterial: MaterialType = 'wood';
  private isMouseDown = false;
  private isAiming = false;
  private crosshairBloom = 0;
  private aimTargetLocked = false;
  private aimTargetHead = false;
  private isPointerLocked = false;
  private keys: Record<string, boolean> = {};

  // World collections
  private harvestProps: HarvestProp[] = [];
  private destroyInstancedProp!: (prop: HarvestProp) => void;
  private buildingGrid!: BermudaSpatialGrid;
  private playerBuilds: PlayerBuildPiece[] = [];
  private chests: ChestObj[] = [];
  private lootLlamas: LootLlamaObj[] = [];
  private ammoBoxes: AmmoBoxObj[] = [];
  private slurpBarrels: SlurpBarrelObj[] = [];
  private campfires: CampfireObj[] = [];
  private launchPads: LaunchPadObj[] = [];
  private supplyDrop: SupplyDropObj | null = null;
  private supplyDropTimer = 28;
  private vendingMachines: VendingMachineObj[] = [];
  private rebootVans: RebootVanObj[] = [];
  private projectiles: ActiveProjectile[] = [];
  private explosions: ExplosionVfx[] = [];
  private lootDrops: LootDrop[] = [];
  private tracers: TracerBeam[] = [];
  private bots: BotActor[] = [];
  private killFeed: KillFeedEntry[] = [];

  private goldBars = 150;
  private hasCrown = false;
  private weakPointCombo = 0;
  private launchPadCooldown = 0;

  // Voxel Crafting System
  private voxelBlockMats!: VoxelBlockMaterials;
  private voxelNodes: VoxelResourceNode[] = [];
  private craftedStructures: CraftedStructureInstance[] = [];
  private voxelMats: VoxelMats = { tronco: 4, pedra: 4, ferro: 2, cristal: 2 };
  private craftedItems: Record<VoxelBlueprintId, number> = createInitialCraftedInventory();
  private activeBlueprint: VoxelBlueprintId = 'voxel_wood';
  private craftBanner: string | null = null;
  private craftBannerTimer = 0;

  // Character Power System, Vehicles & Flags
  private powerCooldown = 0;
  private powerActiveTimer = 0;
  private activePowerEffect: PowerEffectType | null = null;
  private activePowerValue = 0;
  private powerBanner: string | null = null;
  private powerBannerTimer = 0;
  private powerRings: { mesh: THREE.Mesh; life: number; maxLife: number; expandSpeed: number }[] = [];
  private vehicles: VehicleObj[] = [];
  private activeVehicle: VehicleObj | null = null;
  private vehicleEnterTimer = 0;
  private nitroSfxCooldown = 0;
  private chestAnimTimer = 0;
  private plantedFlags: { group: THREE.Group; clothMesh: THREE.Mesh; dispose: () => void }[] = [];

  // Admin Live Events State
  private adminGodTimer = 0;
  private adminInfiniteAmmoTimer = 0;
  private adminOneShotTimer = 0;
  private adminDamageMultTimer = 0;
  private adminSpeedBoostTimer = 0;
  private adminGravityTimer = 0;
  private adminZeroPowerCdTimer = 0;
  private adminVampireTimer = 0;
  private adminMeteorTimer = 0;
  private adminMeteorSpawnCd = 0;
  private adminLightningTimer = 0;
  private adminLightningCd = 0;
  private adminWeatherTimer = 0;
  private adminMeteors: { mesh: THREE.Mesh; x: number; y: number; z: number; vx: number; vy: number; vz: number }[] = [];
  private adminLightningBolts: { mesh: THREE.Mesh; life: number }[] = [];

  // Storm
  private stormMesh: THREE.Mesh;
  private stormPhase = 1;
  private stormTimer = 42;
  private stormPhaseDuration = 42;
  private stormShrinking = false;
  private stormCenter = new THREE.Vector2(0, 0);
  private stormRadius = 2150;
  private nextStormCenter = new THREE.Vector2(80, -60);
  private nextStormRadius = 1280;

  // Timing & HUD throttling
  private lastHudEmit = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private hitMarkerAt = 0;
  private hitMarkerKill = false;
  private hitMarkerHeadshot = false;
  private hitMarkerShield = false;
  private damageFlashAt = 0;
  private damageAngleRad: number | null = null;
  private stormFlashCooldown = 0;
  private killBanner: { title: string; victim: string; weapon: string; at: number } | null = null;
  private placement: number | null = null;
  private killedBy: string | null = null;
  private matchEnded = false;

  private raycaster = new THREE.Raycaster();

  constructor(opts: {
    mount: HTMLElement;
    loadout: Loadout;
    settings: GameSettings;
    mode: GameModeInfo;
    playerName?: string;
    hasCrown?: boolean;
    onHudUpdate: (hud: MatchHudState) => void;
    onDamagePopup: (popup: DamagePopup) => void;
    onQuestProgress: (questId: string, delta: number) => void;
    onMatchFinish: (summary: { placement: number; elims: number; damage: number; built: number; xp: number }) => void;
    onOpenCraftingPrompt?: () => void;
    onPauseToggle: () => void;
  }) {
    this.mount = opts.mount;
    this.loadout = opts.loadout;
    this.settings = opts.settings;
    this.mode = opts.mode;
    this.playerName = (opts.playerName || 'Jogador').trim();
    this.hasCrown = !!opts.hasCrown;
    this.onHudUpdate = opts.onHudUpdate;
    this.onDamagePopup = opts.onDamagePopup;
    this.onQuestProgress = opts.onQuestProgress;
    this.onMatchFinish = opts.onMatchFinish;
    this.onOpenCraftingPrompt = opts.onOpenCraftingPrompt;
    this.onPauseToggle = opts.onPauseToggle;

    if (this.mode.id === 'treino') {
      this.mats = { wood: 999, stone: 999, metal: 999 };
      this.voxelMats = { tronco: 12, pedra: 12, ferro: 8, cristal: 6 };
      this.goldBars = 500;
    }

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = createStudioRenderer(this.mount, this.isSoftwareGl, this.settings.shadows, this.settings.quality);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#6EC1F8');
    this.scene.fog = new THREE.FogExp2('#88CCF8', 0.00038);
    this.envTex = applyStudioEnvironment(this.scene, this.renderer);

    const w = this.mount.clientWidth || window.innerWidth;
    const h = this.mount.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, w / h, 0.2, 3400);

    // Lighting
    const hemi = new THREE.HemisphereLight('#BAE6FD', '#3F6212', 0.85);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFFBEB', 1.65);
    sun.position.set(240, 360, 180);
    sun.castShadow = !this.isSoftwareGl && this.settings.shadows;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -320;
    sun.shadow.camera.right = 320;
    sun.shadow.camera.top = 320;
    sun.shadow.camera.bottom = -320;
    sun.shadow.camera.far = 900;
    sun.shadow.bias = -0.0005;
    this.sunLight = sun;
    this.scene.add(sun);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.buildTextureSets = {
      wood: createBuildTextureSet('wood', maxAniso),
      stone: createBuildTextureSet('stone', maxAniso),
      metal: createBuildTextureSet('metal', maxAniso),
    };
    this.buildMaterials = {
      wood: new THREE.MeshStandardMaterial({
        map: this.buildTextureSets.wood.map,
        bumpMap: this.buildTextureSets.wood.bumpMap,
        bumpScale: 0.06,
        roughness: 0.76,
      }),
      stone: new THREE.MeshStandardMaterial({
        map: this.buildTextureSets.stone.map,
        bumpMap: this.buildTextureSets.stone.bumpMap,
        bumpScale: 0.08,
        roughness: 0.84,
      }),
      metal: new THREE.MeshStandardMaterial({
        map: this.buildTextureSets.metal.map,
        bumpMap: this.buildTextureSets.metal.bumpMap,
        bumpScale: 0.05,
        roughness: 0.34,
        metalness: 0.78,
      }),
    };

    this.glooMaterials = createGlooWallMaterials();
    this.ghostGlooGroup = createCurvedMinecraftGlooWall(this.glooMaterials, 'wood', {
      centerX: 0,
      centerY: 0,
      centerZ: 0,
      rotY: 0,
      isGhost: true,
      ghostValid: true,
    }).group;
    this.ghostGlooGroup.visible = false;
    this.scene.add(this.ghostGlooGroup);

    // Build Huge Free Fire Bermuda World (5200x5200m + 12 POIs)
    this.voxelBlockMats = createVoxelBlockMaterials();
    this.buildTerrainAndOcean(maxAniso);
    const bermuda: BermudaWorldData = buildBermudaWorld(
      this.scene,
      this.buildTextureSets,
      this.buildMaterials,
      maxAniso
    );
    this.worldTextures = bermuda.disposableTextures;
    this.buildingGrid = bermuda.buildingGrid;
    this.harvestProps = bermuda.harvestProps;
    this.destroyInstancedProp = bermuda.destroyInstancedProp;
    this.populateChestsAndLoot(bermuda);
    this.populateFortniteProps(bermuda);
    this.populateVoxelNodes(bermuda);
    this.populateVehicles(bermuda);

    // Storm Cylinder
    const stormGeo = new THREE.CylinderGeometry(1, 1, 340, 64, 1, true);
    const stormMat = new THREE.MeshBasicMaterial({
      color: '#9333EA',
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.stormMesh = new THREE.Mesh(stormGeo, stormMat);
    this.stormMesh.position.y = 110;
    this.scene.add(this.stormMesh);
    this.updateStormVisual();

    // Battle Helicopter
    this.busMesh = this.createBattleHelicopter();
    this.scene.add(this.busMesh);

    // Player Rig + Initial Slot (Punho + starter AR in Treino)
    this.playerRig = buildCharacterRig(this.loadout, true);
    this.playerRig.root.visible = false; // Hidden while inside helicopter
    this.scene.add(this.playerRig.root);

    this.slots[0] = { weapon: WEAPONS.fist, ammoInMag: 0, reserveAmmo: 0, count: 1 };
    if (this.mode.id === 'treino') {
      this.slots[1] = { weapon: WEAPONS.ar_lendario, ammoInMag: 30, reserveAmmo: 240, count: 1 };
      this.slots[2] = { weapon: WEAPONS.shotgun_pump, ammoInMag: 5, reserveAmmo: 60, count: 1 };
      this.slots[3] = { weapon: WEAPONS.sniper_lendario, ammoInMag: 1, reserveAmmo: 30, count: 1 };
      this.slots[4] = { weapon: WEAPONS.shield_pot, ammoInMag: 1, reserveAmmo: 0, count: 3 };
    }

    // Spawn AI Bots across Bermuda POIs
    this.spawnBots();

    this.bindEvents();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.loop();
  }

  private buildTerrainAndOcean(maxAniso: number) {
    // Massive 5200x5200m Free Fire Bermuda Island
    this.grassTerrainSet = createGrassTerrainSet(maxAniso, 520);
    const terrainGeo = new THREE.PlaneGeometry(5200, 5200, 180, 180);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const colors: number[] = [];
    const cGrass = new THREE.Color('#4B8D41');
    const cSand = new THREE.Color('#E3C88B');
    const cRock = new THREE.Color('#64748B');

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = groundHeightAt(vx, vz);
      pos.setY(i, vy);

      if (vy < -0.25) {
        colors.push(cSand.r, cSand.g, cSand.b);
      } else if (vy > 15.0) {
        colors.push(cRock.r, cRock.g, cRock.b);
      } else {
        colors.push(cGrass.r, cGrass.g, cGrass.b);
      }
    }
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: this.grassTerrainSet.map,
      bumpMap: this.grassTerrainSet.bumpMap,
      bumpScale: 0.09,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);

    // Surrounding Ocean (10000x10000) with animated water texture
    this.waterTexSet = createWaterTextureSet(maxAniso);
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(10000, 10000),
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: this.waterTexSet.map,
        bumpMap: this.waterTexSet.bumpMap,
        bumpScale: 0.08,
        roughness: 0.16,
        metalness: 0.42,
        transparent: true,
        opacity: 0.92,
      })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -1.15;
    this.scene.add(ocean);

    // Bermuda Asphalt Road Network connecting all 12 POIs
    this.roadTexSet = createRoadTextureSet(maxAniso);
    const roadMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: this.roadTexSet.map,
      bumpMap: this.roadTexSet.bumpMap,
      bumpScale: 0.04,
      roughness: 0.86,
    });
    const segGeo = new THREE.BoxGeometry(11, 0.14, 1);
    for (const [x1, z1, x2, z2] of BERMUDA_ROADS) {
      const totalDist = Math.hypot(x2 - x1, z2 - z1);
      const steps = Math.max(4, Math.ceil(totalDist / 36));
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        const ax = THREE.MathUtils.lerp(x1, x2, t0);
        const az = THREE.MathUtils.lerp(z1, z2, t0);
        const bx = THREE.MathUtils.lerp(x1, x2, t1);
        const bz = THREE.MathUtils.lerp(z1, z2, t1);
        const ay = groundHeightAt(ax, az);
        const by = groundHeightAt(bx, bz);
        if (ay < -0.35 && by < -0.35) continue;

        const mx = (ax + bx) * 0.5;
        const mz = (az + bz) * 0.5;
        const my = Math.max(-0.2, (ay + by) * 0.5, groundHeightAt(mx, mz)) + 0.06;
        const segLen = Math.hypot(bx - ax, by - ay, bz - az) + 1.2;

        const seg = new THREE.Mesh(segGeo, roadMat);
        seg.position.set(mx, my, mz);
        seg.scale.z = segLen;
        seg.lookAt(bx, Math.max(-0.2, by) + 0.06, bz);
        seg.receiveShadow = true;
        this.scene.add(seg);
      }
    }
  }

  private populateVehicles(bermuda: BermudaWorldData) {
    const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.25, metalness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.15, metalness: 0.75 });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: '#FEF9C3',
      emissive: '#FDE047',
      emissiveIntensity: 0.85,
    });
    const flameMat = new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.9 });
    const carColors = ['#DC2626', '#2563EB', '#F59E0B', '#10B981', '#7C3AED'];
    const motoColors = ['#F97316', '#06B6D4', '#E11D48', '#84CC16'];

    bermuda.vehicleSpots.forEach((spot, idx) => {
      const y = groundHeightAt(spot.x, spot.z);
      const grp = new THREE.Group();
      grp.position.set(spot.x, y, spot.z);
      grp.rotation.y = spot.yaw;

      const wheels: THREE.Object3D[] = [];
      const nitroFlames: THREE.Object3D[] = [];

      if (spot.kind === 'car') {
        const bodyMat = new THREE.MeshStandardMaterial({
          color: carColors[idx % carColors.length],
          roughness: 0.28,
          metalness: 0.65,
        });
        const trimMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.5, metalness: 0.4 });

        // Lower chassis + hood + cabin
        const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 4.45), bodyMat);
        chassis.position.y = 0.64;
        chassis.castShadow = true;
        chassis.receiveShadow = true;
        grp.add(chassis);

        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.56, 2.05), glassMat);
        cabin.position.set(0, 1.2, -0.15);
        cabin.castShadow = true;
        grp.add(cabin);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.08, 1.85), bodyMat);
        roof.position.set(0, 1.5, -0.15);
        grp.add(roof);

        const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.34), trimMat);
        spoiler.position.set(0, 1.15, -2.05);
        grp.add(spoiler);

        const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.22), trimMat);
        bumperF.position.set(0, 0.42, 2.22);
        grp.add(bumperF);

        for (const hx of [-0.72, 0.72]) {
          const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.1), headlightMat);
          hl.position.set(hx, 0.68, 2.24);
          grp.add(hl);

          const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.75, 8), flameMat);
          flame.rotation.x = -Math.PI / 2;
          flame.position.set(hx * 0.65, 0.45, -2.55);
          flame.visible = false;
          grp.add(flame);
          nitroFlames.push(flame);
        }

        const wheelPositions: [number, number][] = [
          [-1.08, 1.38],
          [1.08, 1.38],
          [-1.08, -1.38],
          [1.08, -1.38],
        ];
        for (const [wx, wz] of wheelPositions) {
          const wg = new THREE.Group();
          wg.position.set(wx, 0.38, wz);
          const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12), tireMat);
          tire.rotation.z = Math.PI / 2;
          tire.castShadow = true;
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8), rimMat);
          hub.rotation.z = Math.PI / 2;
          wg.add(tire, hub);
          grp.add(wg);
          wheels.push(wg);
        }
      } else {
        const tankMat = new THREE.MeshStandardMaterial({
          color: motoColors[idx % motoColors.length],
          roughness: 0.26,
          metalness: 0.7,
        });
        const frameMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.45, metalness: 0.6 });

        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 1.55), frameMat);
        frame.position.set(0, 0.56, 0);
        frame.castShadow = true;
        grp.add(frame);

        const tank = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.85), tankMat);
        tank.position.set(0, 0.88, 0.26);
        tank.rotation.x = -0.18;
        tank.castShadow = true;
        grp.add(tank);

        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.75), tireMat);
        seat.position.set(0, 0.82, -0.38);
        grp.add(seat);

        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.92, 8), rimMat);
        handle.rotation.z = Math.PI / 2;
        handle.position.set(0, 1.12, 0.68);
        grp.add(handle);

        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.18), glassMat);
        visor.position.set(0, 1.04, 0.84);
        visor.rotation.x = 0.45;
        grp.add(visor);

        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.1), headlightMat);
        hl.position.set(0, 0.82, 0.94);
        grp.add(hl);

        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.75, 8), flameMat);
        flame.rotation.x = -Math.PI / 2;
        flame.position.set(0, 0.52, -1.35);
        flame.visible = false;
        grp.add(flame);
        nitroFlames.push(flame);

        for (const wz of [0.88, -0.82]) {
          const wg = new THREE.Group();
          wg.position.set(0, 0.36, wz);
          const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 12), tireMat);
          tire.rotation.z = Math.PI / 2;
          tire.castShadow = true;
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 8), rimMat);
          hub.rotation.z = Math.PI / 2;
          wg.add(tire, hub);
          grp.add(wg);
          wheels.push(wg);
        }
      }

      this.scene.add(grp);
      this.vehicles.push({
        id: `veh_${idx}`,
        kind: spot.kind,
        name: spot.kind === 'car' ? 'Carro Esportivo' : 'Moto Turbo',
        x: spot.x,
        y,
        z: spot.z,
        yaw: spot.yaw,
        speed: 0,
        hp: spot.kind === 'car' ? 600 : 340,
        maxHp: spot.kind === 'car' ? 600 : 340,
        nitro: 100,
        mesh: grp,
        wheels,
        nitroFlames,
      });
    });
  }

  private isInsideBuilding(x: number, z: number): boolean {
    return this.buildingGrid.isInside(x, z, 2);
  }

  private populateChestsAndLoot(bermuda: BermudaWorldData) {
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      emissive: '#F59E0B',
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.85,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.55 });
    const beaconMat = new THREE.MeshBasicMaterial({
      color: '#FDE047',
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    bermuda.chestSpots.forEach(([cx, cz, customY], idx) => {
      const cy = customY !== undefined ? customY : groundHeightAt(cx, cz);
      const g = new THREE.Group();
      g.position.set(cx, cy, cz);

      const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.8), trimMat);
      base.position.y = 0.28;
      base.castShadow = true;
      g.add(base);

      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.56, -0.4);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.36, 0.84), goldMat);
      lid.position.set(0, 0.16, 0.4);
      lid.castShadow = true;
      lidPivot.add(lid);
      const clasp = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.2, 0.1),
        new THREE.MeshStandardMaterial({ color: '#FEF08A', emissive: '#FACC15', emissiveIntensity: 0.8 })
      );
      clasp.position.set(0, 0.06, 0.82);
      lidPivot.add(clasp);
      g.add(lidPivot);

      const aura = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 1.05, 20),
        new THREE.MeshBasicMaterial({ color: '#FDE047', side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = 0.05;
      g.add(aura);

      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 12, 10, 1, true), beaconMat);
      beacon.position.y = 6.2;
      g.add(beacon);

      this.scene.add(g);
      this.chests.push({
        id: `chest_${idx}`,
        x: cx,
        y: cy,
        z: cz,
        opened: false,
        openAnim: 0,
        mesh: g,
        lid: lidPivot,
        beacon,
        aura,
      });
    });

    // Scatter 150 Ground Weapons across all 12 Bermuda POIs, Villages & Mansions
    const groundWeapons = [
      WEAPONS.ar_raro,
      WEAPONS.shotgun_tatica,
      WEAPONS.smg_raro,
      WEAPONS.shield_pot,
      WEAPONS.medkit,
      WEAPONS.ar_lendario,
      WEAPONS.shotgun_pump,
      WEAPONS.sniper_lendario,
      WEAPONS.mini_shield,
    ];
    for (let i = 0; i < 150; i++) {
      const poi = BERMUDA_POIS[i % BERMUDA_POIS.length];
      const ang = (i * 2.39996) % (Math.PI * 2);
      const dist = 16 + ((i * 23) % 125);
      const x = poi.x + Math.cos(ang) * dist;
      const z = poi.z + Math.sin(ang) * dist;
      const y = poi.id === 'rim_nam' ? Math.max(0.52, groundHeightAt(x, z)) : groundHeightAt(x, z);
      if (y < 0 || this.isInsideBuilding(x, z)) continue;
      this.spawnLootDrop(x, y, z, groundWeapons[i % groundWeapons.length]);
    }

    const indoorWeaponPool = [
      WEAPONS.ar_raro,
      WEAPONS.shotgun_tatica,
      WEAPONS.smg_raro,
      WEAPONS.ar_lendario,
      WEAPONS.shotgun_pump,
      WEAPONS.sniper_lendario,
    ];
    const indoorHealPool = [WEAPONS.medkit, WEAPONS.shield_pot, WEAPONS.mini_shield];
    const indoorCap = Math.min(bermuda.indoorLootSpots.length, 240);
    for (let i = 0; i < indoorCap; i++) {
      const spot = bermuda.indoorLootSpots[i];
      const item =
        spot.kind === 'heal'
          ? indoorHealPool[i % indoorHealPool.length]
          : indoorWeaponPool[i % indoorWeaponPool.length];
      this.spawnLootDrop(spot.x, spot.y, spot.z, item);
    }
  }

  private populateFortniteProps(bermuda: BermudaWorldData) {
    // 1. 8 Lhamas de Saque (Supply Llamas)
    const llamaPurple = new THREE.MeshStandardMaterial({ color: '#A855F7', roughness: 0.45 });
    const llamaCyan = new THREE.MeshStandardMaterial({ color: '#22D3EE', roughness: 0.4 });
    const llamaPink = new THREE.MeshStandardMaterial({ color: '#EC4899', roughness: 0.45 });

    bermuda.llamaSpots.forEach(([lx, lz], i) => {
      const ly = groundHeightAt(lx, lz);
      const g = new THREE.Group();
      g.position.set(lx, ly, lz);
      g.rotation.y = i * 1.1;

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 1.4), llamaPurple);
      body.position.y = 0.88;
      body.castShadow = true;
      g.add(body);
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.34, 0.7), llamaCyan);
      saddle.position.y = 0.96;
      g.add(saddle);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 0.42), llamaPurple);
      neck.position.set(0, 1.48, 0.5);
      g.add(neck);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.65), llamaPink);
      head.position.set(0, 1.92, 0.66);
      g.add(head);
      for (const sx of [-0.28, 0.28]) {
        for (const sz of [-0.45, 0.45]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 0.22), llamaCyan);
          leg.position.set(sx, 0.28, sz);
          g.add(leg);
        }
      }
      this.scene.add(g);
      this.lootLlamas.push({ id: `llama_${i}`, x: lx, y: ly, z: lz, opened: false, mesh: g });
    });

    // 2. Caixas de Munição (Ammo Boxes) across all 12 POIs
    const ammoGreen = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.55, metalness: 0.35 });
    const ammoLatch = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.3, metalness: 0.7 });
    bermuda.ammoSpots.forEach(([ax, az], i) => {
      const ay = Math.hypot(ax + 1360, az - 1020) < 40 ? Math.max(0.52, groundHeightAt(ax, az)) : groundHeightAt(ax, az);
      if (ay < 0 || this.isInsideBuilding(ax, az)) return;

      const g = new THREE.Group();
      g.position.set(ax, ay, az);
      g.rotation.y = i * 0.65;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.48), ammoGreen);
      base.position.y = 0.18;
      base.castShadow = true;
      g.add(base);
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.36, -0.24);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.5), ammoGreen);
      lid.position.set(0, 0.05, 0.24);
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.06), ammoLatch);
      latch.position.set(0, 0.02, 0.5);
      lidPivot.add(lid, latch);
      g.add(lidPivot);
      this.scene.add(g);
      this.ammoBoxes.push({ id: `ammo_${i}`, x: ax, y: ay, z: az, opened: false, mesh: g, lid: lidPivot });
    });

    // 3. Barris de Glup (Slurp Barrels)
    const barrelCyan = new THREE.MeshStandardMaterial({
      color: '#06B6D4',
      emissive: '#0891B2',
      emissiveIntensity: 0.5,
      roughness: 0.22,
      metalness: 0.3,
    });
    const barrelRim = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.4, metalness: 0.7 });
    bermuda.slurpSpots.forEach(([sx, sz], i) => {
      const sy = Math.hypot(sx + 1360, sz - 1020) < 40 ? Math.max(0.52, groundHeightAt(sx, sz)) : groundHeightAt(sx, sz);
      if (sy < -0.5) return;
      const g = new THREE.Group();
      g.position.set(sx, sy, sz);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.35, 12), barrelCyan);
      cyl.position.y = 0.68;
      cyl.castShadow = true;
      g.add(cyl);
      for (const ry of [0.22, 1.12]) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.59, 0.59, 0.1, 12), barrelRim);
        ring.position.y = ry;
        g.add(ring);
      }
      this.scene.add(g);
      this.slurpBarrels.push({ id: `slurp_${i}`, x: sx, y: sy, z: sz, destroyed: false, mesh: g });
    });

    // 4. Fogueiras Aconchegantes (Campfires)
    const logMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.85 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.9 });
    const flameMat = new THREE.MeshBasicMaterial({ color: '#FB923C' });
    bermuda.campfireSpots.forEach(([fx, fz], i) => {
      const fy = Math.hypot(fx + 1360, fz - 1020) < 40 ? Math.max(0.52, groundHeightAt(fx, fz)) : groundHeightAt(fx, fz);
      const g = new THREE.Group();
      g.position.set(fx, fy, fz);
      for (let s = 0; s < 8; s++) {
        const a = (s / 8) * Math.PI * 2;
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.4), stoneMat);
        st.position.set(Math.cos(a) * 0.95, 0.12, Math.sin(a) * 0.95);
        g.add(st);
      }
      for (let l = 0; l < 3; l++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.4, 7), logMat);
        log.rotation.z = Math.PI / 2;
        log.rotation.y = (l * Math.PI) / 3;
        log.position.y = 0.16;
        g.add(log);
      }
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.15, 6), flameMat);
      flame.position.y = 0.65;
      flame.visible = false;
      g.add(flame);
      this.scene.add(g);
      this.campfires.push({ id: `camp_${i}`, x: fx, y: fy, z: fz, lit: false, timer: 0, mesh: g, flame });
    });

    // 5. 16 Plataformas de Lançamento (Launch Pads)
    const padFrameMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.35, metalness: 0.8 });
    const padCoreMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0EA5E9',
      emissiveIntensity: 0.85,
      roughness: 0.15,
    });
    bermuda.padSpots.forEach(([px, pz], i) => {
      const py = Math.hypot(px + 1360, pz - 1020) < 40 ? Math.max(0.52, groundHeightAt(px, pz)) : groundHeightAt(px, pz);
      const g = new THREE.Group();
      g.position.set(px, py + 0.08, pz);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 3.4), padFrameMat);
      g.add(frame);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.24, 16), padCoreMat);
      g.add(core);
      this.scene.add(g);
      this.launchPads.push({ id: `pad_${i}`, x: px, y: py, z: pz, mesh: g });
    });

    // 6. Máquinas de Vendas (Vending Machines)
    bermuda.vendSpots.forEach((v, i) => {
      const [vx, vz] = v.pos;
      const vy = groundHeightAt(vx, vz);
      const g = new THREE.Group();
      g.position.set(vx, vy, vz);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 2.8, 1.1),
        new THREE.MeshStandardMaterial({ color: '#1E3A8A', roughness: 0.35, metalness: 0.45 })
      );
      body.position.y = 1.4;
      body.castShadow = true;
      g.add(body);
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.4, 0.12),
        new THREE.MeshStandardMaterial({
          color: v.weapon.color,
          emissive: v.weapon.color,
          emissiveIntensity: 0.65,
        })
      );
      screen.position.set(0, 1.65, 0.56);
      g.add(screen);
      this.scene.add(g);
      this.vendingMachines.push({
        id: `vend_${i}`,
        x: vx,
        y: vy,
        z: vz,
        weapon: v.weapon,
        cost: v.cost,
        used: false,
        mesh: g,
      });
    });

    // 7. Furgões de Reinicialização (Reboot Vans)
    const vanBodyMat = new THREE.MeshStandardMaterial({ color: '#0369A1', roughness: 0.35, metalness: 0.4 });
    const vanRoofMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0284C7',
      emissiveIntensity: 0.7,
    });
    const vanBeaconMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    bermuda.vanSpots.forEach(([rx, rz], i) => {
      const ry = groundHeightAt(rx, rz);
      const g = new THREE.Group();
      g.position.set(rx, ry, rz);
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.85, 4.8), vanBodyMat);
      chassis.position.y = 1.05;
      chassis.castShadow = true;
      g.add(chassis);
      const topPanel = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.35, 3.6), vanRoofMat);
      topPanel.position.y = 2.08;
      g.add(topPanel);
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.7, 16, 10, 1, true), vanBeaconMat);
      beacon.position.y = 9.8;
      g.add(beacon);
      this.scene.add(g);
      this.rebootVans.push({ id: `van_${i}`, x: rx, y: ry, z: rz, cooldown: 0, mesh: g, beacon });
    });
  }

  private spawnSupplyDrop() {
    if (this.supplyDrop && !this.supplyDrop.opened) return;
    if (this.supplyDrop) {
      this.scene.remove(this.supplyDrop.mesh);
      this.supplyDrop = null;
    }
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.random() * Math.max(80, this.stormRadius * 0.45);
    const sx = this.stormCenter.x + Math.cos(ang) * dist;
    const sz = this.stormCenter.y + Math.sin(ang) * dist;
    const targetY = Math.max(0.2, groundHeightAt(sx, sz));

    const g = new THREE.Group();
    g.position.set(sx, 140, sz);
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.45, 1.75),
      new THREE.MeshStandardMaterial({ color: '#0284C7', emissive: '#0369A1', emissiveIntensity: 0.45, roughness: 0.3 })
    );
    crate.position.y = 0.75;
    crate.castShadow = true;
    g.add(crate);

    const balloon = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.4 })
    );
    balloon.position.y = 4.6;
    g.add(balloon);

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.8, 36, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide })
    );
    beacon.position.y = 18;
    g.add(beacon);

    this.scene.add(g);
    this.supplyDrop = { x: sx, y: 140, z: sz, targetY, landed: false, opened: false, mesh: g, balloon, beacon };
    this.showCraftBanner('Entrega de Suprimentos caindo em Bermuda!', 3.2);
  }

  private populateVoxelNodes(bermuda: BermudaWorldData) {
    const kinds: VoxelMaterialType[] = ['tronco', 'pedra', 'ferro', 'cristal'];
    bermuda.voxelSpots.forEach(([vx, vz], idx) => {
      const vy = groundHeightAt(vx, vz);
      if (vy < -0.2 || this.isInsideBuilding(vx, vz)) return;
      this.voxelNodes.push(
        spawnVoxelResourceNode(this.scene, this.voxelBlockMats, `vox_ber_${idx}`, kinds[idx % kinds.length], vx, vy, vz)
      );
    });
  }

  private createLootVisualMesh(w: WeaponDef, rarityHex: string): THREE.Group {
    const item = new THREE.Group();
    const gunMetal = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.38, metalness: 0.72 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: rarityHex,
      emissive: rarityHex,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.4,
    });

    if (w.type === 'medkit') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.32, 0.44),
        new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.35 })
      );
      const crossMat = new THREE.MeshStandardMaterial({
        color: '#EF4444',
        emissive: '#DC2626',
        emissiveIntensity: 0.45,
      });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.08), crossMat);
      c1.position.y = 0.17;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.26), crossMat);
      c2.position.y = 0.17;
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.46), accentMat);
      rim.position.y = -0.1;
      item.add(box, c1, c2, rim);
    } else if (w.type === 'mini_shield' || w.type === 'shield' || w.type === 'chug_jug') {
      const radius = w.type === 'chug_jug' ? 0.24 : w.type === 'shield' ? 0.2 : 0.15;
      const height = w.type === 'chug_jug' ? 0.56 : w.type === 'shield' ? 0.46 : 0.36;
      const liquidColor = w.type === 'mini_shield' ? '#22C55E' : w.type === 'chug_jug' ? '#F59E0B' : '#38BDF8';
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius * 1.05, height, 10),
        new THREE.MeshStandardMaterial({
          color: liquidColor,
          emissive: liquidColor,
          emissiveIntensity: 0.55,
          roughness: 0.2,
          metalness: 0.25,
        })
      );
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.6, radius * 0.65, 0.12, 10), gunMetal);
      cap.position.y = height * 0.5 + 0.05;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.08, radius * 1.08, 0.07, 10), accentMat);
      item.add(jar, cap, band);
    } else if (w.type === 'grenade') {
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#3F6212', roughness: 0.5, metalness: 0.4 })
      );
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 8), accentMat);
      collar.position.y = 0.2;
      item.add(orb, collar);
    } else {
      // Stylized 3D Firearm Silhouette + Rarity Glow Trim
      const isLong = w.type === 'sniper' || w.type === 'rpg';
      const isCompact = w.type === 'smg' || w.type === 'darts';
      const bodyLen = isLong ? 0.85 : isCompact ? 0.52 : 0.68;

      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, bodyLen * 0.62), gunMetal);
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.04, bodyLen * 0.65, 8),
        gunMetal
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, bodyLen * 0.44);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.065, bodyLen * 0.56), accentMat);
      trim.position.y = 0.05;

      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.2, 0.12), gunMetal);
      mag.position.set(0, -0.14, 0.06);
      mag.rotation.x = 0.25;

      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.24), gunMetal);
      stock.position.set(0, -0.02, -bodyLen * 0.38);

      item.add(receiver, barrel, trim, mag, stock);

      if (w.type === 'sniper') {
        const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8), accentMat);
        scope.rotation.x = Math.PI / 2;
        scope.position.set(0, 0.15, 0.02);
        item.add(scope);
      } else if (w.type === 'rpg') {
        const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 8), accentMat);
        warhead.rotation.x = Math.PI / 2;
        warhead.position.set(0, 0.04, bodyLen * 0.78);
        item.add(warhead);
      }
      item.rotation.z = 0.18;
    }

    return item;
  }

  private spawnLootDrop(
    x: number,
    y: number,
    z: number,
    weapon: WeaponDef,
    popFrom?: { x: number; y: number; z: number }
  ) {
    const rarityHex = RARITY_COLORS[weapon.rarity]?.hex || weapon.color;
    const col = new THREE.Color(rarityHex);
    const beamHeight =
      weapon.rarity === 'lendario'
        ? 3.2
        : weapon.rarity === 'epico'
        ? 2.7
        : weapon.rarity === 'raro'
        ? 2.2
        : 1.7;

    const g = new THREE.Group();
    const startX = popFrom ? popFrom.x : x;
    const startY = popFrom ? popFrom.y : y;
    const startZ = popFrom ? popFrom.z : z;
    g.position.set(startX, startY, startZ);

    // Outer rarity ring on ground
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.68, 20),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    g.add(ring);

    // Inner rarity glow disc
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.45, 16),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.24 })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.05;
    g.add(disc);

    // Vertical rarity light pillar
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.38, beamHeight, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: weapon.rarity === 'lendario' ? 0.34 : weapon.rarity === 'epico' ? 0.28 : 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    pillar.position.y = beamHeight * 0.5 + 0.05;
    g.add(pillar);

    // Floating & spinning 3D weapon / heal silhouette
    const itemMesh = this.createLootVisualMesh(weapon, rarityHex);
    itemMesh.position.y = 0.52;
    g.add(itemMesh);

    this.scene.add(g);
    this.lootDrops.push({
      id: `loot_${Math.random().toString(36).slice(2)}`,
      x,
      y,
      z,
      startX,
      startY,
      startZ,
      popProgress: popFrom ? 0 : 1,
      pickupDelay: popFrom ? 0.72 : 0,
      weapon,
      ammo: weapon.magSize > 0 ? weapon.magSize * 2 : 1,
      mesh: g,
      itemMesh,
    });
  }

  private disposeLootDrop(l: LootDrop) {
    this.scene.remove(l.mesh);
    l.mesh.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }

  private createBattleHelicopter(): THREE.Group {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: '#1E3A8A', roughness: 0.32, metalness: 0.62 });
    const accentMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.35, metalness: 0.45 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.45, metalness: 0.7 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0284C7',
      emissiveIntensity: 0.35,
      roughness: 0.1,
      metalness: 0.85,
      transparent: true,
      opacity: 0.85,
    });

    // Main fuselage cabin
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.1, 6.2), hullMat);
    body.position.set(0, 0.4, 0);
    g.add(body);

    // Racing yellow stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.35, 5.4), accentMat);
    stripe.position.set(0, 0.1, 0);
    g.add(stripe);

    // Nose & Cockpit windshield (+Z forward)
    const nose = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 1.8), hullMat);
    nose.position.set(0, 0.1, 3.6);
    g.add(nose);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 1.3), glassMat);
    windshield.position.set(0, 0.72, 3.35);
    windshield.rotation.x = 0.38;
    g.add(windshield);

    // Tail boom + vertical fin
    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 5.8), hullMat);
    tailBoom.position.set(0, 0.7, -5.6);
    g.add(tailBoom);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.7, 1.2), accentMat);
    tailFin.position.set(0, 1.45, -8.1);
    tailFin.rotation.x = -0.25;
    g.add(tailFin);

    // Landing skids
    for (const sx of [-1.45, 1.45]) {
      const skid = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 6.2), darkMat);
      skid.position.set(sx, -1.15, 0.2);
      g.add(skid);
      for (const sz of [-1.4, 1.6]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.75, 0.14), darkMat);
        strut.position.set(sx * 0.85, -0.78, sz);
        strut.rotation.z = sx > 0 ? -0.32 : 0.32;
        g.add(strut);
      }
    }

    // Turbine nacelles
    for (const sx of [-1.15, 1.15]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.4, 2.4, 10), darkMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(sx, 1.5, -0.4);
      g.add(pod);
    }

    // Rotor mast + Main 4-blade rotor
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.9, 10), darkMat);
    mast.position.set(0, 1.85, 0);
    g.add(mast);

    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(0, 2.28, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.24, 10), accentMat);
    rotorGroup.add(hub);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.08, 0.42), darkMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 11.6), darkMat);
    rotorGroup.add(blade1, blade2);
    g.add(rotorGroup);
    this.heliMainRotor = rotorGroup;

    // Tail rotor
    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.28, 1.65, -8.35);
    const tb1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 0.22), accentMat);
    const tb2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 2.1), accentMat);
    tailRotor.add(tb1, tb2);
    g.add(tailRotor);
    this.heliTailRotor = tailRotor;

    return g;
  }

  private spawnBots() {
    const botGuns = [WEAPONS.ar_raro, WEAPONS.shotgun_tatica, WEAPONS.smg_raro, WEAPONS.ar_lendario];
    const allyCount = Math.max(0, this.mode.teamSize - 1);

    for (let i = 0; i < this.mode.botsCount; i++) {
      const isAlly = i < allyCount;
      const poi = BERMUDA_POIS[i % BERMUDA_POIS.length];
      const ang = (i * 2.13) % (Math.PI * 2);
      let bx = isAlly ? Math.cos(ang) * (10 + i * 5) : poi.x + Math.cos(ang) * (22 + (i % 5) * 26);
      let bz = isAlly ? 82 + Math.sin(ang) * (10 + i * 5) : poi.z + Math.sin(ang) * (22 + (i % 5) * 26);
      if (this.isInsideBuilding(bx, bz)) {
        for (let r = 8; r <= 48; r += 8) {
          let found = false;
          for (let a = 0; a < 8; a++) {
            const ta = (a / 8) * Math.PI * 2;
            const tx = bx + Math.cos(ta) * r;
            const tz = bz + Math.sin(ta) * r;
            if (groundHeightAt(tx, tz) > 0.2 && !this.isInsideBuilding(tx, tz)) {
              bx = tx;
              bz = tz;
              found = true;
              break;
            }
          }
          if (found) break;
        }
      }
      const by = Math.max(0, groundHeightAt(bx, bz));

      const botLoadout: Loadout = {
        skinId: ['cavaleiro_rubro', 'sombra_neon', 'agente_artico', 'bananinha_dourada', 'patrulheiro_omega', 'jones_cmd'][i % 6],
        backBlingId: ['mochila_tatica', 'escudo_rubro', 'asas_cyber', 'reator_arc'][i % 4],
        fistId: ['punho_padrao', 'punho_ardente', 'punho_trovao', 'punho_gelo', 'punho_dragao', 'punho_sombra'][i % 6],
        emoteId: 'danca_vitoria',
      };
      const rig = buildCharacterRig(botLoadout, true);
      const weapon = botGuns[i % botGuns.length];
      setCharacterHandWeapon(rig, weapon.type, botLoadout);
      rig.root.position.set(bx, by, bz);
      this.scene.add(rig.root);

      const filteredBotNames = BOT_NAMES.filter(
        (n) => n.toLowerCase() !== this.playerName.toLowerCase()
      );
      const safeBotPool = filteredBotNames.length > 0 ? filteredBotNames : BOT_NAMES;

      this.bots.push({
        id: `bot_${i}`,
        name: isAlly ? `Aliado_${i + 1}` : safeBotPool[i % safeBotPool.length],
        isAlly,
        rig,
        x: bx,
        y: by,
        z: bz,
        vx: 0,
        vz: 0,
        yaw: Math.random() * Math.PI * 2,
        hp: 100,
        shield: isAlly ? 50 : 25,
        alive: true,
        weapon,
        fireCooldown: 0.6 + Math.random() * 1.2,
        aiTimer: Math.random() * 2,
        targetX: bx,
        targetZ: bz,
        hitFlash: 0,
        builtCoverAt: -10,
      });
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape') {
      if (this.isPointerLocked) document.exitPointerLock();
      this.onPauseToggle();
      return;
    }
    this.keys[e.code] = true;
    if (this.paused || this.matchEnded) return;

    const kb = this.settings.keybinds;

    // Jump from Bus or Jump on Ground or Toggle Glider
    if (e.code === kb.jump) {
      if (this.phase === 'bus') {
        this.jumpFromBus();
      } else if (this.phase === 'skydiving') {
        this.phase = 'gliding';
      } else if (this.phase === 'gliding' && this.playerPos.y > groundHeightAt(this.playerPos.x, this.playerPos.z) + 12) {
        this.phase = 'skydiving';
      } else if (this.phase === 'ground' && this.onGround && !this.activeVehicle) {
        if (this.isSliding) {
          // Free Fire slide-jump momentum carry
          this.slideJumpBoost = 0.45;
          this.playerVel.y = 10.4;
        } else {
          this.playerVel.y = 10.1;
        }
        this.onGround = false;
        this.isSliding = false;
        this.slideTimer = 0;
      }
    }

    if (this.phase !== 'ground') return;

    // Trigger Slide when pressing crouch while moving fast/sprinting
    if (e.code === kb.crouch && !e.repeat && this.onGround && !this.isSliding) {
      let moveF = 0;
      let moveR = 0;
      if (this.keys[kb.forward]) moveF += 1;
      if (this.keys[kb.backward]) moveF -= 1;
      if (this.keys[kb.right]) moveR += 1;
      if (this.keys[kb.left]) moveR -= 1;
      const isFast = (this.settings.autoSprint || this.keys[kb.sprint]) && (moveF !== 0 || moveR !== 0);
      if (isFast) {
        const fwdX = -Math.sin(this.playerYaw);
        const fwdZ = -Math.cos(this.playerYaw);
        const rightX = Math.cos(this.playerYaw);
        const rightZ = -Math.sin(this.playerYaw);
        const dx = fwdX * moveF + rightX * moveR;
        const dz = fwdZ * moveF + rightZ * moveR;
        const l = Math.hypot(dx, dz) || 1;
        this.slideDirX = dx / l;
        this.slideDirZ = dz / l;
        this.isSliding = true;
        this.slideTimer = 0.85;
        soundEngine.playSlide();
      }
    }

    // Weapon slots 1-5 (top number row + numpad)
    if (e.code === 'Digit1' || e.code === 'Numpad1') this.selectSlot(0);
    if (e.code === 'Digit2' || e.code === 'Numpad2') this.selectSlot(1);
    if (e.code === 'Digit3' || e.code === 'Numpad3') this.selectSlot(2);
    if (e.code === 'Digit4' || e.code === 'Numpad4') this.selectSlot(3);
    if (e.code === 'Digit5' || e.code === 'Numpad5') this.selectSlot(4);

    if (e.code === kb.interact) this.tryInteract();
    if (e.code === kb.reload) this.tryReload();
    if (e.code === kb.emote) this.triggerEmote();
    if (e.code === kb.usePower && !e.repeat) {
      if (this.getEquippedPower()) {
        this.activatePower();
      } else {
        this.tryQuickHeal();
      }
      return;
    }
    if (e.code === 'KeyY' && !e.repeat) {
      this.tryQuickHeal();
      return;
    }
    if (e.code === kb.editBuild && this.mode.allowBuild) {
      this.tryEditNearbyBuild();
      return;
    }

    if (e.code === kb.openCrafting) {
      e.preventDefault();
      if (this.isPointerLocked) document.exitPointerLock();
      this.onOpenCraftingPrompt?.();
      return;
    }

    if (e.code === kb.placeCrafted) {
      this.placeActiveCraftedStructure();
      return;
    }

    // Gloo Wall building keys (Q/Z = Gelo Comum, X = Compactado, C/V = Gelo Azul)
    if (this.mode.allowBuild) {
      if (e.code === kb.buildToggle) {
        this.buildMode = !this.buildMode;
        if (this.buildMode) this.isAiming = false;
        this.activeBuildPiece = 'wall';
        this.syncPlayerHandVisual();
      } else if (e.code === kb.buildWall) {
        this.buildMode = true;
        this.isAiming = false;
        this.activeBuildPiece = 'wall';
        this.activeMaterial = 'wood';
        this.syncPlayerHandVisual();
      } else if (e.code === kb.buildRamp) {
        this.buildMode = true;
        this.isAiming = false;
        this.activeBuildPiece = 'wall';
        this.activeMaterial = 'stone';
        this.syncPlayerHandVisual();
      } else if (e.code === kb.buildFloor || e.code === kb.buildRoof) {
        this.buildMode = true;
        this.isAiming = false;
        this.activeBuildPiece = 'wall';
        this.activeMaterial = 'metal';
        this.syncPlayerHandVisual();
      } else if (e.code === kb.switchMaterial) {
        const order: MaterialType[] = ['wood', 'stone', 'metal'];
        this.activeMaterial = order[(order.indexOf(this.activeMaterial) + 1) % order.length];
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.isPointerLocked || this.paused || this.matchEnded) return;
    const mult = this.isAiming ? this.settings.adsSens : 1;
    const sx = 0.0022 * this.settings.sensX * mult;
    const sy = 0.0022 * this.settings.sensY * mult * (this.settings.invertY ? -1 : 1);
    this.playerYaw -= e.movementX * sx;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + e.movementY * sy, -0.85, 1.05);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.paused || this.matchEnded) return;
    if (!this.isPointerLocked) {
      this.requestLock();
      return;
    }
    if (e.button === 0) {
      this.isMouseDown = true;
      if (this.phase === 'bus') {
        this.jumpFromBus();
      } else if (this.phase === 'ground' && !this.activeVehicle) {
        if (this.buildMode) {
          this.placeBuildPiece();
        } else {
          this.tryFireOrUse();
        }
      }
    } else if (e.button === 2) {
      if (this.buildMode) {
        const order: MaterialType[] = ['wood', 'stone', 'metal'];
        this.activeMaterial = order[(order.indexOf(this.activeMaterial) + 1) % order.length];
      } else {
        this.isAiming = true;
      }
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.isMouseDown = false;
    if (e.button === 2) this.isAiming = false;
  };

  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'ground' || this.paused) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    const next = (this.activeSlot + dir + 5) % 5;
    this.selectSlot(next);
  };

  private onPointerLockChange = () => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.mount.clientWidth || window.innerWidth;
    const h = this.mount.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    dom.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('resize', this.onResize);
  }

  public requestLock() {
    try {
      this.renderer.domElement.requestPointerLock();
    } catch {
      // Ignore if rejected
    }
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (p && this.isPointerLocked) {
      document.exitPointerLock();
    }
  }

  public applySettings(settings: GameSettings) {
    this.settings = settings;
    this.camera.fov = settings.fov;
    this.camera.updateProjectionMatrix();
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && settings.shadows;
    this.renderer.toneMappingExposure = (settings.brightness / 100) * 1.1;
  }

  public updateLoadout(next: Loadout) {
    this.loadout = next;
    this.activePowerEffect = null;
    this.powerActiveTimer = 0;
    const pos = this.playerRig.root.position.clone();
    const rotY = this.playerRig.root.rotation.y;
    const vis = this.playerRig.root.visible;
    this.scene.remove(this.playerRig.root);
    this.playerRig.dispose();
    this.playerRig = buildCharacterRig(this.loadout, true);
    this.playerRig.root.position.copy(pos);
    this.playerRig.root.rotation.y = rotY;
    this.playerRig.root.visible = vis;
    this.scene.add(this.playerRig.root);
    this.syncPlayerHandVisual();
    this.emitHud(true);
  }

  private getEquippedPower(): CharacterPower | null {
    return SKINS.find((s) => s.id === this.loadout.skinId)?.power || null;
  }

  private spawnPowerRing(
    color: string,
    maxRadius = 6,
    duration = 0.55,
    x = this.playerPos.x,
    y = this.playerPos.y + 0.35,
    z = this.playerPos.z
  ) {
    const geo = new THREE.RingGeometry(0.45, 0.85, 28);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.powerRings.push({
      mesh,
      life: duration,
      maxLife: duration,
      expandSpeed: Math.max(4, maxRadius / duration),
    });
  }

  public activatePower() {
    if (this.phase !== 'ground' || this.paused || this.matchEnded) return;
    const power = this.getEquippedPower();
    if (!power) return;

    if (this.powerCooldown > 0) {
      this.powerBanner = `${power.name}: aguarde ${Math.ceil(this.powerCooldown)}s`;
      this.powerBannerTimer = 1.4;
      this.emitHud(true);
      return;
    }

    soundEngine.playPowerActivate(power.category);
    this.powerCooldown = this.adminZeroPowerCdTimer > 0 ? 0 : power.cooldownSec;
    this.powerBanner = `${power.name.toUpperCase()} ATIVADO!`;
    this.powerBannerTimer = 2.4;

    if (power.effectType === 'heal_aura') {
      const prevHp = this.hp;
      this.hp = Math.min(100, this.hp + power.powerValue);
      const leftover = power.powerValue - (this.hp - prevHp);
      if (leftover > 0) {
        this.shield = Math.min(100, this.shield + Math.round(leftover * 0.6));
      }
      this.activePowerEffect = 'heal_aura';
      this.powerActiveTimer = power.durationSec;
      this.activePowerValue = power.powerValue;
      this.spawnPowerRing(power.color, 5.5, 0.6);
    } else if (power.effectType === 'shield_surge') {
      const prevShield = this.shield;
      this.shield = Math.min(100, this.shield + power.powerValue);
      const leftover = power.powerValue - (this.shield - prevShield);
      if (leftover > 0) {
        this.hp = Math.min(100, this.hp + Math.round(leftover * 0.4));
      }
      this.spawnPowerRing(power.color, 5, 0.55);
    } else if (power.effectType === 'dash_blink') {
      this.spawnPowerRing(power.color, 4, 0.4);
      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      const steps = Math.max(1, Math.ceil(power.powerValue));
      const stepDist = power.powerValue / steps;
      for (let s = 0; s < steps; s++) {
        const nx = THREE.MathUtils.clamp(this.playerPos.x + fwdX * stepDist, -2050, 2050);
        const nz = THREE.MathUtils.clamp(this.playerPos.z + fwdZ * stepDist, -2050, 2050);
        const col = this.collideWalls(nx, this.playerPos.y, nz);
        this.playerPos.x = col.x;
        this.playerPos.z = col.z;
      }
      this.playerPos.y = Math.max(this.playerPos.y, groundHeightAt(this.playerPos.x, this.playerPos.z));
      this.activePowerEffect = 'speed_overdrive';
      this.powerActiveTimer = Math.max(1.8, power.durationSec);
      this.activePowerValue = 1.38;
      this.spawnPowerRing(power.color, 5, 0.45);
    } else if (power.effectType === 'speed_overdrive') {
      this.activePowerEffect = 'speed_overdrive';
      this.powerActiveTimer = power.durationSec;
      this.activePowerValue = power.powerValue;
      this.spawnPowerRing(power.color, 5.5, 0.5);
    } else if (power.effectType === 'shockwave_aoe') {
      const rad = power.radius || 12;
      this.spawnPowerRing(power.color, rad, 0.55);
      for (const bot of this.bots) {
        if (!bot.alive || bot.isAlly) continue;
        const d = Math.hypot(bot.x - this.playerPos.x, bot.z - this.playerPos.z);
        if (d <= rad) {
          this.damageBot(bot, power.powerValue, power.name, false);
          if (bot.alive && d > 0.1) {
            const push = 4.0;
            bot.x = THREE.MathUtils.clamp(bot.x + ((bot.x - this.playerPos.x) / d) * push, -2000, 2000);
            bot.z = THREE.MathUtils.clamp(bot.z + ((bot.z - this.playerPos.z) / d) * push, -2000, 2000);
          }
        }
      }
      for (let i = this.playerBuilds.length - 1; i >= 0; i--) {
        const b = this.playerBuilds[i];
        if (Math.hypot(b.x - this.playerPos.x, b.z - this.playerPos.z) <= rad) {
          b.hp -= power.powerValue * 2;
          if (b.hp <= 0) {
            soundEngine.playGlooShatter();
            this.scene.remove(b.mesh);
            this.playerBuilds.splice(i, 1);
          }
        }
      }
    } else if (power.effectType === 'damage_frenzy') {
      this.activePowerEffect = 'damage_frenzy';
      this.powerActiveTimer = power.durationSec;
      this.activePowerValue = power.powerValue;
      this.spawnPowerRing(power.color, 5.5, 0.55);
    } else if (power.effectType === 'gloo_fortress') {
      const walls = Math.max(1, Math.round(power.powerValue));
      const bonus = walls >= 2 ? 50 : 40;
      this.mats.wood = Math.min(999, this.mats.wood + bonus);
      this.mats.stone = Math.min(999, this.mats.stone + bonus);
      this.mats.metal = Math.min(999, this.mats.metal + bonus);
      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      for (let w = 0; w < walls; w++) {
        const px = this.playerPos.x + fwdX * (w * 2.5);
        const pz = this.playerPos.z + fwdZ * (w * 2.5);
        const anchor = computeCurvedGlooAnchor(px, this.playerPos.y, pz, this.playerYaw, groundHeightAt);
        const gloo = createCurvedMinecraftGlooWall(this.glooMaterials, 'metal', {
          ...anchor,
          groundAt: groundHeightAt,
        });
        this.scene.add(gloo.group);
        this.playerBuilds.push({
          id: `pwr_gloo_${Date.now()}_${w}`,
          type: 'wall',
          mat: 'metal',
          x: anchor.centerX,
          y: anchor.centerY,
          z: anchor.centerZ,
          rotY: anchor.rotY,
          hp: 520,
          maxHp: 520,
          mesh: gloo.group,
          glooColumns: gloo.columns,
        });
        this.structuresBuilt++;
      }
      soundEngine.playGlooPlace('metal');
      triggerRigBuildPulse(this.playerRig);
      this.spawnPowerRing(power.color, 6, 0.55);
    } else if (power.effectType === 'vampire_drain') {
      this.activePowerEffect = 'vampire_drain';
      this.powerActiveTimer = power.durationSec;
      this.activePowerValue = power.powerValue;
      this.spawnPowerRing(power.color, 5.5, 0.55);
    } else if (power.effectType === 'gravity_leap') {
      this.playerVel.y = power.powerValue;
      this.onGround = false;
      this.isSliding = false;
      this.activePowerEffect = 'gravity_leap';
      this.powerActiveTimer = power.durationSec;
      this.activePowerValue = 0.5;
      this.spawnPowerRing(power.color, 6.5, 0.55);
    } else if (power.effectType === 'frost_freeze') {
      const rad = power.radius || 14;
      this.spawnPowerRing(power.color, rad, 0.6);
      for (const bot of this.bots) {
        if (!bot.alive || bot.isAlly) continue;
        if (Math.hypot(bot.x - this.playerPos.x, bot.z - this.playerPos.z) <= rad) {
          bot.frozenTimer = power.durationSec;
          this.damageBot(bot, 18, power.name, false);
        }
      }
    }

    this.emitHud(true);
  }

  public adminGiveWeapon(weaponId: string) {
    const w = WEAPONS[weaponId];
    if (!w) return;
    this.giveWeaponToPlayer(w, Math.max(w.magSize * 3, 1));
    soundEngine.playChestOpen();
    this.showCraftBanner(`Arma entregue: ${w.name}`, 2.2);
    this.emitHud(true);
  }

  public adminGiveMats() {
    this.mats = { wood: 999, stone: 999, metal: 999 };
    this.voxelMats = { tronco: 40, pedra: 40, ferro: 25, cristal: 20 };
    soundEngine.playChestOpen();
    this.showCraftBanner('+999 Materiais & Recursos Voxel!', 2.2);
    this.emitHud(true);
  }

  public adminHealAll() {
    this.hp = 100;
    this.shield = 100;
    soundEngine.playShieldSip();
    this.showCraftBanner('Vida & Escudo em 100%!', 2.0);
    this.emitHud(true);
  }

  private applyAdminWeather(skyHex: string, fogHex: string, fogDensity: number, sunHex: string, sunInt: number, hemiInt: number, dur: number) {
    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.FogExp2(fogHex, fogDensity);
    this.sunLight.color.set(sunHex);
    this.sunLight.intensity = sunInt;
    this.hemiLight.intensity = hemiInt;
    this.adminWeatherTimer = Math.max(this.adminWeatherTimer, dur);
  }

  private spawnAdminChestNear(x: number, z: number) {
    const y = groundHeightAt(x, z);
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      emissive: '#F59E0B',
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.85,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.55 });
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.8), trimMat);
    base.position.y = 0.28;
    g.add(base);
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.56, -0.4);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.36, 0.84), goldMat);
    lid.position.set(0, 0.16, 0.4);
    lidPivot.add(lid);
    g.add(lidPivot);
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.05, 20),
      new THREE.MeshBasicMaterial({ color: '#FDE047', side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.05;
    g.add(aura);
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.55, 12, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: '#FDE047', transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide })
    );
    beacon.position.y = 6.2;
    g.add(beacon);
    this.scene.add(g);
    this.chests.push({
      id: `adm_chest_${Date.now()}_${Math.random()}`,
      x,
      y,
      z,
      opened: false,
      openAnim: 0,
      mesh: g,
      lid: lidPivot,
      beacon,
      aura,
    });
  }

  private spawnAdminLlamaNear(x: number, z: number) {
    const y = groundHeightAt(x, z);
    const llamaPurple = new THREE.MeshStandardMaterial({ color: '#A855F7', roughness: 0.45 });
    const llamaCyan = new THREE.MeshStandardMaterial({ color: '#22D3EE', roughness: 0.4 });
    const llamaPink = new THREE.MeshStandardMaterial({ color: '#EC4899', roughness: 0.45 });
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = Math.random() * Math.PI * 2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 1.4), llamaPurple);
    body.position.y = 0.88;
    g.add(body);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.34, 0.7), llamaCyan);
    saddle.position.y = 0.96;
    g.add(saddle);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 0.42), llamaPurple);
    neck.position.set(0, 1.48, 0.5);
    g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.65), llamaPink);
    head.position.set(0, 1.92, 0.66);
    g.add(head);
    for (const sx of [-0.28, 0.28]) {
      for (const sz of [-0.45, 0.45]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 0.22), llamaCyan);
        leg.position.set(sx, 0.28, sz);
        g.add(leg);
      }
    }
    this.scene.add(g);
    this.lootLlamas.push({
      id: `adm_llama_${Date.now()}_${Math.random()}`,
      x,
      y,
      z,
      opened: false,
      mesh: g,
    });
  }

  private spawnAdminVehicleNear(kind: 'car' | 'moto', x: number, z: number, yaw: number) {
    const y = groundHeightAt(x, z);
    const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.25, metalness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.15, metalness: 0.75 });
    const headlightMat = new THREE.MeshStandardMaterial({ color: '#FEF9C3', emissive: '#FDE047', emissiveIntensity: 0.85 });
    const flameMat = new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.9 });
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = yaw;
    const wheels: THREE.Object3D[] = [];
    const nitroFlames: THREE.Object3D[] = [];

    if (kind === 'car') {
      const bodyMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.25, metalness: 0.7 });
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 4.45), bodyMat);
      chassis.position.y = 0.64;
      grp.add(chassis);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.56, 2.05), glassMat);
      cabin.position.set(0, 1.2, -0.15);
      grp.add(cabin);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.08, 1.85), bodyMat);
      roof.position.set(0, 1.5, -0.15);
      grp.add(roof);
      for (const hx of [-0.72, 0.72]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.1), headlightMat);
        hl.position.set(hx, 0.68, 2.24);
        grp.add(hl);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.75, 8), flameMat);
        flame.rotation.x = -Math.PI / 2;
        flame.position.set(hx * 0.65, 0.45, -2.55);
        flame.visible = false;
        grp.add(flame);
        nitroFlames.push(flame);
      }
      for (const [wx, wz] of [[-1.08, 1.38], [1.08, 1.38], [-1.08, -1.38], [1.08, -1.38]]) {
        const wg = new THREE.Group();
        wg.position.set(wx, 0.38, wz);
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12), tireMat);
        tire.rotation.z = Math.PI / 2;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8), rimMat);
        hub.rotation.z = Math.PI / 2;
        wg.add(tire, hub);
        grp.add(wg);
        wheels.push(wg);
      }
    } else {
      const tankMat = new THREE.MeshStandardMaterial({ color: '#06B6D4', roughness: 0.26, metalness: 0.7 });
      const frameMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.45, metalness: 0.6 });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 1.55), frameMat);
      frame.position.set(0, 0.56, 0);
      grp.add(frame);
      const tank = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.85), tankMat);
      tank.position.set(0, 0.88, 0.26);
      tank.rotation.x = -0.18;
      grp.add(tank);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.75, 8), flameMat);
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(0, 0.52, -1.35);
      flame.visible = false;
      grp.add(flame);
      nitroFlames.push(flame);
      for (const wz of [0.88, -0.82]) {
        const wg = new THREE.Group();
        wg.position.set(0, 0.36, wz);
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 12), tireMat);
        tire.rotation.z = Math.PI / 2;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 8), rimMat);
        hub.rotation.z = Math.PI / 2;
        wg.add(tire, hub);
        grp.add(wg);
        wheels.push(wg);
      }
    }
    this.scene.add(grp);
    this.vehicles.push({
      id: `adm_veh_${Date.now()}_${Math.random()}`,
      kind,
      name: kind === 'car' ? 'Carro VIP Admin' : 'Moto Turbo Admin',
      x,
      y,
      z,
      yaw,
      speed: 0,
      hp: kind === 'car' ? 750 : 420,
      maxHp: kind === 'car' ? 750 : 420,
      nitro: 100,
      mesh: grp,
      wheels,
      nitroFlames,
    });
  }

  public adminTriggerEvent(eventId: string) {
    if (this.phase === 'bus' && eventId !== 'chuva_dimas' && eventId !== 'evento_xp_5x') {
      this.jumpFromBus();
    }
    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);

    switch (eventId) {
      case 'chuva_meteoros':
        this.adminMeteorTimer = 18;
        this.adminMeteorSpawnCd = 0.05;
        this.applyAdminWeather('#451A03', '#7C2D12', 0.00058, '#FDBA74', 1.35, 0.65, 18);
        soundEngine.playExplosion();
        this.showCraftBanner('EVENTO ADMIN: CHUVA DE METEOROS (18s)!', 3.4);
        break;
      case 'airdrop_mania': {
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + 0.4;
          const cx = THREE.MathUtils.clamp(px + Math.cos(ang) * 7, -1980, 1980);
          const cz = THREE.MathUtils.clamp(pz + Math.sin(ang) * 7, -1980, 1980);
          this.spawnAdminChestNear(cx, cz);
        }
        const sx = THREE.MathUtils.clamp(px + fwdX * 9, -1950, 1950);
        const sz = THREE.MathUtils.clamp(pz + fwdZ * 9, -1950, 1950);
        if (this.supplyDrop) {
          this.scene.remove(this.supplyDrop.mesh);
          this.supplyDrop = null;
        }
        const targetY = Math.max(0.2, groundHeightAt(sx, sz));
        const g = new THREE.Group();
        g.position.set(sx, targetY + 18, sz);
        const crate = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 1.45, 1.75),
          new THREE.MeshStandardMaterial({ color: '#0284C7', emissive: '#0369A1', emissiveIntensity: 0.55 })
        );
        crate.position.y = 0.75;
        const balloon = new THREE.Mesh(
          new THREE.SphereGeometry(2.1, 12, 10),
          new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.4 })
        );
        balloon.position.y = 4.6;
        const beacon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.3, 0.8, 36, 10, 1, true),
          new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
        );
        beacon.position.y = 18;
        g.add(crate, balloon, beacon);
        this.scene.add(g);
        this.supplyDrop = { x: sx, y: targetY + 18, z: sz, targetY, landed: false, opened: false, mesh: g, balloon, beacon };
        this.spawnPowerRing('#38BDF8', 8, 0.7);
        soundEngine.playChestOpen();
        this.showCraftBanner('EVENTO ADMIN: CHUVA DE AIR DROPS & BAÚS!', 3.2);
        break;
      }
      case 'gravidade_lunar':
        this.adminGravityTimer = 30;
        this.playerVel.y = Math.max(this.playerVel.y, 14);
        this.onGround = false;
        this.spawnPowerRing('#818CF8', 7, 0.65);
        soundEngine.playPowerActivate('mobilidade');
        this.showCraftBanner('EVENTO ADMIN: GRAVIDADE LUNAR 0.42x (30s)!', 3.2);
        break;
      case 'super_velocidade':
        this.adminSpeedBoostTimer = 25;
        this.spawnPowerRing('#22D3EE', 7, 0.6);
        soundEngine.playPowerActivate('mobilidade');
        this.showCraftBanner('EVENTO ADMIN: SUPER VELOCIDADE 2.2x (25s)!', 3.2);
        break;
      case 'festa_booyah': {
        this.hp = 100;
        this.shield = 100;
        this.goldBars += 250;
        this.spawnPowerRing('#FACC15', 11, 0.85);
        soundEngine.playVictoryFanfare();
        const flag = createBooyahFlagMesh();
        const fx = px + fwdX * 1.4;
        const fz = pz + fwdZ * 1.4;
        flag.group.position.set(fx, groundHeightAt(fx, fz), fz);
        flag.group.rotation.y = this.playerYaw + Math.PI;
        this.scene.add(flag.group);
        this.plantedFlags.push(flag);
        this.showCraftBanner('EVENTO ADMIN: FESTA DO BOOYAH! +100% VIDA & +1.500 DIMAS!', 3.6);
        break;
      }
      case 'chuva_lhamas':
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2;
          this.spawnAdminLlamaNear(
            THREE.MathUtils.clamp(px + Math.cos(ang) * 5.5, -1980, 1980),
            THREE.MathUtils.clamp(pz + Math.sin(ang) * 5.5, -1980, 1980)
          );
        }
        this.spawnPowerRing('#EC4899', 7.5, 0.65);
        soundEngine.playLlamaOpen();
        this.showCraftBanner('EVENTO ADMIN: 4 LHAMAS DE SAQUE INVOCADAS!', 3.2);
        break;
      case 'tempestade_raios':
        this.adminLightningTimer = 20;
        this.adminLightningCd = 0.25;
        this.applyAdminWeather('#0F172A', '#1E293B', 0.00072, '#93C5FD', 0.72, 0.45, 20);
        soundEngine.playExplosion();
        this.showCraftBanner('EVENTO ADMIN: TEMPESTADE DE RAIOS (20s)!', 3.2);
        break;
      case 'furia_3x':
        this.adminDamageMultTimer = 25;
        this.spawnPowerRing('#EF4444', 8, 0.6);
        soundEngine.playPowerActivate('ataque');
        this.showCraftBanner('EVENTO ADMIN: MODO FÚRIA DANO 3x (25s)!', 3.2);
        break;
      case 'fechar_safe':
        this.stormTimer = 0.5;
        this.stormShrinking = true;
        this.stormPhaseDuration = 12;
        this.stormRadius = Math.max(this.nextStormRadius + 40, this.stormRadius * 0.68);
        this.updateStormVisual();
        this.spawnPowerRing('#A855F7', 10, 0.7);
        soundEngine.playUiClick();
        this.showCraftBanner(`EVENTO ADMIN: ZONA SEGURA TURBO (FASE ${this.stormPhase})!`, 3.2);
        break;
      case 'era_glacial':
        this.adminWeatherTimer = Math.max(this.adminWeatherTimer, 15);
        this.applyAdminWeather('#CFFAFE', '#A5F3FC', 0.00065, '#E0F2FE', 1.4, 0.95, 15);
        for (const bot of this.bots) {
          if (bot.alive && !bot.isAlly) bot.frozenTimer = 14;
        }
        this.spawnPowerRing('#67E8F9', 14, 0.8);
        soundEngine.playPowerActivate('suporte');
        this.showCraftBanner('EVENTO ADMIN: ERA GLACIAL — INIMIGOS CONGELADOS (14s)!', 3.4);
        break;
      case 'chuva_dimas':
        this.goldBars += 300;
        this.spawnPowerRing('#34D399', 8.5, 0.7);
        soundEngine.playChestOpen();
        this.showCraftBanner('EVENTO ADMIN: +5.000 V-BUCKS & +300 OURO!', 3.2);
        break;
      case 'gel_infinito': {
        this.mats = { wood: 999, stone: 999, metal: 999 };
        this.voxelMats = { tronco: 50, pedra: 50, ferro: 35, cristal: 25 };
        const ringDirs = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
        for (const rYaw of ringDirs) {
          const anchor = computeCurvedGlooAnchor(px, this.playerPos.y, pz, this.playerYaw + rYaw, groundHeightAt);
          const gloo = createCurvedMinecraftGlooWall(this.glooMaterials, 'metal', { ...anchor, groundAt: groundHeightAt });
          this.scene.add(gloo.group);
          this.playerBuilds.push({
            id: `adm_fort_${Date.now()}_${Math.random()}`,
            type: 'wall',
            mat: 'metal',
            x: anchor.centerX,
            y: anchor.centerY,
            z: anchor.centerZ,
            rotY: anchor.rotY,
            hp: 650,
            maxHp: 650,
            mesh: gloo.group,
            glooColumns: gloo.columns,
          });
        }
        soundEngine.playGlooPlace('metal');
        this.showCraftBanner('EVENTO ADMIN: FORTALEZA DE GEL 360° & +999 MATERIAIS!', 3.2);
        break;
      }
      case 'balas_infinitas':
        this.adminInfiniteAmmoTimer = 30;
        for (const s of this.slots) {
          if (s && s.weapon.magSize > 0) {
            s.ammoInMag = s.weapon.magSize;
            s.reserveAmmo = Math.max(s.reserveAmmo, s.weapon.magSize * 12);
          }
        }
        this.spawnPowerRing('#FBBF24', 7, 0.6);
        soundEngine.playReadyUp();
        this.showCraftBanner('EVENTO ADMIN: MUNIÇÃO INFINITA (30s)!', 3.2);
        break;
      case 'noite_vampiro':
        this.adminVampireTimer = 25;
        this.applyAdminWeather('#2E0614', '#4C0519', 0.00062, '#FB7185', 1.0, 0.55, 25);
        this.spawnPowerRing('#DC2626', 9, 0.7);
        soundEngine.playPowerActivate('ataque');
        this.showCraftBanner('EVENTO ADMIN: LUA DE SANGUE — ROUBO DE VIDA 50% (25s)!', 3.4);
        break;
      case 'evento_one_shot':
        this.adminOneShotTimer = 25;
        this.giveWeaponToPlayer(WEAPONS.sniper_lendario, 40);
        this.spawnPowerRing('#F59E0B', 7.5, 0.6);
        soundEngine.playChestOpen();
        this.showCraftBanner('EVENTO ADMIN: AWM DOURADA + 1-SHOT KILL (25s)!', 3.4);
        break;
      case 'invasao_bots': {
        const aliveEnemies = this.bots
          .filter((b) => b.alive && !b.isAlly)
          .sort(
            (a, b) =>
              Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz)
          )
          .slice(0, 6);
        aliveEnemies.forEach((b, i) => {
          const spread = (i - (aliveEnemies.length - 1) / 2) * 3.0;
          const nx = THREE.MathUtils.clamp(px + fwdX * 13 + -fwdZ * spread, -1980, 1980);
          const nz = THREE.MathUtils.clamp(pz + fwdZ * 13 + fwdX * spread, -1980, 1980);
          b.x = nx;
          b.z = nz;
          b.y = groundHeightAt(nx, nz);
          b.rig.root.position.set(b.x, b.y, b.z);
        });
        this.spawnPowerRing('#FB7185', 11, 0.7);
        soundEngine.playPowerActivate('suporte');
        this.showCraftBanner(`EVENTO ADMIN: ${aliveEnemies.length} INIMIGOS TELEPORTADOS!`, 3.0);
        break;
      }
      case 'festival_fogo':
        this.applyAdminWeather('#7C2D12', '#C2410C', 0.00055, '#FDBA74', 1.45, 0.7, 20);
        this.giveWeaponToPlayer(WEAPONS.flamethrower, 160);
        this.giveWeaponToPlayer(WEAPONS.grenade, 6);
        this.spawnPowerRing('#EA580C', 9, 0.7);
        soundEngine.playExplosion();
        this.showCraftBanner('EVENTO ADMIN: FESTIVAL VULCÂNICO + LANÇA-CHAMAS!', 3.2);
        break;
      case 'super_pulo':
        this.adminGravityTimer = Math.max(this.adminGravityTimer, 25);
        this.playerVel.y = 26;
        this.onGround = false;
        this.spawnPowerRing('#4ADE80', 8, 0.65);
        soundEngine.playLaunchPad();
        this.showCraftBanner('EVENTO ADMIN: SUPER PULO TURBO LANÇADO!', 3.0);
        break;
      case 'arsenal_lendario':
        this.giveWeaponToPlayer(WEAPONS.ar_lendario, 240);
        this.giveWeaponToPlayer(WEAPONS.shotgun_pump, 60);
        this.giveWeaponToPlayer(WEAPONS.sniper_lendario, 35);
        this.giveWeaponToPlayer(WEAPONS.rpg_epico, 12);
        this.giveWeaponToPlayer(WEAPONS.chug_jug, 2);
        this.spawnPowerRing('#FBBF24', 8, 0.65);
        soundEngine.playChestOpen();
        this.showCraftBanner('EVENTO ADMIN: ARSENAL LENDÁRIO COMPLETO EQUIPADO!', 3.2);
        break;
      case 'horda_1hp':
        this.hp = 100;
        this.shield = 100;
        for (const bot of this.bots) {
          if (bot.alive && !bot.isAlly) {
            bot.hp = 1;
            bot.shield = 0;
          }
        }
        this.spawnPowerRing('#F43F5E', 14, 0.8);
        soundEngine.playPowerActivate('ataque');
        this.showCraftBanner('EVENTO ADMIN: TODOS INIMIGOS EM 1 HP — CAOS TOTAL!', 3.4);
        break;
      case 'evento_xp_5x':
        this.spawnPowerRing('#A3E635', 8, 0.7);
        soundEngine.playChestOpen();
        this.showCraftBanner('EVENTO ADMIN: +2.500 XP CONCEDIDO AO PASSE!', 3.0);
        break;
      case 'frota_veiculos': {
        const rightX = Math.cos(this.playerYaw);
        const rightZ = -Math.sin(this.playerYaw);
        this.spawnAdminVehicleNear(
          'car',
          THREE.MathUtils.clamp(px + fwdX * 7 - rightX * 3.2, -1980, 1980),
          THREE.MathUtils.clamp(pz + fwdZ * 7 - rightZ * 3.2, -1980, 1980),
          this.playerYaw
        );
        this.spawnAdminVehicleNear(
          'moto',
          THREE.MathUtils.clamp(px + fwdX * 7 + rightX * 3.2, -1980, 1980),
          THREE.MathUtils.clamp(pz + fwdZ * 7 + rightZ * 3.2, -1980, 1980),
          this.playerYaw
        );
        this.spawnPowerRing('#3B82F6', 8, 0.65);
        soundEngine.playVehicleEnter('car');
        this.showCraftBanner('EVENTO ADMIN: CARRO VIP & MOTO TURBO INVOCADOS!', 3.2);
        break;
      }
      case 'spam_poder':
        this.adminZeroPowerCdTimer = 20;
        this.powerCooldown = 0;
        this.spawnPowerRing('#C084FC', 8, 0.65);
        soundEngine.playPowerActivate('suporte');
        this.showCraftBanner('EVENTO ADMIN: PODER HEROICO SEM RECARGA (20s)!', 3.2);
        break;
      case 'modo_deus_evento':
        this.adminGodTimer = 20;
        this.hp = 100;
        this.shield = 100;
        this.spawnPowerRing('#FDE047', 10, 0.75);
        soundEngine.playShieldSip();
        this.showCraftBanner('EVENTO ADMIN: DESPERTAR DIVINO INVENCÍVEL (20s)!', 3.4);
        break;
      default:
        break;
    }
    this.emitHud(true);
  }

  private syncPlayerHandVisual() {
    if (this.buildMode && this.mode.allowBuild) {
      setCharacterHandWeapon(this.playerRig, 'blueprint', this.loadout);
    } else {
      const item = this.slots[this.activeSlot];
      setCharacterHandWeapon(this.playerRig, item ? item.weapon.type : 'fist', this.loadout);
    }
  }

  public selectSlot(idx: number) {
    if (idx < 0 || idx >= this.slots.length) return;
    this.buildMode = false;
    this.activeSlot = idx;
    this.isReloading = false;
    this.syncPlayerHandVisual();
    this.emitHud(true);
  }

  public selectMaterial(mat: MaterialType) {
    this.activeMaterial = mat;
    this.emitHud(true);
  }

  public selectBuildPiece(piece: BuildPieceType) {
    if (!this.mode.allowBuild) return;
    this.buildMode = true;
    this.isAiming = false;
    this.activeBuildPiece = piece;
    this.syncPlayerHandVisual();
    this.emitHud(true);
  }

  public tryQuickHeal() {
    if (this.phase !== 'ground' || this.hp <= 0) return;
    const priority: string[] =
      this.hp < 85
        ? ['medkit', 'chug_jug', 'mini_shield', 'shield']
        : ['mini_shield', 'shield', 'chug_jug', 'medkit'];

    for (const kind of priority) {
      const idx = this.slots.findIndex((s) => s && s.weapon.type === kind);
      if (idx === -1) continue;
      const slot = this.slots[idx]!;
      if (kind === 'medkit') {
        if (this.hp >= 100) continue;
        this.hp = Math.min(100, this.hp + 75);
      } else if (kind === 'mini_shield') {
        if (this.shield >= 50) continue;
        this.shield = Math.min(50, this.shield + 25);
      } else if (kind === 'shield') {
        if (this.shield >= 100) continue;
        this.shield = Math.min(100, this.shield + 50);
      } else {
        if (this.hp >= 100 && this.shield >= 100) continue;
        this.hp = 100;
        this.shield = 100;
      }
      soundEngine.playShieldSip();
      slot.count--;
      if (slot.count <= 0) {
        this.slots[idx] = null;
        if (this.activeSlot === idx) this.selectSlot(0);
      }
      this.showCraftBanner(`${slot.weapon.name} aplicado!`, 1.4);
      this.emitHud(true);
      return;
    }
    this.showCraftBanner('Sem item de cura aplicável no inventário', 1.4);
  }

  private jumpFromBus() {
    this.phase = 'skydiving';
    this.playerRig.root.visible = true;
    this.playerVel.set(0, -14, 0);
    soundEngine.playUiClick();
  }

  private triggerEmote() {
    if (this.activeVehicle) return;
    const em = EMOTES.find((e) => e.id === this.loadout.emoteId) || EMOTES[0];
    this.emoteTimer = em.animId === 'flag_booyah' ? 2.8 : 4.0;
    this.emotingName = em.name;
    this.isAiming = false;
    soundEngine.startEmoteMusic(em.animId, em.bpm);
    if (em.animId === 'flag_booyah') {
      soundEngine.playFlagPlant();
      const flag = createBooyahFlagMesh();
      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      const fx = this.playerPos.x + fwdX * 0.78;
      const fz = this.playerPos.z + fwdZ * 0.78;
      flag.group.position.set(fx, groundHeightAt(fx, fz), fz);
      flag.group.rotation.y = this.playerYaw + Math.PI;
      this.scene.add(flag.group);
      this.plantedFlags.push(flag);
      if (this.plantedFlags.length > 12) {
        const old = this.plantedFlags.shift()!;
        this.scene.remove(old.group);
        old.dispose();
      }
    }
    window.setTimeout(() => {
      if (!this.disposed) soundEngine.stopEmoteMusic();
    }, 3900);
  }

  private openLootLlama(llama: LootLlamaObj) {
    if (llama.opened) return;
    llama.opened = true;
    llama.mesh.visible = false;
    soundEngine.playLlamaOpen();
    this.mats.wood = Math.min(999, this.mats.wood + 150);
    this.mats.stone = Math.min(999, this.mats.stone + 150);
    this.mats.metal = Math.min(999, this.mats.metal + 150);
    this.voxelMats.tronco += 3;
    this.voxelMats.pedra += 3;
    this.voxelMats.ferro += 3;
    this.voxelMats.cristal += 1;
    this.goldBars += 50;
    this.giveWeaponToPlayer(WEAPONS.mini_shield, 1);
    this.giveWeaponToPlayer(WEAPONS.mini_shield, 1);
    this.showCraftBanner('Lhama de Saque Aberta! +450 Materiais & Ouro', 2.8);
  }

  private popSlurpBarrel(barrel: SlurpBarrelObj) {
    if (barrel.destroyed) return;
    barrel.destroyed = true;
    barrel.mesh.visible = false;
    soundEngine.playShieldSip();
    if (this.hp < 100) {
      const needHp = 100 - this.hp;
      const heal = Math.min(20, needHp);
      this.hp += heal;
      this.shield = Math.min(100, this.shield + (20 - heal));
    } else {
      this.shield = Math.min(100, this.shield + 20);
    }
    this.showCraftBanner('Barril de Glup! +20 Vida/Escudo', 2.0);
  }

  private tryInteract() {
    // 0. Exit active vehicle
    if (this.activeVehicle) {
      const v = this.activeVehicle;
      v.speed = 0;
      v.nitroFlames.forEach((f) => {
        f.visible = false;
      });
      const sideOffset = v.kind === 'car' ? 2.4 : 1.5;
      const exitX = THREE.MathUtils.clamp(v.x + Math.cos(v.yaw) * sideOffset, -2040, 2040);
      const exitZ = THREE.MathUtils.clamp(v.z - Math.sin(v.yaw) * sideOffset, -2040, 2040);
      this.playerPos.set(exitX, groundHeightAt(exitX, exitZ), exitZ);
      this.playerVel.set(0, 0, 0);
      this.activeVehicle = null;
      this.vehicleEnterTimer = 0;
      this.onGround = true;
      this.syncPlayerHandVisual();
      soundEngine.playVehicleEnter(v.kind);
      this.showCraftBanner(`Saiu de ${v.name}`, 1.6);
      this.emitHud(true);
      return;
    }

    // 1. Supply Drop
    if (
      this.supplyDrop &&
      !this.supplyDrop.opened &&
      this.supplyDrop.landed &&
      Math.hypot(this.supplyDrop.x - this.playerPos.x, this.supplyDrop.z - this.playerPos.z) < 4.8
    ) {
      this.supplyDrop.opened = true;
      this.supplyDrop.beacon.visible = false;
      this.supplyDrop.mesh.visible = false;
      soundEngine.playChestOpen();
      this.chestAnimTimer = 0.65;
      const topLoot = Math.random() > 0.45 ? WEAPONS.rpg_epico : WEAPONS.sniper_lendario;
      this.giveWeaponToPlayer(topLoot, topLoot.magSize * 4);
      this.giveWeaponToPlayer(WEAPONS.chug_jug, 1);
      this.goldBars += 75;
      this.mats.metal = Math.min(999, this.mats.metal + 100);
      this.showCraftBanner(`Entrega Aberta! +${topLoot.name} & Vira-Vira`, 2.8);
      return;
    }

    // 2. Loot Llama
    for (const llama of this.lootLlamas) {
      if (!llama.opened && Math.hypot(llama.x - this.playerPos.x, llama.z - this.playerPos.z) < 4.2) {
        this.chestAnimTimer = 0.65;
        this.openLootLlama(llama);
        return;
      }
    }

    // 3. Chests -> open smoothly and spawn random rarity weapons + healing items on the ground!
    for (const c of this.chests) {
      if (c.opened) continue;
      if (Math.hypot(c.x - this.playerPos.x, c.z - this.playerPos.z) < 4.4 && Math.abs(c.y - this.playerPos.y) < 3.4) {
        c.opened = true;
        c.openAnim = 0.01;
        this.chestAnimTimer = 0.65;
        if (c.beacon) c.beacon.visible = false;
        if (c.aura) c.aura.visible = false;
        soundEngine.playChestOpen();
        this.onQuestProgress('q_chests', 1);

        // Weighted random weapons across rarities (Comum/Incomum/Raro/Épico/Lendário)
        const weightedWeapons: WeaponDef[] = [
          WEAPONS.shotgun_tatica,
          WEAPONS.shotgun_tatica,
          WEAPONS.ar_raro,
          WEAPONS.ar_raro,
          WEAPONS.darts,
          WEAPONS.smg_raro,
          WEAPONS.smg_raro,
          WEAPONS.shotgun_pump,
          WEAPONS.flamethrower,
          WEAPONS.ar_lendario,
          WEAPONS.sniper_lendario,
          WEAPONS.rpg_epico,
        ];
        const healPool: WeaponDef[] = [
          WEAPONS.medkit,
          WEAPONS.medkit,
          WEAPONS.mini_shield,
          WEAPONS.mini_shield,
          WEAPONS.shield_pot,
          WEAPONS.chug_jug,
        ];

        const w1 = weightedWeapons[Math.floor(Math.random() * weightedWeapons.length)];
        let w2 = weightedWeapons[Math.floor(Math.random() * weightedWeapons.length)];
        if (w2.id === w1.id) {
          w2 = weightedWeapons[(weightedWeapons.indexOf(w1) + 3) % weightedWeapons.length];
        }
        const h1 = healPool[Math.floor(Math.random() * healPool.length)];
        const extraHeal = Math.random() < 0.55 ? healPool[Math.floor(Math.random() * healPool.length)] : WEAPONS.grenade;

        const dropsToSpawn: WeaponDef[] = [w1, h1, w2, extraHeal];
        const baseAngle = Math.atan2(this.playerPos.z - c.z, this.playerPos.x - c.x);
        const popOrigin = { x: c.x, y: c.y + 0.65, z: c.z };

        dropsToSpawn.forEach((itemDef, idx) => {
          const ang = baseAngle + (idx - (dropsToSpawn.length - 1) * 0.5) * 0.72;
          const dist = 1.65 + (idx % 2) * 0.55;
          const lx = c.x + Math.cos(ang) * dist;
          const lz = c.z + Math.sin(ang) * dist;
          const ly = Math.max(c.y, groundHeightAt(lx, lz));
          this.spawnLootDrop(lx, Math.abs(ly - c.y) < 1.2 ? ly : c.y, lz, itemDef, popOrigin);
        });

        this.goldBars += 25;
        this.mats.wood = Math.min(999, this.mats.wood + 40);
        this.mats.stone = Math.min(999, this.mats.stone + 30);
        this.mats.metal = Math.min(999, this.mats.metal + 20);
        this.showCraftBanner(`Baú Aberto! ${w1.name} & ${h1.name} gerados no chão!`, 2.6);
        return;
      }
    }

    // 4. Ammo Boxes
    for (const ab of this.ammoBoxes) {
      if (ab.opened) continue;
      if (Math.hypot(ab.x - this.playerPos.x, ab.z - this.playerPos.z) < 3.6) {
        ab.opened = true;
        ab.lid.rotation.x = -1.1;
        soundEngine.playChestOpen();
        for (const s of this.slots) {
          if (s && s.weapon.magSize > 0) {
            s.reserveAmmo += Math.max(3, s.weapon.magSize);
          }
        }
        this.goldBars += 15;
        this.showCraftBanner('Caixa de Munição Aberta! +Munição & +15 Ouro', 2.2);
        return;
      }
    }

    // 5. Campfires
    for (const cf of this.campfires) {
      if (!cf.lit && Math.hypot(cf.x - this.playerPos.x, cf.z - this.playerPos.z) < 4.0) {
        cf.lit = true;
        cf.timer = 22;
        cf.flame.visible = true;
        soundEngine.playShieldSip();
        this.showCraftBanner('Fogueira Acesa! +6 Vida/s por perto', 2.4);
        return;
      }
    }

    // 6. Vending Machines
    for (const vm of this.vendingMachines) {
      if (vm.used) continue;
      if (Math.hypot(vm.x - this.playerPos.x, vm.z - this.playerPos.z) < 4.2) {
        if (this.goldBars < vm.cost) {
          this.showCraftBanner(`Ouro insuficiente (${this.goldBars}/${vm.cost})!`, 2.0);
          return;
        }
        this.goldBars -= vm.cost;
        vm.used = true;
        this.giveWeaponToPlayer(vm.weapon, Math.max(4, vm.weapon.magSize * 3));
        soundEngine.playChestOpen();
        this.showCraftBanner(`Comprado: ${vm.weapon.name} (-${vm.cost} Ouro)!`, 2.5);
        return;
      }
    }

    // 7. Reboot Vans
    for (const rv of this.rebootVans) {
      if (rv.cooldown <= 0 && Math.hypot(rv.x - this.playerPos.x, rv.z - this.playerPos.z) < 5.2) {
        const fallen = this.bots.filter((b) => b.isAlly && !b.alive);
        if (fallen.length === 0) {
          this.showCraftBanner('Todos os aliados já estão vivos!', 2.0);
          return;
        }
        rv.cooldown = 45;
        fallen.forEach((ally, idx) => {
          ally.alive = true;
          ally.hp = 100;
          ally.shield = 25;
          ally.x = rv.x + (idx + 1) * 2.5;
          ally.z = rv.z + 3.2;
          ally.y = groundHeightAt(ally.x, ally.z);
          ally.rig.root.position.set(ally.x, ally.y, ally.z);
          ally.rig.root.visible = true;
        });
        soundEngine.playRebootVan();
        this.showCraftBanner(`Esquadrão Reiniciado! (${fallen.length} aliado(s))`, 2.8);
        return;
      }
    }

    // 8. Pick up nearby LootDrop
    for (let i = 0; i < this.lootDrops.length; i++) {
      const l = this.lootDrops[i];
      if (Math.hypot(l.x - this.playerPos.x, l.z - this.playerPos.z) < 3.6 && Math.abs(l.y - this.playerPos.y) < 3.0) {
        this.giveWeaponToPlayer(l.weapon, l.ammo);
        this.disposeLootDrop(l);
        this.lootDrops.splice(i, 1);
        soundEngine.playUiClick();
        return;
      }
    }

    // 9. Enter nearby Car or Moto
    for (const v of this.vehicles) {
      if (v.hp > 0 && Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z) < 4.6 && Math.abs(v.y - this.playerPos.y) < 3.0) {
        this.activeVehicle = v;
        this.vehicleEnterTimer = 0.42;
        this.buildMode = false;
        this.isAiming = false;
        this.isSliding = false;
        this.isCrouching = false;
        this.emoteTimer = 0;
        soundEngine.stopEmoteMusic();
        soundEngine.playVehicleEnter(v.kind);
        this.showCraftBanner(`Entrou: ${v.name} ([SHIFT] Nitro · [E] Sair)`, 2.5);
        this.emitHud(true);
        return;
      }
    }
  }

  private giveWeaponToPlayer(weapon: WeaponDef, ammo: number) {
    // Stack consumables & throwables
    if (
      weapon.type === 'shield' ||
      weapon.type === 'medkit' ||
      weapon.type === 'mini_shield' ||
      weapon.type === 'chug_jug' ||
      weapon.type === 'grenade'
    ) {
      const maxStack = weapon.type === 'chug_jug' ? 2 : 6;
      const existing = this.slots.find((s) => s && s.weapon.id === weapon.id);
      if (existing) {
        existing.count = Math.min(maxStack, existing.count + 1);
        return;
      }
    }

    // Same weapon ammo refill
    const sameIdx = this.slots.findIndex((s) => s && s.weapon.id === weapon.id);
    if (sameIdx !== -1 && this.slots[sameIdx]) {
      this.slots[sameIdx]!.reserveAmmo += ammo;
      return;
    }

    const emptyIdx = this.slots.findIndex((s, idx) => idx > 0 && s === null);
    const targetIdx = emptyIdx !== -1 ? emptyIdx : Math.max(1, this.activeSlot);
    this.slots[targetIdx] = {
      weapon,
      ammoInMag: weapon.magSize,
      reserveAmmo: ammo,
      count: 1,
    };
    if (this.activeSlot === 0 || targetIdx === this.activeSlot) {
      this.selectSlot(targetIdx);
    }
  }

  private tryReload() {
    const slot = this.slots[this.activeSlot];
    if (!slot || slot.weapon.magSize === 0 || this.isReloading) return;
    if (slot.ammoInMag >= slot.weapon.magSize || slot.reserveAmmo <= 0) return;
    this.isReloading = true;
    this.reloadTotal = Math.max(0.1, slot.weapon.reloadTime);
    this.reloadTimer = slot.weapon.reloadTime;
  }

  private tryEditNearbyBuild() {
    let bestIdx = -1;
    let bestD = 5.8;
    for (let i = 0; i < this.playerBuilds.length; i++) {
      const pb = this.playerBuilds[i];
      const d = Math.hypot(pb.x - this.playerPos.x, pb.z - this.playerPos.z);
      if (d < bestD && Math.abs(pb.y - this.playerPos.y) < 3.5) {
        bestD = d;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) return;

    const target = this.playerBuilds[bestIdx];
    this.scene.remove(target.mesh);
    this.playerBuilds.splice(bestIdx, 1);
    this.mats[target.mat] = Math.min(999, this.mats[target.mat] + 5);
    soundEngine.playGlooShatter();
    triggerRigBuildPulse(this.playerRig);
    this.showCraftBanner('Parede de Gel recolhida (+5 Gelo)!', 1.8);
  }

  private placeBuildPiece() {
    if (!this.mode.allowBuild || this.fireCooldown > 0) return;
    if (this.mats[this.activeMaterial] < 10) return;

    const anchor = computeCurvedGlooAnchor(
      this.playerPos.x,
      this.playerPos.y,
      this.playerPos.z,
      this.playerYaw,
      groundHeightAt
    );

    const dup = this.playerBuilds.find(
      (b) =>
        Math.abs(b.x - anchor.centerX) < 1.35 &&
        Math.abs(b.y - anchor.centerY) < 1.4 &&
        Math.abs(b.z - anchor.centerZ) < 1.35 &&
        Math.abs(b.rotY - anchor.rotY) < 0.42
    );
    if (dup) return;

    this.mats[this.activeMaterial] -= 10;
    this.fireCooldown = 0.16;
    this.combatFaceTimer = 0.45;
    this.structuresBuilt++;
    this.onQuestProgress('q_build', 1);
    soundEngine.playBuild(this.activeMaterial);
    triggerRigBuildPulse(this.playerRig);

    const maxHp = this.activeMaterial === 'wood' ? 220 : this.activeMaterial === 'stone' ? 360 : 520;
    const gloo = createCurvedMinecraftGlooWall(this.glooMaterials, this.activeMaterial, {
      ...anchor,
      groundAt: groundHeightAt,
    });
    this.scene.add(gloo.group);

    this.playerBuilds.push({
      id: `gloo_${Date.now()}_${Math.random()}`,
      type: 'wall',
      mat: this.activeMaterial,
      x: anchor.centerX,
      y: anchor.centerY,
      z: anchor.centerZ,
      rotY: anchor.rotY,
      hp: maxHp,
      maxHp,
      mesh: gloo.group,
      glooColumns: gloo.columns,
    });
  }

  private showCraftBanner(msg: string, dur = 2.4) {
    this.craftBanner = msg;
    this.craftBannerTimer = dur;
  }

  public selectCraftedBlueprint(id: VoxelBlueprintId) {
    this.activeBlueprint = id;
    soundEngine.playUiClick();
    this.emitHud(true);
  }

  public craftRecipe(id: VoxelBlueprintId, buildNow = false): boolean {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === id);
    if (!recipe) return false;
    for (const [k, amt] of Object.entries(recipe.cost) as [VoxelMaterialType, number][]) {
      if (this.voxelMats[k] < amt) {
        this.showCraftBanner(`Materiais voxel insuficientes para ${recipe.name}!`, 2.2);
        return false;
      }
    }
    for (const [k, amt] of Object.entries(recipe.cost) as [VoxelMaterialType, number][]) {
      this.voxelMats[k] -= amt;
    }
    this.craftedItems[id] = (this.craftedItems[id] || 0) + recipe.outputCount;
    this.activeBlueprint = id;
    soundEngine.playChestOpen();
    this.showCraftBanner(`Craftado: +${recipe.outputCount}x ${recipe.name}!`, 2.5);
    if (buildNow && this.phase === 'ground') {
      this.placeActiveCraftedStructure();
    }
    this.emitHud(true);
    return true;
  }

  public placeActiveCraftedStructure(): boolean {
    if (this.phase !== 'ground') return false;
    const id = this.activeBlueprint;
    const stock = this.craftedItems[id] || 0;
    if (stock <= 0) {
      this.showCraftBanner('Sem estoque! Pressione [K] para abrir a Bancada de Crafting.', 2.2);
      return false;
    }
    const recipe = CRAFTING_RECIPES.find((r) => r.id === id)!;
    const dirX = -Math.sin(this.playerYaw);
    const dirZ = -Math.cos(this.playerYaw);
    const dist =
      id === 'struct_bunker' || id === 'struct_fortress'
        ? 5.5
        : id.startsWith('voxel_')
        ? 3.2
        : 4.4;
    const ox = Math.round((this.playerPos.x + dirX * dist) / 2) * 2;
    const oz = Math.round((this.playerPos.z + dirZ * dist) / 2) * 2;
    const oy = Math.max(groundHeightAt(ox, oz), Math.floor(this.playerPos.y / 2) * 2);

    const built = buildCraftedVoxelStructure(
      this.scene,
      this.voxelBlockMats,
      id,
      ox,
      oy,
      oz,
      this.playerYaw
    );
    this.craftedStructures.push(built);
    this.craftedItems[id]--;
    this.structuresBuilt++;
    this.onQuestProgress('q_build', 1);
    soundEngine.playBlockImpact(built.primaryMat, !id.startsWith('voxel_'));
    triggerRigBuildPulse(this.playerRig);
    this.showCraftBanner(`${recipe.name} construída!`, 2.0);
    this.emitHud(true);
    return true;
  }

  private tryFireOrUse() {
    if (this.fireCooldown > 0 || this.isReloading) return;
    const slot = this.slots[this.activeSlot];
    if (!slot) return;
    const w = slot.weapon;

    // Consumables (Mini Escudo, Escudão, Kit Médico, Vira-Vira)
    if (w.type === 'shield' || w.type === 'medkit' || w.type === 'mini_shield' || w.type === 'chug_jug') {
      if (w.type === 'mini_shield') {
        if (this.shield >= 50) {
          this.showCraftBanner('Mini Escudo só preenche até 50 de Escudo!', 1.6);
          return;
        }
        this.shield = Math.min(50, this.shield + 25);
      } else if (w.type === 'shield') {
        if (this.shield >= 100) return;
        this.shield = Math.min(100, this.shield + 50);
      } else if (w.type === 'medkit') {
        if (this.hp >= 100) return;
        this.hp = Math.min(100, this.hp + 75);
      } else {
        if (this.hp >= 100 && this.shield >= 100) return;
        this.hp = 100;
        this.shield = 100;
      }
      soundEngine.playShieldSip();
      slot.count--;
      if (slot.count <= 0) {
        this.slots[this.activeSlot] = null;
        this.selectSlot(0);
      }
      this.fireCooldown = w.type === 'chug_jug' ? 0.9 : 0.45;
      return;
    }

    // Grenade throw
    if (w.type === 'grenade') {
      this.spawnProjectile('grenade', w);
      soundEngine.playUiClick();
      triggerRigRecoil(this.playerRig, 0.2);
      slot.count--;
      if (slot.count <= 0) {
        this.slots[this.activeSlot] = null;
        this.selectSlot(0);
      }
      this.fireCooldown = 0.55;
      return;
    }

    // Fist punch
    if (w.type === 'fist') {
      this.fireCooldown = 1 / w.fireRate;
      this.swingTimer = 0.28;
      this.combatFaceTimer = 0.45;
      soundEngine.playGunshot('fist');
      this.spawnFistShockwave();
      this.performFistHit();
      return;
    }

    // Firearm / RPG
    if (slot.ammoInMag <= 0) {
      this.tryReload();
      return;
    }

    if (this.adminInfiniteAmmoTimer <= 0) {
      slot.ammoInMag--;
    }
    this.fireCooldown = 1 / w.fireRate;
    this.combatFaceTimer = 0.48;
    soundEngine.playGunshot(w.type);
    triggerRigShoot(this.playerRig, w.type === 'shotgun' || w.type === 'sniper' || w.type === 'rpg' ? 1.0 : 0.72);

    // Free Fire dynamic crosshair bloom & subtle vertical recoil kick
    const bloomAdd =
      w.type === 'shotgun' || w.type === 'sniper' || w.type === 'rpg'
        ? 0.52
        : w.type === 'ar'
        ? 0.24
        : 0.18;
    this.crosshairBloom = Math.min(1.0, this.crosshairBloom + bloomAdd);
    const recoilKick =
      (w.type === 'sniper' ? 0.022 : w.type === 'shotgun' ? 0.018 : w.type === 'ar' ? 0.008 : 0.005) *
      (this.isAiming ? 0.65 : 1) *
      (this.isCrouching ? 0.72 : 1);
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - recoilKick, -0.85, 1.05);

    if (w.type === 'rpg') {
      this.spawnProjectile('rpg', w);
    } else {
      for (let p = 0; p < w.pellets; p++) {
        this.fireBulletFromCamera(w);
      }
    }

    if (slot.ammoInMag === 0 && slot.reserveAmmo > 0) {
      this.tryReload();
    }
  }

  private spawnProjectile(kind: 'rpg' | 'grenade', w: WeaponDef) {
    this.camera.getWorldDirection(_camDir);
    const speed = kind === 'rpg' ? 42 : 24;
    const sx = this.playerPos.x + _camDir.x * 1.2;
    const sy = this.playerPos.y + 1.55 + _camDir.y * 1.2;
    const sz = this.playerPos.z + _camDir.z * 1.2;

    const geo =
      kind === 'rpg'
        ? new THREE.CylinderGeometry(0.14, 0.14, 0.72, 8)
        : new THREE.SphereGeometry(0.22, 8, 8);
    if (kind === 'rpg') geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: kind === 'rpg' ? '#EF4444' : '#22C55E',
      emissive: kind === 'rpg' ? '#F97316' : '#15803D',
      emissiveIntensity: 0.7,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(sx, sy, sz);
    if (kind === 'rpg') {
      mesh.lookAt(sx + _camDir.x, sy + _camDir.y, sz + _camDir.z);
    }
    this.scene.add(mesh);

    this.projectiles.push({
      kind,
      x: sx,
      y: sy,
      z: sz,
      vx: _camDir.x * speed,
      vy: _camDir.y * speed + (kind === 'grenade' ? 6.5 : 0),
      vz: _camDir.z * speed,
      life: kind === 'rpg' ? 3.5 : 2.1,
      damage: w.damage,
      radius: kind === 'rpg' ? 8.0 : 7.0,
      mesh,
    });
  }

  private triggerExplosion(x: number, y: number, z: number, radius: number, maxDmg: number, weaponName: string) {
    soundEngine.playExplosion();
    const vfx = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10),
      new THREE.MeshBasicMaterial({ color: '#FB923C', transparent: true, opacity: 0.85 })
    );
    vfx.position.set(x, y, z);
    vfx.scale.setScalar(radius * 0.45);
    this.scene.add(vfx);
    this.explosions.push({ mesh: vfx, life: 0.42, maxLife: 0.42 });

    // Splash bots
    for (const bot of this.bots) {
      if (!bot.alive || bot.isAlly) continue;
      const d = Math.hypot(bot.x - x, bot.y + 1.0 - y, bot.z - z);
      if (d <= radius) {
        const falloff = 1 - (d / radius) * 0.45;
        this.damageBot(bot, Math.round(maxDmg * falloff), weaponName, false);
      }
    }

    // Pop Slurp Barrels in blast radius
    for (const sb of this.slurpBarrels) {
      if (!sb.destroyed && Math.hypot(sb.x - x, sb.z - z) <= radius) {
        this.popSlurpBarrel(sb);
      }
    }

    // Destroy player curved Gloo Walls
    for (let i = this.playerBuilds.length - 1; i >= 0; i--) {
      const b = this.playerBuilds[i];
      const nearCols = b.glooColumns
        ? b.glooColumns.some((c) => Math.hypot(c.x - x, c.z - z) <= radius + 1.4 && Math.abs(c.minY - y) < 5)
        : Math.hypot(b.x - x, b.z - z) <= radius + 2.0 && Math.abs(b.y - y) < 5;
      if (nearCols) {
        b.hp -= maxDmg * 2.5;
        if (b.hp <= 0) {
          soundEngine.playGlooShatter();
          this.scene.remove(b.mesh);
          this.playerBuilds.splice(i, 1);
        }
      }
    }
  }

  private spawnFistShockwave() {
    const fistId = this.loadout.fistId || this.loadout.pickaxeId || 'punho_padrao';
    const fist = FISTS.find((f) => f.id === fistId) || FISTS[0];
    const dirX = -Math.sin(this.playerYaw);
    const dirZ = -Math.cos(this.playerYaw);
    const geo = new THREE.RingGeometry(0.12, 0.42, 12);
    const mat = new THREE.MeshBasicMaterial({
      color: fist.glowColor,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.set(this.playerPos.x + dirX * 1.1, this.playerPos.y + 1.25, this.playerPos.z + dirZ * 1.1);
    ring.rotation.y = this.playerYaw;
    this.scene.add(ring);
    let step = 0;
    const anim = () => {
      step++;
      ring.scale.setScalar(1 + step * 0.22);
      mat.opacity = Math.max(0, 0.85 - step * 0.14);
      if (step < 6) {
        requestAnimationFrame(anim);
      } else {
        this.scene.remove(ring);
        geo.dispose();
        mat.dispose();
      }
    };
    requestAnimationFrame(anim);
  }

  private performFistHit() {
    const dirX = -Math.sin(this.playerYaw);
    const dirZ = -Math.cos(this.playerYaw);
    const hitX = this.playerPos.x + dirX * 2.2;
    const hitZ = this.playerPos.z + dirZ * 2.2;

    // 1. Slurp Barrels
    for (const sb of this.slurpBarrels) {
      if (!sb.destroyed && Math.hypot(sb.x - hitX, sb.z - hitZ) < 2.4 && Math.abs(sb.y - this.playerPos.y) < 3.0) {
        this.popSlurpBarrel(sb);
        return;
      }
    }

    // 2. Loot Llamas
    for (const llama of this.lootLlamas) {
      if (!llama.opened && Math.hypot(llama.x - hitX, llama.z - hitZ) < 2.6 && Math.abs(llama.y - this.playerPos.y) < 3.0) {
        this.openLootLlama(llama);
        return;
      }
    }

    // 3. Mine Voxel Resource Nodes
    for (const node of this.voxelNodes) {
      if (node.collected) continue;
      if (Math.hypot(node.x - hitX, node.z - hitZ) < 2.8 && Math.abs(node.y - this.playerPos.y) < 3.0) {
        node.hp -= 35;
        this.voxelMats[node.kind] += 2;
        if (node.hp <= 0) {
          node.collected = true;
          node.mesh.visible = false;
          node.respawnTimer = 24;
          this.voxelMats[node.kind] += 2;
          soundEngine.playStructureDestroy(node.kind, false);
        } else {
          soundEngine.playBlockImpact(node.kind, false);
        }
        this.showCraftBanner(`+2 ${VOXEL_MAT_INFO[node.kind].name}`, 1.5);
        return;
      }
    }

    // 4. Harvest props (+ Weak-Point Critical Bonus & Voxel Materials)
    for (const prop of this.harvestProps) {
      if (prop.destroyed) continue;
      if (Math.hypot(prop.x - hitX, prop.z - hitZ) < prop.radius + 1.6) {
        this.weakPointCombo++;
        const isWeakPoint = this.weakPointCombo % 2 === 0;
        prop.hp -= isWeakPoint ? 70 : 35;
        const gain = isWeakPoint ? 28 : 12;
        this.mats[prop.kind] = Math.min(999, this.mats[prop.kind] + gain);
        const voxKind: VoxelMaterialType =
          prop.kind === 'wood' ? 'tronco' : prop.kind === 'stone' ? 'pedra' : 'ferro';
        this.voxelMats[voxKind] += isWeakPoint ? 2 : 1;
        if (isWeakPoint) {
          soundEngine.playWeakPoint(this.weakPointCombo);
          this.showCraftBanner(`Ponto Crítico! +${gain} Materiais`, 1.2);
        }
        if (prop.hp <= 0) {
          prop.destroyed = true;
          this.destroyInstancedProp(prop);
          this.voxelMats[voxKind] += 2;
          if (prop.kind === 'metal') this.voxelMats.cristal += 1;
          soundEngine.playStructureDestroy(prop.kind, false);
        } else if (!isWeakPoint) {
          soundEngine.playBlockImpact(prop.kind, false);
        }
        return;
      }
    }

    // 5. Hit nearby bot
    for (const bot of this.bots) {
      if (!bot.alive || bot.isAlly) continue;
      if (Math.hypot(bot.x - hitX, bot.z - hitZ) < 2.2 && Math.abs(bot.y - this.playerPos.y) < 2.5) {
        const dmgMult = this.activePowerEffect === 'damage_frenzy' && this.powerActiveTimer > 0 ? this.activePowerValue : 1;
        this.damageBot(bot, Math.round(32 * dmgMult), 'Punho', false);
        return;
      }
    }

    // 6. Hit crafted voxel structures
    for (let i = this.craftedStructures.length - 1; i >= 0; i--) {
      const st = this.craftedStructures[i];
      const hitBox = st.colliders.some(
        (c) =>
          hitX >= c.minX - 1.2 &&
          hitX <= c.maxX + 1.2 &&
          hitZ >= c.minZ - 1.2 &&
          hitZ <= c.maxZ + 1.2 &&
          this.playerPos.y >= c.minY - 2.2 &&
          this.playerPos.y <= c.maxY + 2.2
      );
      if (hitBox) {
        st.hp -= 50;
        if (st.hp <= 0) {
          soundEngine.playStructureDestroy(st.primaryMat, !st.blueprintId.startsWith('voxel_'));
          this.scene.remove(st.group);
          this.craftedStructures.splice(i, 1);
        } else {
          soundEngine.playBlockImpact(st.primaryMat, false);
        }
        return;
      }
    }

    // 7. Hit player curved Gloo Walls
    for (let i = this.playerBuilds.length - 1; i >= 0; i--) {
      const b = this.playerBuilds[i];
      const hitCol = b.glooColumns
        ? b.glooColumns.some(
            (c) => Math.hypot(c.x - hitX, c.z - hitZ) < c.halfW + 1.45 && Math.abs(c.minY - this.playerPos.y) < 3.5
          )
        : Math.hypot(b.x - hitX, b.z - hitZ) < 2.5 && Math.abs(b.y - this.playerPos.y) < 3.5;
      if (hitCol) {
        b.hp -= 65;
        if (b.hp <= 0) {
          soundEngine.playGlooShatter();
          this.scene.remove(b.mesh);
          this.playerBuilds.splice(i, 1);
        } else {
          soundEngine.playGlooPlace(b.mat);
        }
        return;
      }
    }
  }

  private resolveBuildIndex(obj: THREE.Object3D): number {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      const idx = this.playerBuilds.findIndex((b) => b.mesh === cur);
      if (idx >= 0) return idx;
      cur = cur.parent;
    }
    return -1;
  }

  private raycastBuildings(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): number | null {
    return this.buildingGrid.raycast(origin, dir, maxDist);
  }

  private fireBulletFromCamera(w: WeaponDef) {
    _rayOrigin.copy(this.camera.position);
    this.camera.getWorldDirection(_rayDir);
    const adsFactor = w.type === 'sniper' ? 0.18 : w.type === 'shotgun' ? 0.68 : 0.26;
    const spread = (this.isAiming ? w.spread * adsFactor : w.spread) * (this.isCrouching ? 0.68 : 1);
    _rayDir.x += (Math.random() - 0.5) * spread * 2;
    _rayDir.y += (Math.random() - 0.5) * spread * 2;
    _rayDir.z += (Math.random() - 0.5) * spread * 2;
    _rayDir.normalize();

    let bestDist = w.range;
    let hitBot: BotActor | null = null;
    let isHeadshot = false;
    let hitBuildIdx = -1;
    let hitCraftedIdx = -1;
    let hitBarrel: SlurpBarrelObj | null = null;

    // Stop bullets on Houses, Buildings & Mansions
    const bldgHit = this.raycastBuildings(_rayOrigin, _rayDir, bestDist);
    if (bldgHit !== null && bldgHit < bestDist) {
      bestDist = bldgHit;
    }

    // Check Slurp Barrels intersection
    for (const sb of this.slurpBarrels) {
      if (sb.destroyed) continue;
      _v1.set(sb.x, sb.y + 0.7, sb.z);
      _v2.copy(_v1).sub(_rayOrigin);
      const t = _v2.dot(_rayDir);
      if (t < 1.5 || t > bestDist) continue;
      const closest = _v1.copy(_rayOrigin).addScaledVector(_rayDir, t);
      if (Math.hypot(closest.x - sb.x, closest.z - sb.z) < 0.75 && Math.abs(closest.y - (sb.y + 0.7)) < 0.85) {
        bestDist = t;
        hitBarrel = sb;
      }
    }

    // Check Bots intersection
    for (const bot of this.bots) {
      if (!bot.alive || bot.isAlly) continue;
      _v1.set(bot.x, bot.y + 1.15, bot.z);
      _v2.copy(_v1).sub(_rayOrigin);
      const t = _v2.dot(_rayDir);
      if (t < 1.5 || t > bestDist) continue;
      const closest = _v1.copy(_rayOrigin).addScaledVector(_rayDir, t);
      const horiz = Math.hypot(closest.x - bot.x, closest.z - bot.z);
      const dy = closest.y - bot.y;
      if (horiz < 0.68 && dy >= 0 && dy <= 2.15) {
        bestDist = t;
        hitBot = bot;
        hitBarrel = null;
        isHeadshot = dy >= 1.4;
      }
    }

    // Check Player Builds intersection via raycaster (recursive for edited walls)
    if (this.playerBuilds.length > 0) {
      this.raycaster.set(_rayOrigin, _rayDir);
      this.raycaster.far = bestDist;
      const meshes = this.playerBuilds.map((b) => b.mesh);
      const hits = this.raycaster.intersectObjects(meshes, true);
      if (hits.length > 0 && hits[0].distance < bestDist) {
        bestDist = hits[0].distance;
        hitBot = null;
        hitBarrel = null;
        hitBuildIdx = this.resolveBuildIndex(hits[0].object);
      }
    }

    if (this.craftedStructures.length > 0) {
      this.raycaster.set(_rayOrigin, _rayDir);
      this.raycaster.far = bestDist;
      const allMeshes: THREE.Mesh[] = [];
      const ownerIdx: number[] = [];
      this.craftedStructures.forEach((st, idx) => {
        for (const m of st.hitMeshes) {
          allMeshes.push(m);
          ownerIdx.push(idx);
        }
      });
      const hits = this.raycaster.intersectObjects(allMeshes, false);
      if (hits.length > 0 && hits[0].distance < bestDist) {
        bestDist = hits[0].distance;
        hitBot = null;
        hitBarrel = null;
        hitBuildIdx = -1;
        const mIdx = allMeshes.indexOf(hits[0].object as THREE.Mesh);
        if (mIdx >= 0) hitCraftedIdx = ownerIdx[mIdx];
      }
    }

    const startPos = _v1.set(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z);
    const endPos = _v2.copy(_rayOrigin).addScaledVector(_rayDir, bestDist);
    this.spawnTracer(startPos, endPos, '#FDE047');

    if (hitBarrel) {
      this.popSlurpBarrel(hitBarrel);
    } else if (hitBot) {
      const frenzyMult =
        this.activePowerEffect === 'damage_frenzy' && this.powerActiveTimer > 0 ? this.activePowerValue : 1;
      const adminMult = this.adminDamageMultTimer > 0 ? 3 : 1;
      const dmg =
        this.adminOneShotTimer > 0
          ? 999
          : Math.round(w.damage * frenzyMult * adminMult * (isHeadshot ? 1.65 : 1));
      this.damageBot(hitBot, dmg, w.name, isHeadshot);
    } else if (hitCraftedIdx >= 0) {
      const st = this.craftedStructures[hitCraftedIdx];
      st.hp -= w.damage;
      if (st.hp <= 0) {
        soundEngine.playStructureDestroy(st.primaryMat, !st.blueprintId.startsWith('voxel_'));
        this.scene.remove(st.group);
        this.craftedStructures.splice(hitCraftedIdx, 1);
      }
    } else if (hitBuildIdx >= 0) {
      const b = this.playerBuilds[hitBuildIdx];
      b.hp -= w.damage;
      if (b.hp <= 0) {
        soundEngine.playGlooShatter();
        this.scene.remove(b.mesh);
        this.playerBuilds.splice(hitBuildIdx, 1);
      }
    }
  }

  private damageBot(bot: BotActor, dmg: number, weaponName: string, isHeadshot: boolean) {
    if (!bot.alive) return;
    let remaining = dmg;
    let hitShield = false;

    if (bot.shield > 0) {
      hitShield = true;
      const absorbed = Math.min(bot.shield, remaining);
      bot.shield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      bot.hp = Math.max(0, bot.hp - remaining);
    }

    this.damageDealt += dmg;
    this.onQuestProgress('q_damage', dmg);

    const vampireRatio =
      this.activePowerEffect === 'vampire_drain' && this.powerActiveTimer > 0
        ? this.activePowerValue
        : this.adminVampireTimer > 0
        ? 0.5
        : 0;
    if (vampireRatio > 0) {
      const drain = Math.max(1, Math.round(dmg * vampireRatio));
      const beforeHp = this.hp;
      this.hp = Math.min(100, this.hp + drain);
      const overflow = drain - (this.hp - beforeHp);
      if (overflow > 0) {
        this.shield = Math.min(100, this.shield + overflow);
      }
    }

    this.hitMarkerAt = performance.now();
    this.hitMarkerKill = bot.hp <= 0;
    this.hitMarkerHeadshot = isHeadshot;
    this.hitMarkerShield = hitShield && remaining === 0;
    soundEngine.playHitmarker(this.hitMarkerKill);
    this.emitHud(true);

    if (this.settings.damageNumbers) {
      _v1.set(bot.x, bot.y + 1.9, bot.z).project(this.camera);
      if (_v1.z < 1) {
        this.onDamagePopup({
          id: `dp_${Math.random()}`,
          amount: dmg,
          isShield: hitShield && remaining === 0,
          isHeadshot,
          x: (_v1.x * 0.5 + 0.5) * 100,
          y: (-_v1.y * 0.5 + 0.5) * 100,
          createdAt: performance.now(),
        });
      }
    }

    // Bot builds defensive wall when shot if allowed
    if (bot.hp > 0 && this.mode.allowBuild && this.clock.getElapsedTime() - bot.builtCoverAt > 5) {
      bot.builtCoverAt = this.clock.getElapsedTime();
      this.spawnBotCoverWall(bot);
    }

    if (bot.hp <= 0) {
      bot.alive = false;
      bot.rig.root.visible = false;
      this.eliminations++;
      this.goldBars += 50;
      // Sifão: +35 HP / Escudo ao eliminar
      if (this.hp < 100) {
        const heal = Math.min(35, 100 - this.hp);
        this.hp += heal;
        this.shield = Math.min(100, this.shield + (35 - heal));
      } else {
        this.shield = Math.min(100, this.shield + 35);
      }
      this.onQuestProgress('q_elims', 1);
      this.spawnLootDrop(bot.x, bot.y, bot.z, bot.weapon);
      const displayMe = this.settings.anonymousMode ? 'Jogador Anônimo' : this.playerName;
      this.pushKillFeed(displayMe, bot.name, weaponName, true, false);
      const streakTitles = ['ABATE!', 'ABATE DUPLO!', 'ABATE TRIPLO!', 'QUADRA KILL!', 'IMPARÁVEL!'];
      this.killBanner = {
        title: streakTitles[Math.min(streakTitles.length - 1, Math.max(0, this.eliminations - 1))],
        victim: bot.name,
        weapon: weaponName,
        at: performance.now(),
      };
      this.emitHud(true);
      this.checkWinCondition();
    }
  }

  private spawnBotCoverWall(bot: BotActor) {
    const dirToPlayer = Math.atan2(this.playerPos.x - bot.x, this.playerPos.z - bot.z);
    const glooYaw = dirToPlayer + Math.PI;
    const anchor = computeCurvedGlooAnchor(bot.x, bot.y, bot.z, glooYaw, groundHeightAt);
    const gloo = createCurvedMinecraftGlooWall(this.glooMaterials, 'wood', {
      ...anchor,
      groundAt: groundHeightAt,
    });
    this.scene.add(gloo.group);
    this.playerBuilds.push({
      id: `bot_gloo_${Math.random()}`,
      type: 'wall',
      mat: 'wood',
      x: anchor.centerX,
      y: anchor.centerY,
      z: anchor.centerZ,
      rotY: anchor.rotY,
      hp: 220,
      maxHp: 220,
      mesh: gloo.group,
      glooColumns: gloo.columns,
    });
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: string) {
    const dist = start.distanceTo(end);
    if (dist < 0.5) return;
    const geo = new THREE.CylinderGeometry(0.035, 0.035, dist, 5);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).lerp(end, 0.5);
    mesh.lookAt(end);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.08 });
  }

  private pushKillFeed(killer: string, victim: string, weapon: string, isPlayerKiller: boolean, isPlayerVictim: boolean) {
    this.killFeed.unshift({
      id: `kf_${Date.now()}_${Math.random()}`,
      killer,
      victim,
      weapon,
      isPlayerKiller,
      isPlayerVictim,
      timestamp: Date.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.pop();
  }

  private getAliveCount(): number {
    const aliveBots = this.bots.filter((b) => b.alive).length;
    return (this.hp > 0 ? 1 : 0) + aliveBots;
  }

  private checkWinCondition() {
    if (this.matchEnded) return;
    const enemyBots = this.bots.filter((b) => b.alive && !b.isAlly).length;
    if (enemyBots === 0 && this.hp > 0) {
      this.endMatch(1, null);
    }
  }

  private endMatch(placement: number, killedBy: string | null) {
    if (this.matchEnded) return;
    this.matchEnded = true;
    this.phase = 'ended';
    this.placement = placement;
    this.killedBy = killedBy;
    if (this.isPointerLocked) document.exitPointerLock();
    if (placement === 1) {
      soundEngine.playVictoryFanfare();
      soundEngine.playFlagPlant();
      const flag = createBooyahFlagMesh();
      flag.group.position.set(this.playerPos.x + 0.65, groundHeightAt(this.playerPos.x + 0.65, this.playerPos.z + 0.3), this.playerPos.z + 0.3);
      this.scene.add(flag.group);
      this.plantedFlags.push(flag);
    }

    const crownBonus = this.hasCrown && placement === 1 ? 500 : 0;
    const maxSlots = Math.max(26, this.mode.botsCount + 2);
    const xp = (placement === 1 ? 1200 : Math.max(150, (maxSlots - placement) * 28)) + this.eliminations * 250 + Math.round(this.damageDealt * 0.5) + crownBonus;
    this.onMatchFinish({
      placement,
      elims: this.eliminations,
      damage: this.damageDealt,
      built: this.structuresBuilt,
      xp,
    });
    this.emitHud(true);
  }

  private updateStormVisual() {
    this.stormMesh.position.set(this.stormCenter.x, 55, this.stormCenter.y);
    this.stormMesh.scale.set(this.stormRadius, 1, this.stormRadius);
  }

  private getCurrentSurface(): TerrainSurface {
    const { x, y, z } = this.playerPos;
    const voxMat = getVoxelStandingMaterial(this.craftedStructures, x, z, y);
    if (voxMat) {
      return voxMat === 'tronco'
        ? 'wood'
        : voxMat === 'pedra'
        ? 'rock'
        : voxMat === 'ferro'
        ? 'metal'
        : 'crystal';
    }
    const groundY = groundHeightAt(x, z);
    if (y > groundY + 0.15) {
      const glooCols = this.playerBuilds.map((pb) => pb.glooColumns).filter(Boolean) as GlooColumnCollider[][];
      if (getGlooColumnsFloorHeight(glooCols, x, z, y) > groundY + 0.1) {
        return 'crystal';
      }
      if (this.buildingGrid.isStandingOnBuilding(x, y, z)) {
        return 'rock';
      }
    }
    if (Math.abs(x - -1360) <= 65 && Math.abs(z - 1020) <= 55 && y >= -0.6) {
      return 'wood';
    }
    for (const [x1, z1, x2, z2] of BERMUDA_ROADS) {
      const vx = x2 - x1;
      const vz = z2 - z1;
      const lenSq = vx * vx + vz * vz || 1;
      const t = THREE.MathUtils.clamp(((x - x1) * vx + (z - z1) * vz) / lenSq, 0, 1);
      const px = x1 + vx * t;
      const pz = z1 + vz * t;
      if (Math.hypot(x - px, z - pz) < 7.5) {
        return 'road';
      }
    }
    if (groundY <= -0.95) return 'water';
    if (groundY < -0.25) return 'sand';
    if (groundY > 14.5) return 'rock';
    return 'grass';
  }

  private getWalkableFloorHeight(x: number, z: number, currentY: number): number {
    let h = this.buildingGrid.getRoofHeight(x, z, currentY, groundHeightAt(x, z));

    // Curved Minecraft Gloo Wall tops (climbable)
    const glooCols = this.playerBuilds.map((pb) => pb.glooColumns).filter(Boolean) as GlooColumnCollider[][];
    const glooFloor = getGlooColumnsFloorHeight(glooCols, x, z, currentY);
    if (glooFloor > h) h = glooFloor;

    const voxFloor = getVoxelStructuresFloorHeight(this.craftedStructures, x, z, currentY);
    return Math.max(h, voxFloor);
  }

  private collideWalls(x: number, y: number, z: number): { x: number; z: number } {
    const col = this.buildingGrid.collideHorizontal(x, y, z, 0.55);
    let rx = col.x;
    let rz = col.z;

    const glooCols = this.playerBuilds.map((pb) => pb.glooColumns).filter(Boolean) as GlooColumnCollider[][];
    const glooCol = collideGlooColumnsHorizontal(glooCols, rx, y, rz);
    rx = glooCol.x;
    rz = glooCol.z;

    return collideVoxelStructuresHorizontal(this.craftedStructures, rx, y, rz);
  }

  private loop = () => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const t = this.clock.getElapsedTime();

    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.4) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    for (let i = 0; i < this.plantedFlags.length; i++) {
      this.plantedFlags[i].clothMesh.rotation.y = Math.sin(t * 7.5 + i) * 0.22;
    }

    if (this.matchEnded && this.placement === 1) {
      animateCharacterRig(this.playerRig, t, 'booyah', undefined, 0, dt, false);
    } else if (!this.paused && !this.matchEnded) {
      this.updatePlayer(dt, t);
      this.updateBots(dt, t);
      this.updateAimAssistAndReticle(dt);
      this.updateStorm(dt);
      this.updateEffects(dt, t);
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    if (performance.now() - this.lastHudEmit > 60) {
      this.emitHud(false);
    }

    if (this.isSoftwareGl) {
      this.frameId = afterDraw(this.renderer, this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private updatePlayer(dt: number, t: number) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.swingTimer > 0) this.swingTimer -= dt;
    if (this.chestAnimTimer > 0) this.chestAnimTimer = Math.max(0, this.chestAnimTimer - dt);
    if (this.vehicleEnterTimer > 0) this.vehicleEnterTimer = Math.max(0, this.vehicleEnterTimer - dt);
    if (this.nitroSfxCooldown > 0) this.nitroSfxCooldown = Math.max(0, this.nitroSfxCooldown - dt);
    if (this.adminGodTimer > 0) this.adminGodTimer = Math.max(0, this.adminGodTimer - dt);
    if (this.adminInfiniteAmmoTimer > 0) this.adminInfiniteAmmoTimer = Math.max(0, this.adminInfiniteAmmoTimer - dt);
    if (this.adminOneShotTimer > 0) this.adminOneShotTimer = Math.max(0, this.adminOneShotTimer - dt);
    if (this.adminDamageMultTimer > 0) this.adminDamageMultTimer = Math.max(0, this.adminDamageMultTimer - dt);
    if (this.adminSpeedBoostTimer > 0) this.adminSpeedBoostTimer = Math.max(0, this.adminSpeedBoostTimer - dt);
    if (this.adminGravityTimer > 0) this.adminGravityTimer = Math.max(0, this.adminGravityTimer - dt);
    if (this.adminZeroPowerCdTimer > 0) this.adminZeroPowerCdTimer = Math.max(0, this.adminZeroPowerCdTimer - dt);
    if (this.adminVampireTimer > 0) this.adminVampireTimer = Math.max(0, this.adminVampireTimer - dt);
    if (this.adminZeroPowerCdTimer > 0) this.powerCooldown = 0;
    else if (this.powerCooldown > 0) this.powerCooldown = Math.max(0, this.powerCooldown - dt);
    if (this.powerBannerTimer > 0) {
      this.powerBannerTimer -= dt;
      if (this.powerBannerTimer <= 0) this.powerBanner = null;
    }
    if (this.powerActiveTimer > 0) {
      this.powerActiveTimer -= dt;
      if (this.activePowerEffect === 'heal_aura' && this.hp < 100 && this.phase === 'ground') {
        this.hp = Math.min(100, this.hp + 5 * dt);
      }
      if (this.powerActiveTimer <= 0) {
        this.powerActiveTimer = 0;
        this.activePowerEffect = null;
        this.activePowerValue = 0;
      }
    }
    if (this.craftBannerTimer > 0) {
      this.craftBannerTimer -= dt;
      if (this.craftBannerTimer <= 0) this.craftBanner = null;
    }
    if (this.emoteTimer > 0) {
      this.emoteTimer -= dt;
      if (this.emoteTimer <= 0) this.emotingName = null;
    }

    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const slot = this.slots[this.activeSlot];
        if (slot) {
          const need = slot.weapon.magSize - slot.ammoInMag;
          const take = Math.min(need, slot.reserveAmmo);
          slot.ammoInMag += take;
          slot.reserveAmmo -= take;
        }
      }
    }

    // Turbo building / Auto fire while holding Left Click
    if (this.isMouseDown && this.phase === 'ground' && this.isPointerLocked && !this.activeVehicle) {
      if (this.buildMode && this.settings.turboBuild) {
        this.placeBuildPiece();
      } else if (!this.buildMode) {
        const slot = this.slots[this.activeSlot];
        if (slot && (slot.weapon.type === 'ar' || slot.weapon.type === 'smg' || slot.weapon.type === 'fist')) {
          this.tryFireOrUse();
        }
      }
    }

    // Always spin Helicopter rotors & advance flyover path smoothly across massive Bermuda
    if (this.heliMainRotor) this.heliMainRotor.rotation.y += dt * 22;
    if (this.heliTailRotor) this.heliTailRotor.rotation.x += dt * 28;
    if (this.busProgress < 1.15) {
      this.busProgress += dt * 0.018;
      const hx = THREE.MathUtils.lerp(-1780, 1780, this.busProgress);
      const hz = THREE.MathUtils.lerp(-1480, 1480, this.busProgress);
      this.busMesh.position.set(hx, 225 + Math.sin(t * 2.4) * 0.65, hz);
      this.busMesh.rotation.y = Math.atan2(3560, 2960);
      this.busMesh.rotation.z = Math.sin(t * 1.4) * 0.035;
    } else {
      this.busMesh.visible = false;
    }

    // Phase 1: Riding the Battle Helicopter across the island
    if (this.phase === 'bus') {
      this.playerPos.set(this.busMesh.position.x, this.busMesh.position.y - 2.2, this.busMesh.position.z);
      if (this.busProgress >= 0.96) {
        this.jumpFromBus();
      }
      return;
    }

    // Movement Input
    const kb = this.settings.keybinds;
    let moveF = 0;
    let moveR = 0;
    if (this.keys[kb.forward]) moveF += 1;
    if (this.keys[kb.backward]) moveF -= 1;
    if (this.keys[kb.right]) moveR += 1;
    if (this.keys[kb.left]) moveR -= 1;

    if ((moveF !== 0 || moveR !== 0) && this.emoteTimer > 0) {
      this.emoteTimer = 0;
      this.emotingName = null;
      soundEngine.stopEmoteMusic();
    }

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);

    let dirX = fwdX * moveF + rightX * moveR;
    let dirZ = fwdZ * moveF + rightZ * moveR;
    const len = Math.hypot(dirX, dirZ);
    if (len > 0) {
      dirX /= len;
      dirZ /= len;
    }

    if (this.launchPadCooldown > 0) this.launchPadCooldown -= dt;

    // Phase 2: Skydiving / Gliding (supports upward Launch Pad velocity decay)
    if (this.phase === 'skydiving' || this.phase === 'gliding') {
      const horizSpeed = this.phase === 'skydiving' ? 18 : 23;
      const baseFall = this.phase === 'skydiving' ? -24 : -7.5;
      if (this.phase === 'gliding' && this.playerVel.y > baseFall) {
        this.playerVel.y = Math.max(baseFall, this.playerVel.y - 26 * dt);
      } else {
        this.playerVel.y = baseFall;
      }
      this.playerPos.x += dirX * horizSpeed * dt;
      this.playerPos.z += dirZ * horizSpeed * dt;
      this.playerPos.y += this.playerVel.y * dt;

      const floorY = this.getWalkableFloorHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      if (this.phase === 'skydiving' && this.playerPos.y - floorY < 20) {
        this.phase = 'gliding';
      }
      if (this.playerPos.y <= floorY && this.playerVel.y <= 0) {
        this.playerPos.y = floorY;
        this.playerVel.y = 0;
        this.phase = 'ground';
        this.onGround = true;
        soundEngine.playLandImpact(this.getCurrentSurface());
      }

      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw + Math.PI;
      animateCharacterRig(this.playerRig, t, this.phase === 'gliding' ? 'glide' : 'skydive', undefined, 0, dt, false);
      return;
    }

    // Phase 3A: Vehicle Driving Physics (Carro Esportivo / Moto Turbo)
    if (this.activeVehicle) {
      const v = this.activeVehicle;
      const throttle = (this.keys[kb.forward] ? 1 : 0) - (this.keys[kb.backward] ? 0.65 : 0);
      const steer = (this.keys[kb.left] ? 1 : 0) - (this.keys[kb.right] ? 1 : 0);
      const braking = !!this.keys[kb.jump];
      const usingNitro = !!this.keys[kb.sprint] && throttle > 0 && v.nitro > 1;

      if (usingNitro) {
        v.nitro = Math.max(0, v.nitro - 28 * dt);
        if (this.nitroSfxCooldown <= 0) {
          soundEngine.playNitroBoost();
          this.nitroSfxCooldown = 0.75;
        }
      } else {
        v.nitro = Math.min(100, v.nitro + 8 * dt);
      }
      v.nitroFlames.forEach((f) => {
        f.visible = usingNitro;
        if (usingNitro) f.scale.set(1, 0.8 + Math.sin(t * 28) * 0.35, 1);
      });

      const baseMax = v.kind === 'moto' ? 38 : 32;
      const maxSpd = usingNitro ? baseMax * 1.48 : baseMax;
      const accel = v.kind === 'moto' ? 34 : 26;

      if (braking) {
        v.speed = THREE.MathUtils.damp(v.speed, 0, 10, dt);
      } else if (throttle !== 0) {
        v.speed = THREE.MathUtils.clamp(v.speed + throttle * accel * dt, -maxSpd * 0.45, maxSpd);
      } else {
        v.speed = THREE.MathUtils.damp(v.speed, 0, 3.2, dt);
      }

      if (Math.abs(v.speed) > 0.6 && steer !== 0) {
        const turnDir = v.speed >= 0 ? 1 : -1;
        const turnRate = (v.kind === 'moto' ? 2.55 : 2.05) * Math.min(1, Math.abs(v.speed) / 8);
        v.yaw += steer * turnDir * turnRate * dt;
      }

      const vx = Math.sin(v.yaw) * v.speed;
      const vz = Math.cos(v.yaw) * v.speed;
      let nx = THREE.MathUtils.clamp(v.x + vx * dt, -2030, 2030);
      let nz = THREE.MathUtils.clamp(v.z + vz * dt, -2030, 2030);
      const col = this.collideWalls(nx, v.y + 0.5, nz);
      if (Math.hypot(col.x - nx, col.z - nz) > 0.25) {
        v.speed *= -0.3;
      }
      v.x = col.x;
      v.z = col.z;
      v.y = groundHeightAt(v.x, v.z);

      const aheadY = groundHeightAt(v.x + Math.sin(v.yaw) * 1.4, v.z + Math.cos(v.yaw) * 1.4);
      const behindY = groundHeightAt(v.x - Math.sin(v.yaw) * 1.4, v.z - Math.cos(v.yaw) * 1.4);
      const pitchSlope = Math.atan2(behindY - aheadY, 2.8);
      const leanRoll = v.kind === 'moto' ? -steer * Math.min(0.32, Math.abs(v.speed) * 0.012) : 0;

      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.set(pitchSlope * 0.65, v.yaw, leanRoll);
      for (const wh of v.wheels) {
        wh.rotation.x += v.speed * dt * 2.2;
      }

      // High-speed vehicle ram damage to enemy bots
      if (Math.abs(v.speed) > 13) {
        for (const bot of this.bots) {
          if (!bot.alive || bot.isAlly) continue;
          if (Math.hypot(bot.x - v.x, bot.z - v.z) < 2.35 && Math.abs(bot.y - v.y) < 2.4) {
            this.damageBot(bot, Math.round(Math.abs(v.speed) * 2.4), v.name, false);
            bot.x += Math.sin(v.yaw) * 3.5;
            bot.z += Math.cos(v.yaw) * 3.5;
          }
        }
      }

      this.ghostGlooGroup.visible = false;
      this.playerPos.set(v.x, v.y + (v.kind === 'car' ? 0.42 : 0.48), v.z);
      this.playerVel.set(vx, 0, vz);
      this.charYaw = v.yaw;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.set(0, v.yaw, leanRoll);

      if (this.vehicleEnterTimer > 0) {
        animateCharacterRig(
          this.playerRig,
          t,
          v.kind === 'car' ? 'enter_car' : 'enter_moto',
          undefined,
          1 - this.vehicleEnterTimer / 0.42,
          dt,
          false
        );
      } else {
        animateCharacterRig(this.playerRig, t, v.kind === 'car' ? 'drive_car' : 'drive_moto', undefined, 0, dt, false);
      }
      return;
    }

    // Phase 3: Free Fire Ground Movement (Omnidirectional Locomotion, Weapon Weight, Slide-Jump, Snappy Inertia)
    if (this.combatFaceTimer > 0) this.combatFaceTimer = Math.max(0, this.combatFaceTimer - dt);
    if (this.slideJumpBoost > 0) this.slideJumpBoost = Math.max(0, this.slideJumpBoost - dt);
    if (this.slideTimer > 0) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) {
        this.slideTimer = 0;
        this.isSliding = false;
      }
    }

    const crouchHeld = !!this.keys[kb.crouch];
    this.isCrouching = !this.isSliding && crouchHeld && this.onGround;
    const activeWeaponType = this.slots[this.activeSlot]?.weapon.type || 'fist';
    const weaponWeightMult =
      this.buildMode
        ? 1.06
        : activeWeaponType === 'fist'
        ? 1.16
        : activeWeaponType === 'smg' || activeWeaponType === 'grenade'
        ? 1.04
        : activeWeaponType === 'sniper'
        ? 0.94
        : activeWeaponType === 'rpg'
        ? 0.88
        : 1.0;

    const isSprinting =
      (this.settings.autoSprint || !!this.keys[kb.sprint]) &&
      len > 0 &&
      moveF >= 0 &&
      !this.isAiming &&
      !this.isCrouching &&
      !this.isSliding;
    this.isSprinting = isSprinting;

    let targetSpeed = 0;
    let moveX = dirX;
    let moveZ = dirZ;
    if (this.isSliding) {
      targetSpeed = (13.2 + 8.2 * (this.slideTimer / 0.85)) * weaponWeightMult;
      moveX = this.slideDirX;
      moveZ = this.slideDirZ;
    } else if (this.slideJumpBoost > 0 && !this.onGround) {
      targetSpeed = 14.2 * weaponWeightMult;
      moveX = len > 0 ? dirX * 0.45 + this.slideDirX * 0.55 : this.slideDirX;
      moveZ = len > 0 ? dirZ * 0.45 + this.slideDirZ * 0.55 : this.slideDirZ;
      const ml = Math.hypot(moveX, moveZ) || 1;
      moveX /= ml;
      moveZ /= ml;
    } else if (this.isCrouching) {
      targetSpeed = len > 0 ? 5.1 : 0;
    } else if (this.isAiming) {
      targetSpeed = len > 0 ? 5.9 : 0;
    } else if (len > 0) {
      targetSpeed = (isSprinting ? 12.2 : 8.8) * weaponWeightMult;
    }

    const powerSpeedMult =
      (this.activePowerEffect === 'speed_overdrive' && this.powerActiveTimer > 0 ? this.activePowerValue : 1) *
      (this.adminSpeedBoostTimer > 0 ? 2.2 : 1);
    const desiredVx = moveX * targetSpeed * powerSpeedMult;
    const desiredVz = moveZ * targetSpeed * powerSpeedMult;
    const accelLambda = this.isSliding ? 26 : this.onGround ? (len > 0 ? 20 : 18) : 9.5;
    const velBlend = 1 - Math.exp(-accelLambda * dt);
    this.playerVel.x = THREE.MathUtils.lerp(this.playerVel.x, desiredVx, velBlend);
    this.playerVel.z = THREE.MathUtils.lerp(this.playerVel.z, desiredVz, velBlend);

    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x + this.playerVel.x * dt, -2050, 2050);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z + this.playerVel.z * dt, -2050, 2050);

    const collided = this.collideWalls(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    this.playerPos.x = collided.x;
    this.playerPos.z = collided.z;

    const wasOnGround = this.onGround;
    const powerGravityMult =
      (this.activePowerEffect === 'gravity_leap' && this.powerActiveTimer > 0 ? 0.52 : 1) *
      (this.adminGravityTimer > 0 ? 0.42 : 1);
    this.playerVel.y -= 26 * powerGravityMult * dt;
    this.playerPos.y += this.playerVel.y * dt;

    const floorY = this.getWalkableFloorHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.playerVel.y = 0;
      this.onGround = true;
      this.slideJumpBoost = 0;
      if (!wasOnGround) {
        soundEngine.playLandImpact(this.getCurrentSurface());
      }
    } else {
      this.onGround = false;
    }

    const horizSpeedNow = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.onGround && !this.isSliding && horizSpeedNow > 1.2) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        soundEngine.playFootstep(this.getCurrentSurface(), isSprinting);
        this.stepTimer = isSprinting ? 0.27 : this.isCrouching ? 0.50 : 0.38;
      }
    } else {
      this.stepTimer = 0.08;
    }

    // Free Fire Character Facing: rotate toward movement direction when running freely, snap to aim during combat/ADS/build!
    const building = this.buildMode && this.mode.allowBuild;
    let targetCharYaw = this.playerYaw + Math.PI;
    if (
      !this.isAiming &&
      !building &&
      this.combatFaceTimer <= 0 &&
      this.swingTimer <= 0 &&
      !this.isCrouching &&
      horizSpeedNow > 1.4
    ) {
      targetCharYaw = Math.atan2(this.playerVel.x, this.playerVel.z);
    }
    const angleDiff = Math.atan2(Math.sin(targetCharYaw - this.charYaw), Math.cos(targetCharYaw - this.charYaw));
    const turnSpeed = this.isAiming || this.combatFaceTimer > 0 || building ? 26 : 15;
    this.charYaw += angleDiff * (1 - Math.exp(-turnSpeed * dt));

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.charYaw;

    // Character animation (Free Fire sprint / open chest / flag / slide / jump / crouch)
    if (this.chestAnimTimer > 0) {
      animateCharacterRig(this.playerRig, t, 'open_chest', undefined, 1 - this.chestAnimTimer / 0.65, dt, false);
    } else if (this.swingTimer > 0) {
      animateCharacterRig(this.playerRig, t, 'swing', undefined, 1 - this.swingTimer / 0.35, dt, building);
    } else if (this.emoteTimer > 0) {
      const em = EMOTES.find((e) => e.id === this.loadout.emoteId) || EMOTES[0];
      const emPhase = em.animId === 'flag_booyah' ? Math.min(1, Math.max(0, 1 - this.emoteTimer / 2.8)) : 0;
      animateCharacterRig(this.playerRig, t, 'emote', em.animId, emPhase, dt, false);
    } else if (this.isSliding) {
      animateCharacterRig(this.playerRig, t, 'slide', undefined, 0, dt, building);
    } else if (!this.onGround) {
      animateCharacterRig(this.playerRig, t, 'jump', undefined, 0, dt, building);
    } else if (this.isCrouching) {
      animateCharacterRig(this.playerRig, len > 0 ? t : 0, 'crouch', undefined, 0, dt, building);
    } else if (this.isAiming && !building) {
      animateCharacterRig(this.playerRig, t, 'aim', undefined, 0, dt, false);
    } else if (isSprinting && horizSpeedNow > 2.5) {
      animateCharacterRig(this.playerRig, t * weaponWeightMult, 'sprint', undefined, 0, dt, building);
    } else if (horizSpeedNow > 0.9) {
      animateCharacterRig(this.playerRig, t, 'run', undefined, 0, dt, building);
    } else {
      animateCharacterRig(this.playerRig, t, 'idle', undefined, 0, dt, building);
    }

    // Auto pickup loot (respects brief pop-out delay so chest drops are visible on the ground)
    if (this.settings.autoPickup) {
      for (let i = this.lootDrops.length - 1; i >= 0; i--) {
        const l = this.lootDrops[i];
        if (
          l.pickupDelay <= 0 &&
          Math.hypot(l.x - this.playerPos.x, l.z - this.playerPos.z) < 2.2 &&
          Math.abs(l.y - this.playerPos.y) < 2.6
        ) {
          const hasEmpty = this.slots.some((s, idx) => idx > 0 && s === null);
          const hasSame = this.slots.some((s) => s && s.weapon.id === l.weapon.id);
          if (hasEmpty || hasSame) {
            this.giveWeaponToPlayer(l.weapon, l.ammo);
            this.disposeLootDrop(l);
            this.lootDrops.splice(i, 1);
            soundEngine.playUiClick();
          }
        }
      }
    }

    // Launch Pads check
    if (this.launchPadCooldown <= 0) {
      for (const pad of this.launchPads) {
        if (Math.hypot(pad.x - this.playerPos.x, pad.z - this.playerPos.z) < 2.1 && Math.abs(pad.y - this.playerPos.y) < 1.8) {
          this.phase = 'gliding';
          this.onGround = false;
          this.isSliding = false;
          this.buildMode = false;
          this.playerVel.y = 32;
          this.playerPos.y += 1.5;
          this.launchPadCooldown = 1.4;
          soundEngine.playLaunchPad();
          this.showCraftBanner('Plataforma de Lançamento!', 2.0);
          this.syncPlayerHandVisual();
          return;
        }
      }
    }

    // Lit Campfire healing
    for (const cf of this.campfires) {
      if (!cf.lit) continue;
      cf.timer -= dt;
      if (cf.timer <= 0) {
        cf.lit = false;
        cf.flame.visible = false;
      } else if (Math.hypot(cf.x - this.playerPos.x, cf.z - this.playerPos.z) < 5.5 && this.hp < 100) {
        this.hp = Math.min(100, this.hp + 6 * dt);
      }
    }

    // Update & auto-collect nearby Voxel Resource Nodes
    for (const node of this.voxelNodes) {
      if (node.collected) {
        node.respawnTimer -= dt;
        if (node.respawnTimer <= 0) {
          node.collected = false;
          node.hp = node.maxHp;
          node.mesh.visible = true;
        }
      } else {
        const dNode = Math.hypot(node.x - this.playerPos.x, node.z - this.playerPos.z);
        if (dNode < 65) {
          const cube = node.mesh.children[0];
          if (cube) {
            cube.rotation.y += dt * 1.45;
            cube.position.y = 0.95 + Math.sin(t * 2.8 + node.x) * 0.14;
          }
        }
        if (dNode < 2.1 && Math.abs(node.y - this.playerPos.y) < 2.6) {
          node.collected = true;
          node.mesh.visible = false;
          node.respawnTimer = 24;
          this.voxelMats[node.kind] += 3;
          soundEngine.playUiClick();
          this.showCraftBanner(`+3 ${VOXEL_MAT_INFO[node.kind].name} coletado!`, 1.8);
        }
      }
    }

    // Update Hologram Curved Minecraft Ice Gloo Wall Preview
    if (this.buildMode && this.mode.allowBuild) {
      const anchor = computeCurvedGlooAnchor(
        this.playerPos.x,
        this.playerPos.y,
        this.playerPos.z,
        this.playerYaw,
        groundHeightAt
      );
      const gMat =
        this.mats[this.activeMaterial] >= 10
          ? this.glooMaterials.ghostValid
          : this.glooMaterials.ghostInvalid;
      this.ghostGlooGroup.visible = true;
      this.ghostGlooGroup.position.set(anchor.centerX, anchor.centerY, anchor.centerZ);
      this.ghostGlooGroup.rotation.y = anchor.rotY;
      setGlooGhostMaterial(this.ghostGlooGroup, gMat);
    } else {
      this.ghostGlooGroup.visible = false;
    }
  }

  private updateBots(dt: number, t: number) {
    for (const bot of this.bots) {
      if (!bot.alive) continue;

      // Storm damage to bots
      const dStorm = Math.hypot(bot.x - this.stormCenter.x, bot.z - this.stormCenter.y);
      if (dStorm > this.stormRadius) {
        bot.hp -= 5 * dt;
        if (bot.hp <= 0) {
          bot.alive = false;
          bot.rig.root.visible = false;
          this.pushKillFeed('Tempestade', bot.name, 'Tempestade', false, false);
          this.checkWinCondition();
          continue;
        }
      }

      if ((bot.frozenTimer || 0) > 0) {
        bot.frozenTimer = Math.max(0, (bot.frozenTimer || 0) - dt);
        animateCharacterRig(bot.rig, t, 'idle', undefined, 0, dt);
        continue;
      }

      bot.aiTimer -= dt;
      bot.fireCooldown -= dt;

      // Target nearest enemy (player or opposing bot)
      let targetPos: { x: number; y: number; z: number; isPlayer: boolean; botRef?: BotActor } | null = null;
      let bestDist = 48;

      if (!bot.isAlly && this.phase === 'ground' && this.hp > 0) {
        const dp = Math.hypot(this.playerPos.x - bot.x, this.playerPos.z - bot.z);
        if (dp < bestDist) {
          bestDist = dp;
          targetPos = { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z, isPlayer: true };
        }
      }

      for (const other of this.bots) {
        if (!other.alive || other === bot || other.isAlly === bot.isAlly) continue;
        const db = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (db < bestDist) {
          bestDist = db;
          targetPos = { x: other.x, y: other.y, z: other.z, isPlayer: false, botRef: other };
        }
      }

      if (targetPos && bestDist < 44) {
        bot.yaw = Math.atan2(targetPos.x - bot.x, targetPos.z - bot.z);
        // Strafe while shooting
        const strafe = Math.sin(t * 2.1 + bot.x) * 3.8;
        bot.x += Math.cos(bot.yaw) * strafe * dt;
        bot.z -= Math.sin(bot.yaw) * strafe * dt;

        animateCharacterRig(bot.rig, t, 'aim', undefined, 0, dt);
        if (bot.fireCooldown <= 0) {
          bot.fireCooldown = bot.weapon.type === 'shotgun' ? 1.35 : 0.42 + Math.random() * 0.35;
          triggerRigShoot(bot.rig, bot.weapon.type === 'shotgun' ? 0.92 : 0.65);
          this.botShootAt(bot, targetPos);
        }
      } else {
        // Move toward storm safe zone or wander
        if (bot.aiTimer <= 0) {
          bot.aiTimer = 2.5 + Math.random() * 2.5;
          if (dStorm > this.stormRadius * 0.75) {
            bot.targetX = this.stormCenter.x + (Math.random() - 0.5) * 260;
            bot.targetZ = this.stormCenter.y + (Math.random() - 0.5) * 260;
          } else {
            bot.targetX = THREE.MathUtils.clamp(bot.x + (Math.random() - 0.5) * 220, -1750, 1750);
            bot.targetZ = THREE.MathUtils.clamp(bot.z + (Math.random() - 0.5) * 220, -1750, 1750);
          }
        }
        const dx = bot.targetX - bot.x;
        const dz = bot.targetZ - bot.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.2) {
          bot.yaw = Math.atan2(dx, dz);
          bot.x += (dx / d) * 5.6 * dt;
          bot.z += (dz / d) * 5.6 * dt;
          animateCharacterRig(bot.rig, t, 'run', undefined, 0, dt);
        } else {
          animateCharacterRig(bot.rig, t, 'idle', undefined, 0, dt);
        }
      }

      const prevX = bot.x;
      const prevZ = bot.z;
      const c = this.collideWalls(bot.x, bot.y, bot.z);
      bot.x = c.x;
      bot.z = c.z;
      // Steer sideways along alleys if a house blocked the bot's path
      if (Math.hypot(c.x - prevX, c.z - prevZ) > 0.08) {
        const sideAng = bot.yaw + (bot.id.charCodeAt(bot.id.length - 1) % 2 === 0 ? Math.PI / 2 : -Math.PI / 2);
        bot.targetX = THREE.MathUtils.clamp(bot.x + Math.sin(sideAng) * 32, -1750, 1750);
        bot.targetZ = THREE.MathUtils.clamp(bot.z + Math.cos(sideAng) * 32, -1750, 1750);
        bot.aiTimer = 1.6;
      }
      bot.y = groundHeightAt(bot.x, bot.z);
      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.rig.root.rotation.y = bot.yaw;
    }
  }

  private botShootAt(
    bot: BotActor,
    target: { x: number; y: number; z: number; isPlayer: boolean; botRef?: BotActor }
  ) {
    const start = _v1.set(bot.x, bot.y + 1.4, bot.z);
    const end = _v2.set(
      target.x + (Math.random() - 0.5) * 1.4,
      target.y + 1.2 + (Math.random() - 0.5) * 0.8,
      target.z + (Math.random() - 0.5) * 1.4
    );

    // Check if blocked by a house, building, mansion, or player-built wall
    _rayDir.copy(end).sub(start);
    const dist = _rayDir.length();
    _rayDir.normalize();

    const bldgHit = this.raycastBuildings(start, _rayDir, dist);
    if (bldgHit !== null) {
      const hitPt = start.clone().addScaledVector(_rayDir, bldgHit);
      this.spawnTracer(start, hitPt, '#FB7185');
      return;
    }

    if (this.playerBuilds.length > 0 || this.craftedStructures.length > 0) {
      this.raycaster.set(start, _rayDir);
      this.raycaster.far = dist;
      const meshes = this.playerBuilds.map((b) => b.mesh);
      const craftedMeshes: THREE.Mesh[] = [];
      const craftedOwners: number[] = [];
      this.craftedStructures.forEach((st, idx) => {
        for (const m of st.hitMeshes) {
          craftedMeshes.push(m);
          craftedOwners.push(idx);
        }
      });
      const allBlockers = [...meshes, ...craftedMeshes];
      const hits = this.raycaster.intersectObjects(allBlockers, true);
      if (hits.length > 0) {
        this.spawnTracer(start, hits[0].point, '#FB7185');
        const hitObj = hits[0].object as THREE.Mesh;
        const idx = this.resolveBuildIndex(hitObj);
        if (idx >= 0) {
          const b = this.playerBuilds[idx];
          b.hp -= 18;
          if (b.hp <= 0) {
            soundEngine.playGlooShatter();
            this.scene.remove(b.mesh);
            this.playerBuilds.splice(idx, 1);
          }
        } else {
          const cIdx = craftedMeshes.indexOf(hitObj);
          if (cIdx >= 0) {
            const stIdx = craftedOwners[cIdx];
            const st = this.craftedStructures[stIdx];
            st.hp -= 18;
            if (st.hp <= 0) {
              soundEngine.playStructureDestroy(st.primaryMat, !st.blueprintId.startsWith('voxel_'));
              this.scene.remove(st.group);
              this.craftedStructures.splice(stIdx, 1);
            }
          }
        }
        return;
      }
    }

    this.spawnTracer(start, end, bot.isAlly ? '#38BDF8' : '#FB7185');

    // Accuracy roll
    const hitChance = Math.max(0.18, 0.52 - dist * 0.008);
    if (Math.random() > hitChance) return;

    const dmg = Math.round(bot.weapon.damage * 0.48);
    if (target.isPlayer) {
      this.damagePlayer(dmg, bot.name, bot.weapon.name, { x: bot.x, z: bot.z });
    } else if (target.botRef) {
      const victim = target.botRef;
      victim.hp -= dmg;
      if (victim.hp <= 0) {
        victim.alive = false;
        victim.rig.root.visible = false;
        this.pushKillFeed(bot.name, victim.name, bot.weapon.name, false, false);
        this.checkWinCondition();
      }
    }
  }

  private damagePlayer(
    dmg: number,
    attackerName: string,
    weaponName: string,
    attackerPos?: { x: number; z: number }
  ) {
    if (this.hp <= 0 || this.matchEnded || this.adminGodTimer > 0) return;
    let rem = dmg;
    if (this.shield > 0) {
      const abs = Math.min(this.shield, rem);
      this.shield -= abs;
      rem -= abs;
    }
    if (rem > 0) {
      this.hp = Math.max(0, this.hp - rem);
    }
    this.damageFlashAt = performance.now();
    if (attackerPos) {
      const dx = attackerPos.x - this.playerPos.x;
      const dz = attackerPos.z - this.playerPos.z;
      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      const rightX = Math.cos(this.playerYaw);
      const rightZ = -Math.sin(this.playerYaw);
      this.damageAngleRad = Math.atan2(dx * rightX + dz * rightZ, dx * fwdX + dz * fwdZ);
    } else {
      this.damageAngleRad = null;
    }

    if (this.hp <= 0) {
      const placement = this.getAliveCount() + 1;
      const displayMe = this.settings.anonymousMode ? 'Jogador Anônimo' : this.playerName;
      this.pushKillFeed(attackerName, displayMe, weaponName, false, true);
      this.endMatch(placement, attackerName);
      return;
    }
    this.emitHud(true);
  }

  private updateStorm(dt: number) {
    this.stormTimer -= dt;
    if (!this.stormShrinking) {
      if (this.stormTimer <= 0) {
        this.stormShrinking = true;
        this.stormTimer = 25;
        this.stormPhaseDuration = 25;
      }
    } else {
      const shrinkSpeed = (this.stormRadius - this.nextStormRadius) / Math.max(1, this.stormTimer);
      this.stormRadius = Math.max(this.nextStormRadius, this.stormRadius - shrinkSpeed * dt);
      this.stormCenter.lerp(this.nextStormCenter, dt * 0.15);
      this.updateStormVisual();

      if (this.stormTimer <= 0 || this.stormRadius <= this.nextStormRadius + 0.5) {
        this.stormShrinking = false;
        this.stormPhase++;
        this.stormTimer = 25;
        this.stormPhaseDuration = 25;
        this.nextStormRadius = Math.max(95, this.stormRadius * 0.58);
        this.nextStormCenter.set(
          THREE.MathUtils.clamp(this.stormCenter.x + (Math.random() - 0.5) * 240, -1200, 1200),
          THREE.MathUtils.clamp(this.stormCenter.y + (Math.random() - 0.5) * 240, -1200, 1200)
        );
      }
    }

    // Player Storm Damage
    if (this.stormFlashCooldown > 0) this.stormFlashCooldown -= dt;
    if (this.phase === 'ground' && this.hp > 0 && this.adminGodTimer <= 0) {
      const d = Math.hypot(this.playerPos.x - this.stormCenter.x, this.playerPos.z - this.stormCenter.y);
      if (d > this.stormRadius) {
        this.hp = Math.max(0, this.hp - (1.8 + this.stormPhase) * dt);
        if (this.stormFlashCooldown <= 0) {
          this.stormFlashCooldown = 1.2;
          this.damageFlashAt = performance.now();
          this.damageAngleRad = null;
        }
        if (this.hp <= 0) {
          this.endMatch(this.getAliveCount() + 1, 'Tempestade');
        }
      }
    }
  }

  private updateEffects(dt: number, t: number) {
    if (this.waterTexSet) {
      this.waterTexSet.map.offset.x = (t * 0.014) % 1;
      this.waterTexSet.map.offset.y = (t * 0.009) % 1;
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) {
        this.scene.remove(this.tracers[i].mesh);
        this.tracers[i].mesh.geometry.dispose();
        (this.tracers[i].mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Animate opening chest lids
    for (const c of this.chests) {
      if (c.opened && c.openAnim < 1 && c.lid) {
        c.openAnim = Math.min(1, c.openAnim + dt * 4.2);
        const ease = 1 - Math.pow(1 - c.openAnim, 3);
        c.lid.rotation.x = -1.18 * ease;
      }
    }

    // Parabolic pop-out arc + gentle spin & hover for rarity ground loot drops
    for (const l of this.lootDrops) {
      if (l.pickupDelay > 0) l.pickupDelay = Math.max(0, l.pickupDelay - dt);
      if (l.popProgress < 1) {
        l.popProgress = Math.min(1, l.popProgress + dt * 2.4);
        const p = l.popProgress;
        const arcY = Math.sin(p * Math.PI) * 1.35;
        l.mesh.position.set(
          THREE.MathUtils.lerp(l.startX, l.x, p),
          THREE.MathUtils.lerp(l.startY, l.y, p) + arcY,
          THREE.MathUtils.lerp(l.startZ, l.z, p)
        );
      } else {
        l.mesh.position.set(l.x, l.y, l.z);
      }
      l.itemMesh.rotation.y = t * 2.1 + l.x;
      l.itemMesh.position.y = 0.52 + Math.sin(t * 2.8 + l.z) * 0.08;
    }

    // Loot Llama bobbing
    for (const llama of this.lootLlamas) {
      if (!llama.opened) {
        llama.mesh.position.y = llama.y + Math.sin(t * 2.2 + llama.x) * 0.14;
      }
    }

    // Launch Pad pulse & Reboot Van cooldowns
    for (const pad of this.launchPads) {
      pad.mesh.rotation.y = t * 0.8;
    }
    for (const rv of this.rebootVans) {
      if (rv.cooldown > 0) rv.cooldown = Math.max(0, rv.cooldown - dt);
      rv.beacon.visible = rv.cooldown <= 0 && this.bots.some((b) => b.isAlly && !b.alive);
    }

    // Campfire flame flicker
    for (const cf of this.campfires) {
      if (cf.lit) {
        cf.flame.scale.set(1 + Math.sin(t * 14) * 0.14, 1 + Math.cos(t * 11) * 0.22, 1);
      }
    }

    // Supply Drop spawn & descent
    this.supplyDropTimer -= dt;
    if (this.supplyDropTimer <= 0) {
      this.supplyDropTimer = 42;
      this.spawnSupplyDrop();
    }
    if (this.supplyDrop && !this.supplyDrop.opened && !this.supplyDrop.landed) {
      this.supplyDrop.y = Math.max(this.supplyDrop.targetY, this.supplyDrop.y - 7.5 * dt);
      this.supplyDrop.mesh.position.y = this.supplyDrop.y;
      if (this.supplyDrop.y <= this.supplyDrop.targetY + 0.05) {
        this.supplyDrop.landed = true;
        this.supplyDrop.balloon.visible = false;
      }
    }

    // Active RPG / Grenade projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.kind === 'grenade') {
        p.vy -= 22 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      const gY = groundHeightAt(p.x, p.z);
      let detonate = p.life <= 0;

      if (p.kind === 'grenade' && p.y <= gY + 0.22) {
        p.y = gY + 0.22;
        p.vy = Math.abs(p.vy) * 0.45;
        p.vx *= 0.65;
        p.vz *= 0.65;
      } else if (p.kind === 'rpg' && p.y <= gY + 0.15) {
        detonate = true;
      }

      if (!detonate) {
        if (this.buildingGrid.hitTestPoint(p.x, p.y, p.z)) {
          if (p.kind === 'rpg') {
            detonate = true;
          } else {
            p.vx *= -0.45;
            p.vz *= -0.45;
            p.vy = Math.max(2, Math.abs(p.vy) * 0.35);
          }
        }
      }

      if (p.kind === 'rpg' && !detonate) {
        for (const bot of this.bots) {
          if (bot.alive && !bot.isAlly && Math.hypot(bot.x - p.x, bot.z - p.z) < 1.6 && Math.abs(bot.y + 1.0 - p.y) < 1.6) {
            detonate = true;
            break;
          }
        }
      }

      if (detonate) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
        this.triggerExplosion(p.x, p.y, p.z, p.radius, p.damage, p.kind === 'rpg' ? 'Lança-Foguetes RPG' : 'Granada');
      }
    }

    // Explosion VFX fade
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life -= dt;
      const frac = Math.max(0, ex.life / ex.maxLife);
      (ex.mesh.material as THREE.MeshBasicMaterial).opacity = frac * 0.85;
      ex.mesh.scale.addScalar(dt * 18);
      if (ex.life <= 0) {
        this.scene.remove(ex.mesh);
        ex.mesh.geometry.dispose();
        (ex.mesh.material as THREE.Material).dispose();
        this.explosions.splice(i, 1);
      }
    }

    for (let i = this.powerRings.length - 1; i >= 0; i--) {
      const pr = this.powerRings[i];
      pr.life -= dt;
      const frac = Math.max(0, pr.life / pr.maxLife);
      (pr.mesh.material as THREE.MeshBasicMaterial).opacity = frac * 0.88;
      pr.mesh.scale.addScalar(dt * pr.expandSpeed);
      if (pr.life <= 0) {
        this.scene.remove(pr.mesh);
        pr.mesh.geometry.dispose();
        (pr.mesh.material as THREE.Material).dispose();
        this.powerRings.splice(i, 1);
      }
    }

    // Admin Event: Weather Reset
    if (this.adminWeatherTimer > 0) {
      this.adminWeatherTimer -= dt;
      if (this.adminWeatherTimer <= 0) {
        this.adminWeatherTimer = 0;
        this.scene.background = new THREE.Color('#6EC1F8');
        this.scene.fog = new THREE.FogExp2('#88CCF8', 0.00038);
        this.sunLight.color.set('#FFFBEB');
        this.sunLight.intensity = 1.65;
        this.hemiLight.intensity = 0.85;
      }
    }

    // Admin Event: Meteor Shower
    if (this.adminMeteorTimer > 0) {
      this.adminMeteorTimer = Math.max(0, this.adminMeteorTimer - dt);
      this.adminMeteorSpawnCd -= dt;
      if (this.adminMeteorSpawnCd <= 0) {
        this.adminMeteorSpawnCd = 0.42;
        const ang = Math.random() * Math.PI * 2;
        const dist = 10 + Math.random() * 34;
        const mx = THREE.MathUtils.clamp(this.playerPos.x + Math.cos(ang) * dist, -1990, 1990);
        const mz = THREE.MathUtils.clamp(this.playerPos.z + Math.sin(ang) * dist, -1990, 1990);
        const mMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.95, 10, 8),
          new THREE.MeshBasicMaterial({ color: '#F97316' })
        );
        mMesh.position.set(mx + 10, this.playerPos.y + 42, mz + 6);
        this.scene.add(mMesh);
        this.adminMeteors.push({
          mesh: mMesh,
          x: mx + 10,
          y: this.playerPos.y + 42,
          z: mz + 6,
          vx: -6,
          vy: -28,
          vz: -3.5,
        });
      }
    }
    for (let i = this.adminMeteors.length - 1; i >= 0; i--) {
      const m = this.adminMeteors[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      m.mesh.position.set(m.x, m.y, m.z);
      const gy = groundHeightAt(m.x, m.z);
      if (m.y <= gy + 0.5) {
        this.scene.remove(m.mesh);
        m.mesh.geometry.dispose();
        (m.mesh.material as THREE.Material).dispose();
        this.adminMeteors.splice(i, 1);
        this.triggerExplosion(m.x, gy + 0.4, m.z, 8.0, 48, 'Meteoro Admin');
      }
    }

    // Admin Event: Lightning Storm
    if (this.adminLightningTimer > 0) {
      this.adminLightningTimer = Math.max(0, this.adminLightningTimer - dt);
      this.adminLightningCd -= dt;
      if (this.adminLightningCd <= 0) {
        this.adminLightningCd = 1.05;
        const nearEnemy = this.bots.find(
          (b) => b.alive && !b.isAlly && Math.hypot(b.x - this.playerPos.x, b.z - this.playerPos.z) < 75
        );
        const lx = nearEnemy ? nearEnemy.x : this.playerPos.x + (Math.random() - 0.5) * 40;
        const lz = nearEnemy ? nearEnemy.z : this.playerPos.z + (Math.random() - 0.5) * 40;
        const ly = groundHeightAt(lx, lz);
        const bolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.42, 46, 8),
          new THREE.MeshBasicMaterial({ color: '#7DD3FC', transparent: true, opacity: 0.92 })
        );
        bolt.position.set(lx, ly + 23, lz);
        this.scene.add(bolt);
        this.adminLightningBolts.push({ mesh: bolt, life: 0.26 });
        this.spawnPowerRing('#38BDF8', 5.5, 0.45, lx, ly + 0.2, lz);
        soundEngine.playExplosion();
        if (nearEnemy) {
          this.damageBot(nearEnemy, 42, 'Raio Admin', false);
        }
      }
    }
    for (let i = this.adminLightningBolts.length - 1; i >= 0; i--) {
      const b = this.adminLightningBolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.adminLightningBolts.splice(i, 1);
      }
    }
  }

  private getActiveScopeLevel(): 'none' | 'red_dot' | '2x' | '4x' | '8x' {
    if (!this.isAiming || this.buildMode || this.phase !== 'ground' || this.activeVehicle) return 'none';
    const wType = this.slots[this.activeSlot]?.weapon.type;
    if (wType === 'sniper') return '8x';
    if (wType === 'ar') return '4x';
    if (wType === 'smg' || wType === 'darts') return '2x';
    return 'red_dot';
  }

  private updateAimAssistAndReticle(dt: number) {
    this.crosshairBloom = THREE.MathUtils.damp(this.crosshairBloom, 0, 9.0, dt);

    if (this.phase !== 'ground' || this.activeVehicle || this.buildMode) {
      if (this.aimTargetLocked || this.aimTargetHead) {
        this.aimTargetLocked = false;
        this.aimTargetHead = false;
        this.emitHud(true);
      }
      return;
    }

    const activeWeapon = this.slots[this.activeSlot]?.weapon;
    const maxCheckDist = Math.max(85, activeWeapon?.range || 160);

    _rayOrigin.copy(this.camera.position);
    this.camera.getWorldDirection(_rayDir);

    let locked = false;
    let lockedHead = false;
    let bestTargetDist = maxCheckDist;

    let assistBot: BotActor | null = null;
    let bestAssistDot = 0.9955; // ~5.4 degrees reticle cone

    for (const bot of this.bots) {
      if (!bot.alive || bot.isAlly) continue;

      // 1. Direct reticle intersection check (Turns crosshair RED like Free Fire!)
      _v1.set(bot.x, bot.y + 1.15, bot.z);
      _v2.copy(_v1).sub(_rayOrigin);
      const t = _v2.dot(_rayDir);
      if (t >= 1.5 && t <= bestTargetDist) {
        const closest = _v1.copy(_rayOrigin).addScaledVector(_rayDir, t);
        const horiz = Math.hypot(closest.x - bot.x, closest.z - bot.z);
        const dy = closest.y - bot.y;
        if (horiz < 0.72 && dy >= -0.05 && dy <= 2.15) {
          const wallDist = this.raycastBuildings(_rayOrigin, _rayDir, t);
          if (wallDist === null || wallDist >= t - 0.25) {
            bestTargetDist = t;
            locked = true;
            lockedHead = dy >= 1.4;
          }
        }
      }

      // 2. Mira Padrão / Precisa ao Mirar subtle magnet toward chest (leaving headshot drag free!)
      _v1.set(bot.x, bot.y + 1.24, bot.z);
      _v2.copy(_v1).sub(_rayOrigin);
      const dist = _v2.length();
      if (dist > 2.5 && dist < Math.min(135, maxCheckDist)) {
        _v2.divideScalar(dist);
        const dot = _v2.dot(_rayDir);
        if (dot > bestAssistDot) {
          const wallDist = this.raycastBuildings(_rayOrigin, _v2, dist);
          if (wallDist === null || wallDist >= dist - 0.35) {
            bestAssistDot = dot;
            assistBot = bot;
          }
        }
      }
    }

    const aimMode = this.settings.aimMode || 'padrao';
    const allowAssist =
      aimMode === 'padrao'
        ? this.isAiming || this.isMouseDown
        : aimMode === 'precisa'
        ? this.isAiming
        : false;

    if (allowAssist && !locked && assistBot && this.isPointerLocked) {
      const dx = assistBot.x - this.playerPos.x;
      const dz = assistBot.z - this.playerPos.z;
      const targetYaw = Math.atan2(-dx, -dz);
      const diffYaw = Math.atan2(Math.sin(targetYaw - this.playerYaw), Math.cos(targetYaw - this.playerYaw));
      const snapSpeed = this.isAiming ? 7.5 : 4.2;
      const step = 1 - Math.exp(-snapSpeed * dt);
      this.playerYaw += diffYaw * step;

      const horizDist = Math.max(1, Math.hypot(dx, dz));
      const desiredPitch = -Math.atan2(assistBot.y + 1.24 - (this.playerPos.y + 1.72 + this.camHeightOffset), horizDist);
      const clampedDesired = THREE.MathUtils.clamp(desiredPitch, -0.85, 1.05);
      this.playerPitch = THREE.MathUtils.lerp(this.playerPitch, clampedDesired, step * 0.85);
    }

    if (locked !== this.aimTargetLocked || lockedHead !== this.aimTargetHead) {
      this.aimTargetLocked = locked;
      this.aimTargetHead = lockedHead;
      this.emitHud(true);
    }
  }

  private updateCamera(dt: number) {
    const activeWeaponType = this.slots[this.activeSlot]?.weapon.type || 'fist';
    const isSniperScope = this.isAiming && activeWeaponType === 'sniper' && !this.buildMode && this.phase === 'ground' && !this.activeVehicle;

    if (this.phase === 'ground' && !this.activeVehicle) {
      this.playerRig.root.visible = !isSniperScope;
    }

    const adsFov =
      activeWeaponType === 'sniper'
        ? 22
        : activeWeaponType === 'ar'
        ? Math.max(40, this.settings.fov - 32)
        : activeWeaponType === 'smg' || activeWeaponType === 'darts'
        ? Math.max(46, this.settings.fov - 26)
        : Math.max(52, this.settings.fov - 20);

    const targetFov = this.isAiming && !this.buildMode
      ? adsFov
      : this.isSliding
      ? this.settings.fov + 7
      : this.isSprinting
      ? this.settings.fov + 4
      : this.settings.fov;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, isSniperScope ? 18 : 13, dt);
    this.camera.updateProjectionMatrix();

    if (this.phase === 'bus') {
      const camPos = _v1.set(
        this.busMesh.position.x - Math.sin(this.playerYaw) * 20,
        this.busMesh.position.y + 5.8,
        this.busMesh.position.z - Math.cos(this.playerYaw) * 20
      );
      this.camera.position.lerp(camPos, 1 - Math.exp(-8 * dt));
      this.camera.lookAt(this.busMesh.position);
      return;
    }

    const targetOff = this.isSliding ? -0.78 : this.isCrouching ? -0.5 : 0;
    this.camHeightOffset = THREE.MathUtils.damp(this.camHeightOffset, targetOff, 14, dt);

    // Over-the-shoulder Free Fire 3rd-person camera (transitions cleanly to 8x Sniper Scope!)
    const shoulderDist = isSniperScope
      ? 0.2
      : this.isAiming && !this.buildMode
      ? 2.1
      : this.phase === 'ground'
      ? this.isSprinting
        ? 4.6
        : 4.3
      : 6.2;
    const shoulderRight = isSniperScope ? 0 : this.isAiming && !this.buildMode ? 0.68 : 0.72;
    const camHeight = (isSniperScope ? 1.68 : this.isAiming ? 1.72 : 1.9) + this.camHeightOffset;

    const fwdX = -Math.sin(this.playerYaw) * Math.cos(this.playerPitch);
    const fwdY = -Math.sin(this.playerPitch);
    const fwdZ = -Math.cos(this.playerYaw) * Math.cos(this.playerPitch);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);

    const anchorPos = _rayOrigin.set(
      this.playerPos.x + rightX * (shoulderRight * 0.55),
      this.playerPos.y + camHeight,
      this.playerPos.z + rightZ * (shoulderRight * 0.55)
    );
    const rawDesired = _v1.set(
      this.playerPos.x - fwdX * shoulderDist + rightX * shoulderRight,
      Math.max(groundHeightAt(this.playerPos.x, this.playerPos.z) + 0.6, this.playerPos.y + camHeight - fwdY * shoulderDist),
      this.playerPos.z - fwdZ * shoulderDist + rightZ * shoulderRight
    );

    // Pull camera in smoothly if a house/building wall sits between character and camera
    _rayDir.copy(rawDesired).sub(anchorPos);
    const camDist = _rayDir.length();
    if (camDist > 0.4 && this.phase === 'ground') {
      _rayDir.divideScalar(camDist);
      const wallDist = this.raycastBuildings(anchorPos, _rayDir, camDist);
      if (wallDist !== null && wallDist < camDist) {
        rawDesired.copy(anchorPos).addScaledVector(_rayDir, Math.max(0.75, wallDist - 0.35));
      }
    }

    const lookTarget = _v2.set(
      this.playerPos.x + rightX * shoulderRight + fwdX * 14,
      this.playerPos.y + camHeight + fwdY * 14,
      this.playerPos.z + rightZ * shoulderRight + fwdZ * 14
    );

    this.camera.position.lerp(rawDesired, 1 - Math.exp(-(isSniperScope ? 28 : 18) * dt));
    this.camera.lookAt(lookTarget);
  }

  private getCurrentPoiName(x: number, z: number): string {
    return getBermudaPoiName(x, z);
  }

  private getInteractPrompt(): string | null {
    if (this.phase !== 'ground') return null;
    const key = this.settings.keybinds.interact.replace('Key', '');
    if (this.activeVehicle) {
      return `[${key}] Sair de ${this.activeVehicle.name}`;
    }
    if (
      this.supplyDrop &&
      !this.supplyDrop.opened &&
      this.supplyDrop.landed &&
      Math.hypot(this.supplyDrop.x - this.playerPos.x, this.supplyDrop.z - this.playerPos.z) < 4.8
    ) {
      return `[${key}] Abrir Entrega de Suprimentos`;
    }
    for (const llama of this.lootLlamas) {
      if (!llama.opened && Math.hypot(llama.x - this.playerPos.x, llama.z - this.playerPos.z) < 4.2) {
        return `[${key}] Abrir Lhama de Saque`;
      }
    }
    for (const c of this.chests) {
      if (!c.opened && Math.hypot(c.x - this.playerPos.x, c.z - this.playerPos.z) < 4.4 && Math.abs(c.y - this.playerPos.y) < 3.4) {
        return `[${key}] Abrir Baú de Saque`;
      }
    }
    for (const ab of this.ammoBoxes) {
      if (!ab.opened && Math.hypot(ab.x - this.playerPos.x, ab.z - this.playerPos.z) < 3.6) {
        return `[${key}] Abrir Caixa de Munição`;
      }
    }
    for (const cf of this.campfires) {
      if (!cf.lit && Math.hypot(cf.x - this.playerPos.x, cf.z - this.playerPos.z) < 4.0) {
        return `[${key}] Acender Fogueira`;
      }
    }
    for (const vm of this.vendingMachines) {
      if (!vm.used && Math.hypot(vm.x - this.playerPos.x, vm.z - this.playerPos.z) < 4.2) {
        return `[${key}] Comprar ${vm.weapon.name} (${vm.cost} Ouro)`;
      }
    }
    for (const rv of this.rebootVans) {
      if (rv.cooldown <= 0 && Math.hypot(rv.x - this.playerPos.x, rv.z - this.playerPos.z) < 5.2) {
        const fallen = this.bots.filter((b) => b.isAlly && !b.alive).length;
        if (fallen > 0) return `[${key}] Reiniciar ${fallen} Aliado(s)`;
      }
    }
    for (const l of this.lootDrops) {
      if (Math.hypot(l.x - this.playerPos.x, l.z - this.playerPos.z) < 3.6 && Math.abs(l.y - this.playerPos.y) < 3.0) {
        const rarityLabel = RARITY_COLORS[l.weapon.rarity]?.label || l.weapon.rarity;
        return `[${key}] Pegar ${l.weapon.name} (${rarityLabel})`;
      }
    }
    for (const v of this.vehicles) {
      if (v.hp > 0 && Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z) < 4.6 && Math.abs(v.y - this.playerPos.y) < 3.0) {
        return `[${key}] ${v.kind === 'car' ? 'Dirigir' : 'Pilotar'} ${v.name}`;
      }
    }
    return null;
  }

  private getSoundIndicators(): SoundIndicator[] {
    if (!this.settings.visualizeSfx || this.phase !== 'ground') return [];
    const list: SoundIndicator[] = [];
    for (const bot of this.bots) {
      if (!bot.alive || bot.isAlly) continue;
      const dist = Math.hypot(bot.x - this.playerPos.x, bot.z - this.playerPos.z);
      if (dist < 42) {
        const angleToBot = Math.atan2(bot.x - this.playerPos.x, bot.z - this.playerPos.z);
        const rel = angleToBot - (this.playerYaw + Math.PI);
        list.push({
          id: bot.id,
          angleRad: rel,
          kind: bot.fireCooldown < 0.25 ? 'gunshot' : 'footstep',
          intensity: 1 - dist / 42,
        });
      }
    }
    return list.slice(0, 6);
  }

  private emitHud(force: boolean) {
    if (!force && this.disposed) return;
    this.lastHudEmit = performance.now();
    const dStorm = Math.hypot(this.playerPos.x - this.stormCenter.x, this.playerPos.z - this.stormCenter.y);

    this.onHudUpdate({
      phase: this.phase,
      hp: Math.ceil(this.hp),
      shield: Math.ceil(this.shield),
      aliveCount: this.getAliveCount(),
      totalPlayers: this.mode.botsCount + 1,
      eliminations: this.eliminations,
      damageDealt: this.damageDealt,
      structuresBuilt: this.structuresBuilt,
      mats: { ...this.mats },
      slots: this.slots.map((s) => (s ? { ...s } : null)),
      activeSlot: this.activeSlot,
      buildMode: this.buildMode,
      activeBuildPiece: this.activeBuildPiece,
      activeMaterial: this.activeMaterial,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? Math.min(1, Math.max(0, 1 - this.reloadTimer / this.reloadTotal)) : 0,
      isAiming: this.isAiming,
      aimTargetLocked: this.aimTargetLocked,
      aimTargetHead: this.aimTargetHead,
      crosshairBloom: this.crosshairBloom,
      scopeLevel: this.getActiveScopeLevel(),
      isCrouching: this.isCrouching,
      isSliding: this.isSliding,
      isPointerLocked: this.isPointerLocked,
      stormPhase: this.stormPhase,
      stormTimer: Math.max(0, Math.ceil(this.stormTimer)),
      stormProgress: Math.round(
        Math.min(100, Math.max(0, (1 - this.stormTimer / Math.max(1, this.stormPhaseDuration)) * 100))
      ),
      stormShrinking: this.stormShrinking,
      inStorm: this.phase === 'ground' && dStorm > this.stormRadius,
      stormRadius: this.stormRadius,
      stormCenter: { x: this.stormCenter.x, z: this.stormCenter.y },
      nextStormRadius: this.nextStormRadius,
      nextStormCenter: { x: this.nextStormCenter.x, z: this.nextStormCenter.y },
      playerPos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z, yaw: this.playerYaw },
      interactPrompt: this.getInteractPrompt(),
      killFeed: [...this.killFeed],
      hitMarkerAt: this.hitMarkerAt,
      hitMarkerKill: this.hitMarkerKill,
      hitMarkerHeadshot: this.hitMarkerHeadshot,
      hitMarkerShield: this.hitMarkerShield,
      damageFlashAt: this.damageFlashAt,
      damageAngleRad: this.damageAngleRad,
      killBanner:
        this.killBanner && performance.now() - this.killBanner.at < 2600 ? this.killBanner : null,
      fps: this.currentFps,
      placement: this.placement,
      killedBy: this.killedBy,
      xpEarned: 0,
      soundIndicators: this.getSoundIndicators(),
      busProgress: this.busProgress,
      altitude: Math.max(0, Math.round(this.playerPos.y - groundHeightAt(this.playerPos.x, this.playerPos.z))),
      emotingName: this.emotingName,
      voxelMats: { ...this.voxelMats },
      craftedItems: { ...this.craftedItems },
      activeBlueprint: this.activeBlueprint,
      craftBanner: this.craftBanner,
      goldBars: this.goldBars,
      hasCrown: this.hasCrown,
      currentPoi: this.getCurrentPoiName(this.playerPos.x, this.playerPos.z),
      supplyDropPos:
        this.supplyDrop && !this.supplyDrop.opened
          ? { x: this.supplyDrop.x, z: this.supplyDrop.z, landed: this.supplyDrop.landed }
          : null,
      rebootVans: this.rebootVans.map((rv) => ({ x: rv.x, z: rv.z, ready: rv.cooldown <= 0 })),
      fallenAllies: this.bots.filter((b) => b.isAlly && !b.alive).length,
      allies: this.bots
        .filter((b) => b.isAlly)
        .map((b) => ({
          id: b.id,
          name: b.name,
          x: b.x,
          z: b.z,
          alive: b.alive,
          hp: Math.max(0, Math.ceil(b.hp)),
        })),
      powerState: (() => {
        const p = this.getEquippedPower();
        if (!p) return null;
        const st: HudPowerState = {
          name: p.name,
          description: p.description,
          category: p.category,
          color: p.color,
          cooldownLeft: Math.max(0, Number(this.powerCooldown.toFixed(1))),
          cooldownTotal: p.cooldownSec,
          activeLeft: Math.max(0, Number(this.powerActiveTimer.toFixed(1))),
          activeTotal: p.durationSec,
        };
        return st;
      })(),
      powerBanner: this.powerBanner,
      vehicle: this.activeVehicle
        ? ({
            kind: this.activeVehicle.kind,
            name: this.activeVehicle.name,
            speedKmh: Math.round(Math.abs(this.activeVehicle.speed) * 3.6),
            nitro: Math.round(this.activeVehicle.nitro),
            hp: Math.round(this.activeVehicle.hp),
            maxHp: this.activeVehicle.maxHp,
          } as VehicleHudState)
        : null,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopEmoteMusic();

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }

    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    dom.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('resize', this.onResize);

    this.playerRig.dispose();
    this.bots.forEach((b) => b.rig.dispose());
    this.plantedFlags.forEach((f) => {
      this.scene.remove(f.group);
      f.dispose();
    });
    this.plantedFlags = [];
    this.powerRings.forEach((pr) => {
      this.scene.remove(pr.mesh);
      pr.mesh.geometry.dispose();
      (pr.mesh.material as THREE.Material).dispose();
    });
    this.powerRings = [];
    this.grassTerrainSet.map.dispose();
    this.grassTerrainSet.bumpMap.dispose();
    if (this.waterTexSet) {
      this.waterTexSet.map.dispose();
      this.waterTexSet.bumpMap.dispose();
    }
    if (this.roadTexSet) {
      this.roadTexSet.map.dispose();
      this.roadTexSet.bumpMap.dispose();
    }
    this.worldTextures.forEach((tx) => tx.dispose());
    this.worldTextures = [];
    Object.values(this.buildTextureSets).forEach((s) => {
      s.map.dispose();
      s.bumpMap.dispose();
    });
    Object.values(this.buildMaterials).forEach((m) => m.dispose());
    this.glooMaterials.textures.forEach((t) => t.dispose());
    this.glooMaterials.wood.dispose();
    this.glooMaterials.stone.dispose();
    this.glooMaterials.metal.dispose();
    this.glooMaterials.trim.dispose();
    this.glooMaterials.ghostValid.dispose();
    this.glooMaterials.ghostInvalid.dispose();
    this.voxelBlockMats.textures.forEach((t) => t.dispose());
    this.voxelBlockMats.tronco.dispose();
    this.voxelBlockMats.pedra.dispose();
    this.voxelBlockMats.ferro.dispose();
    this.voxelBlockMats.cristal.dispose();
    this.envTex.dispose();
    this.renderer.dispose();
  }
}
