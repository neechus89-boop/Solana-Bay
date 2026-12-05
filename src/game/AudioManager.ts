import { AudioSettings, RADIO_STATIONS, RadioStationId, WeaponId } from './types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  private musicTimer = 0;
  private musicStep = 0;
  private unlocked = false;

  public currentStation: RadioStationId = 'sunset_fm';

  public settings: AudioSettings = {
    master: 0.7,
    music: 0.45,
    sfx: 0.8,
    ambience: 0.5,
  };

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

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.ambienceGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applySettings(this.settings);

      // Rich dual-oscillator vehicle engine synth (fundamental + warm sub growl)
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 27.5;

      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc.connect(engineFilter);
      this.engineSubOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);
      this.engineOsc.start();
      this.engineSubOsc.start();

      // Continuous police siren synth
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 620;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.sfxGain);
      this.sirenOsc.start();

      // Continuous filtered noise for coastal waves & rain
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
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
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx * 0.42, now, 0.05);
    this.ambienceGain.gain.setTargetAtTime(this.settings.ambience * 0.35, now, 0.05);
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
    aircraftKind?: 'prop' | 'jet' | 'heli'
  ) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;

    if (this.engineGain && this.engineOsc && this.engineSubOsc) {
      if (inVehicle && !paused) {
        let rpmFreq = 46 + Math.min(220, speedKmh) * 1.25 + (isNitro ? 55 : 0);
        let gainTarget = 0.11 + Math.min(0.2, speedKmh / 360) + (isNitro ? 0.08 : 0);
        if (aircraftKind === 'jet') {
          rpmFreq = 120 + Math.min(340, speedKmh) * 1.15 + (isNitro ? 95 : 0);
          gainTarget = 0.16 + Math.min(0.22, speedKmh / 420);
        } else if (aircraftKind === 'prop') {
          rpmFreq = 68 + Math.min(200, speedKmh) * 0.85;
          gainTarget = 0.15;
        } else if (aircraftKind === 'heli') {
          rpmFreq = 38 + Math.sin(elapsed * 26) * 8 + Math.min(120, speedKmh) * 0.35;
          gainTarget = 0.16;
        }
        this.engineOsc.frequency.setTargetAtTime(rpmFreq, now, 0.06);
        this.engineSubOsc.frequency.setTargetAtTime(rpmFreq * 0.5, now, 0.06);
        this.engineGain.gain.setTargetAtTime(gainTarget, now, 0.07);
      } else {
        this.engineGain.gain.setTargetAtTime(0, now, 0.1);
      }
    }

    if (this.rainGain) {
      const targetAmb = paused ? 0 : isRaining ? 0.28 : 0.045;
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

    // Play procedural Radio Station music
    if (!paused && this.settings.music > 0.01 && this.musicGain && this.currentStation !== 'off') {
      const station = RADIO_STATIONS.find((s) => s.id === this.currentStation);
      const stepSec = station && station.bpm > 0 ? 60 / (station.bpm * 2) : 0.35;
      this.musicTimer += dt;
      if (this.musicTimer >= stepSec) {
        this.musicTimer = 0;
        this.playRadioStep(this.currentStation);
      }
    }
  }

  private playRadioStep(station: RadioStationId) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const step = this.musicStep++;

    if (station === 'sunset_fm') {
      // Vice Synthwave arpeggio + warm bass pulse
      const arp = [
        220.0, 261.63, 329.63, 392.0, 174.61, 220.0, 261.63, 329.63,
        261.63, 329.63, 392.0, 493.88, 196.0, 246.94, 293.66, 392.0,
      ];
      this.triggerNote(arp[step % arp.length], step % 4 === 0 ? 'sawtooth' : 'triangle', 0.14, 0.24, now);
      if (step % 4 === 0) {
        this.triggerNote(arp[step % arp.length] * 0.5, 'sine', 0.22, 0.35, now);
      }
    } else if (station === 'bay_bass') {
      // Mirage Club Deep House kick + bassline
      const bass = [110, 110, 130.81, 146.83, 98, 98, 130.81, 164.81];
      if (step % 2 === 0) {
        // Punchy four-on-the-floor kick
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
      // Sunset Lo-Fi chords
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
      // High-energy Outrun driving synth riff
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
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.25);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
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

  public dispose() {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.sirenOsc?.stop();
      this.rainSource?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
  }
}
