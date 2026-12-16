import React, { useEffect, useState } from 'react';
import {
  Music,
  Volume2,
  VolumeX,
  Upload,
  RotateCcw,
  Play,
  SkipForward,
} from 'lucide-react';
import {
  MUSIC_STATES,
  MusicManagerSnapshot,
  MusicState,
  musicManager,
} from '../audio/musicManager';

interface AudioPanelProps {
  compact?: boolean;
}

export const AudioPanel: React.FC<AudioPanelProps> = ({ compact = false }) => {
  const [snap, setSnap] = useState<MusicManagerSnapshot>(() => musicManager.getSnapshot());
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    return musicManager.subscribe(() => setSnap(musicManager.getSnapshot()));
  }, []);

  const handleUpload = async (state: MusicState, file: File | null) => {
    if (!file) return;
    try {
      await musicManager.uploadCustomTrack(state, file);
      setStatusMsg(`Saved "${file.name}" for offline playback.`);
    } catch {
      setStatusMsg('Could not decode or store audio file.');
    }
  };

  return (
    <div className="space-y-4 text-slate-100">
      {/* Now Playing & Master Controls */}
      <div className="p-4 rounded-lg bg-[#121C2A] border border-slate-700/80 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-md bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
              <Music className="w-4 h-4 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                Now Playing ({snap.sourceKind})
              </div>
              <div className="text-sm font-semibold text-slate-100 truncate">
                {snap.nowPlayingTitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                musicManager.unlock();
                musicManager.skipPhrase();
              }}
              className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1 cursor-pointer"
              title="Skip Musical Phrase"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Skip
            </button>
            <button
              onClick={() => {
                musicManager.unlock();
                musicManager.setMuted(!snap.muted);
              }}
              className={`px-3 py-1.5 rounded border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                snap.muted
                  ? 'bg-rose-950/70 border-rose-700 text-rose-200'
                  : 'bg-sky-500/15 border-sky-500/40 text-sky-300'
              }`}
            >
              {snap.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {snap.muted ? 'Muted' : 'Audio Active'}
            </button>
          </div>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-800">
          <label className="space-y-1 text-xs">
            <div className="flex items-center justify-between text-slate-300 font-mono tabular-nums">
              <span>Master</span>
              <span>{Math.round(snap.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={snap.masterVolume}
              onChange={(e) => {
                musicManager.unlock();
                musicManager.setMasterVolume(Number(e.target.value));
              }}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </label>

          <label className="space-y-1 text-xs">
            <div className="flex items-center justify-between text-slate-300 font-mono tabular-nums">
              <span>Music</span>
              <span>{Math.round(snap.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={snap.musicVolume}
              onChange={(e) => {
                musicManager.unlock();
                musicManager.setMusicVolume(Number(e.target.value));
              }}
              className="w-full accent-sky-400 cursor-pointer"
            />
          </label>

          <label className="space-y-1 text-xs">
            <div className="flex items-center justify-between text-slate-300 font-mono tabular-nums">
              <span>SFX</span>
              <span>{Math.round(snap.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={snap.sfxVolume}
              onChange={(e) => {
                musicManager.unlock();
                musicManager.setSfxVolume(Number(e.target.value));
              }}
              className="w-full accent-emerald-400 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {statusMsg && (
        <div className="px-3 py-2 rounded bg-emerald-950/60 border border-emerald-700/60 text-xs text-emerald-300">
          {statusMsg}
        </div>
      )}

      {/* Adaptive State Slots + Custom Audio Uploader */}
      {!compact && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-slate-100">
              Adaptive 5-State Soundtrack (1.5s Crossfade)
            </h3>
            <span className="text-xs text-slate-400">
              Upload local .mp3/.wav/.ogg tracks into offline browser storage or use built-in procedural OST
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {MUSIC_STATES.map((st) => {
              const custom = snap.customTracks[st.id];
              const isPlayingThis = snap.currentState === st.id;
              return (
                <div
                  key={st.id}
                  className={`p-3.5 rounded-lg border transition-colors flex flex-col justify-between gap-3 ${
                    isPlayingThis
                      ? 'bg-[#172334] border-amber-500/75'
                      : 'bg-[#121C2A] border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-slate-100">
                        {st.label}
                      </span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                          custom
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {custom ? 'CUSTOM' : 'OST'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{st.subtitle}</p>
                    <div className="text-[11px] font-mono text-slate-300 mt-1.5 truncate">
                      {custom ? `${custom.fileName} (${Math.round(custom.sizeBytes / 1024)} KB)` : st.defaultTitle}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                    <button
                      onClick={() => {
                        musicManager.unlock();
                        musicManager.setState(st.id);
                      }}
                      className="px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500 hover:text-slate-950 border border-amber-500/40 text-amber-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      Preview
                    </button>

                    <label className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1 cursor-pointer">
                      <Upload className="w-3 h-3" />
                      Upload Audio
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0] ?? null;
                          void handleUpload(st.id, f);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    {custom && (
                      <button
                        onClick={async () => {
                          await musicManager.clearCustomTrack(st.id);
                          setStatusMsg(`Reset ${st.label} to procedural OST.`);
                        }}
                        className="px-2 py-1 rounded bg-rose-950/70 hover:bg-rose-700 border border-rose-700/60 text-rose-200 text-xs flex items-center gap-1 cursor-pointer"
                        title="Reset to Procedural OST"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
