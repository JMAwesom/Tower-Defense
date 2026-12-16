class TacticalSoundEngine3D {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public masterVolume = 0.8;
  public sfxVolume = 0.75;
  public volume = 0.6;
  private lastShotTime = 0;
  private lastZapTime = 0;
  private lastWhistleTime = 0;
  private lastSteamTime = 0;
  private lastHammerTime = 0;

  private syncEffectiveVolume() {
    this.volume = this.enabled ? Math.max(0, Math.min(1, this.masterVolume * this.sfxVolume)) : 0;
  }

  public setMasterVolume(val: number) {
    this.masterVolume = Math.max(0, Math.min(1, val));
    this.syncEffectiveVolume();
  }

  public setSfxVolume(val: number) {
    this.sfxVolume = Math.max(0, Math.min(1, val));
    this.syncEffectiveVolume();
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.syncEffectiveVolume();
  }

  private ensureContext(): AudioContext | null {
    this.syncEffectiveVolume();
    if (!this.enabled || this.volume <= 0.01) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds = 0.35): AudioBuffer {
    const sampleCount = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  public playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.06
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    const scaledGain = Math.max(0.002, gainVal * this.volume);
    gain.gain.setValueAtTime(scaledGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playShoot(isHeavy = false) {
    const now = performance.now();
    if (now - this.lastShotTime < 55) return;
    this.lastShotTime = now;
    if (isHeavy) {
      this.playTone(185, 48, 0.12, 'sawtooth', 0.075);
    } else {
      this.playTone(540, 130, 0.06, 'triangle', 0.045);
    }
  }

  public playMinigun() {
    const now = performance.now();
    if (now - this.lastShotTime < 42) return;
    this.lastShotTime = now;
    this.playTone(430 + Math.random() * 60, 120, 0.045, 'sawtooth', 0.04);
  }

  public playExplosion() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(135, 28, 0.28, 'sawtooth', 0.11);
    this.playTone(75, 24, 0.34, 'triangle', 0.09);
  }

  public playOverdriveExplosion() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Deep boiler rupture boom + white-noise steam roar
    this.playTone(95, 20, 0.72, 'sawtooth', 0.18);
    this.playTone(165, 34, 0.52, 'square', 0.12);

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.85);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.85);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playSteamHiss() {
    const nowMs = performance.now();
    if (nowMs - this.lastSteamTime < 220) return;
    this.lastSteamTime = nowMs;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.32);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(1.4, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.002, now);
    gain.gain.linearRampToValueAtTime(0.075 * this.volume, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playHammerStrike() {
    const nowMs = performance.now();
    if (nowMs - this.lastHammerTime < 150) return;
    this.lastHammerTime = nowMs;
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Metallic anvil clang
    this.playTone(980, 520, 0.14, 'triangle', 0.055);
    this.playTone(1640, 880, 0.11, 'sine', 0.04);
  }

  public playIceCrack() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(1750, 420, 0.14, 'sawtooth', 0.045);
    setTimeout(() => this.playTone(2300, 740, 0.1, 'triangle', 0.035), 32);
  }

  public playLaser() {
    const now = performance.now();
    if (now - this.lastShotTime < 85) return;
    this.lastShotTime = now;
    this.playTone(780, 340, 0.09, 'sine', 0.05);
  }

  public playTeslaZap() {
    const now = performance.now();
    if (now - this.lastZapTime < 95) return;
    this.lastZapTime = now;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(1320, 240, 0.09, 'sawtooth', 0.055);
    setTimeout(() => this.playTone(960, 180, 0.06, 'square', 0.035), 24);
  }

  public playTrainWhistle() {
    const now = performance.now();
    if (now - this.lastWhistleTime < 900) return;
    this.lastWhistleTime = now;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const freqs = [392, 494, 587];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * 0.97, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(f, ctx.currentTime + 0.08);
      osc.frequency.linearRampToValueAtTime(f * 0.985, ctx.currentTime + 0.55);
      const peak = 0.042 * this.volume;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(peak, ctx.currentTime + 0.06);
      gain.gain.setValueAtTime(peak, ctx.currentTime + 0.38);
      gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.62);
    }
  }

  public playTrenchWhistle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2480, start);
    lfo.frequency.setValueAtTime(34, start);
    lfoGain.gain.setValueAtTime(110, start);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const peak = 0.055 * this.volume;
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.04);
    gain.gain.setValueAtTime(peak, start + 0.32);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.44);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    lfo.start(start);
    osc.stop(start + 0.46);
    lfo.stop(start + 0.46);
  }

  public playPlace() {
    this.playTone(300, 560, 0.11, 'triangle', 0.085);
  }

  public playUpgrade() {
    this.playTone(440, 660, 0.08, 'sine', 0.075);
    setTimeout(() => this.playTone(660, 920, 0.11, 'sine', 0.075), 65);
  }

  public playCash() {
    this.playTone(760, 1140, 0.1, 'sine', 0.065);
  }

  public playAbility() {
    this.playTone(280, 780, 0.2, 'triangle', 0.095);
  }

  public playBossSiren() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(210, 460, 0.32, 'sawtooth', 0.09);
    setTimeout(() => this.playTone(460, 210, 0.35, 'sawtooth', 0.09), 340);
  }

  public playAlert() {
    this.playTone(220, 170, 0.25, 'sawtooth', 0.085);
  }
}

export const soundEngine = new TacticalSoundEngine3D();
