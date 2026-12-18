import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import viceSupercarsImg from '../assets/images/gta_vice_supercars_1796921055808.jpg';
import keralaKochiImg from '../assets/images/gta_kerala_kochi_1796921056599.jpg';
import hospitalSkylineImg from '../assets/images/gta_hospital_skyline_1796921053898.jpg';
import midnightPursuitImg from '../assets/images/gta_midnight_pursuit_1796921057048.jpg';
import leonidaCoastImg from '../assets/images/gta_leonida_coast_1796921057889.jpg';

interface GTALoadingScreenProps {
  onComplete: () => void;
}

interface LoadingScene {
  id: string;
  region: string;
  headline: string;
  caption: string;
  tip: string;
  artwork: string;
  accent: string;
}

const LOADING_SCENES: LoadingScene[] = [
  {
    id: 'vice_boulevard',
    region: 'SOLANA BAY · OCEAN BOULEVARD',
    headline: 'VICE CITY EXOTICS',
    caption: 'Lamborghini Revuelto & Sheru Bhai Rolls-Royce Phantom cruising coastal asphalt under volumetric skies.',
    tip: 'Press [Tab] to open iPhone Duo, [M] for the Full World Map, [F] to Enter/Exit vehicles, and [E] to Interact.',
    artwork: viceSupercarsImg,
    accent: 'from-amber-400 via-orange-400 to-rose-500',
  },
  {
    id: 'solana_hospital',
    region: 'MIDTOWN MEDICAL CAMPUS',
    headline: 'SOLANA GENERAL HOSPITAL',
    caption: 'Walk inside the grand 5-wing Medical Center — Reception, Waiting Lounge, Pharmacy, Doctors & Operating Theatre.',
    tip: 'Spend cash at the Hospital Pharmacy for Overheal Serums & Medkits, or book Executive Max-HP Surgery inside the Operating Theatre.',
    artwork: hospitalSkylineImg,
    accent: 'from-sky-400 via-cyan-300 to-emerald-400',
  },
  {
    id: 'fort_kochi',
    region: 'KERALA · GOD’S OWN COUNTRY',
    headline: 'FORT KOCHI & DILEESHAN’S CHAYA',
    caption: 'Cross the cable-stayed sea bridge into authentic Kerala chaya stalls, Milma dairy kiosks & backwater streets.',
    tip: 'Press [N] to switch to Sheru Bhai with 4 bodyguards, [=] to summon his Rolls-Royce, and [F8] for his official song.',
    artwork: keralaKochiImg,
    accent: 'from-emerald-400 via-amber-300 to-orange-400',
  },
  {
    id: 'midnight_chase',
    region: 'LEONIDA EXPRESSWAY',
    headline: 'HIGH-SPEED ZERO-COLLISION AUTOPILOT',
    caption: 'Outrun 6-star tactical police pursuits or let the Hyper-Driver rocket you straight to any map pin without crashing.',
    tip: 'Mark any spot on the map [M] and hit [J] to engage Hyper-Driver Autopilot. Every keyboard key has a single dedicated function.',
    artwork: midnightPursuitImg,
    accent: 'from-rose-500 via-fuchsia-400 to-amber-300',
  },
  {
    id: 'leonida_keys',
    region: 'LEONIDA KEYS & COASTAL VILLAS',
    headline: 'REAL HOUSES, VILLAS & REAL ECONOMY',
    caption: 'Buy luxury coastal villas, explore aligned residential neighborhoods, and collect passive income directly to your bank.',
    tip: 'Press [K] to summon friendly King Kong, [H] for vehicle horn, [X] for frag grenade, and [Z] for Focus Bullet-Time.',
    artwork: leonidaCoastImg,
    accent: 'from-cyan-300 via-sky-400 to-amber-300',
  },
];

const LOADING_STAGES = [
  'Streaming Aligned Roads, Houses & Street Shops',
  'Preparing Solana General Hospital & Operating Theatre',
  'Warming Volumetric Cloud Sky & Realistic Reflections',
  'Connecting Kerala Chaya District & Leonida Bridges',
  'Entering Live 3D World',
];

type TransitionPhase = 'dive' | 'scene' | 'pullback';

export function GTALoadingScreen({ onComplete }: GTALoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [phase, setPhase] = useState<TransitionPhase>('dive');
  const [cycleKey, setCycleKey] = useState(0);

  // Preload all 5 photorealistic Nano Banana scenes immediately
  useEffect(() => {
    for (const s of LOADING_SCENES) {
      const img = new Image();
      img.src = s.artwork;
    }
  }, []);

  // Total 5.8s cinematic GTA VI zoom-in loading sequence (skippable anytime)
  useEffect(() => {
    const start = performance.now();
    const duration = 5800;
    let rafId = 0;
    let finished = false;

    const tick = (now: number) => {
      const pct = Math.min(100, ((now - start) / duration) * 100);
      setProgress(pct);
      if (pct >= 100 && !finished) {
        finished = true;
        window.setTimeout(() => onComplete(), 180);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onComplete]);

  // Choreographed GTA VI Zoom-In -> Crazy Scene -> Pull-Back to VI -> Zoom-In cycle
  useEffect(() => {
    let t1 = 0;
    let t2 = 0;
    let t3 = 0;

    const runCycle = () => {
      setPhase('dive');
      t1 = window.setTimeout(() => {
        setPhase('scene');
      }, 720);
      t2 = window.setTimeout(() => {
        setPhase('pullback');
      }, 2400);
      t3 = window.setTimeout(() => {
        setSceneIdx((prev) => (prev + 1) % LOADING_SCENES.length);
        setCycleKey((k) => k + 1);
      }, 3050);
    };

    runCycle();
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [cycleKey]);

  // Allow Enter / Space / Esc to jump straight in
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onComplete]);

  const scene = LOADING_SCENES[sceneIdx];
  const stageIdx = Math.min(
    LOADING_STAGES.length - 1,
    Math.floor((progress / 100) * LOADING_STAGES.length)
  );

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950 text-white overflow-hidden select-none">
      {/* Full-Bleed Photorealistic Nano Banana Scene with Smooth Ken Burns Zoom */}
      <div className="absolute inset-0 overflow-hidden bg-zinc-950">
        <img
          key={`${scene.id}-${cycleKey}`}
          src={scene.artwork}
          alt={scene.headline}
          className={`w-full h-full object-cover gta-scene-pan transition-opacity duration-500 ${
            phase === 'pullback' ? 'opacity-35 scale-95' : 'opacity-100'
          }`}
        />
        {/* Crisp cinematic edge vignette (no heavy washout) */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/15 to-black/55" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-transparent to-transparent" />
      </div>

      {/* SIGNATURE GTA VI ZOOM-THROUGH / PULL-BACK EMBLEM LAYER */}
      {(phase === 'dive' || phase === 'pullback') && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden">
          <div
            key={`vi-${phase}-${cycleKey}`}
            className={`flex flex-col items-center justify-center ${
              phase === 'dive' ? 'gta-vi-dive' : 'gta-vi-pullback'
            }`}
          >
            <div className="relative flex items-center justify-center">
              <span
                className={`font-gta text-[128px] sm:text-[240px] md:text-[320px] leading-none font-black tracking-tight bg-gradient-to-b ${scene.accent} bg-clip-text text-transparent drop-shadow-[0_18px_40px_rgba(0,0,0,0.95)]`}
                style={{ WebkitTextStroke: '3px rgba(255,255,255,0.22)' }}
              >
                VI
              </span>
            </div>
            <div className="mt-1 font-gta text-lg sm:text-3xl tracking-[0.34em] text-white gta-outline">
              SOLANA &amp; KERALA
            </div>
          </div>
        </div>
      )}

      {/* Top Bar: Minimal VI Brand & Instant Enter Button */}
      <div
        className="relative z-30 flex items-center justify-between gap-2 px-4 sm:px-12 pt-4 sm:pt-8"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="px-2.5 py-1 bg-gradient-to-br from-amber-400 via-rose-400 to-fuchsia-500 text-zinc-950 font-gta text-xl sm:text-2xl leading-none font-black tracking-wider shadow-xl shrink-0">
            VI
          </div>
          <div className="min-w-0">
            <div className="font-gta text-lg sm:text-2xl tracking-[0.12em] text-white gta-outline leading-none truncate">
              GRAND VICE REALISM
            </div>
            <div className="font-gta-sub text-[10px] sm:text-[11px] tracking-[0.18em] text-amber-300 uppercase truncate">
              {scene.region}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="min-h-[44px] flex items-center gap-1.5 px-4 sm:px-5 py-2 bg-white hover:bg-amber-300 active:scale-95 text-zinc-950 font-gta text-base sm:text-lg tracking-widest transition-all shadow-2xl cursor-pointer shrink-0"
        >
          <span>ENTER CITY</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom GTA VI Scene Title, Sheru Cameo Badge & Loading Bar */}
      <div
        className="absolute inset-x-0 bottom-0 z-30 px-4 sm:px-12 pb-4 sm:pb-9 space-y-3 sm:space-y-4"
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <div className="font-gta-sub text-xs sm:text-sm uppercase tracking-[0.22em] text-amber-300 gta-outline">
              {scene.region}
            </div>
            <h1 className="font-gta text-3xl sm:text-7xl leading-[0.9] text-white gta-outline">
              {scene.headline}
            </h1>
            <p className="text-xs sm:text-base text-zinc-100/95 max-w-xl leading-snug drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              {scene.caption}
            </p>
          </div>

          <div className="flex items-end gap-4 shrink-0">
            {/* Compact Sheru Bhai Portrait Stamp */}
            <div className="hidden sm:flex items-center gap-2.5 bg-zinc-950/90 border border-amber-400/50 px-3 py-2 shadow-2xl">
              <img
                src="/assets/aistudio/image_9d462f33.png"
                alt="Sheru Bhai"
                className="w-11 h-11 object-cover object-top border border-amber-400"
              />
              <div>
                <div className="font-gta text-base text-amber-300 leading-none tracking-wider">SHERU BHAI</div>
                <div className="text-[11px] text-zinc-300 leading-tight mt-0.5">
                  [N] Play Boss · [F8] Track
                </div>
              </div>
            </div>

            <div className="text-right">
              <div className="font-gta-sub text-xs uppercase tracking-widest text-zinc-300">
                {LOADING_STAGES[stageIdx]}
              </div>
              <div className="font-gta text-4xl sm:text-5xl text-amber-300 gta-outline leading-none">
                {Math.round(progress)}%
              </div>
            </div>
          </div>
        </div>

        {/* Crisp Progress Bar + Tip Line */}
        <div className="space-y-2">
          <div className="h-1.5 w-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 via-rose-400 to-white transition-all duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-4 text-xs text-zinc-200">
            <span className="truncate">
              <strong className="font-gta text-sm tracking-wider text-amber-300 mr-2">TIP:</strong>
              {scene.tip}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {LOADING_SCENES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSceneIdx(idx);
                    setCycleKey((k) => k + 1);
                  }}
                  aria-label={s.headline}
                  className={`h-1.5 transition-all cursor-pointer ${
                    idx === sceneIdx ? 'w-8 bg-amber-400' : 'w-2.5 bg-white/30 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
