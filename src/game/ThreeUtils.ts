import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createStudioRenderer(
  mount: HTMLElement,
  isSoftwareGl: boolean,
  shadowsEnabled: boolean,
  quality: 'baixa' | 'media' | 'alta' | 'epica' = 'alta'
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && quality !== 'baixa',
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const qualityRatio =
    quality === 'baixa'
      ? 0.75
      : quality === 'media'
      ? 1.0
      : Math.min(window.devicePixelRatio || 1, quality === 'epica' ? 2.0 : 1.5);
  renderer.setPixelRatio(isSoftwareGl ? 1 : qualityRatio);
  renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);

  renderer.shadowMap.enabled = !isSoftwareGl && shadowsEnabled && quality !== 'baixa';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  renderer.domElement.style.imageRendering = 'auto';
  mount.innerHTML = '';
  mount.appendChild(renderer.domElement);
  return renderer;
}

export function createPixelArtTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

export function createVoxelMaterial(opts: {
  map?: THREE.Texture;
  color?: THREE.ColorRepresentation;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  roughness?: number;
  metalness?: number;
  flatShading?: boolean;
}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: opts.map,
    color: opts.color ?? '#FFFFFF',
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : undefined,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.08,
    flatShading: opts.flatShading ?? false,
  });
}

export function applyStudioEnvironment(scene: THREE.Scene, renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();
  return envTex;
}

export function afterDraw(renderer: THREE.WebGLRenderer, cb: () => void): number {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!gl || typeof gl.fenceSync !== 'function') {
    return window.setTimeout(cb, 80);
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  let timerId = 0;
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      timerId = window.setTimeout(poll, 5);
    } else {
      if (sync) gl.deleteSync(sync);
      timerId = window.setTimeout(cb, 80);
    }
  };
  timerId = window.setTimeout(poll, 5);
  return timerId;
}

export interface RealisticMaterialSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createBuildTextureSet(
  kind: 'wood' | 'stone' | 'metal',
  maxAniso: number
): RealisticMaterialSet {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 512;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;

  if (kind === 'wood') {
    // Clean stylized Fortnite-grade honey oak planks
    ctx.fillStyle = '#9F6632';
    ctx.fillRect(0, 0, 512, 512);
    bCtx.fillStyle = '#B8B8B8';
    bCtx.fillRect(0, 0, 512, 512);

    const plankPalette = ['#B5773E', '#A86B34', '#BC7E43', '#9D622D'];
    for (let p = 0; p < 8; p++) {
      const y = p * 64;
      const base = plankPalette[p % plankPalette.length];
      const grad = ctx.createLinearGradient(0, y, 0, y + 64);
      grad.addColorStop(0, base);
      grad.addColorStop(0.5, '#C4884D');
      grad.addColorStop(1, base);
      ctx.fillStyle = grad;
      ctx.fillRect(0, y + 3, 512, 59);

      // Subtle clean organic grain
      for (let g = 0; g < 10; g++) {
        const gy = y + 7 + g * 5.2;
        ctx.strokeStyle = g % 2 === 0 ? 'rgba(92, 48, 16, 0.22)' : 'rgba(255, 224, 178, 0.14)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(170, gy + Math.sin(g + p) * 3.5, 340, gy - Math.cos(g) * 3.5, 512, gy);
        ctx.stroke();

        bCtx.strokeStyle = g % 2 === 0 ? 'rgba(130,130,130,0.35)' : 'rgba(215,215,215,0.28)';
        bCtx.lineWidth = 1.2;
        bCtx.beginPath();
        bCtx.moveTo(0, gy);
        bCtx.lineTo(512, gy);
        bCtx.stroke();
      }

      // Clean plank bevel highlight & groove
      ctx.fillStyle = 'rgba(255, 232, 200, 0.2)';
      ctx.fillRect(0, y + 3, 512, 2);
      ctx.fillStyle = '#5B3414';
      ctx.fillRect(0, y, 512, 3);
      bCtx.fillStyle = '#3A3A3A';
      bCtx.fillRect(0, y, 512, 3);
    }

    // Clean vertical framing battens with metallic bolts
    for (const bx of [18, 466]) {
      ctx.fillStyle = '#7A4A21';
      ctx.fillRect(bx, 0, 28, 512);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(bx + 2, 0, 2, 512);
      bCtx.fillStyle = '#D8D8D8';
      bCtx.fillRect(bx, 0, 28, 512);
    }

    for (let y = 32; y < 512; y += 64) {
      for (const nx of [32, 480]) {
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.arc(nx, y, 4, 0, Math.PI * 2);
        ctx.fill();
        bCtx.fillStyle = '#FFFFFF';
        bCtx.beginPath();
        bCtx.arc(nx, y, 4, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  } else if (kind === 'stone') {
    // Clean stylized architectural ashlar stone blocks
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 512, 512);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, 0, 512, 512);

    const stoneTones = ['#788292', '#6D7787', '#828C9C', '#677182'];
    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      const offset = (row % 2) * 64;
      for (let col = -1; col < 5; col++) {
        const x = col * 128 + offset;
        const tone = stoneTones[(row * 3 + col + 8) % stoneTones.length];
        const bGrad = ctx.createLinearGradient(x + 4, y + 4, x + 4, y + 60);
        bGrad.addColorStop(0, tone);
        bGrad.addColorStop(1, '#5A6475');
        ctx.fillStyle = bGrad;
        ctx.fillRect(x + 4, y + 4, 120, 56);

        // Crisp chiseled bevel highlight & lower shadow
        ctx.fillStyle = 'rgba(241, 245, 249, 0.22)';
        ctx.fillRect(x + 4, y + 4, 120, 3);
        ctx.fillRect(x + 4, y + 4, 3, 56);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
        ctx.fillRect(x + 4, y + 57, 120, 3);

        bCtx.fillStyle = '#C8C8C8';
        bCtx.fillRect(x + 5, y + 5, 118, 54);
      }
    }
  } else {
    // Clean aerospace titanium / brushed steel panels
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#64748B');
    grad.addColorStop(0.5, '#94A3B8');
    grad.addColorStop(1, '#475569');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    bCtx.fillStyle = '#A8A8A8';
    bCtx.fillRect(0, 0, 512, 512);

    // Clean recessed grid seams + specular inner highlight
    for (let gx = 0; gx < 512; gx += 128) {
      for (let gy = 0; gy < 512; gy += 128) {
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 4;
        ctx.strokeRect(gx + 2, gy + 2, 124, 124);
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(gx + 5, gy + 5, 118, 118);

        // Subtle cyan technical corner line
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.fillRect(gx + 14, gy + 112, 28, 3);

        bCtx.strokeStyle = '#2A2A2A';
        bCtx.lineWidth = 4;
        bCtx.strokeRect(gx + 2, gy + 2, 124, 124);
      }
    }

    // Crisp corner rivets
    for (let gx = 14; gx < 512; gx += 128) {
      for (let gy = 14; gy < 512; gy += 128) {
        for (const [ox, oy] of [[0, 0], [100, 0], [0, 100], [100, 100]]) {
          ctx.fillStyle = '#E2E8F0';
          ctx.beginPath();
          ctx.arc(gx + ox, gy + oy, 3.5, 0, Math.PI * 2);
          ctx.fill();
          bCtx.fillStyle = '#FFFFFF';
          bCtx.beginPath();
          bCtx.arc(gx + ox, gy + oy, 4, 0, Math.PI * 2);
          bCtx.fill();
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

export function createBuildTexture(kind: 'wood' | 'stone' | 'metal', maxAniso: number): THREE.CanvasTexture {
  return createBuildTextureSet(kind, maxAniso).map;
}

export function createGrassTerrainSet(maxAniso: number, repeatCount = 140): RealisticMaterialSet {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 1024;
  colorCanvas.height = 1024;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 1024;
  bumpCanvas.height = 1024;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Rich tropical Bermuda meadow base gradient
  const grad = ctx.createLinearGradient(0, 0, 1024, 1024);
  grad.addColorStop(0, '#418B43');
  grad.addColorStop(0.5, '#4B974D');
  grad.addColorStop(1, '#3B813E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  bCtx.fillStyle = '#848484';
  bCtx.fillRect(0, 0, 1024, 1024);

  // Soft organic turf, clover & warm soil patches
  for (let i = 0; i < 110; i++) {
    const cx = ((i * 227 + 53) % 980) + 22;
    const cy = ((i * 313 + 97) % 980) + 22;
    const r = 34 + (i % 5) * 16;
    const pGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    if (i % 5 === 0) {
      pGrad.addColorStop(0, 'rgba(122, 106, 68, 0.22)');
      pGrad.addColorStop(1, 'rgba(70, 135, 65, 0)');
    } else if (i % 2 === 0) {
      pGrad.addColorStop(0, 'rgba(106, 190, 92, 0.28)');
      pGrad.addColorStop(1, 'rgba(62, 135, 65, 0)');
    } else {
      pGrad.addColorStop(0, 'rgba(38, 96, 44, 0.24)');
      pGrad.addColorStop(1, 'rgba(62, 135, 65, 0)');
    }
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = i % 2 === 0 ? 'rgba(170,170,170,0.22)' : 'rgba(95,95,95,0.22)';
    bCtx.beginPath();
    bCtx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Dense multi-tone stylized grass blades & micro pebbles
  for (let i = 0; i < 4200; i++) {
    const x = (i * 137 + (i % 29) * 31) % 1024;
    const y = (i * 251 + (i % 19) * 43) % 1024;
    ctx.strokeStyle =
      i % 4 === 0 ? '#65C45F' : i % 4 === 1 ? '#36783A' : i % 4 === 2 ? '#80D475' : '#4FA54D';
    ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x - 2.5, y);
    ctx.moveTo(x + 2.5, y + 8);
    ctx.lineTo(x + 5, y + 1.5);
    ctx.stroke();

    bCtx.fillStyle = i % 2 === 0 ? '#BCBCBC' : '#5E5E5E';
    bCtx.fillRect(x, y, 2, 7);
  }

  // Subtle wildflower & pebble highlights
  for (let i = 0; i < 65; i++) {
    const fx = (i * 193 + 41) % 1010 + 7;
    const fy = (i * 337 + 83) % 1010 + 7;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(253, 224, 71, 0.5)' : 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatCount, repeatCount);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatCount, repeatCount);

  return { map, bumpMap };
}

export function createRoadTextureSet(maxAniso: number): RealisticMaterialSet {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 512;
  b.height = 512;
  const bCtx = b.getContext('2d')!;

  // Dark weathered Bermuda asphalt
  ctx.fillStyle = '#2B3442';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, 512, 512);

  // Subtle tire tracks
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.fillRect(108, 0, 74, 512);
  ctx.fillRect(330, 0, 74, 512);

  // Asphalt aggregate speckle
  for (let i = 0; i < 4500; i++) {
    const x = (i * 97 + (i % 17) * 19) % 512;
    const y = (i * 151 + (i % 23) * 29) % 512;
    const light = i % 3 === 0;
    ctx.fillStyle = light ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.24)';
    ctx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = light ? '#B0B0B0' : '#585858';
    bCtx.fillRect(x, y, 2, 2);
  }

  // Crisp highway white shoulder edge lines + concrete curbs
  ctx.fillStyle = '#64748B';
  ctx.fillRect(0, 0, 22, 512);
  ctx.fillRect(490, 0, 22, 512);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(34, 0, 10, 512);
  ctx.fillRect(468, 0, 10, 512);

  // Yellow dashed centerline
  ctx.fillStyle = '#FACC15';
  for (let y = 16; y < 512; y += 128) {
    ctx.fillRect(250, y, 12, 74);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

export function createHouseWallTextureSet(maxAniso: number): RealisticMaterialSet {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 512;
  b.height = 512;
  const bCtx = b.getContext('2d')!;

  // Neutral white/light stucco base so instanceColor tints cleanly!
  ctx.fillStyle = '#F5F3EE';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, 512, 512);

  // Subtle architectural plaster texture + soft horizontal masonry bands
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.045)';
    ctx.fillRect(0, y, 512, 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, y + 3, 512, 2);
    bCtx.fillStyle = '#5C5C5C';
    bCtx.fillRect(0, y, 512, 3);
  }

  // Fine stucco stipple & weathered plaster patches
  for (let i = 0; i < 3200; i++) {
    const x = (i * 113 + (i % 31) * 17) % 512;
    const y = (i * 199 + (i % 19) * 23) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, y, 3, 3);
    bCtx.fillStyle = i % 2 === 0 ? '#747474' : '#ACACAC';
    bCtx.fillRect(x, y, 3, 3);
  }

  // Lower stone plinth accent along bottom edge
  ctx.fillStyle = 'rgba(30, 41, 59, 0.18)';
  ctx.fillRect(0, 444, 512, 68);
  bCtx.fillStyle = '#B8B8B8';
  bCtx.fillRect(0, 444, 512, 68);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

export function createRoofTileTextureSet(maxAniso: number): RealisticMaterialSet {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 512;
  b.height = 512;
  const bCtx = b.getContext('2d')!;

  // White/light base for instanceColor tinting of terracotta/slate/teal tiles
  ctx.fillStyle = '#EAE6DF';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    const offset = (row % 2) * 16;
    for (let col = -1; col < 17; col++) {
      const x = col * 32 + offset;
      const g = ctx.createLinearGradient(x, y, x + 32, y + 32);
      g.addColorStop(0, 'rgba(255,255,255,0.18)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.03)');
      g.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, 30, 30);
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.fillRect(x, y + 29, 32, 3);

      bCtx.fillStyle = '#D4D4D4';
      bCtx.fillRect(x + 2, y + 2, 28, 26);
      bCtx.fillStyle = '#383838';
      bCtx.fillRect(x, y + 29, 32, 3);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  return { map, bumpMap };
}

export function createInteriorFloorTextureSet(maxAniso: number): RealisticMaterialSet {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 512;
  b.height = 512;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#A8A8A8';
  bCtx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const alt = (row + col) % 2 === 0;
      ctx.fillStyle = alt ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.10)';
      ctx.fillRect(col * 64 + 2, row * 64 + 2, 60, 60);
      ctx.strokeStyle = 'rgba(15,23,42,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col * 64 + 1, row * 64 + 1, 62, 62);

      bCtx.strokeStyle = '#3A3A3A';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(col * 64 + 1, row * 64 + 1, 62, 62);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  return { map, bumpMap };
}

export function createRockTextureSet(maxAniso: number): RealisticMaterialSet {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 512;
  b.height = 512;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 90; i++) {
    const x = (i * 173 + 29) % 512;
    const y = (i * 257 + 71) % 512;
    const w = 24 + (i % 5) * 14;
    const h = 14 + (i % 4) * 10;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(30, 41, 59, 0.14)' : 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(x, y, w, h);
    bCtx.fillStyle = i % 2 === 0 ? '#505050' : '#C2C2C2';
    bCtx.fillRect(x, y, w, h);
  }

  for (let i = 0; i < 24; i++) {
    const sx = (i * 89) % 512;
    const sy = (i * 131) % 512;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 38, sy + 18);
    ctx.stroke();
    bCtx.strokeStyle = '#252525';
    bCtx.lineWidth = 2.5;
    bCtx.beginPath();
    bCtx.moveTo(sx, sy);
    bCtx.lineTo(sx + 38, sy + 18);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

export function createWaterTextureSet(maxAniso: number): RealisticMaterialSet {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 512;
  b.height = 512;
  const bCtx = b.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#0284C7');
  grad.addColorStop(0.5, '#0369A1');
  grad.addColorStop(1, '#0284C7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 42; i++) {
    const cx = (i * 137 + 43) % 512;
    const cy = (i * 211 + 87) % 512;
    const rx = 28 + (i % 4) * 14;
    const ry = 14 + (i % 3) * 8;
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, (i % 5) * 0.3, 0, Math.PI * 2);
    ctx.stroke();

    bCtx.strokeStyle = '#C8C8C8';
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.ellipse(cx, cy, rx, ry, (i % 5) * 0.3, 0, Math.PI * 2);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(90, 90);

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(90, 90);
  return { map, bumpMap };
}

export function createBarkAndLeafTextureSets(maxAniso: number): {
  bark: RealisticMaterialSet;
  leaf: RealisticMaterialSet;
} {
  // Bark
  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bCtx = bc.getContext('2d')!;
  bCtx.fillStyle = '#6B4226';
  bCtx.fillRect(0, 0, 256, 256);

  const bb = document.createElement('canvas');
  bb.width = 256;
  bb.height = 256;
  const bbCtx = bb.getContext('2d')!;
  bbCtx.fillStyle = '#808080';
  bbCtx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 12) {
    bCtx.fillStyle = x % 24 === 0 ? 'rgba(30, 15, 5, 0.28)' : 'rgba(180, 130, 85, 0.16)';
    bCtx.fillRect(x, 0, 5, 256);
    bbCtx.fillStyle = x % 24 === 0 ? '#424242' : '#B8B8B8';
    bbCtx.fillRect(x, 0, 5, 256);
  }

  const barkMap = new THREE.CanvasTexture(bc);
  barkMap.colorSpace = THREE.SRGBColorSpace;
  barkMap.anisotropy = maxAniso;
  barkMap.wrapS = THREE.RepeatWrapping;
  barkMap.wrapT = THREE.RepeatWrapping;

  const barkBump = new THREE.CanvasTexture(bb);
  barkBump.colorSpace = THREE.NoColorSpace;
  barkBump.anisotropy = maxAniso;
  barkBump.wrapS = THREE.RepeatWrapping;
  barkBump.wrapT = THREE.RepeatWrapping;

  // Leaf canopy
  const lc = document.createElement('canvas');
  lc.width = 256;
  lc.height = 256;
  const lCtx = lc.getContext('2d')!;
  lCtx.fillStyle = '#E2F5DF';
  lCtx.fillRect(0, 0, 256, 256);

  const lb = document.createElement('canvas');
  lb.width = 256;
  lb.height = 256;
  const lbCtx = lb.getContext('2d')!;
  lbCtx.fillStyle = '#808080';
  lbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 240; i++) {
    const x = (i * 73 + 11) % 256;
    const y = (i * 139 + 19) % 256;
    lCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(20, 60, 22, 0.18)';
    lCtx.beginPath();
    lCtx.arc(x, y, 8 + (i % 5), 0, Math.PI * 2);
    lCtx.fill();
    lbCtx.fillStyle = i % 2 === 0 ? '#C0C0C0' : '#4C4C4C';
    lbCtx.beginPath();
    lbCtx.arc(x, y, 8 + (i % 5), 0, Math.PI * 2);
    lbCtx.fill();
  }

  const leafMap = new THREE.CanvasTexture(lc);
  leafMap.colorSpace = THREE.SRGBColorSpace;
  leafMap.anisotropy = maxAniso;
  leafMap.wrapS = THREE.RepeatWrapping;
  leafMap.wrapT = THREE.RepeatWrapping;

  const leafBump = new THREE.CanvasTexture(lb);
  leafBump.colorSpace = THREE.NoColorSpace;
  leafBump.anisotropy = maxAniso;
  leafBump.wrapS = THREE.RepeatWrapping;
  leafBump.wrapT = THREE.RepeatWrapping;

  return {
    bark: { map: barkMap, bumpMap: barkBump },
    leaf: { map: leafMap, bumpMap: leafBump },
  };
}

export function createArenaFloorSet(maxAniso: number): RealisticMaterialSet {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 512;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Clean modular e-sports arena panels
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#1B2B4B');
  grad.addColorStop(1, '#22365E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#B0B0B0';
  bCtx.fillRect(0, 0, 512, 512);

  // Outer panel bevel & inner grid lines
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 506);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 464, 464);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  // Clean subtle corner accents
  ctx.fillStyle = 'rgba(56, 189, 248, 0.4)';
  ctx.fillRect(24, 24, 26, 4);
  ctx.fillRect(24, 24, 4, 26);
  ctx.fillRect(462, 484, 26, 4);
  ctx.fillRect(484, 462, 4, 26);

  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 6;
  bCtx.strokeRect(3, 3, 506, 506);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(60, 60);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAniso;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(60, 60);

  return { map, bumpMap };
}

export function createBlueprintGhostMaterial(valid: boolean): THREE.MeshBasicMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const primary = valid ? '#38BDF8' : '#EF4444';
  const fill = valid ? 'rgba(14, 165, 233, 0.30)' : 'rgba(239, 68, 68, 0.30)';
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, 256, 256);

  // Blueprint grid lines
  ctx.strokeStyle = valid ? 'rgba(125, 211, 252, 0.55)' : 'rgba(252, 165, 165, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  // Crisp glowing outer border
  ctx.strokeStyle = primary;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  return new THREE.MeshBasicMaterial({
    map: tex,
    color: '#FFFFFF',
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}
