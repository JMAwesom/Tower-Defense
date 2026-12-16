import { soundEngine } from '../engine3d/soundEngine';

export type MusicState =
  | 'lobby'
  | 'tdx_wave'
  | 'tdx_boss'
  | 'frostpunk_calm'
  | 'frostpunk_storm'
  | 'event_theme'
  | 'event_boss';

export const MUSIC_STATES: {
  id: MusicState;
  label: string;
  subtitle: string;
  defaultTitle: string;
}[] = [
  {
    id: 'lobby',
    label: 'Lobby & Briefing',
    subtitle: 'Command room atmospheric synth & pulse',
    defaultTitle: 'GDA Command Briefing (OST)',
  },
  {
    id: 'tdx_wave',
    label: 'TDX Combat Wave',
    subtitle: 'Driving tactical bassline & electronic percussion',
    defaultTitle: 'Operation Iron Grid (OST)',
  },
  {
    id: 'tdx_boss',
    label: 'TDX Boss Encounter',
    subtitle: 'Heavy industrial sub-bass & emergency brass',
    defaultTitle: 'Apex Threat Protocol (OST)',
  },
  {
    id: 'frostpunk_calm',
    label: 'Frostpunk Calm',
    subtitle: 'Cold ambient pads, chimes & generator hum',
    defaultTitle: 'Embers in the Crater (OST)',
  },
  {
    id: 'frostpunk_storm',
    label: 'Frostpunk Storm',
    subtitle: 'Ticking clockwork percussion & urgent brass/strings',
    defaultTitle: 'The Great Frost (-90°C) (OST)',
  },
  {
    id: 'event_theme',
    label: 'Special Event Theme',
    subtitle: 'High-stakes minor-key arpeggio & cinematic tension',
    defaultTitle: 'Chronos & Fallout Archive (OST)',
  },
  {
    id: 'event_boss',
    label: 'Event Boss Climax',
    subtitle: 'Relentless double-kick industrial percussion & apex brass',
    defaultTitle: 'Paradox Omega Clash (OST)',
  },
];

export interface CustomTrackInfo {
  state: MusicState;
  fileName: string;
  sizeBytes: number;
  updatedAt: number;
}

export interface MusicManagerSnapshot {
  currentState: MusicState;
  nowPlayingTitle: string;
  sourceKind: 'procedural' | 'custom' | 'bundled';
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  unlocked: boolean;
  customTracks: Partial<Record<MusicState, CustomTrackInfo>>;
}

interface ActiveTrackHandle {
  state: MusicState;
  gain: GainNode;
  stop: () => void;
}

const DB_NAME = 'gda_custom_music_v1';
const STORE_NAME = 'tracks';
const SETTINGS_KEY = 'gda_audio_settings_v1';

interface StoredTrackRecord {
  state: MusicState;
  fileName: string;
  mimeType: string;
  data: ArrayBuffer;
  sizeBytes: number;
  updatedAt: number;
}

function openMusicDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'state' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB error'));
  });
}

async function idbGetTrack(state: MusicState): Promise<StoredTrackRecord | null> {
  try {
    const db = await openMusicDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(state);
      req.onsuccess = () => resolve((req.result as StoredTrackRecord) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbGetAllTrackMeta(): Promise<Partial<Record<MusicState, CustomTrackInfo>>> {
  try {
    const db = await openMusicDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const out: Partial<Record<MusicState, CustomTrackInfo>> = {};
        const items = (req.result || []) as StoredTrackRecord[];
        for (const item of items) {
          out[item.state] = {
            state: item.state,
            fileName: item.fileName,
            sizeBytes: item.sizeBytes,
            updatedAt: item.updatedAt,
          };
        }
        resolve(out);
      };
      req.onerror = () => resolve({});
    });
  } catch {
    return {};
  }
}

async function idbPutTrack(record: StoredTrackRecord): Promise<void> {
  const db = await openMusicDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to store track'));
  });
}

async function idbDeleteTrack(state: MusicState): Promise<void> {
  const db = await openMusicDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(state);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to remove track'));
  });
}

class AdaptiveMusicManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private currentState: MusicState = 'lobby';
  private activeHandle: ActiveTrackHandle | null = null;
  private switchNonce = 0;
  private phraseOffset = 0;

  private masterVolume = 0.8;
  private musicVolume = 0.55;
  private sfxVolume = 0.75;
  private muted = false;
  private unlocked = false;

  private sourceKind: 'procedural' | 'custom' | 'bundled' = 'procedural';
  private nowPlayingTitle = MUSIC_STATES[0].defaultTitle;
  private customTracks: Partial<Record<MusicState, CustomTrackInfo>> = {};
  private bundledProbeCache: Partial<Record<MusicState, boolean>> = {};
  private listeners = new Set<() => void>();
  private unlockBound = false;

  constructor() {
    this.loadSettings();
    this.syncSoundEngine();
    if (typeof window !== 'undefined') {
      void this.refreshCustomTrackList();
      this.bindUserGestureUnlock();
    }
  }

  private loadSettings() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.masterVolume === 'number') this.masterVolume = parsed.masterVolume;
        if (typeof parsed.musicVolume === 'number') this.musicVolume = parsed.musicVolume;
        if (typeof parsed.sfxVolume === 'number') this.sfxVolume = parsed.sfxVolume;
        if (typeof parsed.muted === 'boolean') this.muted = parsed.muted;
      }
    } catch {
      // ignore storage errors
    }
  }

  private saveSettings() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          masterVolume: this.masterVolume,
          musicVolume: this.musicVolume,
          sfxVolume: this.sfxVolume,
          muted: this.muted,
        })
      );
    } catch {
      // ignore
    }
  }

  private syncSoundEngine() {
    soundEngine.setMasterVolume(this.masterVolume);
    soundEngine.setSfxVolume(this.sfxVolume);
    soundEngine.setEnabled(!this.muted);
    if (this.masterGain && this.ctx) {
      const target = this.muted ? 0 : this.masterVolume * this.musicVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }
  }

  private bindUserGestureUnlock() {
    if (this.unlockBound) return;
    this.unlockBound = true;
    const onGesture = () => {
      this.ensureAudioContext(true);
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
  }

  private ensureAudioContext(startIfEmpty = false): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume * this.musicVolume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        this.unlocked = true;
        if (startIfEmpty && !this.activeHandle) {
          void this.startStateTrack(this.currentState);
        }
        this.emit();
      }).catch(() => {});
    } else {
      this.unlocked = true;
      if (startIfEmpty && !this.activeHandle) {
        void this.startStateTrack(this.currentState);
      }
    }
    return this.ctx;
  }

  public async refreshCustomTrackList() {
    this.customTracks = await idbGetAllTrackMeta();
    this.emit();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    for (const listener of this.listeners) listener();
  }

  public getSnapshot(): MusicManagerSnapshot {
    return {
      currentState: this.currentState,
      nowPlayingTitle: this.nowPlayingTitle,
      sourceKind: this.sourceKind,
      masterVolume: this.masterVolume,
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      muted: this.muted,
      unlocked: this.unlocked,
      customTracks: { ...this.customTracks },
    };
  }

  public setMasterVolume(val: number) {
    this.masterVolume = Math.max(0, Math.min(1, val));
    this.syncSoundEngine();
    this.saveSettings();
    this.emit();
  }

  public setMusicVolume(val: number) {
    this.musicVolume = Math.max(0, Math.min(1, val));
    this.syncSoundEngine();
    this.saveSettings();
    this.emit();
  }

  public setSfxVolume(val: number) {
    this.sfxVolume = Math.max(0, Math.min(1, val));
    this.syncSoundEngine();
    this.saveSettings();
    this.emit();
  }

  public unlock() {
    this.ensureAudioContext(true);
  }

  public toggleMute() {
    this.muted = !this.muted;
    this.syncSoundEngine();
    this.saveSettings();
    this.emit();
  }

  public setMuted(val: boolean) {
    this.muted = val;
    this.syncSoundEngine();
    this.saveSettings();
    this.emit();
  }

  public setState(nextState: MusicState, forceRestart = false) {
    if (nextState === this.currentState && this.activeHandle && !forceRestart) return;
    this.currentState = nextState;
    this.ensureAudioContext(false);
    if (this.ctx && this.ctx.state === 'running') {
      void this.startStateTrack(nextState);
    } else {
      const meta = MUSIC_STATES.find((s) => s.id === nextState);
      const custom = this.customTracks[nextState];
      this.nowPlayingTitle = custom ? custom.fileName : meta?.defaultTitle || nextState;
      this.sourceKind = custom ? 'custom' : 'procedural';
      this.emit();
    }
  }

  public skipPhrase() {
    this.phraseOffset = (this.phraseOffset + 1) % 4;
    this.ensureAudioContext(false);
    void this.startStateTrack(this.currentState);
  }

  public async uploadCustomTrack(state: MusicState, file: File): Promise<void> {
    const buffer = await file.arrayBuffer();
    const record: StoredTrackRecord = {
      state,
      fileName: file.name,
      mimeType: file.type || 'audio/mpeg',
      data: buffer,
      sizeBytes: file.size,
      updatedAt: Date.now(),
    };
    await idbPutTrack(record);
    await this.refreshCustomTrackList();
    if (this.currentState === state) {
      this.ensureAudioContext(false);
      await this.startStateTrack(state);
    }
  }

  public async clearCustomTrack(state: MusicState): Promise<void> {
    await idbDeleteTrack(state);
    await this.refreshCustomTrackList();
    if (this.currentState === state) {
      await this.startStateTrack(state);
    }
  }

  private async startStateTrack(state: MusicState) {
    const ctx = this.ensureAudioContext(false);
    if (!ctx || !this.masterGain) return;

    const myNonce = ++this.switchNonce;
    const prevHandle = this.activeHandle;

    // Fade out existing track cleanly over 1.5s
    if (prevHandle) {
      const now = ctx.currentTime;
      try {
        prevHandle.gain.gain.cancelScheduledValues(now);
        prevHandle.gain.gain.setValueAtTime(prevHandle.gain.gain.value, now);
        prevHandle.gain.gain.linearRampToValueAtTime(0.0001, now + 1.5);
      } catch {
        // ignore
      }
      setTimeout(() => {
        try {
          prevHandle.stop();
          prevHandle.gain.disconnect();
        } catch {
          // ignore
        }
      }, 1580);
      this.activeHandle = null;
    }

    const trackGain = ctx.createGain();
    const fadeStart = ctx.currentTime;
    trackGain.gain.setValueAtTime(0.0001, fadeStart);
    trackGain.gain.linearRampToValueAtTime(1.0, fadeStart + 1.5);
    trackGain.connect(this.masterGain);

    // 1) Check IndexedDB custom track first
    const customRec = await idbGetTrack(state);
    if (myNonce !== this.switchNonce) {
      trackGain.disconnect();
      return;
    }
    if (customRec) {
      try {
        const cloned = customRec.data.slice(0);
        const audioBuf = await ctx.decodeAudioData(cloned);
        if (myNonce !== this.switchNonce) {
          trackGain.disconnect();
          return;
        }
        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        src.loop = true;
        src.connect(trackGain);
        src.start();
        this.activeHandle = {
          state,
          gain: trackGain,
          stop: () => {
            try {
              src.stop();
              src.disconnect();
            } catch {
              // ignore
            }
          },
        };
        this.sourceKind = 'custom';
        this.nowPlayingTitle = customRec.fileName;
        this.emit();
        return;
      } catch {
        // Fall through to bundled/procedural if file couldn't decode
      }
    }

    // 2) Optional probe for /music/<state>.mp3 if bundled locally
    if (this.bundledProbeCache[state] !== false && typeof navigator !== 'undefined') {
      try {
        const resp = await fetch(`/music/${state}.mp3`);
        if (resp.ok && resp.headers.get('content-type')?.includes('audio')) {
          const arr = await resp.arrayBuffer();
          const audioBuf = await ctx.decodeAudioData(arr);
          if (myNonce !== this.switchNonce) {
            trackGain.disconnect();
            return;
          }
          this.bundledProbeCache[state] = true;
          const src = ctx.createBufferSource();
          src.buffer = audioBuf;
          src.loop = true;
          src.connect(trackGain);
          src.start();
          this.activeHandle = {
            state,
            gain: trackGain,
            stop: () => {
              try {
                src.stop();
                src.disconnect();
              } catch {
                // ignore
              }
            },
          };
          this.sourceKind = 'bundled';
          const meta = MUSIC_STATES.find((s) => s.id === state);
          this.nowPlayingTitle = `${meta?.label || state} (Track)`;
          this.emit();
          return;
        } else {
          this.bundledProbeCache[state] = false;
        }
      } catch {
        this.bundledProbeCache[state] = false;
      }
    }

    if (myNonce !== this.switchNonce) {
      trackGain.disconnect();
      return;
    }

    // 3) Fallback: Multi-Channel Procedural Web Audio OST
    const stopProc = this.startProceduralSynth(ctx, trackGain, state);
    this.activeHandle = {
      state,
      gain: trackGain,
      stop: stopProc,
    };
    const meta = MUSIC_STATES.find((s) => s.id === state);
    this.sourceKind = 'procedural';
    this.nowPlayingTitle = meta?.defaultTitle || state;
    this.emit();
  }

  private startProceduralSynth(
    ctx: AudioContext,
    dest: GainNode,
    state: MusicState
  ): () => void {
    let stopped = false;
    let step = this.phraseOffset * 8;

    // Shared noise buffer for percussion & cold wind texture
    const noiseLen = Math.floor(ctx.sampleRate * 0.4);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) nd[i] = Math.random() * 2 - 1;

    const playVoice = (
      freq: number,
      dur: number,
      type: OscillatorType,
      vol: number,
      filterFreq = 1800,
      attack = 0.015
    ) => {
      if (stopped || freq <= 0) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(vol, now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    };

    const playPerc = (kind: 'kick' | 'snare' | 'hat' | 'clock') => {
      if (stopped) return;
      const now = ctx.currentTime;
      if (kind === 'kick') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(115, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + 0.2);
      } else {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        if (kind === 'snare') {
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(1600, now);
          gain.gain.setValueAtTime(0.11, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        } else if (kind === 'clock') {
          filter.type = 'highpass';
          filter.frequency.setValueAtTime(3600, now);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        } else {
          filter.type = 'highpass';
          filter.frequency.setValueAtTime(5200, now);
          gain.gain.setValueAtTime(0.045, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        }
        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        src.start(now);
        src.stop(now + 0.14);
      }
    };

    // Scale helpers (Hz)
    const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

    const stepMs =
      state === 'event_boss'
        ? 135
        : state === 'tdx_boss'
        ? 145
        : state === 'frostpunk_storm'
        ? 150
        : state === 'event_theme'
        ? 158
        : state === 'tdx_wave'
        ? 170
        : state === 'frostpunk_calm'
        ? 420
        : 310;

    const timer = window.setInterval(() => {
      if (stopped || ctx.state !== 'running') return;
      const bar = Math.floor(step / 16) % 4;
      const beat = step % 16;

      if (state === 'lobby') {
        // Tactical Dusk Synth Pad + subtle radar arp
        const roots = [45, 41, 43, 40]; // A2, F2, G2, E2
        const root = roots[bar];
        if (beat === 0) {
          playVoice(midi(root), 2.3, 'sawtooth', 0.09, 420, 0.25);
          playVoice(midi(root + 7), 2.3, 'triangle', 0.06, 650, 0.25);
          playVoice(midi(root + 12), 2.0, 'sine', 0.05, 900, 0.3);
        }
        if (beat % 4 === 0) {
          const arp = [12, 15, 19, 24][(beat / 4 + bar) % 4];
          playVoice(midi(root + arp), 0.35, 'sine', 0.045, 1400, 0.02);
        }
        if (beat === 0 || beat === 8) playPerc('kick');
      } else if (state === 'tdx_wave') {
        // Driving GDA tactical electro
        const roots = [40, 40, 43, 45]; // E2, E2, G2, A2
        const root = roots[bar];
        const bassPattern = [0, 0, 12, 0, 7, 0, 10, 12, 0, 0, 12, 0, 7, 10, 12, 7];
        playVoice(midi(root + bassPattern[beat]), 0.16, 'sawtooth', 0.11, 780, 0.008);
        if (beat % 4 === 0) playPerc('kick');
        if (beat % 8 === 4) playPerc('snare');
        if (beat % 2 === 1) playPerc('hat');
        if (beat % 2 === 0) {
          const lead = [19, 24, 22, 19, 27, 24, 22, 19][(beat / 2 + bar) % 8];
          playVoice(midi(root + lead), 0.2, 'square', 0.04, 1550, 0.01);
        }
      } else if (state === 'tdx_boss') {
        // Aggressive Boss Assault
        const roots = [36, 36, 39, 38]; // C2, C2, Eb2, D2
        const root = roots[bar];
        playVoice(midi(root + (beat % 2 === 0 ? 0 : 12)), 0.14, 'sawtooth', 0.14, 960, 0.005);
        if (beat % 2 === 0) playPerc('kick');
        if (beat === 4 || beat === 12 || beat === 14) playPerc('snare');
        if (beat === 0 || beat === 6 || beat === 12) {
          playVoice(midi(root + 19), 0.32, 'sawtooth', 0.075, 1900, 0.015);
          playVoice(midi(root + 25), 0.32, 'square', 0.04, 1600, 0.02);
        }
      } else if (state === 'frostpunk_calm') {
        // Lonely Frostpunk Crater strings & chimes
        const roots = [38, 41, 36, 40]; // D2, F2, C2, E2
        const root = roots[bar];
        if (beat === 0) {
          playVoice(midi(root), 3.4, 'sawtooth', 0.075, 340, 0.55);
          playVoice(midi(root + 15), 3.0, 'triangle', 0.055, 760, 0.5);
        }
        if (beat === 4 || beat === 10) {
          const chime = [24, 27, 31, 26][(bar + beat) % 4];
          playVoice(midi(root + chime), 1.1, 'sine', 0.048, 2200, 0.02);
        }
      } else if (state === 'frostpunk_storm') {
        // Urgent Frostpunk Storm: relentless clockwork ticks + dramatic minor arps & low brass
        const roots = [38, 38, 41, 40]; // D2, D2, F2, E2
        const root = roots[bar];
        // Mechanical clockwork tick every step, accented on quarters
        playPerc(beat % 4 === 0 ? 'snare' : 'clock');
        if (beat % 4 === 0) playPerc('kick');

        // Dramatic cello/string arp (D minor harmonic tension)
        const arpOffsets = [12, 15, 19, 24, 19, 15, 21, 19, 12, 15, 19, 26, 24, 21, 19, 15];
        playVoice(midi(root + arpOffsets[beat]), 0.16, 'sawtooth', 0.075, 1450, 0.01);

        // Swelling low brass on bar start & mid-bar
        if (beat === 0 || beat === 8) {
          playVoice(midi(root), 1.15, 'sawtooth', 0.12, 540, 0.08);
          playVoice(midi(root + 7), 1.1, 'triangle', 0.08, 720, 0.1);
        }
      } else if (state === 'event_theme') {
        // High-stakes Event Archive Theme: pulsing Phrygian bass + mystic lead arps
        const roots = [37, 38, 40, 38]; // C#2, D2, E2, D2
        const root = roots[bar];
        const bassSteps = [0, 12, 0, 7, 0, 12, 10, 7, 0, 12, 0, 7, 13, 12, 10, 7];
        playVoice(midi(root + bassSteps[beat]), 0.17, 'sawtooth', 0.1, 860, 0.01);
        if (beat % 4 === 0) playPerc('kick');
        if (beat === 4 || beat === 12) playPerc('snare');
        if (beat % 2 === 1) playPerc('clock');
        if (beat % 2 === 0) {
          const lead = [19, 20, 24, 25, 24, 20, 19, 15][(beat / 2 + bar) % 8];
          playVoice(midi(root + lead), 0.22, 'triangle', 0.06, 1750, 0.015);
        }
      } else if (state === 'event_boss') {
        // Apocalyptic Event Boss Climax
        const roots = [35, 35, 38, 36]; // B1, B1, D2, C2
        const root = roots[bar];
        playVoice(midi(root + (beat % 2 === 0 ? 0 : 12)), 0.13, 'sawtooth', 0.15, 1100, 0.005);
        if (beat % 2 === 0 || beat === 15) playPerc('kick');
        if (beat === 4 || beat === 12 || beat === 14) playPerc('snare');
        playPerc('hat');
        if (beat === 0 || beat === 6 || beat === 10 || beat === 12) {
          playVoice(midi(root + 19), 0.3, 'sawtooth', 0.085, 2200, 0.01);
          playVoice(midi(root + 26), 0.3, 'square', 0.05, 1800, 0.015);
        }
      }

      step++;
    }, stepMs);

    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }
}

export const musicManager = new AdaptiveMusicManager();
