import * as THREE from 'three';
import {
  CRAFTING_RECIPES,
  CREATIVE_FISTS,
  CREATIVE_MODES,
  EMOTES,
  FISTS,
  SKINS,
  STARTER_KITS,
  VOXEL_MAT_INFO,
  WEAPONS,
  createInitialCraftedInventory,
} from '../data/catalog';
import {
  ArenaThemeId,
  BuildPieceType,
  CharacterPower,
  CreativeArenaHudState,
  CreativeFistId,
  CreativeModeId,
  CreativePlayerInfo,
  DamagePopup,
  GameSettings,
  HudPowerState,
  InventorySlot,
  Loadout,
  MaterialType,
  PowerEffectType,
  StarterKitId,
  TimeOfDayId,
  VoxelBlueprintId,
  VoxelMaterialType,
  VoxelMats,
  WeaponDef,
} from '../types/game';
import {
  animateCharacterRig,
  buildCharacterRig,
  CharacterRig,
  createBooyahFlagMesh,
  setCharacterHandWeapon,
  triggerRigBuildPulse,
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
  createArenaFloorSet,
  createBuildTextureSet,
  createStudioRenderer,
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

interface InteractiveDevice {
  id: string;
  x: number;
  z: number;
  prompt: string;
  onUse: () => void;
}

interface ArenaBuildPiece {
  id: string;
  type: BuildPieceType;
  mat: MaterialType;
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp: number;
  edited: boolean;
  mesh: THREE.Object3D;
  glooColumns?: GlooColumnCollider[];
}

interface TracerBeam {
  mesh: THREE.Mesh;
  life: number;
}

const GRID = 4;
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

export class CreativeArenaEngine {
  private mount: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTex: THREE.Texture;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;

  private settings: GameSettings;
  private loadout: Loadout;
  private playerName: string;
  private onHudUpdate: (hud: CreativeArenaHudState) => void;
  private onDamagePopup: (popup: DamagePopup) => void;
  private onOpenAdminPrompt: () => void;
  private onOpenCraftingPrompt?: () => void;
  private onPauseMenuToggle: () => void;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private menuPaused = false;

  // Textures & Materials
  private buildTextureSets: Record<MaterialType, RealisticMaterialSet>;
  private arenaFloorSet: RealisticMaterialSet;
  private buildMaterials: Record<MaterialType, THREE.MeshStandardMaterial>;
  private glooMaterials: GlooWallMaterials;
  private ghostGlooGroup: THREE.Group;
  private arenaFloorMat: THREE.MeshStandardMaterial;

  // Stage & Rules
  private stage: CreativeArenaHudState['stage'] = 'lobby_waiting';
  private playersConnected = 1;
  private countdownSec = 5;
  private matchTimerSec = 180;
  private infiniteTime = false;
  private activeModeId: CreativeModeId = 'classico';
  private activeKitId: StarterKitId = 'equilibrio';
  private activeFistId: CreativeFistId = 'padrao';
  private arenaTheme: ArenaThemeId = 'ciber_azul';
  private timeOfDay: TimeOfDayId = 'dia';
  private godMode = false;
  private adminUnlocked = false;
  private worldPaused = false;
  private gravityMultiplier = 1.0;
  private adminSpeedBoost = 1.0;
  private botFrozen = false;
  private infiniteAmmo = false;
  private oneShotKill = false;
  private arenaNeonMats: THREE.MeshStandardMaterial[] = [];
  private winnerName: string | null = null;
  private announcement: string | null = 'Bem-vindo ao Lobby 1v1! Aguardando oponente...';
  private announcementTimer = 4.5;

  // Dynamic Lobby 3D Devices
  private infoSignTex!: THREE.CanvasTexture;
  private infoSignCtx!: CanvasRenderingContext2D;
  private modeIndicatorLights: Record<CreativeModeId, THREE.Mesh> = {} as Record<CreativeModeId, THREE.Mesh>;
  private barriers: THREE.Mesh[] = [];
  private barrierOpen = false;
  private devices: InteractiveDevice[] = [];
  private staticColliders: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];

  // Player state
  private playerRig: CharacterRig;
  private playerPos = new THREE.Vector3(-13, 0, 0);
  private playerVel = new THREE.Vector3();
  private playerYaw = -Math.PI / 2;
  private charYaw = Math.PI / 2;
  private playerPitch = 0.15;
  private onGround = true;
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
  private playerTeam: 1 | 2 = 1;
  private hp = 100;
  private maxHp = 100;
  private shield = 100;
  private playerElims = 0;
  private mats = { wood: 500, stone: 500, metal: 500 };

  // Opponent Bot state
  private oppRig: CharacterRig;
  private oppPos = new THREE.Vector3(13, 0, 0);
  private oppYaw = Math.PI / 2;
  private oppTeam: 1 | 2 = 2;
  private oppHp = 100;
  private oppShield = 100;
  private oppElims = 0;
  private oppConnected = false;
  private oppName = 'Oponente_1v1';
  private oppFireCooldown = 1.0;
  private oppAiTimer = 0;
  private oppTarget = new THREE.Vector3(8, 0, 0);
  private oppCoverAt = -10;

  // Weapons & Building
  private slots: (InventorySlot | null)[] = [null, null, null, null, null];
  private activeSlot = 0;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private reloadTotal = 1;
  private isReloading = false;
  private swingTimer = 0;
  private swingDuration = 0.3;
  private buildMode = false;
  private activeBuildPiece: BuildPieceType = 'wall';
  private activeMaterial: MaterialType = 'wood';
  private arenaBuilds: ArenaBuildPiece[] = [];
  private tracers: TracerBeam[] = [];

  // Voxel Crafting System
  private voxelBlockMats!: VoxelBlockMaterials;
  private voxelNodes: VoxelResourceNode[] = [];
  private craftedStructures: CraftedStructureInstance[] = [];
  private voxelMats: VoxelMats = { tronco: 4, pedra: 4, ferro: 2, cristal: 2 };
  private craftedItems: Record<VoxelBlueprintId, number> = createInitialCraftedInventory();
  private activeBlueprint: VoxelBlueprintId = 'voxel_wood';

  private keys: Record<string, boolean> = {};
  private isMouseDown = false;
  private isAiming = false;
  private crosshairBloom = 0;
  private aimTargetLocked = false;
  private aimTargetHead = false;
  private isPointerLocked = false;
  private raycaster = new THREE.Raycaster();

  private lastHudEmit = 0;
  private hitMarkerAt = 0;
  private hitMarkerKill = false;
  private hitMarkerHeadshot = false;
  private hitMarkerShield = false;
  private damageFlashAt = 0;
  private damageAngleRad: number | null = null;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private botJoinTimer = 2.4;

  // Character Power System & Emotes / Flags
  private powerCooldown = 0;
  private powerActiveTimer = 0;
  private activePowerEffect: PowerEffectType | null = null;
  private activePowerValue = 0;
  private oppFrozenTimer = 0;
  private powerRings: { mesh: THREE.Mesh; life: number; maxLife: number; expandSpeed: number }[] = [];
  private emoteTimer = 0;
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
  private adminExplosions: { mesh: THREE.Mesh; life: number; maxLife: number }[] = [];

  constructor(opts: {
    mount: HTMLElement;
    loadout: Loadout;
    settings: GameSettings;
    playerName?: string;
    onHudUpdate: (hud: CreativeArenaHudState) => void;
    onDamagePopup: (popup: DamagePopup) => void;
    onOpenAdminPrompt: () => void;
    onOpenCraftingPrompt?: () => void;
    onPauseMenuToggle: () => void;
  }) {
    this.mount = opts.mount;
    this.loadout = opts.loadout;
    this.settings = opts.settings;
    this.playerName = (opts.playerName || 'Jogador').trim();
    if (this.oppName.toLowerCase() === this.playerName.toLowerCase()) {
      this.oppName = 'Bot_Arena_1v1';
    }
    this.onHudUpdate = opts.onHudUpdate;
    this.onDamagePopup = opts.onDamagePopup;
    this.onOpenAdminPrompt = opts.onOpenAdminPrompt;
    this.onOpenCraftingPrompt = opts.onOpenCraftingPrompt;
    this.onPauseMenuToggle = opts.onPauseMenuToggle;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = createStudioRenderer(this.mount, this.isSoftwareGl, this.settings.shadows, this.settings.quality);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#60A5FA');
    this.scene.fog = new THREE.FogExp2('#60A5FA', 0.0014);
    this.envTex = applyStudioEnvironment(this.scene, this.renderer);

    const w = this.mount.clientWidth || window.innerWidth;
    const h = this.mount.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, w / h, 0.2, 1300);

    this.hemiLight = new THREE.HemisphereLight('#DBEAFE', '#1E293B', 0.9);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFFBEB', 1.65);
    this.sunLight.position.set(60, 110, 80);
    this.sunLight.castShadow = !this.isSoftwareGl && this.settings.shadows;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -120;
    this.sunLight.shadow.camera.right = 120;
    this.sunLight.shadow.camera.top = 120;
    this.sunLight.shadow.camera.bottom = -120;
    this.sunLight.shadow.camera.far = 360;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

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

    this.arenaFloorSet = createArenaFloorSet(maxAniso);
    this.arenaFloorMat = new THREE.MeshStandardMaterial({
      color: '#4E74B8',
      map: this.arenaFloorSet.map,
      bumpMap: this.arenaFloorSet.bumpMap,
      bumpScale: 0.05,
      roughness: 0.78,
      metalness: 0.16,
    });

    this.voxelBlockMats = createVoxelBlockMaterials();
    this.buildLobby20x15();
    this.buildArenaFloor();
    this.populateVoxelNodes();

    // Player & Opponent Rigs
    this.playerRig = buildCharacterRig(this.loadout, true);
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);

    this.oppRig = buildCharacterRig(
      { skinId: 'cavaleiro_rubro', backBlingId: 'escudo_rubro', fistId: 'punho_ardente', emoteId: 'epic_beat' },
      true
    );
    setCharacterHandWeapon(this.oppRig, 'ar', {
      skinId: 'cavaleiro_rubro',
      backBlingId: 'escudo_rubro',
      fistId: 'punho_ardente',
      emoteId: 'epic_beat',
    });
    this.oppRig.root.position.copy(this.oppPos);
    this.oppRig.root.visible = false;
    this.scene.add(this.oppRig.root);

    this.applyKitAndModeToLoadout();
    this.redrawInfoSign();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.loop();
  }

  private createCanvasSign(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    draw(ctx);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return tex;
  }

  private buildLobby20x15() {
    // 20 x 15 blocks (2m/block => 40m wide X [-20..20], 30m deep Z [-15..15], ceiling at 6 blocks => 12m)
    const wallMat = new THREE.MeshStandardMaterial({
      color: '#2A3B55',
      map: this.buildTextureSets.metal.map,
      bumpMap: this.buildTextureSets.metal.bumpMap,
      bumpScale: 0.04,
      roughness: 0.65,
      metalness: 0.25,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55, metalness: 0.4 });
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      map: this.arenaFloorSet.map,
      bumpMap: this.arenaFloorSet.bumpMap,
      bumpScale: 0.04,
      roughness: 0.82,
      metalness: 0.18,
    });

    // Solid non-slip lobby floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(40, 0.4, 30), floorMat);
    floor.position.set(0, -0.2, 0);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Ceiling at 6 blocks = 12m with skylight openings
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(40, 0.4, 30), wallMat);
    ceiling.position.set(0, 12.2, 0);
    this.scene.add(ceiling);

    // Light strips on ceiling
    const lightStripMat = new THREE.MeshBasicMaterial({ color: '#7DD3FC' });
    for (const lz of [-8, 0, 8]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(32, 0.1, 0.6), lightStripMat);
      strip.position.set(0, 11.95, lz);
      this.scene.add(strip);
    }

    // Back Wall (z = -15) & Side Walls (x = -20, x = +20)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(40, 12, 0.6), wallMat);
    backWall.position.set(0, 6, -15);
    backWall.receiveShadow = true;
    this.scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 12, 30), wallMat);
    leftWall.position.set(-20, 6, 0);
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 12, 30), wallMat);
    rightWall.position.set(20, 6, 0);
    this.scene.add(rightWall);

    // Front Wall at z = 15 with 2 Doorway Gates for Barriers (x = -7 and x = +7)
    const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(9, 12, 0.6), wallMat);
    frontLeft.position.set(-15.5, 6, 15);
    const frontMid = new THREE.Mesh(new THREE.BoxGeometry(6, 12, 0.6), wallMat);
    frontMid.position.set(0, 6, 15);
    const frontRight = new THREE.Mesh(new THREE.BoxGeometry(9, 12, 0.6), wallMat);
    frontRight.position.set(15.5, 6, 15);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(40, 6, 0.6), wallMat);
    lintel.position.set(0, 9, 15);
    this.scene.add(frontLeft, frontMid, frontRight, lintel);

    this.staticColliders.push(
      { minX: -20.5, maxX: -11, minZ: 14.5, maxZ: 15.5 },
      { minX: -3, maxX: 3, minZ: 14.5, maxZ: 15.5 },
      { minX: 11, maxX: 20.5, minZ: 14.5, maxZ: 15.5 }
    );

    // 2 Barrier Doors (x = -7, x = +7, width 8m)
    const barrierMat = new THREE.MeshBasicMaterial({
      color: '#00D4FF',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    });
    for (const bx of [-7, 7]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 0.35), barrierMat);
      door.position.set(bx, 3, 15);
      this.scene.add(door);
      this.barriers.push(door);
    }

    // 2 Player Spawn Pads (Geradores de Jogador)
    const padMat = new THREE.MeshStandardMaterial({
      color: '#0284C7',
      emissive: '#38BDF8',
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    for (const sx of [-13, 13]) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.14, 16), padMat);
      pad.position.set(sx, 0.07, 0);
      this.scene.add(pad);
    }

    // Center Map Title + Info Sign (Placa de Informação)
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 384;
    this.infoSignCtx = canvas.getContext('2d')!;
    this.infoSignTex = new THREE.CanvasTexture(canvas);
    this.infoSignTex.colorSpace = THREE.SRGBColorSpace;
    const centerBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 4.1),
      new THREE.MeshBasicMaterial({ map: this.infoSignTex })
    );
    centerBoard.position.set(0, 6.2, -14.6);
    this.scene.add(centerBoard);

    // 4 Explanatory Mode Wall Signs (Placas de Texto)
    const wallTexts = [
      { title: 'CLÁSSICO & CONSTRUÇÃO', body: 'Build Fight padrão 1v1\n100 Vida + 100 Escudo\nConstrução e Edição ON', x: -13, z: -14.6, ry: 0 },
      { title: 'SEM CONSTRUÇÃO / VELOZ', body: 'Combate puro de mira ou\nVelocidade 1.5x com recarga rápida', x: 13, z: -14.6, ry: 0 },
      { title: 'CONJUNTOS INICIAIS', body: 'Escolha seu Kit de Armas:\nEquilíbrio · Agressivo · Controle · Defensivo', x: -19.6, z: 0, ry: Math.PI / 2 },
      { title: 'CAIXAS DE PICARETAS', body: 'Toque para equipar:\nPadrão · Leve · Rápida · Pesada', x: 19.6, z: 0, ry: -Math.PI / 2 },
    ];
    for (const wt of wallTexts) {
      const tex = this.createCanvasSign(512, 256, (ctx) => {
        ctx.fillStyle = '#09122B';
        ctx.fillRect(0, 0, 512, 256);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 8;
        ctx.strokeRect(8, 8, 496, 240);
        ctx.fillStyle = '#FACC15';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText(wt.title, 28, 56);
        ctx.fillStyle = '#E2E8F0';
        ctx.font = '22px sans-serif';
        wt.body.split('\n').forEach((line, i) => ctx.fillText(line, 28, 108 + i * 38));
      });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), new THREE.MeshBasicMaterial({ map: tex }));
      sign.position.set(wt.x, 4.4, wt.z);
      sign.rotation.y = wt.ry;
      this.scene.add(sign);
    }

    // 5 Mode Selection Pedestals + Indicator Lights (Parte 2)
    CREATIVE_MODES.forEach((m, idx) => {
      const bx = -10 + idx * 5;
      const bz = -10.5;

      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.6), trimMat);
      ped.position.set(bx, 0.55, bz);
      ped.castShadow = true;
      this.scene.add(ped);

      const btn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.48, 0.25, 16),
        new THREE.MeshStandardMaterial({ color: m.color, emissive: m.color, emissiveIntensity: 0.7 })
      );
      btn.position.set(bx, 1.2, bz);
      this.scene.add(btn);

      // Indicator Light above button
      const bulbMat = new THREE.MeshStandardMaterial({
        color: m.color,
        emissive: m.color,
        emissiveIntensity: m.id === this.activeModeId ? 2.2 : 0.1,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), bulbMat);
      bulb.position.set(bx, 2.5, bz);
      this.scene.add(bulb);
      this.modeIndicatorLights[m.id] = bulb;

      // Label plate
      const labelTex = this.createCanvasSign(256, 96, (ctx) => {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, 256, 96);
        ctx.fillStyle = m.color;
        ctx.fillRect(0, 0, 256, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(m.name.toUpperCase(), 128, 60);
      });
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.8), new THREE.MeshBasicMaterial({ map: labelTex }));
      plate.position.set(bx, 1.9, bz + 0.1);
      this.scene.add(plate);

      this.devices.push({
        id: `mode_${m.id}`,
        x: bx,
        z: bz,
        prompt: `Modo: ${m.name}`,
        onUse: () => this.selectMode(m.id),
      });
    });

    // 4 Starter Kit Statues / Buttons on Left Wall (Parte 3)
    STARTER_KITS.forEach((kit, idx) => {
      const kx = -16.5;
      const kz = -6 + idx * 4;
      const ped = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1.2, 1.5),
        new THREE.MeshStandardMaterial({ color: kit.color, roughness: 0.35, metalness: 0.6 })
      );
      ped.position.set(kx, 0.6, kz);
      this.scene.add(ped);

      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshStandardMaterial({ color: kit.color, emissive: kit.color, emissiveIntensity: 0.8 })
      );
      orb.position.set(kx, 1.85, kz);
      this.scene.add(orb);

      this.devices.push({
        id: `kit_${kit.id}`,
        x: kx,
        z: kz,
        prompt: `Equipar Kit ${kit.name}`,
        onUse: () => this.selectKit(kit.id),
      });
    });

    // 4 Fist Style Boxes on Right Wall (Parte 3)
    CREATIVE_FISTS.forEach((pk, idx) => {
      const px = 16.5;
      const pz = -4.5 + idx * 3.5;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 0.85, 1.2),
        new THREE.MeshStandardMaterial({ color: pk.color, roughness: 0.4, metalness: 0.7 })
      );
      box.position.set(px, 0.425, pz);
      this.scene.add(box);

      this.devices.push({
        id: `pk_${pk.id}`,
        x: px,
        z: pz,
        prompt: `Equipar ${pk.name}`,
        onUse: () => this.selectFist(pk.id),
      });
    });

    // Hidden Admin Partition Wall + Secret Password Keypad (Parte 4)
    const secretWall = new THREE.Mesh(new THREE.BoxGeometry(5.5, 5.5, 0.5), wallMat);
    secretWall.position.set(16.5, 2.75, -10.5);
    this.scene.add(secretWall);
    this.staticColliders.push({ minX: 13.7, maxX: 19.3, minZ: -10.8, maxZ: -10.2 });

    const keypad = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 1.1, 0.35),
      new THREE.MeshStandardMaterial({ color: '#0F172A', emissive: '#EF4444', emissiveIntensity: 0.9 })
    );
    keypad.position.set(17.2, 1.45, -14.5);
    this.scene.add(keypad);

    this.devices.push({
      id: 'secret_admin',
      x: 17.2,
      z: -13.4,
      prompt: 'Painel Secreto de Admin (Senha)',
      onUse: () => {
        if (this.isPointerLocked) document.exitPointerLock();
        this.onOpenAdminPrompt();
      },
    });

    // Sound Emitter Prop (Emissor de Som) in back-left corner
    const speaker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.65, 1.4, 12),
      new THREE.MeshStandardMaterial({ color: '#1E293B', emissive: '#22D3EE', emissiveIntensity: 0.4 })
    );
    speaker.position.set(-18, 0.7, -13);
    this.scene.add(speaker);
  }

  private buildArenaFloor() {
    // Colossal 560x560m Build Fight Arena (~50x area vs 80x80m) beyond the Barrier Doors (z = 15 to z = 575)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(560, 0.5, 560), this.arenaFloorMat);
    floor.position.set(0, -0.25, 295);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Arena Grid Lines (4m build grid across 560x560)
    const gridHelper = new THREE.GridHelper(560, 140, '#38BDF8', '#1E40AF');
    gridHelper.position.set(0, 0.02, 295);
    this.scene.add(gridHelper);

    // Center 1v1 Opposing Ramp Platform marker + Glowing Ring
    const centerPad = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.35 })
    );
    centerPad.position.set(0, 0.05, 80);
    this.scene.add(centerPad);

    const arenaNeonMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    this.arenaNeonMats.push(arenaNeonMat);

    const centerRing = new THREE.Mesh(new THREE.RingGeometry(8.5, 9.2, 32), arenaNeonMat);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.set(0, 0.08, 80);
    this.scene.add(centerRing);

    // Glowing Cyber Corner Pylons & Skybeams in the 560x560 Arena
    const pylonCorners = [
      [-265, 30],
      [265, 30],
      [-265, 560],
      [265, 560],
      [-80, 160],
      [80, 160],
    ];
    for (const [cx, cz] of pylonCorners) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 18, 3.2), trimMatFallback());
      base.position.set(cx, 9, cz);
      this.scene.add(base);
      const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(3.4, 16, 0.6), arenaNeonMat);
      neonStrip.position.set(cx, 9, cz);
      this.scene.add(neonStrip);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.9, 140, 8),
        new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.16 })
      );
      beam.position.set(cx, 85, cz);
      this.scene.add(beam);
    }

    function trimMatFallback() {
      return new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.45, metalness: 0.65 });
    }

    // Tactical towers & high-ground platforms scattered across the giant 560x560m arena
    const pillarCoords = [
      [-60, 120, 10, 14], [60, 120, 10, 14],
      [-120, 220, 14, 22], [120, 220, 14, 22],
      [0, 295, 18, 28], [-180, 360, 16, 18], [180, 360, 16, 18],
      [-90, 440, 12, 24], [90, 440, 12, 24],
    ];
    for (const [px, pz, pw, ph] of pillarCoords) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pw), this.buildMaterials.stone);
      tower.position.set(px, ph / 2, pz);
      tower.castShadow = true;
      tower.receiveShadow = true;
      this.scene.add(tower);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.4, 0.5, pw + 0.4), arenaNeonMat);
      cap.position.set(px, ph + 0.25, pz);
      this.scene.add(cap);
      this.staticColliders.push({
        minX: px - pw / 2,
        maxX: px + pw / 2,
        minZ: pz - pw / 2,
        maxZ: pz + pw / 2,
      });
    }

    // Arena perimeter energy walls (visual boundary)
    const wallMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
    });
    const backArenaWall = new THREE.Mesh(new THREE.PlaneGeometry(560, 45), wallMat);
    backArenaWall.position.set(0, 22.5, 575);
    const leftArenaWall = new THREE.Mesh(new THREE.PlaneGeometry(560, 45), wallMat);
    leftArenaWall.rotation.y = Math.PI / 2;
    leftArenaWall.position.set(-280, 22.5, 295);
    const rightArenaWall = new THREE.Mesh(new THREE.PlaneGeometry(560, 45), wallMat);
    rightArenaWall.rotation.y = -Math.PI / 2;
    rightArenaWall.position.set(280, 22.5, 295);
    this.scene.add(backArenaWall, leftArenaWall, rightArenaWall);
  }

  private populateVoxelNodes() {
    const kinds: VoxelMaterialType[] = ['tronco', 'pedra', 'ferro', 'cristal'];

    // 4 sample voxel nodes inside the Lobby corners
    const lobbySpots: [number, number, VoxelMaterialType][] = [
      [-14, -12, 'tronco'],
      [14, 10, 'pedra'],
      [-14, 10, 'ferro'],
      [10, -12, 'cristal'],
    ];
    lobbySpots.forEach(([lx, lz, kind], idx) => {
      this.voxelNodes.push(
        spawnVoxelResourceNode(this.scene, this.voxelBlockMats, `vox_lobby_${idx}`, kind, lx, 0, lz)
      );
    });

    // 28 collectible voxel nodes scattered across the 560x560 Arena
    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 28; i++) {
      const kind = kinds[i % kinds.length];
      const vx = i < 4 ? (i % 2 === 0 ? -16 : 16) : (rand() - 0.5) * 440;
      const vz = i < 4 ? 42 + i * 18 : 30 + rand() * 480;
      this.voxelNodes.push(
        spawnVoxelResourceNode(this.scene, this.voxelBlockMats, `vox_arena_${i}`, kind, vx, 0, vz)
      );
    }
  }

  private redrawInfoSign() {
    const ctx = this.infoSignCtx;
    ctx.fillStyle = '#09122B';
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 364);

    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FORTZONE 1v1 · ARENA CRIATIVA', 512, 88);

    const statusText =
      this.stage === 'lobby_waiting'
        ? `${this.playersConnected}/2 — Aguardando oponente...`
        : this.stage === 'lobby_ready'
        ? '2/2 Jogadores prontos! Preparando contagem...'
        : this.stage === 'countdown'
        ? `INICIANDO EM ${Math.ceil(this.countdownSec)}...`
        : 'BARREIRAS ABERTAS · ENTRE NA ARENA!';

    ctx.fillStyle = this.stage === 'lobby_waiting' ? '#94A3B8' : '#22C55E';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(statusText, 512, 185);

    const modeObj = CREATIVE_MODES.find((m) => m.id === this.activeModeId)!;
    const kitObj = STARTER_KITS.find((k) => k.id === this.activeKitId)!;
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`MODO: ${modeObj.name.toUpperCase()}   |   CONJUNTO: ${kitObj.name.toUpperCase()}`, 512, 275);
    ctx.fillStyle = '#38BDF8';
    ctx.font = '24px sans-serif';
    ctx.fillText('Aproxime-se dos botões e pressione [E] · [Tab] Painel Admin', 512, 335);

    this.infoSignTex.needsUpdate = true;
  }

  private selectMode(modeId: CreativeModeId) {
    this.activeModeId = modeId;
    soundEngine.playUiClick();
    CREATIVE_MODES.forEach((m) => {
      const bulb = this.modeIndicatorLights[m.id];
      if (bulb) {
        (bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = m.id === modeId ? 2.2 : 0.1;
      }
    });
    const mode = CREATIVE_MODES.find((m) => m.id === modeId)!;
    this.showAnnouncement(`Modo selecionado: ${mode.name} (${mode.description})`);
    this.applyKitAndModeToLoadout();
    this.redrawInfoSign();
  }

  private selectKit(kitId: StarterKitId) {
    this.activeKitId = kitId;
    soundEngine.playChestOpen();
    const kit = STARTER_KITS.find((k) => k.id === kitId)!;
    this.showAnnouncement(`Conjunto equipado: ${kit.name}`);
    this.applyKitAndModeToLoadout();
    this.redrawInfoSign();
  }

  private selectFist(pkId: CreativeFistId) {
    this.activeFistId = pkId;
    soundEngine.playUiClick();
    const pk = CREATIVE_FISTS.find((p) => p.id === pkId)!;
    this.showAnnouncement(`Punho equipado: ${pk.name} (Velocidade ${pk.speedMultiplier}x)`);
  }

  private applyKitAndModeToLoadout() {
    const mode = CREATIVE_MODES.find((m) => m.id === this.activeModeId)!;
    const kit = STARTER_KITS.find((k) => k.id === this.activeKitId)!;

    this.maxHp = mode.baseHp;
    this.hp = mode.baseHp;
    this.shield = mode.baseShield;
    this.mats = mode.infiniteMats ? { wood: 999, stone: 999, metal: 999 } : { ...kit.mats };

    this.slots = [
      { weapon: WEAPONS.fist, ammoInMag: 0, reserveAmmo: 0, count: 1 },
      null,
      null,
      null,
      null,
    ];

    if (mode.shotgunOnly) {
      this.slots[1] = { weapon: WEAPONS.shotgun_pump, ammoInMag: 5, reserveAmmo: 100, count: 1 };
      this.slots[2] = { weapon: WEAPONS.shotgun_tatica, ammoInMag: 8, reserveAmmo: 100, count: 1 };
    } else {
      kit.weapons.forEach((wId, idx) => {
        const w = WEAPONS[wId];
        if (w) {
          this.slots[idx + 1] = {
            weapon: w,
            ammoInMag: w.magSize,
            reserveAmmo: w.magSize * 5,
            count: w.type === 'shield' ? 2 : 1,
          };
        }
      });
    }

    if (!mode.allowBuild) this.buildMode = false;
    this.selectSlot(Math.min(1, this.slots[1] ? 1 : 0));
  }

  private showAnnouncement(msg: string, dur = 3.5) {
    this.announcement = msg;
    this.announcementTimer = dur;
  }

  // ==========================================
  // ADMIN PANEL COMMANDS (14 FUNCTIONS)
  // ==========================================
  public unlockAdmin() {
    this.adminUnlocked = true;
    this.showAnnouncement('Painel de Administrador desbloqueado!');
  }

  public adminStartMatch() {
    if (this.stage === 'arena') return;
    this.oppConnected = true;
    this.playersConnected = 2;
    this.oppRig.root.visible = true;
    this.stage = 'countdown';
    this.countdownSec = 5;
    this.redrawInfoSign();
    this.showAnnouncement('Admin iniciou a partida! Contagem regressiva...');
  }

  public adminRestartMatch() {
    this.returnToLobby();
    this.showAnnouncement('Admin reiniciou a partida e voltou ao Lobby.');
  }

  public adminEndMatch() {
    const winner = this.hp >= this.oppHp ? `${this.playerName} (Admin)` : this.oppName;
    this.endRound(winner);
  }

  public adminSwapTeam(playerId: string) {
    if (playerId === 'player') {
      this.playerTeam = this.playerTeam === 1 ? 2 : 1;
    } else {
      this.oppTeam = this.oppTeam === 1 ? 2 : 1;
    }
    this.showAnnouncement('Equipes atualizadas pelo Administrador.');
  }

  public adminKickPlayer(playerId: string) {
    if (playerId === 'bot') {
      this.oppConnected = false;
      this.oppRig.root.visible = false;
      this.playersConnected = 1;
      if (this.stage !== 'arena') {
        this.stage = 'lobby_waiting';
        this.redrawInfoSign();
      }
      this.showAnnouncement(`${this.oppName} foi expulso da sala.`);
    }
  }

  public adminSetHealth(val: number) {
    this.maxHp = val;
    this.hp = val;
    this.oppHp = val;
    this.showAnnouncement(`Vida de todos definida para ${val}!`);
  }

  public adminAddShield(amount: number) {
    this.shield = Math.min(100, this.shield + amount);
    this.oppShield = Math.min(100, this.oppShield + amount);
    soundEngine.playShieldSip();
    this.showAnnouncement(`+${amount} de Escudo adicionado a todos!`);
  }

  public adminToggleGodMode() {
    this.godMode = !this.godMode;
    this.showAnnouncement(`Modo Deus: ${this.godMode ? 'ATIVADO' : 'DESATIVADO'}`);
  }

  public adminToggleInfiniteTime() {
    this.infiniteTime = !this.infiniteTime;
    this.showAnnouncement(`Tempo Infinito: ${this.infiniteTime ? 'ATIVADO' : 'DESATIVADO'}`);
  }

  public adminSetTheme(theme: ArenaThemeId) {
    this.arenaTheme = theme;
    const colors: Record<ArenaThemeId, string> = {
      ciber_azul: '#4E74B8',
      vulcanico: '#B45309',
      galactico: '#7E22CE',
    };
    const neonColors: Record<ArenaThemeId, string> = {
      ciber_azul: '#38BDF8',
      vulcanico: '#F97316',
      galactico: '#C084FC',
    };
    this.arenaFloorMat.color.set(colors[theme]);
    this.arenaNeonMats.forEach((m) => {
      m.color.set(neonColors[theme]);
      m.emissive.set(neonColors[theme]);
    });
    this.showAnnouncement(`Cenário da Arena alterado!`);
  }

  public adminClearBuilds() {
    const hadAny = this.arenaBuilds.length > 0 || this.craftedStructures.length > 0;
    for (const b of this.arenaBuilds) {
      this.scene.remove(b.mesh);
    }
    this.arenaBuilds = [];
    for (const st of this.craftedStructures) {
      this.scene.remove(st.group);
    }
    this.craftedStructures = [];
    if (hadAny) {
      soundEngine.playGlooShatter();
    }
    this.showAnnouncement('Todas as paredes de gelo e construções foram limpas!');
  }

  public adminTogglePauseWorld() {
    this.worldPaused = !this.worldPaused;
    this.showAnnouncement(this.worldPaused ? 'Jogo PAUSADO pelo Admin' : 'Jogo RETOMADO!');
  }

  public adminSetTimeOfDay(tod: TimeOfDayId) {
    this.timeOfDay = tod;
    if (tod === 'dia') {
      this.scene.background = new THREE.Color('#60A5FA');
      (this.scene.fog as THREE.FogExp2).color.set('#60A5FA');
      this.sunLight.color.set('#FFFBEB');
      this.sunLight.intensity = 1.65;
      this.hemiLight.intensity = 0.9;
    } else if (tod === 'entardecer') {
      this.scene.background = new THREE.Color('#F97316');
      (this.scene.fog as THREE.FogExp2).color.set('#EA580C');
      this.sunLight.color.set('#FDBA74');
      this.sunLight.intensity = 1.25;
      this.hemiLight.intensity = 0.65;
    } else {
      this.scene.background = new THREE.Color('#090D1F');
      (this.scene.fog as THREE.FogExp2).color.set('#090D1F');
      this.sunLight.color.set('#93C5FD');
      this.sunLight.intensity = 0.55;
      this.hemiLight.intensity = 0.45;
    }
    this.showAnnouncement(`Tempo alterado para: ${tod.toUpperCase()}`);
  }

  public adminBroadcastMessage(msg: string) {
    if (msg.trim()) {
      this.showAnnouncement(`[ADMIN]: ${msg.trim()}`, 4.5);
    }
  }

  public adminSetGravity(mult: number) {
    this.gravityMultiplier = mult;
    const label = mult < 0.7 ? 'Baixa (Lua)' : mult > 1.3 ? 'Pesada' : 'Normal';
    this.showAnnouncement(`Gravidade alterada: ${label} (${mult}x)`);
  }

  public adminSetSpeedBoost(mult: number) {
    this.adminSpeedBoost = mult;
    this.showAnnouncement(`Velocidade do Admin: ${mult}x`);
  }

  public adminToggleInfiniteAmmo() {
    this.infiniteAmmo = !this.infiniteAmmo;
    this.showAnnouncement(`Munição Infinita: ${this.infiniteAmmo ? 'ATIVADA' : 'DESATIVADA'}`);
  }

  public adminToggleOneShot() {
    this.oneShotKill = !this.oneShotKill;
    this.showAnnouncement(`Abate em 1 Tiro: ${this.oneShotKill ? 'ATIVADO' : 'DESATIVADO'}`);
  }

  public adminToggleFreezeBot() {
    this.botFrozen = !this.botFrozen;
    this.showAnnouncement(`Bot Oponente: ${this.botFrozen ? 'CONGELADO' : 'EM COMBATE'}`);
  }

  public adminHealAll() {
    this.hp = this.maxHp;
    this.shield = 100;
    this.oppHp = this.maxHp;
    this.oppShield = 100;
    soundEngine.playShieldSip();
    this.showAnnouncement('Vida e Escudo restaurados ao máximo para todos!');
  }

  public adminGiveMaxMats() {
    this.mats = { wood: 999, stone: 999, metal: 999 };
    soundEngine.playChestOpen();
    this.showAnnouncement('+999 de Madeira, Pedra e Metal entregues!');
  }

  public adminGiveWeapon(weaponId: string) {
    const w = WEAPONS[weaponId];
    if (!w) return;
    let targetSlot = this.slots.findIndex((s, i) => i > 0 && s === null);
    if (targetSlot === -1) {
      targetSlot = this.activeSlot > 0 ? this.activeSlot : 1;
    }
    this.slots[targetSlot] = {
      weapon: w,
      ammoInMag: w.magSize,
      reserveAmmo: w.magSize * 8,
      count: w.type === 'shield' || w.type === 'medkit' ? 3 : 1,
    };
    this.selectSlot(targetSlot);
    soundEngine.playChestOpen();
    this.showAnnouncement(`Arma entregue pelo Admin: ${w.name}`);
  }

  public adminSelectMode(modeId: CreativeModeId) {
    this.selectMode(modeId);
  }

  public adminSelectKit(kitId: StarterKitId) {
    this.selectKit(kitId);
  }

  public adminSelectFist(pkId: CreativeFistId) {
    this.selectFist(pkId);
  }

  public adminTeleportOppToPlayer() {
    this.oppConnected = true;
    this.playersConnected = 2;
    this.oppRig.root.visible = true;
    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const tx = THREE.MathUtils.clamp(this.playerPos.x + fwdX * 10, -260, 260);
    const tz = THREE.MathUtils.clamp(this.playerPos.z + fwdZ * 10, this.barrierOpen ? 20 : -13, this.barrierOpen ? 560 : 13);
    this.oppPos.set(tx, this.playerPos.y, tz);
    this.oppRig.root.position.copy(this.oppPos);
    if (this.oppHp <= 0) {
      this.oppHp = this.maxHp;
      this.oppShield = 100;
    }
    this.showAnnouncement('Oponente teletransportado para sua frente!');
  }

  public adminRespawnOpponent() {
    this.oppConnected = true;
    this.playersConnected = 2;
    this.oppRig.root.visible = true;
    this.oppHp = this.maxHp;
    this.oppShield = 100;
    this.oppPos.set(0, 0, this.barrierOpen ? 88 : 13);
    this.oppRig.root.position.copy(this.oppPos);
    this.redrawInfoSign();
    this.showAnnouncement(`${this.oppName} entrou com Vida e Escudo cheios!`);
  }

  public adminSpawnBuildPreset(preset: 'box' | 'arena_1v1' | 'torre') {
    if (!this.barrierOpen) {
      this.showAnnouncement('Entre na Arena primeiro para gerar Paredes de Gel!', 2.5);
      return;
    }
    const cx = Math.round(this.playerPos.x / GRID) * GRID;
    const cz = Math.max(24, Math.round(this.playerPos.z / GRID) * GRID);
    const cy = Math.max(0, Math.floor(this.playerPos.y / 2.8) * 2.8);

    const addGloo = (mat: MaterialType, x: number, y: number, z: number, rotY: number) => {
      const built = createCurvedMinecraftGlooWall(this.glooMaterials, mat, {
        centerX: x,
        centerY: y,
        centerZ: z,
        rotY,
      });
      this.scene.add(built.group);
      this.arenaBuilds.push({
        id: `adm_${Date.now()}_${Math.random()}`,
        type: 'wall',
        mat,
        x,
        y,
        z,
        rotY,
        hp: mat === 'metal' ? 450 : mat === 'stone' ? 320 : 220,
        edited: false,
        mesh: built.group,
        glooColumns: built.columns,
      });
    };

    if (preset === 'box') {
      addGloo('stone', cx, cy, cz, 0);
      addGloo('stone', cx, cy, cz, Math.PI);
      this.showAnnouncement('Bunker de Gelo Minecraft gerado!');
    } else if (preset === 'arena_1v1') {
      addGloo('wood', cx, cy, cz + 2, 0);
      addGloo('metal', cx, cy, cz + 14, Math.PI);
      this.showAnnouncement('Paredes de Gel 1v1 geradas à sua frente!');
    } else {
      addGloo('metal', cx, cy, cz, 0);
      addGloo('metal', cx, cy, cz, Math.PI);
      addGloo('stone', cx, cy + 2.82, cz, 0);
      addGloo('stone', cx, cy + 2.82, cz, Math.PI);
      this.showAnnouncement('Bastião Alto de Gelo Azul gerado!');
    }
    soundEngine.playGlooPlace('metal');
  }

  private applyAdminWeather(skyHex: string, fogHex: string, sunHex: string, sunInt: number, hemiInt: number, dur: number) {
    this.scene.background = new THREE.Color(skyHex);
    (this.scene.fog as THREE.FogExp2).color.set(fogHex);
    this.sunLight.color.set(sunHex);
    this.sunLight.intensity = sunInt;
    this.hemiLight.intensity = hemiInt;
    this.adminWeatherTimer = Math.max(this.adminWeatherTimer, dur);
  }

  private triggerAdminExplosion(x: number, y: number, z: number, radius: number, maxDmg: number) {
    soundEngine.playExplosion();
    const vfx = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10),
      new THREE.MeshBasicMaterial({ color: '#FB923C', transparent: true, opacity: 0.85 })
    );
    vfx.position.set(x, y, z);
    vfx.scale.setScalar(radius * 0.45);
    this.scene.add(vfx);
    this.adminExplosions.push({ mesh: vfx, life: 0.42, maxLife: 0.42 });

    if (this.oppConnected && this.oppHp > 0 && this.oppTeam !== this.playerTeam) {
      const d = Math.hypot(this.oppPos.x - x, this.oppPos.y + 1.0 - y, this.oppPos.z - z);
      if (d <= radius) {
        const falloff = 1 - (d / radius) * 0.45;
        this.damageOpponent(Math.round(maxDmg * falloff), false);
      }
    }
    for (let i = this.arenaBuilds.length - 1; i >= 0; i--) {
      const b = this.arenaBuilds[i];
      if (Math.hypot(b.x - x, b.z - z) <= radius + 2.0 && Math.abs(b.y - y) < 5) {
        b.hp -= maxDmg * 2.2;
        if (b.hp <= 0) {
          soundEngine.playGlooShatter();
          this.scene.remove(b.mesh);
          this.arenaBuilds.splice(i, 1);
        }
      }
    }
  }

  public adminTriggerEvent(eventId: string) {
    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);

    switch (eventId) {
      case 'chuva_meteoros':
        this.adminMeteorTimer = 18;
        this.adminMeteorSpawnCd = 0.05;
        this.applyAdminWeather('#451A03', '#7C2D12', '#FDBA74', 1.35, 0.65, 18);
        soundEngine.playExplosion();
        this.showAnnouncement('EVENTO ADMIN: CHUVA DE METEOROS (18s)!', 3.4);
        break;
      case 'airdrop_mania':
        this.adminGiveWeapon('ar_lendario');
        this.adminGiveWeapon('sniper_lendario');
        this.adminGiveWeapon('chug_jug');
        this.mats = { wood: 999, stone: 999, metal: 999 };
        this.spawnPowerRing('#38BDF8', 8, 0.7);
        soundEngine.playChestOpen();
        this.showAnnouncement('EVENTO ADMIN: SUPRIMENTO ÉPICO + VIRA-VIRA & +999 GELO!', 3.2);
        break;
      case 'gravidade_lunar':
        this.adminGravityTimer = 30;
        this.playerVel.y = Math.max(this.playerVel.y, 14);
        this.onGround = false;
        this.spawnPowerRing('#818CF8', 7, 0.65);
        soundEngine.playPowerActivate('mobilidade');
        this.showAnnouncement('EVENTO ADMIN: GRAVIDADE LUNAR 0.42x (30s)!', 3.2);
        break;
      case 'super_velocidade':
        this.adminSpeedBoostTimer = 25;
        this.spawnPowerRing('#22D3EE', 7, 0.6);
        soundEngine.playPowerActivate('mobilidade');
        this.showAnnouncement('EVENTO ADMIN: SUPER VELOCIDADE 2.2x (25s)!', 3.2);
        break;
      case 'festa_booyah': {
        this.hp = this.maxHp;
        this.shield = 100;
        this.spawnPowerRing('#FACC15', 11, 0.85);
        soundEngine.playVictoryFanfare();
        const flag = createBooyahFlagMesh();
        flag.group.position.set(px + fwdX * 1.4, 0, pz + fwdZ * 1.4);
        flag.group.rotation.y = this.playerYaw + Math.PI;
        this.scene.add(flag.group);
        this.plantedFlags.push(flag);
        this.showAnnouncement('EVENTO ADMIN: FESTA DO BOOYAH! +100% VIDA & +1.500 DIMAS!', 3.6);
        break;
      }
      case 'chuva_lhamas':
        this.mats = { wood: 999, stone: 999, metal: 999 };
        this.voxelMats = { tronco: 45, pedra: 45, ferro: 35, cristal: 25 };
        this.adminGiveWeapon('mini_shield');
        this.adminGiveWeapon('medkit');
        this.spawnPowerRing('#EC4899', 8, 0.65);
        soundEngine.playLlamaOpen();
        this.showAnnouncement('EVENTO ADMIN: TESOURO DE LHAMAS (+999 MATS, VOXEL & CURA)!', 3.2);
        break;
      case 'tempestade_raios':
        this.adminLightningTimer = 20;
        this.adminLightningCd = 0.25;
        this.applyAdminWeather('#0F172A', '#1E293B', '#93C5FD', 0.72, 0.45, 20);
        soundEngine.playExplosion();
        this.showAnnouncement('EVENTO ADMIN: TEMPESTADE DE RAIOS NA ARENA (20s)!', 3.2);
        break;
      case 'furia_3x':
        this.adminDamageMultTimer = 25;
        this.spawnPowerRing('#EF4444', 8, 0.6);
        soundEngine.playPowerActivate('ataque');
        this.showAnnouncement('EVENTO ADMIN: MODO FÚRIA DANO 3x (25s)!', 3.2);
        break;
      case 'fechar_safe':
        if (!this.barrierOpen) {
          this.openBarriersAndEnterArena();
        } else {
          this.matchTimerSec = Math.min(this.matchTimerSec, 25);
          this.infiniteTime = false;
        }
        this.spawnPowerRing('#A855F7', 10, 0.7);
        soundEngine.playUiClick();
        this.showAnnouncement('EVENTO ADMIN: RETA FINAL DE 25s NA ARENA 1v1!', 3.2);
        break;
      case 'era_glacial':
        this.applyAdminWeather('#CFFAFE', '#A5F3FC', '#E0F2FE', 1.4, 0.95, 15);
        this.oppFrozenTimer = 14;
        this.spawnPowerRing('#67E8F9', 14, 0.8);
        soundEngine.playPowerActivate('suporte');
        this.showAnnouncement('EVENTO ADMIN: ERA GLACIAL — OPONENTE CONGELADO (14s)!', 3.4);
        break;
      case 'chuva_dimas':
        this.spawnPowerRing('#34D399', 8.5, 0.7);
        soundEngine.playChestOpen();
        this.showAnnouncement('EVENTO ADMIN: +5.000 V-BUCKS/DIMAS NA CONTA!', 3.2);
        break;
      case 'gel_infinito': {
        this.mats = { wood: 999, stone: 999, metal: 999 };
        this.voxelMats = { tronco: 50, pedra: 50, ferro: 35, cristal: 25 };
        if (this.barrierOpen) {
          for (const rYaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
            const anchor = computeCurvedGlooAnchor(px, this.playerPos.y, pz, this.playerYaw + rYaw, () => 0);
            const built = createCurvedMinecraftGlooWall(this.glooMaterials, 'metal', anchor);
            this.scene.add(built.group);
            this.arenaBuilds.push({
              id: `adm_fort_${Date.now()}_${Math.random()}`,
              type: 'wall',
              mat: 'metal',
              x: anchor.centerX,
              y: anchor.centerY,
              z: anchor.centerZ,
              rotY: anchor.rotY,
              hp: 650,
              edited: false,
              mesh: built.group,
              glooColumns: built.columns,
            });
          }
        }
        soundEngine.playGlooPlace('metal');
        this.showAnnouncement('EVENTO ADMIN: FORTALEZA DE GEL 360° & +999 MATERIAIS!', 3.2);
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
        this.showAnnouncement('EVENTO ADMIN: MUNIÇÃO INFINITA (30s)!', 3.2);
        break;
      case 'noite_vampiro':
        this.adminVampireTimer = 25;
        this.applyAdminWeather('#2E0614', '#4C0519', '#FB7185', 1.0, 0.55, 25);
        this.spawnPowerRing('#DC2626', 9, 0.7);
        soundEngine.playPowerActivate('ataque');
        this.showAnnouncement('EVENTO ADMIN: LUA DE SANGUE — ROUBO DE VIDA 50% (25s)!', 3.4);
        break;
      case 'evento_one_shot':
        this.adminOneShotTimer = 25;
        this.adminGiveWeapon('sniper_lendario');
        this.spawnPowerRing('#F59E0B', 7.5, 0.6);
        soundEngine.playChestOpen();
        this.showAnnouncement('EVENTO ADMIN: AWM DOURADA + 1-SHOT KILL (25s)!', 3.4);
        break;
      case 'invasao_bots':
        this.adminTeleportOppToPlayer();
        this.spawnPowerRing('#FB7185', 10, 0.7);
        soundEngine.playPowerActivate('suporte');
        break;
      case 'festival_fogo':
        this.applyAdminWeather('#7C2D12', '#C2410C', '#FDBA74', 1.45, 0.7, 20);
        this.adminGiveWeapon('flamethrower');
        this.adminGiveWeapon('grenade');
        this.spawnPowerRing('#EA580C', 9, 0.7);
        soundEngine.playExplosion();
        this.showAnnouncement('EVENTO ADMIN: FESTIVAL VULCÂNICO + LANÇA-CHAMAS!', 3.2);
        break;
      case 'super_pulo':
        this.adminGravityTimer = Math.max(this.adminGravityTimer, 25);
        this.playerVel.y = 26;
        this.onGround = false;
        this.spawnPowerRing('#4ADE80', 8, 0.65);
        soundEngine.playLaunchPad();
        this.showAnnouncement('EVENTO ADMIN: SUPER PULO TURBO LANÇADO!', 3.0);
        break;
      case 'arsenal_lendario':
        this.adminGiveWeapon('ar_lendario');
        this.adminGiveWeapon('shotgun_pump');
        this.adminGiveWeapon('sniper_lendario');
        this.adminGiveWeapon('chug_jug');
        this.spawnPowerRing('#FBBF24', 8, 0.65);
        soundEngine.playChestOpen();
        this.showAnnouncement('EVENTO ADMIN: ARSENAL LENDÁRIO COMPLETO EQUIPADO!', 3.2);
        break;
      case 'horda_1hp':
        this.hp = this.maxHp;
        this.shield = 100;
        if (this.oppConnected && this.oppHp > 0) {
          this.oppHp = 1;
          this.oppShield = 0;
        }
        this.spawnPowerRing('#F43F5E', 14, 0.8);
        soundEngine.playPowerActivate('ataque');
        this.showAnnouncement('EVENTO ADMIN: OPONENTE EM 1 HP — CAOS TOTAL!', 3.4);
        break;
      case 'evento_xp_5x':
        this.spawnPowerRing('#A3E635', 8, 0.7);
        soundEngine.playChestOpen();
        this.showAnnouncement('EVENTO ADMIN: +2.500 XP CONCEDIDO AO PASSE!', 3.0);
        break;
      case 'frota_veiculos':
        if (this.barrierOpen) {
          this.adminSpawnBuildPreset('torre');
        } else {
          this.openBarriersAndEnterArena();
        }
        this.spawnPowerRing('#3B82F6', 8, 0.65);
        soundEngine.playGlooPlace('metal');
        this.showAnnouncement('EVENTO ADMIN: BASTIÃO DE ELITE GERADO NA ARENA!', 3.2);
        break;
      case 'spam_poder':
        this.adminZeroPowerCdTimer = 20;
        this.powerCooldown = 0;
        this.spawnPowerRing('#C084FC', 8, 0.65);
        soundEngine.playPowerActivate('suporte');
        this.showAnnouncement('EVENTO ADMIN: PODER HEROICO SEM RECARGA (20s)!', 3.2);
        break;
      case 'modo_deus_evento':
        this.adminGodTimer = 20;
        this.hp = this.maxHp;
        this.shield = 100;
        this.spawnPowerRing('#FDE047', 10, 0.75);
        soundEngine.playShieldSip();
        this.showAnnouncement('EVENTO ADMIN: DESPERTAR DIVINO INVENCÍVEL (20s)!', 3.4);
        break;
      default:
        break;
    }
    this.emitHud(true);
  }

  // ==========================================
  // ROUND FLOW (PART 5)
  // ==========================================
  private openBarriersAndEnterArena() {
    this.barrierOpen = true;
    this.barriers.forEach((b) => {
      b.visible = false;
    });
    this.stage = 'arena';
    this.matchTimerSec = 180;
    this.winnerName = null;
    this.applyKitAndModeToLoadout();

    // Teleport both players into opposing sides of the Arena
    this.playerPos.set(0, 0, 26);
    this.playerYaw = Math.PI; // Facing +Z toward opponent
    this.oppPos.set(0, 0, 88);
    this.oppYaw = Math.PI;
    this.oppHp = this.maxHp;
    this.oppShield = this.shield;
    this.oppConnected = true;
    this.oppRig.root.visible = true;
    this.powerCooldown = 0;
    this.powerActiveTimer = 0;
    this.activePowerEffect = null;
    this.oppFrozenTimer = 0;

    this.redrawInfoSign();
    soundEngine.playReadyUp();
    this.showAnnouncement('PARTIDA INICIADA! Lute na Arena!', 3.0);
  }

  public triggerRematch() {
    this.adminClearBuilds();
    this.openBarriersAndEnterArena();
  }

  public returnToLobby() {
    this.adminClearBuilds();
    this.barrierOpen = false;
    this.barriers.forEach((b) => {
      b.visible = true;
    });
    this.stage = this.oppConnected ? 'lobby_ready' : 'lobby_waiting';
    this.countdownSec = 5;
    this.winnerName = null;
    this.powerCooldown = 0;
    this.powerActiveTimer = 0;
    this.activePowerEffect = null;
    this.oppFrozenTimer = 0;
    this.playerPos.set(-13, 0, 0);
    this.playerYaw = -Math.PI / 2;
    this.oppPos.set(13, 0, 0);
    this.applyKitAndModeToLoadout();
    this.redrawInfoSign();
  }

  private triggerEmote() {
    const em = EMOTES.find((e) => e.id === this.loadout.emoteId) || EMOTES[0];
    this.emoteTimer = em.animId === 'flag_booyah' ? 2.8 : 3.8;
    this.isAiming = false;
    this.buildMode = false;
    soundEngine.startEmoteMusic(em.animId, em.bpm);
    this.showAnnouncement(`Gesto: ${em.name}!`, 2.0);
    if (em.animId === 'flag_booyah') {
      soundEngine.playFlagPlant();
      const flag = createBooyahFlagMesh();
      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      flag.group.position.set(this.playerPos.x + fwdX * 0.72, this.playerPos.y, this.playerPos.z + fwdZ * 0.72);
      flag.group.rotation.y = this.playerYaw + Math.PI;
      this.scene.add(flag.group);
      this.plantedFlags.push(flag);
      if (this.plantedFlags.length > 10) {
        const old = this.plantedFlags.shift()!;
        this.scene.remove(old.group);
        old.dispose();
      }
    }
    window.setTimeout(() => {
      if (!this.disposed) soundEngine.stopEmoteMusic();
    }, 3600);
  }

  private endRound(winner: string) {
    if (this.stage === 'victory') return;
    this.stage = 'victory';
    this.winnerName = winner;
    if (this.isPointerLocked) document.exitPointerLock();
    soundEngine.playVictoryFanfare();
    if (winner === this.playerName) {
      soundEngine.playFlagPlant();
      const flag = createBooyahFlagMesh();
      flag.group.position.set(this.playerPos.x + 0.65, this.playerPos.y, this.playerPos.z + 0.35);
      this.scene.add(flag.group);
      this.plantedFlags.push(flag);
    }
    this.emitHud(true);
  }

  // ==========================================
  // INPUT & INTERACTION
  // ==========================================
  private onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Tab') {
      e.preventDefault();
      if (this.isPointerLocked) document.exitPointerLock();
      this.onOpenAdminPrompt();
      return;
    }
    if (e.code === 'Escape') {
      if (this.isPointerLocked) document.exitPointerLock();
      this.onPauseMenuToggle();
      return;
    }
    this.keys[e.code] = true;
    if (this.menuPaused || this.worldPaused || this.stage === 'victory') return;

    const kb = this.settings.keybinds;
    const mode = CREATIVE_MODES.find((m) => m.id === this.activeModeId)!;

    if (e.code === kb.jump && this.onGround) {
      if (this.isSliding) {
        this.slideJumpBoost = 0.45;
        this.playerVel.y = 10.4;
      } else {
        this.playerVel.y = 10.1;
      }
      this.onGround = false;
      this.isSliding = false;
      this.slideTimer = 0;
    }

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
        let dx = fwdX * moveF + rightX * moveR;
        let dz = fwdZ * moveF + rightZ * moveR;
        const l = Math.hypot(dx, dz) || 1;
        this.slideDirX = dx / l;
        this.slideDirZ = dz / l;
        this.isSliding = true;
        this.slideTimer = 0.85;
        soundEngine.playSlide();
      }
    }

    if (e.code === 'Digit1' || e.code === 'Numpad1') this.selectSlot(0);
    if (e.code === 'Digit2' || e.code === 'Numpad2') this.selectSlot(1);
    if (e.code === 'Digit3' || e.code === 'Numpad3') this.selectSlot(2);
    if (e.code === 'Digit4' || e.code === 'Numpad4') this.selectSlot(3);
    if (e.code === 'Digit5' || e.code === 'Numpad5') this.selectSlot(4);

    if (e.code === kb.interact) this.tryInteractDevice();
    if (e.code === kb.reload) this.tryReload();
    if (e.code === kb.emote && !e.repeat) {
      this.triggerEmote();
      return;
    }
    if (e.code === kb.usePower && !e.repeat) {
      this.activatePower();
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

    // Reclaim nearby Curved Gloo Wall (F) in Arena when mode allows editing
    if (e.code === kb.editBuild && this.stage === 'arena' && mode.allowEdit) {
      this.tryEditNearestWall();
    }

    if (this.stage === 'arena' && mode.allowBuild) {
      if (e.code === kb.buildToggle || e.code === kb.buildWall) {
        this.buildMode = e.code === kb.buildToggle ? !this.buildMode : true;
        this.activeBuildPiece = 'wall';
        if (this.buildMode) this.isAiming = false;
        this.syncPlayerHandVisual();
      } else if (e.code === kb.buildRamp) {
        this.buildMode = true;
        this.isAiming = false;
        this.activeBuildPiece = 'wall';
        this.activeMaterial = 'stone';
        this.syncPlayerHandVisual();
      } else if (e.code === kb.buildFloor) {
        this.buildMode = true;
        this.isAiming = false;
        this.activeBuildPiece = 'wall';
        this.activeMaterial = 'metal';
        this.syncPlayerHandVisual();
      } else if (e.code === kb.buildRoof) {
        this.buildMode = true;
        this.isAiming = false;
        this.activeBuildPiece = 'wall';
        this.activeMaterial = 'wood';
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
    if (!this.isPointerLocked || this.menuPaused || this.stage === 'victory') return;
    const mult = this.isAiming ? this.settings.adsSens : 1;
    const sx = 0.0022 * this.settings.sensX * mult;
    const sy = 0.0022 * this.settings.sensY * mult * (this.settings.invertY ? -1 : 1);
    this.playerYaw -= e.movementX * sx;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch + e.movementY * sy, -0.85, 1.05);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.menuPaused || this.stage === 'victory') return;
    if (!this.isPointerLocked) {
      this.requestLock();
      return;
    }
    if (e.button === 0) {
      this.isMouseDown = true;
      if (this.stage === 'arena') {
        if (this.buildMode) this.placeBuildPiece();
        else this.tryFireOrUse();
      } else {
        // In lobby, clicking near a button activates it too
        this.tryInteractDevice();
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
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('resize', this.onResize);
  }

  public requestLock() {
    try {
      this.renderer.domElement.requestPointerLock();
    } catch {
      // Ignore
    }
  }

  public setMenuPaused(p: boolean) {
    this.menuPaused = p;
    if (p && this.isPointerLocked) document.exitPointerLock();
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
    this.scene.remove(this.playerRig.root);
    this.playerRig.dispose();
    this.playerRig = buildCharacterRig(this.loadout, true);
    this.playerRig.root.position.copy(pos);
    this.playerRig.root.rotation.y = rotY;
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
    if (this.menuPaused || this.worldPaused || this.stage === 'victory') return;
    const power = this.getEquippedPower();
    if (!power) return;

    if (this.powerCooldown > 0) {
      this.showAnnouncement(`${power.name}: aguarde ${Math.ceil(this.powerCooldown)}s`, 1.4);
      this.emitHud(true);
      return;
    }

    soundEngine.playPowerActivate(power.category);
    this.powerCooldown = this.adminZeroPowerCdTimer > 0 ? 0 : power.cooldownSec;
    this.showAnnouncement(`${power.name.toUpperCase()} ATIVADO!`, 2.2);

    if (power.effectType === 'heal_aura') {
      const prevHp = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + power.powerValue);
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
        this.hp = Math.min(this.maxHp, this.hp + Math.round(leftover * 0.4));
      }
      this.spawnPowerRing(power.color, 5, 0.55);
    } else if (power.effectType === 'dash_blink') {
      this.spawnPowerRing(power.color, 4, 0.4);
      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      const steps = Math.max(1, Math.ceil(power.powerValue));
      const stepDist = power.powerValue / steps;
      const glooCols = this.arenaBuilds.map((pb) => pb.glooColumns).filter(Boolean) as GlooColumnCollider[][];
      for (let s = 0; s < steps; s++) {
        let nx = this.playerPos.x + fwdX * stepDist;
        let nz = this.playerPos.z + fwdZ * stepDist;
        if (!this.barrierOpen) {
          nx = THREE.MathUtils.clamp(nx, -19.0, 19.0);
          nz = THREE.MathUtils.clamp(nz, -14.0, 14.0);
        } else {
          nx = THREE.MathUtils.clamp(nx, -276.0, 276.0);
          nz = THREE.MathUtils.clamp(nz, -14.0, 571.0);
        }
        const gCol = collideGlooColumnsHorizontal(glooCols, nx, this.playerPos.y, nz);
        const vCol = collideVoxelStructuresHorizontal(this.craftedStructures, gCol.x, this.playerPos.y, gCol.z);
        this.playerPos.x = vCol.x;
        this.playerPos.z = vCol.z;
      }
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
      if (this.stage === 'arena' && this.oppConnected && this.oppHp > 0 && this.oppTeam !== this.playerTeam) {
        const d = Math.hypot(this.oppPos.x - this.playerPos.x, this.oppPos.z - this.playerPos.z);
        if (d <= rad) {
          this.damageOpponent(power.powerValue, false);
          if (this.oppHp > 0 && d > 0.1) {
            this.oppPos.x = THREE.MathUtils.clamp(this.oppPos.x + ((this.oppPos.x - this.playerPos.x) / d) * 4, -260, 260);
            this.oppPos.z = THREE.MathUtils.clamp(this.oppPos.z + ((this.oppPos.z - this.playerPos.z) / d) * 4, 20, 560);
          }
        }
      }
      for (let i = this.arenaBuilds.length - 1; i >= 0; i--) {
        const b = this.arenaBuilds[i];
        if (Math.hypot(b.x - this.playerPos.x, b.z - this.playerPos.z) <= rad) {
          b.hp -= power.powerValue * 2;
          if (b.hp <= 0) {
            soundEngine.playGlooShatter();
            this.scene.remove(b.mesh);
            this.arenaBuilds.splice(i, 1);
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
      this.mats.wood += bonus;
      this.mats.stone += bonus;
      this.mats.metal += bonus;
      if (this.stage === 'arena') {
        const fwdX = -Math.sin(this.playerYaw);
        const fwdZ = -Math.cos(this.playerYaw);
        for (let w = 0; w < walls; w++) {
          const px = this.playerPos.x + fwdX * (w * 2.5);
          const pz = this.playerPos.z + fwdZ * (w * 2.5);
          const anchor = computeCurvedGlooAnchor(px, this.playerPos.y, pz, this.playerYaw, () => 0);
          if (anchor.centerZ >= 16) {
            const built = createCurvedMinecraftGlooWall(this.glooMaterials, 'metal', anchor);
            this.scene.add(built.group);
            this.arenaBuilds.push({
              id: `pwr_ab_${Date.now()}_${w}`,
              type: 'wall',
              mat: 'metal',
              x: anchor.centerX,
              y: anchor.centerY,
              z: anchor.centerZ,
              rotY: anchor.rotY,
              hp: 450,
              edited: false,
              mesh: built.group,
              glooColumns: built.columns,
            });
          }
        }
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
      if (this.stage === 'arena' && this.oppConnected && this.oppHp > 0 && this.oppTeam !== this.playerTeam) {
        if (Math.hypot(this.oppPos.x - this.playerPos.x, this.oppPos.z - this.playerPos.z) <= rad) {
          this.oppFrozenTimer = power.durationSec;
          this.damageOpponent(18, false);
        }
      }
    }

    this.emitHud(true);
  }

  private syncPlayerHandVisual() {
    const mode = CREATIVE_MODES.find((m) => m.id === this.activeModeId)!;
    if (this.stage === 'arena' && this.buildMode && mode.allowBuild) {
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

  public selectBuildPiece(_piece: BuildPieceType) {
    const mode = CREATIVE_MODES.find((m) => m.id === this.activeModeId)!;
    if (this.stage !== 'arena' || !mode.allowBuild) return;
    this.buildMode = true;
    this.isAiming = false;
    this.activeBuildPiece = 'wall';
    this.syncPlayerHandVisual();
    this.emitHud(true);
  }

  private tryInteractDevice() {
    for (const dev of this.devices) {
      if (Math.hypot(dev.x - this.playerPos.x, dev.z - this.playerPos.z) < 2.6) {
        dev.onUse();
        return;
      }
    }
  }

  private resolveBuildIndex(obj: THREE.Object3D): number {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      const idx = this.arenaBuilds.findIndex((b) => b.mesh === cur);
      if (idx >= 0) return idx;
      cur = cur.parent;
    }
    return -1;
  }

  private tryEditNearestWall() {
    for (let i = this.arenaBuilds.length - 1; i >= 0; i--) {
      const b = this.arenaBuilds[i];
      const nearCenter = Math.hypot(b.x - this.playerPos.x, b.z - this.playerPos.z) < 5.2;
      const nearCol = b.glooColumns?.some((c) => Math.hypot(c.x - this.playerPos.x, c.z - this.playerPos.z) < 3.6);
      if (nearCenter || nearCol) {
        this.scene.remove(b.mesh);
        this.arenaBuilds.splice(i, 1);
        this.mats[b.mat] += 5;
        soundEngine.playGlooShatter();
        this.showAnnouncement('Parede de Gel recolhida (+5 Gelo)!', 1.6);
        this.emitHud(true);
        return;
      }
    }
  }

  private getCurvedGlooPlacement() {
    return computeCurvedGlooAnchor(
      this.playerPos.x,
      this.playerPos.y,
      this.playerPos.z,
      this.playerYaw,
      () => 0
    );
  }

  private placeBuildPiece() {
    const mode = CREATIVE_MODES.find((m) => m.id === this.activeModeId)!;
    if (!mode.allowBuild || this.fireCooldown > 0) return;
    if (!mode.infiniteMats && this.mats[this.activeMaterial] < 10) return;

    const anchor = this.getCurvedGlooPlacement();
    const frontZ = anchor.centerZ - Math.cos(anchor.rotY) * 2.95;
    if (anchor.centerZ < 16 || frontZ < 16.5) return; // Don't build inside lobby

    const dup = this.arenaBuilds.find(
      (b) =>
        Math.hypot(b.x - anchor.centerX, b.z - anchor.centerZ) < 1.8 &&
        Math.abs(b.y - anchor.centerY) < 1.0 &&
        Math.abs(b.rotY - anchor.rotY) < 0.45
    );
    if (dup) return;

    if (!mode.infiniteMats) this.mats[this.activeMaterial] -= 10;
    this.fireCooldown = 0.14;
    soundEngine.playGlooPlace(this.activeMaterial);
    triggerRigBuildPulse(this.playerRig);

    const built = createCurvedMinecraftGlooWall(this.glooMaterials, this.activeMaterial, {
      centerX: anchor.centerX,
      centerY: anchor.centerY,
      centerZ: anchor.centerZ,
      rotY: anchor.rotY,
    });
    this.scene.add(built.group);

    const maxHp = this.activeMaterial === 'metal' ? 450 : this.activeMaterial === 'stone' ? 320 : 220;
    this.arenaBuilds.push({
      id: `ab_${Date.now()}_${Math.random()}`,
      type: 'wall',
      mat: this.activeMaterial,
      x: anchor.centerX,
      y: anchor.centerY,
      z: anchor.centerZ,
      rotY: anchor.rotY,
      hp: maxHp,
      edited: false,
      mesh: built.group,
      glooColumns: built.columns,
    });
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
        this.showAnnouncement(`Materiais insuficientes para ${recipe.name}!`, 2.2);
        return false;
      }
    }
    for (const [k, amt] of Object.entries(recipe.cost) as [VoxelMaterialType, number][]) {
      this.voxelMats[k] -= amt;
    }
    this.craftedItems[id] = (this.craftedItems[id] || 0) + recipe.outputCount;
    this.activeBlueprint = id;
    soundEngine.playChestOpen();
    this.showAnnouncement(`Craftado: +${recipe.outputCount}x ${recipe.name}!`, 2.5);
    if (buildNow) {
      this.placeActiveCraftedStructure();
    }
    this.emitHud(true);
    return true;
  }

  public placeActiveCraftedStructure(): boolean {
    const id = this.activeBlueprint;
    const stock = this.craftedItems[id] || 0;
    if (stock <= 0) {
      this.showAnnouncement('Sem estoque! Pressione [K] para abrir a Bancada de Crafting.', 2.2);
      return false;
    }
    if (!this.barrierOpen || this.playerPos.z < 16) {
      this.showAnnouncement('Entre na Arena para construir estruturas customizadas!', 2.4);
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
    const oz = Math.max(20, Math.round((this.playerPos.z + dirZ * dist) / 2) * 2);
    const oy = Math.max(0, Math.floor(this.playerPos.y / 2) * 2);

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
    soundEngine.playBlockImpact(built.primaryMat, !id.startsWith('voxel_'));
    triggerRigBuildPulse(this.playerRig);
    this.showAnnouncement(`${recipe.name} construída!`, 2.0);
    this.emitHud(true);
    return true;
  }

  private tryReload() {
    const slot = this.slots[this.activeSlot];
    if (!slot || slot.weapon.magSize === 0 || this.isReloading) return;
    if (slot.ammoInMag >= slot.weapon.magSize || slot.reserveAmmo <= 0) return;
    const mode = CREATIVE_MODES.find((m) => m.id === this.activeModeId)!;
    this.isReloading = true;
    const total = Math.max(0.1, slot.weapon.reloadTime / mode.reloadMultiplier);
    this.reloadTotal = total;
    this.reloadTimer = total;
  }

  private tryFireOrUse() {
    if (this.fireCooldown > 0 || this.isReloading) return;
    const slot = this.slots[this.activeSlot];
    if (!slot) return;
    const w = slot.weapon;
    const mode = CREATIVE_MODES.find((m) => m.id === this.activeModeId)!;

    if (w.type === 'shield') {
      if (this.shield >= 100) return;
      this.shield = Math.min(100, this.shield + 50);
      soundEngine.playShieldSip();
      slot.count--;
      if (slot.count <= 0) {
        this.slots[this.activeSlot] = null;
        this.selectSlot(0);
      }
      this.fireCooldown = 0.5;
      return;
    }

    if (w.type === 'medkit') {
      if (this.hp >= this.maxHp) return;
      this.hp = Math.min(this.maxHp, this.hp + 75);
      soundEngine.playShieldSip();
      slot.count--;
      if (slot.count <= 0) {
        this.slots[this.activeSlot] = null;
        this.selectSlot(0);
      }
      this.fireCooldown = 0.5;
      return;
    }

    if (w.type === 'fist') {
      const pk = CREATIVE_FISTS.find((p) => p.id === this.activeFistId)!;
      this.fireCooldown = 1 / (w.fireRate * pk.speedMultiplier);
      this.swingDuration = Math.max(0.12, 0.28 / pk.speedMultiplier);
      this.swingTimer = this.swingDuration;
      this.combatFaceTimer = 0.45;
      soundEngine.playGunshot('fist');
      this.spawnFistShockwave();
      this.performFistStrike(pk.structureDamage);
      return;
    }

    const infAmmo = this.infiniteAmmo || this.adminInfiniteAmmoTimer > 0;
    if (infAmmo && slot.ammoInMag <= 0) {
      slot.ammoInMag = w.magSize;
    }

    if (slot.ammoInMag <= 0) {
      this.tryReload();
      return;
    }

    if (!infAmmo) {
      slot.ammoInMag--;
    }
    this.fireCooldown = 1 / w.fireRate;
    this.combatFaceTimer = 0.48;
    soundEngine.playGunshot(w.type === 'flamethrower' || w.type === 'darts' ? 'smg' : w.type);
    triggerRigShoot(this.playerRig, w.type === 'shotgun' || w.type === 'sniper' ? 1.0 : 0.72);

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

    for (let p = 0; p < w.pellets; p++) {
      this.fireBullet(w, mode.damageMultiplier);
    }

    if (!infAmmo && slot.ammoInMag === 0 && slot.reserveAmmo > 0) this.tryReload();
  }

  private spawnFistShockwave() {
    const fistId = this.loadout.fistId || this.loadout.pickaxeId || 'punho_padrao';
    const fist = FISTS.find((f) => f.id === fistId) || FISTS[0];
    const dirX = -Math.sin(this.playerYaw);
    const dirZ = -Math.cos(this.playerYaw);
    const geo = new THREE.RingGeometry(0.12, 0.38, 12);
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

  private performFistStrike(structDmg: number) {
    const dirX = -Math.sin(this.playerYaw);
    const dirZ = -Math.cos(this.playerYaw);
    const hx = this.playerPos.x + dirX * 2.2;
    const hz = this.playerPos.z + dirZ * 2.2;

    // Mine nearby Voxel Resource Nodes
    for (const node of this.voxelNodes) {
      if (node.collected) continue;
      if (Math.hypot(node.x - hx, node.z - hz) < 2.8 && Math.abs(node.y - this.playerPos.y) < 3.0) {
        node.hp -= structDmg;
        this.voxelMats[node.kind] += 2;
        if (node.hp <= 0) {
          node.collected = true;
          node.mesh.visible = false;
          node.respawnTimer = 16;
          this.voxelMats[node.kind] += 2;
          soundEngine.playStructureDestroy(node.kind, false);
        } else {
          soundEngine.playBlockImpact(node.kind, false);
        }
        this.showAnnouncement(`+2 ${VOXEL_MAT_INFO[node.kind].name}`, 1.4);
        return;
      }
    }

    // Break player/crafted voxel structures
    for (let i = this.craftedStructures.length - 1; i >= 0; i--) {
      const st = this.craftedStructures[i];
      const hitBox = st.colliders.some(
        (c) =>
          hx >= c.minX - 1.2 &&
          hx <= c.maxX + 1.2 &&
          hz >= c.minZ - 1.2 &&
          hz <= c.maxZ + 1.2 &&
          this.playerPos.y >= c.minY - 2.2 &&
          this.playerPos.y <= c.maxY + 2.2
      );
      if (hitBox) {
        st.hp -= structDmg;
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

    for (let i = this.arenaBuilds.length - 1; i >= 0; i--) {
      const b = this.arenaBuilds[i];
      const hitCenter = Math.hypot(b.x - hx, b.z - hz) < 2.8 && Math.abs(b.y - this.playerPos.y) < 3.5;
      const hitCol = b.glooColumns?.some(
        (c) => Math.hypot(c.x - hx, c.z - hz) < 2.2 && this.playerPos.y >= c.minY - 2.0 && this.playerPos.y <= c.maxY + 1.5
      );
      if (hitCenter || hitCol) {
        b.hp -= structDmg;
        if (b.hp <= 0) {
          soundEngine.playGlooShatter();
          this.scene.remove(b.mesh);
          this.arenaBuilds.splice(i, 1);
        } else {
          soundEngine.playGlooPlace(b.mat);
        }
        return;
      }
    }

    if (this.oppConnected && Math.hypot(this.oppPos.x - hx, this.oppPos.z - hz) < 2.3) {
      const frenzyMult = this.activePowerEffect === 'damage_frenzy' && this.powerActiveTimer > 0 ? this.activePowerValue : 1;
      this.damageOpponent(Math.round(25 * frenzyMult), false);
    }
  }

  private fireBullet(w: WeaponDef, dmgMult: number) {
    _rayOrigin.copy(this.camera.position);
    this.camera.getWorldDirection(_rayDir);
    const adsFactor = w.type === 'sniper' ? 0.18 : w.type === 'shotgun' ? 0.68 : 0.26;
    const spread = (this.isAiming ? w.spread * adsFactor : w.spread) * (this.isCrouching ? 0.68 : 1);
    _rayDir.x += (Math.random() - 0.5) * spread * 2;
    _rayDir.y += (Math.random() - 0.5) * spread * 2;
    _rayDir.z += (Math.random() - 0.5) * spread * 2;
    _rayDir.normalize();

    let bestDist = w.range;
    let hitOpp = false;
    let isHeadshot = false;
    let hitBuildIdx = -1;
    let hitCraftedIdx = -1;

    if (this.oppConnected && this.oppHp > 0 && this.oppTeam !== this.playerTeam) {
      _v1.set(this.oppPos.x, this.oppPos.y + 1.15, this.oppPos.z);
      _v2.copy(_v1).sub(_rayOrigin);
      const t = _v2.dot(_rayDir);
      if (t >= 1.2 && t <= bestDist) {
        const closest = _v1.copy(_rayOrigin).addScaledVector(_rayDir, t);
        const horiz = Math.hypot(closest.x - this.oppPos.x, closest.z - this.oppPos.z);
        const dy = closest.y - this.oppPos.y;
        if (horiz < 0.7 && dy >= 0 && dy <= 2.15) {
          bestDist = t;
          hitOpp = true;
          isHeadshot = dy >= 1.4;
        }
      }
    }

    if (this.arenaBuilds.length > 0) {
      this.raycaster.set(_rayOrigin, _rayDir);
      this.raycaster.far = bestDist;
      const meshes = this.arenaBuilds.map((b) => b.mesh);
      const hits = this.raycaster.intersectObjects(meshes, true);
      if (hits.length > 0 && hits[0].distance < bestDist) {
        bestDist = hits[0].distance;
        hitOpp = false;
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
        hitOpp = false;
        hitBuildIdx = -1;
        const mIdx = allMeshes.indexOf(hits[0].object as THREE.Mesh);
        if (mIdx >= 0) hitCraftedIdx = ownerIdx[mIdx];
      }
    }

    const start = _v1.set(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z);
    const end = _v2.copy(_rayOrigin).addScaledVector(_rayDir, bestDist);
    this.spawnTracer(start, end, w.type === 'flamethrower' ? '#F97316' : '#FDE047');

    if (hitOpp) {
      const frenzyMult =
        this.activePowerEffect === 'damage_frenzy' && this.powerActiveTimer > 0 ? this.activePowerValue : 1;
      const adminMult = this.adminDamageMultTimer > 0 ? 3 : 1;
      const dmg =
        this.oneShotKill || this.adminOneShotTimer > 0
          ? 999
          : Math.round(w.damage * dmgMult * frenzyMult * adminMult * (isHeadshot ? 1.6 : 1));
      this.damageOpponent(dmg, isHeadshot);
    } else if (hitCraftedIdx >= 0) {
      const st = this.craftedStructures[hitCraftedIdx];
      st.hp -= w.damage;
      if (st.hp <= 0) {
        soundEngine.playStructureDestroy(st.primaryMat, !st.blueprintId.startsWith('voxel_'));
        this.scene.remove(st.group);
        this.craftedStructures.splice(hitCraftedIdx, 1);
      }
    } else if (hitBuildIdx >= 0) {
      const b = this.arenaBuilds[hitBuildIdx];
      b.hp -= w.damage;
      if (b.hp <= 0) {
        soundEngine.playGlooShatter();
        this.scene.remove(b.mesh);
        this.arenaBuilds.splice(hitBuildIdx, 1);
      }
    }
  }

  private damageOpponent(dmg: number, isHeadshot: boolean) {
    const mode = CREATIVE_MODES.find((m) => m.id === this.activeModeId)!;
    let rem = dmg;
    let hitShield = false;
    if (this.oppShield > 0) {
      hitShield = true;
      const abs = Math.min(this.oppShield, rem);
      this.oppShield -= abs;
      rem -= abs;
    }
    if (rem > 0 && !mode.infiniteHp) {
      this.oppHp = Math.max(0, this.oppHp - rem);
    }

    this.hitMarkerAt = performance.now();
    this.hitMarkerKill = this.oppHp <= 0;
    this.hitMarkerHeadshot = isHeadshot;
    this.hitMarkerShield = hitShield && rem === 0;
    soundEngine.playHitmarker(this.hitMarkerKill);

    const vampireRatio =
      this.activePowerEffect === 'vampire_drain' && this.powerActiveTimer > 0
        ? this.activePowerValue
        : this.adminVampireTimer > 0
        ? 0.5
        : 0;
    if (vampireRatio > 0) {
      const drain = Math.max(1, Math.round(dmg * vampireRatio));
      const beforeHp = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + drain);
      const overflow = drain - (this.hp - beforeHp);
      if (overflow > 0) {
        this.shield = Math.min(100, this.shield + overflow);
      }
    }

    this.emitHud(true);

    if (this.settings.damageNumbers) {
      _v1.set(this.oppPos.x, this.oppPos.y + 1.9, this.oppPos.z).project(this.camera);
      if (_v1.z < 1) {
        this.onDamagePopup({
          id: `dp_${Math.random()}`,
          amount: dmg,
          isShield: hitShield && rem === 0,
          isHeadshot,
          x: (_v1.x * 0.5 + 0.5) * 100,
          y: (-_v1.y * 0.5 + 0.5) * 100,
          createdAt: performance.now(),
        });
      }
    }

    if (mode.allowBuild && this.clock.getElapsedTime() - this.oppCoverAt > 4.5) {
      this.oppCoverAt = this.clock.getElapsedTime();
      this.spawnBotBuild();
    }

    if (this.oppHp <= 0) {
      this.playerElims++;
      if (mode.respawn) {
        this.oppHp = this.maxHp;
        this.oppShield = mode.baseShield;
        this.oppPos.set((Math.random() - 0.5) * 20, 0, 80);
        this.showAnnouncement('Oponente eliminado! Reaparecendo (Modo Prática)...', 2.0);
      } else {
        this.endRound(this.playerName);
      }
    }
  }

  private spawnBotBuild() {
    const dir = Math.atan2(this.playerPos.x - this.oppPos.x, this.playerPos.z - this.oppPos.z);
    const rotY = dir + Math.PI;
    const built = createCurvedMinecraftGlooWall(this.glooMaterials, 'stone', {
      centerX: this.oppPos.x,
      centerY: Math.max(0, this.oppPos.y),
      centerZ: Math.max(20, this.oppPos.z),
      rotY,
    });
    this.scene.add(built.group);
    soundEngine.playGlooPlace('stone');
    this.arenaBuilds.push({
      id: `botb_${Math.random()}`,
      type: 'wall',
      mat: 'stone',
      x: this.oppPos.x,
      y: Math.max(0, this.oppPos.y),
      z: Math.max(20, this.oppPos.z),
      rotY,
      hp: 320,
      edited: false,
      mesh: built.group,
      glooColumns: built.columns,
    });
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, col: string) {
    const dist = start.distanceTo(end);
    if (dist < 0.5) return;
    const geo = new THREE.CylinderGeometry(0.035, 0.035, dist, 5);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).lerp(end, 0.5);
    mesh.lookAt(end);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.08 });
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
    if (y > 0.1) {
      const glooCols = this.arenaBuilds.map((pb) => pb.glooColumns).filter(Boolean) as GlooColumnCollider[][];
      if (getGlooColumnsFloorHeight(glooCols, x, z, y) > 0.1) {
        return 'crystal';
      }
    }
    if (!this.barrierOpen || z < 15.5) return 'metal';
    if (y > 0.5) return 'rock';
    return 'road';
  }

  private getFloorHeight(x: number, z: number, curY: number): number {
    let h = 0;
    const glooCols = this.arenaBuilds.map((pb) => pb.glooColumns).filter(Boolean) as GlooColumnCollider[][];
    const glooFloor = getGlooColumnsFloorHeight(glooCols, x, z, curY);
    if (glooFloor > h) h = glooFloor;
    const voxFloor = getVoxelStructuresFloorHeight(this.craftedStructures, x, z, curY);
    return Math.max(h, voxFloor);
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

    if (this.announcementTimer > 0) {
      this.announcementTimer -= dt;
      if (this.announcementTimer <= 0) this.announcement = null;
    }

    for (let i = 0; i < this.plantedFlags.length; i++) {
      this.plantedFlags[i].clothMesh.rotation.y = Math.sin(t * 7.5 + i) * 0.22;
    }

    if (this.stage === 'victory' && this.winnerName === this.playerName) {
      animateCharacterRig(this.playerRig, t, 'booyah', undefined, 0, dt, false);
    } else if (!this.menuPaused && !this.worldPaused && this.stage !== 'victory') {
      this.updateLobbyFlow(dt);
      this.updatePlayer(dt, t);
      this.updateOpponent(dt, t);
      this.updateAimAssistAndReticle(dt);
      this.updateTracers(dt);
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    if (performance.now() - this.lastHudEmit > 60) {
      this.emitHud(false);
    }

    if (this.isSoftwareGl) this.frameId = afterDraw(this.renderer, this.loop);
    else this.frameId = requestAnimationFrame(this.loop);
  };

  private updateLobbyFlow(dt: number) {
    if (this.stage === 'lobby_waiting') {
      this.botJoinTimer -= dt;
      if (this.botJoinTimer <= 0) {
        this.oppConnected = true;
        this.oppRig.root.visible = true;
        this.playersConnected = 2;
        this.stage = 'lobby_ready';
        this.countdownSec = 5;
        this.redrawInfoSign();
        this.showAnnouncement('2/2 Jogadores prontos! Escolha seu modo e kit!', 2.5);
        // Auto start countdown shortly after 2/2 ready
        window.setTimeout(() => {
          if (!this.disposed && this.stage === 'lobby_ready') {
            this.stage = 'countdown';
            this.countdownSec = 5;
            this.redrawInfoSign();
          }
        }, 2500);
      }
    } else if (this.stage === 'countdown') {
      const prevCeil = Math.ceil(this.countdownSec);
      this.countdownSec -= dt;
      if (Math.ceil(this.countdownSec) !== prevCeil) {
        this.redrawInfoSign();
        if (this.countdownSec > 0) soundEngine.playUiClick();
      }
      if (this.countdownSec <= 0) {
        this.openBarriersAndEnterArena();
      }
    } else if (this.stage === 'arena' && !this.infiniteTime) {
      this.matchTimerSec -= dt;
      if (this.matchTimerSec <= 0) {
        const winner = this.hp + this.shield >= this.oppHp + this.oppShield ? this.playerName : this.oppName;
        this.endRound(winner);
      }
    }
  }

  private updatePlayer(dt: number, t: number) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.swingTimer > 0) this.swingTimer -= dt;
    if (this.emoteTimer > 0) this.emoteTimer = Math.max(0, this.emoteTimer - dt);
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
    if (this.powerActiveTimer > 0) {
      this.powerActiveTimer -= dt;
      if (this.activePowerEffect === 'heal_aura' && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + 5 * dt);
      }
      if (this.powerActiveTimer <= 0) {
        this.powerActiveTimer = 0;
        this.activePowerEffect = null;
        this.activePowerValue = 0;
      }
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

    const mode = CREATIVE_MODES.find((m) => m.id === this.activeModeId)!;
    if (this.isMouseDown && this.stage === 'arena' && this.isPointerLocked) {
      if (this.buildMode && this.settings.turboBuild) this.placeBuildPiece();
      else if (!this.buildMode) {
        const s = this.slots[this.activeSlot];
        if (s && (s.weapon.type === 'ar' || s.weapon.type === 'smg' || s.weapon.type === 'flamethrower' || s.weapon.type === 'darts' || s.weapon.type === 'fist')) {
          this.tryFireOrUse();
        }
      }
    }

    const kb = this.settings.keybinds;
    let moveF = 0;
    let moveR = 0;
    if (this.keys[kb.forward]) moveF += 1;
    if (this.keys[kb.backward]) moveF -= 1;
    if (this.keys[kb.right]) moveR += 1;
    if (this.keys[kb.left]) moveR -= 1;

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);

    let dx = fwdX * moveF + rightX * moveR;
    let dz = fwdZ * moveF + rightZ * moveR;
    const len = Math.hypot(dx, dz);
    if (len > 0) {
      dx /= len;
      dz /= len;
      if (this.emoteTimer > 0) {
        this.emoteTimer = 0;
        soundEngine.stopEmoteMusic();
      }
    }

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
    const activeWType = this.slots[this.activeSlot]?.weapon.type || 'fist';
    const weaponWeightMult = this.buildMode ? 1.06 : activeWType === 'fist' ? 1.16 : activeWType === 'smg' ? 1.04 : activeWType === 'sniper' ? 0.94 : 1.0;
    const isSprint =
      (this.settings.autoSprint || !!this.keys[kb.sprint]) &&
      len > 0 &&
      moveF >= 0 &&
      !this.isAiming &&
      !this.isCrouching &&
      !this.isSliding;
    this.isSprinting = isSprint;

    let targetSpeed = 0;
    let moveX = dx;
    let moveZ = dz;
    const powerSpeedMult =
      (this.activePowerEffect === 'speed_overdrive' && this.powerActiveTimer > 0 ? this.activePowerValue : 1) *
      (this.adminSpeedBoostTimer > 0 ? 2.2 : 1);
    const totalSpeedMult = mode.speedMultiplier * this.adminSpeedBoost * weaponWeightMult * powerSpeedMult;
    if (this.isSliding) {
      targetSpeed = (12.8 + 7.8 * (this.slideTimer / 0.85)) * totalSpeedMult;
      moveX = this.slideDirX;
      moveZ = this.slideDirZ;
    } else if (this.slideJumpBoost > 0 && !this.onGround) {
      targetSpeed = 13.8 * totalSpeedMult;
      moveX = len > 0 ? dx * 0.45 + this.slideDirX * 0.55 : this.slideDirX;
      moveZ = len > 0 ? dz * 0.45 + this.slideDirZ * 0.55 : this.slideDirZ;
      const ml = Math.hypot(moveX, moveZ) || 1;
      moveX /= ml;
      moveZ /= ml;
    } else if (this.isCrouching) {
      targetSpeed = len > 0 ? 4.9 * mode.speedMultiplier * this.adminSpeedBoost : 0;
    } else if (this.isAiming) {
      targetSpeed = len > 0 ? 5.6 * mode.speedMultiplier * this.adminSpeedBoost : 0;
    } else if (len > 0) {
      targetSpeed = (isSprint ? 11.8 : 8.5) * totalSpeedMult;
    }

    const desiredVx = moveX * targetSpeed;
    const desiredVz = moveZ * targetSpeed;
    const accelLambda = this.isSliding ? 26 : this.onGround ? (len > 0 ? 20 : 18) : 9.5;
    const velBlend = 1 - Math.exp(-accelLambda * dt);
    this.playerVel.x = THREE.MathUtils.lerp(this.playerVel.x, desiredVx, velBlend);
    this.playerVel.z = THREE.MathUtils.lerp(this.playerVel.z, desiredVz, velBlend);

    let nx = this.playerPos.x + this.playerVel.x * dt;
    let nz = this.playerPos.z + this.playerVel.z * dt;

    // Bounds inside Lobby vs Colossal 560x560 Arena
    if (!this.barrierOpen) {
      nx = THREE.MathUtils.clamp(nx, -19.0, 19.0);
      nz = THREE.MathUtils.clamp(nz, -14.0, 14.0);
    } else {
      nx = THREE.MathUtils.clamp(nx, -276.0, 276.0);
      nz = THREE.MathUtils.clamp(nz, -14.0, 571.0);
    }

    // Collide against static secret wall & arena pillars
    for (const sc of this.staticColliders) {
      if (nx > sc.minX - 0.5 && nx < sc.maxX + 0.5 && nz > sc.minZ - 0.5 && nz < sc.maxZ + 0.5) {
        if (Math.abs(this.playerPos.z - sc.minZ) > Math.abs(this.playerPos.z - sc.maxZ)) nz = sc.maxZ + 0.5;
        else nz = sc.minZ - 0.5;
      }
    }

    const glooCols = this.arenaBuilds.map((pb) => pb.glooColumns).filter(Boolean) as GlooColumnCollider[][];
    const glooCol = collideGlooColumnsHorizontal(glooCols, nx, this.playerPos.y, nz);
    nx = glooCol.x;
    nz = glooCol.z;

    const voxCol = collideVoxelStructuresHorizontal(this.craftedStructures, nx, this.playerPos.y, nz);
    nx = voxCol.x;
    nz = voxCol.z;

    this.playerPos.x = nx;
    this.playerPos.z = nz;

    // Update & auto-collect Voxel Resource Nodes
    for (const node of this.voxelNodes) {
      if (node.collected) {
        node.respawnTimer -= dt;
        if (node.respawnTimer <= 0) {
          node.collected = false;
          node.hp = node.maxHp;
          node.mesh.visible = true;
        }
      } else {
        const cube = node.mesh.children[0];
        if (cube) {
          cube.rotation.y += dt * 1.45;
          cube.position.y = 0.95 + Math.sin(t * 2.8 + node.x) * 0.14;
        }
        if (Math.hypot(node.x - this.playerPos.x, node.z - this.playerPos.z) < 2.1 && Math.abs(node.y - this.playerPos.y) < 2.6) {
          node.collected = true;
          node.mesh.visible = false;
          node.respawnTimer = 16;
          this.voxelMats[node.kind] += 3;
          soundEngine.playUiClick();
          this.showAnnouncement(`+3 ${VOXEL_MAT_INFO[node.kind].name} coletado!`, 1.8);
        }
      }
    }

    const wasOnGround = this.onGround;
    const powerGravityMult =
      (this.activePowerEffect === 'gravity_leap' && this.powerActiveTimer > 0 ? 0.52 : 1) *
      (this.adminGravityTimer > 0 ? 0.42 : 1);
    this.playerVel.y -= 26 * this.gravityMultiplier * powerGravityMult * dt;
    this.playerPos.y += this.playerVel.y * dt;
    const floorY = this.getFloorHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y);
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
        soundEngine.playFootstep(this.getCurrentSurface(), isSprint);
        this.stepTimer = isSprint ? 0.27 : this.isCrouching ? 0.50 : 0.38;
      }
    } else {
      this.stepTimer = 0.08;
    }

    const building = this.stage === 'arena' && this.buildMode && mode.allowBuild;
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

    const swingPhase = 1 - Math.min(1, Math.max(0, this.swingTimer / Math.max(0.08, this.swingDuration)));
    if (this.swingTimer > 0) animateCharacterRig(this.playerRig, t, 'swing', undefined, swingPhase, dt, building);
    else if (this.emoteTimer > 0) {
      const em = EMOTES.find((e) => e.id === this.loadout.emoteId) || EMOTES[0];
      animateCharacterRig(this.playerRig, t, 'emote', em.animId, 1 - this.emoteTimer / 2.8, dt, false);
    }
    else if (this.isSliding) animateCharacterRig(this.playerRig, t, 'slide', undefined, 0, dt, building);
    else if (!this.onGround) animateCharacterRig(this.playerRig, t, 'jump', undefined, 0, dt, building);
    else if (this.isCrouching) animateCharacterRig(this.playerRig, len > 0 ? t : 0, 'crouch', undefined, 0, dt, building);
    else if (this.isAiming && !building) animateCharacterRig(this.playerRig, t, 'aim', undefined, 0, dt, false);
    else if (isSprint && horizSpeedNow > 2.5) animateCharacterRig(this.playerRig, t * mode.speedMultiplier * weaponWeightMult, 'sprint', undefined, 0, dt, building);
    else if (horizSpeedNow > 0.9) animateCharacterRig(this.playerRig, t * mode.speedMultiplier, 'run', undefined, 0, dt, building);
    else animateCharacterRig(this.playerRig, t, 'idle', undefined, 0, dt, building);

    // Curved Gloo Wall Ghost preview in Arena
    if (this.stage === 'arena' && this.buildMode && mode.allowBuild) {
      const anchor = this.getCurvedGlooPlacement();
      const frontZ = anchor.centerZ - Math.cos(anchor.rotY) * 2.95;
      const canAfford = mode.infiniteMats || this.mats[this.activeMaterial] >= 10;
      this.ghostGlooGroup.visible = anchor.centerZ >= 16 && frontZ >= 16.5;
      this.ghostGlooGroup.position.set(anchor.centerX, anchor.centerY, anchor.centerZ);
      this.ghostGlooGroup.rotation.y = anchor.rotY;
      setGlooGhostMaterial(
        this.ghostGlooGroup,
        canAfford ? this.glooMaterials.ghostValid : this.glooMaterials.ghostInvalid
      );
    } else {
      this.ghostGlooGroup.visible = false;
    }
  }

  private updateOpponent(dt: number, t: number) {
    if (!this.oppConnected) return;

    if (this.stage !== 'arena') {
      // Idle / wander slightly inside Lobby
      this.oppAiTimer -= dt;
      if (this.oppAiTimer <= 0) {
        this.oppAiTimer = 2.5;
        this.oppTarget.set(6 + Math.random() * 7, 0, -6 + Math.random() * 10);
      }
      const dx = this.oppTarget.x - this.oppPos.x;
      const dz = this.oppTarget.z - this.oppPos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.6) {
        this.oppYaw = Math.atan2(dx, dz);
        this.oppPos.x += (dx / d) * 3.8 * dt;
        this.oppPos.z += (dz / d) * 3.8 * dt;
        animateCharacterRig(this.oppRig, t, 'run', undefined, 0, dt);
      } else {
        animateCharacterRig(this.oppRig, t, 'idle', undefined, 0, dt);
      }
      this.oppRig.root.position.copy(this.oppPos);
      this.oppRig.root.rotation.y = this.oppYaw;
      return;
    }

    if (this.oppFrozenTimer > 0) {
      this.oppFrozenTimer = Math.max(0, this.oppFrozenTimer - dt);
      animateCharacterRig(this.oppRig, t, 'idle', undefined, 0, dt);
      return;
    }

    // Combat AI inside Arena
    if (this.oppHp <= 0 || this.oppTeam === this.playerTeam || this.botFrozen) {
      animateCharacterRig(this.oppRig, t, 'idle', undefined, 0, dt);
      return;
    }

    const dx = this.playerPos.x - this.oppPos.x;
    const dz = this.playerPos.z - this.oppPos.z;
    const dist = Math.hypot(dx, dz);
    this.oppYaw = Math.atan2(dx, dz);

    const strafe = Math.sin(t * 2.2) * 5.2;
    const approach = dist > 16 ? 5.5 : dist < 8 ? -3.0 : 0;
    let nextOppX = THREE.MathUtils.clamp(
      this.oppPos.x + (Math.sin(this.oppYaw) * approach + Math.cos(this.oppYaw) * strafe) * dt,
      -260,
      260
    );
    let nextOppZ = THREE.MathUtils.clamp(
      this.oppPos.z + (Math.cos(this.oppYaw) * approach - Math.sin(this.oppYaw) * strafe) * dt,
      20,
      560
    );
    const oppCol = collideGlooColumnsHorizontal(
      this.arenaBuilds.map((pb) => pb.glooColumns).filter(Boolean) as GlooColumnCollider[][],
      nextOppX,
      this.oppPos.y,
      nextOppZ
    );
    this.oppPos.x = oppCol.x;
    this.oppPos.z = oppCol.z;
    this.oppRig.root.position.copy(this.oppPos);
    this.oppRig.root.rotation.y = this.oppYaw;
    animateCharacterRig(this.oppRig, t, dist < 48 ? 'aim' : 'run', undefined, 0, dt);

    this.oppFireCooldown -= dt;
    if (this.oppFireCooldown <= 0 && dist < 50) {
      const mode = CREATIVE_MODES.find((m) => m.id === this.activeModeId)!;
      this.oppFireCooldown = 0.55 + Math.random() * 0.45;
      triggerRigShoot(this.oppRig, 0.78);
      const start = _v1.set(this.oppPos.x, this.oppPos.y + 1.4, this.oppPos.z);
      const end = _v2.set(this.playerPos.x, this.playerPos.y + 1.25, this.playerPos.z);

      // Check build wall block
      _rayDir.copy(end).sub(start);
      const rDist = _rayDir.length();
      _rayDir.normalize();
      if (this.arenaBuilds.length > 0 || this.craftedStructures.length > 0) {
        this.raycaster.set(start, _rayDir);
        this.raycaster.far = rDist;
        const meshes = this.arenaBuilds.map((b) => b.mesh);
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
            const b = this.arenaBuilds[idx];
            b.hp -= 22;
            if (b.hp <= 0) {
              soundEngine.playGlooShatter();
              this.scene.remove(b.mesh);
              this.arenaBuilds.splice(idx, 1);
            }
          } else {
            const cIdx = craftedMeshes.indexOf(hitObj);
            if (cIdx >= 0) {
              const stIdx = craftedOwners[cIdx];
              const st = this.craftedStructures[stIdx];
              st.hp -= 22;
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

      this.spawnTracer(start, end, '#FB7185');
      if (Math.random() < 0.42 && !this.godMode && this.adminGodTimer <= 0 && !mode.infiniteHp) {
        const dmg = Math.round(16 * mode.damageMultiplier);
        let rem = dmg;
        if (this.shield > 0) {
          const abs = Math.min(this.shield, rem);
          this.shield -= abs;
          rem -= abs;
        }
        if (rem > 0) this.hp = Math.max(0, this.hp - rem);
        this.damageFlashAt = performance.now();
        const dx = this.oppPos.x - this.playerPos.x;
        const dz = this.oppPos.z - this.playerPos.z;
        const fwdX = -Math.sin(this.playerYaw);
        const fwdZ = -Math.cos(this.playerYaw);
        const rightX = Math.cos(this.playerYaw);
        const rightZ = -Math.sin(this.playerYaw);
        this.damageAngleRad = Math.atan2(dx * rightX + dz * rightZ, dx * fwdX + dz * fwdZ);
        if (this.hp <= 0) {
          this.oppElims++;
          if (mode.respawn) {
            this.hp = this.maxHp;
            this.shield = mode.baseShield;
            this.playerPos.set(0, 0, 26);
          } else {
            this.endRound(this.oppName);
          }
        }
        this.emitHud(true);
      }
    }
  }

  private updateTracers(dt: number) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) {
        this.scene.remove(this.tracers[i].mesh);
        this.tracers[i].mesh.geometry.dispose();
        (this.tracers[i].mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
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

    // Admin Event: Restore Time-of-Day after temporary weather event
    if (this.adminWeatherTimer > 0) {
      this.adminWeatherTimer -= dt;
      if (this.adminWeatherTimer <= 0) {
        this.adminWeatherTimer = 0;
        const tod = this.timeOfDay;
        if (tod === 'dia') {
          this.scene.background = new THREE.Color('#60A5FA');
          (this.scene.fog as THREE.FogExp2).color.set('#60A5FA');
          this.sunLight.color.set('#FFFBEB');
          this.sunLight.intensity = 1.65;
          this.hemiLight.intensity = 0.9;
        } else if (tod === 'entardecer') {
          this.scene.background = new THREE.Color('#F97316');
          (this.scene.fog as THREE.FogExp2).color.set('#EA580C');
          this.sunLight.color.set('#FDBA74');
          this.sunLight.intensity = 1.25;
          this.hemiLight.intensity = 0.65;
        } else {
          this.scene.background = new THREE.Color('#090D1F');
          (this.scene.fog as THREE.FogExp2).color.set('#090D1F');
          this.sunLight.color.set('#93C5FD');
          this.sunLight.intensity = 0.55;
          this.hemiLight.intensity = 0.45;
        }
      }
    }

    // Admin Event: Meteor Shower in Arena
    if (this.adminMeteorTimer > 0) {
      this.adminMeteorTimer = Math.max(0, this.adminMeteorTimer - dt);
      this.adminMeteorSpawnCd -= dt;
      if (this.adminMeteorSpawnCd <= 0) {
        this.adminMeteorSpawnCd = 0.45;
        const ang = Math.random() * Math.PI * 2;
        const dist = 6 + Math.random() * 24;
        const mx = THREE.MathUtils.clamp(this.playerPos.x + Math.cos(ang) * dist, -260, 260);
        const mz = THREE.MathUtils.clamp(this.playerPos.z + Math.sin(ang) * dist, this.barrierOpen ? 20 : -12, this.barrierOpen ? 550 : 12);
        const mMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.9, 10, 8),
          new THREE.MeshBasicMaterial({ color: '#F97316' })
        );
        mMesh.position.set(mx + 9, this.playerPos.y + 38, mz + 5);
        this.scene.add(mMesh);
        this.adminMeteors.push({
          mesh: mMesh,
          x: mx + 9,
          y: this.playerPos.y + 38,
          z: mz + 5,
          vx: -5.5,
          vy: -28,
          vz: -3,
        });
      }
    }
    for (let i = this.adminMeteors.length - 1; i >= 0; i--) {
      const m = this.adminMeteors[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      m.mesh.position.set(m.x, m.y, m.z);
      if (m.y <= 0.4) {
        this.scene.remove(m.mesh);
        m.mesh.geometry.dispose();
        (m.mesh.material as THREE.Material).dispose();
        this.adminMeteors.splice(i, 1);
        this.triggerAdminExplosion(m.x, 0.4, m.z, 7.5, 42);
      }
    }

    // Admin Event: Lightning Storm
    if (this.adminLightningTimer > 0) {
      this.adminLightningTimer = Math.max(0, this.adminLightningTimer - dt);
      this.adminLightningCd -= dt;
      if (this.adminLightningCd <= 0) {
        this.adminLightningCd = 1.1;
        const targetOpp = this.oppConnected && this.oppHp > 0 && this.oppTeam !== this.playerTeam;
        const lx = targetOpp ? this.oppPos.x : this.playerPos.x + (Math.random() - 0.5) * 26;
        const lz = targetOpp ? this.oppPos.z : this.playerPos.z + (Math.random() - 0.5) * 26;
        const bolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.4, 42, 8),
          new THREE.MeshBasicMaterial({ color: '#7DD3FC', transparent: true, opacity: 0.92 })
        );
        bolt.position.set(lx, 21, lz);
        this.scene.add(bolt);
        this.adminLightningBolts.push({ mesh: bolt, life: 0.26 });
        this.spawnPowerRing('#38BDF8', 5.5, 0.45, lx, 0.2, lz);
        soundEngine.playExplosion();
        if (targetOpp) {
          this.damageOpponent(28, false);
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
    for (let i = this.adminExplosions.length - 1; i >= 0; i--) {
      const ex = this.adminExplosions[i];
      ex.life -= dt;
      const frac = Math.max(0, ex.life / ex.maxLife);
      (ex.mesh.material as THREE.MeshBasicMaterial).opacity = frac * 0.85;
      ex.mesh.scale.addScalar(dt * 16);
      if (ex.life <= 0) {
        this.scene.remove(ex.mesh);
        ex.mesh.geometry.dispose();
        (ex.mesh.material as THREE.Material).dispose();
        this.adminExplosions.splice(i, 1);
      }
    }
  }

  private getActiveScopeLevel(): 'none' | 'red_dot' | '2x' | '4x' | '8x' {
    if (!this.isAiming || this.buildMode) return 'none';
    const wType = this.slots[this.activeSlot]?.weapon.type;
    if (wType === 'sniper') return '8x';
    if (wType === 'ar') return '4x';
    if (wType === 'smg' || wType === 'darts') return '2x';
    return 'red_dot';
  }

  private updateAimAssistAndReticle(dt: number) {
    this.crosshairBloom = THREE.MathUtils.damp(this.crosshairBloom, 0, 9.0, dt);

    if (this.stage !== 'arena' || this.buildMode || !this.oppConnected || this.oppHp <= 0 || this.oppTeam === this.playerTeam) {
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

    _v1.set(this.oppPos.x, this.oppPos.y + 1.15, this.oppPos.z);
    _v2.copy(_v1).sub(_rayOrigin);
    const t = _v2.dot(_rayDir);
    if (t >= 1.2 && t <= maxCheckDist) {
      const closest = _v1.copy(_rayOrigin).addScaledVector(_rayDir, t);
      const horiz = Math.hypot(closest.x - this.oppPos.x, closest.z - this.oppPos.z);
      const dy = closest.y - this.oppPos.y;
      if (horiz < 0.72 && dy >= -0.05 && dy <= 2.15) {
        let blocked = false;
        if (this.arenaBuilds.length > 0) {
          this.raycaster.set(_rayOrigin, _rayDir);
          this.raycaster.far = t;
          const hits = this.raycaster.intersectObjects(this.arenaBuilds.map((b) => b.mesh), true);
          if (hits.length > 0 && hits[0].distance < t - 0.25) blocked = true;
        }
        if (!blocked) {
          locked = true;
          lockedHead = dy >= 1.4;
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

    if (allowAssist && !locked && this.isPointerLocked) {
      _v1.set(this.oppPos.x, this.oppPos.y + 1.24, this.oppPos.z);
      _v2.copy(_v1).sub(_rayOrigin);
      const dist = _v2.length();
      if (dist > 2.0 && dist < Math.min(135, maxCheckDist)) {
        _v2.divideScalar(dist);
        if (_v2.dot(_rayDir) > 0.9955) {
          const dx = this.oppPos.x - this.playerPos.x;
          const dz = this.oppPos.z - this.playerPos.z;
          const targetYaw = Math.atan2(-dx, -dz);
          const diffYaw = Math.atan2(Math.sin(targetYaw - this.playerYaw), Math.cos(targetYaw - this.playerYaw));
          const snapSpeed = this.isAiming ? 7.5 : 4.2;
          const step = 1 - Math.exp(-snapSpeed * dt);
          this.playerYaw += diffYaw * step;

          const horizDist = Math.max(1, Math.hypot(dx, dz));
          const desiredPitch = -Math.atan2(this.oppPos.y + 1.24 - (this.playerPos.y + 1.85 + this.camHeightOffset), horizDist);
          this.playerPitch = THREE.MathUtils.lerp(
            this.playerPitch,
            THREE.MathUtils.clamp(desiredPitch, -0.85, 1.05),
            step * 0.85
          );
        }
      }
    }

    if (locked !== this.aimTargetLocked || lockedHead !== this.aimTargetHead) {
      this.aimTargetLocked = locked;
      this.aimTargetHead = lockedHead;
      this.emitHud(true);
    }
  }

  private updateCamera(dt: number) {
    const activeWType = this.slots[this.activeSlot]?.weapon.type || 'fist';
    const isSniperScope = this.isAiming && activeWType === 'sniper' && !this.buildMode;
    this.playerRig.root.visible = !isSniperScope;

    const adsFov =
      activeWType === 'sniper'
        ? 22
        : activeWType === 'ar'
        ? Math.max(40, this.settings.fov - 32)
        : activeWType === 'smg' || activeWType === 'darts'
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

    const targetOff = this.isSliding ? -0.78 : this.isCrouching ? -0.5 : 0;
    this.camHeightOffset = THREE.MathUtils.damp(this.camHeightOffset, targetOff, 14, dt);

    const dist = isSniperScope ? 0.2 : this.isAiming && !this.buildMode ? 2.1 : this.isSprinting ? 4.5 : 4.2;
    const rightOff = isSniperScope ? 0 : this.isAiming && !this.buildMode ? 0.66 : 0.7;
    const fwdX = -Math.sin(this.playerYaw) * Math.cos(this.playerPitch);
    const fwdY = -Math.sin(this.playerPitch);
    const fwdZ = -Math.cos(this.playerYaw) * Math.cos(this.playerPitch);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);

    const eyeY = this.playerPos.y + (isSniperScope ? 1.68 : 1.85) + this.camHeightOffset;
    const lookAt = _v2.set(
      this.playerPos.x + rightX * rightOff + fwdX * 14,
      eyeY + fwdY * 14,
      this.playerPos.z + rightZ * rightOff + fwdZ * 14
    );
    const maxMinX = this.barrierOpen ? -278 : -19.3;
    const maxMaxX = this.barrierOpen ? 278 : 19.3;
    const maxMaxZ = this.barrierOpen ? 573 : 14.3;
    const camPos = _v1.set(
      THREE.MathUtils.clamp(this.playerPos.x - fwdX * dist + rightX * rightOff, maxMinX, maxMaxX),
      Math.max(0.55, eyeY - fwdY * dist),
      THREE.MathUtils.clamp(this.playerPos.z - fwdZ * dist + rightZ * rightOff, -14.3, maxMaxZ)
    );

    this.camera.position.lerp(camPos, 1 - Math.exp(-(isSniperScope ? 28 : 18) * dt));
    this.camera.lookAt(lookAt);
  }

  private getInteractPrompt(): string | null {
    const key = this.settings.keybinds.interact.replace('Key', '');
    for (const dev of this.devices) {
      if (Math.hypot(dev.x - this.playerPos.x, dev.z - this.playerPos.z) < 2.6) {
        return `[${key}] ${dev.prompt}`;
      }
    }
    return null;
  }

  private emitHud(force: boolean) {
    if (!force && this.disposed) return;
    this.lastHudEmit = performance.now();
    const playersList: CreativePlayerInfo[] = [
      { id: 'player', name: `${this.playerName} (Dono)`, team: this.playerTeam, hp: this.hp, shield: this.shield, isBot: false, connected: true },
    ];
    if (this.oppConnected) {
      playersList.push({
        id: 'bot',
        name: this.oppName,
        team: this.oppTeam,
        hp: this.oppHp,
        shield: this.oppShield,
        isBot: true,
        connected: true,
      });
    }

    this.onHudUpdate({
      stage: this.stage,
      playersConnected: this.playersConnected,
      countdownSec: Math.max(0, Math.ceil(this.countdownSec)),
      matchTimerSec: Math.max(0, Math.ceil(this.matchTimerSec)),
      infiniteTime: this.infiniteTime,
      activeMode: this.activeModeId,
      activeKit: this.activeKitId,
      activeFist: this.activeFistId,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      shield: Math.ceil(this.shield),
      opponentHp: Math.ceil(this.oppHp),
      opponentShield: Math.ceil(this.oppShield),
      opponentName: this.oppName,
      playerElims: this.playerElims,
      opponentElims: this.oppElims,
      structuresCount: this.arenaBuilds.length + this.craftedStructures.length,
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
      interactPrompt: this.getInteractPrompt(),
      announcement: this.announcement,
      winnerName: this.winnerName,
      godMode: this.godMode,
      adminUnlocked: this.adminUnlocked,
      arenaTheme: this.arenaTheme,
      timeOfDay: this.timeOfDay,
      worldPaused: this.worldPaused,
      gravityMultiplier: this.gravityMultiplier,
      adminSpeedBoost: this.adminSpeedBoost,
      botFrozen: this.botFrozen,
      infiniteAmmo: this.infiniteAmmo,
      oneShotKill: this.oneShotKill,
      voxelMats: { ...this.voxelMats },
      craftedItems: { ...this.craftedItems },
      activeBlueprint: this.activeBlueprint,
      playersList,
      hitMarkerAt: this.hitMarkerAt,
      hitMarkerKill: this.hitMarkerKill,
      hitMarkerHeadshot: this.hitMarkerHeadshot,
      hitMarkerShield: this.hitMarkerShield,
      damageFlashAt: this.damageFlashAt,
      damageAngleRad: this.damageAngleRad,
      fps: this.currentFps,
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
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopEmoteMusic();
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();

    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    dom.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('resize', this.onResize);

    this.playerRig.dispose();
    this.oppRig.dispose();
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
    this.infoSignTex.dispose();
    this.arenaFloorSet.map.dispose();
    this.arenaFloorSet.bumpMap.dispose();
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
