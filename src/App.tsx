import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { GameEngine } from './game/GameEngine';
import { SaveManager } from './game/SaveManager';
import { HUDSnapshot, NPCDialogueState, PhonePhoto, ShopType, SolanaGramPost, WEAPON_CATALOG } from './game/types';
import { GameHUD } from './components/GameHUD';
import { MainMenu } from './components/MainMenu';
import { SheruOutroPlayer } from './components/SheruOutroPlayer';
import type { WhatsAppChat } from './components/IPhoneDuo';

const MobileControls = lazy(() => import('./components/MobileControls').then((m) => ({ default: m.MobileControls })));
const MapModal = lazy(() => import('./components/MapModal').then((m) => ({ default: m.MapModal })));
const ShopModal = lazy(() => import('./components/ShopModal').then((m) => ({ default: m.ShopModal })));
const InventoryModal = lazy(() => import('./components/InventoryModal').then((m) => ({ default: m.InventoryModal })));
const DialogueModal = lazy(() => import('./components/DialogueModal').then((m) => ({ default: m.DialogueModal })));
const GTALoadingScreen = lazy(() => import('./components/GTALoadingScreen').then((m) => ({ default: m.GTALoadingScreen })));
const MultiplayerModal = lazy(() => import('./components/MultiplayerModal').then((m) => ({ default: m.MultiplayerModal })));
const IPhoneDuo = lazy(() => import('./components/IPhoneDuo').then((m) => ({ default: m.IPhoneDuo })));

const DEFAULT_DUO_GRAM_POSTS: SolanaGramPost[] = [
  {
    id: 'sg_1',
    handle: '@vice_boardwalk',
    displayName: 'Vice Boardwalk',
    avatarColor: '#f43f5e',
    district: 'Neon Boardwalk',
    caption: 'Golden hour hitting Oceanfront Bistro & Vice Beach just right.',
    cardGradient: 'linear-gradient(135deg, #be185d 0%, #f59e0b 100%)',
    likes: 1284,
    liked: false,
    timestamp: '14m ago',
    comments: [{ id: 'c1', handle: '@elena_v', text: 'Meet by the marina pier!' }],
  },
  {
    id: 'sg_2',
    handle: '@apex_customs',
    displayName: 'Apex Customs',
    avatarColor: '#06b6d4',
    district: 'Westside Industrial',
    caption: 'Fresh titanium twin-turbo Solaris GT rolling out of Bay 2.',
    cardGradient: 'linear-gradient(135deg, #0284c7 0%, #0f172a 100%)',
    likes: 942,
    liked: false,
    timestamp: '1h ago',
    comments: [],
  },
];

const DEFAULT_WHATSAPP_CHATS: WhatsAppChat[] = [
  {
    id: 'wa_elena',
    name: 'Elena Vance',
    role: 'Coastal Fixer',
    avatarBg: 'linear-gradient(135deg, #f43f5e, #be123c)',
    initials: 'EV',
    unread: 1,
    messages: [
      {
        id: 'm1',
        sender: 'them',
        text: 'Welcome to Solana Bay. Check Missions when you are ready for Kerala & Avengers ops.',
        time: '12:20',
      },
    ],
  },
  {
    id: 'wa_rico',
    name: 'Rico Alvarez',
    role: 'Apex Customs',
    avatarBg: 'linear-gradient(135deg, #f97316, #b91c1c)',
    initials: 'RA',
    unread: 0,
    messages: [
      {
        id: 'm2',
        sender: 'them',
        text: 'Pull into Apex Customs whenever you want nitro, armor, or matte metallic resprays.',
        time: '11:45',
      },
    ],
  },
  {
    id: 'wa_mateo',
    name: 'Chef Mateo',
    role: 'Oceanfront Bistro',
    avatarBg: 'linear-gradient(135deg, #eab308, #b45309)',
    initials: 'CM',
    unread: 0,
    messages: [
      {
        id: 'm3',
        sender: 'them',
        text: 'Hot deliveries ready at Bistro Row anytime.',
        time: '10:30',
      },
    ],
  },
  {
    id: 'wa_dispatch',
    name: 'Solana Air & Rail',
    role: 'City Dispatch',
    avatarBg: 'linear-gradient(135deg, #38bdf8, #1d4ed8)',
    initials: 'SA',
    unread: 0,
    messages: [
      {
        id: 'm4',
        sender: 'them',
        text: 'Express trains and Mega Airport Runway 09 are active.',
        time: '09:15',
      },
    ],
  },
];

type ActiveModal =
  | null
  | { type: 'map' }
  | { type: 'inventory' }
  | { type: 'trunk' }
  | { type: 'pause' }
  | { type: 'shop'; shopType: ShopType; title: string }
  | { type: 'dialogue'; dialogue: NPCDialogueState };

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return coarse || mobileUa || (hasTouch && window.innerWidth <= 1024);
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HUDSnapshot | null>(null);
  const [modal, setModal] = useState<ActiveModal>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneUnfolded, setPhoneUnfolded] = useState(false);
  const [zenMode, setZenMode] = useState(true);
  const [emoteBarOpen, setEmoteBarOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const [hasSavedSession] = useState(() => SaveManager.hasSave());
  const [loadingScreenOpen, setLoadingScreenOpen] = useState(false);
  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(() => detectTouchDevice());
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [photos, setPhotos] = useState<PhonePhoto[]>([]);
  const [posts, setPosts] = useState<SolanaGramPost[]>(() => DEFAULT_DUO_GRAM_POSTS);
  const [chats, setChats] = useState<WhatsAppChat[]>(() => DEFAULT_WHATSAPP_CHATS);
  const [sheruSongPlaying, setSheruSongPlaying] = useState(false);
  const [sheruSongArmed, setSheruSongArmed] = useState(true);
  const [inviteRoomCode] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('room') || '').trim().toUpperCase().slice(0, 8);
    } catch {
      return '';
    }
  });
  const [mpOverlay, setMpOverlay] = useState<{ open: boolean; view: 'lobby' | 'scoreboard' }>(() => ({
    open: Boolean(
      typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('room')?.trim()
    ),
    view: 'lobby',
  }));
  const mpOverlayRef = useRef(mpOverlay);
  mpOverlayRef.current = mpOverlay;

  const modalRef = useRef<ActiveModal>(null);
  modalRef.current = modal;
  const phoneOpenRef = useRef(phoneOpen);
  phoneOpenRef.current = phoneOpen;

  // Pause procedural radio whenever the external web Sheru Bhai song is playing
  useEffect(() => {
    engineRef.current?.audio.setExternalSongPlaying(sheruSongPlaying);
  }, [sheruSongPlaying]);

  // Auto-enable mobile touch controls on first real touch gesture (handles all mobile browsers & WebViews reliably)
  useEffect(() => {
    const onFirstTouch = () => {
      setTouchControlsEnabled(true);
      engineRef.current?.audio.unlock();
    };
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => window.removeEventListener('touchstart', onFirstTouch);
  }, []);

  // Listen for Google Maps Platform Demo Key Quota Exceeded events
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onOpenShop: (shopType, title) => {
        setEmoteBarOpen(false);
        setPhoneOpen(false);
        engine.setPhoneOpen(false);
        setModal({ type: 'shop', shopType, title });
        engine.setModalOpen(true);
      },
      onOpenDialogue: (dialogue) => {
        setEmoteBarOpen(false);
        setPhoneOpen(false);
        engine.setPhoneOpen(false);
        setModal({ type: 'dialogue', dialogue });
        engine.setModalOpen(true);
      },
      onToggleMap: () => {
        setEmoteBarOpen(false);
        setPhoneOpen(false);
        engine.setPhoneOpen(false);
        if (modalRef.current?.type === 'map') {
          setModal(null);
          engine.setModalOpen(false);
        } else {
          setModal({ type: 'map' });
          engine.setModalOpen(true);
        }
      },
      onToggleInventory: () => {
        setEmoteBarOpen(false);
        setPhoneOpen(false);
        engine.setPhoneOpen(false);
        if (modalRef.current?.type === 'inventory') {
          setModal(null);
          engine.setModalOpen(false);
        } else {
          setModal({ type: 'inventory' });
          engine.setModalOpen(true);
        }
      },
      onTogglePhone: () => {
        setEmoteBarOpen(false);
        const next = !phoneOpenRef.current;
        setPhoneOpen(next);
        engine.setPhoneOpen(next);
      },
      onTogglePhoneFold: () => {
        setPhoneUnfolded((u) => !u);
      },
      onTogglePause: () => {
        setEmoteBarOpen(false);
        if (mpOverlayRef.current.open) {
          setMpOverlay({ open: false, view: 'lobby' });
          engine.setModalOpen(false);
          engine.setPaused(false);
          return;
        }
        if (phoneOpenRef.current) {
          setPhoneOpen(false);
          engine.setPhoneOpen(false);
          return;
        }
        if (modalRef.current && modalRef.current.type !== 'pause') {
          setModal(null);
          engine.setModalOpen(false);
          engine.setPaused(false);
          return;
        }
        if (modalRef.current?.type === 'pause') {
          setModal(null);
          engine.setPaused(false);
        } else {
          setModal({ type: 'pause' });
          engine.setPaused(true);
        }
      },
      onToggleZen: () => setZenMode((z) => !z),
      onToggleEmotes: () => setEmoteBarOpen((o) => !o),
      onToggleTrunk: () => {
        setEmoteBarOpen(false);
        setPhoneOpen(false);
        engine.setPhoneOpen(false);
        if (modalRef.current?.type === 'trunk') {
          setModal(null);
          engine.closeNearVehicleTrunk();
          engine.setModalOpen(false);
        } else {
          setModal({ type: 'trunk' });
          engine.setModalOpen(true);
        }
      },
      onAutoSocialPost: (post) => {
        setPosts((prev) => [post, ...prev.slice(0, 24)]);
      },
      onPlaySheruSong: () => {
        setSheruSongPlaying(true);
      },
      onStopSheruSong: () => {
        setSheruSongPlaying(false);
      },
      onToggleScoreboard: () => {
        setEmoteBarOpen(false);
        setPhoneOpen(false);
        engine.setPhoneOpen(false);
        const nextOpen = !mpOverlayRef.current.open;
        setMpOverlay({ open: nextOpen, view: 'scoreboard' });
        engine.setModalOpen(nextOpen);
      },
      onMultiplayerChange: () => setRevision((r) => r + 1),
      onStateMutated: () => setRevision((r) => r + 1),
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const closeModal = () => {
    if (modalRef.current?.type === 'trunk') {
      engineRef.current?.closeNearVehicleTrunk();
    }
    setModal(null);
    engineRef.current?.setModalOpen(false);
    engineRef.current?.setPaused(false);
    if (!touchControlsEnabled) {
      engineRef.current?.requestPointerLock();
    }
  };

  const openModal = (next: ActiveModal) => {
    setEmoteBarOpen(false);
    setPhoneOpen(false);
    engineRef.current?.setPhoneOpen(false);
    setModal(next);
    if (next?.type === 'pause') {
      engineRef.current?.setPaused(true);
    } else if (next) {
      engineRef.current?.setModalOpen(true);
    }
  };

  const togglePhone = () => {
    setEmoteBarOpen(false);
    const next = !phoneOpen;
    setPhoneOpen(next);
    engineRef.current?.setPhoneOpen(next);
  };

  const toggleMobileFullscreen = () => {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const doc = document as Document & {
      webkitFullscreenElement?: Element;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) void doc.exitFullscreen().catch(() => {});
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
      } else {
        const req = docEl.requestFullscreen?.() ?? docEl.webkitRequestFullscreen?.();
        if (req && typeof (req as Promise<void>).then === 'function') {
          (req as Promise<void>)
            .then(() => {
              const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
              orient?.lock?.('landscape')?.catch?.(() => {});
            })
            .catch(() => {});
        }
      }
    } catch {
      // Ignore fullscreen restrictions on iOS Safari WebViews
    }
  };

  const handleSendWhatsApp = (chatId: string, text: string) => {
    const timeStr = hud?.timeFormatted || '14:30';
    setChats((prev) =>
      prev.map((c) =>
        c.id === chatId
          ? {
              ...c,
              unread: 0,
              messages: [...c.messages, { id: `m_${Date.now()}`, sender: 'me', text, time: timeStr }],
            }
          : c
      )
    );
    // Natural in-world contextual reply after a short realistic delay
    window.setTimeout(() => {
      const lower = text.toLowerCase();
      let replyText = 'Copy that. See you out in Solana Bay.';
      let locationPin: { x: number; z: number; label: string } | undefined;

      if (chatId === 'wa_rico') {
        if (lower.includes('car') || lower.includes('fast')) {
          replyText = 'Check the Garage app on your Duo — I can drop a Solaris GT or Vipera right on your curb.';
        } else if (lower.includes('location') || lower.includes('where')) {
          replyText = 'Bay 2 at Apex Customs is open right now. Pin dropped.';
          locationPin = { x: -196, z: 104, label: 'Apex Customs Garage' };
        } else {
          replyText = 'Nice. Pull into the bay anytime if you need fresh paint or nitro tuning.';
        }
      } else if (chatId === 'wa_elena') {
        replyText = 'I pinned Paloma Bluff Villa for you. You can also collect dividends directly from Wallet.';
        locationPin = { x: 218, z: -268, label: 'Paloma Bluff Villa' };
      } else if (chatId === 'wa_mateo') {
        replyText = 'Fresh orders are up! Open Missions to start Bistro Express or head to Oceanfront Bistro.';
        locationPin = { x: 102, z: 24, label: 'Oceanfront Bistro' };
      } else if (chatId === 'wa_dispatch') {
        replyText = 'Clear skies across the coast. Runway 09 and the helipad are both active.';
        locationPin = { x: -20, z: 220, label: 'Solana Airport' };
      }

      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                messages: [
                  ...c.messages,
                  { id: `r_${Date.now()}`, sender: 'them', text: replyText, time: timeStr, locationPin },
                ],
              }
            : c
        )
      );
      engineRef.current?.audio.playUIClick('click');
    }, 650);
  };

  const engine = engineRef.current;
  const activeObj = engine?.missions.getCurrentObjective();
  const activeMissionTarget = activeObj
    ? { x: activeObj.targetX, z: activeObj.targetZ, title: activeObj.label }
    : null;

  const showMainMenu = Boolean(hud && engine && !loadingScreenOpen && (!hud.started || modal?.type === 'pause'));

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-zinc-950">
      {/* Google Maps Platform Demo Key Quota Exceeded Notice */}
      {quotaExceeded && (
        <div className="fixed top-0 inset-x-0 z-50 bg-amber-950/95 border-b border-amber-500/60 px-4 py-2 text-xs text-amber-100 flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">
              Google Maps daily demo quota reached.{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noreferrer"
                className="underline font-semibold text-amber-300 hover:text-amber-200"
              >
                Learn how to switch to your own Cloud project key
              </a>
              .
            </span>
          </div>
          <button
            type="button"
            onClick={() => setQuotaExceeded(false)}
            aria-label="Dismiss Quota Notice"
            className="p-1 rounded hover:bg-amber-900/60 text-amber-200 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Dedicated WebGL Canvas Container */}
      <div ref={mountRef} className="w-full h-full touch-none" />

      {/* AAA Main Menu & Pause Overlay (over live 3D Solana Bay city camera) */}
      {showMainMenu && hud && engine && (
        <MainMenu
          engine={engine}
          hud={hud}
          isPauseMode={hud.started}
          hasSavedSession={hasSavedSession}
          touchControlsEnabled={touchControlsEnabled}
          revision={revision}
          onToggleTouchControls={() => setTouchControlsEnabled((v) => !v)}
          onPlayOrResume={() => {
            if (!hud.started) {
              setLoadingScreenOpen(true);
            } else {
              closeModal();
            }
          }}
          onNewGame={() => {
            engine.resetSave();
            if (!hud.started) {
              setLoadingScreenOpen(true);
            } else {
              closeModal();
            }
          }}
          onOpenMultiplayer={() => {
            setMpOverlay({ open: true, view: 'lobby' });
            if (hud.started) engine.setModalOpen(true);
          }}
        />
      )}

      {/* Rockstar GTA VI-Style Animated Panoramic Loading Screen */}
      {loadingScreenOpen && engine && (
        <Suspense fallback={null}>
          <GTALoadingScreen
            onComplete={() => {
              setLoadingScreenOpen(false);
              engine.startGame();
            }}
          />
        </Suspense>
      )}

      {/* Minimal In-Game HUD */}
      {hud && hud.started && !loadingScreenOpen && modal?.type !== 'pause' && (
        <GameHUD
          hud={hud}
          zenMode={zenMode}
          emoteBarOpen={emoteBarOpen}
          phoneOpen={phoneOpen}
          touchControlsEnabled={touchControlsEnabled}
          onToggleZen={() => setZenMode((z) => !z)}
          onToggleEmotes={() => setEmoteBarOpen((o) => !o)}
          onTogglePhone={togglePhone}
          onTriggerEmote={(em) => engine?.triggerEmote(em)}
          onCycleRadio={() => engine?.cycleRadioStation()}
          onCycleCamera={() => engine?.cycleCameraMode()}
          onOpenMap={() => openModal({ type: 'map' })}
          onOpenInventory={() => openModal({ type: 'inventory' })}
          onOpenPause={() => openModal({ type: 'pause' })}
          onInteract={() => engine?.triggerInteract()}
          onSecondaryAction={() => engine?.triggerSecondaryAction()}
          onCallKong={() => engine?.callKingKong()}
          onSwitchProtagonist={() => engine?.switchProtagonist()}
          onToggleFocus={() => engine?.toggleFocus()}
          onToggleDoors={() => engine?.toggleVehicleDoors()}
          onToggleShoulder={() => engine?.toggleShoulder()}
          onToggleChauffeur={() => engine?.toggleChauffeurDrive()}
          onToggleFullscreen={toggleMobileFullscreen}
          onOpenScoreboard={() => {
            setMpOverlay({ open: true, view: 'scoreboard' });
            engine?.setModalOpen(true);
          }}
        />
      )}

      {/* Realistic Foldable iPhone Duo (iOS 27) */}
      {hud && hud.started && phoneOpen && !modal && !hud.paused && engine && (
        <Suspense fallback={null}>
          <IPhoneDuo
            hud={hud}
            engine={engine}
            unfolded={phoneUnfolded}
            photos={photos}
            posts={posts}
            chats={chats}
            onToggleFold={() => setPhoneUnfolded((u) => !u)}
            onAddPhoto={(photo) => setPhotos((prev) => [photo, ...prev])}
            onDeletePhoto={(id) => setPhotos((prev) => prev.filter((p) => p.id !== id))}
            onAddPost={(post) => setPosts((prev) => [post, ...prev])}
            onToggleLikePost={(id) =>
              setPosts((prev) =>
                prev.map((p) =>
                  p.id === id
                    ? { ...p, liked: !p.liked, likes: p.liked ? Math.max(0, p.likes - 1) : p.likes + 1 }
                    : p
                )
              )
            }
            onAddCommentPost={(id, text) =>
              setPosts((prev) =>
                prev.map((p) =>
                  p.id === id
                    ? {
                        ...p,
                        comments: [...p.comments, { id: `c_${Date.now()}`, handle: '@you_solana', text }],
                      }
                    : p
                )
              )
            }
            onSendWhatsApp={handleSendWhatsApp}
            onMarkChatRead={(chatId) =>
              setChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, unread: 0 } : c)))
            }
            onClose={() => {
              setPhoneOpen(false);
              engine.setPhoneOpen(false);
            }}
          />
        </Suspense>
      )}

      {/* Mobile & Tablet Multi-Touch Controls Overlay */}
      {hud && hud.started && touchControlsEnabled && !modal && !phoneOpen && !hud.paused && engine && (
        <Suspense fallback={null}>
          <MobileControls hud={hud} engine={engine} />
        </Suspense>
      )}

      {/* Interactive Modals */}
      {modal?.type === 'map' && hud && engine && (
        <Suspense fallback={null}>
          <MapModal
            hud={hud}
            markers={engine.world.markers}
            activeMissionTarget={activeMissionTarget}
            onSetWaypoint={(x, z, label) => {
              engine.setWaypoint(x, z, label);
            }}
            onAutoDriveToWaypoint={(x, z, label) => {
              engine.startAutoDriveToWaypoint(x, z, label);
              closeModal();
            }}
            onClearWaypoint={() => engine.clearWaypoint()}
            onClose={closeModal}
          />
        </Suspense>
      )}

      {modal?.type === 'shop' && engine && (
        <Suspense fallback={null}>
          <ShopModal
            engine={engine}
            shopType={modal.shopType}
            title={modal.title}
            revision={revision}
            onSwitchShop={(shopType, title) => setModal({ type: 'shop', shopType, title })}
            onClose={closeModal}
          />
        </Suspense>
      )}

      {modal?.type === 'inventory' && engine && (
        <Suspense fallback={null}>
          <InventoryModal engine={engine} revision={revision} onClose={closeModal} />
        </Suspense>
      )}

      {modal?.type === 'trunk' && hud && engine && (
        <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-zinc-950/95 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-base font-bold text-white tracking-wide">
                  VEHICLE TRUNK & HEAVY ARMORY
                </h2>
                <p className="text-xs text-zinc-400">
                  Max 2 firearms visibly carried on person (1 sidearm + 1 heavy gun). Store extras & loot in the boot.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close Trunk"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-zinc-900/70 p-3 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                  On Person ({hud.carriedWeapons.length}/2 Guns)
                </div>
                {hud.carriedWeapons.length === 0 ? (
                  <div className="text-xs text-zinc-500">No firearms carried.</div>
                ) : (
                  hud.carriedWeapons.map((wId) => (
                    <div
                      key={wId}
                      className="flex items-center justify-between gap-2 rounded-lg bg-zinc-950/80 border border-white/10 px-2.5 py-1.5"
                    >
                      <span className="text-xs font-medium text-white">{WEAPON_CATALOG[wId]?.name || wId}</span>
                      <button
                        type="button"
                        onClick={() => engine.moveWeaponToTrunk(wId)}
                        className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-zinc-200"
                      >
                        Stash
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-xl border border-cyan-400/25 bg-cyan-950/20 p-3 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                  Vehicle Trunk ({hud.trunkWeapons.length} Stored)
                </div>
                {hud.trunkWeapons.length === 0 ? (
                  <div className="text-xs text-zinc-500">Trunk weapon rack is empty.</div>
                ) : (
                  hud.trunkWeapons.map((wId) => (
                    <div
                      key={wId}
                      className="flex items-center justify-between gap-2 rounded-lg bg-zinc-950/80 border border-white/10 px-2.5 py-1.5"
                    >
                      <span className="text-xs font-medium text-white">{WEAPON_CATALOG[wId]?.name || wId}</span>
                      <button
                        type="button"
                        onClick={() => engine.retrieveWeaponFromTrunk(wId)}
                        className="px-2 py-0.5 rounded bg-cyan-400 hover:bg-cyan-300 text-[10px] font-bold text-zinc-950"
                      >
                        Equip
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-amber-400/25 bg-zinc-900/80 p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-zinc-200 font-mono-tabular">
                Person Loot: <span className="text-amber-300 font-bold">${hud.dirtyLoot.toLocaleString()}</span>
                <span className="mx-2 text-zinc-600">|</span>
                Trunk Stash: <span className="text-emerald-400 font-bold">${hud.trunkLoot.toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={hud.dirtyLoot <= 0}
                  onClick={() => engine.stashLootInTrunk()}
                  className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-35 text-zinc-950 text-xs font-bold"
                >
                  Stash Loot
                </button>
                <button
                  type="button"
                  disabled={hud.trunkLoot <= 0}
                  onClick={() => engine.retrieveLootFromTrunk()}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 text-zinc-950 text-xs font-bold"
                >
                  Take Loot
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {modal?.type === 'dialogue' && (
        <Suspense fallback={null}>
          <DialogueModal dialogue={modal.dialogue} onClose={closeModal} />
        </Suspense>
      )}

      {mpOverlay.open && hud && engine && (
        <Suspense fallback={null}>
          <MultiplayerModal
            engine={engine}
            hud={hud}
            initialView={mpOverlay.view}
            initialRoomCode={inviteRoomCode}
            onEnterCity={() => {
              setMpOverlay({ open: false, view: 'lobby' });
              setModal(null);
              engine.setPaused(false);
              engine.setModalOpen(false);
              if (!hud.started) {
                setLoadingScreenOpen(true);
              } else if (!touchControlsEnabled) {
                engine.requestPointerLock();
              }
            }}
            onClose={() => {
              setMpOverlay({ open: false, view: 'lobby' });
              if (hud.started) {
                engine.setModalOpen(false);
                if (!modalRef.current && !touchControlsEnabled) engine.requestPointerLock();
              }
            }}
          />
        </Suspense>
      )}

      {/* Sheru Bhai Official Web Outro Music Player (Any-Key Play + Switch Trigger) */}
      <SheruOutroPlayer
        visible={Boolean(hud && hud.started && !loadingScreenOpen)}
        playing={sheruSongPlaying}
        anyKeyArmed={sheruSongArmed}
        onPlay={() => {
          engineRef.current?.audio.stopSheruBhaiOutro();
          setSheruSongPlaying(true);
        }}
        onStop={() => {
          setSheruSongPlaying(false);
          setSheruSongArmed(false);
        }}
        onToggleAnyKeyArmed={() => setSheruSongArmed((a) => !a)}
        onPlaySynthFallback={() => {
          setSheruSongPlaying(false);
          engineRef.current?.audio.setExternalSongPlaying(false);
          engineRef.current?.audio.playSheruBhaiOutro();
        }}
      />
    </div>
  );
}
