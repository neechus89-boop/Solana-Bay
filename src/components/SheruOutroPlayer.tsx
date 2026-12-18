import { useEffect, useState } from 'react';
import { Music2, Square, Tv } from 'lucide-react';

// Exact Sheru Bhai song requested by user: https://youtu.be/subIH0nmUug?si=iNy85FgQoA9SgVwe
export const SHERU_YOUTUBE_ID = 'subIH0nmUug';

interface SheruOutroPlayerProps {
  visible: boolean;
  playing: boolean;
  anyKeyArmed: boolean;
  onPlay: () => void;
  onStop: () => void;
  onToggleAnyKeyArmed: () => void;
  onPlaySynthFallback: () => void;
}

/**
 * Zero-clutter YouTube audio engine for Sheru Bhai's exact track (subIH0nmUug).
 * - Dedicated toggle key: [F8] (zero conflict with any gameplay key)
 * - Optional non-blocking Any-Key auto-start when armed (never calls preventDefault on movement/action keys)
 * - Stays completely invisible while stopped so gameplay HUD remains ultra-clean;
 *   full controls are also available inside the enhanced iPhone Duo Music app.
 */
export function SheruOutroPlayer({
  visible,
  playing,
  anyKeyArmed,
  onPlay,
  onStop,
}: SheruOutroPlayerProps) {
  const [showVideo, setShowVideo] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'F8') {
        e.preventDefault();
        if (playing) {
          onStop();
        } else {
          onPlay();
        }
        return;
      }

      // Passive Any-Key trigger: starts Sheru song without hijacking or blocking the pressed gameplay key
      if (
        anyKeyArmed &&
        !playing &&
        !e.repeat &&
        e.code !== 'Escape' &&
        e.code !== 'Tab' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        onPlay();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [visible, playing, anyKeyArmed, onPlay, onStop]);

  if (!visible || !playing) return null;

  const embedUrl = `https://www.youtube.com/embed/${SHERU_YOUTUBE_ID}?autoplay=1&enablejsapi=1&rel=0&playsinline=1&loop=1&playlist=${SHERU_YOUTUBE_ID}`;

  return (
    <div className="fixed bottom-4 right-4 z-30 flex flex-col items-end gap-2 pointer-events-auto select-none">
      {/* Live YouTube Audio/Video Embed */}
      <div
        className={
          showVideo
            ? 'w-72 h-40 overflow-hidden border border-amber-400/60 bg-black shadow-2xl'
            : 'fixed -left-[9999px] top-0 w-1 h-1 opacity-0 pointer-events-none overflow-hidden'
        }
      >
        <iframe
          src={embedUrl}
          title="Sheru Bhai Official Track"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          className="w-full h-full border-0"
        />
      </div>

      {/* Minimal GTA Now-Playing Strip (only visible while track is actively playing) */}
      <div className="flex items-center gap-2 border border-amber-400/45 bg-zinc-950/92 px-2.5 py-1.5 shadow-xl">
        <Music2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span className="font-gta text-sm tracking-wider text-amber-200 leading-none">
          SHERU BHAI TRACK
        </span>
        <button
          type="button"
          onClick={() => setShowVideo((v) => !v)}
          title="Toggle Video"
          className="p-1 bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
        >
          <Tv className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={onStop}
          title="Stop Song [F8]"
          className="flex items-center gap-1 px-2 py-0.5 bg-red-600 hover:bg-red-500 text-white font-gta text-xs tracking-wider cursor-pointer"
        >
          <Square className="w-2.5 h-2.5 fill-current" />
          <span>STOP [F8]</span>
        </button>
      </div>
    </div>
  );
}
