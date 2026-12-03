import * as THREE from 'three';
import { SKINS } from '../data/catalog';
import { EmoteAnimId, GameSettings, Loadout } from '../types/game';
import { animateCharacterRig, buildCharacterRig, CharacterRig, createBooyahFlagMesh, setCharacterHandWeapon } from './CharacterBuilder';
import { soundEngine } from './SoundEngine';
import { afterDraw, applyStudioEnvironment, createStudioRenderer, detectSoftwareWebGL } from './ThreeUtils';

export class LobbySceneController {
  private mount: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTex: THREE.Texture;
  private keyLight: THREE.DirectionalLight;

  private mainRig: CharacterRig;
  private squadRigs: CharacterRig[] = [];
  private battleBus: THREE.Group;
  private supplyLlama: THREE.Group;
  private podiumRing: THREE.Mesh;
  private outerPodiumRing!: THREE.Mesh;
  private holoOrbs: THREE.Mesh[] = [];
  private cloudsGroup = new THREE.Group();

  private frameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;

  private targetYaw = 0.15;
  private currentYaw = 0.15;
  private isDragging = false;
  private lastPointerX = 0;

  private activeEmote: EmoteAnimId | null = null;
  private emoteStartedAt = 0;
  private emoteEndAt = 0;
  private pendingFlagPlantAt = 0;
  private plantedFlags: { group: THREE.Group; cloth: THREE.Mesh; phase: number; dispose: () => void }[] = [];
  private cameraOffsetTarget = new THREE.Vector3(0, 1.45, 4.6);
  private lastWeaponSkinId: string | undefined;
  private lastFistId: string | undefined;
  private lobbyHandMode: 'fist' | 'ar' = 'fist';

  constructor(mount: HTMLElement, initialLoadout: Loadout, settings: GameSettings) {
    this.mount = mount;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = createStudioRenderer(mount, this.isSoftwareGl, settings.shadows, settings.quality);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0B0D14');
    this.scene.fog = new THREE.FogExp2('#120E14', 0.024);
    this.envTex = applyStudioEnvironment(this.scene, this.renderer);

    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 200);
    this.camera.position.copy(this.cameraOffsetTarget);
    this.camera.lookAt(0, 1.05, 0);

    // Three-Point Free Fire Tactical Studio Lighting
    const hemi = new THREE.HemisphereLight('#FDE68A', '#11131C', 0.88);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight('#FFF7ED', 1.9);
    this.keyLight.position.set(4, 7, 5);
    this.keyLight.castShadow = !this.isSoftwareGl && settings.shadows;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -4;
    this.keyLight.shadow.camera.right = 4;
    this.keyLight.shadow.camera.top = 4;
    this.keyLight.shadow.camera.bottom = -4;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight('#F97316', 1.65);
    rimLight.position.set(-4, 4, -5);
    this.scene.add(rimLight);

    const warmFill = new THREE.PointLight('#FACC15', 1.25, 12);
    warmFill.position.set(2.8, 2.2, 2.4);
    this.scene.add(warmFill);

    // Floor & Podium
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(65, 48),
      new THREE.MeshStandardMaterial({ color: '#11141E', roughness: 0.62, metalness: 0.35 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Glowing concentric floor rings
    for (const r of [2.4, 4.8, 8.5, 14.0]) {
      const floorRing = new THREE.Mesh(
        new THREE.RingGeometry(r, r + 0.06, 48),
        new THREE.MeshBasicMaterial({ color: '#F59E0B', transparent: true, opacity: r < 5 ? 0.42 : 0.16, side: THREE.DoubleSide })
      );
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.y = 0.01;
      this.scene.add(floorRing);
    }

    // Hexagonal Podium
    const podiumGroup = new THREE.Group();
    const baseHex = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.38, 0.22, 6),
      new THREE.MeshStandardMaterial({ color: '#1A1D29', roughness: 0.3, metalness: 0.82 })
    );
    baseHex.position.y = 0.11;
    baseHex.receiveShadow = true;
    podiumGroup.add(baseHex);

    this.podiumRing = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.22, 0.05, 6, 1, true),
      new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: '#F59E0B',
        emissiveIntensity: 1.5,
        side: THREE.DoubleSide,
      })
    );
    this.podiumRing.position.y = 0.21;
    podiumGroup.add(this.podiumRing);

    this.outerPodiumRing = new THREE.Mesh(
      new THREE.RingGeometry(1.52, 1.64, 6),
      new THREE.MeshBasicMaterial({ color: '#FACC15', transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    this.outerPodiumRing.rotation.x = -Math.PI / 2;
    this.outerPodiumRing.position.y = 0.025;
    podiumGroup.add(this.outerPodiumRing);

    // Floating Voxel Holo Cubes around podium
    const cubeMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    for (let i = 0; i < 4; i++) {
      const orb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), cubeMat);
      const a = (i / 4) * Math.PI * 2;
      orb.position.set(Math.cos(a) * 1.55, 0.65 + (i % 2) * 0.45, Math.sin(a) * 1.55);
      podiumGroup.add(orb);
      this.holoOrbs.push(orb);
    }

    // Contact shadow disc
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.65, 24),
      new THREE.MeshBasicMaterial({ color: '#020617', transparent: true, opacity: 0.48, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.225;
    podiumGroup.add(shadowDisc);
    this.scene.add(podiumGroup);

    // Distant Island Horizon Hills & Towers
    this.buildHorizonBackdrop();

    // Floating Battle Bus in the sky
    this.battleBus = this.buildBattleBusProp();
    this.battleBus.position.set(-14, 11.5, -28);
    this.scene.add(this.battleBus);

    // Supply Llama Prop
    this.supplyLlama = this.buildLlamaProp();
    this.supplyLlama.position.set(-3.1, 0, -2.4);
    this.supplyLlama.rotation.y = 0.65;
    this.scene.add(this.supplyLlama);

    // Main Character Rig
    this.lastWeaponSkinId = initialLoadout.weaponSkinId;
    this.lastFistId = initialLoadout.fistId || initialLoadout.pickaxeId;
    this.lobbyHandMode = initialLoadout.weaponSkinId && initialLoadout.weaponSkinId !== 'arma_padrao' ? 'ar' : 'fist';
    this.mainRig = buildCharacterRig(initialLoadout, true);
    if (this.lobbyHandMode === 'ar') {
      setCharacterHandWeapon(this.mainRig, 'ar', initialLoadout);
    }
    this.mainRig.root.position.set(0, 0.22, 0);
    this.mainRig.root.rotation.y = this.currentYaw;
    this.scene.add(this.mainRig.root);
    this.syncPodiumPowerGlow(initialLoadout);

    this.bindEvents();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.loop();
  }

  private buildHorizonBackdrop() {
    const hillMat = new THREE.MeshStandardMaterial({ color: '#182A5C', roughness: 0.9, metalness: 0.05 });
    const hillPositions = [
      [-28, 3, -32, 16],
      [-8, 4.2, -38, 20],
      [16, 3.6, -34, 17],
      [34, 2.5, -28, 14],
    ];
    for (const [x, h, z, r] of hillPositions) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h * 2.2, 8), hillMat);
      hill.position.set(x, h * 0.4, z);
      this.scene.add(hill);
    }

    // Distant Illuminated City Skyline (Torres Tortas silhouette)
    const towerMat = new THREE.MeshStandardMaterial({ color: '#132044', roughness: 0.6, metalness: 0.3 });
    const winMat = new THREE.MeshBasicMaterial({ color: '#FACC15', transparent: true, opacity: 0.55 });
    const towers = [
      [-22, 7.5, -24, 2.6],
      [-18, 10.5, -26, 2.8],
      [-13, 6.2, -23, 2.4],
      [11, 8.2, -25, 2.6],
      [15, 11.4, -27, 3.0],
      [21, 7.0, -24, 2.5],
    ];
    for (const [tx, th, tz, tw] of towers) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), towerMat);
      b.position.set(tx, th / 2, tz);
      this.scene.add(b);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.6, th * 0.72, 0.1), winMat);
      strip.position.set(tx, th * 0.55, tz + tw / 2 + 0.05);
      this.scene.add(strip);
    }

    // Subtle energy pillars on horizon (storm beacons)
    const beaconMat = new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.22 });
    for (const bx of [-16, 12, 24]) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 24, 8), beaconMat);
      beam.position.set(bx, 12, -30);
      this.scene.add(beam);
    }

    // Floating Voxel Minecraft-style Sky Clouds
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      emissive: '#38BDF8',
      emissiveIntensity: 0.12,
      roughness: 0.9,
    });
    const cloudSpecs = [
      [-24, 15, -36, 7, 1.2, 3.5],
      [4, 17.5, -42, 9, 1.3, 4],
      [26, 14.5, -34, 6.5, 1.1, 3.2],
    ];
    for (const [cx, cy, cz, cw, ch, cd] of cloudSpecs) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), cloudMat);
      c.position.set(cx, cy, cz);
      this.cloudsGroup.add(c);
    }
    this.scene.add(this.cloudsGroup);
  }

  private buildBattleBusProp(): THREE.Group {
    const g = new THREE.Group();
    const busMat = new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.35, metalness: 0.55 });
    const balloonMat = new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.5 });
    const glowMat = new THREE.MeshStandardMaterial({ color: '#FDE047', emissive: '#FDE047', emissiveIntensity: 1.1 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 1.3), busMat);
    g.add(body);
    const balloon = new THREE.Mesh(new THREE.SphereGeometry(1.75, 14, 12), balloonMat);
    balloon.scale.set(1.4, 0.95, 0.95);
    balloon.position.y = 2.6;
    g.add(balloon);
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 0.4, 8), glowMat);
    burner.position.y = 0.9;
    g.add(burner);
    return g;
  }

  private buildLlamaProp(): THREE.Group {
    const g = new THREE.Group();
    const purple = new THREE.MeshStandardMaterial({ color: '#7C3AED', roughness: 0.65 });
    const cyan = new THREE.MeshStandardMaterial({ color: '#22D3EE', roughness: 0.55 });
    const brown = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.7 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 1.05), purple);
    body.position.y = 0.82;
    body.castShadow = true;
    g.add(body);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 0.42), cyan);
    saddle.position.y = 0.88;
    g.add(saddle);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.28), purple);
    neck.position.set(0, 1.35, 0.38);
    g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.45), purple);
    head.position.set(0, 1.65, 0.48);
    g.add(head);
    for (const lx of [-0.22, 0.22]) {
      for (const lz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.14), brown);
        leg.position.set(lx, 0.28, lz);
        g.add(leg);
      }
    }
    return g;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.isDragging = true;
    this.lastPointerX = e.clientX;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.targetYaw += dx * 0.012;
  };

  private onPointerUp = () => {
    this.isDragging = false;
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
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('resize', this.onResize);
  }

  public updateLoadout(loadout: Loadout) {
    const nextFistId = loadout.fistId || loadout.pickaxeId;
    if (loadout.weaponSkinId !== this.lastWeaponSkinId) {
      this.lobbyHandMode = 'ar';
    } else if (nextFistId !== this.lastFistId) {
      this.lobbyHandMode = 'fist';
    }
    this.lastWeaponSkinId = loadout.weaponSkinId;
    this.lastFistId = nextFistId;

    this.scene.remove(this.mainRig.root);
    this.mainRig.dispose();
    this.mainRig = buildCharacterRig(loadout, true);
    if (this.lobbyHandMode === 'ar') {
      setCharacterHandWeapon(this.mainRig, 'ar', loadout);
    }
    this.mainRig.root.position.set(0, 0.22, 0);
    this.mainRig.root.rotation.y = this.currentYaw;
    this.scene.add(this.mainRig.root);
    this.syncPodiumPowerGlow(loadout);
  }

  private syncPodiumPowerGlow(loadout: Loadout) {
    const skin = SKINS.find((s) => s.id === loadout.skinId);
    const powerColor = skin?.power?.color;
    const innerMat = this.podiumRing.material as THREE.MeshStandardMaterial;
    const outerMat = this.outerPodiumRing.material as THREE.MeshBasicMaterial;
    if (powerColor) {
      innerMat.color.set(powerColor);
      innerMat.emissive.set(powerColor);
      innerMat.emissiveIntensity = 1.9;
      outerMat.color.set(powerColor);
      outerMat.opacity = 0.85;
    } else {
      innerMat.color.set('#F59E0B');
      innerMat.emissive.set('#F59E0B');
      innerMat.emissiveIntensity = 1.5;
      outerMat.color.set('#FACC15');
      outerMat.opacity = 0.72;
    }
  }

  public updateSquadSize(teamSize: number) {
    for (const r of this.squadRigs) {
      this.scene.remove(r.root);
      r.dispose();
    }
    this.squadRigs = [];

    const presets: Loadout[] = [
      { skinId: 'sombra_neon', backBlingId: 'asas_cyber', fistId: 'punho_sombra', emoteId: 'epic_beat' },
      { skinId: 'cavaleiro_rubro', backBlingId: 'escudo_rubro', fistId: 'punho_dragao', emoteId: 'victory_dance' },
      { skinId: 'agente_artico', backBlingId: 'reator_arc', fistId: 'punho_gelo', emoteId: 'saudacao_tatica' },
    ];
    const slots = [
      new THREE.Vector3(-1.85, 0, -0.75),
      new THREE.Vector3(1.85, 0, -0.75),
      new THREE.Vector3(3.15, 0, -1.65),
    ];

    const squadWeapons = ['ar', 'shotgun', 'sniper'] as const;
    const companions = Math.min(3, Math.max(0, teamSize - 1));
    for (let i = 0; i < companions; i++) {
      const rig = buildCharacterRig(presets[i], true);
      setCharacterHandWeapon(rig, squadWeapons[i], presets[i]);
      rig.root.position.copy(slots[i]);
      rig.root.rotation.y = i === 0 ? 0.35 : -0.35;
      this.scene.add(rig.root);
      this.squadRigs.push(rig);
    }
  }

  public playEmote(animId: EmoteAnimId, durationSec = 5.5) {
    const now = this.clock.getElapsedTime();
    this.activeEmote = animId;
    this.emoteStartedAt = now;
    this.emoteEndAt = now + durationSec;
    this.pendingFlagPlantAt = animId === 'flag_booyah' ? now + 1.35 : 0;
  }

  public stopEmote() {
    this.activeEmote = null;
    this.pendingFlagPlantAt = 0;
  }

  private plantLobbyBooyahFlag(t: number) {
    if (this.plantedFlags.length >= 3) {
      const oldest = this.plantedFlags.shift();
      if (oldest) {
        this.scene.remove(oldest.group);
        oldest.dispose();
      }
    }
    const flag = createBooyahFlagMesh();
    const idx = this.plantedFlags.length;
    const x = 0.88 - idx * 0.22;
    const z = 0.65 - idx * 0.25;
    flag.group.position.set(x, 0.22, z);
    flag.group.rotation.y = this.currentYaw * 0.5 - 0.18;
    this.scene.add(flag.group);
    this.plantedFlags.push({ group: flag.group, cloth: flag.clothMesh, phase: t, dispose: flag.dispose });
    soundEngine.playFlagPlant();
  }

  public setFocusMode(mode: 'lobby' | 'locker' | 'hidden') {
    if (mode === 'locker') {
      this.cameraOffsetTarget.set(-0.9, 1.4, 3.8);
    } else {
      this.cameraOffsetTarget.set(0, 1.45, 4.6);
    }
  }

  public applySettings(settings: GameSettings) {
    this.keyLight.castShadow = !this.isSoftwareGl && settings.shadows;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && settings.shadows;
    this.renderer.toneMappingExposure = (settings.brightness / 100) * 1.1;
  }

  private loop = () => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.getElapsedTime();

    this.currentYaw = THREE.MathUtils.damp(this.currentYaw, this.targetYaw, 10, dt);
    this.mainRig.root.rotation.y = this.currentYaw;

    this.camera.position.lerp(this.cameraOffsetTarget, 1 - Math.exp(-6 * dt));
    const lookX = this.cameraOffsetTarget.x * 0.45;
    this.camera.lookAt(lookX, 1.1, 0);

    if (this.pendingFlagPlantAt > 0 && t >= this.pendingFlagPlantAt) {
      this.pendingFlagPlantAt = 0;
      this.plantLobbyBooyahFlag(t);
    }

    // Emote check
    if (this.activeEmote && t > this.emoteEndAt) {
      this.activeEmote = null;
    }

    if (this.activeEmote) {
      const emoteElapsed = Math.max(0, t - this.emoteStartedAt);
      const emoteProgress = Math.min(1, emoteElapsed / 1.9);
      animateCharacterRig(this.mainRig, t, 'emote', this.activeEmote, emoteProgress, dt);
    } else {
      animateCharacterRig(this.mainRig, t, 'idle', undefined, 0, dt);
    }

    for (let i = 0; i < this.plantedFlags.length; i++) {
      const pf = this.plantedFlags[i];
      pf.cloth.rotation.y = Math.sin(t * 5.2 + pf.phase) * 0.22;
    }

    this.squadRigs.forEach((rig, idx) => {
      animateCharacterRig(rig, t + idx * 1.4, 'idle', undefined, 0, dt);
    });

    // Drift Battle Bus smoothly across horizon
    this.battleBus.position.x = -18 + ((t * 1.3) % 42);
    this.battleBus.position.y = 11.2 + Math.sin(t * 1.1) * 0.35;

    // Gentle Supply Llama bob
    this.supplyLlama.position.y = Math.sin(t * 1.5) * 0.04;

    // Animated Podium Outer Ring & Holo Cubes
    this.outerPodiumRing.rotation.z = t * 0.35;
    this.holoOrbs.forEach((orb, idx) => {
      const baseA = (idx / 4) * Math.PI * 2 + t * 0.55;
      orb.position.x = Math.cos(baseA) * 1.58;
      orb.position.z = Math.sin(baseA) * 1.58;
      orb.position.y = 0.65 + Math.sin(t * 2.2 + idx) * 0.18;
      orb.rotation.x = t * 1.4;
      orb.rotation.y = t * 1.8;
    });
    this.cloudsGroup.position.x = Math.sin(t * 0.08) * 3.5;

    this.renderer.render(this.scene, this.camera);
    if (this.isSoftwareGl) {
      this.frameId = afterDraw(this.renderer, this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('resize', this.onResize);

    this.plantedFlags.forEach((pf) => {
      this.scene.remove(pf.group);
      pf.dispose();
    });
    this.plantedFlags.length = 0;

    this.mainRig.dispose();
    this.squadRigs.forEach((r) => r.dispose());
    this.envTex.dispose();
    this.renderer.dispose();
  }
}
