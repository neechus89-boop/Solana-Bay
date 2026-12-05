import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { GameEngine } from './game/GameEngine';
import { SaveManager } from './game/SaveManager';
import { HUDSnapshot, NPCDialogueState, PhonePhoto, ShopType, SolanaGramPost } from './game/types';
import { GameHUD } from './components/GameHUD';
import { MobileControls } from './components/MobileControls';
import { MapModal } from './components/MapModal';
import { ShopModal } from './components/ShopModal';
import { InventoryModal } from './components/InventoryModal';
import { DialogueModal } from './components/DialogueModal';
import { MainMenu } from './components/MainMenu';
import {
  INITIAL_DUO_GRAM_POSTS,
  INITIAL_WHATSAPP_CHATS,
  IPhoneDuo,
  WhatsAppChat,
} from './components/IPhoneDuo';

type ActiveModal =
  | null
  | { type: 'map' }
  | { type: 'inventory' }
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
  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(() => detectTouchDevice());
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [photos, setPhotos] = useState<PhonePhoto[]>([]);
  const [posts, setPosts] = useState<SolanaGramPost[]>(() => INITIAL_DUO_GRAM_POSTS);
  const [chats, setChats] = useState<WhatsAppChat[]>(() => INITIAL_WHATSAPP_CHATS);

  const modalRef = useRef<ActiveModal>(null);
  modalRef.current = modal;
  const phoneOpenRef = useRef(phoneOpen);
  phoneOpenRef.current = phoneOpen;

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
      onStateMutated: () => setRevision((r) => r + 1),
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const closeModal = () => {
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

  const showMainMenu = Boolean(hud && engine && (!hud.started || modal?.type === 'pause'));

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
              engine.startGame();
            } else {
              closeModal();
            }
          }}
          onNewGame={() => {
            engine.resetSave();
            if (!hud.started) {
              engine.startGame();
            } else {
              closeModal();
            }
          }}
        />
      )}

      {/* Minimal In-Game HUD */}
      {hud && hud.started && modal?.type !== 'pause' && (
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
        />
      )}

      {/* Realistic Foldable iPhone Duo (iOS 27) */}
      {hud && hud.started && phoneOpen && !modal && !hud.paused && engine && (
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
      )}

      {/* Mobile & Tablet Multi-Touch Controls Overlay */}
      {hud && hud.started && touchControlsEnabled && !modal && !phoneOpen && !hud.paused && engine && (
        <MobileControls hud={hud} engine={engine} />
      )}

      {/* Interactive Modals */}
      {modal?.type === 'map' && hud && engine && (
        <MapModal
          hud={hud}
          markers={engine.world.markers}
          activeMissionTarget={activeMissionTarget}
          onSetWaypoint={(x, z, label) => {
            engine.setWaypoint(x, z, label);
          }}
          onClearWaypoint={() => engine.clearWaypoint()}
          onClose={closeModal}
        />
      )}

      {modal?.type === 'shop' && engine && (
        <ShopModal
          engine={engine}
          shopType={modal.shopType}
          title={modal.title}
          revision={revision}
          onSwitchShop={(shopType, title) => setModal({ type: 'shop', shopType, title })}
          onClose={closeModal}
        />
      )}

      {modal?.type === 'inventory' && engine && (
        <InventoryModal engine={engine} revision={revision} onClose={closeModal} />
      )}

      {modal?.type === 'dialogue' && (
        <DialogueModal dialogue={modal.dialogue} onClose={closeModal} />
      )}
    </div>
  );
}
