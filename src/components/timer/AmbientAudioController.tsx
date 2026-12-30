import React, { useState, useEffect } from 'react';
import { 
  Volume2, 
  Headphones,
  VolumeX, 
  Volume1, 
  Flame, 
  CloudRain, 
  Radio, 
  Bird, 
  Sliders, 
  Check,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { useAmbientAudioStore } from '../../stores/ambientAudioStore';
import { useThemeStore } from '../../stores/themeStore';
import { AmbientSoundId, AMBIENT_SOUNDS } from '../../types/theme';
import { ambientAudioEngine } from '../../lib/ambientAudioEngine';

interface AmbientAudioControllerProps {
  compact?: boolean;
}

export const AmbientAudioController: React.FC<AmbientAudioControllerProps> = ({ compact = false }) => {
  const {
    isPlaying,
    volume,
    isMuted,
    activeSoundId,
    autoPairWithTheme,
    togglePlay,
    setVolume,
    toggleMute,
    setSound,
    setAutoPairWithTheme,
    getActiveTrackConfig,
  } = useAmbientAudioStore();

  const { theme } = useThemeStore();
  const [levels, setLevels] = useState<number[]>([15, 25, 40, 20, 10]);
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  const activeTrack = getActiveTrackConfig();

  // Poll visualizer levels when playing for animated waveforms
  useEffect(() => {
    if (!isPlaying) {
      setLevels([6, 6, 6, 6, 6]);
      return;
    }

    const interval = setInterval(() => {
      const liveLevels = ambientAudioEngine.getFrequencyLevels();
      // If live levels are quiet or analyzing, generate subtle dynamic wave simulation
      const baseWave = liveLevels.map((val, idx) => {
        if (val > 5) return val;
        // Pleasant natural rhythmic bobbing for ambient visualizer
        const time = Date.now() / 250;
        const bob = Math.sin(time + idx * 0.9) * 25 + 35;
        return Math.max(12, Math.min(85, Math.round(bob)));
      });
      setLevels(baseWave);
    }, 120);

    return () => clearInterval(interval);
  }, [isPlaying]);

  const getSoundIcon = (id: AmbientSoundId, size = 'w-4 h-4') => {
    switch (id) {
      case 'fireplace':
        return <Flame className={size} />;
      case 'rain':
        return <CloudRain className={size} />;
      case 'deep-space':
        return <Radio className={size} />;
      case 'birds':
      default:
        return <Bird className={size} />;
    }
  };

  // Compact Mini Toggle (e.g., for FloatingTimerBar or Header)
  if (compact) {
    return (
      <div className="relative inline-flex items-center">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePlay();
          }}
          aria-label={isPlaying ? `Pause ambient sound: ${activeTrack.name}` : `Play ambient sound: ${activeTrack.name}`}
          className={`min-w-[40px] min-h-[40px] px-3 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-semibold border transition-all active:scale-95 ${
            isPlaying
              ? 'bg-vibe-accent text-white border-vibe-accent dark:bg-vibe-accent dark:text-[#064E3B] dark:border-vibe-accent shadow-xs'
              : 'bg-[#F5F2EA] dark:bg-vibe-card text-vibe-ink-secondary border-black/[0.06] dark:border-white/[0.08] hover:bg-[#ECE8DD] dark:hover:bg-vibe-card-subtle'
          }`}
          title={`${isPlaying ? 'Playing' : 'Toggle'}: ${activeTrack.name} (${activeTrack.themeVibe})`}
        >
          {isPlaying ? (
            <div className="flex items-end gap-0.5 h-3.5 w-3.5 px-0.5">
              <span className="w-0.5 bg-current rounded-full transition-all duration-150" style={{ height: `${Math.max(20, levels[0])}%` }} />
              <span className="w-0.5 bg-current rounded-full transition-all duration-150" style={{ height: `${Math.max(40, levels[2])}%` }} />
              <span className="w-0.5 bg-current rounded-full transition-all duration-150" style={{ height: `${Math.max(25, levels[4])}%` }} />
            </div>
          ) : (
            <VolumeX className="w-4 h-4" />
          )}

          <span className="hidden sm:inline font-sans text-[10.5px] uppercase tracking-wider">
            {activeTrack.id === 'deep-space' ? 'Space' : activeTrack.id}
          </span>
        </button>
      </div>
    );
  }

  // Full Expanded Controller for Reading Timer Modal
  return (
    <div className="w-full max-w-md mx-auto rounded-[20px] bg-vibe-card border border-black/[0.055] dark:border-white/[0.08] shadow-[0_8px_28px_-14px_rgba(24,26,28,0.16)] p-3 sm:p-3.5 text-vibe-ink transition-all overflow-hidden">
      
      {/* Top Summary Bar (Single clear play toggle + track details + mixer expander) */}
      <div className="flex items-center justify-between gap-3 w-full">
        
        {/* Left: Soundscape Play/Pause + Track Info */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause ambient audio' : 'Play ambient audio'}
            className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-all active:scale-95 cursor-pointer ${
              isPlaying
                ? 'bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B] shadow-sm'
                : 'bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink-secondary hover:text-vibe-ink'
            }`}
            title={isPlaying ? 'Pause ambient sound' : 'Play ambient sound'}
          >
            {isPlaying ? (
              <div className="flex items-end gap-0.5 h-3.5 w-3.5 justify-center">
                <span className="w-0.5 bg-current rounded-full transition-all duration-150" style={{ height: `${Math.max(20, levels[0])}%` }} />
                <span className="w-0.5 bg-current rounded-full transition-all duration-150" style={{ height: `${Math.max(50, levels[1])}%` }} />
                <span className="w-0.5 bg-current rounded-full transition-all duration-150" style={{ height: `${Math.max(30, levels[2])}%` }} />
                <span className="w-0.5 bg-current rounded-full transition-all duration-150" style={{ height: `${Math.max(60, levels[3])}%` }} />
              </div>
            ) : (
              getSoundIcon(activeTrack.id, 'w-4 h-4')
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsPanelOpen(!isPanelOpen)}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-semibold truncate text-vibe-ink">
                {activeTrack.name}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink-muted flex-shrink-0">
                {isPlaying ? 'Playing' : 'Paused'}
              </span>
            </div>
            <p className="text-[11px] text-vibe-ink-muted truncate mt-0.5">
              {activeTrack.subtitle}
            </p>
          </button>
        </div>

        {/* Right: Single clean mixer toggle */}
        <button
          type="button"
          onClick={() => setIsPanelOpen(!isPanelOpen)}
          aria-label={isPanelOpen ? 'Collapse soundscape options' : 'Choose soundscape'}
          className="w-9 h-9 flex items-center justify-center rounded-full bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink-muted hover:text-vibe-ink hover:bg-[#ECE8DD] dark:hover:bg-vibe-card-hover transition-colors flex-shrink-0 cursor-pointer"
          title="Soundscapes & volume"
        >
          {isPanelOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Expandable Soundscape Mixer Drawer */}
      {isPanelOpen && (
        <div className="mt-4 pt-3.5 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3.5 animate-in fade-in slide-in-from-top-1 duration-200">
          
          {/* 4 Paired Theme Vibe Soundscapes Selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-vibe-ink-muted flex items-center gap-1.5">
                <Headphones className="w-3 h-3 text-vibe-accent" />
                Theme Ambient Soundscapes
              </span>
              <button
                type="button"
                onClick={() => setAutoPairWithTheme(!autoPairWithTheme)}
                className={`text-[10px] font-sans px-2.5 py-0.5 rounded-full transition-all cursor-pointer ${
                  autoPairWithTheme
                    ? 'bg-vibe-accent text-white dark:bg-vibe-accent dark:text-[#064E3B] font-semibold'
                    : 'bg-[#F5F2EA] dark:bg-vibe-card-subtle text-vibe-ink-muted hover:text-vibe-ink'
                }`}
                title="When enabled, changing your visual theme automatically changes the background ambient sound"
              >
                {autoPairWithTheme ? 'Auto-Sync: ON' : 'Auto-Sync: OFF'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(Object.keys(AMBIENT_SOUNDS) as AmbientSoundId[]).map((id) => {
                const snd = AMBIENT_SOUNDS[id];
                const isSelected = activeSoundId === id;
                const isThemePaired = snd.themeId === theme;

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={async () => {
                      await setSound(id);
                      if (!isPlaying) {
                        await togglePlay();
                      }
                    }}
                    className={`min-h-[48px] p-2.5 rounded-[14px] border text-left flex items-center justify-between transition-all group overflow-hidden cursor-pointer ${
                      isSelected
                        ? 'bg-[#F5F2EA] dark:bg-vibe-card-subtle border-[#2D6A4F]/35 dark:border-[#52A882]/60'
                        : 'bg-[#F5F2EA]/60 dark:bg-vibe-card-subtle/60 border-transparent hover:bg-[#ECE8DD]/80 dark:hover:bg-vibe-card-hover'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div 
                        className={`w-8 h-8 rounded-[10px] flex items-center justify-center flex-shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-vibe-accent text-amber-300 dark:bg-vibe-accent dark:text-[#064E3B]'
                            : 'bg-vibe-card text-vibe-ink-muted group-hover:text-vibe-ink'
                        }`}
                      >
                        {getSoundIcon(id, 'w-3.5 h-3.5')}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-semibold truncate leading-none text-vibe-ink">
                            {snd.name}
                          </span>
                        </div>
                        <p className="text-[10px] truncate text-vibe-ink-muted mt-0.5 leading-tight">
                          {snd.themeVibe} {isThemePaired && '• (Active)'}
                        </p>
                      </div>
                    </div>

                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-vibe-ink dark:text-vibe-accent flex-shrink-0 ml-1.5" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Volume Slider with Mute Toggle */}
          <div className="flex items-center gap-2.5 sm:gap-3 bg-[#F5F2EA] dark:bg-vibe-card-subtle p-2.5 rounded-[14px] overflow-hidden">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute ambient sound' : 'Mute ambient sound'}
              className="w-8 h-8 sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-full hover:bg-vibe-card text-vibe-ink-secondary hover:text-vibe-ink transition-colors flex-shrink-0 cursor-pointer"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-rose-500" />
              ) : volume < 0.5 ? (
                <Volume1 className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            <div className="flex-1 min-w-0 flex items-center gap-2">
              <input
                type="range"
                min="0"
                max="1"
                step="0.02"
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                aria-label="Ambient background sound volume"
                className="w-full accent-vibe-accent h-1.5 rounded-full cursor-pointer bg-vibe-border min-w-0"
              />
              <span className="font-sans tabular-nums text-[10.5px] font-medium text-vibe-ink-muted min-w-[30px] text-right flex-shrink-0">
                {isMuted ? '0%' : `${Math.round(volume * 100)}%`}
              </span>
            </div>
          </div>

          {/* Stream details note */}
          <div className="flex items-center justify-between text-[10px] text-vibe-ink-muted pt-1 flex-wrap gap-1">
            <span className="flex items-center gap-1.5 truncate min-w-0">
              <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${isPlaying ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'}`} />
              <span className="truncate">Gapless Web Audio stream</span>
            </span>
            <span className="font-sans flex-shrink-0">
              {activeTrack.id === 'deep-space' ? 'Cosmic 432Hz' : 'Natural Ambience'}
            </span>
          </div>

        </div>
      )}

    </div>
  );
};
