import { AudioSettings, RADIO_STATIONS, RadioStationId, WeaponId } from './types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;

  // Realistic Multi-Harmonic Automotive Engine Synthesis Nodes (V12 / V8 / Rolls-Royce / EV / Moto)
  private engineOsc: OscillatorNode | null = null;
  private engineRaspOsc: OscillatorNode | null = null;
  private engineHarmOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineOscPrimaryGain: GainNode | null = null;
  private engineOscRaspGain: GainNode | null = null;
  private engineOscHarmGain: GainNode | null = null;
  private engineOscSubGain: GainNode | null = null;
  private engineNoiseSource: AudioBufferSourceNode | null = null;
  private engineNoiseFilter: BiquadFilterNode | null = null;
  private engineNoiseGain: GainNode | null = null;
  private engineShaper: WaveShaperNode | null = null;
  private engineLowpass: BiquadFilterNode | null = null;
  private engineFormant: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;

  // Dynamic Overrun Crackle / Gear-Shift Pop & Drift-Entry Chirp Tracking
  private prevSpeedKmh = 0;
  private prevGear = 1;
  private prevThrottle = false;
  private prevDrifting = false;
  private driftChirpCooldown = 0;
  private popBurstCount = 0;
  private popBurstTimer = 0;
  private popCooldown = 0;

  // Multi-Layered Realistic Tire Slip & Drift Audio (Natural Rubber Chord + Tread Deformation + Asphalt Shear)
  private screechSource: AudioBufferSourceNode | null = null;
  private screechFilterA: BiquadFilterNode | null = null;
  private screechFilterB: BiquadFilterNode | null = null;
  private screechLfo: OscillatorNode | null = null;
  private screechLfoGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private scrubFilter: BiquadFilterNode | null = null;
  private scrubGain: GainNode | null = null;

  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicTimer = 0;
  private musicStep = 0;
  private unlocked = false;

  // Sheru Bhai Viral YT Shorts Outro ("Tadban Tadban") Web & Synth State
  private sheruOutroBus: GainNode | null = null;
  private sheruOutroNodes: AudioScheduledSourceNode[] = [];
  private sheruOutroTimers: number[] = [];
  private sheruOutroActive = false;
  public externalSongPlaying = false;

  public currentStation: RadioStationId = 'sunset_fm';
  public headphonesOn = true; // Listen to radio stations on foot via smartphone headphones!

  public settings: AudioSettings = {
    master: 0.72,
    music: 0.42,
    sfx: 0.85,
    ambience: 0.48,
  };

  private createExhaustCurve(amount = 4.2): Float32Array<ArrayBuffer> {
    const samples = 512;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      // Asymmetrical saturation produces authentic hoarse even+odd exhaust rasp harmonics
      const asym = x + 0.22 * x * x;
      curve[i] = Math.tanh(asym * amount) * 0.92;
    }
    return curve;
  }

  public unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();

      // Master soft-limiter compressor prevents loud exhaust pops from ever clipping
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 10;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.09;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.ambienceGain.connect(this.masterGain);
      this.masterGain.connect(limiter);
      limiter.connect(this.ctx.destination);

      this.applySettings(this.settings);

      // Shared 2-second white noise buffer for exhaust grit, rain, pops & drift tires
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = noiseBuf;

      // 1. BESPOKE 4-HARMONIC AUTOMOTIVE ENGINE SYNTHESIS (Lamborghini V12 / Rolls-Royce V12 / V8 / EV / Superbike)
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 52;

      this.engineRaspOsc = this.ctx.createOscillator();
      this.engineRaspOsc.type = 'sawtooth';
      this.engineRaspOsc.frequency.value = 78;

      this.engineHarmOsc = this.ctx.createOscillator();
      this.engineHarmOsc.type = 'triangle';
      this.engineHarmOsc.frequency.value = 156; // Upper V12 / EV inverter singing harmonic

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'sine';
      this.engineSubOsc.frequency.value = 26;

      this.engineOscPrimaryGain = this.ctx.createGain();
      this.engineOscPrimaryGain.gain.value = 0.48;
      this.engineOscRaspGain = this.ctx.createGain();
      this.engineOscRaspGain.gain.value = 0.30;
      this.engineOscHarmGain = this.ctx.createGain();
      this.engineOscHarmGain.gain.value = 0.22;
      this.engineOscSubGain = this.ctx.createGain();
      this.engineOscSubGain.gain.value = 0.46;

      this.engineNoiseSource = this.ctx.createBufferSource();
      this.engineNoiseSource.buffer = noiseBuf;
      this.engineNoiseSource.loop = true;
      this.engineNoiseFilter = this.ctx.createBiquadFilter();
      this.engineNoiseFilter.type = 'bandpass';
      this.engineNoiseFilter.frequency.value = 320;
      this.engineNoiseFilter.Q.value = 1.4;
      this.engineNoiseGain = this.ctx.createGain();
      this.engineNoiseGain.gain.value = 0.16;

      this.engineShaper = this.ctx.createWaveShaper();
      this.engineShaper.curve = this.createExhaustCurve(3.1);
      this.engineShaper.oversample = '2x';

      // Warm automotive exhaust manifold & cabin resonance peak
      this.engineFormant = this.ctx.createBiquadFilter();
      this.engineFormant.type = 'peaking';
      this.engineFormant.frequency.value = 240;
      this.engineFormant.Q.value = 1.8;
      this.engineFormant.gain.value = 5.5;

      this.engineLowpass = this.ctx.createBiquadFilter();
      this.engineLowpass.type = 'lowpass';
      this.engineLowpass.frequency.value = 520;
      this.engineLowpass.Q.value = 1.25;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc.connect(this.engineOscPrimaryGain);
      this.engineRaspOsc.connect(this.engineOscRaspGain);
      this.engineHarmOsc.connect(this.engineOscHarmGain);
      this.engineSubOsc.connect(this.engineOscSubGain);
      this.engineNoiseSource.connect(this.engineNoiseFilter);
      this.engineNoiseFilter.connect(this.engineNoiseGain);

      this.engineOscPrimaryGain.connect(this.engineShaper);
      this.engineOscRaspGain.connect(this.engineShaper);
      this.engineOscHarmGain.connect(this.engineShaper);
      this.engineOscSubGain.connect(this.engineShaper);
      this.engineNoiseGain.connect(this.engineShaper);

      this.engineShaper.connect(this.engineFormant);
      this.engineFormant.connect(this.engineLowpass);
      this.engineLowpass.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);

      this.engineOsc.start();
      this.engineRaspOsc.start();
      this.engineHarmOsc.start();
      this.engineSubOsc.start();
      this.engineNoiseSource.start();

      // Turbo Spool / EV Inverter Sing layer
      this.turboOsc = this.ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.value = 1400;
      this.turboGain = this.ctx.createGain();
      this.turboGain.gain.value = 0;
      this.turboOsc.connect(this.turboGain);
      this.turboGain.connect(this.sfxGain);
      this.turboOsc.start();

      // 2. Continuous police siren synth (kept muted when wantedLevel === 0)
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 620;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.sfxGain);
      this.sirenOsc.start();

      // 3. Continuous filtered noise for coastal waves & rain
      this.rainSource = this.ctx.createBufferSource();
      this.rainSource.buffer = noiseBuf;
      this.rainSource.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 880;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.03;
      this.rainSource.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.ambienceGain);
      this.rainSource.start();

      // 4. REALISTIC MICHELIN/PIRELLI 3-LAYER TIRE DRIFT SYNTH (Warm Rubber Chord + Tread Deformation + Asphalt Shear)
      this.screechSource = this.ctx.createBufferSource();
      this.screechSource.buffer = noiseBuf;
      this.screechSource.loop = true;

      // Primary rubber slip resonance (wider natural Q so it sounds like real tires, not a sine whistle!)
      this.screechFilterA = this.ctx.createBiquadFilter();
      this.screechFilterA.type = 'bandpass';
      this.screechFilterA.frequency.value = 1220;
      this.screechFilterA.Q.value = 5.4;

      // Secondary warm rubber sidewall body
      this.screechFilterB = this.ctx.createBiquadFilter();
      this.screechFilterB.type = 'bandpass';
      this.screechFilterB.frequency.value = 760;
      this.screechFilterB.Q.value = 3.8;

      // Subtle organic road-surface tread modulation
      this.screechLfo = this.ctx.createOscillator();
      this.screechLfo.type = 'triangle';
      this.screechLfo.frequency.value = 11;
      this.screechLfoGain = this.ctx.createGain();
      this.screechLfoGain.gain.value = 68;
      this.screechLfo.connect(this.screechLfoGain);
      this.screechLfoGain.connect(this.screechFilterA.frequency);
      this.screechLfo.start();

      const screechDrive = this.ctx.createWaveShaper();
      screechDrive.curve = this.createExhaustCurve(1.65);

      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;

      // Deep asphalt shear & rubber grain layer (gives heavy road-contact realism!)
      this.scrubFilter = this.ctx.createBiquadFilter();
      this.scrubFilter.type = 'bandpass';
      this.scrubFilter.frequency.value = 340;
      this.scrubFilter.Q.value = 1.15;
      this.scrubGain = this.ctx.createGain();
      this.scrubGain.gain.value = 0;

      this.screechSource.connect(this.screechFilterA);
      this.screechSource.connect(this.screechFilterB);
      this.screechFilterA.connect(screechDrive);
      this.screechFilterB.connect(screechDrive);
      screechDrive.connect(this.screechGain);
      this.screechGain.connect(this.sfxGain);

      this.screechSource.connect(this.scrubFilter);
      this.scrubFilter.connect(this.scrubGain);
      this.scrubGain.connect(this.sfxGain);

      this.screechSource.start();

      this.unlocked = true;
    } catch {
      // Audio unavailable in headless / restricted environments
    }
  }

  public cycleRadioStation(): RadioStationId {
    const idx = RADIO_STATIONS.findIndex((s) => s.id === this.currentStation);
    const next = RADIO_STATIONS[(idx + 1) % RADIO_STATIONS.length];
    this.currentStation = next.id;
    this.musicStep = 0;
    this.playUIClick('click');
    return this.currentStation;
  }

  public setRadioStation(id: RadioStationId) {
    this.currentStation = id;
    this.musicStep = 0;
  }

  public getStationName(): string {
    return RADIO_STATIONS.find((s) => s.id === this.currentStation)?.name || 'Radio Off';
  }

  public applySettings(next: AudioSettings) {
    this.settings = { ...next };
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.master, now, 0.05);
    this.musicGain.gain.setTargetAtTime(this.settings.music * 0.28, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx * 0.48, now, 0.05);
    this.ambienceGain.gain.setTargetAtTime(this.settings.ambience * 0.34, now, 0.05);
  }

  /** Loud straight-pipe street-tuner exhaust crackle / gunshot backfire pop! */
  public playExhaustPop(intensity = 0.9) {
    if (!this.ctx || !this.sfxGain || !this.unlocked) return;
    const now = this.ctx.currentTime;

    // 1. Punchy exhaust pressure thump
    const thump = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thump.type = 'sawtooth';
    thump.frequency.setValueAtTime(165 + Math.random() * 55, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.075);
    tg.gain.setValueAtTime(0.42 * intensity, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    thump.connect(tg);
    tg.connect(this.sfxGain);
    thump.start(now);
    thump.stop(now + 0.095);

    // 2. Sharp metallic crackle transient burst
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const offset = Math.random() * 1.4;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(880 + Math.random() * 720, now);
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.55 * intensity, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.065 + Math.random() * 0.03);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now, offset, 0.11);
    }
  }

  /** Authentic JDM/Street-Tuner turbo blow-off valve flutter ("stu-tu-tu-tu") on throttle lift! */
  public playTurboFlutter(intensity = 0.7) {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const chirps = 4;
    for (let i = 0; i < chirps; i++) {
      const t = now + i * 0.058;
      const decay = 1 - i * 0.2;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 5.5;
      f.frequency.setValueAtTime(2200 - i * 240, t);
      f.frequency.exponentialRampToValueAtTime(1150, t + 0.048);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16 * intensity * decay, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.052);
      n.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      n.start(t, Math.random() * 1.2, 0.06);
    }
  }

  /** Realistic brief tire-breakaway rubber chirp when kicking the tail out into a drift! */
  public playDriftChirp(intensity = 0.85) {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 6.2;
    bp.frequency.setValueAtTime(980, now);
    bp.frequency.exponentialRampToValueAtTime(1680, now + 0.085);
    bp.frequency.exponentialRampToValueAtTime(1180, now + 0.19);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24 * intensity, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    n.start(now, Math.random() * 0.9, 0.23);
  }

  public setExternalSongPlaying(active: boolean) {
    this.externalSongPlaying = active;
    if (active) {
      this.stopSheruBhaiOutro();
    }
  }

  public update(
    dt: number,
    elapsed: number,
    inVehicle: boolean,
    speedKmh: number,
    isRaining: boolean,
    wantedLevel: number,
    paused: boolean,
    isNitro = false,
    aircraftKind?: 'prop' | 'jet' | 'heli',
    isDrifting = false,
    driftAngleDeg = 0,
    isThrottle = false,
    vehicleCategory?: string,
    vehicleSpecId?: string,
    isEV = false
  ) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;

    if (this.popCooldown > 0) this.popCooldown = Math.max(0, this.popCooldown - dt);
    if (this.driftChirpCooldown > 0) this.driftChirpCooldown = Math.max(0, this.driftChirpCooldown - dt);

    // Trigger rapid-fire overrun exhaust crackle pops queued on deceleration / shift (non-EV combustion only)
    if (this.popBurstCount > 0 && inVehicle && !paused && !aircraftKind && !isEV) {
      this.popBurstTimer -= dt;
      if (this.popBurstTimer <= 0) {
        this.playExhaustPop(0.72 + Math.random() * 0.32);
        this.popBurstCount--;
        this.popBurstTimer = 0.068 + Math.random() * 0.075;
      }
    }

    if (
      this.engineGain &&
      this.engineOsc &&
      this.engineRaspOsc &&
      this.engineHarmOsc &&
      this.engineSubOsc &&
      this.engineOscPrimaryGain &&
      this.engineOscRaspGain &&
      this.engineOscHarmGain &&
      this.engineOscSubGain &&
      this.engineLowpass &&
      this.engineFormant &&
      this.engineNoiseFilter &&
      this.engineNoiseGain
    ) {
      if (inVehicle && !paused) {
        const isLamboV12 =
          vehicleSpecId === 'lamborghini_revuelto' ||
          vehicleSpecId === 'lamborghini_huracan' ||
          vehicleSpecId === 'vipera_hyper' ||
          vehicleSpecId === 'hyper_f1' ||
          vehicleSpecId === 'gt3_track';
        const isRollsRoyce = vehicleSpecId === 'rolls_royce_phantom';
        const isMuscleV8 =
          vehicleCategory === 'muscle' ||
          vehicleSpecId === 'g_wagon_lux' ||
          vehicleSpecId === 'sheru_armored_suv' ||
          vehicleSpecId === 'mud_truck_4x4' ||
          vehicleSpecId === 'baja_trophy';
        const isMoto = vehicleCategory === 'motorcycle';
        const isHeavy = vehicleCategory === 'truck' || vehicleCategory === 'bus' || vehicleCategory === 'tank';

        // Realistic 7-speed DCT exotic gearbox vs 6-speed street gearbox RPM curve
        const gearBands = isLamboV12
          ? [0, 52, 102, 152, 206, 264, 325, 420]
          : [0, 38, 76, 120, 170, 230, 340];
        let gear = 1;
        for (let g = 1; g < gearBands.length; g++) {
          if (speedKmh >= gearBands[g]) gear = Math.min(gearBands.length - 1, g + 1);
        }
        const gearFloor = gearBands[gear - 1] ?? 0;
        const gearCeil = gearBands[gear] ?? 340;
        const gearProgress = Math.max(0, Math.min(1, (speedKmh - gearFloor) / Math.max(24, gearCeil - gearFloor)));

        // Detect upshift at speed -> crisp DCT exhaust bark (muted on Rolls-Royce & EV!)
        if (!aircraftKind && !isEV && !isRollsRoyce && gear > this.prevGear && speedKmh > 38 && this.popCooldown <= 0) {
          this.playExhaustPop(isLamboV12 ? 1.05 : 0.85);
          this.popCooldown = isLamboV12 ? 0.28 : 0.42;
        }
        // Detect high-RPM throttle lift-off -> authentic titanium overrun crackle + turbo flutter
        const liftedOff = this.prevThrottle && !isThrottle && speedKmh > 44 && !aircraftKind && !isEV && !isRollsRoyce;
        const hardDecel = !aircraftKind && !isEV && !isRollsRoyce && this.prevSpeedKmh - speedKmh > 28 * dt && speedKmh > 40;
        if ((liftedOff || hardDecel) && this.popCooldown <= 0) {
          this.popBurstCount = isLamboV12 ? 3 + Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 2);
          this.popBurstTimer = 0.025;
          this.popCooldown = 1.0;
          if (speedKmh > 70 && !isLamboV12) {
            this.playTurboFlutter(0.7);
          }
        }
        this.prevGear = gear;
        this.prevSpeedKmh = speedKmh;
        this.prevThrottle = isThrottle;

        let baseFreq = 46 + gearProgress * 92 + Math.min(46, speedKmh * 0.15) + (isThrottle ? 12 : 0) + (isNitro ? 34 : 0);
        let raspMult = 1.5;
        let harmMult = 2.0;
        let subMult = 0.5;
        let pGain = 0.46;
        let rGain = 0.28;
        let hGain = 0.18;
        let sGain = 0.46;
        let lowpassFreq = 420 + gearProgress * 1150 + (isThrottle ? 480 : 0) + (isNitro ? 720 : 0);
        let formantFreq = 250 + gearProgress * 290 + (isThrottle ? 95 : 0);
        let noiseLvl = 0.12 + gearProgress * 0.18 + (isThrottle ? 0.1 : 0) + (isNitro ? 0.14 : 0);
        let gainTarget = 0.15 + gearProgress * 0.14 + (isThrottle ? 0.07 : 0) + (isNitro ? 0.08 : 0);

        if (isEV) {
          // Futuristic Dual-Motor Hyper EV Harmonic Inverter Whine (smooth, high-tech, zero exhaust noise!)
          baseFreq = 115 + speedKmh * 2.1 + (isNitro ? 95 : 0);
          raspMult = 1.5;
          harmMult = 3.0;
          subMult = 0.5;
          pGain = 0.12;
          rGain = 0.08;
          hGain = 0.54;
          sGain = 0.28;
          lowpassFreq = 1800 + speedKmh * 8;
          formantFreq = 620 + speedKmh * 3.5;
          noiseLvl = 0.02;
          gainTarget = 0.07 + Math.min(0.14, speedKmh / 240);
        } else if (isLamboV12) {
          // Authentic Italian 6.5L Naturally-Aspirated V12 Scream (soaring 3rd-order harmonic choir!)
          const idlePurr = speedKmh < 8 ? Math.sin(elapsed * 28) * 2.4 : 0;
          baseFreq = 64 + gearProgress * 142 + Math.min(72, speedKmh * 0.22) + (isThrottle ? 18 : 0) + (isNitro ? 48 : 0) + idlePurr;
          raspMult = 1.5;   // Perfect 5th (iconic V12 firing-order chord!)
          harmMult = 3.0;   // Screaming 3rd harmonic exotic wail
          subMult = 0.5;
          pGain = 0.48;
          rGain = 0.36;
          hGain = 0.38;
          sGain = 0.34;
          lowpassFreq = 680 + gearProgress * 2150 + (isThrottle ? 700 : 0) + (isNitro ? 950 : 0);
          formantFreq = 420 + gearProgress * 560;
          noiseLvl = 0.15 + gearProgress * 0.22;
          gainTarget = 0.17 + gearProgress * 0.16 + (isThrottle ? 0.07 : 0) + (isNitro ? 0.08 : 0);
        } else if (isRollsRoyce) {
          // Aristocratic Whisper-Silky Twin-Turbo 6.75L V12 (deep plush warmth, effortless torque)
          baseFreq = 36 + gearProgress * 46 + Math.min(28, speedKmh * 0.09) + (isThrottle ? 7 : 0);
          raspMult = 1.498;
          harmMult = 2.0;
          subMult = 0.5;
          pGain = 0.32;
          rGain = 0.14;
          hGain = 0.12;
          sGain = 0.68;
          lowpassFreq = 260 + gearProgress * 440 + (isThrottle ? 160 : 0);
          formantFreq = 165 + gearProgress * 120;
          noiseLvl = 0.045;
          gainTarget = 0.11 + gearProgress * 0.09 + (isThrottle ? 0.04 : 0);
        } else if (isMuscleV8) {
          // Deep Cross-Plane V8 Burble & Choppy Cam Lope
          const camChop = (speedKmh < 14 ? 5.2 : 1.6) * (Math.sin(elapsed * 18) + 0.5 * Math.sin(elapsed * 33));
          baseFreq = 38 + gearProgress * 72 + Math.min(36, speedKmh * 0.12) + (isThrottle ? 12 : 0) + camChop;
          raspMult = 1.335; // Gritty 4th harmonic V8 growl
          harmMult = 2.01;
          subMult = 0.5;
          pGain = 0.56;
          rGain = 0.32;
          hGain = 0.16;
          sGain = 0.64;
          lowpassFreq = 340 + gearProgress * 920 + (isThrottle ? 420 : 0);
          formantFreq = 195 + gearProgress * 220;
          noiseLvl = 0.18 + gearProgress * 0.22;
          gainTarget = 0.17 + gearProgress * 0.14 + (isThrottle ? 0.07 : 0);
        } else if (isMoto) {
          // High-Revving Italian V4 Superbike / Commuter Scooter
          const isScooter = vehicleSpecId === 'activa_scooter';
          baseFreq = isScooter
            ? 56 + Math.min(78, speedKmh * 0.85) + (isThrottle ? 10 : 0)
            : 88 + gearProgress * 155 + Math.min(64, speedKmh * 0.25) + (isThrottle ? 20 : 0);
          raspMult = isScooter ? 1.5 : 1.506;
          harmMult = isScooter ? 2.0 : 2.5;
          pGain = isScooter ? 0.34 : 0.46;
          rGain = isScooter ? 0.16 : 0.34;
          hGain = isScooter ? 0.18 : 0.34;
          lowpassFreq = isScooter ? 520 + speedKmh * 5 : 950 + gearProgress * 2100;
          noiseLvl = isScooter ? 0.06 : 0.14;
          gainTarget = isScooter ? 0.11 : 0.16 + gearProgress * 0.14;
        } else if (isHeavy) {
          // Deep Throaty Diesel Turbo Roar
          baseFreq = 32 + gearProgress * 48 + Math.min(24, speedKmh * 0.09);
          lowpassFreq = 300 + gearProgress * 560;
          sGain = 0.7;
          noiseLvl = 0.22;
        } else {
          // Subtle idle cam-lope on street cars
          if (speedKmh < 8) {
            baseFreq += Math.sin(elapsed * 20) * 2.6;
          }
        }

        if (speedKmh > 1200) {
          // 10,000 KM/H Quantum Scramjet Plasma Roar
          baseFreq = 320 + Math.min(480, (speedKmh - 1200) * 0.055);
          lowpassFreq = 4600;
          noiseLvl = 0.44;
          gainTarget = 0.31;
          harmMult = 2.4;
          hGain = 0.36;
        } else if (speedKmh > 360) {
          // Supersonic Mach 1000 twin-turbine jet roar
          baseFreq = 195 + Math.min(400, (speedKmh - 360) * 0.52);
          lowpassFreq = 3200;
          noiseLvl = 0.38;
          gainTarget = 0.28;
        } else if (aircraftKind === 'jet') {
          baseFreq = 125 + Math.min(340, speedKmh) * 1.1 + (isNitro ? 90 : 0);
          lowpassFreq = 2400;
          noiseLvl = 0.36;
          gainTarget = 0.22 + Math.min(0.18, speedKmh / 420);
        } else if (aircraftKind === 'prop') {
          baseFreq = 64 + Math.min(200, speedKmh) * 0.78;
          lowpassFreq = 900;
          gainTarget = 0.18;
        } else if (aircraftKind === 'heli') {
          baseFreq = 34 + Math.sin(elapsed * 26) * 8 + Math.min(120, speedKmh) * 0.32;
          lowpassFreq = 580;
          gainTarget = 0.18;
        }

        this.engineOsc.frequency.setTargetAtTime(Math.max(22, baseFreq), now, 0.04);
        this.engineRaspOsc.frequency.setTargetAtTime(Math.max(32, baseFreq * raspMult), now, 0.04);
        this.engineHarmOsc.frequency.setTargetAtTime(Math.max(48, baseFreq * harmMult), now, 0.04);
        this.engineSubOsc.frequency.setTargetAtTime(Math.max(16, baseFreq * subMult), now, 0.045);

        this.engineOscPrimaryGain.gain.setTargetAtTime(pGain, now, 0.06);
        this.engineOscRaspGain.gain.setTargetAtTime(rGain, now, 0.06);
        this.engineOscHarmGain.gain.setTargetAtTime(hGain, now, 0.06);
        this.engineOscSubGain.gain.setTargetAtTime(sGain, now, 0.06);

        this.engineLowpass.frequency.setTargetAtTime(lowpassFreq, now, 0.05);
        this.engineFormant.frequency.setTargetAtTime(formantFreq, now, 0.06);
        this.engineNoiseFilter.frequency.setTargetAtTime(220 + gearProgress * 420 + (isNitro ? 260 : 0), now, 0.06);
        this.engineNoiseGain.gain.setTargetAtTime(noiseLvl, now, 0.06);
        this.engineGain.gain.setTargetAtTime(gainTarget, now, 0.055);

        // Turbo Spool / EV Inverter Harmonic layer
        if (this.turboOsc && this.turboGain) {
          if (isEV) {
            this.turboOsc.frequency.setTargetAtTime(420 + speedKmh * 7.2 + (isNitro ? 340 : 0), now, 0.06);
            this.turboGain.gain.setTargetAtTime(Math.min(0.055, (speedKmh / 160) * 0.045), now, 0.06);
          } else {
            const spoolAmt =
              !aircraftKind && !isLamboV12 && (isThrottle || isNitro) && speedKmh > 35
                ? Math.min(1, (speedKmh - 35) / 145) * (isNitro ? 0.95 : isRollsRoyce ? 0.22 : 0.45)
                : 0;
            this.turboOsc.frequency.setTargetAtTime(1400 + gearProgress * 1850 + (isNitro ? 920 : 0), now, 0.08);
            this.turboGain.gain.setTargetAtTime(spoolAmt * 0.042, now, 0.08);
          }
        }
      } else {
        this.engineGain.gain.setTargetAtTime(0, now, 0.09);
        if (this.turboGain) this.turboGain.gain.setTargetAtTime(0, now, 0.08);
        this.prevSpeedKmh = 0;
        this.prevThrottle = false;
        this.popBurstCount = 0;
      }
    }

    // REALISTIC 3-LAYER TIRE DRIFT SOUND (Entry Chirp + Natural Rubber Slip Chord + Deep Asphalt Shear)
    if (this.screechGain && this.screechFilterA && this.screechFilterB && this.scrubGain && this.scrubFilter && this.screechLfo) {
      const slidingNow = Boolean(inVehicle && isDrifting && !paused && speedKmh > 20 && !aircraftKind);
      if (slidingNow && !this.prevDrifting && this.driftChirpCooldown <= 0) {
        this.playDriftChirp(Math.min(1, 0.45 + speedKmh / 150));
        this.driftChirpCooldown = 0.55;
      }
      this.prevDrifting = slidingNow;

      if (slidingNow) {
        const slipNorm = Math.min(1, driftAngleDeg / 48);
        const speedNorm = Math.min(1, speedKmh / 150);
        const rubberGain = Math.min(0.24, 0.065 + slipNorm * 0.13 + speedNorm * 0.05);
        // Natural performance-tire slip frequency curve (warm rubber compound, never harsh piercing sine)
        const freqA = 1040 + slipNorm * 460 + speedNorm * 220;
        const freqB = 640 + slipNorm * 260 + speedNorm * 120;
        this.screechFilterA.frequency.setTargetAtTime(freqA, now, 0.055);
        this.screechFilterB.frequency.setTargetAtTime(freqB, now, 0.055);
        this.screechLfo.frequency.setTargetAtTime(9.5 + speedNorm * 11, now, 0.08);
        this.screechGain.gain.setTargetAtTime(rubberGain, now, 0.06);

        // Deep heavy asphalt shear & gravel tire-scrub floor
        this.scrubFilter.frequency.setTargetAtTime(280 + speedNorm * 240 + slipNorm * 110, now, 0.055);
        this.scrubGain.gain.setTargetAtTime(Math.min(0.3, 0.1 + slipNorm * 0.14 + speedNorm * 0.08), now, 0.06);
      } else {
        this.screechGain.gain.setTargetAtTime(0, now, 0.08);
        this.scrubGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }

    if (this.rainGain) {
      const targetAmb = paused ? 0 : isRaining ? 0.28 : 0.042;
      this.rainGain.gain.setTargetAtTime(targetAmb, now, 0.25);
    }

    if (this.sirenGain && this.sirenOsc) {
      if (wantedLevel > 0 && !paused) {
        const wail = 620 + Math.sin(elapsed * 4.4) * 220;
        this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.04);
        this.sirenGain.gain.setTargetAtTime(0.055, now, 0.15);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.15);
      }
    }

    // Play procedural Radio Station music (paused while Sheru Bhai's web/synth outro anthem is dropping!)
    if (
      !paused &&
      !this.sheruOutroActive &&
      !this.externalSongPlaying &&
      (inVehicle || this.headphonesOn) &&
      this.settings.music > 0.01 &&
      this.musicGain &&
      this.currentStation !== 'off'
    ) {
      const station = RADIO_STATIONS.find((s) => s.id === this.currentStation);
      const stepSec = station && station.bpm > 0 ? 60 / (station.bpm * 2) : 0.35;
      this.musicTimer += dt;
      if (this.musicTimer >= stepSec) {
        this.musicTimer = 0;
        this.playRadioStep(this.currentStation);
      }
    }
  }

  public playCarHorn() {
    if (!this.ctx || !this.sfxGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const freqs = [349.2, 440.0];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
      gain.gain.setValueAtTime(0.09, now + 0.24);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 1150;
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  public playFocusCue(entering: boolean) {
    if (!this.ctx || !this.sfxGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(entering ? 320 : 110, now);
    osc.frequency.exponentialRampToValueAtTime(entering ? 78 : 280, now + 0.28);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  private playRadioStep(station: RadioStationId) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const step = this.musicStep++;

    if (station === 'sunset_fm') {
      const arp = [
        220.0, 261.63, 329.63, 392.0, 174.61, 220.0, 261.63, 329.63,
        261.63, 329.63, 392.0, 493.88, 196.0, 246.94, 293.66, 392.0,
      ];
      this.triggerNote(arp[step % arp.length], step % 4 === 0 ? 'sawtooth' : 'triangle', 0.14, 0.24, now);
      if (step % 4 === 0) {
        this.triggerNote(arp[step % arp.length] * 0.5, 'sine', 0.22, 0.35, now);
      }
    } else if (station === 'bay_bass') {
      const bass = [110, 110, 130.81, 146.83, 98, 98, 130.81, 164.81];
      if (step % 2 === 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(135, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
        g.gain.setValueAtTime(0.32, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.16);
      }
      if (step % 2 === 1) {
        this.triggerNote(bass[(step >> 1) % bass.length], 'sawtooth', 0.16, 0.18, now);
      }
    } else if (station === 'coast_chill') {
      if (step % 2 === 0) {
        const chords = [
          [261.63, 329.63, 392.0],
          [220.0, 261.63, 329.63],
          [174.61, 220.0, 261.63],
          [196.0, 246.94, 293.66],
        ];
        const chord = chords[(step >> 2) % chords.length];
        const note = chord[(step >> 1) % chord.length];
        this.triggerNote(note, 'sine', 0.16, 0.52, now);
      }
    } else if (station === 'express_rock') {
      const riff = [146.83, 146.83, 174.61, 196.0, 146.83, 220.0, 196.0, 174.61];
      this.triggerNote(riff[step % riff.length], 'sawtooth', 0.18, 0.17, now);
      if (step % 4 === 0) {
        this.triggerNote(riff[step % riff.length] * 2, 'square', 0.08, 0.16, now);
      }
    }
  }

  private triggerNote(freq: number, type: OscillatorType, vol: number, dur: number, now: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = type === 'sawtooth' ? 1400 : 2800;
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playHorn() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    for (const freq of [392, 493.88]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.34);
    }
  }

  public playNitroWhoosh() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Raspy anti-lag nitro ignition bang + turbine surge
    this.playExhaustPop(0.85);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.28);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playFootstep() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.07);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playWeaponFire(weaponId: WeaponId) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    if (weaponId === 'unarmed') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.09);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    } else if (weaponId === 'stun_baton') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.14);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    } else if (weaponId === 'shotgun') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(weaponId === 'smg' ? 420 : 320, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.11);
      g.gain.setValueAtTime(0.35, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    }

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playUIClick(tone: 'click' | 'purchase' | 'door' | 'mission' | 'hit' = 'click') {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = tone === 'hit' ? 'sawtooth' : 'sine';

    if (tone === 'purchase') {
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      osc.frequency.setValueAtTime(783.99, now + 0.16);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.36);
      return;
    }

    if (tone === 'mission') {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554.37, now + 0.1);
      osc.frequency.setValueAtTime(659.25, now + 0.2);
      osc.frequency.setValueAtTime(880, now + 0.3);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.58);
      return;
    }

    const freq = tone === 'door' ? 240 : tone === 'hit' ? 140 : 620;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.6, now + 0.09);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playCashSteal() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1174.66, now + 0.06);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playHeistAlarm() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.setValueAtTime(520, now + 0.14);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playCannonFire() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.38);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  public playExplosion() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    g.gain.setValueAtTime(0.5, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  /** Deep Silverback King Kong Primate Roar (formant-filtered bellow + resonant chest rumble) */
  public playKongRoar() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.createExhaustCurve(2.8);

    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(0.75, now + 0.12);
    master.gain.setValueAtTime(0.7, now + 1.05);
    master.gain.exponentialRampToValueAtTime(0.001, now + 1.95);
    shaper.connect(master);
    master.connect(this.sfxGain);

    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    const vib = this.ctx.createOscillator();
    const vibGain = this.ctx.createGain();
    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    vib.type = 'sine';
    vib.frequency.setValueAtTime(28, now);
    vib.frequency.exponentialRampToValueAtTime(14, now + 1.8);
    vibGain.gain.setValueAtTime(34, now);
    vib.connect(vibGain);
    vibGain.connect(oscA.frequency);

    oscA.frequency.setValueAtTime(155, now);
    oscA.frequency.exponentialRampToValueAtTime(245, now + 0.28);
    oscA.frequency.exponentialRampToValueAtTime(92, now + 1.65);

    oscB.frequency.setValueAtTime(78, now);
    oscB.frequency.exponentialRampToValueAtTime(118, now + 0.3);
    oscB.frequency.exponentialRampToValueAtTime(48, now + 1.7);

    const formant = this.ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.Q.value = 2.4;
    formant.frequency.setValueAtTime(460, now);
    formant.frequency.exponentialRampToValueAtTime(680, now + 0.32);
    formant.frequency.exponentialRampToValueAtTime(220, now + 1.75);

    oscA.connect(formant);
    oscB.connect(formant);
    formant.connect(shaper);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.Q.value = 1.4;
      nf.frequency.setValueAtTime(520, now);
      nf.frequency.exponentialRampToValueAtTime(210, now + 1.6);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.28, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.75);
      noise.connect(nf);
      nf.connect(ng);
      ng.connect(shaper);
      noise.start(now);
      noise.stop(now + 1.8);
    }

    vib.start(now);
    oscA.start(now);
    oscB.start(now);
    vib.stop(now + 1.9);
    oscA.stop(now + 1.9);
    oscB.stop(now + 1.9);
  }

  /** Iconic Titanus Godzilla Kaiju Metallic Screech-to-Sub-Bass Bellow */
  public playGodzillaRoar() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.createExhaustCurve(3.4);
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(0.78, now + 0.14);
    master.gain.setValueAtTime(0.72, now + 1.25);
    master.gain.exponentialRampToValueAtTime(0.001, now + 2.45);
    shaper.connect(master);
    master.connect(this.sfxGain);

    // Classic metallic resin-glove screech descending into colossal titan growl
    const screech = this.ctx.createOscillator();
    screech.type = 'sawtooth';
    screech.frequency.setValueAtTime(520, now);
    screech.frequency.exponentialRampToValueAtTime(840, now + 0.18);
    screech.frequency.exponentialRampToValueAtTime(92, now + 1.85);

    const sub = this.ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(68, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 2.3);

    const formant = this.ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.Q.value = 3.2;
    formant.frequency.setValueAtTime(880, now);
    formant.frequency.exponentialRampToValueAtTime(165, now + 2.2);

    screech.connect(formant);
    sub.connect(shaper);
    formant.connect(shaper);

    screech.start(now);
    sub.start(now);
    screech.stop(now + 2.45);
    sub.stop(now + 2.45);
  }

  /** Godzilla Cerulean Dorsal Charge + Continuous Plasma Atomic Breath */
  public playGodzillaAtomicBreath() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // 1. Rising Dorsal Plate Chime Hum (0..0.48s)
    const chargeOsc = this.ctx.createOscillator();
    const chargeGain = this.ctx.createGain();
    chargeOsc.type = 'sine';
    chargeOsc.frequency.setValueAtTime(140, now);
    chargeOsc.frequency.exponentialRampToValueAtTime(660, now + 0.45);
    chargeGain.gain.setValueAtTime(0.01, now);
    chargeGain.gain.linearRampToValueAtTime(0.42, now + 0.35);
    chargeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    chargeOsc.connect(chargeGain);
    chargeGain.connect(this.sfxGain);
    chargeOsc.start(now);
    chargeOsc.stop(now + 0.6);

    // 2. Sustained Atomic Plasma Beam Jet Roar (0.42..2.2s)
    const beamOsc = this.ctx.createOscillator();
    const beamGain = this.ctx.createGain();
    beamOsc.type = 'sawtooth';
    beamOsc.frequency.setValueAtTime(95, now + 0.4);
    beamOsc.frequency.linearRampToValueAtTime(132, now + 0.7);
    beamOsc.frequency.exponentialRampToValueAtTime(62, now + 2.25);

    const beamFilter = this.ctx.createBiquadFilter();
    beamFilter.type = 'lowpass';
    beamFilter.frequency.setValueAtTime(2400, now + 0.4);
    beamFilter.frequency.exponentialRampToValueAtTime(480, now + 2.25);

    beamGain.gain.setValueAtTime(0.001, now + 0.4);
    beamGain.gain.linearRampToValueAtTime(0.62, now + 0.55);
    beamGain.gain.setValueAtTime(0.55, now + 1.75);
    beamGain.gain.exponentialRampToValueAtTime(0.001, now + 2.3);

    beamOsc.connect(beamFilter);
    beamFilter.connect(beamGain);
    beamGain.connect(this.sfxGain);
    beamOsc.start(now + 0.4);
    beamOsc.stop(now + 2.32);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.Q.value = 1.1;
      nf.frequency.setValueAtTime(1350, now + 0.4);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now + 0.4);
      ng.gain.linearRampToValueAtTime(0.45, now + 0.52);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 2.25);
      noise.connect(nf);
      nf.connect(ng);
      ng.connect(this.sfxGain);
      noise.start(now + 0.4);
      noise.stop(now + 2.3);
    }
  }

  /** Resonant hollow gorilla chest-beat thump! */
  public playKongChestBeat() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playKongStomp(intensity = 0.7) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(76, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.34);
    g.gain.setValueAtTime(0.55 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playKongLeap() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  /** Reptilian feathered Rock Drake trill/roar */
  public playDrakeCall() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(590, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(195, now + 0.62);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(48, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'bandpass';
    filter.Q.value = 3.0;
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.6);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.38, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.7);
    osc.stop(now + 0.7);
  }

  /** Feathered wing-frill snap & wind rush when entering or exiting glide */
  public playDrakeGlideOpen() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.6;
      f.frequency.setValueAtTime(420, now);
      f.frequency.exponentialRampToValueAtTime(1450, now + 0.14);
      f.frequency.exponentialRampToValueAtTime(320, now + 0.36);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.01, now);
      ng.gain.linearRampToValueAtTime(0.32, now + 0.08);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      n.connect(f);
      f.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.4);
    }
  }

  /** High-velocity ARK Target-Dash sonic snap + predator burst */
  public playDrakeDash() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.34);
    g.gain.setValueAtTime(0.34, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.38);
    this.playDrakeGlideOpen();
  }

  /** Tactile stone/concrete claw grip impact when latching onto a wall or landing */
  public playDrakeClawLatch() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.09);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** Procedural Dinosaur Roar (scaled for Apex T-Rex/Spino, Armored Herbivores, Flyers & Mythical Beasts) */
  public playDinoRoar(pitchScale = 1, heavy = false) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dur = heavy ? 1.55 : 0.85;
    const baseF = (heavy ? 115 : 220) * Math.max(0.45, Math.min(2.2, pitchScale));

    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(heavy ? 0.58 : 0.36, now + 0.08);
    master.gain.setValueAtTime(heavy ? 0.52 : 0.28, now + dur * 0.55);
    master.gain.exponentialRampToValueAtTime(0.001, now + dur);
    master.connect(this.sfxGain);

    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    const vib = this.ctx.createOscillator();
    const vibG = this.ctx.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.setValueAtTime(baseF * 0.9, now);
    oscA.frequency.exponentialRampToValueAtTime(baseF * 1.45, now + dur * 0.22);
    oscA.frequency.exponentialRampToValueAtTime(baseF * 0.58, now + dur);

    oscB.frequency.setValueAtTime(baseF * 0.48, now);
    oscB.frequency.exponentialRampToValueAtTime(baseF * 0.34, now + dur);

    vib.type = 'sine';
    vib.frequency.setValueAtTime(heavy ? 22 : 34, now);
    vibG.gain.setValueAtTime(baseF * 0.22, now);
    vib.connect(vibG);
    vibG.connect(oscA.frequency);

    const formant = this.ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.Q.value = heavy ? 2.2 : 3.1;
    formant.frequency.setValueAtTime(baseF * 2.8, now);
    formant.frequency.exponentialRampToValueAtTime(baseF * 1.35, now + dur);

    oscA.connect(formant);
    oscB.connect(formant);
    formant.connect(master);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.Q.value = 1.5;
      nf.frequency.setValueAtTime(baseF * 3.2, now);
      nf.frequency.exponentialRampToValueAtTime(baseF * 1.1, now + dur);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(heavy ? 0.35 : 0.22, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(master);
      n.start(now);
      n.stop(now + dur + 0.04);
    }

    vib.start(now);
    oscA.start(now);
    oscB.start(now);
    vib.stop(now + dur + 0.04);
    oscA.stop(now + dur + 0.04);
    oscB.stop(now + dur + 0.04);
  }

  /** Heavy jaw snap / claw impact */
  public playDinoBite() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.13);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Managarmr ranged frost-breath beam shimmer */
  public playFrostBeam() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.38);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.44);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 3.5;
      bp.frequency.setValueAtTime(2800, now);
      bp.frequency.exponentialRampToValueAtTime(1100, now + 0.42);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.26, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.46);
    }
  }

  /** Managarmr multi-directional cryo jet-boost dash */
  public playJetBoost() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.36);
    g.gain.setValueAtTime(0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
    this.playDrakeGlideOpen();
  }

  /** Shadowmane dimensional teleport pounce-strike */
  public playTeleportStrike() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /** Shadowmane & Rock Drake active stealth camouflage shimmer */
  public playCloakToggle(on: boolean) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(on ? 320 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 960 : 280, now + 0.26);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /** Aerial mount wing-beat whoosh */
  public playWingFlap() {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now);
    lp.frequency.exponentialRampToValueAtTime(160, now + 0.22);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.01, now);
    ng.gain.linearRampToValueAtTime(0.28, now + 0.05);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(this.sfxGain);
    n.start(now);
    n.stop(now + 0.26);
  }

  /** Crisp Spider-Man THWIP! web-shooter SFX */
  public playWebThwip() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.11);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 1800;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      n.connect(f);
      f.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.14);
    }
  }

  /** Aerodynamic wind-whoosh when Spider-Man launches off a high-speed web swing! */
  public playWebSwingRelease() {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.8;
    f.frequency.setValueAtTime(420, now);
    f.frequency.exponentialRampToValueAtTime(1450, now + 0.18);
    f.frequency.exponentialRampToValueAtTime(320, now + 0.38);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.22, now + 0.08);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    n.connect(f);
    f.connect(ng);
    ng.connect(this.sfxGain);
    n.start(now);
    n.stop(now + 0.42);
  }

  /** Loud straight-pipe double exhaust bang + turbo flutter + surge when exiting a Pro Drift! */
  public playDriftExitPop() {
    if (!this.ctx || !this.sfxGain) return;
    this.playExhaustPop(1.15);
    this.playTurboFlutter(0.95);
    this.popBurstCount = Math.max(this.popBurstCount, 2);
    this.popBurstTimer = 0.09;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.24);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /**
   * Viral Sheru Bhai YouTube Shorts Outro Anthem:
   * "Tadpan Tadpan Tadap Tadap Ke Mara, Le Le Le Mara" — 138 BPM Indian Phonk / Funk Boss Drop
   * Features distorted 808 sub-bass slides, dual-oscillator metallic phonk cowbell hook,
   * syncopated funk kick/clap/dhol percussion, formant vocal-chop stabs, and synchronized hype chant.
   */
  public playSheruBhaiOutro() {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    // Stop any previous outro cleanly before launching a fresh drop
    this.stopSheruBhaiOutro();

    const ctx = this.ctx;
    const now = ctx.currentTime + 0.03;
    const bpm = 138;
    const step = 60 / (bpm * 4); // 16th-note (~0.1087s)
    const totalSteps = 96; // 6 full bars (~10.45s)
    const totalDur = totalSteps * step;

    const bus = ctx.createGain();
    const level = Math.max(0.32, this.settings.music * 0.72 + this.settings.sfx * 0.25);
    bus.gain.setValueAtTime(0.001, now);
    bus.gain.linearRampToValueAtTime(level, now + 0.04);
    bus.gain.setValueAtTime(level, now + totalDur - 0.55);
    bus.gain.exponentialRampToValueAtTime(0.001, now + totalDur + 0.12);
    bus.connect(this.masterGain);
    this.sheruOutroBus = bus;
    this.sheruOutroActive = true;

    // Saturated phonk sub/808 drive bus
    const bassShaper = ctx.createWaveShaper();
    bassShaper.curve = this.createExhaustCurve(3.6);
    const bassLP = ctx.createBiquadFilter();
    bassLP.type = 'lowpass';
    bassLP.frequency.value = 260;
    bassShaper.connect(bassLP);
    bassLP.connect(bus);

    const track = <T extends AudioScheduledSourceNode>(node: T): T => {
      this.sheruOutroNodes.push(node);
      return node;
    };

    // Helper: punchy 808 Phonk Kick + Sub
    const triggerKick = (t: number, accent = 1.0) => {
      const osc = track(ctx.createOscillator());
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.075);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.22);
      g.gain.setValueAtTime(0.75 * accent, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(bassShaper);
      osc.start(t);
      osc.stop(t + 0.26);
    };

    // Helper: heavy distorted 808 bass note
    const trigger808 = (t: number, freq: number, dur: number, slideTo?: number) => {
      const osc = track(ctx.createOscillator());
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur * 0.7);
      }
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.56, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(bassShaper);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    };

    // Helper: Iconic Metallic 808 Phonk Cowbell (dual square oscillators + resonant bandpass)
    const triggerCowbell = (t: number, freq: number, dur = 0.16, vol = 0.26) => {
      const o1 = track(ctx.createOscillator());
      const o2 = track(ctx.createOscillator());
      o1.type = 'square';
      o2.type = 'square';
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq * 1.482, t);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.max(850, freq * 2.05), t);
      bp.Q.value = 3.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o1.connect(bp);
      o2.connect(bp);
      bp.connect(g);
      g.connect(bus);
      o1.start(t);
      o2.start(t);
      o1.stop(t + dur + 0.02);
      o2.stop(t + dur + 0.02);
    };

    // Helper: Formant-swept Desi Vocal/Brass Chop locked to "Tad-pan! Tad-pan! Ta-dap ta-dap ke ma-ra!"
    const triggerVocalChop = (t: number, freq: number, dur: number, fStart: number, fEnd: number, vol = 0.2) => {
      const osc = track(ctx.createOscillator());
      const osc2 = track(ctx.createOscillator());
      osc.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 1.007, t); // rich chorus detune
      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.Q.value = 4.2;
      formant.frequency.setValueAtTime(fStart, t);
      formant.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(formant);
      osc2.connect(formant);
      formant.connect(g);
      g.connect(bus);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + dur + 0.02);
      osc2.stop(t + dur + 0.02);
    };

    // Helper: Crisp Trap Clap / Funk Snare
    const triggerClap = (t: number, vol = 0.34) => {
      if (!this.noiseBuffer) return;
      const n = track(ctx.createBufferSource());
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650, t);
      bp.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      n.connect(bp);
      bp.connect(g);
      g.connect(bus);
      n.start(t, Math.random() * 0.8, 0.15);
    };

    // Helper: Crisp 16th Hi-Hat tick
    const triggerHat = (t: number, open = false, vol = 0.12) => {
      if (!this.noiseBuffer) return;
      const n = track(ctx.createBufferSource());
      n.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(7200, t);
      const g = ctx.createGain();
      const dur = open ? 0.14 : 0.042;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(hp);
      hp.connect(g);
      g.connect(bus);
      n.start(t, Math.random() * 0.8, dur + 0.02);
    };

    // Helper: Desi Dhol / Tumba low-mid bounce hit
    const triggerDhol = (t: number, pitch = 190) => {
      const osc = track(ctx.createOscillator());
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, t);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.56, t + 0.09);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.11);
    };

    // Dark C# Phrygian Viral Phonk Cowbell Riff (16-step pattern x 6 bars)
    // Rhythmic cadence mirrors: "Tad-pan! Tad-pan! Ta-dap ta-dap ke ma-ra! Le-le-le ma-ra!"
    const CS5 = 554.37;
    const D5 = 587.33;
    const E5 = 659.25;
    const B4 = 493.88;
    const A4 = 440.0;
    const GS4 = 415.3;

    const cowbellBarA: (number | 0)[] = [
      CS5, 0, CS5, 0,  D5, 0, CS5, 0,  CS5, CS5, D5, CS5,  B4, 0, A4, 0,
    ];
    const cowbellBarB: (number | 0)[] = [
      CS5, 0, CS5, 0,  E5, 0, D5, 0,   CS5, B4, A4, GS4,   A4, 0, CS5, 0,
    ];

    // 808 Bass notes (C#1=34.65, D1=36.71, A1=55, G#1=51.91, C#2=69.30)
    const bassBarA: (number | 0)[] = [
      69.3, 0, 0, 69.3,  0, 0, 73.42, 0,  69.3, 0, 0, 69.3,  55.0, 0, 51.91, 0,
    ];
    const bassBarB: (number | 0)[] = [
      69.3, 0, 0, 69.3,  0, 0, 82.41, 0,  73.42, 0, 69.3, 0, 55.0, 0, 61.74, 0,
    ];

    // Syncopated syllable-rhythm formant chop hits ("Tad-pan | Tad-pan | Ta-dap-ta-dap-ke | Ma-ra!")
    const chopPattern: { freq: number; f1: number; f2: number; dur: number }[] = [
      { freq: 277.18, f1: 720, f2: 1180, dur: 0.14 }, // 0: Tad-
      { freq: 0, f1: 0, f2: 0, dur: 0 },
      { freq: 277.18, f1: 980, f2: 640, dur: 0.15 },  // 2: -pan!
      { freq: 0, f1: 0, f2: 0, dur: 0 },
      { freq: 293.66, f1: 740, f2: 1220, dur: 0.14 }, // 4: Tad-
      { freq: 0, f1: 0, f2: 0, dur: 0 },
      { freq: 277.18, f1: 1020, f2: 660, dur: 0.15 }, // 6: -pan!
      { freq: 0, f1: 0, f2: 0, dur: 0 },
      { freq: 277.18, f1: 820, f2: 1320, dur: 0.09 }, // 8: Ta-
      { freq: 293.66, f1: 900, f2: 1380, dur: 0.09 }, // 9: -dap
      { freq: 277.18, f1: 840, f2: 1280, dur: 0.09 }, // 10: ta-
      { freq: 246.94, f1: 760, f2: 1160, dur: 0.09 }, // 11: -dap-ke
      { freq: 220.0, f1: 1150, f2: 720, dur: 0.18 },  // 12: MA-
      { freq: 0, f1: 0, f2: 0, dur: 0 },
      { freq: 207.65, f1: 920, f2: 580, dur: 0.19 },  // 14: -RA!
      { freq: 0, f1: 0, f2: 0, dur: 0 },
    ];

    // Iconic boss drop intro brass impact at t = now
    triggerVocalChop(now, 138.59, 0.34, 480, 1400, 0.3);

    for (let s = 0; s < totalSteps; s++) {
      const t = now + s * step;
      const bar = Math.floor(s / 16);
      const stepInBar = s % 16;
      const isBBar = bar % 2 === 1;

      // 1. Brazilian Funk / Indian Phonk Kick pattern (1, &2, 3, &4)
      if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 8 || stepInBar === 11) {
        triggerKick(t, stepInBar === 0 || stepInBar === 8 ? 1.05 : 0.82);
      }

      // 2. Heavy 808 Bassline
      const bFreq = (isBBar ? bassBarB : bassBarA)[stepInBar];
      if (bFreq > 0) {
        trigger808(t, bFreq, step * 2.6, stepInBar === 14 ? bFreq * 1.18 : undefined);
      }

      // 3. Signature Phonk Cowbell Hook
      const cbFreq = (isBBar ? cowbellBarB : cowbellBarA)[stepInBar];
      if (cbFreq > 0) {
        triggerCowbell(t, cbFreq, step * 1.45, bar >= 1 ? 0.27 : 0.21);
      }

      // 4. Formant Vocal-Chop Hook ("Tad-pan! Tad-pan! Ta-dap ta-dap ke ma-ra!")
      const chop = chopPattern[stepInBar];
      if (chop.freq > 0) {
        triggerVocalChop(t, chop.freq, chop.dur, chop.f1, chop.f2, isBBar ? 0.22 : 0.18);
      }

      // 5. Snare/Clap on 2 & 4 + hype off-beat fill
      if (stepInBar === 4 || stepInBar === 12 || (isBBar && stepInBar === 15)) {
        triggerClap(t, stepInBar === 15 ? 0.22 : 0.34);
      }

      // 6. Desi Dhol bounce on off-beats
      if (stepInBar === 2 || stepInBar === 10 || stepInBar === 14) {
        triggerDhol(t, stepInBar === 14 ? 225 : 185);
      }

      // 7. Crisp Trap Hi-Hats with rapid 32nd triplet roll on bar endings
      if (stepInBar % 2 === 0 || (bar >= 1 && stepInBar >= 12)) {
        triggerHat(t, stepInBar === 14, stepInBar % 4 === 0 ? 0.14 : 0.08);
      }
      if (isBBar && stepInBar === 15) {
        triggerHat(t + step * 0.5, false, 0.1);
      }
    }

    // 8. Synchronized Rhythmic Vocal Hype Chant ("Tadpan tadpan, tadap tadap ke mara, le le le mara!")
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const voices = window.speechSynthesis.getVoices();
        const preferredVoice =
          voices.find((v) => /hi-IN|en-IN/i.test(v.lang)) ||
          voices.find((v) => /india|rishi|heera|lekha|prabhat|neerja/i.test(v.name)) ||
          voices.find((v) => /en-/i.test(v.lang)) ||
          null;

        const speakLine = (text: string, rate: number, pitch: number) => {
          if (!this.sheruOutroActive) return;
          try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(text);
            if (preferredVoice) u.voice = preferredVoice;
            u.lang = preferredVoice?.lang || 'en-IN';
            u.rate = rate;
            u.pitch = pitch;
            u.volume = Math.min(1, Math.max(0.35, this.settings.master * 0.92));
            window.speechSynthesis.speak(u);
          } catch {
            // ignore TTS failures
          }
        };

        const t1 = window.setTimeout(
          () => speakLine('Tadpan, tadpan! Tadap tadap ke mara! Le le le mara!', 1.26, 0.84),
          140
        );
        const t2 = window.setTimeout(
          () => speakLine('Sheru Bhai! Tadpan tadpan, tadap tadap ke mara! Le le le mara!', 1.3, 0.8),
          Math.round(step * 48 * 1000)
        );
        this.sheruOutroTimers.push(t1, t2);
      } catch {
        // Speech synthesis unavailable
      }
    }

    // Auto-clear active flag when the 6-bar outro finishes naturally
    const endTimer = window.setTimeout(() => {
      this.sheruOutroActive = false;
      this.sheruOutroNodes = [];
      this.sheruOutroBus = null;
      this.sheruOutroTimers = [];
    }, Math.round((totalDur + 0.25) * 1000));
    this.sheruOutroTimers.push(endTimer);
  }

  public stopSheruBhaiOutro() {
    this.sheruOutroActive = false;
    for (const id of this.sheruOutroTimers) {
      window.clearTimeout(id);
    }
    this.sheruOutroTimers = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (this.ctx && this.sheruOutroBus) {
      const now = this.ctx.currentTime;
      try {
        this.sheruOutroBus.gain.cancelScheduledValues(now);
        this.sheruOutroBus.gain.setTargetAtTime(0.0001, now, 0.02);
      } catch {
        // ignore
      }
    }
    for (const node of this.sheruOutroNodes) {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // already stopped
      }
    }
    this.sheruOutroNodes = [];
    this.sheruOutroBus = null;
  }

  public dispose() {
    try {
      this.stopSheruBhaiOutro();
      this.engineOsc?.stop();
      this.engineRaspOsc?.stop();
      this.engineHarmOsc?.stop();
      this.engineSubOsc?.stop();
      this.engineNoiseSource?.stop();
      this.turboOsc?.stop();
      this.screechLfo?.stop();
      this.sirenOsc?.stop();
      this.rainSource?.stop();
      this.screechSource?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
  }
}
