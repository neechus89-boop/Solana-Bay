import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BatteryCharging,
  Camera,
  Car,
  Check,
  Cloud,
  CloudRain,
  Compass,
  Download,
  ExternalLink,
  Globe,
  Heart,
  Image as ImageIcon,
  Landmark,
  Loader2,
  Map as MapIcon,
  MessageCircle,
  Navigation,
  Radio,
  RefreshCw,
  Search,
  Send,
  Settings,
  Share2,
  Sun,
  Target,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import {
  HUDSnapshot,
  MISSIONS_CATALOG,
  PhoneCameraMode,
  PhonePhoto,
  PhotoFilterId,
  RADIO_STATIONS,
  SolanaGramPost,
  VEHICLE_CATALOG,
  VehicleCategory,
  WeatherType,
} from '../game/types';
import { PhoneGoogleMap } from './PhoneGoogleMap';

type PhoneAppId =
  | 'home'
  | 'camera'
  | 'solanagram'
  | 'messages'
  | 'search'
  | 'maps'
  | 'missions'
  | 'vehicles'
  | 'photos'
  | 'bank'
  | 'weather';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  time: string;
}

interface PhoneContact {
  id: string;
  name: string;
  role: string;
  initials: string;
  avatarBg: string;
  systemInstruction: string;
  starter: string;
}

const CONTACTS: PhoneContact[] = [
  {
    id: 'elena',
    name: 'Elena Vance',
    role: 'Solana Bay Fixer',
    initials: 'EV',
    avatarBg: 'bg-amber-600',
    systemInstruction:
      'You are Elena Vance, a sharp, grounded street-smart fixer and mission coordinator in the realistic coastal city of Solana Bay (inspired by Los Angeles / GTA V). Speak like real SMS texts: concise, cool, practical, 1-3 sentences. Give tips on missions, heists, districts, and money using the live player telemetry.',
    starter: 'Welcome to Solana Bay. Need a lead on a job, fast cash, or where to lay low?',
  },
  {
    id: 'marcus',
    name: 'Marcus Cole',
    role: 'Apex Auto Specialist',
    initials: 'MC',
    avatarBg: 'bg-slate-700',
    systemInstruction:
      'You are Marcus Cole, head mechanic at Apex Customs in Solana Bay. You know every car, drift tune, supercar, pickup, motorcycle, and jet in the city. Reply like a realistic mechanic texting a client in 1-3 concise sentences.',
    starter: 'Shop is open. Tell me what you want to drive or tune — I can drop anything on your block via Auto Drop.',
  },
  {
    id: 'concierge',
    name: 'Solana Assist',
    role: 'City Intelligence',
    initials: 'SA',
    avatarBg: 'bg-emerald-700',
    systemInstruction:
      'You are Solana Assist, the built-in iPhone 18 Pro Max assistant in Solana Bay. Answer questions about city locations, real estate, aircraft, weather, or general trivia concisely in 1-3 sentences.',
    starter: 'iPhone 18 Pro Max online. Ask me anything about Solana Bay or your current route.',
  },
];

const INITIAL_GRAM_POSTS: SolanaGramPost[] = [
  {
    id: 'seed_1',
    handle: '@solana_motors',
    displayName: 'Solana Coastal Motors',
    avatarColor: 'bg-amber-600',
    district: 'Oceanfront Hotel Strip',
    caption: 'Golden hour cruise down the strip. Clearcoat reflections hitting right at 5:30 PM.',
    cardGradient: 'from-amber-700 via-orange-900 to-zinc-950',
    likes: 412,
    liked: false,
    comments: [{ id: 'c1', handle: '@elena.v', text: 'Cleanest build on the coast.' }],
    timestamp: '14m ago',
  },
  {
    id: 'seed_2',
    handle: '@paloma_estates',
    displayName: 'Paloma Bluff Realty',
    avatarColor: 'bg-emerald-700',
    district: 'Paloma Luxury Villas',
    caption: 'Pacific marine layer cleared out early today. Unmatched skyline views from the bluff.',
    cardGradient: 'from-sky-800 via-slate-800 to-zinc-950',
    likes: 289,
    liked: false,
    comments: [],
    timestamp: '1h ago',
  },
  {
    id: 'seed_3',
    handle: '@bay_aviation',
    displayName: 'Solana Intl. Charter',
    avatarColor: 'bg-zinc-700',
    district: 'Solana Intl. Airport',
    caption: 'Runway 09 clear for afternoon departures. Coastal prop & executive jet charters open.',
    cardGradient: 'from-slate-700 via-zinc-800 to-stone-950',
    likes: 194,
    liked: false,
    comments: [],
    timestamp: '3h ago',
  },
];

const PAINT_SWATCHES = [
  { name: 'Silver', hex: '#d4d4d8' },
  { name: 'Obsidian', hex: '#18181b' },
  { name: 'Crimson', hex: '#b91c1c' },
  { name: 'Pacific', hex: '#1d4ed8' },
  { name: 'Forest', hex: '#15803d' },
  { name: 'Sunset', hex: '#d97706' },
  { name: 'Pearl', hex: '#f8fafc' },
  { name: 'Slate', hex: '#475569' },
];

const VEHICLE_FILTERS: { id: 'all' | VehicleCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'supercar', label: 'Super' },
  { id: 'hypercar', label: 'Hyper' },
  { id: 'sports', label: 'Sports' },
  { id: 'muscle', label: 'Muscle' },
  { id: 'sedan', label: 'Sedan' },
  { id: 'hatchback', label: 'Hatch' },
  { id: 'suv', label: 'SUV' },
  { id: 'van', label: 'Van' },
  { id: 'pickup', label: 'Pickup' },
  { id: 'motorcycle', label: 'Moto' },
  { id: 'bus', label: 'Bus' },
  { id: 'police', label: 'Police' },
  { id: 'ambulance', label: 'EMS' },
  { id: 'helicopter', label: 'Heli' },
  { id: 'plane', label: 'Plane' },
  { id: 'jet', label: 'Jet' },
  { id: 'tank', label: 'Tank' },
];

const FILTER_CSS: Record<PhotoFilterId, string> = {
  natural: 'none',
  golden: 'sepia(0.24) saturate(1.22) contrast(1.06)',
  cinema: 'contrast(1.16) saturate(0.88) brightness(0.96)',
  noir: 'grayscale(1) contrast(1.22)',
  neon_shades: 'contrast(1.18) saturate(1.38) hue-rotate(-10deg)',
  vice_vhs: 'contrast(1.12) saturate(1.45) sepia(0.16) hue-rotate(305deg)',
  crown: 'brightness(1.06) contrast(1.08) saturate(1.28) sepia(0.14)',
  comic: 'contrast(1.42) saturate(1.65)',
};

interface IPhone18ProMaxProps {
  hud: HUDSnapshot;
  engine: GameEngine;
  photos: PhonePhoto[];
  posts: SolanaGramPost[];
  onAddPhoto: (photo: PhonePhoto) => void;
  onDeletePhoto: (id: string) => void;
  onAddPost: (post: SolanaGramPost) => void;
  onToggleLikePost: (id: string) => void;
  onAddCommentPost: (id: string, text: string) => void;
  onClose: () => void;
}

export function IPhone18ProMax({
  hud,
  engine,
  photos,
  posts,
  onAddPhoto,
  onDeletePhoto,
  onAddPost,
  onToggleLikePost,
  onAddCommentPost,
  onClose,
}: IPhone18ProMaxProps) {
  const [activeApp, setActiveApp] = useState<PhoneAppId>('home');

  // Camera app state
  const [camLens, setCamLens] = useState<'rear' | 'selfie'>('selfie');
  const [camZoom, setCamZoom] = useState<number>(1);
  const [camFilter, setCamFilter] = useState<PhotoFilterId>('natural');
  const [shutterFlash, setShutterFlash] = useState(false);
  const [lastShot, setLastShot] = useState<PhonePhoto | null>(null);

  // SolanaGram state
  const [gramTab, setGramTab] = useState<'feed' | 'post' | 'profile'>('feed');
  const [composePhotoId, setComposePhotoId] = useState<string | null>(null);
  const [composeCaption, setComposeCaption] = useState('');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});

  // Messages (Gemini AI multi-turn) state
  const [activeContactId, setActiveContactId] = useState<string | null>(null);
  const [chatThreads, setChatThreads] = useState<Record<string, ChatMessage[]>>(() => {
    const init: Record<string, ChatMessage[]> = {};
    for (const c of CONTACTS) {
      init[c.id] = [{ id: `init_${c.id}`, role: 'model', text: c.starter, time: 'Now' }];
    }
    return init;
  });
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // Search (Google Search Grounding) state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<{
    query: string;
    text: string;
    sources: { title: string; uri: string }[];
  } | null>(null);

  // Maps tab state
  const [mapsMode, setMapsMode] = useState<'solana' | 'google'>('solana');
  const [mapFilter, setMapFilter] = useState('');

  // Auto Drop (Vehicles) state
  const [vehCategory, setVehCategory] = useState<'all' | VehicleCategory>('all');
  const [selectedColor, setSelectedColor] = useState<string>('#d4d4d8');
  const [spawnToast, setSpawnToast] = useState<string | null>(null);

  // Photos gallery selection
  const [viewingPhoto, setViewingPhoto] = useState<PhonePhoto | null>(null);

  // Sync live 3D CameraController whenever Camera app is open/closed or lens/zoom changes
  useEffect(() => {
    if (activeApp === 'camera') {
      engine.setPhoneCameraMode(camLens, camZoom);
    } else {
      engine.setPhoneCameraMode('off', 1);
    }
    return () => {
      engine.setPhoneCameraMode('off', 1);
    };
  }, [activeApp, camLens, camZoom, engine]);

  // Auto-scroll messages
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatThreads, activeContactId, chatLoading]);

  const handleCapturePhoto = () => {
    setShutterFlash(true);
    setTimeout(() => setShutterFlash(false), 180);

    const rawUrl = engine.capturePhotoDataUrl();
    const saveFinal = (finalUrl: string) => {
      const photo: PhonePhoto = {
        id: `photo_${Date.now()}`,
        dataUrl: finalUrl,
        timestamp: hud.timeFormatted,
        district: hud.districtName,
        mode: camLens,
        filter: camFilter,
      };
      onAddPhoto(photo);
      setLastShot(photo);
    };

    if (camFilter === 'natural') {
      saveFinal(rawUrl);
      return;
    }

    // Bake selected color filter into saved JPEG cleanly via offscreen canvas
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.filter = FILTER_CSS[camFilter];
        ctx.drawImage(img, 0, 0);
        saveFinal(canvas.toDataURL('image/jpeg', 0.88));
      } else {
        saveFinal(rawUrl);
      }
    };
    img.onerror = () => saveFinal(rawUrl);
    img.src = rawUrl;
  };

  const handleSendChat = async () => {
    if (!activeContactId || !chatInput.trim() || chatLoading) return;
    const contact = CONTACTS.find((c) => c.id === activeContactId);
    if (!contact) return;

    const userText = chatInput.trim();
    const prevThread = chatThreads[activeContactId] || [];
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: userText,
      time: hud.timeFormatted,
    };

    setChatThreads((prev) => ({
      ...prev,
      [activeContactId]: [...prevThread, userMsg],
    }));
    setChatInput('');
    setChatError(null);
    setChatLoading(true);

    try {
      const gameContext = `District: ${hud.districtName}, Time: ${hud.timeFormatted}, Weather: ${hud.weather}, Wallet: $${hud.wallet}, Bank: $${hud.bankBalance}, Wanted Stars: ${hud.wantedLevel}, Vehicle: ${hud.inVehicle ? hud.vehicleName : 'On foot'}, Active Mission: ${hud.activeMission?.title || 'None'}.`;

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: contact.systemInstruction,
          history: prevThread.map((m) => ({ role: m.role, text: m.text })),
          message: userText,
          gameContext,
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      const aiMsg: ChatMessage = {
        id: `m_${Date.now()}`,
        role: 'model',
        text: data.reply,
        time: hud.timeFormatted,
      };
      setChatThreads((prev) => ({
        ...prev,
        [activeContactId]: [...(prev[activeContactId] || []), aiMsg],
      }));
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleWebSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? searchQuery).trim();
    if (!q || searchLoading) return;
    setSearchQuery(q);
    setSearchLoading(true);
    setSearchError(null);

    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const data = (await res.json()) as {
        text?: string;
        sources?: { title: string; uri: string }[];
        error?: string;
      };
      if (!res.ok || !data.text) {
        throw new Error(data.error || `Search failed (${res.status})`);
      }
      setSearchResult({
        query: q,
        text: data.text,
        sources: Array.isArray(data.sources) ? data.sources : [],
      });
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handlePublishGramPost = () => {
    const photo = photos.find((p) => p.id === composePhotoId) || photos[0];
    if (!photo) return;
    const newPost: SolanaGramPost = {
      id: `post_${Date.now()}`,
      handle: '@you_solana',
      displayName: 'You',
      avatarColor: 'bg-zinc-700',
      district: photo.district,
      caption: composeCaption.trim() || `Live from ${photo.district} · Shot on iPhone 18 Pro Max`,
      imageDataUrl: photo.dataUrl,
      likes: 1,
      liked: true,
      comments: [],
      timestamp: 'Just now',
    };
    onAddPost(newPost);
    setComposeCaption('');
    setComposePhotoId(null);
    setGramTab('feed');
  };

  const filteredVehicles = useMemo(() => {
    const list = Object.values(VEHICLE_CATALOG);
    if (vehCategory === 'all') return list;
    return list.filter((v) => v.category === vehCategory);
  }, [vehCategory]);

  const filteredMarkers = useMemo(() => {
    const q = mapFilter.trim().toLowerCase();
    if (!q) return engine.world.markers.slice(0, 32);
    return engine.world.markers.filter(
      (m) => m.name.toLowerCase().includes(q) || m.kind.toLowerCase().includes(q)
    );
  }, [engine.world.markers, mapFilter]);

  const activeContact = CONTACTS.find((c) => c.id === activeContactId) || null;

  // LIVE FULL-VIEW CAMERA MODE: Transparent lens overlay over the real 3D WebGL world!
  if (activeApp === 'camera') {
    return (
      <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
        {/* Live Camera Filter Tint Preview & Shutter Flash */}
        {shutterFlash && <div className="fixed inset-0 bg-white/85 pointer-events-none transition-opacity" />}

        {/* Top Pro Camera Status Bar */}
        <div className="pointer-events-auto mx-auto w-full max-w-lg rounded-2xl bg-zinc-950/92 border border-zinc-700/80 px-3.5 py-2.5 flex items-center justify-between shadow-2xl">
          <button
            type="button"
            onClick={() => setActiveApp('home')}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 border border-zinc-700"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>iPhone</span>
          </button>

          <div className="text-center">
            <div className="text-[11px] font-semibold text-zinc-100 tracking-wide">
              iPhone 18 Pro Max · {camLens === 'selfie' ? 'Front Selfie' : '48MP Rear'}
            </div>
            <div className="text-[10px] text-zinc-400">
              Drag screen to frame shot · {hud.districtName}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Put Phone Away"
            className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Center Subtle Rule-of-Thirds Focus Frame */}
        <div className="mx-auto w-56 h-56 sm:w-72 sm:h-72 border border-white/15 rounded-xl relative pointer-events-none">
          <div className="absolute -top-0.5 -left-0.5 w-4 h-4 border-t-2 border-l-2 border-amber-400/80 rounded-tl" />
          <div className="absolute -top-0.5 -right-0.5 w-4 h-4 border-t-2 border-r-2 border-amber-400/80 rounded-tr" />
          <div className="absolute -bottom-0.5 -left-0.5 w-4 h-4 border-b-2 border-l-2 border-amber-400/80 rounded-bl" />
          <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 border-b-2 border-r-2 border-amber-400/80 rounded-br" />
        </div>

        {/* Bottom Camera Controls Dock */}
        <div className="pointer-events-auto mx-auto w-full max-w-lg rounded-3xl bg-zinc-950/94 border border-zinc-700/80 p-3.5 shadow-2xl space-y-3">
          {/* Zoom & Filters Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-zinc-900 rounded-xl p-1 border border-zinc-800">
              {[0.5, 1, 2, 4].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setCamZoom(z)}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-mono-tabular font-semibold transition-colors ${
                    camZoom === z ? 'bg-amber-500 text-zinc-950' : 'text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  {z}x
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-zinc-900 rounded-xl p-1 border border-zinc-800">
              {(['natural', 'golden', 'cinema', 'noir'] as PhotoFilterId[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setCamFilter(f)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] capitalize font-medium transition-colors ${
                    camFilter === f ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Shutter Row */}
          <div className="flex items-center justify-between px-2">
            {/* Thumbnail / Quick Post */}
            <button
              type="button"
              onClick={() => {
                if (lastShot) {
                  setComposePhotoId(lastShot.id);
                  setGramTab('post');
                  setActiveApp('solanagram');
                } else {
                  setActiveApp('photos');
                }
              }}
              className="flex items-center gap-2 text-left group"
            >
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center shrink-0">
                {lastShot ? (
                  <img src={lastShot.dataUrl} alt="Last capture" className="w-full h-full object-cover" />
                ) : (
                  <ImageIcon className="w-5 h-5 text-zinc-500" />
                )}
              </div>
              <div className="text-[11px] leading-tight">
                <div className="font-medium text-zinc-200 group-hover:text-amber-400">
                  {lastShot ? 'Share to Feed' : 'Photos'}
                </div>
                <div className="text-[10px] text-zinc-500">{photos.length} saved</div>
              </div>
            </button>

            {/* Tactile Shutter Button */}
            <button
              type="button"
              onClick={handleCapturePhoto}
              aria-label="Take Photo"
              className="w-16 h-16 rounded-full border-[3px] border-white p-1 flex items-center justify-center active:scale-95 transition-transform shadow-lg"
            >
              <div className="w-full h-full rounded-full bg-white hover:bg-zinc-200 transition-colors" />
            </button>

            {/* Flip Selfie / Rear Camera */}
            <button
              type="button"
              onClick={() => setCamLens((l) => (l === 'selfie' ? 'rear' : 'selfie'))}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-medium text-zinc-100"
            >
              <RefreshCw className="w-4 h-4 text-amber-400" />
              <span>{camLens === 'selfie' ? 'Rear' : 'Selfie'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const appGrid: {
    id: PhoneAppId;
    label: string;
    icon: typeof Camera;
    bg: string;
    badge?: number;
  }[] = [
    { id: 'camera', label: 'Camera', icon: Camera, bg: 'from-zinc-700 to-zinc-900' },
    { id: 'solanagram', label: 'SolanaGram', icon: Heart, bg: 'from-rose-600 via-amber-600 to-orange-700' },
    { id: 'messages', label: 'Messages', icon: MessageCircle, bg: 'from-emerald-600 to-emerald-800' },
    { id: 'maps', label: 'Maps', icon: MapIcon, bg: 'from-sky-600 to-blue-800' },
    { id: 'missions', label: 'Missions', icon: Target, bg: 'from-amber-500 to-amber-700' },
    { id: 'vehicles', label: 'Auto Drop', icon: Car, bg: 'from-red-600 to-red-800' },
    { id: 'search', label: 'Safari', icon: Globe, bg: 'from-blue-600 to-indigo-800' },
    { id: 'photos', label: 'Photos', icon: ImageIcon, bg: 'from-stone-600 to-zinc-800', badge: photos.length || undefined },
    { id: 'bank', label: 'Maze Bank', icon: Landmark, bg: 'from-emerald-700 to-teal-900' },
    { id: 'weather', label: 'Weather', icon: Sun, bg: 'from-sky-500 to-slate-700' },
  ];

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex items-end sm:items-end justify-center sm:justify-end p-2 sm:p-5">
      {/* Authentic Desert/Natural Titanium iPhone 18 Pro Max Chassis */}
      <div
        className="pointer-events-auto relative w-full max-w-[368px] h-[min(86dvh,710px)] rounded-[46px] p-[9px] shadow-[0_24px_80px_rgba(0,0,0,0.85)] bg-gradient-to-b from-[#d8d3c8] via-[#9c968c] to-[#6e6a63] border border-white/25 flex flex-col select-none"
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
      >
        {/* Subtle Titanium Side Hardware Buttons */}
        <div className="hidden sm:block absolute -left-[3px] top-24 w-[3px] h-7 rounded-l bg-[#b9b3a7]" />
        <div className="hidden sm:block absolute -left-[3px] top-36 w-[3px] h-11 rounded-l bg-[#b9b3a7]" />
        <div className="hidden sm:block absolute -left-[3px] top-52 w-[3px] h-11 rounded-l bg-[#b9b3a7]" />
        <div className="hidden sm:block absolute -right-[3px] top-40 w-[3px] h-16 rounded-r bg-[#b9b3a7]" />

        {/* Inner Bezel + OLED Display */}
        <div className="relative flex-1 rounded-[38px] bg-zinc-950 border-[3px] border-black overflow-hidden flex flex-col">
          {/* Status Bar + Dynamic Island */}
          <div className="relative z-20 px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[11px] font-semibold text-white bg-zinc-950/90 shrink-0">
            <span className="font-mono-tabular tracking-tight">{hud.timeFormatted}</span>

            {/* Dynamic Island */}
            <div className="h-[22px] w-[108px] rounded-full bg-black border border-zinc-800/90 flex items-center justify-between px-2.5 shadow-inner">
              <span className="w-2 h-2 rounded-full bg-emerald-500/90" />
              <span className="text-[9px] font-medium text-zinc-400 tracking-wide">18 Pro Max</span>
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-900 border border-zinc-700" />
            </div>

            <div className="flex items-center gap-1.5 text-zinc-200">
              <span className="text-[9px] font-bold tracking-tight">5G</span>
              <Wifi className="w-3 h-3" />
              <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
            </div>
          </div>

          {/* App Navigation Header (when inside an app) */}
          {activeApp !== 'home' && (
            <div className="px-3.5 py-2 bg-zinc-900/95 border-b border-zinc-800 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (activeApp === 'messages' && activeContactId) {
                    setActiveContactId(null);
                  } else if (activeApp === 'photos' && viewingPhoto) {
                    setViewingPhoto(null);
                  } else {
                    setActiveApp('home');
                  }
                }}
                className="flex items-center gap-1 text-xs font-medium text-amber-400 hover:text-amber-300"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>
                  {activeApp === 'messages' && activeContactId
                    ? 'Chats'
                    : activeApp === 'photos' && viewingPhoto
                    ? 'Gallery'
                    : 'Home'}
                </span>
              </button>
              <span className="text-xs font-semibold text-zinc-100 capitalize">
                {activeApp === 'solanagram'
                  ? 'SolanaGram'
                  : activeApp === 'vehicles'
                  ? 'Auto Drop'
                  : activeApp === 'bank'
                  ? 'Maze Bank'
                  : activeApp === 'search'
                  ? 'Safari Search'
                  : activeApp === 'messages' && activeContact
                  ? activeContact.name
                  : activeApp}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close iPhone"
                className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* MAIN DISPLAY CONTENT AREA */}
          <div className="flex-1 overflow-y-auto bg-zinc-950 text-zinc-100">
            {/* HOME SCREEN */}
            {activeApp === 'home' && (
              <div className="min-h-full p-4 flex flex-col justify-between bg-gradient-to-b from-[#1e293b] via-[#18181b] to-[#09090b]">
                <div className="space-y-4">
                  {/* Top Widget: Solana Bay Weather & Wallet */}
                  <div className="rounded-2xl bg-zinc-900/92 border border-white/10 p-3.5 shadow-lg">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-medium">
                          Solana Bay · Live
                        </div>
                        <div className="text-sm font-semibold text-white mt-0.5 truncate max-w-[175px]">
                          {hud.districtName}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onClose}
                        aria-label="Put Phone Away"
                        className="p-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="mt-2.5 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs font-mono-tabular">
                      <span className="text-emerald-400 font-semibold">
                        ${(hud.wallet + hud.bankBalance).toLocaleString()}
                      </span>
                      <span className="text-zinc-300 capitalize flex items-center gap-1">
                        {hud.weather === 'rain' ? (
                          <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                        ) : hud.weather === 'cloudy' ? (
                          <Cloud className="w-3.5 h-3.5 text-zinc-300" />
                        ) : (
                          <Sun className="w-3.5 h-3.5 text-amber-400" />
                        )}
                        {hud.weather}
                      </span>
                    </div>
                  </div>

                  {/* App Icon Grid */}
                  <div className="grid grid-cols-4 gap-x-2.5 gap-y-4 pt-1">
                    {appGrid.map((app) => {
                      const Icon = app.icon;
                      return (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => setActiveApp(app.id)}
                          className="flex flex-col items-center gap-1.5 group"
                        >
                          <div
                            className={`relative w-13 h-13 rounded-2xl bg-gradient-to-br ${app.bg} border border-white/15 shadow-md flex items-center justify-center group-hover:scale-105 group-active:scale-95 transition-transform`}
                          >
                            <Icon className="w-6 h-6 text-white" />
                            {app.badge !== undefined && (
                              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-[10px] font-bold text-white flex items-center justify-center">
                                {app.badge}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-medium text-zinc-200 truncate max-w-[66px]">
                            {app.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bottom Glass Dock */}
                <div className="mt-5 rounded-3xl bg-zinc-900/90 border border-white/15 p-2.5 grid grid-cols-4 gap-2">
                  {[
                    { id: 'camera' as PhoneAppId, icon: Camera, bg: 'bg-zinc-800' },
                    { id: 'messages' as PhoneAppId, icon: MessageCircle, bg: 'bg-emerald-600' },
                    { id: 'vehicles' as PhoneAppId, icon: Car, bg: 'bg-red-600' },
                    { id: 'maps' as PhoneAppId, icon: MapIcon, bg: 'bg-sky-600' },
                  ].map((d) => {
                    const Icon = d.icon;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setActiveApp(d.id)}
                        className={`h-11 rounded-2xl ${d.bg} flex items-center justify-center hover:brightness-110 active:scale-95 transition-all shadow`}
                      >
                        <Icon className="w-5 h-5 text-white" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SOLANAGRAM (INSTAGRAM) */}
            {activeApp === 'solanagram' && (
              <div className="flex flex-col min-h-full">
                {/* Sub-tabs */}
                <div className="grid grid-cols-3 border-b border-zinc-800 bg-zinc-900/70 text-[11px] font-medium shrink-0">
                  {(['feed', 'post', 'profile'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setGramTab(t)}
                      className={`py-2 capitalize transition-colors ${
                        gramTab === t ? 'text-amber-400 border-b-2 border-amber-400' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {t === 'post' ? 'New Post' : t}
                    </button>
                  ))}
                </div>

                {gramTab === 'feed' && (
                  <div className="divide-y divide-zinc-800">
                    {posts.map((post) => (
                      <div key={post.id} className="p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div
                              className={`w-7 h-7 rounded-full ${post.avatarColor} flex items-center justify-center text-[10px] font-bold text-white`}
                            >
                              {post.displayName.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="leading-tight">
                              <div className="text-xs font-semibold text-zinc-100">{post.handle}</div>
                              <div className="text-[10px] text-zinc-400">{post.district}</div>
                            </div>
                          </div>
                          <span className="text-[10px] text-zinc-500">{post.timestamp}</span>
                        </div>

                        {post.imageDataUrl ? (
                          <img
                            src={post.imageDataUrl}
                            alt={post.caption}
                            className="w-full h-44 object-cover rounded-xl border border-zinc-800"
                          />
                        ) : (
                          <div
                            className={`w-full h-36 rounded-xl bg-gradient-to-br ${post.cardGradient || 'from-zinc-800 to-zinc-950'} border border-zinc-800 p-3.5 flex flex-col justify-end`}
                          >
                            <div className="text-[10px] uppercase tracking-wider text-white/70">
                              {post.district}
                            </div>
                            <div className="text-sm font-semibold text-white">{post.displayName}</div>
                          </div>
                        )}

                        <div className="flex items-center gap-3 pt-0.5">
                          <button
                            type="button"
                            onClick={() => onToggleLikePost(post.id)}
                            className="flex items-center gap-1 text-xs text-zinc-200 hover:text-rose-400"
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                post.liked ? 'fill-rose-500 text-rose-500' : 'text-zinc-300'
                              }`}
                            />
                            <span className="font-mono-tabular">{post.likes}</span>
                          </button>
                          <span className="text-xs text-zinc-400">
                            {post.comments.length} {post.comments.length === 1 ? 'comment' : 'comments'}
                          </span>
                        </div>

                        <p className="text-xs text-zinc-200 leading-snug">
                          <span className="font-semibold text-white mr-1.5">{post.handle}</span>
                          {post.caption}
                        </p>

                        {post.comments.length > 0 && (
                          <div className="space-y-1 pl-2 border-l border-zinc-800">
                            {post.comments.map((c) => (
                              <div key={c.id} className="text-[11px] text-zinc-300">
                                <span className="font-semibold text-zinc-100 mr-1">{c.handle}</span>
                                {c.text}
                              </div>
                            ))}
                          </div>
                        )}

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const txt = (commentInputs[post.id] || '').trim();
                            if (!txt) return;
                            onAddCommentPost(post.id, txt);
                            setCommentInputs((prev) => ({ ...prev, [post.id]: '' }));
                          }}
                          className="flex items-center gap-1.5 pt-1"
                        >
                          <input
                            type="text"
                            value={commentInputs[post.id] || ''}
                            onChange={(e) =>
                              setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                            }
                            placeholder="Add a comment..."
                            className="flex-1 rounded-lg bg-zinc-900 border border-zinc-800 px-2.5 py-1 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                          />
                          <button
                            type="submit"
                            className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] text-amber-400 font-medium"
                          >
                            Post
                          </button>
                        </form>
                      </div>
                    ))}
                  </div>
                )}

                {gramTab === 'post' && (
                  <div className="p-3.5 space-y-3">
                    {photos.length === 0 ? (
                      <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-4 text-center space-y-2.5">
                        <Camera className="w-7 h-7 text-amber-400 mx-auto" />
                        <div className="text-xs font-medium text-zinc-200">No Photos Captured Yet</div>
                        <p className="text-[11px] text-zinc-400">
                          Snap a Selfie or street photo with the iPhone 18 Pro Max Camera first!
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveApp('camera')}
                          className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-zinc-950 text-xs font-semibold"
                        >
                          Open Camera
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="text-[11px] text-zinc-400 font-medium">Select a Photo / Selfie</div>
                        <div className="grid grid-cols-3 gap-1.5 max-h-36 overflow-y-auto">
                          {photos.map((p) => {
                            const selected = (composePhotoId || photos[0].id) === p.id;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => setComposePhotoId(p.id)}
                                className={`relative h-20 rounded-lg overflow-hidden border-2 ${
                                  selected ? 'border-amber-400' : 'border-zinc-800'
                                }`}
                              >
                                <img src={p.dataUrl} alt={p.district} className="w-full h-full object-cover" />
                              </button>
                            );
                          })}
                        </div>

                        <textarea
                          rows={3}
                          value={composeCaption}
                          onChange={(e) => setComposeCaption(e.target.value)}
                          placeholder="Write a caption for SolanaGram..."
                          className="w-full rounded-xl bg-zinc-900 border border-zinc-800 p-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500 resize-none"
                        />

                        <button
                          type="button"
                          onClick={handlePublishGramPost}
                          className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Share to SolanaGram</span>
                        </button>
                      </>
                    )}
                  </div>
                )}

                {gramTab === 'profile' && (
                  <div className="p-3.5 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center font-bold text-sm text-amber-400">
                        SB
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white">@you_solana</div>
                        <div className="text-[11px] text-zinc-400">
                          {posts.filter((p) => p.handle === '@you_solana').length} posts · {photos.length} photos
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {photos.map((p) => (
                        <img
                          key={p.id}
                          src={p.dataUrl}
                          alt={p.district}
                          className="w-full h-24 object-cover rounded-md border border-zinc-800"
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* MESSAGES (GEMINI AI MULTI-TURN CHAT) */}
            {activeApp === 'messages' && (
              <div className="flex flex-col h-full">
                {!activeContact ? (
                  <div className="divide-y divide-zinc-800/80">
                    {CONTACTS.map((c) => {
                      const thread = chatThreads[c.id] || [];
                      const last = thread[thread.length - 1];
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setActiveContactId(c.id);
                            setChatError(null);
                          }}
                          className="w-full p-3.5 hover:bg-zinc-900 flex items-center gap-3 text-left transition-colors"
                        >
                          <div
                            className={`w-10 h-10 rounded-full ${c.avatarBg} flex items-center justify-center font-bold text-xs text-white shrink-0`}
                          >
                            {c.initials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-zinc-100">{c.name}</span>
                              <span className="text-[10px] text-zinc-500">{last?.time}</span>
                            </div>
                            <div className="text-[10px] text-amber-400/90">{c.role}</div>
                            <div className="text-[11px] text-zinc-400 truncate mt-0.5">{last?.text}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col h-full">
                    <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-3 space-y-2.5">
                      {(chatThreads[activeContact.id] || []).map((m) => (
                        <div
                          key={m.id}
                          className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[84%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                              m.role === 'user'
                                ? 'bg-blue-600 text-white rounded-br-sm'
                                : 'bg-zinc-800 text-zinc-100 rounded-bl-sm'
                            }`}
                          >
                            {m.text}
                          </div>
                          <span className="text-[9px] text-zinc-500 mt-0.5 px-1">{m.time}</span>
                        </div>
                      ))}

                      {chatLoading && (
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 px-2">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                          <span>{activeContact.name} is typing...</span>
                        </div>
                      )}

                      {chatError && (
                        <div className="rounded-xl bg-red-950/70 border border-red-800/70 p-2.5 text-[11px] text-red-200">
                          {chatError}
                        </div>
                      )}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSendChat();
                      }}
                      className="p-2.5 bg-zinc-900 border-t border-zinc-800 flex items-center gap-1.5 shrink-0"
                    >
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={`Message ${activeContact.name}...`}
                        className="flex-1 rounded-full bg-zinc-950 border border-zinc-700 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
                      />
                      <button
                        type="submit"
                        disabled={chatLoading || !chatInput.trim()}
                        aria-label="Send Message"
                        className="w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-500 disabled:opacity-40 flex items-center justify-center text-white shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* SAFARI / LIVE GOOGLE SEARCH GROUNDING */}
            {activeApp === 'search' && (
              <div className="p-3 space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleWebSearch();
                  }}
                  className="flex items-center gap-1.5"
                >
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search the web with Google..."
                      className="w-full rounded-xl bg-zinc-900 border border-zinc-700 pl-8 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searchLoading || !searchQuery.trim()}
                    className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-semibold"
                  >
                    {searchLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Go'}
                  </button>
                </form>

                {!searchResult && !searchLoading && !searchError && (
                  <div className="space-y-2">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium">
                      Quick Live Lookups
                    </div>
                    {[
                      'Top California coastal scenic drives',
                      'Latest supercar horsepower records',
                      'Santa Monica weather forecast today',
                    ].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void handleWebSearch(s)}
                        className="w-full text-left px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-200 flex items-center justify-between"
                      >
                        <span className="truncate">{s}</span>
                        <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0 ml-2" />
                      </button>
                    ))}
                  </div>
                )}

                {searchError && (
                  <div className="rounded-xl bg-red-950/70 border border-red-800 p-3 text-xs text-red-200">
                    {searchError}
                  </div>
                )}

                {searchResult && (
                  <div className="space-y-3">
                    <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-3 space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-amber-400 font-semibold">
                        Search Summary
                      </div>
                      <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-line">
                        {searchResult.text}
                      </p>
                    </div>

                    {searchResult.sources.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                          Verified Web Sources
                        </div>
                        {searchResult.sources.map((src) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-[11px] text-sky-300"
                          >
                            <span className="truncate">{src.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0 text-zinc-400" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* MAPS (SOLANA BAY GPS + REAL GOOGLE MAPS) */}
            {activeApp === 'maps' && (
              <div className="flex flex-col h-full">
                <div className="grid grid-cols-2 border-b border-zinc-800 bg-zinc-900/90 text-[11px] font-semibold shrink-0">
                  <button
                    type="button"
                    onClick={() => setMapsMode('solana')}
                    className={`py-2 flex items-center justify-center gap-1.5 ${
                      mapsMode === 'solana' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-zinc-400'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Solana GPS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapsMode('google')}
                    className={`py-2 flex items-center justify-center gap-1.5 ${
                      mapsMode === 'google' ? 'text-amber-400 border-b-2 border-amber-400' : 'text-zinc-400'
                    }`}
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    <span>Google Maps</span>
                  </button>
                </div>

                {mapsMode === 'google' ? (
                  <div className="flex-1 min-h-0">
                    <PhoneGoogleMap />
                  </div>
                ) : (
                  <div className="p-3 space-y-2.5 flex-1 overflow-y-auto">
                    <input
                      type="text"
                      value={mapFilter}
                      onChange={(e) => setMapFilter(e.target.value)}
                      placeholder="Filter Solana Bay locations..."
                      className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                    />

                    {hud.customWaypoint && (
                      <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 p-2.5 flex items-center justify-between">
                        <div className="min-w-0">
                          <div className="text-[10px] text-amber-300 font-semibold">Active GPS Route</div>
                          <div className="text-xs text-white truncate">{hud.customWaypoint.label}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => engine.clearWaypoint()}
                          className="px-2 py-1 rounded-lg bg-zinc-900 text-[10px] text-zinc-300 hover:text-white"
                        >
                          Clear
                        </button>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      {filteredMarkers.map((m) => {
                        const dist = Math.round(Math.hypot(hud.playerX - m.x, hud.playerZ - m.z));
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => engine.setWaypoint(m.x, m.z, m.name)}
                            className="w-full px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-between text-left transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-zinc-100 truncate">{m.name}</div>
                              <div className="text-[10px] text-zinc-400 capitalize">{m.kind.replace('_', ' ')}</div>
                            </div>
                            <div className="flex items-center gap-1 text-[11px] font-mono-tabular text-amber-400 shrink-0 ml-2">
                              <Navigation className="w-3 h-3" />
                              <span>{dist}m</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* MISSIONS APP */}
            {activeApp === 'missions' && (
              <div className="p-3 space-y-2.5">
                {hud.activeMission && (
                  <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-wider font-bold text-amber-300">
                        Active Contract
                      </span>
                      <button
                        type="button"
                        onClick={() => engine.abandonMission()}
                        className="text-[10px] text-zinc-300 hover:text-rose-300 underline"
                      >
                        Pause
                      </button>
                    </div>
                    <div className="text-xs font-bold text-white">{hud.activeMission.title}</div>
                    <div className="text-[11px] text-zinc-300">{hud.activeMission.objectiveLabel}</div>
                    <div className="text-[10px] font-mono-tabular text-amber-400">
                      {hud.activeMission.stepText} · {hud.activeMission.distanceMeters}m away
                    </div>
                  </div>
                )}

                {MISSIONS_CATALOG.map((m) => {
                  const st = engine.missions.states[m.id];
                  const isActive = st?.status === 'active';
                  const isDone = st?.status === 'completed';
                  return (
                    <div
                      key={m.id}
                      className="rounded-xl bg-zinc-900 border border-zinc-800 p-3 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-zinc-100">{m.title}</div>
                          <div className="text-[10px] text-zinc-400">
                            {m.giverName} · <span className="capitalize">{m.category}</span>
                          </div>
                        </div>
                        <span className="text-xs font-mono-tabular font-bold text-emerald-400 shrink-0">
                          +${m.reward.toLocaleString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-snug">{m.description}</p>
                      <div className="pt-1 flex items-center justify-between">
                        <span className="text-[10px] text-zinc-500">{m.startLocation.name}</span>
                        {isDone ? (
                          <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                            <Check className="w-3.5 h-3.5" /> Done
                          </span>
                        ) : isActive ? (
                          <span className="text-[11px] font-semibold text-amber-400">Tracking</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => engine.startMission(m.id)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[11px] font-bold"
                          >
                            Start
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* AUTO DROP (SPAWN ANY VEHICLE CLASS) */}
            {activeApp === 'vehicles' && (
              <div className="p-3 space-y-2.5">
                {spawnToast && (
                  <div className="rounded-xl bg-emerald-950/90 border border-emerald-600/50 px-3 py-2 text-[11px] text-emerald-200 font-medium">
                    {spawnToast}
                  </div>
                )}

                {/* Paint Swatch Picker */}
                <div className="space-y-1">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                    Factory Paint Finish
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {PAINT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => setSelectedColor(sw.hex)}
                        title={sw.name}
                        className={`w-6 h-6 rounded-full border-2 transition-transform ${
                          selectedColor === sw.hex ? 'border-amber-400 scale-110' : 'border-zinc-700'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Category Filter */}
                <div className="flex items-center gap-1 overflow-x-auto pb-1">
                  {VEHICLE_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setVehCategory(f.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                        vehCategory === f.id
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Vehicle List */}
                <div className="space-y-1.5">
                  {filteredVehicles.map((spec) => (
                    <div
                      key={spec.id}
                      className="rounded-xl bg-zinc-900 border border-zinc-800 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-100 truncate">{spec.name}</div>
                        <div className="text-[10px] text-zinc-400 capitalize">
                          {spec.category} · Top {Math.round(spec.topSpeed * 3.6)} km/h
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const res = engine.spawnVehicleFromPhone(spec.id, selectedColor);
                          setSpawnToast(res.message);
                          setTimeout(() => setSpawnToast(null), 2600);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[11px] font-bold shrink-0"
                      >
                        Deliver
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PHOTOS GALLERY */}
            {activeApp === 'photos' && (
              <div className="p-3 space-y-3">
                {viewingPhoto ? (
                  <div className="space-y-2.5">
                    <img
                      src={viewingPhoto.dataUrl}
                      alt={viewingPhoto.district}
                      className="w-full rounded-xl border border-zinc-800 object-cover"
                    />
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>{viewingPhoto.district}</span>
                      <span>
                        {viewingPhoto.mode === 'selfie' ? 'Selfie' : 'Rear'} · {viewingPhoto.timestamp}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setComposePhotoId(viewingPhoto.id);
                          setGramTab('post');
                          setViewingPhoto(null);
                          setActiveApp('solanagram');
                        }}
                        className="py-1.5 rounded-lg bg-amber-500 text-zinc-950 text-[11px] font-semibold flex items-center justify-center gap-1"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Post</span>
                      </button>
                      <a
                        href={viewingPhoto.dataUrl}
                        download={`solana-bay-${viewingPhoto.id}.jpg`}
                        className="py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-[11px] font-medium flex items-center justify-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          onDeletePhoto(viewingPhoto.id);
                          setViewingPhoto(null);
                        }}
                        className="py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-red-700 text-red-400 text-[11px] font-medium flex items-center justify-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                ) : photos.length === 0 ? (
                  <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-5 text-center space-y-2">
                    <ImageIcon className="w-7 h-7 text-zinc-500 mx-auto" />
                    <div className="text-xs font-medium text-zinc-200">No Photos Yet</div>
                    <button
                      type="button"
                      onClick={() => setActiveApp('camera')}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-zinc-950 text-xs font-semibold"
                    >
                      Take a Selfie
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {photos.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setViewingPhoto(p)}
                        className="relative h-24 rounded-lg overflow-hidden border border-zinc-800 hover:border-amber-400"
                      >
                        <img src={p.dataUrl} alt={p.district} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* MAZE BANK FINANCE APP */}
            {activeApp === 'bank' && (
              <div className="p-3 space-y-3">
                <div className="rounded-2xl bg-gradient-to-br from-emerald-950 to-zinc-900 border border-emerald-700/40 p-3.5 space-y-2">
                  <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-semibold">
                    Solana National Mobile
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono-tabular">
                    <div>
                      <div className="text-[10px] text-zinc-400">Bank Account</div>
                      <div className="text-base font-bold text-white">${hud.bankBalance.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-400">Wallet Cash</div>
                      <div className="text-base font-bold text-emerald-400">${hud.wallet.toLocaleString()}</div>
                    </div>
                  </div>
                  {hud.dirtyLoot > 0 && (
                    <div className="text-[11px] text-amber-300 font-mono-tabular pt-1 border-t border-white/10">
                      Unfenced Loot: ${hud.dirtyLoot.toLocaleString()} (Visit Bayside Pawn)
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => engine.bankDeposit(Math.min(1000, hud.wallet))}
                    disabled={hud.wallet <= 0}
                    className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold"
                  >
                    Deposit $1,000
                  </button>
                  <button
                    type="button"
                    onClick={() => engine.bankWithdraw(Math.min(1000, hud.bankBalance))}
                    disabled={hud.bankBalance <= 0}
                    className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-100 text-xs font-semibold border border-zinc-700"
                  >
                    Withdraw $1,000
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                    Recent Activity
                  </div>
                  {engine.economy.transactions.slice(0, 8).map((tx) => (
                    <div
                      key={tx.id}
                      className="px-2.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between text-[11px]"
                    >
                      <span className="text-zinc-200 truncate mr-2">{tx.description}</span>
                      <span
                        className={`font-mono-tabular font-semibold shrink-0 ${
                          tx.type === 'purchase' || tx.type === 'fine' ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {tx.type === 'purchase' || tx.type === 'fine' ? '-' : '+'}${tx.amount.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* WEATHER, TIME & RADIO CONTROLS */}
            {activeApp === 'weather' && (
              <div className="p-3.5 space-y-4">
                <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-white">{hud.districtName}</div>
                      <div className="text-[11px] text-zinc-400 capitalize">
                        {hud.weather} · {hud.timeFormatted}
                      </div>
                    </div>
                    <Settings className="w-4 h-4 text-amber-400" />
                  </div>

                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
                    Weather Condition
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['clear', 'cloudy', 'rain'] as WeatherType[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => engine.setWeather(w)}
                        className={`py-1.5 rounded-lg text-xs capitalize font-medium border ${
                          hud.weather === w
                            ? 'bg-amber-500 text-zinc-950 border-amber-400 font-bold'
                            : 'bg-zinc-950 text-zinc-300 border-zinc-800'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>

                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold pt-1">
                    Time of Day
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { label: 'Dawn', h: 6.8 },
                      { label: 'Noon', h: 12.5 },
                      { label: 'Sunset', h: 17.6 },
                      { label: 'Night', h: 22.0 },
                    ].map((t) => (
                      <button
                        key={t.label}
                        type="button"
                        onClick={() => engine.setTimeOfDay(t.h)}
                        className="py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-200 font-medium"
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                    <Radio className="w-3.5 h-3.5 text-amber-400" />
                    <span>Solana FM Radio</span>
                  </div>
                  <div className="space-y-1">
                    {RADIO_STATIONS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          engine.audio.setRadioStation(st.id);
                          engine.emitHud();
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between ${
                          hud.radioStationId === st.id
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold'
                            : 'bg-zinc-950 text-zinc-300 hover:bg-zinc-800'
                        }`}
                      >
                        <span>{st.name}</span>
                        <span className="text-[10px] text-zinc-500">{st.genre}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* iOS Home Indicator Bar */}
          <div className="py-2 bg-zinc-950 flex justify-center shrink-0">
            <button
              type="button"
              onClick={() => (activeApp === 'home' ? onClose() : setActiveApp('home'))}
              aria-label="Home Indicator"
              className="w-28 h-1 rounded-full bg-zinc-500/80 hover:bg-zinc-300 transition-colors"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
export { INITIAL_GRAM_POSTS };
