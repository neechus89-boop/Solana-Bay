import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bookmark,
  Car,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Cloud,
  CloudRain,
  Columns2,
  Compass,
  Crosshair,
  Film,
  FolderOpen,
  Headphones,
  Heart,
  Maximize2,
  MessageCircle,
  Minimize2,
  Music2,
  Navigation,
  Pause,
  PhoneCall,
  Play,
  Plus,
  PlusSquare,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldOff,
  Sun,
  Sunset,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import {
  AVENGERS_SUIT_CATALOG,
  AvengersSuitId,
  CameraMode,
  GraphicsQuality,
  HUDSnapshot,
  MISSIONS_CATALOG,
  PhonePhoto,
  PhotoFilterId,
  RADIO_STATIONS,
  SolanaGramPost,
  VEHICLE_CATALOG,
} from '../game/types';
import { ROAD_X, ROAD_Z } from '../game/WorldManager';
import { DuoBrowserApp } from './DuoBrowserApp';

const MAP_HALF = 540;

export type DuoAppId =
  | 'home'
  | 'browser'
  | 'whatsapp'
  | 'youtube'
  | 'instagram'
  | 'maps'
  | 'camera'
  | 'garage'
  | 'phone'
  | 'missions'
  | 'wallet'
  | 'music'
  | 'weather'
  | 'notes'
  | 'calculator'
  | 'clock'
  | 'settings';

export interface WhatsAppMessage {
  id: string;
  sender: 'me' | 'them';
  text: string;
  time: string;
  locationPin?: { x: number; z: number; label: string };
}

export interface WhatsAppChat {
  id: string;
  name: string;
  role: string;
  avatarBg: string;
  initials: string;
  unread: number;
  messages: WhatsAppMessage[];
}

export const INITIAL_WHATSAPP_CHATS: WhatsAppChat[] = [
  {
    id: 'wa_rico',
    name: 'Rico Alvarez',
    role: 'Apex Customs Tuner',
    avatarBg: 'linear-gradient(135deg, #f97316, #b91c1c)',
    initials: 'RA',
    unread: 2,
    messages: [
      {
        id: 'm1',
        sender: 'them',
        text: 'Yo! Got fresh carbon aero and twin-turbo tunes at Apex Customs.',
        time: '14:12',
      },
      {
        id: 'm2',
        sender: 'them',
        text: 'Swing by the West Industrial bay if you want a free paint check.',
        time: '14:14',
        locationPin: { x: -196, z: 104, label: 'Apex Customs Garage' },
      },
    ],
  },
  {
    id: 'wa_elena',
    name: 'Elena Vance',
    role: 'Solana Realty Broker',
    avatarBg: 'linear-gradient(135deg, #0ea5e9, #1d4ed8)',
    initials: 'EV',
    unread: 1,
    messages: [
      {
        id: 'm3',
        sender: 'them',
        text: 'Your Paloma Bluff Villa & Coastal Hangar dividends are accruing nicely.',
        time: '13:45',
        locationPin: { x: 218, z: -268, label: 'Paloma Bluff Villa' },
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
        id: 'm4',
        sender: 'them',
        text: 'VIP orders ready at Bistro Row whenever you want a quick $1,800 run.',
        time: '12:20',
        locationPin: { x: 102, z: 24, label: 'Oceanfront Bistro' },
      },
    ],
  },
  {
    id: 'wa_dispatch',
    name: 'Solana Dispatch',
    role: 'City Ops & Flights',
    avatarBg: 'linear-gradient(135deg, #10b981, #047857)',
    initials: 'SD',
    unread: 0,
    messages: [
      {
        id: 'm5',
        sender: 'them',
        text: 'Runway 09 at Solana International is clear for charter departures.',
        time: '11:05',
        locationPin: { x: -20, z: 220, label: 'Solana Airport' },
      },
    ],
  },
];

export const INITIAL_DUO_GRAM_POSTS: SolanaGramPost[] = [
  {
    id: 'ig_1',
    handle: '@solana_motors',
    displayName: 'Solana Premier Motors',
    avatarColor: '#dc2626',
    district: 'Downtown Strip',
    caption: 'Fresh supercars lined up along Oceanfront Boulevard. Zero traffic, pure V10 canyon torque.',
    imageDataUrl: 'https://i.ytimg.com/vi/tgbNymZ7vqY/hqdefault.jpg',
    cardGradient: 'linear-gradient(135deg, #7f1d1d 0%, #b45309 52%, #18181b 100%)',
    likes: 1842,
    liked: false,
    comments: [{ id: 'c1', handle: '@rico_apex', text: 'Bring it by the bay for stage 3 tuning.' }],
    timestamp: '18m ago',
  },
  {
    id: 'ig_2',
    handle: '@goldencoast_living',
    displayName: 'Golden Coast Daily',
    avatarColor: '#0284c7',
    district: 'Golden Coast Beach',
    caption: 'Rolling Pacific surf waves and palm breeze hitting Golden Coast Beach at golden hour.',
    imageDataUrl: 'https://i.ytimg.com/vi/LXb3EKWsInQ/hqdefault.jpg',
    cardGradient: 'linear-gradient(135deg, #0369a1 0%, #d97706 60%, #7c2d12 100%)',
    likes: 2490,
    liked: true,
    comments: [{ id: 'c2', handle: '@elena_realty', text: 'Best beach view in Solana Bay.' }],
    timestamp: '1h ago',
  },
  {
    id: 'ig_3',
    handle: '@pinecrest_overland',
    displayName: 'Pinecrest Overland',
    avatarColor: '#15803d',
    district: 'Pinecrest Forest',
    caption: 'Testing suspension travel on the Baja Trophy truck past the west ridge trailhead.',
    imageDataUrl: 'https://i.ytimg.com/vi/BHACKCNDMW8/hqdefault.jpg',
    cardGradient: 'linear-gradient(135deg, #14532d 0%, #3f6212 55%, #1c1917 100%)',
    likes: 1364,
    liked: false,
    comments: [{ id: 'c3', handle: '@big_d_crew', text: 'Squad pulled up right behind you!' }],
    timestamp: '2h ago',
  },
  {
    id: 'ig_4',
    handle: '@nightdrive_solana',
    displayName: 'Solana Night Drive',
    avatarColor: '#7c3aed',
    district: 'North Canyon Expressway',
    caption: 'Late-night canyon highway run with endless nitro and lo-fi beats on deck.',
    imageDataUrl: 'https://i.ytimg.com/vi/4xDzrJKXOOY/hqdefault.jpg',
    cardGradient: 'linear-gradient(135deg, #312e81 0%, #7e22ce 55%, #09090b 100%)',
    likes: 3120,
    liked: false,
    comments: [{ id: 'c4', handle: '@kilo_crew', text: 'Next run starts at Emerald Cay.' }],
    timestamp: '4h ago',
  },
];

interface IPhoneDuoProps {
  hud: HUDSnapshot;
  engine: GameEngine;
  unfolded: boolean;
  photos: PhonePhoto[];
  posts: SolanaGramPost[];
  chats: WhatsAppChat[];
  onToggleFold: () => void;
  onAddPhoto: (photo: PhonePhoto) => void;
  onDeletePhoto: (id: string) => void;
  onAddPost: (post: SolanaGramPost) => void;
  onToggleLikePost: (id: string) => void;
  onAddCommentPost: (id: string, text: string) => void;
  onSendWhatsApp: (chatId: string, text: string) => void;
  onMarkChatRead: (chatId: string) => void;
  onClose: () => void;
}

/* ---------- Authentic Colorful iOS-Style Custom SVG App Icons (Zero Emojis) ---------- */

function WhatsAppIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="url(#waGrad)" />
      <path
        d="M24 10.5C16.55 10.5 10.5 16.4 10.5 23.68C10.5 26.27 11.27 28.69 12.61 30.73L10.8 37.2L17.53 35.47C19.47 36.5 21.67 37.08 24 37.08C31.45 37.08 37.5 31.18 37.5 23.9C37.5 16.62 31.45 10.5 24 10.5Z"
        fill="#FFFFFF"
      />
      <path
        d="M24 13.1C18.02 13.1 13.15 17.85 13.15 23.7C13.15 26.02 13.92 28.18 15.22 29.93L14.08 34.04L18.35 32.94C20.03 33.98 21.95 34.55 24 34.55C29.98 34.55 34.85 29.8 34.85 23.95C34.85 18.1 29.98 13.1 24 13.1Z"
        fill="url(#waInner)"
      />
      <path
        d="M19.9 18.1C19.55 17.35 19.2 17.33 18.85 17.31C18.56 17.3 18.23 17.3 17.9 17.3C17.57 17.3 17.04 17.42 16.59 17.92C16.14 18.42 14.87 19.6 14.87 22.02C14.87 24.44 16.63 26.78 16.88 27.11C17.13 27.44 20.28 32.52 25.25 34.48C29.38 36.11 30.22 35.79 31.11 35.7C32 35.61 33.99 34.52 34.4 33.39C34.81 32.26 34.81 31.29 34.68 31.08C34.56 30.88 34.23 30.76 33.74 30.51C33.25 30.26 30.83 29.08 30.38 28.91C29.93 28.75 29.6 28.67 29.27 29.16C28.94 29.66 28 30.76 27.71 31.08C27.42 31.41 27.13 31.45 26.64 31.21C26.15 30.96 24.57 30.45 22.7 28.78C21.24 27.48 20.26 25.88 19.97 25.39C19.68 24.9 19.94 24.63 20.19 24.39C20.41 24.17 20.68 23.81 20.93 23.52C21.18 23.23 21.26 23.03 21.42 22.7C21.58 22.37 21.5 22.08 21.38 21.84C21.26 21.59 20.28 19.16 19.9 18.1Z"
        fill="#FFFFFF"
        transform="scale(0.84) translate(4.5, 2.2)"
      />
      <defs>
        <linearGradient id="waGrad" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5FF583" />
          <stop offset="0.52" stopColor="#25D366" />
          <stop offset="1" stopColor="#128C7E" />
        </linearGradient>
        <linearGradient id="waInner" x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3EE873" />
          <stop offset="1" stopColor="#16A34A" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function InstagramIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="url(#igGrad)" />
      <rect width="48" height="48" rx="12" fill="url(#igGlow)" />
      <rect x="11.5" y="11.5" width="25" height="25" rx="7.2" stroke="#FFFFFF" strokeWidth="2.8" />
      <circle cx="24" cy="24" r="6.2" stroke="#FFFFFF" strokeWidth="2.8" />
      <circle cx="31.3" cy="16.7" r="1.8" fill="#FFFFFF" />
      <defs>
        <linearGradient id="igGrad" x1="6" y1="44" x2="44" y2="4" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEDA75" />
          <stop offset="0.28" stopColor="#FA7E1E" />
          <stop offset="0.55" stopColor="#D62976" />
          <stop offset="0.8" stopColor="#962FBF" />
          <stop offset="1" stopColor="#4F5BD5" />
        </linearGradient>
        <radialGradient id="igGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(12 42) rotate(-35) scale(38)">
          <stop stopColor="#FFDD55" stopOpacity="0.6" />
          <stop offset="1" stopColor="#FFDD55" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

function MapsIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="#4ADE80" />
      <path d="M0 16H48V48H0V16Z" fill="#E5E7EB" />
      <path d="M26 0H48V48H26V0Z" fill="#38BDF8" />
      <path d="M0 0H26V22H0V0Z" fill="#22C55E" />
      <path d="M-2 31L48 16" stroke="#FACC15" strokeWidth="7" />
      <path d="M18 -2L30 50" stroke="#FFFFFF" strokeWidth="6" />
      <circle cx="33" cy="19" r="8" fill="#EF4444" stroke="#FFFFFF" strokeWidth="2.4" />
      <circle cx="33" cy="19" r="3" fill="#FFFFFF" />
    </svg>
  );
}

function CameraIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="url(#camBg)" />
      <rect x="8.5" y="15" width="31" height="21" rx="5.5" fill="#18181B" stroke="#E4E4E7" strokeWidth="1.5" />
      <path d="M17.5 15L19.6 11.4H28.4L30.5 15" fill="#27272A" stroke="#E4E4E7" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="24" cy="25.5" r="7.2" fill="#09090B" stroke="#A1A1AA" strokeWidth="2" />
      <circle cx="24" cy="25.5" r="4.3" fill="url(#camLens)" />
      <circle cx="22.3" cy="23.8" r="1.4" fill="#FFFFFF" fillOpacity="0.8" />
      <circle cx="34.2" cy="19.4" r="1.6" fill="#F59E0B" />
      <defs>
        <linearGradient id="camBg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E4E4E7" />
          <stop offset="1" stopColor="#71717A" />
        </linearGradient>
        <radialGradient id="camLens" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(24 25.5) scale(5)">
          <stop stopColor="#38BDF8" />
          <stop offset="0.6" stopColor="#1E3A8A" />
          <stop offset="1" stopColor="#09090B" />
        </radialGradient>
      </defs>
    </svg>
  );
}

function GarageIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="url(#garGrad)" />
      <path
        d="M9.5 28.5L13.6 19.2C14.3 17.5 16 16.4 17.9 16.4H30.1C32 16.4 33.7 17.5 34.4 19.2L38.5 28.5V34.5H34.4V31.6H13.6V34.5H9.5V28.5Z"
        fill="#FFFFFF"
      />
      <path d="M16 23.6H32L30 19H18L16 23.6Z" fill="#7F1D1D" />
      <circle cx="15.2" cy="27.5" r="2.1" fill="#FDE047" />
      <circle cx="32.8" cy="27.5" r="2.1" fill="#FDE047" />
      <defs>
        <linearGradient id="garGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FB923C" />
          <stop offset="0.55" stopColor="#EF4444" />
          <stop offset="1" stopColor="#991B1B" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function MissionsIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="url(#misGrad)" />
      <circle cx="24" cy="24" r="12.5" stroke="#FFFFFF" strokeWidth="2.4" />
      <circle cx="24" cy="24" r="7" stroke="#FBBF24" strokeWidth="2.4" />
      <circle cx="24" cy="24" r="2.6" fill="#FBBF24" />
      <path d="M24 8.5V14M24 34V39.5M8.5 24H14M34 24H39.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <defs>
        <linearGradient id="misGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2563EB" />
          <stop offset="1" stopColor="#1E1B4B" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function WalletIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="#18181B" />
      <rect x="8" y="10" width="32" height="12" rx="4" fill="#38BDF8" />
      <rect x="8" y="15" width="32" height="12" rx="4" fill="#F59E0B" />
      <rect x="8" y="20" width="32" height="12" rx="4" fill="#22C55E" />
      <path d="M8 26H18.5C19.5 28.4 21.6 30 24 30C26.4 30 28.5 28.4 29.5 26H40V34.5C40 36.7 38.2 38.5 36 38.5H12C9.8 38.5 8 36.7 8 34.5V26Z" fill="#E4E4E7" />
    </svg>
  );
}

function MusicIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="url(#musGrad)" />
      <path
        d="M19 32.5V16.8L34 13.5V29.2"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M19 21.5L34 18.2" stroke="#FFFFFF" strokeWidth="2.8" />
      <ellipse cx="15.8" cy="33" rx="4.2" ry="3.2" fill="#FFFFFF" />
      <ellipse cx="30.8" cy="29.8" rx="4.2" ry="3.2" fill="#FFFFFF" />
      <defs>
        <linearGradient id="musGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FB7185" />
          <stop offset="0.5" stopColor="#F43F5E" />
          <stop offset="1" stopColor="#BE123C" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function WeatherIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="url(#weaGrad)" />
      <circle cx="29.5" cy="18.5" r="8" fill="url(#sunGrad)" />
      <path
        d="M16.5 34.5H31.5C34.8 34.5 37.5 32 37.5 28.8C37.5 25.9 35.3 23.5 32.5 23.2C31.5 19.6 28.2 17 24.3 17C19.6 17 15.8 20.8 15.8 25.5C15.8 25.7 15.8 25.9 15.8 26.1C13.4 26.6 11.5 28.7 11.5 31.2C11.5 33 13.7 34.5 16.5 34.5Z"
        fill="#FFFFFF"
        fillOpacity="0.95"
      />
      <defs>
        <linearGradient id="weaGrad" x1="24" y1="0" x2="24" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8" />
          <stop offset="1" stopColor="#1D4ED8" />
        </linearGradient>
        <radialGradient id="sunGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(29.5 18.5) scale(8)">
          <stop stopColor="#FEF08A" />
          <stop offset="1" stopColor="#F59E0B" />
        </radialGradient>
      </defs>
    </svg>
  );
}

function SettingsIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="url(#setGrad)" />
      <circle cx="24" cy="24" r="13.5" fill="#27272A" stroke="#D4D4D8" strokeWidth="1.6" />
      <circle cx="24" cy="24" r="5.5" stroke="#F4F4F5" strokeWidth="2.8" />
      <path
        d="M24 12.2V16M24 32V35.8M12.2 24H16M32 24H35.8M15.7 15.7L18.4 18.4M29.6 29.6L32.3 32.3M32.3 15.7L29.6 18.4M18.4 29.6L15.7 32.3"
        stroke="#E4E4E7"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <defs>
        <linearGradient id="setGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#D4D4D8" />
          <stop offset="1" stopColor="#52525B" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function YouTubeIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="#FFFFFF" />
      <rect x="6" y="12.5" width="36" height="23" rx="7.2" fill="url(#ytGrad)" />
      <path d="M21 19L30.5 24L21 29V19Z" fill="#FFFFFF" />
      <defs>
        <linearGradient id="ytGrad" x1="6" y1="12" x2="42" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF2626" />
          <stop offset="1" stopColor="#CC0000" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function PhoneIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="url(#phGrad)" />
      <path
        d="M17.2 12.6C16.2 12.6 14.2 13.7 13.4 15.1C12.3 17.1 12.7 21.3 15.8 26.2C18.9 31.1 24.4 35.1 28.8 35.8C31.1 36.2 33.4 34.7 34.5 33.1C35.2 32.1 35 30.8 34 30.1L29.6 27.1C28.8 26.5 27.6 26.7 27 27.5L25.8 29.1C23.5 28 20.6 25.2 19.3 22.8L21 21.5C21.8 20.9 22 19.7 21.5 18.8L18.9 13.9C18.5 13.1 17.9 12.6 17.2 12.6Z"
        fill="#FFFFFF"
      />
      <defs>
        <linearGradient id="phGrad" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4ADE80" />
          <stop offset="1" stopColor="#15803D" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function NotesIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="#FEFCE8" />
      <path d="M0 12C0 5.37 5.37 0 12 0H36C42.63 0 48 5.37 48 12V15H0V12Z" fill="url(#noteTop)" />
      <line x1="8" y1="22" x2="40" y2="22" stroke="#D4D4D8" strokeWidth="1.6" />
      <line x1="8" y1="29.5" x2="40" y2="29.5" stroke="#D4D4D8" strokeWidth="1.6" />
      <line x1="8" y1="37" x2="32" y2="37" stroke="#D4D4D8" strokeWidth="1.6" />
      <defs>
        <linearGradient id="noteTop" x1="0" y1="0" x2="48" y2="15" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FACC15" />
          <stop offset="1" stopColor="#EA580C" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function CalculatorIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="#18181B" />
      <rect x="8" y="8" width="32" height="9" rx="3" fill="#27272A" />
      <circle cx="13" cy="24" r="3.5" fill="#71717A" />
      <circle cx="24" cy="24" r="3.5" fill="#71717A" />
      <circle cx="35" cy="24" r="3.5" fill="#F97316" />
      <circle cx="13" cy="34.5" r="3.5" fill="#52525B" />
      <circle cx="24" cy="34.5" r="3.5" fill="#52525B" />
      <circle cx="35" cy="34.5" r="3.5" fill="#F97316" />
    </svg>
  );
}

function ClockIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="#09090B" />
      <circle cx="24" cy="24" r="16.5" fill="#FAFAFA" />
      <path d="M24 12V24L31.5 28" stroke="#18181B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 24L17 31" stroke="#F97316" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="24" cy="24" r="2.2" fill="#F97316" />
    </svg>
  );
}

function BrowserIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill="#FFFFFF" />
      <circle cx="24" cy="24" r="15.5" fill="#4285F4" />
      {/* Red top arc */}
      <path d="M24 8.5C30.4 8.5 35.9 12.4 38.2 18H24C20.7 18 18 20.7 18 24C18 25.1 18.3 26.1 18.8 27L11.2 13.8C14.1 10.5 18.8 8.5 24 8.5Z" fill="#EA4335" />
      {/* Yellow right-bottom arc */}
      <path d="M38.2 18C39.1 19.8 39.5 21.8 39.5 24C39.5 32.6 32.6 39.5 24 39.5L30.2 28.8C30.9 27.4 31.3 25.8 31.3 24C31.3 21.4 30 19.1 28 17.8L38.2 18Z" fill="#FBBC05" />
      {/* Green left-bottom arc */}
      <path d="M11.2 13.8L18.8 27C19.8 28.8 21.8 30 24 30C26.6 30 28.9 28.6 30.2 26.5L24 39.5C15.4 39.5 8.5 32.6 8.5 24C8.5 20.1 9.5 16.5 11.2 13.8Z" fill="#34A853" />
      {/* Center white ring & Google blue core */}
      <circle cx="24" cy="24" r="7.4" fill="#FFFFFF" />
      <circle cx="24" cy="24" r="5.6" fill="#4285F4" />
    </svg>
  );
}

const APP_LIST: {
  id: Exclude<DuoAppId, 'home'>;
  label: string;
  renderIcon: (size?: number) => React.ReactNode;
}[] = [
  { id: 'browser', label: 'Google', renderIcon: (s) => <BrowserIcon size={s} /> },
  { id: 'whatsapp', label: 'WhatsApp', renderIcon: (s) => <WhatsAppIcon size={s} /> },
  { id: 'youtube', label: 'YouTube', renderIcon: (s) => <YouTubeIcon size={s} /> },
  { id: 'instagram', label: 'Instagram', renderIcon: (s) => <InstagramIcon size={s} /> },
  { id: 'maps', label: 'Maps', renderIcon: (s) => <MapsIcon size={s} /> },
  { id: 'camera', label: 'Camera', renderIcon: (s) => <CameraIcon size={s} /> },
  { id: 'garage', label: 'Garage', renderIcon: (s) => <GarageIcon size={s} /> },
  { id: 'phone', label: 'Phone', renderIcon: (s) => <PhoneIcon size={s} /> },
  { id: 'missions', label: 'Missions', renderIcon: (s) => <MissionsIcon size={s} /> },
  { id: 'wallet', label: 'Wallet', renderIcon: (s) => <WalletIcon size={s} /> },
  { id: 'music', label: 'Music', renderIcon: (s) => <MusicIcon size={s} /> },
  { id: 'weather', label: 'Weather', renderIcon: (s) => <WeatherIcon size={s} /> },
  { id: 'notes', label: 'Notes', renderIcon: (s) => <NotesIcon size={s} /> },
  { id: 'calculator', label: 'Calculator', renderIcon: (s) => <CalculatorIcon size={s} /> },
  { id: 'clock', label: 'Clock', renderIcon: (s) => <ClockIcon size={s} /> },
  { id: 'settings', label: 'Settings', renderIcon: (s) => <SettingsIcon size={s} /> },
];

const DOCK_APP_IDS: Exclude<DuoAppId, 'home'>[] = ['browser', 'whatsapp', 'youtube', 'instagram'];

const SUMMON_FLEET = [
  'apex_mach10000',
  'apex_mach1000',
  'lamborghini_revuelto',
  'lamborghini_huracan',
  'rolls_royce_phantom',
  'ksrtc_bus',
  'commercial_airliner',
  'drift_skyline',
  'activa_scooter',
  'ducati_superbike',
  'royal_cruiser',
  'dirt_motocross',
  'gt3_track',
  'hyper_f1',
  'g_wagon_lux',
  'classic_roadster',
  'solaris_gt',
  'vipera_hyper',
  'baja_trophy',
  'sovereign_exec',
  'kodiak_suv',
  'coastal_van',
  'zephyr_r6',
  'phantom_v8',
  'metro_bus',
];

const PAINT_SWATCHES = [
  { name: 'Pearl Silver', hex: '#e2e8f0' },
  { name: 'Graphite', hex: '#27272a' },
  { name: 'Crimson', hex: '#dc2626' },
  { name: 'Midnight Blue', hex: '#1e3a8a' },
  { name: 'Racing Yellow', hex: '#facc15' },
  { name: 'British Green', hex: '#14532d' },
  { name: 'Sunset Orange', hex: '#ea580c' },
];

const MAP_LANDMARKS = [
  { label: 'Avengers Tower', x: 395, z: -490 },
  { label: 'Titan Battle Arena', x: 665, z: -255 },
  { label: 'Central Rail Station', x: -95, z: -248 },
  { label: 'Kochi Rail Station', x: 1180, z: -165 },
  { label: 'Yacht Marina', x: 224, z: 65 },
  { label: 'Solana Intl Airport', x: -20, z: 355 },
  { label: '10,000 KM/H Track', x: -2380, z: -8400 },
  { label: 'BJP Shop, Kerala', x: 1286, z: -70 },
  { label: 'Fort Kochi, Kerala', x: 1195, z: -48 },
  { label: 'Burj Khalifa', x: 220, z: -412 },
  { label: 'Pro Drift Arena', x: 840, z: -720 },
  { label: 'Downtown', x: 0, z: -20 },
];

/* ---------- Realistic Hands Holding the Foldable iPhone Duo ---------- */

function HoldingHandsBehind({ unfolded }: { unfolded: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-visible">
      {/* Right Hand Palm, Wrist & Rear Gripping Fingers (Always Present) */}
      <svg
        width="175"
        height="270"
        viewBox="0 0 175 270"
        fill="none"
        className="absolute -right-[46px] -bottom-[56px] drop-shadow-[0_18px_24px_rgba(0,0,0,0.62)] transition-transform duration-500"
        aria-hidden="true"
      >
        {/* Palm & Forearm descending into bottom-right */}
        <path
          d="M54 68 C78 52 126 56 146 92 C164 126 168 190 162 270 L46 270 C36 226 30 168 38 118 C42 94 46 76 54 68 Z"
          fill="url(#skinPalmR)"
        />
        {/* Subtle jacket cuff shadow at bottom edge */}
        <path d="M56 238 Q112 224 166 238 L168 270 L44 270 Z" fill="url(#cuffGrad)" />
        <defs>
          <linearGradient id="skinPalmR" x1="35" y1="60" x2="165" y2="250" gradientUnits="userSpaceOnUse">
            <stop stopColor="#E4B18F" />
            <stop offset="0.52" stopColor="#C98E6B" />
            <stop offset="1" stopColor="#9C6446" />
          </linearGradient>
          <linearGradient id="cuffGrad" x1="45" y1="230" x2="165" y2="270" gradientUnits="userSpaceOnUse">
            <stop stopColor="#27272A" />
            <stop offset="1" stopColor="#09090B" />
          </linearGradient>
        </defs>
      </svg>

      {/* Left-Edge Wrapped Fingertips when Folded (One-Handed Grip) */}
      <svg
        width="28"
        height="160"
        viewBox="0 0 28 160"
        fill="none"
        className={`absolute -left-[15px] bottom-[92px] transition-all duration-400 ${
          unfolded ? 'opacity-0 -translate-x-4 scale-90' : 'opacity-100 translate-x-0 scale-100'
        }`}
        aria-hidden="true"
      >
        <rect x="4" y="6" width="22" height="30" rx="11" fill="url(#fingerTipL)" />
        <rect x="2" y="42" width="24" height="32" rx="11.5" fill="url(#fingerTipL)" />
        <rect x="4" y="80" width="22" height="30" rx="11" fill="url(#fingerTipL)" />
        <rect x="7" y="116" width="19" height="26" rx="10" fill="url(#fingerTipL)" />
        <defs>
          <linearGradient id="fingerTipL" x1="2" y1="0" x2="26" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#B87D5B" />
            <stop offset="0.55" stopColor="#DFA987" />
            <stop offset="1" stopColor="#9E6647" />
          </linearGradient>
        </defs>
      </svg>

      {/* Left Hand Palm & Wrist (Slides in smoothly when Unfolded for Two-Handed Tablet Grip) */}
      <svg
        width="175"
        height="270"
        viewBox="0 0 175 270"
        fill="none"
        className={`absolute -left-[46px] -bottom-[56px] drop-shadow-[0_18px_24px_rgba(0,0,0,0.62)] transition-all duration-500 ${
          unfolded ? 'opacity-100 translate-x-0 translate-y-0' : 'opacity-0 -translate-x-10 translate-y-10'
        }`}
        aria-hidden="true"
      >
        <path
          d="M121 68 C97 52 49 56 29 92 C11 126 7 190 13 270 L129 270 C139 226 145 168 137 118 C133 94 129 76 121 68 Z"
          fill="url(#skinPalmL)"
        />
        <path d="M119 238 Q63 224 9 238 L7 270 L131 270 Z" fill="url(#cuffGradL)" />
        <defs>
          <linearGradient id="skinPalmL" x1="140" y1="60" x2="10" y2="250" gradientUnits="userSpaceOnUse">
            <stop stopColor="#E4B18F" />
            <stop offset="0.52" stopColor="#C98E6B" />
            <stop offset="1" stopColor="#9C6446" />
          </linearGradient>
          <linearGradient id="cuffGradL" x1="130" y1="230" x2="10" y2="270" gradientUnits="userSpaceOnUse">
            <stop stopColor="#27272A" />
            <stop offset="1" stopColor="#09090B" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

function HoldingThumbsFront({ unfolded }: { unfolded: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-visible">
      {/* Right Thumb naturally gripping the lower-right titanium rail (never blocks screen buttons) */}
      <svg
        width="68"
        height="112"
        viewBox="0 0 68 112"
        fill="none"
        className="absolute -right-[38px] bottom-[34px] drop-shadow-[-6px_6px_10px_rgba(0,0,0,0.45)] transition-transform duration-500"
        aria-hidden="true"
      >
        <path
          d="M28 10 C12 10 4 24 8 42 C11 58 18 78 24 102 C30 110 56 108 62 94 C66 70 62 38 54 22 C48 12 38 10 28 10 Z"
          fill="url(#thumbR)"
        />
        {/* Soft fingernail highlight */}
        <path
          d="M15 20 C14 14 21 12 27 14 C31 16 32 23 28 28 C23 30 16 27 15 20 Z"
          fill="#F5D3BE"
          fillOpacity="0.62"
        />
        {/* Subtle knuckle crease */}
        <path d="M22 50 Q34 47 44 52" stroke="#9C6446" strokeOpacity="0.4" strokeWidth="1.6" strokeLinecap="round" />
        <defs>
          <linearGradient id="thumbR" x1="6" y1="12" x2="62" y2="104" gradientUnits="userSpaceOnUse">
            <stop stopColor="#EBB897" />
            <stop offset="0.5" stopColor="#D19572" />
            <stop offset="1" stopColor="#A66B4C" />
          </linearGradient>
        </defs>
      </svg>

      {/* Left Thumb cradling the lower-left titanium rail when Unfolded */}
      <svg
        width="68"
        height="112"
        viewBox="0 0 68 112"
        fill="none"
        className={`absolute -left-[38px] bottom-[34px] drop-shadow-[6px_6px_10px_rgba(0,0,0,0.45)] transition-all duration-500 ${
          unfolded ? 'opacity-100 translate-x-0 scale-100' : 'opacity-0 -translate-x-8 scale-90'
        }`}
        aria-hidden="true"
      >
        <path
          d="M40 10 C56 10 64 24 60 42 C57 58 50 78 44 102 C38 110 12 108 6 94 C2 70 6 38 14 22 C20 12 30 10 40 10 Z"
          fill="url(#thumbL)"
        />
        <path
          d="M53 20 C54 14 47 12 41 14 C37 16 36 23 40 28 C45 30 52 27 53 20 Z"
          fill="#F5D3BE"
          fillOpacity="0.62"
        />
        <path d="M46 50 Q34 47 24 52" stroke="#9C6446" strokeOpacity="0.4" strokeWidth="1.6" strokeLinecap="round" />
        <defs>
          <linearGradient id="thumbL" x1="62" y1="12" x2="6" y2="104" gradientUnits="userSpaceOnUse">
            <stop stopColor="#EBB897" />
            <stop offset="0.5" stopColor="#D19572" />
            <stop offset="1" stopColor="#A66B4C" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

/* ---------- 1. WhatsApp Messenger App ---------- */

function DuoWhatsAppApp({
  chats,
  engine,
  onSendWhatsApp,
  onMarkChatRead,
}: {
  chats: WhatsAppChat[];
  engine: GameEngine;
  onSendWhatsApp: (chatId: string, text: string) => void;
  onMarkChatRead: (chatId: string) => void;
}) {
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activeChat = chats.find((c) => c.id === selectedChatId) || null;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeChat?.messages.length]);

  const handleOpenChat = (chat: WhatsAppChat) => {
    setSelectedChatId(chat.id);
    if (chat.unread > 0) onMarkChatRead(chat.id);
  };

  const handleSend = (text?: string) => {
    const content = (text ?? draft).trim();
    if (!content || !activeChat) return;
    onSendWhatsApp(activeChat.id, content);
    if (!text) setDraft('');
  };

  if (activeChat) {
    return (
      <div className="flex flex-col h-full rounded-xl overflow-hidden bg-[#0b141a] border border-white/10">
        {/* WhatsApp Chat Header */}
        <div className="px-2.5 py-2 bg-[#1f2c34] flex items-center gap-2 shrink-0 border-b border-white/5">
          <button
            type="button"
            onClick={() => setSelectedChatId(null)}
            className="text-zinc-300 hover:text-white"
            aria-label="Back to chats"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
            style={{ background: activeChat.avatarBg }}
          >
            {activeChat.initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">{activeChat.name}</div>
            <div className="text-[9px] text-emerald-400 truncate">online · {activeChat.role}</div>
          </div>
        </div>

        {/* Messages Thread */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-2.5 space-y-2">
          {activeChat.messages.map((m) => (
            <div key={m.id} className={`flex ${m.sender === 'me' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[84%] rounded-xl px-2.5 py-1.5 text-[11px] leading-snug shadow ${
                  m.sender === 'me'
                    ? 'bg-[#005c4b] text-zinc-50 rounded-tr-sm'
                    : 'bg-[#202c33] text-zinc-100 rounded-tl-sm'
                }`}
              >
                <div>{m.text}</div>
                {m.locationPin && (
                  <button
                    type="button"
                    onClick={() => engine.setWaypoint(m.locationPin!.x, m.locationPin!.z, m.locationPin!.label)}
                    className="mt-1.5 w-full rounded-lg bg-black/30 hover:bg-black/45 border border-emerald-400/35 px-2 py-1 flex items-center justify-between text-[10px] text-emerald-300"
                  >
                    <span className="flex items-center gap-1 truncate">
                      <Navigation className="w-3 h-3 shrink-0" />
                      {m.locationPin.label}
                    </span>
                    <span className="font-semibold ml-2 shrink-0">Pin GPS</span>
                  </button>
                )}
                <div className="mt-0.5 flex items-center justify-end gap-1 text-[8px] text-zinc-300/75 font-mono-tabular">
                  <span>{m.time}</span>
                  {m.sender === 'me' && <CheckCheck className="w-2.5 h-2.5 text-sky-400" />}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Replies */}
        <div className="px-2 pt-1.5 flex gap-1 overflow-x-auto shrink-0">
          {['On my way', 'Send location', 'Need a fast car'].map((qr) => (
            <button
              key={qr}
              type="button"
              onClick={() => handleSend(qr)}
              className="px-2 py-0.5 rounded-full bg-[#1f2c34] hover:bg-[#2a3942] text-[9px] text-zinc-200 whitespace-nowrap border border-white/8"
            >
              {qr}
            </button>
          ))}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-2 flex items-center gap-1.5 shrink-0"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Message..."
            className="flex-1 min-w-0 rounded-full bg-[#202c33] border border-white/10 px-3 py-1.5 text-[11px] text-white placeholder:text-zinc-400 focus:outline-none focus:border-emerald-500/60"
          />
          <button
            type="submit"
            aria-label="Send message"
            className="w-8 h-8 rounded-full bg-[#25D366] hover:bg-[#22c55e] text-zinc-950 flex items-center justify-center shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between px-0.5">
        <span className="text-xs font-bold text-[#25D366]">WhatsApp</span>
        <span className="text-[10px] text-zinc-400">{chats.length} Chats</span>
      </div>
      <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
        {chats.map((c) => {
          const last = c.messages[c.messages.length - 1];
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => handleOpenChat(c)}
              className="w-full rounded-xl bg-white/6 hover:bg-white/11 border border-white/8 p-2 flex items-center gap-2.5 text-left transition-colors"
            >
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 shadow"
                style={{ background: c.avatarBg }}
              >
                {c.initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-white truncate">{c.name}</span>
                  <span className="text-[9px] text-zinc-400 font-mono-tabular shrink-0">{last?.time}</span>
                </div>
                <div className="flex items-center justify-between gap-1 mt-0.5">
                  <span className="text-[10px] text-zinc-400 truncate">{last?.text}</span>
                  {c.unread > 0 && (
                    <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#25D366] text-zinc-950 text-[9px] font-bold flex items-center justify-center shrink-0">
                      {c.unread}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- 2. Instagram App (Stories + Feed + Reels + Photo Publishing) ---------- */

const INSTAGRAM_STORIES = [
  {
    id: 'st_rico',
    handle: 'rico_apex',
    name: 'Rico Alvarez',
    location: 'North Canyon Expressway',
    caption: 'Endless Nitro dyno run on the R34 Midnight GTR past the wind turbines.',
    gradient: 'linear-gradient(155deg, #1e3a8a 0%, #7c2d12 58%, #09090b 100%)',
    ringColor: '#f97316',
    time: '8m',
  },
  {
    id: 'st_cay',
    handle: 'emerald_cay',
    name: 'Emerald Cay Club',
    location: 'Emerald Cay Offshore Island',
    caption: 'Causeway bridge is open! Valkyrie GT3 RS & Monza V12 parked by the beach villas.',
    gradient: 'linear-gradient(155deg, #065f46 0%, #0284c7 55%, #0f172a 100%)',
    ringColor: '#10b981',
    time: '24m',
  },
  {
    id: 'st_motors',
    handle: 'solana_motors',
    name: 'Solana Motors',
    location: 'Oceanfront Bistro',
    caption: 'New Activa 6G Scooter & Corsa V4 Superbike just dropped in the Garage app.',
    gradient: 'linear-gradient(155deg, #be123c 0%, #d97706 58%, #18181b 100%)',
    ringColor: '#ec4899',
    time: '1h',
  },
  {
    id: 'st_elena',
    handle: 'elena_realty',
    name: 'Elena Vance',
    location: 'Golden Coast Beach',
    caption: 'Sailboats catching golden-hour swells off the boardwalk today.',
    gradient: 'linear-gradient(155deg, #0369a1 0%, #b45309 62%, #1e1b4b 100%)',
    ringColor: '#38bdf8',
    time: '2h',
  },
];

interface InstagramReelItem {
  id: string;
  videoId: string;
  handle: string;
  avatarColor: string;
  caption: string;
  audioTrack: string;
  likes: number;
  commentsCount: number;
  location: string;
}

const INSTAGRAM_REELS: InstagramReelItem[] = [
  {
    id: 'reel_1',
    videoId: 'LXb3EKWsInQ',
    handle: '@goldencoast_surf',
    avatarColor: '#0284c7',
    caption: 'Crystal Pacific waves rolling into Golden Coast Beach in 4K 60fps. #SolanaBay #BeachVibes',
    audioTrack: 'Original Audio · Coastal Surf Club',
    likes: 18420,
    commentsCount: 412,
    location: 'Golden Coast Beach',
  },
  {
    id: 'reel_2',
    videoId: '4xDzrJKXOOY',
    handle: '@midnight_hypercars',
    avatarColor: '#7c3aed',
    caption: 'Full-throttle night cruise across North Canyon Expressway. Endless nitro active.',
    audioTrack: 'Synthwave Cruise · Solana FM',
    likes: 26890,
    commentsCount: 734,
    location: 'North Canyon Expressway',
  },
  {
    id: 'reel_3',
    videoId: 'jfKfPfyJRdk',
    handle: '@sunset_rooftops',
    avatarColor: '#ea580c',
    caption: 'Chilling with the crew on Emerald Cay after a clean downtown run.',
    audioTrack: 'Lofi Sunset Beats · Lofi Girl',
    likes: 14210,
    commentsCount: 289,
    location: 'Emerald Cay Island',
  },
  {
    id: 'reel_4',
    videoId: 'BHACKCNDMW8',
    handle: '@pinecrest_riders',
    avatarColor: '#15803d',
    caption: 'Taking the Motocross 450 & Activa 6G up the Pinecrest Forest ridge trails.',
    audioTrack: 'Alpine Wind · Trail Sessions',
    likes: 9840,
    commentsCount: 195,
    location: 'Pinecrest Coastal Forest',
  },
  {
    id: 'reel_5',
    videoId: 'aqz-KE-bpKQ',
    handle: '@solana_cinema',
    avatarColor: '#db2777',
    caption: 'Short film highlight reel captured in 60fps across Solana Bay.',
    audioTrack: 'Studio Master · Solana Cinema',
    likes: 21540,
    commentsCount: 518,
    location: 'Downtown Film Row',
  },
  {
    id: 'reel_6',
    videoId: 'dQw4w9WgXcQ',
    handle: '@club_mirage_live',
    avatarColor: '#e11d48',
    caption: 'Club Mirage Friday night throwbacks — dance floor packed till sunrise!',
    audioTrack: 'Classic Club Anthem · DJ Mirage',
    likes: 54900,
    commentsCount: 1940,
    location: 'Club Mirage',
  },
];

function DuoInstagramApp({
  hud,
  photos,
  posts,
  onAddPost,
  onToggleLikePost,
  onAddCommentPost,
}: {
  hud: HUDSnapshot;
  photos: PhonePhoto[];
  posts: SolanaGramPost[];
  onAddPost: (post: SolanaGramPost) => void;
  onToggleLikePost: (id: string) => void;
  onAddCommentPost: (id: string, text: string) => void;
}) {
  const [composing, setComposing] = useState(false);
  const [tab, setTab] = useState<'feed' | 'reels'>('feed');
  const [activeStoryIdx, setActiveStoryIdx] = useState<number | null>(null);
  const [activeReelIdx, setActiveReelIdx] = useState(0);
  const [likedReels, setLikedReels] = useState<string[]>([]);
  const [followedHandles, setFollowedHandles] = useState<string[]>(['@goldencoast_surf']);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string>(photos[0]?.id || '');
  const [caption, setCaption] = useState('');
  const [commentTarget, setCommentTarget] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  // Always guarantee visible feed posts even if local storage returned an empty array
  const safePosts = posts && posts.length > 0 ? posts : INITIAL_DUO_GRAM_POSTS;

  const handlePublish = () => {
    const picked = photos.find((p) => p.id === selectedPhotoId) || photos[0];
    onAddPost({
      id: `ig_${Date.now()}`,
      handle: '@you_solana',
      displayName: 'You',
      avatarColor: '#e11d48',
      district: picked?.district || hud.districtName,
      caption: caption.trim() || `Cruising through ${hud.districtName} right now.`,
      imageDataUrl: picked?.dataUrl || 'https://i.ytimg.com/vi/LXb3EKWsInQ/hqdefault.jpg',
      cardGradient: picked ? undefined : 'linear-gradient(135deg, #be123c 0%, #f59e0b 55%, #1e293b 100%)',
      likes: 1,
      liked: true,
      comments: [],
      timestamp: 'Just now',
    });
    setCaption('');
    setComposing(false);
    setTab('feed');
  };

  if (activeStoryIdx !== null) {
    const story = INSTAGRAM_STORIES[activeStoryIdx];
    return (
      <div
        className="flex flex-col h-full min-h-0 rounded-xl overflow-hidden border border-white/15 p-3 justify-between relative"
        style={{ background: story.gradient }}
      >
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-1">
            {INSTAGRAM_STORIES.map((s, idx) => (
              <div key={s.id} className="h-0.5 rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full bg-white transition-all"
                  style={{ width: idx <= activeStoryIdx ? '100%' : '0%' }}
                />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-6 h-6 rounded-full border border-white/40 flex items-center justify-center text-[9px] font-bold text-white"
                style={{ backgroundColor: story.ringColor }}
              >
                {story.name.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-white truncate">
                  @{story.handle} <span className="font-normal text-white/70">{story.time}</span>
                </div>
                <div className="text-[9px] text-white/75 truncate">{story.location}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveStoryIdx(null)}
              className="w-6 h-6 rounded-full bg-black/40 text-white flex items-center justify-center"
              aria-label="Close story"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-medium text-white leading-relaxed drop-shadow">{story.caption}</p>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setActiveStoryIdx((idx) => (idx !== null && idx > 0 ? idx - 1 : INSTAGRAM_STORIES.length - 1))
              }
              className="px-2.5 py-1 rounded-lg bg-black/40 hover:bg-black/60 text-[10px] text-white"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveStoryIdx((idx) => (idx !== null && idx < INSTAGRAM_STORIES.length - 1 ? idx + 1 : null))
              }
              className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-[10px] font-semibold text-white"
            >
              {activeStoryIdx < INSTAGRAM_STORIES.length - 1 ? 'Next Story' : 'Done'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (composing) {
    return (
      <div className="flex flex-col h-full min-h-0 gap-2">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => setComposing(false)} className="text-xs text-zinc-300 hover:text-white">
            Cancel
          </button>
          <span className="text-xs font-semibold text-white">New Post</span>
          <button
            type="button"
            onClick={handlePublish}
            className="text-xs font-bold text-pink-400 hover:text-pink-300"
          >
            Share
          </button>
        </div>

        {photos.length > 0 ? (
          <div className="grid grid-cols-3 gap-1.5 max-h-28 overflow-y-auto">
            {photos.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPhotoId(p.id)}
                className={`rounded-lg overflow-hidden border-2 ${
                  (selectedPhotoId || photos[0].id) === p.id ? 'border-pink-500' : 'border-transparent'
                }`}
              >
                <img src={p.dataUrl} alt={p.district} className="w-full h-16 object-cover block" />
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-white/6 border border-white/10 p-3 text-[10px] text-zinc-300 text-center">
            Snap a photo in Camera to attach it, or publish a live street post right now.
          </div>
        )}

        <textarea
          rows={3}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder={`Write a caption from ${hud.districtName}...`}
          className="w-full rounded-xl bg-white/7 border border-white/12 p-2.5 text-xs text-white placeholder:text-zinc-400 focus:outline-none focus:border-pink-400/60 resize-none"
        />
      </div>
    );
  }

  const currentReel = INSTAGRAM_REELS[activeReelIdx];
  const reelLiked = likedReels.includes(currentReel.id);
  const reelSaved = savedIds.includes(currentReel.id);
  const isFollowingReel = followedHandles.includes(currentReel.handle);

  return (
    <div className="flex flex-col h-full min-h-0 gap-2">
      {/* Top Instagram Header Bar */}
      <div className="flex items-center justify-between px-0.5 shrink-0">
        <span className="text-xs font-bold bg-gradient-to-r from-amber-300 via-pink-400 to-purple-400 bg-clip-text text-transparent">
          Instagram
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('reels')}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[9.5px] font-semibold ${
              tab === 'reels' ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white' : 'bg-white/10 text-zinc-300'
            }`}
          >
            <Film className="w-2.5 h-2.5" />
            <span>Reels</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('feed')}
            className={`px-2 py-0.5 rounded-md text-[9.5px] font-semibold ${
              tab === 'feed' ? 'bg-pink-500 text-white' : 'bg-white/10 text-zinc-300'
            }`}
          >
            Feed
          </button>
          <button
            type="button"
            onClick={() => setComposing(true)}
            className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/18 text-[9.5px] font-medium text-white"
          >
            <PlusSquare className="w-3 h-3 text-pink-400" />
            <span>Post</span>
          </button>
        </div>
      </div>

      {tab === 'reels' ? (
        /* REAL PLAYABLE INSTAGRAM REELS STAGE */
        <div className="flex-1 min-h-0 flex flex-col gap-1.5">
          <div className="relative flex-1 min-h-[210px] rounded-xl overflow-hidden bg-black border border-white/15">
            <iframe
              key={currentReel.videoId}
              src={`https://www.youtube.com/embed/${currentReel.videoId}?rel=0&modestbranding=1&playsinline=1`}
              title={currentReel.caption}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />

            {/* Top Reels Indicator + Up/Down Switchers */}
            <div className="pointer-events-none absolute top-2 left-2 right-2 flex items-center justify-between">
              <span className="px-2 py-0.5 rounded-full bg-black/80 text-[9px] font-bold text-white flex items-center gap-1">
                <Film className="w-2.5 h-2.5 text-pink-400" />
                <span>
                  Reel {activeReelIdx + 1}/{INSTAGRAM_REELS.length}
                </span>
              </span>
              <div className="pointer-events-auto flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveReelIdx((i) => (i - 1 + INSTAGRAM_REELS.length) % INSTAGRAM_REELS.length)}
                  className="w-6 h-6 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center border border-white/20"
                  aria-label="Previous Reel"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveReelIdx((i) => (i + 1) % INSTAGRAM_REELS.length)}
                  className="w-6 h-6 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center border border-white/20"
                  aria-label="Next Reel"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Right Engagement Action Rail */}
            <div className="absolute right-1.5 bottom-2 flex flex-col items-center gap-2 z-10">
              <button
                type="button"
                onClick={() =>
                  setLikedReels((prev) =>
                    prev.includes(currentReel.id)
                      ? prev.filter((id) => id !== currentReel.id)
                      : [...prev, currentReel.id]
                  )
                }
                className="flex flex-col items-center bg-black/55 rounded-lg px-1.5 py-1 text-white"
              >
                <Heart className={`w-3.5 h-3.5 ${reelLiked ? 'fill-rose-500 text-rose-500' : 'text-white'}`} />
                <span className="text-[8px] font-mono-tabular mt-0.5">
                  {((currentReel.likes + (reelLiked ? 1 : 0)) / 1000).toFixed(1)}k
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setSavedIds((prev) =>
                    prev.includes(currentReel.id)
                      ? prev.filter((id) => id !== currentReel.id)
                      : [...prev, currentReel.id]
                  )
                }
                className="flex flex-col items-center bg-black/55 rounded-lg px-1.5 py-1 text-white"
                aria-label="Save reel"
              >
                <Bookmark className={`w-3.5 h-3.5 ${reelSaved ? 'fill-amber-400 text-amber-400' : 'text-white'}`} />
              </button>
            </div>
          </div>

          {/* Creator Info, Caption & Audio Ticker */}
          <div className="rounded-xl bg-white/7 border border-white/10 p-2 space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-5 h-5 rounded-full shrink-0 border border-white/30 flex items-center justify-center text-[8px] font-bold text-white"
                  style={{ backgroundColor: currentReel.avatarColor }}
                >
                  {currentReel.handle.slice(1, 3).toUpperCase()}
                </span>
                <span className="text-[10px] font-bold text-white truncate">{currentReel.handle}</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFollowedHandles((prev) =>
                    prev.includes(currentReel.handle)
                      ? prev.filter((h) => h !== currentReel.handle)
                      : [...prev, currentReel.handle]
                  )
                }
                className={`px-2 py-0.5 rounded-md text-[8.5px] font-semibold shrink-0 ${
                  isFollowingReel ? 'bg-white/15 text-zinc-200' : 'bg-pink-500 text-white'
                }`}
              >
                {isFollowingReel ? 'Following' : 'Follow'}
              </button>
            </div>
            <p className="text-[9.5px] text-zinc-200 leading-snug line-clamp-2">{currentReel.caption}</p>
            <div className="flex items-center gap-1 text-[8.5px] text-zinc-400 truncate">
              <Music2 className="w-2.5 h-2.5 text-pink-400 shrink-0" />
              <span className="truncate">{currentReel.audioTrack}</span>
            </div>
          </div>

          {/* Quick Reel Thumbnail Selector Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 shrink-0">
            {INSTAGRAM_REELS.map((reel, idx) => (
              <button
                key={reel.id}
                type="button"
                onClick={() => setActiveReelIdx(idx)}
                className={`relative w-14 h-9 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                  idx === activeReelIdx ? 'border-pink-500 scale-[1.03]' : 'border-white/15 opacity-75 hover:opacity-100'
                }`}
              >
                <img
                  src={`https://i.ytimg.com/vi/${reel.videoId}/hqdefault.jpg`}
                  alt={reel.handle}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                  <Play className="w-3 h-3 text-white fill-white" />
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* PHOTO FEED + STORIES */
        <>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 shrink-0">
            {INSTAGRAM_STORIES.map((st, idx) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setActiveStoryIdx(idx)}
                className="flex flex-col items-center gap-0.5 shrink-0 group"
              >
                <div className="p-[2px] rounded-full bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 group-hover:scale-105 transition-transform">
                  <div
                    className="w-9 h-9 rounded-full border-2 border-zinc-950 flex items-center justify-center text-[10px] font-bold text-white"
                    style={{ backgroundColor: st.ringColor }}
                  >
                    {st.name.slice(0, 2).toUpperCase()}
                  </div>
                </div>
                <span className="text-[8.5px] text-zinc-300 truncate max-w-[48px]">{st.handle.split('_')[0]}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-0.5">
            {safePosts.map((post) => {
              const isSaved = savedIds.includes(post.id);
              return (
                <div key={post.id} className="rounded-xl overflow-hidden bg-white/6 border border-white/10">
                  <div className="px-2.5 py-1.5 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-5 h-5 rounded-full shrink-0 border border-white/25"
                        style={{ backgroundColor: post.avatarColor }}
                      />
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-white truncate">{post.handle}</div>
                        <div className="text-[8px] text-zinc-400 truncate">{post.district}</div>
                      </div>
                    </div>
                    <span className="text-[9px] text-zinc-400 shrink-0">{post.timestamp}</span>
                  </div>

                  {post.imageDataUrl ? (
                    <img
                      src={post.imageDataUrl}
                      alt={post.caption}
                      className="w-full h-32 object-cover block bg-zinc-900"
                    />
                  ) : (
                    <div
                      className="w-full h-28 px-3 flex items-end justify-between pb-2 text-[11px] font-semibold text-white/95"
                      style={{ background: post.cardGradient || 'linear-gradient(135deg, #1e293b, #0f172a)' }}
                    >
                      <span>{post.district}</span>
                    </div>
                  )}

                  <div className="p-2 space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onToggleLikePost(post.id)}
                          className="flex items-center gap-1 text-[10px] text-zinc-200 hover:text-white"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${post.liked ? 'fill-rose-500 text-rose-500' : 'text-zinc-300'}`}
                          />
                          <span className="font-mono-tabular">{post.likes.toLocaleString()}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCommentTarget(commentTarget === post.id ? null : post.id)}
                          className="flex items-center gap-1 text-[10px] text-zinc-300 hover:text-white"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{post.comments.length}</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSavedIds((prev) =>
                            prev.includes(post.id) ? prev.filter((id) => id !== post.id) : [...prev, post.id]
                          )
                        }
                        className="text-zinc-300 hover:text-white"
                        aria-label="Save post"
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                    </div>
                    <p className="text-[10px] text-zinc-200 leading-snug">
                      <span className="font-semibold text-white mr-1">{post.handle}</span>
                      {post.caption}
                    </p>

                    {post.comments.slice(-2).map((c) => (
                      <div key={c.id} className="text-[9px] text-zinc-400">
                        <span className="text-zinc-200 font-medium mr-1">{c.handle}</span>
                        {c.text}
                      </div>
                    ))}

                    {commentTarget === post.id && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!commentDraft.trim()) return;
                          onAddCommentPost(post.id, commentDraft.trim());
                          setCommentDraft('');
                        }}
                        className="flex items-center gap-1 pt-1"
                      >
                        <input
                          type="text"
                          value={commentDraft}
                          onChange={(e) => setCommentDraft(e.target.value)}
                          placeholder="Add a comment..."
                          className="flex-1 min-w-0 rounded-md bg-black/40 border border-white/10 px-2 py-1 text-[10px] text-white focus:outline-none"
                        />
                        <button type="submit" className="text-[10px] font-semibold text-pink-400 px-1.5">
                          Post
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- 3. Interactive Live GPS Canvas Map ---------- */

function DuoMapsApp({
  hud,
  engine,
  compact,
}: {
  hud: HUDSnapshot;
  engine: GameEngine;
  compact?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const toCanvas = (wx: number, wz: number) => ({
      cx: ((wx + MAP_HALF) / (MAP_HALF * 2)) * w,
      cy: ((wz + MAP_HALF) / (MAP_HALF * 2)) * h,
    });

    ctx.fillStyle = '#14171c';
    ctx.fillRect(0, 0, w, h);

    const beachStart = toCanvas(185, 0).cx;
    const oceanStart = toCanvas(215, 0).cx;
    ctx.fillStyle = '#2d2922';
    ctx.fillRect(beachStart, 0, oceanStart - beachStart, h);
    ctx.fillStyle = '#122638';
    ctx.fillRect(oceanStart, 0, w - oceanStart, h);

    // Emerald Cay Offshore Island + Causeway Bridge
    const cayTL = toCanvas(296, -140);
    const cayBR = toCanvas(500, 230);
    ctx.fillStyle = '#243a2c';
    ctx.fillRect(cayTL.cx, cayTL.cy, cayBR.cx - cayTL.cx, cayBR.cy - cayTL.cy);
    const brL = toCanvas(186, 24);
    const brR = toCanvas(320, 24);
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(brL.cx, brL.cy);
    ctx.lineTo(brR.cx, brR.cy);
    ctx.stroke();

    const forestEnd = toCanvas(-250, 0).cx;
    ctx.fillStyle = '#18241c';
    ctx.fillRect(0, 0, forestEnd, h);

    // North Canyon Expressway roads
    ctx.strokeStyle = '#3f4752';
    ctx.lineWidth = 3;
    for (const ex of [-160, 0]) {
      const a = toCanvas(ex, -540);
      const b = toCanvas(ex, -240);
      ctx.beginPath();
      ctx.moveTo(a.cx, a.cy);
      ctx.lineTo(b.cx, b.cy);
      ctx.stroke();
    }

    const p1 = toCanvas(-36, -36);
    const p2 = toCanvas(36, 36);
    ctx.fillStyle = '#1f3023';
    ctx.fillRect(p1.cx, p1.cy, p2.cx - p1.cx, p2.cy - p1.cy);

    ctx.strokeStyle = '#333942';
    ctx.lineWidth = 2.6;
    for (const rx of ROAD_X) {
      const a = toCanvas(rx, -250);
      const b = toCanvas(rx, 260);
      ctx.beginPath();
      ctx.moveTo(a.cx, a.cy);
      ctx.lineTo(b.cx, b.cy);
      ctx.stroke();
    }
    for (const rz of ROAD_Z) {
      const a = toCanvas(-250, rz);
      const b = toCanvas(170, rz);
      ctx.beginPath();
      ctx.moveTo(a.cx, a.cy);
      ctx.lineTo(b.cx, b.cy);
      ctx.stroke();
    }

    for (const v of engine.vehicles.vehicles) {
      const pt = toCanvas(v.x, v.z);
      ctx.fillStyle = v.isPolice ? '#60a5fa' : '#94a3b8';
      ctx.fillRect(pt.cx - 1.5, pt.cy - 1.5, 3, 3);
    }

    const mObj = engine.missions.getCurrentObjective();
    if (mObj) {
      const mp = toCanvas(mObj.targetX, mObj.targetZ);
      ctx.beginPath();
      ctx.arc(mp.cx, mp.cy, 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mp.cx, mp.cy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
    }

    const playerPt = toCanvas(hud.playerX, hud.playerZ);
    if (hud.customWaypoint) {
      const wp = toCanvas(hud.customWaypoint.x, hud.customWaypoint.z);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(playerPt.cx, playerPt.cy);
      ctx.lineTo(wp.cx, wp.cy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(wp.cx, wp.cy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(wp.cx, wp.cy, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
    }

    const heading = -hud.cameraYaw - Math.PI / 2;
    ctx.save();
    ctx.translate(playerPt.cx, playerPt.cy);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 14, -0.42, 0.42);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(playerPt.cx, playerPt.cy, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [engine, hud.playerX, hud.playerZ, hud.cameraYaw, hud.customWaypoint, hud.activeMission]);

  const handleMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const wx = Math.round(nx * MAP_HALF * 2 - MAP_HALF);
    const wz = Math.round(ny * MAP_HALF * 2 - MAP_HALF);
    const dist = engine.world.getDistrictAt(wx, wz);
    engine.setWaypoint(wx, wz, dist.name);
  };

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-white">Solana Bay GPS</div>
          <div className="text-[10px] text-zinc-400">{hud.districtName} · Tap map to pin</div>
        </div>
        {hud.customWaypoint && (
          <button
            type="button"
            onClick={() => engine.clearWaypoint()}
            className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/18 text-[10px] text-zinc-200 border border-white/10"
          >
            Clear
          </button>
        )}
      </div>

      <div className="relative flex-1 min-h-[150px] rounded-xl overflow-hidden border border-white/12 bg-zinc-950">
        <canvas
          ref={canvasRef}
          width={320}
          height={320}
          onClick={handleMapClick}
          className="w-full h-full object-cover cursor-crosshair block"
        />
        <div className="pointer-events-none absolute top-2 left-2 rounded-md bg-zinc-950/92 px-2 py-0.5 text-[9px] font-mono-tabular text-zinc-300 border border-white/10">
          {Math.round(hud.playerX)}, {Math.round(hud.playerZ)}
        </div>
        {hud.customWaypoint && (
          <div className="absolute bottom-2 left-2 right-2 rounded-lg bg-zinc-950/94 px-2.5 py-1.5 border border-sky-400/35 flex items-center justify-between gap-2 text-[10px]">
            <span className="text-sky-300 font-medium truncate flex items-center gap-1 min-w-0">
              <Navigation className="w-3 h-3 shrink-0" />
              <span className="truncate">{hud.customWaypoint.label}</span>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono-tabular text-zinc-300">
                {Math.round(Math.hypot(hud.playerX - hud.customWaypoint.x, hud.playerZ - hud.customWaypoint.z))}m
              </span>
              <button
                type="button"
                onClick={() =>
                  engine.startAutoDriveToWaypoint(
                    hud.customWaypoint!.x,
                    hud.customWaypoint!.z,
                    hud.customWaypoint!.label
                  )
                }
                className="px-1.5 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-[9px] uppercase tracking-wider"
              >
                Hyper-Drive
              </button>
            </div>
          </div>
        )}
      </div>

      {!compact && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-1">
            {MAP_LANDMARKS.map((lm) => (
              <button
                key={lm.label}
                type="button"
                onClick={() => engine.setWaypoint(lm.x, lm.z, lm.label)}
                className="px-2 py-1 rounded-md bg-white/7 hover:bg-white/14 text-[10px] text-zinc-200 border border-white/10 transition-colors"
              >
                {lm.label}
              </button>
            ))}
          </div>
          <div className="rounded-lg bg-cyan-950/50 border border-cyan-400/30 p-1.5 space-y-1">
            <div className="flex items-center justify-between text-[9px] text-cyan-200 font-semibold uppercase tracking-wider">
              <span className="flex items-center gap-1">
                <Car className="w-3 h-3 text-cyan-400" />
                Solana Ride-Share Fast Travel
              </span>
              <span className="font-mono-tabular text-amber-300">$120 / ride</span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {MAP_LANDMARKS.slice(0, 9).map((lm) => (
                <button
                  key={`ride_${lm.label}`}
                  type="button"
                  onClick={() => engine.bookRideShare(lm.x, lm.z, lm.label, 120)}
                  className="px-1.5 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/30 text-[9px] font-medium text-cyan-100 truncate"
                >
                  {lm.label.split(',')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- 4. Dual Fusion Camera App ---------- */

function DuoCameraApp({
  engine,
  hud,
  photos,
  onAddPhoto,
  onDeletePhoto,
}: {
  engine: GameEngine;
  hud: HUDSnapshot;
  photos: PhonePhoto[];
  onAddPhoto: (photo: PhonePhoto) => void;
  onDeletePhoto: (id: string) => void;
}) {
  const [lens, setLens] = useState<'rear' | 'selfie'>('rear');
  const [zoom, setZoom] = useState<0.5 | 1 | 2>(1);
  const [filter, setFilter] = useState<PhotoFilterId>('natural');
  const [showGallery, setShowGallery] = useState(false);
  const [flash, setFlash] = useState(false);
  const viewfinderRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    engine.setPhoneCameraMode(lens, zoom);
    return () => {
      engine.setPhoneCameraMode('off', 1);
    };
  }, [engine, lens, zoom]);

  const drawFilterOverlay = (ctx: CanvasRenderingContext2D, dw: number, dh: number, activeFilter: PhotoFilterId) => {
    if (activeFilter === 'neon_shades') {
      // Silly futuristic Vice City neon shutter shades centered in frame
      ctx.save();
      const cx = dw * 0.5;
      const cy = dh * 0.42;
      ctx.strokeStyle = '#ff2a85';
      ctx.fillStyle = 'rgba(0, 229, 255, 0.42)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(cx - 72, cy - 16, 62, 30, 8);
      ctx.roundRect(cx + 10, cy - 16, 62, 30, 8);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 4);
      ctx.lineTo(cx + 10, cy - 4);
      ctx.stroke();
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 2;
      for (let i = -10; i <= 10; i += 6) {
        ctx.beginPath();
        ctx.moveTo(cx - 68, cy + i);
        ctx.lineTo(cx - 14, cy + i);
        ctx.moveTo(cx + 14, cy + i);
        ctx.lineTo(cx + 68, cy + i);
        ctx.stroke();
      }
      ctx.restore();
    } else if (activeFilter === 'crown') {
      ctx.save();
      const cx = dw * 0.5;
      const cy = dh * 0.24;
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 46, cy + 20);
      ctx.lineTo(cx - 52, cy - 18);
      ctx.lineTo(cx - 20, cy + 2);
      ctx.lineTo(cx, cy - 28);
      ctx.lineTo(cx + 20, cy + 2);
      ctx.lineTo(cx + 52, cy - 18);
      ctx.lineTo(cx + 46, cy + 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (activeFilter === 'vice_vhs') {
      ctx.save();
      ctx.fillStyle = 'rgba(236, 72, 153, 0.12)';
      ctx.fillRect(0, 0, dw, dh);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      for (let y = 0; y < dh; y += 4) {
        ctx.fillRect(0, y, dw, 1.5);
      }
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = '#22d3ee';
      ctx.fillText(`REC ● VICE CAM 1986  ${hud.timeFormatted}`, 12, dh - 14);
      ctx.restore();
    } else if (activeFilter === 'comic') {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, dw - 8, dh - 8);
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(dw - 96, 14, 82, 28, 6);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 14px sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.fillText('SOLANA!', dw - 88, 33);
      ctx.restore();
    }
  };

  useEffect(() => {
    if (showGallery) return;
    let raf = 0;
    const draw = () => {
      const dst = viewfinderRef.current;
      const src = engine.renderer.domElement;
      if (dst && src && src.width > 0 && src.height > 0) {
        const ctx = dst.getContext('2d');
        if (ctx) {
          const dw = dst.width;
          const dh = dst.height;
          const srcAspect = src.width / src.height;
          const dstAspect = dw / dh;
          let sx = 0;
          let sy = 0;
          let sw = src.width;
          let sh = src.height;
          if (srcAspect > dstAspect) {
            sw = src.height * dstAspect;
            sx = (src.width - sw) * 0.5;
          } else {
            sh = src.width / dstAspect;
            sy = (src.height - sh) * 0.5;
          }
          ctx.drawImage(src, sx, sy, sw, sh, 0, 0, dw, dh);
          drawFilterOverlay(ctx, dw, dh, filter);
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engine, showGallery, filter, hud.timeFormatted]);

  const filterCss =
    filter === 'golden'
      ? 'sepia(0.18) saturate(1.18) contrast(1.04)'
      : filter === 'cinema'
      ? 'contrast(1.12) saturate(0.88)'
      : filter === 'noir'
      ? 'grayscale(1) contrast(1.14)'
      : filter === 'vice_vhs'
      ? 'saturate(1.38) contrast(1.08) hue-rotate(-8deg)'
      : filter === 'comic'
      ? 'saturate(1.45) contrast(1.22)'
      : 'none';

  const handleCapture = () => {
    let dataUrl = engine.capturePhotoDataUrl();
    const vf = viewfinderRef.current;
    if (vf && (filter === 'neon_shades' || filter === 'crown' || filter === 'vice_vhs' || filter === 'comic')) {
      dataUrl = vf.toDataURL('image/jpeg', 0.9);
    }
    setFlash(true);
    window.setTimeout(() => setFlash(false), 140);
    onAddPhoto({
      id: `photo_${Date.now()}`,
      dataUrl,
      district: hud.districtName,
      timestamp: hud.timeFormatted,
      mode: lens,
      filter,
    });
  };

  if (showGallery) {
    return (
      <div className="flex flex-col h-full gap-2">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowGallery(false)}
            className="flex items-center gap-1 text-xs text-zinc-200 hover:text-white"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Camera</span>
          </button>
          <span className="text-[11px] text-zinc-400 font-mono-tabular">{photos.length} Photos</span>
        </div>

        {photos.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center text-zinc-400 text-xs px-4">
            <FolderOpen className="w-6 h-6 mb-2 text-zinc-500" />
            <span>No captures yet. Press the shutter in Dual Fusion Camera.</span>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-2 pr-0.5">
            {photos.map((p) => (
              <div key={p.id} className="relative rounded-lg overflow-hidden border border-white/10 bg-zinc-900">
                <img src={p.dataUrl} alt={p.district} className="w-full h-24 object-cover block" />
                <div className="px-1.5 py-1 bg-zinc-950/90 flex items-center justify-between text-[9px] text-zinc-300">
                  <span className="truncate">{p.district}</span>
                  <button
                    type="button"
                    onClick={() => onDeletePhoto(p.id)}
                    aria-label="Delete photo"
                    className="text-zinc-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const filterList: { id: PhotoFilterId; label: string }[] = [
    { id: 'natural', label: 'Raw' },
    { id: 'neon_shades', label: 'Shades' },
    { id: 'crown', label: 'Crown' },
    { id: 'vice_vhs', label: 'VHS' },
    { id: 'comic', label: 'Comic' },
    { id: 'golden', label: 'Gold' },
    { id: 'noir', label: 'Noir' },
  ];

  return (
    <div className="flex flex-col h-full gap-1.5">
      <div className="flex items-center justify-between text-[10px] text-zinc-300">
        <span className="font-semibold tracking-wide uppercase">
          {lens === 'selfie' ? 'Selfie AR' : 'Dual Fusion'}
        </span>
        <div className="flex items-center gap-1 overflow-x-auto max-w-[195px]">
          {filterList.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-1.5 py-0.5 rounded text-[9px] shrink-0 transition-colors ${
                filter === f.id ? 'bg-amber-400 text-zinc-950 font-semibold' : 'bg-white/8 text-zinc-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative flex-1 min-h-[155px] rounded-xl overflow-hidden border border-white/15 bg-black">
        <canvas
          ref={viewfinderRef}
          width={360}
          height={260}
          style={{ filter: filterCss }}
          className="w-full h-full object-cover block"
        />
        <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="border border-white/10" />
          ))}
        </div>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Crosshair className="w-5 h-5 text-amber-300/75" />
        </div>
        {flash && <div className="pointer-events-none absolute inset-0 bg-white/85" />}

        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-black/85 p-1 border border-white/15">
          {([0.5, 1, 2] as const).map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoom(z)}
              className={`w-7 h-7 rounded-full text-[10px] font-mono-tabular font-bold transition-colors ${
                zoom === z ? 'bg-amber-400 text-zinc-950' : 'text-zinc-200 hover:bg-white/10'
              }`}
            >
              {z === 0.5 ? '.5' : `${z}x`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between px-2 pt-0.5">
        <button
          type="button"
          onClick={() => setShowGallery(true)}
          className="w-10 h-10 rounded-lg overflow-hidden border border-white/20 bg-zinc-900 flex items-center justify-center text-[10px] text-zinc-300"
          title="Open Photo Gallery"
        >
          {photos[0] ? (
            <img src={photos[0].dataUrl} alt="Latest capture" className="w-full h-full object-cover" />
          ) : (
            <FolderOpen className="w-4 h-4 text-zinc-400" />
          )}
        </button>

        <button
          type="button"
          onClick={handleCapture}
          aria-label="Capture Photo"
          className="w-12 h-12 rounded-full border-2 border-white p-1 active:scale-95 transition-transform"
        >
          <span className="block w-full h-full rounded-full bg-white hover:bg-zinc-200" />
        </button>

        <button
          type="button"
          onClick={() => setLens((l) => (l === 'rear' ? 'selfie' : 'rear'))}
          title="Switch Rear / Selfie Lens"
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 flex items-center justify-center text-zinc-100"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

/* ---------- 5. Garage App ---------- */

function DuoGarageApp({ hud, engine }: { hud: HUDSnapshot; engine: GameEngine }) {
  const [subTab, setSubTab] = useState<'nearby' | 'summon'>('nearby');
  const [selectedColor, setSelectedColor] = useState(PAINT_SWATCHES[0].hex);
  const [feedback, setFeedback] = useState<string | null>(null);

  const nearbyVehicles = useMemo(
    () => engine.vehicles.getNearbyVehicles(hud.playerX, hud.playerZ, 8),
    [engine, hud.playerX, hud.playerZ]
  );

  const handleSummon = (specId: string) => {
    const res = engine.spawnVehicleFromPhone(specId, selectedColor);
    setFeedback(res.message);
    window.setTimeout(() => setFeedback(null), 2400);
  };

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white/6 border border-white/10">
        <button
          type="button"
          onClick={() => setSubTab('nearby')}
          className={`py-1 rounded-md text-[11px] font-medium transition-colors ${
            subTab === 'nearby' ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-300 hover:text-white'
          }`}
        >
          Locate Nearby
        </button>
        <button
          type="button"
          onClick={() => setSubTab('summon')}
          className={`py-1 rounded-md text-[11px] font-medium transition-colors ${
            subTab === 'summon' ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-300 hover:text-white'
          }`}
        >
          Summon Fleet
        </button>
      </div>

      {feedback && (
        <div className="rounded-lg bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1.5 text-[10px] text-emerald-200">
          {feedback}
        </div>
      )}

      {subTab === 'nearby' ? (
        <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
          {nearbyVehicles.map((v) => (
            <div
              key={v.id}
              className="rounded-xl bg-white/6 border border-white/10 p-2.5 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                  style={{ backgroundColor: v.colorHex }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{v.name}</div>
                  <div className="text-[10px] text-zinc-400 font-mono-tabular">
                    {v.distance}m away · {v.isParked ? 'Parked' : 'Traffic'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => engine.setWaypoint(v.x, v.z, v.name)}
                className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-medium text-zinc-100 shrink-0"
              >
                GPS
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex-1 flex flex-col gap-2 min-h-0">
          <div className="flex items-center justify-between gap-1.5 px-0.5">
            <span className="text-[10px] text-zinc-400">Finish</span>
            <div className="flex items-center gap-1.5">
              {PAINT_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  title={sw.name}
                  onClick={() => setSelectedColor(sw.hex)}
                  className={`w-4 h-4 rounded-full border transition-transform ${
                    selectedColor === sw.hex ? 'border-amber-400 scale-115' : 'border-white/25'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {SUMMON_FLEET.map((specId) => {
              const spec = VEHICLE_CATALOG[specId];
              if (!spec) return null;
              const isMach = spec.id === 'apex_mach10000' || spec.id === 'apex_mach1000';
              const topLabel =
                spec.id === 'apex_mach10000'
                  ? '10,000 km/h (Nitro)'
                  : `${Math.round(spec.topSpeed * 3.6)} km/h`;
              return (
                <div
                  key={spec.id}
                  className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                    isMach
                      ? 'bg-cyan-950/60 border-cyan-400/50'
                      : 'bg-white/6 border-white/10'
                  }`}
                >
                  <div className="min-w-0">
                    <div className={`text-xs font-semibold truncate ${isMach ? 'text-cyan-200' : 'text-white'}`}>
                      {spec.name}
                    </div>
                    <div className="text-[10px] text-zinc-400 capitalize">
                      {spec.category} · Top {topLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSummon(spec.id)}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-bold shrink-0 ${
                      isMach
                        ? 'bg-cyan-400 hover:bg-cyan-300 text-zinc-950'
                        : 'bg-amber-400 hover:bg-amber-300 text-zinc-950'
                    }`}
                  >
                    Summon
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- 6. Missions App ---------- */

function DuoMissionsApp({ hud, engine }: { hud: HUDSnapshot; engine: GameEngine }) {
  const [, setTick] = useState(0);
  const activeId = engine.missions.activeMissionId;

  return (
    <div className="flex flex-col h-full gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-white">City Contracts & Trials</span>
        {activeId && (
          <button
            type="button"
            onClick={() => {
              engine.abandonMission();
              setTick((t) => t + 1);
            }}
            className="text-[10px] text-rose-300 hover:text-rose-200"
          >
            Abandon
          </button>
        )}
      </div>

      {hud.activeMission && (
        <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 p-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-amber-200">
            <span className="truncate">{hud.activeMission.title}</span>
            <span className="font-mono-tabular shrink-0 ml-1">{hud.activeMission.distanceMeters}m</span>
          </div>
          <div className="text-[10px] text-zinc-200 mt-0.5">{hud.activeMission.objectiveLabel}</div>
          {hud.activeMission.timeRemaining !== undefined && (
            <div className="text-[10px] font-mono-tabular text-amber-300 mt-1">
              Timer: {hud.activeMission.timeRemaining}s
            </div>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
        {MISSIONS_CATALOG.map((m) => {
          const state = engine.missions.states[m.id];
          const isActive = activeId === m.id;
          const isCompleted = state?.status === 'completed';
          return (
            <div
              key={m.id}
              className={`rounded-xl border p-2.5 transition-colors ${
                isActive ? 'bg-amber-500/12 border-amber-400/45' : 'bg-white/6 border-white/10'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{m.title}</div>
                  <div className="text-[10px] text-zinc-400 line-clamp-2 mt-0.5">{m.description}</div>
                </div>
                <span className="font-mono-tabular text-[10px] font-bold text-emerald-400 shrink-0">
                  +${m.reward.toLocaleString()}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[9px] uppercase tracking-wider text-zinc-400">{m.category}</span>
                {isActive ? (
                  <span className="text-[10px] font-semibold text-amber-300 flex items-center gap-1">
                    <Check className="w-3 h-3" /> Tracking
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      engine.startMission(m.id);
                      setTick((t) => t + 1);
                    }}
                    className="px-2.5 py-1 rounded-md bg-white/12 hover:bg-white/22 text-[10px] font-semibold text-white"
                  >
                    {isCompleted ? 'Replay' : 'Accept'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- 7. Wallet & Solana National Bank App ---------- */

function DuoWalletApp({ hud, engine }: { hud: HUDSnapshot; engine: GameEngine }) {
  const [, setTick] = useState(0);
  const [subTab, setSubTab] = useState<'bank' | 'stocks'>('bank');
  const pendingIncome = Math.floor(engine.economy.pendingPropertyIncome);
  const portfolioVal = engine.economy.getPortfolioValue();

  return (
    <div className="flex flex-col h-full gap-2">
      {/* Sub-navigation: Bank vs Live Stock & Crypto Exchange */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white/6 border border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => setSubTab('bank')}
          className={`py-1 rounded-md text-[10px] font-semibold transition-colors ${
            subTab === 'bank' ? 'bg-emerald-500 text-zinc-950' : 'text-zinc-300 hover:text-white'
          }`}
        >
          Solana Bank
        </button>
        <button
          type="button"
          onClick={() => setSubTab('stocks')}
          className={`py-1 rounded-md text-[10px] font-semibold transition-colors ${
            subTab === 'stocks' ? 'bg-cyan-400 text-zinc-950' : 'text-zinc-300 hover:text-white'
          }`}
        >
          Stocks & Crypto
        </button>
      </div>

      {subTab === 'bank' ? (
        <>
          {/* Premium Titanium Card */}
          <div className="rounded-2xl p-3 bg-gradient-to-br from-emerald-800 via-teal-900 to-zinc-950 border border-emerald-400/30 shadow-lg shrink-0">
            <div className="flex items-center justify-between text-[9px] uppercase tracking-widest text-emerald-200/80">
              <span>Solana National Bank</span>
              <span>Duo Pay</span>
            </div>
            <div className="font-mono-tabular text-xl font-bold text-white mt-1">
              ${hud.bankBalance.toLocaleString()}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[10px] text-emerald-100/85 font-mono-tabular">
              <span>Cash: ${hud.wallet.toLocaleString()}</span>
              {portfolioVal > 0 && <span className="text-cyan-300">Stocks: ${portfolioVal.toLocaleString()}</span>}
            </div>
          </div>

          {/* Quick Transfer Buttons */}
          <div className="grid grid-cols-2 gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                engine.bankDeposit(Math.min(1000, hud.wallet));
                setTick((t) => t + 1);
              }}
              className="py-1.5 px-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-[10px] font-semibold text-emerald-200 flex items-center justify-center gap-1"
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>Deposit $1k</span>
            </button>
            <button
              type="button"
              onClick={() => {
                engine.bankWithdraw(Math.min(1000, hud.bankBalance));
                setTick((t) => t + 1);
              }}
              className="py-1.5 px-2 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-[10px] font-semibold text-white flex items-center justify-center gap-1"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Withdraw $1k</span>
            </button>
          </div>

          {/* Tier-3 Safehouse Cash Vault & Sheru Syndicate Laundering */}
          <div className="rounded-xl bg-amber-950/35 border border-amber-400/30 p-2 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold text-amber-200">Safehouse Cash Vault</span>
              <span className="font-mono-tabular font-bold text-amber-300">
                ${hud.vaultCash.toLocaleString()}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => {
                  engine.depositToVault(Math.min(1000, hud.wallet));
                  setTick((t) => t + 1);
                }}
                className="py-1 rounded-md bg-white/10 hover:bg-white/20 text-[9px] font-semibold text-zinc-100"
              >
                +$1k Stash
              </button>
              <button
                type="button"
                onClick={() => {
                  engine.withdrawFromVault(Math.min(1000, hud.vaultCash));
                  setTick((t) => t + 1);
                }}
                className="py-1 rounded-md bg-white/10 hover:bg-white/20 text-[9px] font-semibold text-zinc-100"
              >
                -$1k Pull
              </button>
              <button
                type="button"
                onClick={() => {
                  engine.launderVaultWithSheru();
                  setTick((t) => t + 1);
                }}
                className="py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-[9px] font-bold text-zinc-950"
              >
                Sheru Launder
              </button>
            </div>
          </div>

          {pendingIncome > 0 && (
            <button
              type="button"
              onClick={() => {
                engine.collectPropertyIncome();
                setTick((t) => t + 1);
              }}
              className="w-full py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-[10px] font-bold shrink-0"
            >
              Collect Property Dividends (+${pendingIncome.toLocaleString()})
            </button>
          )}

          {/* Recent Ledger */}
          <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
            <div className="text-[9px] uppercase tracking-wider text-zinc-400">Recent Activity</div>
            {engine.economy.transactions.slice(0, 8).map((tx) => (
              <div
                key={tx.id}
                className="rounded-lg bg-white/5 border border-white/8 px-2 py-1.5 flex items-center justify-between gap-2 text-[10px]"
              >
                <div className="min-w-0">
                  <div className="text-zinc-200 truncate">{tx.description}</div>
                  <div className="text-[9px] text-zinc-500 font-mono-tabular">{tx.timestamp}</div>
                </div>
                <span
                  className={`font-mono-tabular font-semibold shrink-0 ${
                    tx.type === 'purchase' || tx.type === 'fine' || tx.type === 'withdraw'
                      ? 'text-rose-300'
                      : 'text-emerald-400'
                  }`}
                >
                  {tx.type === 'purchase' || tx.type === 'fine' || tx.type === 'withdraw' ? '-' : '+'}$
                  {tx.amount.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col gap-1.5">
          <div className="rounded-xl bg-cyan-950/45 border border-cyan-400/30 px-2.5 py-2 flex items-center justify-between shrink-0">
            <div>
              <div className="text-[9px] uppercase tracking-wider text-cyan-300">Portfolio Value</div>
              <div className="font-mono-tabular text-base font-bold text-white">${portfolioVal.toLocaleString()}</div>
            </div>
            <div className="text-right text-[9px] text-zinc-300 max-w-[130px] leading-tight">
              Wreck rival company vehicles on the street to swing markets!
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {engine.economy.stocks.map((st) => {
              const up = st.changePct >= 0;
              return (
                <div
                  key={st.symbol}
                  className="rounded-xl bg-white/6 border border-white/10 p-2 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white font-mono-tabular">{st.symbol}</span>
                        <span className="text-[9px] text-zinc-400 truncate">{st.name}</span>
                      </div>
                      <div className="text-[9px] text-zinc-400">
                        Held: <span className="text-zinc-200 font-mono-tabular">{st.sharesOwned}</span> · {st.sector}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-tabular text-xs font-bold text-white">${st.price.toFixed(0)}</div>
                      <div
                        className={`text-[9px] font-mono-tabular font-semibold flex items-center justify-end gap-0.5 ${
                          up ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {up ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                        {up ? '+' : ''}
                        {st.changePct.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        engine.buyStock(st.symbol, 1);
                        setTick((t) => t + 1);
                      }}
                      className="py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/35 text-[9.5px] font-bold text-emerald-200"
                    >
                      Buy 1
                    </button>
                    <button
                      type="button"
                      disabled={st.sharesOwned <= 0}
                      onClick={() => {
                        engine.sellStock(st.symbol, 1);
                        setTick((t) => t + 1);
                      }}
                      className="py-1 rounded-md bg-rose-500/20 hover:bg-rose-500/35 disabled:opacity-35 border border-rose-400/35 text-[9.5px] font-bold text-rose-200"
                    >
                      Sell 1
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- 8. Music & Live Radio App (with On-Foot Headphones) ---------- */

function DuoMusicApp({ hud, engine }: { hud: HUDSnapshot; engine: GameEngine }) {
  const current = RADIO_STATIONS.find((s) => s.id === hud.radioStationId) || RADIO_STATIONS[0];
  const playing = current.id !== 'off';

  return (
    <div className="flex flex-col h-full gap-2">
      {/* Sheru Bhai Official Web Song Control Card (YouTube subIH0nmUug) */}
      <div className="rounded-2xl p-2.5 bg-gradient-to-br from-amber-950/90 via-zinc-950 to-zinc-950 border border-amber-400/50 shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/assets/aistudio/image_9d462f33.png"
            alt="Sheru Bhai"
            className="w-8 h-8 rounded-lg object-cover object-top border border-amber-400/80 shrink-0"
          />
          <div className="min-w-0">
            <div className="font-gta text-sm tracking-wider text-amber-300 leading-none truncate">
              SHERU BHAI TRACK
            </div>
            <div className="text-[9px] text-zinc-400 truncate mt-0.5">Official Track · [F8] Toggle</div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => engine.triggerSheruWebSong()}
            className="px-2 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-[10px] font-bold cursor-pointer"
          >
            Play
          </button>
          <button
            type="button"
            onClick={() => engine.stopSheruWebSong()}
            className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] font-semibold cursor-pointer"
          >
            Stop
          </button>
        </div>
      </div>

      <div className="rounded-2xl p-3 bg-gradient-to-br from-rose-700/80 via-pink-900/70 to-zinc-950 border border-rose-400/30 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10px] text-rose-200 uppercase tracking-wider font-semibold">
            <Radio className="w-3.5 h-3.5" />
            <span>Solana FM</span>
          </div>
          {playing ? (
            <div className="flex items-end gap-0.5 h-3.5">
              {[0, 140, 280, 90].map((delay, i) => (
                <span
                  key={i}
                  className="duo-eq-bar w-1 h-full rounded-full bg-rose-300"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </div>
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-zinc-400" />
          )}
        </div>
        <div className="font-display text-base font-bold text-white mt-1.5 truncate">{current.name}</div>
        <div className="text-[10px] text-rose-200/80 flex items-center justify-between mt-0.5">
          <span>{current.genre}</span>
          {current.bpm > 0 && <span className="font-mono-tabular">{current.bpm} BPM</span>}
        </div>
      </div>

      {/* Wireless Headphones Toggle for On-Foot Listening */}
      <button
        type="button"
        onClick={() => engine.toggleHeadphones()}
        className={`w-full rounded-xl px-2.5 py-2 border flex items-center justify-between text-[10px] font-semibold transition-colors shrink-0 ${
          hud.headphonesOn
            ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
            : 'bg-white/6 border-white/10 text-zinc-300 hover:bg-white/12'
        }`}
      >
        <span className="flex items-center gap-1.5">
          <Headphones className="w-3.5 h-3.5" />
          <span>On-Foot Headphones</span>
        </span>
        <span className="font-mono-tabular uppercase">{hud.headphonesOn ? 'ON' : 'OFF'}</span>
      </button>

      <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
        {RADIO_STATIONS.map((st) => {
          const active = st.id === hud.radioStationId;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => engine.setRadioStation(st.id)}
              className={`w-full rounded-xl p-2.5 border text-left flex items-center justify-between transition-colors ${
                active
                  ? 'bg-rose-500/20 border-rose-400/50 text-white'
                  : 'bg-white/6 border-white/10 text-zinc-300 hover:bg-white/12'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{st.name}</div>
                <div className="text-[10px] text-zinc-400">{st.genre}</div>
              </div>
              {active ? (
                <Volume2 className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: st.accent }} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- 9. Weather & Sky Control App ---------- */

function DuoWeatherApp({ hud, engine }: { hud: HUDSnapshot; engine: GameEngine }) {
  const tempF =
    hud.weather === 'tornado' || hud.weather === 'hurricane'
      ? 61
      : hud.weather === 'tropical_storm' || hud.weather === 'rain'
      ? 65
      : hud.weather === 'cloudy'
      ? 70
      : hud.timeOfDay > 19 || hud.timeOfDay < 6
      ? 64
      : 78;

  return (
    <div className="flex flex-col h-full gap-2 overflow-y-auto pr-0.5">
      <div className="rounded-2xl p-3 bg-gradient-to-br from-sky-600/85 via-blue-800/80 to-slate-950 border border-sky-300/30 shrink-0">
        <div className="text-[10px] text-sky-100/85 font-medium truncate">{hud.districtName}</div>
        <div className="flex items-end justify-between mt-1">
          <div className="font-display text-3xl font-bold text-white leading-none">{tempF}°</div>
          <div className="text-right">
            <div className="text-xs font-semibold text-white">{hud.activeWeatherLabel}</div>
            <div className="text-[10px] font-mono-tabular text-sky-200">{hud.timeFormatted}</div>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Live Sky Presets</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => engine.setTimePreset('morning')}
            className="p-2 rounded-xl bg-white/7 hover:bg-white/14 border border-white/10 text-left flex items-center gap-2"
          >
            <Sun className="w-4 h-4 text-amber-300 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-white">Morning</div>
              <div className="text-[9px] text-zinc-400">07:35</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => engine.setTimePreset('noon')}
            className="p-2 rounded-xl bg-white/7 hover:bg-white/14 border border-white/10 text-left flex items-center gap-2"
          >
            <Sun className="w-4 h-4 text-yellow-300 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-white">Midday</div>
              <div className="text-[9px] text-zinc-400">12:35</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => engine.setTimePreset('golden')}
            className="p-2 rounded-xl bg-white/7 hover:bg-white/14 border border-white/10 text-left flex items-center gap-2"
          >
            <Sunset className="w-4 h-4 text-orange-400 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-white">Golden Hr</div>
              <div className="text-[9px] text-zinc-400">17:35</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => engine.setTimePreset('overcast')}
            className="p-2 rounded-xl bg-white/7 hover:bg-white/14 border border-white/10 text-left flex items-center gap-2"
          >
            <Cloud className="w-4 h-4 text-slate-300 shrink-0" />
            <div>
              <div className="text-[11px] font-semibold text-white">Overcast</div>
              <div className="text-[9px] text-zinc-400">14:10</div>
            </div>
          </button>
        </div>
      </div>

      <div className="space-y-1">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
          Extreme Leonida Weather
        </div>
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'clear', label: 'Clear', Icon: Sun },
              { id: 'cloudy', label: 'Cloudy', Icon: Cloud },
              { id: 'rain', label: 'Rain', Icon: CloudRain },
              { id: 'tropical_storm', label: 'Storm', Icon: CloudRain },
              { id: 'hurricane', label: 'Hurricane', Icon: CloudRain },
              { id: 'tornado', label: 'Tornado', Icon: RefreshCw },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => engine.setWeather(id)}
              className={`py-1.5 rounded-lg border text-[9.5px] font-semibold flex items-center justify-center gap-1 ${
                hud.weather === id
                  ? 'bg-sky-500 text-zinc-950 border-sky-400'
                  : 'bg-white/6 text-zinc-200 border-white/10 hover:bg-white/12'
              }`}
            >
              <Icon className="w-3 h-3 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- 10. Settings App ---------- */

function DuoSettingsApp({ hud, engine }: { hud: HUDSnapshot; engine: GameEngine }) {
  const [settings, setSettings] = useState(() => ({
    ...engine.settings,
    audio: { ...engine.settings.audio },
  }));

  const apply = (next: typeof settings) => {
    setSettings(next);
    engine.applySettings(next);
  };

  return (
    <div className="flex flex-col h-full gap-3 overflow-y-auto pr-0.5">
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
          Graphics Quality
        </div>
        <div className="grid grid-cols-5 gap-1">
          {(['low', 'medium', 'high', 'ultra', 'cinematic'] as GraphicsQuality[]).map((q) => {
            const active = !settings.lowPerformanceMode && settings.graphicsQuality === q;
            return (
              <button
                key={q}
                type="button"
                onClick={() => apply({ ...settings, graphicsQuality: q, lowPerformanceMode: q === 'low' })}
                className={`py-1.5 rounded-lg text-[9.5px] font-semibold uppercase border transition-colors ${
                  active
                    ? 'bg-amber-400 text-zinc-950 border-amber-300'
                    : 'bg-white/6 text-zinc-300 border-white/10 hover:bg-white/12'
                }`}
              >
                {q === 'cinematic' ? '4K' : q === 'medium' ? 'Med' : q}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
          Camera Perspective
        </div>
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { id: 'fpv', label: 'FPV' },
              { id: 'chase', label: '3rd' },
              { id: 'hood', label: 'Hood' },
              { id: 'cinematic', label: 'Cine' },
            ] as { id: CameraMode; label: string }[]
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => engine.setCameraMode(c.id)}
              className={`py-1.5 rounded-lg text-[10px] font-semibold border transition-colors ${
                hud.cameraMode === c.id
                  ? 'bg-white text-zinc-950 border-white'
                  : 'bg-white/6 text-zinc-300 border-white/10 hover:bg-white/12'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 pt-1 border-t border-white/10">
        <div>
          <div className="flex justify-between text-[11px] text-zinc-300 mb-1">
            <span>Mouse Sensitivity</span>
            <span className="font-mono-tabular text-amber-300">{settings.mouseSensitivity.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min={0.3}
            max={2.4}
            step={0.1}
            value={settings.mouseSensitivity}
            onChange={(e) => apply({ ...settings, mouseSensitivity: Number(e.target.value) })}
            className="w-full accent-amber-400"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] text-zinc-300 mb-1">
            <span>Master Volume</span>
            <span className="font-mono-tabular text-zinc-300">{Math.round(settings.audio.master * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.audio.master}
            onChange={(e) =>
              apply({ ...settings, audio: { ...settings.audio, master: Number(e.target.value) } })
            }
            className="w-full accent-amber-400"
          />
        </div>
      </div>

      {/* Leonida Life, Body RPG & Side Activities */}
      <div className="pt-2 border-t border-white/10 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-amber-300">
          <span>Leonida Life & RPG</span>
          <span className="font-mono-tabular text-zinc-300">{hud.criminalTier}</span>
        </div>
        <div className="grid grid-cols-2 gap-1 text-[9.5px] font-mono-tabular text-zinc-300">
          <div className="rounded-lg bg-white/6 px-2 py-1 flex justify-between">
            <span className="text-zinc-400">Muscle</span>
            <span className="text-emerald-300">{Math.round(hud.muscle)}%</span>
          </div>
          <div className="rounded-lg bg-white/6 px-2 py-1 flex justify-between">
            <span className="text-zinc-400">Weight</span>
            <span className="text-zinc-100">{Math.round(hud.weight)}%</span>
          </div>
          <div className="rounded-lg bg-white/6 px-2 py-1 flex justify-between">
            <span className="text-zinc-400">Fatigue</span>
            <span className={hud.fatigue > 65 ? 'text-rose-300' : 'text-sky-300'}>{Math.round(hud.fatigue)}%</span>
          </div>
          <div className="rounded-lg bg-white/6 px-2 py-1 flex justify-between">
            <span className="text-zinc-400">Hair</span>
            <span className="text-amber-300">{Math.round(hud.hairGrowth)}%</span>
          </div>
        </div>
        <div className="text-[9px] text-zinc-400 flex justify-between px-0.5">
          <span>Bond: <span className="text-rose-300 font-semibold">{hud.relationshipTier}</span></span>
          <span>Overheal: <span className="text-amber-300 font-mono-tabular">+{Math.round(hud.overheal)}</span></span>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => engine.toggleDisguiseMask()}
            className={`py-1 rounded-md text-[9px] font-semibold border ${
              hud.wearingMask
                ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                : 'bg-white/8 border-white/12 text-zinc-200 hover:bg-white/15'
            }`}
          >
            {hud.wearingMask ? 'Mask: ON' : 'Mask [B]'}
          </button>
          <button
            type="button"
            onClick={() => engine.doGymWorkout()}
            className="py-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/12 text-[9px] font-semibold text-zinc-200"
          >
            Gym Lift
          </button>
          <button
            type="button"
            onClick={() => engine.doBasketballShootout()}
            className="py-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/12 text-[9px] font-semibold text-zinc-200"
          >
            Hoops
          </button>
          <button
            type="button"
            onClick={() => engine.doFishingCast()}
            className="py-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/12 text-[9px] font-semibold text-zinc-200"
          >
            Fish Keys
          </button>
          <button
            type="button"
            onClick={() => engine.doBarbershopTrim()}
            className="py-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/12 text-[9px] font-semibold text-zinc-200"
          >
            Barber Trim
          </button>
          <button
            type="button"
            onClick={() => engine.doSafehouseSleep()}
            className="py-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/12 text-[9px] font-semibold text-zinc-200"
          >
            Sleep
          </button>
          <button
            type="button"
            onClick={() => engine.doPayNSprayRefuel()}
            className="col-span-3 py-1 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-[9.5px] font-bold text-cyan-200"
          >
            Pay &apos;n&apos; Spray / EV Supercharge + Wipe Plates
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- 11. Real Embedded YouTube App (14 Videos + HD Thumbnails) ---------- */

type YTCategory = 'All' | 'Music' | 'Cars & Bikes' | 'Coastal' | 'Cinema';

const CURATED_YOUTUBE_VIDEOS: {
  id: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  category: Exclude<YTCategory, 'All'>;
}[] = [
  { id: 'jfKfPfyJRdk', title: 'Lofi Hip Hop Radio · Beats to Cruise & Chill', channel: 'Lofi Girl', duration: 'LIVE', views: '34K watching', category: 'Music' },
  { id: '4xDzrJKXOOY', title: 'Synthwave Radio · Midnight Highway Drive', channel: 'Lofi Girl Synth', duration: 'LIVE', views: '12K watching', category: 'Music' },
  { id: 'LXb3EKWsInQ', title: 'Costa Rica & Tropical Coastline in 4K 60fps HDR', channel: 'Jacob + Katie Schwarz', duration: '5:14', views: '148M views', category: 'Coastal' },
  { id: 'BHACKCNDMW8', title: 'Scenic Mountain, Forest & Ocean Nature 4K', channel: 'Scenic Relaxation', duration: '3:00:00', views: '42M views', category: 'Coastal' },
  { id: 'aqz-KE-bpKQ', title: 'Big Buck Bunny · 4K 60fps Cinema Showcase', channel: 'Blender Foundation', duration: '10:35', views: '24M views', category: 'Cinema' },
  { id: '5qap5aO4i9A', title: 'Chillhop & West Coast Instrumentals Mix', channel: 'Chillhop Radio', duration: 'LIVE', views: '8.4K watching', category: 'Music' },
  { id: 'kJQP7kiw5Fk', title: 'Luis Fonsi - Despacito ft. Daddy Yankee', channel: 'Luis Fonsi', duration: '4:42', views: '8.5B views', category: 'Music' },
  { id: 'JGwWNGJdvx8', title: 'Ed Sheeran - Shape of You (Official Video)', channel: 'Ed Sheeran', duration: '4:24', views: '6.3B views', category: 'Music' },
  { id: '9bZkp7q19f0', title: 'PSY - GANGNAM STYLE M/V', channel: 'officialpsy', duration: '4:13', views: '5.3B views', category: 'Music' },
  { id: 'EngW7tLk6R8', title: 'Supercar Canyon Exhaust & Drift Highlights 4K', channel: 'Auto Velocity', duration: '6:18', views: '4.1M views', category: 'Cars & Bikes' },
  { id: 'ScMzIvxBSi4', title: 'Sunset Coastal Highway Drive 4K POV', channel: 'Pacific Drives', duration: '8:45', views: '2.9M views', category: 'Cars & Bikes' },
  { id: 'ysz5S6PUM-U', title: 'Hypercar & Superbike Street Meet Showcase', channel: 'TrackDay 4K', duration: '7:12', views: '6.4M views', category: 'Cars & Bikes' },
  { id: 'M7lc1UVf-VE', title: 'YouTube Developers · 4K Interactive Player Demo', channel: 'Google Developers', duration: '3:28', views: '11M views', category: 'Cinema' },
  { id: 'dQw4w9WgXcQ', title: 'Rick Astley - Never Gonna Give You Up (4K Remaster)', channel: 'Rick Astley', duration: '3:33', views: '1.6B views', category: 'Music' },
];

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

function DuoYouTubeApp() {
  const [videoId, setVideoId] = useState(CURATED_YOUTUBE_VIDEOS[0].id);
  const [category, setCategory] = useState<YTCategory>('All');
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

  const activeMeta = CURATED_YOUTUBE_VIDEOS.find((v) => v.id === videoId);
  const filteredVideos =
    category === 'All'
      ? CURATED_YOUTUBE_VIDEOS
      : CURATED_YOUTUBE_VIDEOS.filter((v) => v.category === category);

  const handleLoadUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const extracted = extractYouTubeId(urlInput);
    if (!extracted) {
      setUrlError('Paste a valid YouTube link or 11-character Video ID');
      return;
    }
    setUrlError(null);
    setVideoId(extracted);
    setUrlInput('');
  };

  const categories: YTCategory[] = ['All', 'Cars & Bikes', 'Music', 'Coastal', 'Cinema'];

  return (
    <div className="flex flex-col h-full min-h-0 gap-1.5">
      {/* Real Playable YouTube Iframe Player */}
      <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-white/15 shrink-0">
        <iframe
          key={videoId}
          src={`https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`}
          title={activeMeta?.title || 'YouTube Video Player'}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>

      {/* Direct YouTube URL / Video ID Bar */}
      <form onSubmit={handleLoadUrl} className="flex items-center gap-1 shrink-0">
        <input
          type="text"
          value={urlInput}
          onChange={(e) => {
            setUrlInput(e.target.value);
            if (urlError) setUrlError(null);
          }}
          placeholder="Paste YouTube URL or Video ID..."
          className="flex-1 min-w-0 rounded-lg bg-white/8 border border-white/12 px-2.5 py-1 text-[10px] text-white placeholder:text-zinc-400 focus:outline-none focus:border-red-500/70"
        />
        <button
          type="submit"
          className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold shrink-0"
        >
          Play
        </button>
      </form>
      {urlError && <div className="text-[9px] text-rose-400 shrink-0">{urlError}</div>}

      {/* Category Filter Bar */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5 shrink-0">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-2 py-0.5 rounded-md text-[9px] font-semibold shrink-0 transition-colors ${
              category === cat ? 'bg-red-600 text-white' : 'bg-white/8 text-zinc-300 hover:bg-white/14'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Rich Thumbnail Video Feed */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
        {filteredVideos.map((vid) => {
          const active = vid.id === videoId;
          return (
            <button
              key={vid.id}
              type="button"
              onClick={() => setVideoId(vid.id)}
              className={`w-full rounded-xl p-1.5 border text-left flex items-center gap-2 transition-colors ${
                active
                  ? 'bg-red-600/20 border-red-500/55 text-white'
                  : 'bg-white/6 border-white/10 text-zinc-300 hover:bg-white/12'
              }`}
            >
              {/* Real HD YouTube Thumbnail + Duration Badge */}
              <div className="relative w-20 h-12 rounded-lg overflow-hidden bg-zinc-900 shrink-0 border border-white/10">
                <img
                  src={`https://i.ytimg.com/vi/${vid.id}/hqdefault.jpg`}
                  alt={vid.title}
                  className="w-full h-full object-cover block"
                />
                <span
                  className={`absolute bottom-0.5 right-0.5 px-1 py-0.2 rounded text-[7.5px] font-bold font-mono-tabular ${
                    vid.duration === 'LIVE' ? 'bg-red-600 text-white' : 'bg-black/80 text-white'
                  }`}
                >
                  {vid.duration}
                </span>
                {active && (
                  <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                    <Play className="w-3.5 h-3.5 text-white fill-white" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-semibold leading-tight line-clamp-2 text-white">{vid.title}</div>
                <div className="text-[8.5px] text-zinc-400 truncate mt-0.5">
                  {vid.channel} · {vid.views}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- 12. Phone & City Services Dialer App ---------- */

function DuoPhoneApp({ hud, engine }: { hud: HUDSnapshot; engine: GameEngine }) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [dialed, setDialed] = useState('');

  const callService = (label: string, action: () => void) => {
    engine.audio.playUIClick('click');
    action();
    setStatusMsg(`Connected: ${label}`);
    window.setTimeout(() => setStatusMsg(null), 2600);
  };

  const partnerName = hud.partnerName || (hud.protagonist === 'spiderman' ? 'Maya Vance' : 'Spider-Man');
  const services = [
    {
      name: 'Sheru Bhai · Play as Boss',
      sub: 'Switch to Sheru Bhai with 4 bodyguards & Rolls-Royce VIP',
      color: '#f59e0b',
      action: () => engine.switchProtagonist('sheru_bhai'),
    },
    {
      name: 'Rolls-Royce Phantom VIP',
      sub: 'Summon VIP Rolls-Royce [=] or toggle Hyper-Driver [J]',
      color: '#eab308',
      action: () => (hud.inVehicle ? engine.toggleChauffeurDrive() : engine.summonSheruRollsRoyce()),
    },
    {
      name: 'Lamborghini Revuelto Delivery',
      sub: 'Instant V12 supercar drop right to your curb',
      color: '#ef4444',
      action: () => engine.callMechanicDelivery('lamborghini_revuelto'),
    },
    {
      name: 'Solana General Medical Center GPS',
      sub: 'Set GPS & Hyper-Drive to Hospital, Pharmacy & Surgery',
      color: '#38bdf8',
      action: () => engine.startAutoDriveToWaypoint(26, 98, 'Solana General Medical Center'),
    },
    {
      name: `Cipher (Shady Hacker) · $600`,
      sub:
        hud.streetHeatLevel > 0 || hud.profileSpotted
          ? `Scrub 1 Heat Tier & purge CCTV (Heat ${hud.streetHeatLevel}/6)`
          : 'Street profile is currently clean',
      color: '#a855f7',
      action: () => engine.callShadyHacker(),
    },
    {
      name: 'Rico Alvarez (Mechanic Drop)',
      sub: 'Deliver fueled Solaris GT right to your street curb',
      color: '#f97316',
      action: () => engine.callMechanicDelivery('solaris_gt'),
    },
    {
      name: 'Rally Bodyguards / Crew',
      sub: 'Pull your 4 armed escorts right beside you (Key U)',
      color: '#10b981',
      action: () => engine.regroupCrew(),
    },
    {
      name: 'EMS Paramedic Dispatch',
      sub: 'Restore 100% health & stamina immediately',
      color: '#ef4444',
      action: () => {
        engine.player.heal(150);
        engine.player.stamina = engine.player.maxStamina;
        engine.pushNotification('EMS Paramedics restored your health to 100%.', 'success');
      },
    },
    {
      name: 'Avengers Tower & Stark Armory',
      sub: 'Fast-travel inside the Hero Suit Base (10 Suits & Powers)',
      color: '#38bdf8',
      action: () => engine.teleportToDistrict(395, 0, -455, 0, 'Avengers Tower Stark Plaza'),
    },
    {
      name: 'Titan Arena: SpaceGodzilla vs Kong',
      sub: 'Teleport to Arena Console & start Kaiju Clash',
      color: '#f43f5e',
      action: () => {
        engine.teleportToDistrict(665, 0, -155, Math.PI, 'Titan Kaiju Battle Arena');
        engine.startTitanArenaMatch();
      },
    },
    {
      name: 'Golden Coast Yacht Marina',
      sub: 'Teleport to walkable Solana Sovereign 52 Yacht',
      color: '#0ea5e9',
      action: () => engine.teleportToDistrict(224, 0.5, 65, -Math.PI / 2, 'Golden Coast Yacht Marina'),
    },
    {
      name: 'Solana Central Railway Station',
      sub: 'Board Express Train straight to Kochi, Kerala',
      color: '#22d3ee',
      action: () => engine.teleportToDistrict(-95, 0.8, -248, 0, 'Solana Central Railway Station'),
    },
    {
      name: 'Kerala Express Charter',
      sub: 'Fast-travel to Fort Kochi, Kerala (BJP & HIT Spray)',
      color: '#06b6d4',
      action: () => engine.teleportToDistrict(1195, 0, -48, Math.PI / 2, 'Fort Kochi, Kerala'),
    },
  ];

  return (
    <div className="flex flex-col h-full gap-2">
      {statusMsg && (
        <div className="rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1.5 text-[10px] text-emerald-200 font-medium shrink-0">
          {statusMsg}
        </div>
      )}

      {/* Sheru Bhai Syndicate Boss Direct Line */}
      <div className="rounded-xl bg-gradient-to-br from-amber-950/75 to-zinc-950 border border-amber-400/45 p-2 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/assets/aistudio/image_9d462f33.png"
              alt="Sheru Bhai"
              className="w-7 h-7 rounded-full object-cover object-top border border-amber-400/80 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold text-amber-200 truncate">Sheru Bhai Syndicate</div>
              <div className="text-[8.5px] text-zinc-300 font-mono-tabular">
                Respect <span className="text-amber-300 font-bold">{hud.sheruRespect}%</span> · Port Gellhorn HQ
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => callService('Tadban Tadban ♪', () => engine.triggerSheruWebSong())}
            className="px-2 py-1 rounded-md bg-amber-400/20 hover:bg-amber-400/35 border border-amber-400/60 text-[8.5px] font-bold text-amber-200 shrink-0"
          >
            ♪ Outro
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => callService("Sheru's Boys", () => engine.callSherusBoys())}
            className="py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-[8.5px] font-bold text-zinc-950"
          >
            Sheru&apos;s Boys
          </button>
          <button
            type="button"
            onClick={() => callService('Forged Plates', () => engine.forgeVehiclePlates())}
            className="py-1 rounded-md bg-white/12 hover:bg-white/22 text-[8.5px] font-semibold text-white border border-white/15"
          >
            Forge Plates
          </button>
          <button
            type="button"
            onClick={() => callService('Port Gellhorn Heist', () => engine.startMission('sheru_01_gellhorn_dock'))}
            className="py-1 rounded-md bg-rose-500/85 hover:bg-rose-400 text-[8.5px] font-bold text-white"
          >
            Start Heist
          </button>
        </div>
      </div>

      {/* Dual Protagonist Partner Card with 4-Tier Relationship Meter */}
      <div className="rounded-xl bg-gradient-to-br from-rose-950/65 to-indigo-950/65 border border-rose-400/35 p-2 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10.5px] font-bold text-white flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-rose-300 shrink-0" />
              <span className="truncate">{partnerName}</span>
            </div>
            <div className="text-[8.5px] text-zinc-300">
              {hud.relationshipTier} · <span className="font-mono-tabular text-amber-300 font-bold">{hud.relationshipMeter}%</span>
            </div>
          </div>
          <div className="w-14 h-1.5 rounded-full bg-zinc-800 overflow-hidden shrink-0">
            <div
              className="h-full bg-gradient-to-r from-rose-400 to-amber-400"
              style={{ width: `${hud.relationshipMeter}%` }}
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => callService(`Switch to ${partnerName}`, () => engine.switchProtagonist())}
            className="py-1 px-1 rounded-lg bg-white/12 hover:bg-white/22 text-[8.5px] font-semibold text-white border border-white/15"
          >
            Switch [N]
          </button>
          <button
            type="button"
            onClick={() => callService('Partner Affection', () => engine.triggerPartnerAffection())}
            className="py-1 px-1 rounded-lg bg-pink-500/80 hover:bg-pink-400 text-[8.5px] font-bold text-white"
          >
            Bond [L]
          </button>
          <button
            type="button"
            onClick={() => callService(`${partnerName} Backup`, () => engine.callPartnerBackup())}
            className="py-1 px-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-[8.5px] font-bold text-white"
          >
            Backup
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
        <div className="text-[9px] uppercase tracking-wider text-zinc-400 flex items-center justify-between">
          <span>Street Contacts</span>
          {hud.streetHeatLevel > 0 && (
            <span className="text-purple-300 flex items-center gap-0.5">
              <ShieldOff className="w-2.5 h-2.5" /> Heat {hud.streetHeatLevel}/6
            </span>
          )}
        </div>
        {services.map((s) => (
          <div
            key={s.name}
            className="rounded-xl bg-white/6 border border-white/10 p-2 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-white truncate">{s.name}</div>
              <div className="text-[9px] text-zinc-400 truncate">{s.sub}</div>
            </div>
            <button
              type="button"
              onClick={() => callService(s.name, s.action)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-white shrink-0 shadow hover:brightness-110"
              style={{ backgroundColor: s.color }}
              aria-label={`Call ${s.name}`}
            >
              <PhoneCall className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Quick Number Pad Strip */}
      <div className="rounded-xl bg-white/6 border border-white/10 p-2 shrink-0">
        <div className="flex items-center justify-between text-[11px] font-mono-tabular text-zinc-200 mb-1.5 px-1">
          <span>{dialed || '555-SOLANA'}</span>
          {dialed && (
            <button type="button" onClick={() => setDialed('')} className="text-[9px] text-zinc-400 hover:text-white">
              Clear
            </button>
          )}
        </div>
        <div className="grid grid-cols-6 gap-1">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '*', '#'].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setDialed((d) => (d + k).slice(0, 12))}
              className="py-1 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-mono-tabular text-white"
            >
              {k}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- 13. Notes App ---------- */

function DuoNotesApp() {
  const [notes, setNotes] = useState<{ id: string; title: string; body: string }[]>([
    {
      id: 'n1',
      title: 'Emerald Cay Jump Spot',
      body: 'Take the Valkyrie GT3 RS or Activa 6G with Endless Nitro off the west ramp at Emerald Cay.',
    },
    {
      id: 'n2',
      title: 'North Canyon Top Speed Run',
      body: 'Straight expressway north past z = -400 with spinning wind turbines and R34 GTR parked nearby.',
    },
  ]);
  const [titleDraft, setTitleDraft] = useState('');
  const [bodyDraft, setBodyDraft] = useState('');

  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleDraft.trim() && !bodyDraft.trim()) return;
    setNotes((prev) => [
      { id: `n_${Date.now()}`, title: titleDraft.trim() || 'Quick Note', body: bodyDraft.trim() },
      ...prev,
    ]);
    setTitleDraft('');
    setBodyDraft('');
  };

  return (
    <div className="flex flex-col h-full gap-2">
      <form onSubmit={addNote} className="rounded-xl bg-amber-500/12 border border-amber-400/30 p-2 space-y-1.5 shrink-0">
        <input
          type="text"
          value={titleDraft}
          onChange={(e) => setTitleDraft(e.target.value)}
          placeholder="Note title..."
          className="w-full bg-transparent text-xs font-semibold text-white placeholder:text-zinc-400 focus:outline-none"
        />
        <div className="flex items-center gap-1">
          <input
            type="text"
            value={bodyDraft}
            onChange={(e) => setBodyDraft(e.target.value)}
            placeholder="Write a note..."
            className="flex-1 min-w-0 bg-black/25 rounded-md px-2 py-1 text-[10px] text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
          />
          <button
            type="submit"
            className="px-2 py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 text-[10px] font-bold flex items-center gap-0.5 shrink-0"
          >
            <Plus className="w-3 h-3" /> Add
          </button>
        </div>
      </form>

      <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
        {notes.map((n) => (
          <div key={n.id} className="rounded-xl bg-white/6 border border-white/10 p-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-semibold text-amber-200">{n.title}</div>
              <button
                type="button"
                onClick={() => setNotes((prev) => prev.filter((item) => item.id !== n.id))}
                className="text-zinc-500 hover:text-rose-400"
                aria-label="Delete note"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
            {n.body && <p className="text-[10px] text-zinc-300 mt-1 leading-snug">{n.body}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- 14. Calculator App ---------- */

function DuoCalculatorApp() {
  const [display, setDisplay] = useState('0');
  const [stored, setStored] = useState<number | null>(null);
  const [op, setOp] = useState<'+' | '-' | '×' | '÷' | null>(null);
  const [fresh, setFresh] = useState(true);

  const inputDigit = (d: string) => {
    if (fresh) {
      setDisplay(d === '.' ? '0.' : d);
      setFresh(false);
    } else {
      if (d === '.' && display.includes('.')) return;
      setDisplay((display === '0' && d !== '.' ? d : display + d).slice(0, 12));
    }
  };

  const compute = (a: number, b: number, operator: '+' | '-' | '×' | '÷') => {
    if (operator === '+') return a + b;
    if (operator === '-') return a - b;
    if (operator === '×') return a * b;
    return b === 0 ? 0 : a / b;
  };

  const chooseOp = (nextOp: '+' | '-' | '×' | '÷') => {
    const val = parseFloat(display);
    if (stored !== null && op && !fresh) {
      const res = compute(stored, val, op);
      setStored(res);
      setDisplay(String(Number(res.toFixed(6))));
    } else {
      setStored(val);
    }
    setOp(nextOp);
    setFresh(true);
  };

  const evaluate = () => {
    if (stored === null || !op) return;
    const res = compute(stored, parseFloat(display), op);
    setDisplay(String(Number(res.toFixed(6))));
    setStored(null);
    setOp(null);
    setFresh(true);
  };

  const clear = () => {
    setDisplay('0');
    setStored(null);
    setOp(null);
    setFresh(true);
  };

  const keys: { label: string; style: string; onClick: () => void; span?: boolean }[] = [
    { label: 'AC', style: 'bg-zinc-400 text-zinc-950', onClick: clear },
    {
      label: '+/-',
      style: 'bg-zinc-400 text-zinc-950',
      onClick: () => setDisplay((d) => String(-parseFloat(d))),
    },
    {
      label: '%',
      style: 'bg-zinc-400 text-zinc-950',
      onClick: () => setDisplay((d) => String(parseFloat(d) / 100)),
    },
    { label: '÷', style: 'bg-amber-500 text-white', onClick: () => chooseOp('÷') },
    { label: '7', style: 'bg-zinc-800 text-white', onClick: () => inputDigit('7') },
    { label: '8', style: 'bg-zinc-800 text-white', onClick: () => inputDigit('8') },
    { label: '9', style: 'bg-zinc-800 text-white', onClick: () => inputDigit('9') },
    { label: '×', style: 'bg-amber-500 text-white', onClick: () => chooseOp('×') },
    { label: '4', style: 'bg-zinc-800 text-white', onClick: () => inputDigit('4') },
    { label: '5', style: 'bg-zinc-800 text-white', onClick: () => inputDigit('5') },
    { label: '6', style: 'bg-zinc-800 text-white', onClick: () => inputDigit('6') },
    { label: '-', style: 'bg-amber-500 text-white', onClick: () => chooseOp('-') },
    { label: '1', style: 'bg-zinc-800 text-white', onClick: () => inputDigit('1') },
    { label: '2', style: 'bg-zinc-800 text-white', onClick: () => inputDigit('2') },
    { label: '3', style: 'bg-zinc-800 text-white', onClick: () => inputDigit('3') },
    { label: '+', style: 'bg-amber-500 text-white', onClick: () => chooseOp('+') },
    { label: '0', style: 'bg-zinc-800 text-white', onClick: () => inputDigit('0'), span: true },
    { label: '.', style: 'bg-zinc-800 text-white', onClick: () => inputDigit('.') },
    { label: '=', style: 'bg-amber-500 text-white', onClick: evaluate },
  ];

  return (
    <div className="flex flex-col h-full justify-between gap-2">
      <div className="rounded-xl bg-black/55 border border-white/10 px-3 py-3 text-right">
        <div className="text-[10px] text-zinc-400 font-mono-tabular h-3.5">
          {stored !== null && op ? `${stored} ${op}` : ''}
        </div>
        <div className="font-mono-tabular text-2xl font-bold text-white truncate">{display}</div>
      </div>

      <div className="grid grid-cols-4 gap-1.5 flex-1">
        {keys.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={k.onClick}
            className={`${k.style} ${k.span ? 'col-span-2' : ''} rounded-xl text-xs font-bold hover:brightness-110 active:scale-95 transition-transform`}
          >
            {k.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- 15. Clock & Lap Stopwatch App ---------- */

function DuoClockApp({ hud }: { hud: HUDSnapshot }) {
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);

  useEffect(() => {
    if (!running) return;
    const start = performance.now() - elapsedMs;
    const id = window.setInterval(() => {
      setElapsedMs(performance.now() - start);
    }, 45);
    return () => window.clearInterval(id);
  }, [running]);

  const fmt = (ms: number) => {
    const mins = Math.floor(ms / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    const cs = Math.floor((ms % 1000) / 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-full gap-2.5">
      <div className="rounded-xl bg-white/6 border border-white/10 p-2.5 flex items-center justify-between">
        <div>
          <div className="text-[9px] uppercase tracking-wider text-zinc-400">Solana Bay Local</div>
          <div className="text-xs font-semibold text-white">{hud.districtName}</div>
        </div>
        <div className="font-mono-tabular text-lg font-bold text-amber-300">{hud.timeFormatted}</div>
      </div>

      <div className="rounded-2xl bg-black/50 border border-white/12 p-3 text-center space-y-2.5">
        <div className="text-[9px] uppercase tracking-widest text-zinc-400">Speed Run Stopwatch</div>
        <div className="font-mono-tabular text-2xl font-bold text-white">{fmt(elapsedMs)}</div>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 ${
              running ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-zinc-950'
            }`}
          >
            {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{running ? 'Stop' : 'Start'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (elapsedMs > 0) setLaps((prev) => [elapsedMs, ...prev.slice(0, 5)]);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-white/12 hover:bg-white/20 text-[10px] font-semibold text-white"
          >
            Lap
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setElapsedMs(0);
              setLaps([]);
            }}
            className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-zinc-300"
            aria-label="Reset stopwatch"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
        {laps.map((l, idx) => (
          <div
            key={`${l}_${idx}`}
            className="rounded-lg bg-white/5 border border-white/8 px-2.5 py-1 flex items-center justify-between text-[10px] font-mono-tabular"
          >
            <span className="text-zinc-400">Lap {laps.length - idx}</span>
            <span className="text-white font-semibold">{fmt(l)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Main Foldable iPhone Duo Chassis (iOS 27) + 3D Flip + Hands ---------- */

export function IPhoneDuo({
  hud,
  engine,
  unfolded,
  photos,
  posts,
  chats,
  onToggleFold,
  onAddPhoto,
  onDeletePhoto,
  onAddPost,
  onToggleLikePost,
  onAddCommentPost,
  onSendWhatsApp,
  onMarkChatRead,
  onClose,
}: IPhoneDuoProps) {
  const [activeApp, setActiveApp] = useState<DuoAppId>('home');
  const [splitView, setSplitView] = useState<boolean>(true);
  const [flipPhase, setFlipPhase] = useState<'idle' | 'opening' | 'closing'>('idle');
  const prevUnfoldedRef = useRef(unfolded);

  const totalUnreadWhatsApp = useMemo(
    () => chats.reduce((sum, c) => sum + c.unread, 0),
    [chats]
  );

  // Trigger realistic 3D book-hinge flipping animation + tactile click whenever unfolded toggles
  useEffect(() => {
    if (prevUnfoldedRef.current !== unfolded) {
      prevUnfoldedRef.current = unfolded;
      setFlipPhase(unfolded ? 'opening' : 'closing');
      engine.audio.playUIClick('click');
      const timer = window.setTimeout(() => setFlipPhase('idle'), 580);
      return () => window.clearTimeout(timer);
    }
  }, [unfolded, engine]);

  useEffect(() => {
    if (activeApp !== 'camera') {
      engine.setPhoneCameraMode('off', 1);
    }
  }, [activeApp, engine]);

  const dockApps = APP_LIST.filter((a) => DOCK_APP_IDS.includes(a.id));

  const renderAppBody = (app: Exclude<DuoAppId, 'home'>, compact = false) => {
    switch (app) {
      case 'browser':
        return <DuoBrowserApp />;
      case 'whatsapp':
        return (
          <DuoWhatsAppApp
            chats={chats}
            engine={engine}
            onSendWhatsApp={onSendWhatsApp}
            onMarkChatRead={onMarkChatRead}
          />
        );
      case 'youtube':
        return <DuoYouTubeApp />;
      case 'instagram':
        return (
          <DuoInstagramApp
            hud={hud}
            photos={photos}
            posts={posts}
            onAddPost={onAddPost}
            onToggleLikePost={onToggleLikePost}
            onAddCommentPost={onAddCommentPost}
          />
        );
      case 'maps':
        return <DuoMapsApp hud={hud} engine={engine} compact={compact} />;
      case 'camera':
        return (
          <DuoCameraApp
            engine={engine}
            hud={hud}
            photos={photos}
            onAddPhoto={onAddPhoto}
            onDeletePhoto={onDeletePhoto}
          />
        );
      case 'garage':
        return <DuoGarageApp hud={hud} engine={engine} />;
      case 'phone':
        return <DuoPhoneApp hud={hud} engine={engine} />;
      case 'missions':
        return <DuoMissionsApp hud={hud} engine={engine} />;
      case 'wallet':
        return <DuoWalletApp hud={hud} engine={engine} />;
      case 'music':
        return <DuoMusicApp hud={hud} engine={engine} />;
      case 'weather':
        return <DuoWeatherApp hud={hud} engine={engine} />;
      case 'notes':
        return <DuoNotesApp />;
      case 'calculator':
        return <DuoCalculatorApp />;
      case 'clock':
        return <DuoClockApp hud={hud} />;
      case 'settings':
        return <DuoSettingsApp hud={hud} engine={engine} />;
    }
  };

  return (
    <div
      className="fixed bottom-3 inset-x-0 mx-auto w-fit sm:inset-x-auto sm:bottom-8 sm:right-14 z-30 duo-stage duo-enter max-w-[calc(100vw-1rem)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="relative duo-hand-idle">
        {/* Realistic Hands Gripping Behind the Phone (desktop/tablet) */}
        <div className="hidden sm:block">
          <HoldingHandsBehind unfolded={unfolded} />
        </div>

        {/* Brushed Titanium Foldable Hardware Frame */}
        <div
          className={`duo-chassis relative z-10 rounded-[26px] sm:rounded-[30px] p-[4px] sm:p-[5px] shadow-[0_30px_76px_rgba(0,0,0,0.78)] border border-white/28 ${
            unfolded
              ? 'w-[min(656px,calc(100vw-1rem))] h-[min(468px,calc(100dvh-4.75rem))]'
              : 'w-[min(340px,calc(100vw-1rem))] h-[min(476px,calc(100dvh-4.75rem))]'
          } ${
            flipPhase === 'opening'
              ? 'duo-flip-open'
              : flipPhase === 'closing'
              ? 'duo-flip-close'
              : ''
          }`}
        >
          {/* Outer Titanium Hinge Caps */}
          {unfolded ? (
            <>
              <div className="pointer-events-none absolute -top-[2px] left-1/2 -translate-x-1/2 w-14 h-[5px] rounded-full duo-hinge-seam border border-white/25" />
              <div className="pointer-events-none absolute -bottom-[2px] left-1/2 -translate-x-1/2 w-14 h-[5px] rounded-full duo-hinge-seam border border-white/25" />
            </>
          ) : (
            <div className="pointer-events-none absolute top-10 bottom-10 -left-[3px] w-[4px] rounded-full duo-hinge-seam border border-white/25" />
          )}

          {/* Side Tactile Titanium Buttons */}
          <div className="pointer-events-none absolute top-20 -right-[3px] w-[3px] h-10 rounded-r bg-zinc-400/75" />
          <div className="pointer-events-none absolute top-34 -right-[3px] w-[3px] h-14 rounded-r bg-zinc-500/75" />

          {/* Interactive Frame Header Controls (Flip/Unfold Hinge + Split View + Close) */}
          <div className="absolute -top-11 right-1 z-40 flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleFold}
              className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950/95 hover:bg-zinc-900 border border-white/25 text-xs font-medium text-zinc-100 shadow-lg transition-colors cursor-pointer"
            >
              {unfolded ? (
                <Minimize2 className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>{unfolded ? 'Fold 5.4"' : 'Unfold 7.6"'}</span>
            </button>

            {unfolded && activeApp !== 'home' && activeApp !== 'maps' && (
              <button
                type="button"
                onClick={() => setSplitView((s) => !s)}
                className={`min-h-[38px] flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium shadow-lg transition-colors cursor-pointer ${
                  splitView
                    ? 'bg-white text-zinc-950 border-white'
                    : 'bg-zinc-950/95 text-zinc-200 border-white/25 hover:bg-zinc-900'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>Split</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close iPhone Duo"
              className="min-w-[38px] min-h-[38px] rounded-lg bg-zinc-950/95 hover:bg-zinc-900 border border-white/25 flex items-center justify-center text-zinc-200 hover:text-white shadow-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Inner OLED Glass Display Surface */}
          <div className="relative w-full h-full rounded-[25px] overflow-hidden bg-gradient-to-br from-slate-900 via-zinc-950 to-indigo-950/85 text-zinc-100 flex flex-col border border-black/80">
            {/* Specular Light Glint Sweeping Across Glass During 3D Hinge Flip */}
            {flipPhase !== 'idle' && (
              <div
                key={`glint_${flipPhase}`}
                className="duo-glint pointer-events-none absolute inset-y-0 w-24 z-30 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              />
            )}

            {/* Subtle Center Crease Reflection when Unfolded */}
            {unfolded && (
              <div className="duo-crease-reflection absolute inset-y-0 left-1/2 -translate-x-1/2 w-7 z-20" />
            )}

            {/* iOS 27 Top Status Bar + Side-Aligned Dynamic Island */}
            <div className="relative z-10 px-4 pt-2.5 pb-1.5 flex items-center justify-between text-[10px] font-mono-tabular text-zinc-200 shrink-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold">{hud.timeFormatted}</span>
                {!unfolded && (
                  <div className="h-4 w-16 rounded-full bg-black border border-white/10 flex items-center justify-end px-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-700 ring-1 ring-slate-500/60" />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {unfolded && (
                  <div className="h-4 w-20 rounded-full bg-black border border-white/10 flex items-center justify-between px-2 mr-1">
                    <span className="text-[8px] font-sans text-zinc-400 truncate">
                      {activeApp === 'home' ? 'iOS 27' : activeApp.toUpperCase()}
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-700 ring-1 ring-slate-500/60" />
                  </div>
                )}
                <span className="font-sans font-semibold text-[9px] tracking-tight text-zinc-300">5G</span>
                <div className="flex items-center gap-0.5">
                  <div className="w-5 h-2.5 rounded-[3px] border border-zinc-400 p-[1px]">
                    <div className="w-[84%] h-full bg-emerald-400 rounded-[1px]" />
                  </div>
                </div>
              </div>
            </div>

            {/* Main Display Area */}
            {unfolded ? (
              /* ---------- UNFOLDED 7.6" DUAL-PANE INNER DISPLAY ---------- */
              <div className="relative z-10 flex-1 min-h-0 flex">
                {activeApp === 'home' ? (
                  <>
                    {/* Left Leaf: iOS 27 Today View Widgets */}
                    <div
                      className={`duo-leaf-left w-1/2 h-full p-3.5 pr-4 flex flex-col justify-between gap-2.5 border-r border-white/8 ${
                        flipPhase === 'opening' ? 'duo-leaf-unfolding-left' : ''
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="rounded-2xl bg-gradient-to-br from-sky-900/75 to-zinc-950 border border-white/12 p-2.5">
                          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-sky-200/80">
                            <span>{hud.protagonistName}</span>
                            <span className="capitalize text-amber-300">{hud.weather}</span>
                          </div>
                          <div className="font-gta text-2xl text-white leading-tight mt-0.5">
                            {hud.timeFormatted} · {hud.districtName}
                          </div>
                        </div>

                        {/* Quick Command Center (Replaces cluttered HUD buttons!) */}
                        <div className="rounded-2xl bg-zinc-900/90 border border-white/10 p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between text-[9px] font-gta tracking-widest text-amber-300">
                            <span>QUICK COMMAND CENTER</span>
                            <Compass className="w-3 h-3 text-amber-400" />
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[10px] font-semibold">
                            <button
                              type="button"
                              onClick={() => engine.switchProtagonist()}
                              className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-amber-400 hover:text-zinc-950 text-white text-left truncate cursor-pointer"
                            >
                              Hero [N]
                            </button>
                            <button
                              type="button"
                              onClick={() => engine.callKingKong()}
                              className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-amber-400 hover:text-zinc-950 text-amber-200 text-left truncate cursor-pointer"
                            >
                              King Kong [K]
                            </button>
                            <button
                              type="button"
                              onClick={() => engine.summonSheruRollsRoyce()}
                              className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-amber-400 hover:text-zinc-950 text-zinc-100 text-left truncate cursor-pointer"
                            >
                              Rolls VIP [=]
                            </button>
                            <button
                              type="button"
                              onClick={() => engine.callMechanicDelivery('lamborghini_revuelto')}
                              className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-amber-400 hover:text-zinc-950 text-rose-200 text-left truncate cursor-pointer"
                            >
                              Lambo Drop
                            </button>
                            <button
                              type="button"
                              onClick={() => engine.callGodzilla()}
                              className="px-2 py-1.5 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-400 hover:text-zinc-950 border border-fuchsia-400/40 text-fuchsia-200 text-left truncate cursor-pointer"
                            >
                              SpaceGodzilla [8]
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                engine.teleportToDistrict(665, 0, -155, Math.PI, 'Titan Kaiju Battle Arena');
                                engine.startTitanArenaMatch();
                              }}
                              className="px-2 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-400 hover:text-zinc-950 border border-rose-400/40 text-rose-200 text-left truncate cursor-pointer"
                            >
                              Kong vs Zilla
                            </button>
                            <button
                              type="button"
                              onClick={() => engine.teleportToDistrict(395, 0, -455, 0, 'Avengers Tower Stark Plaza')}
                              className="px-2 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-400 hover:text-zinc-950 border border-sky-400/40 text-sky-200 text-left truncate cursor-pointer"
                            >
                              Avengers Base
                            </button>
                            <button
                              type="button"
                              onClick={() => engine.teleportToDistrict(224, 0.5, 65, -Math.PI / 2, 'Golden Coast Yacht Marina')}
                              className="px-2 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-400 hover:text-zinc-950 border border-cyan-400/40 text-cyan-200 text-left truncate cursor-pointer"
                            >
                              Yacht Marina
                            </button>
                            <button
                              type="button"
                              onClick={() => engine.startAutoDriveToWaypoint(-2380, -8400, 'Quantum 10,000 KM/H Track')}
                              className="px-2 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-400 hover:text-zinc-950 border border-indigo-400/40 text-indigo-200 text-left truncate cursor-pointer"
                            >
                              10K Track
                            </button>
                            <button
                              type="button"
                              onClick={() => engine.startAutoDriveToWaypoint(1286, -70, 'BJP Mega Emporium, Kerala')}
                              className="px-2 py-1.5 rounded-lg bg-orange-500/20 hover:bg-orange-400 hover:text-zinc-950 border border-orange-400/40 text-orange-200 text-left truncate cursor-pointer"
                            >
                              BJP Kerala
                            </button>
                          </div>
                        </div>

                        {/* Stark Armory Quick Suit Equip */}
                        <div className="rounded-2xl bg-zinc-900/90 border border-sky-400/25 p-2 space-y-1">
                          <div className="flex items-center justify-between text-[9px] font-gta tracking-widest text-sky-300">
                            <span>AVENGERS SUIT ARMORY</span>
                            {hud.activeSuit !== 'none' && (
                              <button
                                type="button"
                                onClick={() => engine.equipAvengersSuit('none')}
                                className="text-rose-300 hover:text-rose-200 cursor-pointer"
                              >
                                Unequip
                              </button>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {(Object.keys(AVENGERS_SUIT_CATALOG) as Exclude<AvengersSuitId, 'none'>[]).map((sid) => {
                              const s = AVENGERS_SUIT_CATALOG[sid];
                              const active = hud.activeSuit === sid;
                              return (
                                <button
                                  key={sid}
                                  type="button"
                                  onClick={() => engine.equipAvengersSuit(active ? 'none' : sid)}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-sky-400 text-zinc-950 border-white'
                                      : 'bg-white/6 hover:bg-white/15 text-zinc-200 border-white/10'
                                  }`}
                                >
                                  {s.name.replace(' Suit', '').replace('The Incredible ', '')}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-zinc-900/90 border border-white/10 p-2.5 flex items-center justify-between">
                        <div>
                          <div className="text-[9px] uppercase tracking-wider text-zinc-400">Wallet / Bank</div>
                          <div className="font-mono-tabular text-xs font-bold text-emerald-400">
                            ${hud.wallet.toLocaleString()}{' '}
                            <span className="text-zinc-400 font-normal">/ ${hud.bankBalance.toLocaleString()}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveApp('wallet')}
                          className="px-2.5 py-1 rounded-lg bg-white/12 hover:bg-white/22 text-[10px] font-semibold text-white cursor-pointer"
                        >
                          Wallet
                        </button>
                      </div>
                    </div>

                    {/* Right Leaf: Colorful 15-App Grid + Glossy Dock */}
                    <div
                      className={`duo-leaf-right w-1/2 h-full p-3.5 pl-4 flex flex-col justify-between gap-2 min-h-0 ${
                        flipPhase === 'opening' ? 'duo-leaf-unfolding-right' : ''
                      }`}
                    >
                      <div className="grid grid-cols-4 gap-x-2 gap-y-2 pt-0.5 overflow-y-auto pr-0.5">
                        {APP_LIST.map((app) => (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => setActiveApp(app.id)}
                            className="relative flex flex-col items-center gap-1 group"
                          >
                            <div className="relative rounded-xl shadow-md group-hover:scale-108 active:scale-95 transition-transform">
                              {app.renderIcon(40)}
                              {app.id === 'whatsapp' && totalUnreadWhatsApp > 0 && (
                                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center shadow">
                                  {totalUnreadWhatsApp}
                                </span>
                              )}
                            </div>
                            <span className="text-[9px] font-medium text-zinc-200 truncate max-w-full">
                              {app.label}
                            </span>
                          </button>
                        ))}
                      </div>

                      <div className="rounded-2xl bg-zinc-900/95 border border-white/15 p-2 flex items-center justify-around shadow-inner">
                        {dockApps.map((app) => (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => setActiveApp(app.id)}
                            className="relative hover:scale-108 active:scale-95 transition-transform"
                            title={app.label}
                          >
                            {app.renderIcon(36)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : splitView && activeApp !== 'maps' ? (
                  <>
                    <div
                      className={`duo-leaf-left w-1/2 h-full p-3 pr-4 border-r border-white/8 flex flex-col min-h-0 ${
                        flipPhase === 'opening' ? 'duo-leaf-unfolding-left' : ''
                      }`}
                    >
                      <DuoMapsApp hud={hud} engine={engine} compact />
                    </div>
                    <div
                      className={`duo-leaf-right w-1/2 h-full p-3 pl-4 flex flex-col min-h-0 ${
                        flipPhase === 'opening' ? 'duo-leaf-unfolding-right' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setActiveApp('home')}
                          className="flex items-center gap-1 text-[11px] font-medium text-zinc-300 hover:text-white"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          <span>Home</span>
                        </button>
                        <span className="text-[11px] font-semibold capitalize text-white">{activeApp}</span>
                      </div>
                      <div className="flex-1 min-h-0">{renderAppBody(activeApp)}</div>
                    </div>
                  </>
                ) : (
                  <div className="w-full h-full p-3.5 flex flex-col min-h-0">
                    <div className="flex items-center justify-between mb-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveApp('home')}
                        className="flex items-center gap-1 text-xs font-medium text-zinc-300 hover:text-white"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Home</span>
                      </button>
                      <span className="text-xs font-semibold capitalize text-white">{activeApp}</span>
                      <div className="w-12" />
                    </div>
                    <div className="flex-1 min-h-0">{renderAppBody(activeApp)}</div>
                  </div>
                )}
              </div>
            ) : (
              /* ---------- FOLDED 5.4" PASSPORT COVER DISPLAY ---------- */
              <div className="relative z-10 flex-1 min-h-0 flex">
                {activeApp === 'home' ? (
                  <div className="flex-1 flex h-full p-3 gap-2 min-h-0">
                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div className="rounded-2xl bg-gradient-to-br from-sky-500/20 to-indigo-900/25 border border-white/12 px-3 py-2">
                        <div className="flex items-center justify-between">
                          <span className="font-display text-lg font-bold text-white leading-none">
                            {hud.timeFormatted}
                          </span>
                          <span className="text-[9px] capitalize text-amber-300">{hud.weather}</span>
                        </div>
                        <div className="text-[10px] text-zinc-300 truncate mt-1">{hud.districtName}</div>
                      </div>

                      <div className="grid grid-cols-3 gap-x-1.5 gap-y-2 py-1.5 overflow-y-auto">
                        {APP_LIST.map((app) => (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => setActiveApp(app.id)}
                            className="relative flex flex-col items-center gap-0.5 p-1 rounded-xl hover:bg-white/6 transition-colors"
                          >
                            <div className="relative">
                              {app.renderIcon(36)}
                              {app.id === 'whatsapp' && totalUnreadWhatsApp > 0 && (
                                <span className="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-1 rounded-full bg-rose-500 text-white text-[8px] font-bold flex items-center justify-center shadow">
                                  {totalUnreadWhatsApp}
                                </span>
                              )}
                            </div>
                            <span className="text-[9px] font-medium text-zinc-200 truncate max-w-full">
                              {app.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Side-Mounted Frosted Dock */}
                    <div className="w-12 rounded-2xl bg-zinc-900/95 border border-white/14 py-2 flex flex-col items-center justify-around shrink-0">
                      {dockApps.map((app) => (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => setActiveApp(app.id)}
                          title={app.label}
                          className="hover:scale-108 active:scale-95 transition-transform"
                        >
                          {app.renderIcon(32)}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col p-3 min-h-0">
                    <div className="flex items-center justify-between mb-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveApp('home')}
                        className="flex items-center gap-1 text-[11px] font-medium text-zinc-300 hover:text-white"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Home</span>
                      </button>
                      <span className="text-[11px] font-semibold capitalize text-white">{activeApp}</span>
                      <div className="w-8" />
                    </div>
                    <div className="flex-1 min-h-0">{renderAppBody(activeApp, true)}</div>
                  </div>
                )}
              </div>
            )}

            {/* Home Gesture Pill */}
            <div className="relative z-10 py-1.5 flex justify-center shrink-0">
              <button
                type="button"
                onClick={() => setActiveApp('home')}
                aria-label="Return to iPhone Duo Home Screen"
                className="w-24 h-1 rounded-full bg-white/40 hover:bg-white/75 transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Realistic Foreground Thumbs Resting Naturally on Titanium Rails */}
        <HoldingThumbsFront unfolded={unfolded} />
      </div>
    </div>
  );
}
