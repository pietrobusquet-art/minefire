import { EmoteAnimId, GameSettings, MaterialType, PowerCategory, VoxelMaterialType, WeaponType } from '../types/game';

export type TerrainSurface =
  | 'grass'
  | 'sand'
  | 'rock'
  | 'water'
  | 'road'
  | 'wood'
  | 'metal'
  | 'crystal';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterVol = 0.75;
  private sfxVol = 0.85;
  private musicVol = 0.55;
  private emoteTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public applySettings(settings: GameSettings) {
    this.masterVol = settings.masterVolume / 100;
    this.sfxVol = settings.sfxVolume / 100;
    this.musicVol = settings.musicVolume / 100;
  }

  private get sfxGain(): number {
    return this.masterVol * this.sfxVol;
  }

  private get musicGain(): number {
    return this.masterVol * this.musicVol;
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    dur: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    vol: number,
    q = 1.0
  ) {
    const bufferSize = Math.max(64, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + dur);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.001, vol * this.sfxGain), startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(startTime);
  }

  public playUiClick() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.045);
    gain.gain.setValueAtTime(0.12 * this.sfxGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playReadyUp() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.09 * this.sfxGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    });
  }

  public playGunshot(type: WeaponType) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;

    if (type === 'fist') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.11);
      gain.gain.setValueAtTime(0.24 * this.sfxGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    // White noise burst for punchy gunfire
    const dur = type === 'shotgun' ? 0.22 : type === 'sniper' ? 0.32 : 0.11;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(type === 'shotgun' ? 1100 : type === 'sniper' ? 2400 : 1800, now);

    const gain = ctx.createGain();
    const vol = (type === 'shotgun' ? 0.35 : type === 'sniper' ? 0.42 : 0.22) * this.sfxGain;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    // Low thump
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(type === 'sniper' ? 170 : 130, now);
    thump.frequency.exponentialRampToValueAtTime(35, now + 0.12);
    thumpGain.gain.setValueAtTime(0.28 * this.sfxGain, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    thump.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.14);
  }

  public playHitmarker(isKill = false) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isKill ? 1450 : 980, now);
    osc.frequency.exponentialRampToValueAtTime(isKill ? 1950 : 620, now + 0.07);
    gain.gain.setValueAtTime(0.22 * this.sfxGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playBuild(mat: MaterialType) {
    this.playGlooPlace(mat);
  }

  public playGlooPlace(mat: MaterialType = 'wood') {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;

    // Gloo grenade pop + icy freeze expansion whoosh + crystalline lock
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(mat === 'metal' ? 220 : mat === 'stone' ? 185 : 160, now);
    pop.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    popGain.gain.setValueAtTime(0.28 * this.sfxGain, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    pop.connect(popGain);
    popGain.connect(ctx.destination);
    pop.start(now);
    pop.stop(now + 0.16);

    // Frosty ice crackle burst
    this.playNoiseBurst(ctx, now + 0.015, 0.14, 'bandpass', 2400, 950, 0.22, 1.5);

    // Minecraft ice block chime
    const freqs = mat === 'metal' ? [1180, 1760] : mat === 'stone' ? [920, 1380] : [780, 1170];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.022);
      osc.frequency.exponentialRampToValueAtTime(f * 1.18, now + 0.12);
      g.gain.setValueAtTime(0.11 * this.sfxGain, now + idx * 0.022);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.022);
      osc.stop(now + 0.15);
    });
  }

  public playGlooShatter() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, now, 0.26, 'highpass', 1800, 520, 0.26, 1.1);
    [2200, 1680, 2640, 1320].forEach((freq, idx) => {
      const t = now + idx * 0.026;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.58, t + 0.12);
      g.gain.setValueAtTime(0.14 * this.sfxGain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  public playBlockImpact(mat: MaterialType | VoxelMaterialType, isStructure = false) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;

    const triggerLayer = (t: number, gainMult: number) => {
      // Heavy sub-thump for physical block snap weight
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'sine';
      const subStart = mat === 'stone' || mat === 'pedra' ? 115 : mat === 'cristal' ? 175 : 145;
      thud.frequency.setValueAtTime(subStart, t);
      thud.frequency.exponentialRampToValueAtTime(38, t + 0.11);
      thudGain.gain.setValueAtTime(0.26 * gainMult * this.sfxGain, t);
      thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      thud.connect(thudGain);
      thudGain.connect(ctx.destination);
      thud.start(t);
      thud.stop(t + 0.13);

      // Material-specific body & impact transient
      if (mat === 'wood' || mat === 'tronco') {
        const knock = ctx.createOscillator();
        const kGain = ctx.createGain();
        knock.type = 'triangle';
        knock.frequency.setValueAtTime(240, t);
        knock.frequency.exponentialRampToValueAtTime(105, t + 0.08);
        kGain.gain.setValueAtTime(0.22 * gainMult * this.sfxGain, t);
        kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        knock.connect(kGain);
        kGain.connect(ctx.destination);
        knock.start(t);
        knock.stop(t + 0.095);
        this.playNoiseBurst(ctx, t, 0.06, 'bandpass', 720, 420, 0.12 * gainMult, 1.8);
      } else if (mat === 'stone' || mat === 'pedra') {
        const slab = ctx.createOscillator();
        const sGain = ctx.createGain();
        slab.type = 'triangle';
        slab.frequency.setValueAtTime(155, t);
        slab.frequency.exponentialRampToValueAtTime(58, t + 0.11);
        sGain.gain.setValueAtTime(0.24 * gainMult * this.sfxGain, t);
        sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        slab.connect(sGain);
        sGain.connect(ctx.destination);
        slab.start(t);
        slab.stop(t + 0.125);
        this.playNoiseBurst(ctx, t, 0.09, 'lowpass', 950, 260, 0.18 * gainMult, 1.2);
      } else if (mat === 'metal' || mat === 'ferro') {
        const clang = ctx.createOscillator();
        const cGain = ctx.createGain();
        clang.type = 'square';
        clang.frequency.setValueAtTime(420, t);
        clang.frequency.exponentialRampToValueAtTime(295, t + 0.12);
        cGain.gain.setValueAtTime(0.14 * gainMult * this.sfxGain, t);
        cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        clang.connect(cGain);
        cGain.connect(ctx.destination);
        clang.start(t);
        clang.stop(t + 0.135);
        this.playNoiseBurst(ctx, t, 0.055, 'highpass', 1600, 900, 0.13 * gainMult, 2.5);
      } else {
        // Cristal energético chime + crisp snap
        [880, 1320].forEach((freq, idx) => {
          const chime = ctx.createOscillator();
          const chGain = ctx.createGain();
          chime.type = 'sine';
          chime.frequency.setValueAtTime(freq, t + idx * 0.015);
          chime.frequency.exponentialRampToValueAtTime(freq * 1.15, t + 0.14);
          chGain.gain.setValueAtTime(0.14 * gainMult * this.sfxGain, t);
          chGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
          chime.connect(chGain);
          chGain.connect(ctx.destination);
          chime.start(t);
          chime.stop(t + 0.17);
        });
      }
    };

    triggerLayer(now, 1.0);
    if (isStructure) {
      triggerLayer(now + 0.055, 0.78);
    }
  }

  public playFootstep(terrain: TerrainSurface, isSprinting = false) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;
    const volBoost = isSprinting ? 1.2 : 0.85;

    switch (terrain) {
      case 'grass': {
        this.playNoiseBurst(ctx, now, 0.075, 'lowpass', 780 * jitter, 280, 0.12 * volBoost, 0.9);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(92 * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.05);
        g.gain.setValueAtTime(0.08 * volBoost * this.sfxGain, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.06);
        break;
      }
      case 'sand': {
        this.playNoiseBurst(ctx, now, 0.11, 'bandpass', 1950 * jitter, 1100, 0.14 * volBoost, 1.1);
        break;
      }
      case 'water': {
        this.playNoiseBurst(ctx, now, 0.14, 'bandpass', 1350 * jitter, 480, 0.18 * volBoost, 1.6);
        const bubble = ctx.createOscillator();
        const bg = ctx.createGain();
        bubble.type = 'sine';
        bubble.frequency.setValueAtTime(240 * jitter, now + 0.015);
        bubble.frequency.exponentialRampToValueAtTime(460 * jitter, now + 0.09);
        bg.gain.setValueAtTime(0.09 * volBoost * this.sfxGain, now + 0.015);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        bubble.connect(bg);
        bg.connect(ctx.destination);
        bubble.start(now + 0.015);
        bubble.stop(now + 0.105);
        break;
      }
      case 'rock': {
        const tap = ctx.createOscillator();
        const tg = ctx.createGain();
        tap.type = 'triangle';
        tap.frequency.setValueAtTime(340 * jitter, now);
        tap.frequency.exponentialRampToValueAtTime(115, now + 0.055);
        tg.gain.setValueAtTime(0.14 * volBoost * this.sfxGain, now);
        tg.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        tap.connect(tg);
        tg.connect(ctx.destination);
        tap.start(now);
        tap.stop(now + 0.07);
        this.playNoiseBurst(ctx, now, 0.05, 'bandpass', 1400 * jitter, 800, 0.1 * volBoost, 1.5);
        break;
      }
      case 'road': {
        const heel = ctx.createOscillator();
        const hg = ctx.createGain();
        heel.type = 'sine';
        heel.frequency.setValueAtTime(210 * jitter, now);
        heel.frequency.exponentialRampToValueAtTime(68, now + 0.05);
        hg.gain.setValueAtTime(0.14 * volBoost * this.sfxGain, now);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        heel.connect(hg);
        hg.connect(ctx.destination);
        heel.start(now);
        heel.stop(now + 0.06);
        this.playNoiseBurst(ctx, now, 0.04, 'highpass', 1100, 600, 0.08 * volBoost, 1.0);
        break;
      }
      case 'wood': {
        const plank = ctx.createOscillator();
        const pg = ctx.createGain();
        plank.type = 'triangle';
        plank.frequency.setValueAtTime(175 * jitter, now);
        plank.frequency.exponentialRampToValueAtTime(88, now + 0.065);
        pg.gain.setValueAtTime(0.16 * volBoost * this.sfxGain, now);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        plank.connect(pg);
        pg.connect(ctx.destination);
        plank.start(now);
        plank.stop(now + 0.08);
        break;
      }
      case 'metal': {
        [680, 1020].forEach((freq, i) => {
          const clink = ctx.createOscillator();
          const cg = ctx.createGain();
          clink.type = i === 0 ? 'square' : 'triangle';
          clink.frequency.setValueAtTime(freq * jitter, now);
          clink.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.07);
          cg.gain.setValueAtTime((i === 0 ? 0.07 : 0.09) * volBoost * this.sfxGain, now);
          cg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
          clink.connect(cg);
          cg.connect(ctx.destination);
          clink.start(now);
          clink.stop(now + 0.085);
        });
        break;
      }
      case 'crystal': {
        const gem = ctx.createOscillator();
        const gg = ctx.createGain();
        gem.type = 'sine';
        gem.frequency.setValueAtTime(1280 * jitter, now);
        gem.frequency.exponentialRampToValueAtTime(1640 * jitter, now + 0.08);
        gg.gain.setValueAtTime(0.1 * volBoost * this.sfxGain, now);
        gg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        gem.connect(gg);
        gg.connect(ctx.destination);
        gem.start(now);
        gem.stop(now + 0.095);
        break;
      }
    }
  }

  public playLandImpact(terrain: TerrainSurface) {
    this.playFootstep(terrain, true);
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    const thump = ctx.createOscillator();
    const g = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(110, now);
    thump.frequency.exponentialRampToValueAtTime(36, now + 0.11);
    g.gain.setValueAtTime(0.22 * this.sfxGain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    thump.connect(g);
    g.connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.13);
  }

  public playStructureDestroy(mat: MaterialType | VoxelMaterialType, isMassive = false) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    const scale = isMassive ? 1.25 : 1.0;

    // Deep collapse rumble
    this.playNoiseBurst(
      ctx,
      now,
      isMassive ? 0.42 : 0.28,
      'lowpass',
      mat === 'metal' || mat === 'ferro' ? 1800 : 880,
      140,
      0.28 * scale,
      1.1
    );

    if (mat === 'cristal') {
      // Crystalline shatter cascade
      [1980, 1520, 2460, 1180].forEach((freq, idx) => {
        const t = now + idx * 0.032;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.14);
        gain.gain.setValueAtTime(0.14 * this.sfxGain, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.16);
      });
      return;
    }

    // 3 staggered debris collapse cracks/clatters
    const baseFreqs =
      mat === 'wood' || mat === 'tronco'
        ? [240, 175, 130]
        : mat === 'stone' || mat === 'pedra'
        ? [135, 95, 72]
        : [520, 390, 640];

    baseFreqs.forEach((f, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = mat === 'metal' || mat === 'ferro' ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.42, t + 0.12);
      gain.gain.setValueAtTime(0.19 * scale * this.sfxGain, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  public playChestOpen() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      const now = ctx.currentTime + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.14 * this.sfxGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }

  public playShieldSip() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.25);
    gain.gain.setValueAtTime(0.16 * this.sfxGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playSlide() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    const dur = 0.35;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18 * this.sfxGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playExplosion() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, now, 0.55, 'lowpass', 620, 75, 0.45, 0.9);
    const boom = ctx.createOscillator();
    const bGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(125, now);
    boom.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    bGain.gain.setValueAtTime(0.45 * this.sfxGain, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    boom.connect(bGain);
    bGain.connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 0.45);
  }

  public playLaunchPad() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.35);
    g.gain.setValueAtTime(0.18 * this.sfxGain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.44);
    this.playNoiseBurst(ctx, now, 0.35, 'bandpass', 1200, 3200, 0.16, 1.2);
  }

  public playWeakPoint(combo = 0) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    const base = 660 * Math.pow(1.08, Math.min(8, combo));
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.4, now + 0.1);
    g.gain.setValueAtTime(0.2 * this.sfxGain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playLlamaOpen() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((f, idx) => {
      const now = ctx.currentTime + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.16 * this.sfxGain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  public playRebootVan() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const notes = [392, 523.25, 659.25, 1046.5];
    notes.forEach((f, idx) => {
      const now = ctx.currentTime + idx * 0.12;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.2 * this.sfxGain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.46);
    });
  }

  public playEditBuild() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(840, now);
    osc.frequency.exponentialRampToValueAtTime(1240, now + 0.06);
    g.gain.setValueAtTime(0.16 * this.sfxGain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playVictoryFanfare() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.18 * this.sfxGain, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.56);
    });
  }

  public playZoneWarning(isShrinking: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    const tones = isShrinking ? [680, 510, 680] : [523.25, 659.25];
    tones.forEach((freq, idx) => {
      const t = now + idx * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isShrinking ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11 * this.sfxGain, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  public playGasDamageTick() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, now, 0.22, 'bandpass', 1400, 420, 0.16, 1.8);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.16);
    gain.gain.setValueAtTime(0.14 * this.sfxGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public startEmoteMusic(animId: EmoteAnimId, bpm: number) {
    this.stopEmoteMusic();
    const ctx = this.ensureContext();
    if (!ctx || this.musicGain <= 0.01) return;

    const melodies: Record<EmoteAnimId, number[]> = {
      victory_dance: [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0],
      epic_beat: [220, 220, 329.63, 293.66, 261.63, 246.94, 220, 329.63],
      tactical_salute: [293.66, 440, 392, 440, 293.66, 440, 587.33, 440],
      ninja_spin: [329.63, 392, 493.88, 659.25, 587.33, 493.88, 392, 329.63],
      flag_booyah: [392.0, 523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 523.25],
    };
    const notes = melodies[animId] || melodies.victory_dance;
    let step = 0;
    const intervalMs = Math.round((60 / bpm / 2) * 1000);

    const playStep = () => {
      if (!this.ctx || this.musicGain <= 0.01) return;
      const now = this.ctx.currentTime;
      const freq = notes[step % notes.length];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = step % 2 === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.075 * this.musicGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);

      if (step % 2 === 0) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(115, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.09);
        kGain.gain.setValueAtTime(0.14 * this.musicGain, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        kick.connect(kGain);
        kGain.connect(this.ctx.destination);
        kick.start(now);
        kick.stop(now + 0.11);
      }
      step++;
    };

    playStep();
    this.emoteTimer = window.setInterval(playStep, intervalMs);
  }

  public playFlagPlant() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, now, 0.14, 'lowpass', 950, 120, 0.25, 1.3);
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(150, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    tGain.gain.setValueAtTime(0.28 * this.sfxGain, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    thud.connect(tGain);
    tGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.19);

    [523.25, 783.99, 1046.5].forEach((freq, i) => {
      const t = now + 0.04 + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14 * this.sfxGain, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playVehicleEnter(kind: 'car' | 'moto') {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    if (kind === 'car') {
      // Door clunk + V8 engine ignition purr
      this.playNoiseBurst(ctx, now, 0.09, 'lowpass', 700, 180, 0.24, 1.2);
      const rev = ctx.createOscillator();
      const rGain = ctx.createGain();
      rev.type = 'sawtooth';
      rev.frequency.setValueAtTime(68, now + 0.08);
      rev.frequency.exponentialRampToValueAtTime(155, now + 0.32);
      rev.frequency.exponentialRampToValueAtTime(92, now + 0.48);
      rGain.gain.setValueAtTime(0.13 * this.sfxGain, now + 0.08);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      rev.connect(rGain);
      rGain.connect(ctx.destination);
      rev.start(now + 0.08);
      rev.stop(now + 0.52);
    } else {
      // Sport bike rev whine
      const rev = ctx.createOscillator();
      const rGain = ctx.createGain();
      rev.type = 'sawtooth';
      rev.frequency.setValueAtTime(115, now);
      rev.frequency.exponentialRampToValueAtTime(310, now + 0.24);
      rev.frequency.exponentialRampToValueAtTime(160, now + 0.42);
      rGain.gain.setValueAtTime(0.12 * this.sfxGain, now);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      rev.connect(rGain);
      rGain.connect(ctx.destination);
      rev.start(now);
      rev.stop(now + 0.45);
    }
  }

  public playNitroBoost() {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, now, 0.28, 'bandpass', 550, 2600, 0.22, 1.2);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.24);
    gain.gain.setValueAtTime(0.1 * this.sfxGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playPowerActivate(category: PowerCategory) {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxGain <= 0.01) return;
    const now = ctx.currentTime;

    if (category === 'ataque') {
      this.playNoiseBurst(ctx, now, 0.24, 'lowpass', 1800, 140, 0.26, 1.4);
      [220, 330, 440, 660].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + i * 0.03);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + i * 0.03 + 0.14);
        gain.gain.setValueAtTime(0.11 * this.sfxGain, now + i * 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.03);
        osc.stop(now + i * 0.03 + 0.19);
      });
    } else if (category === 'defesa') {
      [293.66, 440, 587.33].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.045);
        gain.gain.setValueAtTime(0.14 * this.sfxGain, now + i * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.045);
        osc.stop(now + i * 0.045 + 0.29);
      });
    } else if (category === 'mobilidade') {
      this.playNoiseBurst(ctx, now, 0.18, 'bandpass', 600, 3200, 0.22, 1.2);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
      gain.gain.setValueAtTime(0.16 * this.sfxGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    } else {
      // suporte
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.05);
        gain.gain.setValueAtTime(0.11 * this.sfxGain, now + i * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.05);
        osc.stop(now + i * 0.05 + 0.29);
      });
    }
  }

  public stopEmoteMusic() {
    if (this.emoteTimer !== null) {
      window.clearInterval(this.emoteTimer);
      this.emoteTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
