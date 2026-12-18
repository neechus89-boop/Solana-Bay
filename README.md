# Project Vice City (Solana Bay Open World)

> **Documentation Scope & Accuracy Notice:** This document was compiled directly from an inspection of the existing repository source code. Implemented capabilities, partially implemented or stubbed systems, unused legacy components, known bugs, and proposed future roadmap items are explicitly separated. Any detail that cannot be verified from source code is marked as `unknown`.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [Project Structure](#3-project-structure)
4. [Current Game Features](#4-current-game-features)
5. [Graphics and Rendering](#5-graphics-and-rendering)
6. [Game Controls](#6-game-controls)
7. [Game Architecture](#7-game-architecture)
8. [Dependencies](#8-dependencies)
9. [Running the Project](#9-running-the-project)
10. [Known Issues](#10-known-issues)
11. [Future Development Roadmap](#11-future-development-roadmap)
12. [Technical Notes for Future AI Coding Agents](#12-technical-notes-for-future-ai-coding-agents)

---

## 1. Project Overview

- **Project Name:** **Project Vice City** (`metadata.json` `"name"`, HTML title `Project Vice City — Solana Bay Open World` in `index.html`). The package manifest (`package.json`) retains the template identifier `"name": "react-example"`.
- **Game Concept:** A browser-based 3D open-world coastal sandbox set in the fictional city of **Solana Bay**. Players explore a ~4.2 km × 4.2 km coastal metropolis featuring a dense **Neon Boardwalk & Market Street** hub, beaches, an offshore island, a canyon, a restricted military airbase, a Pro Drift arena, a 9 km Autobahn ring, and supersonic Mach 1000 salt flats. Gameplay blends GTA-style driving, flying, boating, enterable interiors, combat, economy/stock trading, missions, and an interactive foldable in-game smartphone (**iPhone Duo**) with superhero traversal (**Spider-Man** web-swinging, web-zipping, wall-climbing), dual protagonists (**Spider-Man** & **Maya Vance**), and a friendly rideable **King Kong**.
- **Current Development Status:** **Playable Prototype / Feature-Rich Vertical Slice.** Core 3D rendering, movement, vehicles, world geometry, interiors, audio, HUD, and smartphone apps are functional and playable in the browser. However, the project still relies on 100% procedural 3D meshes and procedural Web Audio, includes stubbed/disabled legacy systems (`PoliceAI.ts`), orphaned legacy UI files (`IPhone18ProMax.tsx`, `PauseModal.tsx`, `PhoneGoogleMap.tsx`), incomplete save persistence for newer systems, and no automated test suite.
- **Main Technologies:** TypeScript, React 19, Vite 8, Tailwind CSS v4, Three.js (`0.187.0`, WebGL2), Rapier3D WASM (`@dimforge/rapier3d-compat`), Express 4, and Web Audio API.

---

## 2. Technology Stack

| Category | Technology | Declared Version (`package.json`) | Lockfile Version (`bun.lock`) | Notes |
| --- | --- | --- | --- | --- |
| **3D Engine** | Three.js (`three`) | `^0.187.0` | `0.187.0` | Uses WebGL2 via `THREE.WebGLRenderer` and `three/examples/jsm/*` addons (`EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`, `ShaderPass`, `RoomEnvironment`, `RoundedBoxGeometry`). |
| **Language** | TypeScript (`typescript`) | `^7.0.2` | `7.0.2` | All client (`src/`) and server (`server.ts`) code is written in `.ts` / `.tsx`. `tsconfig.json` targets `ES2022` with `moduleResolution: "bundler"` and `noEmit: true` (`strict` is not enabled). |
| **UI Framework** | React & React DOM | `^19.0.1` | `19.3.1` | Renders HUD, menus, modals, mobile touch controls, and the foldable iPhone Duo overlay above the WebGL canvas. |
| **Build Tool** | Vite (`vite`) | `^8.3.0` | `8.3.8` | Mounted as dev middleware inside `server.ts` (`vite.createServer`), and outputs static production bundles to `dist/` via `vite build`. |
| **Styling** | Tailwind CSS (`tailwindcss`, `@tailwindcss/vite`) | `^4.3.3` | `4.3.5` | Imported via `@import "tailwindcss";` in `src/index.css` along with custom fold-hinge CSS animations and Google Fonts (`Inter`, `Space Grotesk`, `JetBrains Mono`). |
| **Rendering Technology** | WebGL2 (`THREE.WebGLRenderer`) | N/A | N/A | Hardware-accelerated WebGL2 with `ACESFilmicToneMapping`, `SRGBColorSpace`, 4× MSAA half-float `EffectComposer` target (on capable GPUs), custom GLSL shaders (sky dome, animated ocean, `CinematicPostPass`), and automatic Software GL fallback pacing. |
| **Physics Libraries** | Rapier3D (`@dimforge/rapier3d-compat`) + Custom Physics | `^0.21.0` | `0.21.0` | Hybrid model: Rapier3D WASM simulates 78 dynamic knockable street props against a heightfield + kinematic player/vehicle/Kong proxies (within `[-560, 560]`). Player movement, vehicles, aircraft, boats, buildings, interiors, and Neon Boardwalk props use custom analytical collision/kinematics. |
| **Backend Server** | Express (`express`) + `tsx` | `^4.21.2` / `^4.21.0` | `4.22.3` / `4.23.15` | `server.ts` serves both Vite (dev) / `dist/` (prod) and REST proxy endpoints (`/api/suggest`, `/api/search`, `/api/browse`, `/api/chat`) on port `3000`. |
| **Icons** | Lucide React (`lucide-react`) | `^0.546.0` | `0.546.0` | UI iconography across HUD, menus, shops, and smartphone apps. |
| **Other Installed Libraries** | `@google/genai`, `@vis.gl/react-google-maps`, `motion`, `dotenv` | See Section 8 | See Section 8 | `@google/genai` backs `/api/chat` (only referenced by orphaned `IPhone18ProMax.tsx`); `@vis.gl/react-google-maps` is only used by orphaned `PhoneGoogleMap.tsx`; `motion` is currently unused. |

---

## 3. Project Structure

### Complete Folder and File Tree

```text
/
├── .env.example                                  # Environment variable template (GEMINI_API_KEY, APP_URL, VITE_GOOGLE_MAPS_API_KEY)
├── .gitignore                                    # Git ignore rules
├── bun.lock                                      # Bun dependency lockfile
├── favicon.ico                                   # Root favicon
├── index.html                                    # HTML entry point & Google Fonts loader
├── metadata.json                                 # App metadata (name, description, capabilities)
├── package.json                                  # Manifest, scripts, and dependencies
├── server.ts                                     # Express 4 server + Vite dev middleware + web/AI API routes
├── tsconfig.json                                 # TypeScript compiler configuration
├── vite.config.ts                                # Vite configuration (React + Tailwind v4 plugins, @ alias)
├── public/
│   └── favicon.ico                               # Static public favicon
└── src/
    ├── App.tsx                                   # Top-level React shell mounting GameEngine canvas & UI overlays
    ├── index.css                                 # Tailwind v4 entry, font utilities, iPhone Duo 3D fold animations
    ├── main.tsx                                  # React 19 createRoot mount entry point
    ├── assets/
    │   └── images/
    │       ├── coastal_drift_poster_1796478654378.jpg   # Billboard & Main Menu raster texture
    │       ├── mach_hyperjet_car_1796478652398.jpg      # Billboard & Main Menu raster texture
    │       ├── motorsport_cafe_mural_1796478655666.jpg  # Billboard & Main Menu raster texture
    │       └── solana_bay_billboard_1796478654332.jpg   # Billboard & Main Menu raster texture
    ├── components/
    │   ├── DialogueModal.tsx                     # NPC conversation modal overlay
    │   ├── DuoBrowserApp.tsx                     # Live web search/news/video/reader browser app inside iPhone Duo
    │   ├── GameHUD.tsx                           # Primary in-game HUD (health, speed, drift, weapons, rep, prompts, alerts)
    │   ├── IPhone18ProMax.tsx                    # [ORPHANED LEGACY] Previous smartphone UI (not imported by App.tsx)
    │   ├── IPhoneDuo.tsx                         # Active foldable dual-screen smartphone (16 built-in apps)
    │   ├── InventoryModal.tsx                    # Player backpack, food/item usage, outfit switching, stats
    │   ├── MainMenu.tsx                          # Title screen, spawn district picker, visual showcase, controls & settings
    │   ├── MapModal.tsx                          # Full-screen interactive 2D city map with waypoints & fast travel
    │   ├── Minimap.tsx                           # Circular real-time radar minimap in the HUD
    │   ├── MobileControls.tsx                    # Touch joystick + context-sensitive driving/flying/Kong/combat pads
    │   ├── PauseModal.tsx                        # [ORPHANED LEGACY] Standalone pause modal (not imported by App.tsx)
    │   ├── PhoneGoogleMap.tsx                    # [ORPHANED LEGACY] Google Maps wrapper (only imported by IPhone18ProMax.tsx)
    │   └── ShopModal.tsx                         # Multi-purpose modal for all shops, bank, realty, hangar, armory, garage, safehouse
    └── game/
        ├── AudioManager.ts                       # Procedural Web Audio synthesizer (engines, weapons, Spider-Man, Kong, 5 radio stations)
        ├── CameraController.ts                   # FPV, 3rd-person chase, hood, cinematic, shoulder-swap aim & phone camera lenses
        ├── CinematicPostPass.ts                  # Custom GLSL post-processing shader (CAS sharpening, depth AO, Vice City grade, Focus rim)
        ├── EconomyManager.ts                     # Cash/bank balances, ledger, properties, dividends, inventory, live 5-ticker stock market
        ├── GameEngine.ts                         # Master game orchestrator, fixed/variable tick loop, input handlers, HUD snapshots
        ├── KingKongManager.ts                    # Friendly rideable King Kong mesh, procedural animation, summon/mount/leap/smash
        ├── MissionManager.ts                     # 7 structured city contracts/trials with waypoints, timers, and payouts
        ├── NeonBoardwalkDistrict.ts              # Dense Neon Boardwalk & Market Street hub (props, CCTV, alleys, refuel bays, ATMs)
        ├── NPCManager.ts                         # Active pedestrians (phone-filming, fleeing, combat), 4-member crew AI, 180 instanced peds
        ├── PhysicsWorld.ts                       # Rapier3D WASM physics wrapper for 78 dynamic street props + kinematic proxies
        ├── PlayerController.ts                   # Dual-protagonist movement, animations, swimming, Spider-Man web/climb physics, Focus meter
        ├── PoliceAI.ts                           # Stubbed/disabled police manager (retained for interface compatibility)
        ├── SaveManager.ts                        # localStorage persistence helper (`vice_city_solana_bay_save_v1`)
        ├── StreetReputationSystem.ts             # Witness & CCTV-based Street Heat (0–5) and outfit/vehicle profile disguise tracking
        ├── VFXManager.ts                         # Pooled particle systems (drift smoke, nitro flames, sparks, shells, explosions, webs)
        ├── VehicleManager.ts                     # 30+ vehicle specs, traffic AI, Pro Drift physics, boats, aircraft, tank, doors, fuel, trunks
        ├── WeaponManager.ts                      # 6 weapons, 2-gun grounded carry limit, vehicle trunk weapon vault, ballistics & reload
        ├── WeatherManager.ts                     # Day/night cycle, GLSL sky dome, sun/moon/fill lights, clouds, stars, rain, lightning, fog
        ├── WorldManager.ts                       # Terrain, roads, ocean, 34 districts, 19 interiors, 4 instanced mega-boroughs, spatial grids
        ├── models.ts                             # 100% procedural 3D mesh builders (vehicles, characters, outfits, Spider-Man suit, weapons)
        ├── textures.ts                           # Procedural HTML5 canvas texture generators (wet asphalt, facades, billboards, foliage, water)
        └── types.ts                              # Shared TypeScript interfaces, district maps, catalogs (vehicles, weapons, shops, missions, outfits)
```

### Main Game Entry Points

1. **Server Entry Point:** `server.ts` — Starts the Express 4 HTTP server on `process.env.PORT || 3000`, mounts Vite dev middleware in development (or serves `dist/` in production), and registers the `/api/*` backend routes.
2. **Browser Entry Point:** `index.html` → `src/main.tsx` → `src/App.tsx`.
3. **Engine Entry Point:** `src/App.tsx` mounts a full-viewport `<div ref={containerRef} />`, instantiates `new GameEngine(containerRef.current, callbacks)`, and synchronizes React UI overlays from throttled `HUDSnapshot` updates emitted by `GameEngine.ts`.

---

## 4. Current Game Features

Each feature below is explicitly labeled as **Implemented**, **Partially Implemented**, or **Missing** based on verified source code.

### 4.1 Player Movement & Dual Protagonists

| Feature | Status | Code Evidence & Details |
| --- | --- | --- |
| Walking, sprinting, crouching, jumping, dodge-rolling | **Implemented** | `PlayerController.ts` handles camera-relative WASD locomotion, stamina-consuming sprinting, crouching, jumping, dodge rolls, and ground/heightfield alignment. |
| Swimming & ocean buoyancy | **Implemented** | `PlayerController.ts` detects `WATER_LEVEL = -1.6` and switches into water buoyancy/swimming animation when entering the ocean. |
| Spider-Man web-swinging (pendulum physics) | **Implemented** | `PlayerController.ts` + `GameEngine.ts`: Holding `Q` or `Right-Click` (unarmed) anchors a visible 3D web line to nearby skyscrapers or overhead sky-anchors, applying tangential pendulum acceleration and launch boost on release. |
| Spider-Man web-zipping & roof launches | **Implemented** | `PlayerController.ts` + `GameEngine.ts`: `V` or `Left-Click` (unarmed) raycasts/targets nearby buildings, rooftops, or King Kong's shoulder and zips the player with acrobatic 360° flips. |
| Spider-Man wall-sticking & skyscraper climbing | **Implemented** | `PlayerController.ts`: Moving against tall building walls locks the player onto the wall surface (`wallClimbing`), allowing vertical/lateral crawling and wall-kick launches. |
| Dual Protagonists (`Spider-Man` & `Maya Vance`) with Relationship Meter | **Partially Implemented** | `GameEngine.switchProtagonist()` (`N` key or Phone app) swaps meshes/suits (`buildSpiderManSuitMesh` vs Maya's tactical outfit), adjusts the `relationshipMeter` (0–100%), and supports calling the partner for backup (`callPartnerBackup()`). **Limitation:** Spider-Man traversal powers (web-swing, web-zip, wall-climb) are not disabled when playing as Maya Vance, and the partner is not simulated as a persistent independent AI character in the world outside backup spawns. |
| Player Emotes | **Implemented** | `GameEngine.ts` (`G` key) + `PlayerController.ts`: Animated emote gestures selectable via HUD bar. |
| Hunger / Health / Stamina survival stats | **Partially Implemented** | Health, stamina, and hunger meters exist (`PlayerController.ts`, `GameHUD.tsx`, `InventoryModal.tsx`), with food/medkit restoration and EMS/Safehouse healing; however, starvation penalties are minimal compared to full survival sims. |

### 4.2 Camera System

| Feature | Status | Code Evidence & Details |
| --- | --- | --- |
| Multi-mode camera (`fpv`, `chase`, `hood`, `cinematic`) | **Implemented** | `CameraController.ts`: Smoothly interpolates position, FOV, and look targets across First-Person (`fpv`), Third-Person (`chase`), Vehicle Hood (`hood`), and Dynamic Orbit (`cinematic`) views. |
| Pointer Lock + Click-Drag Fallback + Touch Look | **Implemented** | `GameEngine.ts`: Requests Pointer Lock on canvas click; seamlessly falls back to click-drag yaw/pitch rotation if Pointer Lock is declined or unsupported (e.g., inside iframes), plus touch-drag look on mobile. |
| Aim-Down-Sights & Tactical Shoulder Swap | **Implemented** | `CameraController.ts` + `GameEngine.ts`: Holding `Right-Click` with a weapon zooms in over the shoulder; pressing `Q` while aiming flips `aimShoulder` between Left (`-1`) and Right (`1`). |
| Smartphone Live Camera (`rear` / `selfie` + `0.5x`/`1x`/`2x` zoom) | **Implemented** | `CameraController.ts` (`setPhoneCameraMode`) repositions the Three.js camera for live rear/front selfie framing mirrored into the iPhone Duo Camera app viewfinder. |
| Camera Wall Collision Avoidance | **Implemented** | `CameraController.ts` pulls the chase camera inward when obstructed by nearby building colliders or ground terrain. |
| High-Speed / Nitro / Mach 1000 Dynamic FOV & Shake | **Implemented** | `CameraController.ts` scales FOV dynamically with velocity, nitro, drift intensity, and impact shake. |

### 4.3 World Generation, Districts & Environment

| Feature | Status | Code Evidence & Details |
| --- | --- | --- |
| ~4.2 km × 4.2 km Open-World Map (`Solana Bay`) | **Implemented** | `WorldManager.ts` spans outdoor bounds `x: [-2100, 1850]`, `z: [-2050, 2050]` (aircraft bounds `[-2600, 2400]` × `[-2600, 2600]`), divided into **34 named districts** (`DISTRICT_ZONES`) and **13 spawn presets** (`SPAWN_DISTRICTS`). |
| Core Grid City, Central Park, Golden Coast Beach & GLSL Ocean | **Implemented** | `WorldManager.ts`: Asphalt grid (`ROAD_X`, `ROAD_Z`), sidewalks, streetlights, traffic lights, Central Park, beachfront, animated custom GLSL ocean (`WATER_LEVEL = -1.6`), animated shoreline surf waves, piers, and floating yachts. |
| Dense **Neon Boardwalk & Market Street** Hub | **Implemented** | `NeonBoardwalkDistrict.ts`: Dedicated beachfront district packed with glowing storefronts, café patios, wooden pier, 48 knockable props (market stalls, crates, umbrellas, neon signs, benches), 8 sweeping CCTV cameras, 3 shaded disguise alleys, 2 refuel bays, outdoor ATMs, and neon point-light anchors. |
| Mega-World Expansion Zones | **Implemented** | `WorldManager.ts`: Pinecrest Forest (rolling heightfield terrain), Fort Solana Restricted Military Airbase, Paloma Bluff Safehouse Villa & Hangar, Golden Dunes & Lighthouse, Emerald Cay offshore island + causeway bridge, North Canyon + 6 rotating wind turbines, **Mach 1000 Salt Flats** (2.4 km + 3.6 km strips), **Apex Pro Drift Arena**, **9 km Grand Ring Autobahn**, and 4 chunked **InstancedMesh** mega-boroughs (Midtown Spire Skyline, Harborview Glass Towers, Westgate Business Park, Kong Jungle Sanctuary — 220+ non-blocky sculpted towers). |
| 19 Enterable 3D Building Interiors | **Implemented** | `WorldManager.ts` constructs 19 distinct underground 3D interiors at `y = -80` (bank, clothing, restaurant, hospital, police precinct, garage, apartment, convenience, barber, coffee, jewelry, gym, nightclub with pulsing lights & dancers, realty, safehouse, pawn, surplus, flight school, arcade) entered/exited via street doorways. |
| Stunt Jump Ramps | **Implemented** | 8 jump ramps placed across Solana Bay, Emerald Cay, and the Drift Arena with airborne hangtime/distance scoring in `GameEngine.ts`. |
| Dynamic Day/Night Cycle & Weather (`clear`, `cloudy`, `rain`) | **Implemented** | `WeatherManager.ts`: Continuous 24-hour clock, sky/sun/moon/fog transitions, 680 night stars, 26 cloud clusters, 1200 rain streaks, occasional lightning flashes, and wet road sheen boost in rain. |
| Destructible Buildings / Full Terrain Deformation | **Missing** | Buildings and terrain are static; only street props (78 Rapier3D props + 48 Boardwalk props) can be knocked over or scattered. |

### 4.4 Vehicles & Physics

| Feature | Status | Code Evidence & Details |
| --- | --- | --- |
| Diverse Vehicle Roster (Cars, Supercars, Motorcycles, Boats, Helicopters, Jets, Tank, Mach 1000 Hyperjet) | **Implemented** | `types.ts` (`VEHICLE_CATALOG`) & `models.ts` define 30+ procedural vehicles across `sedan`, `coupe`, `muscle`, `sports`, `supercar`, `hypercar`, `suv`, `truck`, `van`, `bike`, `police`, `taxi`, `boat`, `plane`, `heli`, `jet`, and `tank` categories, including the **Apex Mach 1000 Hyperjet** capable of 1000+ km/h. |
| Pro Drift System with Scoring, Angles, Smoke & Tire Marks | **Implemented** | `VehicleManager.ts` + `VFXManager.ts`: Handbrake (`Space`) + counter-steer slip-angle physics, drift multiplier/score counter, tire smoke bursts, and skid marks. |
| Endless Nitro Boost & Jet Afterburner | **Implemented** | `VehicleManager.ts`: Holding `Shift` triggers nitro flames/warp acceleration (with upgraded or sports/hyper vehicles) and jet afterburners. |
| Interactive Vehicle Doors (Knock Over Obstacles & NPCs) | **Implemented** | `VehicleManager.ts` + `GameEngine.ts`: Pressing `O` toggles animated left/right doors open/closed; driving with open doors sweeps nearby Boardwalk props and NPCs aside. |
| Vehicle Trunks (Boots) for Heavy Weapons & Loot Storage | **Implemented** | `GameEngine.ts` + `WeaponManager.ts`: Standing behind a vehicle and pressing `T` opens/closes the trunk and lets players stash/retrieve heavy firearms and loot beyond their 2-gun carry limit. |
| Vehicle Fuel Levels & Refueling Bays | **Implemented** | `VehicleManager.ts` + `NeonBoardwalkDistrict.ts`: Ground vehicles burn fuel proportionally to throttle/speed; driving into Boardwalk/city refuel bays and pressing `E` refills the tank for cash. |
| Autonomous Traffic AI (Lanes, Traffic Lights, Honking) | **Implemented** | `VehicleManager.ts`: AI traffic follows road lanes, stops at red intersections, yields for obstacles/player vehicles, and honks horns when cut off or blocked. |
| Garage Customization & Upgrades | **Implemented** | `ShopModal.tsx` + `VehicleManager.ts`: Repair bodywork, metallic paint respray, alloy rims, Vice neon underglow kit, Nitro install, and 3-stage Engine, Handling, and Armor upgrades. |
| Realistic Tire Suspension / Soft-Body Mesh Deformation | **Missing** | Vehicles use chassis health bars, smoke/fire VFX, and rigid procedural meshes rather than per-wheel raycast suspension or mesh dent deformation. |

### 4.5 Friendly Rideable King Kong

| Feature | Status | Code Evidence & Details |
| --- | --- | --- |
| Procedural 3D King Kong with Animation & Audio | **Implemented** | `KingKongManager.ts` + `AudioManager.ts`: Articulated giant ape with idle breathing, bipedal/knuckle-walk stride, leaping, and chest-beat ground smash + synthesized gorilla roars/thumps. |
| Summon, Ride, Mega-Leap & Ground Smash | **Partially Implemented** | Players can summon Kong (`H`/`K` or HUD button), mount via `E` or Spider-Man web-zip onto his shoulder, steer with `WASD`, charge (`Shift`), Mega-Leap (`Space`), and trigger Chest-Beat Ground Smash (`H`/`K`, HUD button, or mobile Smash button) which flings nearby vehicles/props/NPCs. **Bug:** Desktop `Left-Click` smash is advertised in HUD/Controls but is not wired in `GameEngine.onMouseDown`. |

### 4.6 NPCs, Crowds & Crew

| Feature | Status | Code Evidence & Details |
| --- | --- | --- |
| Reactive Active Pedestrians (Filming Chaos, Fleeing, Bump Reactions, Combat) | **Implemented** | `NPCManager.ts`: Active sidewalk pedestrians react to gunfire/explosions/high-speed crashes by fleeing, cowering, or pulling out glowing smartphones to record the player (which feeds into auto-generated Instagram posts and Street Heat), plus bump reactions and hostile retaliation if provoked. |
| 180 Instanced Ambient Crowd Pedestrians | **Implemented** | `NPCManager.ts`: Single-draw-call `InstancedMesh` background crowd populating dense areas with distance/frustum culling. |
| 4-Member Armed Gangster Crew | **Implemented** | `NPCManager.ts` + `GameEngine.ts`: Loyal bodyguard teammates that can be toggled between Follow/Hold (`Y`) or Regrouped (`U` / Phone), and assist in firefights. |
| Interactive NPC Dialogue & Pickpocketing | **Implemented** | `DialogueModal.tsx` + `NPCManager.ts`: Approaching key NPCs allows dialogue (`E`) or pickpocketing (`K`). |

### 4.7 Collision Detection

| Feature | Status | Code Evidence & Details |
| --- | --- | --- |
| O(1) Spatial Hash Grid for Static Buildings & Props | **Implemented** | `WorldManager.ts` indexes static AABBs and OBBs into 64m spatial hash buckets (`colliderGrid`, `buildingGrid`) for fast player/vehicle/projectile/camera checks. |
| 3D Terrain Heightfield Sampling | **Implemented** | `WorldManager.getGroundHeight(x, z)` analytically computes terrain height across flat city streets, beach slope, Pinecrest Forest hills, North Canyon, Emerald Cay, and ramps. |
| Interior Wall & Furniture Bounds | **Implemented** | `WorldManager.ts` clamps player movement to active underground interior room bounds. |
| Rapier3D Rigid-Body Dynamic Street Props | **Partially Implemented** | `PhysicsWorld.ts` runs `@dimforge/rapier3d-compat` WASM for 78 dynamic street props and kinematic player/vehicle/Kong colliders, **but** its terrain heightfield only covers `[-560, 560]` on X/Z (missing the expanded outer mega-world), while `NeonBoardwalkDistrict.ts` simulates its 48 props with separate custom kinematics. |

### 4.8 Combat, Weapons & Tactical Focus

| Feature | Status | Code Evidence & Details |
| --- | --- | --- |
| 6 Weapons (`Unarmed`, `Stun Baton`, `Pistol`, `Shotgun`, `SMG`, `Assault Rifle`) | **Implemented** | `WeaponManager.ts` + `types.ts`: Individual damage, pellet count, range, fire rate, magazine capacity, reload timers, tracers, muzzle flash, and shell casing VFX. |
| Grounded 2-Gun Carry Limit + Vehicle Trunk Storage | **Implemented** | `WeaponManager.ts`: Limits visibly carried firearms (`carriedGuns`, max 2) with surplus guns stored in `trunkGuns` accessible via vehicle boots. |
| Slow-Motion Tactical Focus Meter (`Z` / `CapsLock`) | **Implemented** | `PlayerController.ts` + `GameEngine.ts` + `CinematicPostPass.ts`: Slows simulation time to `0.35×` while draining/recharging Focus energy, adding a subtle cyan cinematic rim tint and audio pitch shift. |
| Vehicle-Mounted Cannons (Tank, Fighter Jet, Attack Helicopter) | **Implemented** | `GameEngine.ts` (`Q` / `Left-Click` in armed vehicles) fires explosive ordnance with explosion VFX and shockwave impulses. |

### 4.9 Street Reputation, Witnesses & Disguise System (Police Disabled)

| Feature | Status | Code Evidence & Details |
| --- | --- | --- |
| Witness & CCTV-Based Street Heat (Tiers 0–5) | **Implemented** | `StreetReputationSystem.ts` + `NeonBoardwalkDistrict.ts`: Crimes/chaos raise Street Heat only when spotted by an NPC witness or one of the 8 sweeping security cameras; tracks a `playerProfile` (current outfit + vehicle). |
| Shaded Disguise Alleys & Vehicle Swapping | **Implemented** | Ducking into one of 3 shaded alleys (`E`) or swapping outfits/vehicles resets `profileSpotted` and drops active heat tracking. Cipher (Hacker contact in iPhone Duo) also clears 1 Heat tier for `$600`. |
| Active Police Chases / Arrests / Busted Loop | **Missing (Intentionally Disabled)** | `PoliceAI.ts` is explicitly stubbed (`wantedLevel` is always `0`, `update()` is a no-op) per prior user direction to disable police and track Street Reputation instead. Legacy UI/catalog references remain (see Section 10). |

### 4.10 Economy, Real Estate, Stock Market & Missions

| Feature | Status | Code Evidence & Details |
| --- | --- | --- |
| Cash Wallet, Solana National Bank & Transaction Ledger | **Implemented** | `EconomyManager.ts`: Separate cash/bank balances, deposits/withdrawals at bank/ATMs/phone, transaction history, and shop purchases. |
| Live 5-Ticker Stock & Crypto Exchange | **Implemented** | `EconomyManager.ts` + `IPhoneDuo.tsx`: Buy/sell 5 tickers; prices fluctuate over time and react dynamically when rival company vehicles are destroyed in the world. |
| Buyable Properties & Passive Dividends | **Implemented** | `EconomyManager.ts` + `ShopModal.tsx`: Purchase city properties through Realty and collect accrued passive rental income. |
| 7 Structured Missions / Contracts | **Implemented** | `MissionManager.ts` + `types.ts` (`MISSIONS_CATALOG`): Waypoint races, delivery/courier runs, checkpoint trials, and stunt/contract missions with timers and cash rewards. |
| Store & Bank Robberies | **Implemented** | `GameEngine.ts` (`T` key inside eligible shops/bank) triggers robbery payouts and raises witness-based Street Heat. |

### 4.11 In-Game Foldable Smartphone (**iPhone Duo**)

| Feature | Status | Code Evidence & Details |
| --- | --- | --- |
| Foldable 5.4" / 7.6" Dual-Pane Titanium Hardware Shell + 3D Hinge Flip | **Implemented** | `IPhoneDuo.tsx` + `src/index.css`: Fold/unfold (`F` key or header button), optional split-view with live GPS map on the left leaf, animated 3D book-hinge transition, and illustrated gripping hands. |
| 16 Integrated Apps | **Implemented** | 1. **Google Browser** (`DuoBrowserApp.tsx` — live web/news/images/videos search + reader & iframe viewer via `/api/search`, `/api/suggest`, `/api/browse`) · 2. **WhatsApp** (interactive NPC chats & quick replies) · 3. **YouTube** (14 curated embeddable videos + direct URL/ID loader) · 4. **Instagram** (reactive NPC chaos posts with live world screenshots, Stories, playable Reels embeds, photo composer, likes/comments) · 5. **Maps & Ride-Share** (interactive 2D GPS + `$120` NPC fast-travel rides) · 6. **Dual Fusion Camera** (rear/selfie lens, `0.5x`/`1x`/`2x` zoom, 7 live filters including Neon Shades, Crown, VHS, Comic, Noir, in-game photo gallery) · 7. **Garage** (locate nearby cars + summon fleet with paint swatches) · 8. **Phone & Contacts** (switch/call Maya Vance or Spider-Man backup, Rico Alvarez mechanic drop, Cipher hacker heat-scrub, rally crew, EMS heal, charter fast-travel, dialpad) · 9. **Missions** · 10. **Wallet & Stocks** · 11. **Music & Radio** (5 stations + on-foot wireless headphones toggle) · 12. **Weather & Sky Control** · 13. **Notes** · 14. **Calculator** · 15. **Clock & Lap Stopwatch** · 16. **Settings** (graphics quality, camera mode, sensitivity, master volume). |
| AI Chatbot inside active iPhone Duo | **Missing** | `server.ts` exposes `POST /api/chat` (`@google/genai`), but only the orphaned legacy `IPhone18ProMax.tsx` calls it; the active `IPhoneDuo.tsx` has no AI chat app. |

### 4.12 UI, HUD, Audio & Persistence

| Feature | Status | Code Evidence & Details |
| --- | --- | --- |
| Main Menu with Spawn Picker, Showcase Gallery, Controls & Settings | **Implemented** | `MainMenu.tsx`: Resume/New Session, 13 district spawn presets, graphics/audio/sensitivity configuration, visual cards using `src/assets/images/*.jpg`, and keyboard control reference. |
| Context-Aware Game HUD & Circular Minimap | **Implemented** | `GameHUD.tsx` + `Minimap.tsx`: Health/stamina/hunger/Focus bars, wallet/bank, weapon & trunk indicator, vehicle speedometer/RPM/fuel/gear/drift score, Street Heat & disguise status, King Kong banner, protagonist bond badge, interaction prompts, notifications, and rotating radar minimap. |
| Mobile / Touch Controls | **Implemented** | `MobileControls.tsx`: Auto-detected or toggleable touch UI with virtual analog joystick, driving pedals, flight stick/throttle, combat/Spider-Man buttons, and King Kong ride buttons. |
| Procedural Web Audio Engine & 5 Radio Stations | **Implemented** | `AudioManager.ts`: Zero external audio files — synthesizes engine RPM, tire screech, nitro whoosh, gunfire, explosions, web thwips, Kong roars, ambient wind/ocean/rain, UI clicks, and 5 procedural music radio stations (usable on foot with Headphones). |
| Save / Load System (`localStorage`) | **Partially Implemented** | `SaveManager.ts` saves/restores player position, stats, money, bank, inventory, properties, owned weapons, missions, vehicle upgrades, and settings. **Missing from save:** Stock portfolio/prices, active protagonist, relationship meter, vehicle trunk gun vault, Street Reputation heat/profile, and iPhone gallery/posts/chats. |

---

## 5. Graphics and Rendering

### Rendering Pipeline
- **Context & Renderer (`GameEngine.ts`):** `THREE.WebGLRenderer` (WebGL2) initialized with `antialias: !isSoftwareGL`, `powerPreference: 'high-performance'`, `outputColorSpace = THREE.SRGBColorSpace`, `toneMapping = THREE.ACESFilmicToneMapping`, and `toneMappingExposure = 1.0`.
- **Device Pixel Ratio (DPR):** Automatically capped based on platform and renderer capability (`1` on Software GL / SwiftShader, `1.5` on mobile/touch, up to `2` on desktop).
- **Environment Reflections:** `THREE.PMREMGenerator` bakes a procedural `RoomEnvironment` into `scene.environment` with `scene.environmentIntensity = 0.24`, giving metallic vehicles and wet surfaces subtle ambient sheen without washed-out glare.

### Lighting
- **Primary Sun/Moon Light (`WeatherManager.ts`):** Single shadow-casting `THREE.DirectionalLight` whose elevation, color temperature (warm orange/pink golden hour, bright coastal midday, cool indigo moonlight), and intensity animate continuously across the 24-hour cycle.
- **Ambient & Fill Lighting (`WeatherManager.ts`):** `THREE.HemisphereLight` for sky/ground bounce plus an opposite-angle zero-shadow `fillLight` (`DirectionalLight`) for crisp silhouette readability.
- **Dynamic Vice City Neon & Vehicle Lights (`GameEngine.ts`):**
  - 1 zero-shadow `THREE.SpotLight` attached to the player's active vehicle as a dynamic headlight cone at dusk/night.
  - 4 pooled zero-shadow `THREE.PointLight` instances dynamically repositioned every frame to the 4 closest neon storefront/streetlamp anchors around the player (delivering pink, cyan, and purple Miami/Vice City storefront lighting with fixed shader cost).

### Shadows
- Enabled via `THREE.PCFShadowMap` on capable hardware; disabled automatically when Software GL (e.g., SwiftShader/llvmpipe) is detected or when Graphics Quality is set to `low` / `lowPerformanceMode`.
- Shadow map resolution scales by preset: `1536×1536` (`ultra`), `1024×1024` (`medium`/`high`), `512×512` or disabled (`low` / Software GL). Shadow frustum follows the player cleanly to preserve texel density.

### Materials and Textures
- **Procedural Canvas Textures (`textures.ts`):** Asphalt roads (with wet roughness/specular variation for damp Vice City road sheen), sidewalks, brick/glass/stucco building facades, tropical foliage, sand, rock, and signage are generated at startup via offscreen `<canvas>` 2D contexts and cached as `THREE.CanvasTexture`.
- **Raster Image Assets (`src/assets/images/*.jpg`):** 4 real `.jpg` artworks (`coastal_drift_poster_1796478654378.jpg`, `mach_hyperjet_car_1796478652398.jpg`, `motorsport_cafe_mural_1796478655666.jpg`, `solana_bay_billboard_1796478654332.jpg`) are loaded via Vite static imports and applied to rounded matte roadside billboards and Main Menu showcase cards.
- **Surface Style:** Emphasizes `RoundedBoxGeometry` bevels and matte/satin PBR `MeshStandardMaterial` / `MeshPhysicalMaterial` roughness tuning rather than harsh plastic specular glare.

### 3D Models
- **100% Procedural Geometry:** There are **zero** external `.glb`, `.gltf`, `.obj`, or `.fbx` files in the repository.
- All vehicles (`models.ts`), characters/outfits/Spider-Man suit (`models.ts`), King Kong (`KingKongManager.ts`), weapons (`models.ts`), skyscrapers, palm trees, wind turbines, billboards, and interiors (`WorldManager.ts`, `NeonBoardwalkDistrict.ts`) are assembled programmatically from Three.js primitives (`BoxGeometry`, `RoundedBoxGeometry`, `CylinderGeometry`, `SphereGeometry`, `ExtrudeGeometry`, `InstancedMesh`, etc.).

### Post-Processing
- **Pipeline (`GameEngine.ts` + `CinematicPostPass.ts`):** When running on hardware WebGL at `medium`/`high`/`ultra` quality, rendering routes through `EffectComposer` backed by a `THREE.WebGLRenderTarget` (`HalfFloatType`, 4× MSAA on desktop / 0 on mobile, attached `THREE.DepthTexture`):
  1. `RenderPass` — Renders the main 3D scene and writes hardware depth.
  2. `UnrealBloomPass` — Half-resolution bloom (`strength: 0.34`, `radius: 0.32`, `threshold: 0.88`) to give neon signs, headlights, and fiery VFX a controlled Vice City glow.
  3. `CinematicPostPass` (`ShaderPass`) — Custom GLSL fragment shader performing:
     - **Contrast-Adaptive Sharpening (CAS)** (zero Depth-of-Field blur for crisp 60FPS visuals).
     - **4-Tap Linear-Depth Contact AO** using the hardware `DepthTexture` to ground tires, characters, and buildings.
     - **Vice City Color Grading** (warm highlights, cool blue/purple shadows, subtle saturation lift).
     - **Tactical Focus & Subtle Vignette** (cyan rim glow when Focus slow-motion is active).
  4. `OutputPass` — Final ACES Filmic tone mapping and sRGB output conversion.
- **Fallback:** Automatically bypassed in favor of direct `renderer.render(scene, camera)` on Software GL, `low` quality, or `lowPerformanceMode`.

### Performance Optimizations & Limitations
- **Implemented Optimizations:**
  - `performAggressiveFrustumCulling()` runs every frame across world `spatialChunks`, vehicles, active NPCs, 180 instanced crowd peds, and King Kong using both `THREE.Frustum` intersection and distance thresholds.
  - Frozen static chunk matrices (`matrixAutoUpdate = false`).
  - `THREE.InstancedMesh` batching for the 4 outer mega-boroughs (220+ towers), foliage clusters, and 180 ambient crowd peds.
  - Pooled particle meshes in `VFXManager.ts` and pooled neon `PointLight`s in `GameEngine.ts`.
  - Software GL frame pacing via `gl.fenceSync` + `setTimeout` (`afterDraw`) to keep the browser responsive without `requestAnimationFrame` lockups.
  - React HUD state broadcasts throttled to ~10.5 Hz (`0.095s` interval).
- **Performance Limitations:**
  - Procedural mesh assembly at boot creates thousands of geometries/materials synchronously on the main thread, causing an initial startup hitch on slower CPUs.
  - High draw-call count inside the core city grid and Neon Boardwalk compared to fully merged/atlas-baked meshes.
  - Post-processing (`EffectComposer` + `UnrealBloomPass` + `DepthTexture` read) increases GPU fill-rate load on integrated or mobile GPUs.
  - No automatic dynamic resolution scaling or streaming LOD unloading for distant geometry.

---

## 6. Game Controls

All controls below are verified directly against `src/game/GameEngine.ts`, `src/App.tsx`, and `src/components/MobileControls.tsx`.

### Desktop Keyboard & Mouse Controls

#### General, Camera & UI
| Input | Action |
| --- | --- |
| `Mouse Move` | Look / orbit camera (Pointer Lock on canvas click, or click-and-drag fallback) |
| `P` | Cycle camera perspective (`FPV` → `Chase` → `Hood` → `Cinematic`) |
| `Tab`, `M`, or `I` | Toggle **iPhone Duo** foldable smartphone *(Note: all three keys currently open the phone; see Known Issues)* |
| `F` *(while Phone is open)* | Fold / Unfold iPhone Duo (`5.4"` ↔ `7.6"` split-screen) |
| `G` | Toggle Emotes quick-bar |
| `N` | Switch playable protagonist (`Spider-Man` ↔ `Maya Vance`) |
| `Z` or `CapsLock` | Toggle Slow-Motion Tactical Focus (`0.35×` simulation speed) |
| `Esc` | Close active modal/phone, or pause/open menu |

#### On-Foot & Spider-Man Traversal
| Input | Action |
| --- | --- |
| `W` `A` `S` `D` / `Arrow Keys` | Move / swim / crawl on walls when attached |
| `Shift` | Sprint (consumes stamina) |
| `Space` | Jump / wall-kick launch / swim upward |
| `C` | Crouch / roll |
| `Q` or `Hold Right-Click` *(unarmed)* | Spider-Man Web-Swing (pendulum swing; release to launch) |
| `V` or `Left-Click` *(unarmed)* | Spider-Man Web-Zip (zip to buildings, rooftops, or King Kong's shoulder to auto-mount) |
| Move into tall building wall | Auto wall-stick & skyscraper climb |
| `E` | Context interact: enter/exit interior, enter/hijack vehicle, mount King Kong, talk to NPC, refuel, use ATM, use shaded disguise alley |
| `K` | Pickpocket nearby NPC, **or** Call King Kong when not near a pickpocketable NPC |
| `T` | Open/close vehicle trunk (when standing behind a vehicle) **or** Rob store/bank (when inside eligible shops) |

#### Combat & Gangster Crew
| Input | Action |
| --- | --- |
| `1` – `6` or `Mouse Wheel` | Select weapon (`1` Unarmed, `2` Stun Baton, `3` Pistol, `4` Shotgun, `5` SMG, `6` Assault Rifle) |
| `Left-Click` *(armed)* | Fire firearm / swing melee weapon |
| `Hold Right-Click` *(armed)* | Aim Down Sights (over-the-shoulder zoom) |
| `Q` *(while aiming weapon)* | Tactical Shoulder Swap (Left ↔ Right camera offset) |
| `R` | Reload active firearm |
| `Y` | Toggle 4-member gangster crew stance (`Follow` ↔ `Hold`) |
| `U` | Regroup gangster crew to player position |

#### Ground Vehicles & Boats
| Input | Action |
| --- | --- |
| `W` / `S` (or `Up` / `Down`) | Accelerate / Brake & Reverse |
| `A` / `D` (or `Left` / `Right`) | Steer |
| `Space` | Pro Drift Handbrake |
| `Shift` | Endless Nitro Boost / Hyperjet Boost |
| `C` | Cycle vehicle camera mode |
| `O` | Toggle vehicle doors open/closed (open doors knock over props & NPCs) |
| `X` | Honk car horn |
| `B` | Cycle in-game radio station |
| `F` or `E` *(no prompt)* | Exit vehicle |
| `Q` or `Left-Click` *(Tank)* | Fire Tank cannon |

#### Aircraft (Planes, Helicopters & Fighter Jets)
| Input | Action |
| --- | --- |
| `W` / `S` | Throttle up / down (or forward/back pitch in helicopter) |
| `A` / `D` | Roll / bank / yaw |
| `Space` | Pitch Up (Planes/Jets) / Ascend (Helicopters) |
| `C` | Pitch Down (Planes/Jets) / Descend (Helicopters) |
| `Shift` | Jet Afterburner |
| `L` | Toggle landing gear |
| `Q` or `Left-Click` *(armed aircraft)* | Fire aircraft cannon / missiles |
| `F` | Exit aircraft |

#### Friendly King Kong
| Input | Action |
| --- | --- |
| `H` *(or `K` away from NPCs)* | Summon King Kong to your location; while riding, triggers **Chest-Beat Ground Smash** |
| `E` *(near Kong)* or `Web-Zip` | Mount King Kong's shoulder |
| `W` `A` `S` `D` *(riding)* | Steer King Kong |
| `Shift` *(riding)* | Kong Charge sprint |
| `Space` *(riding)* | Kong Mega-Leap |
| `F` or `E` *(riding)* | Dismount King Kong |

### Mobile & Touch Controls (`MobileControls.tsx`)
- **Left Half:** Virtual analog thumbstick (automatically engages sprint above 78% forward push); switches to steering/bank buttons when driving or flying.
- **Canvas Drag:** Dragging on open screen space rotates camera yaw/pitch.
- **Right Half (Context-Sensitive Action Clusters):**
  - *On-Foot:* Jump, Crouch, Dodge Roll, Web-Swing, Web-Zip, Weapon Cycle, Reload, Hit/Fire, Aim, Interact.
  - *Ground Vehicles:* Gas, Reverse, Pro Drift, Nitro, Horn, Exit.
  - *Aircraft:* Throttle/Ascend, Descend, Boost, Gear, Fire, Exit.
  - *King Kong:* Mega-Leap, Ground Smash, Dismount.

---

## 7. Game Architecture

### High-Level System Interaction

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                         Express 4 Server (server.ts)                      │
│  • Vite Dev Middleware (dev) / Static dist/ (prod) on Port 3000           │
│  • /api/suggest, /api/search, /api/browse (live web scraper/oEmbed proxy) │
│  • /api/chat (@google/genai proxy — currently only used by legacy phone)  │
└────────────────────────────────────┬──────────────────────────────────────┘
                                     │ HTTP / Assets
┌────────────────────────────────────▼──────────────────────────────────────┐
│                       React 19 Shell (src/App.tsx)                        │
│  • Mounts full-viewport WebGL container & instantiates GameEngine         │
│  • Receives throttled HUDSnapshot (~10.5 Hz) + modal/notification events  │
│  • Renders: MainMenu, GameHUD, Minimap, IPhoneDuo, DuoBrowserApp,         │
│             ShopModal, MapModal, InventoryModal, DialogueModal,           │
│             MobileControls                                                │
└──────────┬──────────────────────────────────────────────────▲─────────────┘
           │ Direct method calls (shop, phone, settings, etc.) │ HUDSnapshot & Callbacks
┌──────────▼──────────────────────────────────────────────────┴─────────────┐
│                    Core Simulation (src/game/GameEngine.ts)               │
│  • Owns THREE.Scene, PerspectiveCamera, WebGLRenderer, EffectComposer     │
│  • Runs main loop (rAF on GPU / fenceSync+setTimeout on Software GL)      │
│  • Manages input state, Pointer Lock, culling, time-scale (Focus), saves  │
└──┬──────────┬──────────┬──────────┬──────────┬──────────┬──────────┬──────┘
   │          │          │          │          │          │          │
   ▼          ▼          ▼          ▼          ▼          ▼          ▼
World &     Entities   Physics &   Combat &   Gameplay   Rendering  Audio &
Districts   & AI       Vehicles    Stealth    Economy    & Post     Storage
─────────   ────────   ─────────   ────────   ────────   ─────────  ───────
WorldMgr    PlayerCtrl VehicleMgr  WeaponMgr  EconomyMgr WeatherMgr AudioMgr
NeonBoard-  NPCManager PhysicsWld  StreetRep  MissionMgr Cinematic- SaveMgr
 walkDist   KingKong   (Rapier3D)  PoliceAI   (types.ts)  PostPass
models.ts   CameraCtrl              (stub)               VFXManager
textures.ts
```

### Key Architectural Flows

1. **Main Simulation Loop (`GameEngine.ts`):**
   - Computes delta time `dt` clamped to prevent physics explosions, multiplies simulation `dt` by `0.35` when Tactical Focus is active (`player.focusActive`), and ticks subsystems in order: `WeatherManager` → `PlayerController` → `VehicleManager` → `KingKongManager` → `NPCManager` → `NeonBoardwalkDistrict` → `PhysicsWorld` (Rapier3D step) → `WeaponManager` → `StreetReputationSystem` → `MissionManager` → `EconomyManager` → `VFXManager` → `CameraController` → `AudioManager` → `performAggressiveFrustumCulling()` → Render (`EffectComposer` or direct `WebGLRenderer`).
2. **UI Decoupling:**
   - React never runs per-frame 3D loops. Instead, `GameEngine` builds a plain `HUDSnapshot` object roughly every `95ms` and passes it to `App.tsx` via `onHudUpdate`.
   - Interactive UI actions (buying items/vehicles/stocks, summoning cars, toggling headphones, booking ride-shares, switching protagonists, applying settings) invoke explicit public methods on the `GameEngine` instance passed down as a prop.
3. **Outdoor vs. Interior Transition (`WorldManager.ts` + `GameEngine.ts`):**
   - Entering a building does not reload the scene; it teleports the player to one of the 19 pre-built 3D interior rooms positioned underground at `y = -80`, switches active collision bounds to that interior, and restores the saved exterior coordinates on exit.
4. **Spatial Indexing & Culling:**
   - Static world geometry is grouped into `spatialChunks` with bounding spheres for per-frame frustum/distance visibility toggling, while static colliders are bucketed into a 64m hash grid (`colliderGrid`, `buildingGrid`) for O(1) collision lookups.

---

## 8. Dependencies

Verified from `package.json` and `bun.lock`.

### Runtime Dependencies (`dependencies`)

| Package | Declared (`package.json`) | Resolved (`bun.lock`) | Usage Status in Codebase |
| --- | --- | --- | --- |
| `three` | `^0.187.0` | `0.187.0` | **Active** — Core 3D rendering engine and post-processing addons. |
| `@types/three` | `^0.187.0` | `0.187.0` | **Active** — TypeScript types for Three.js (listed under `dependencies`). |
| `@dimforge/rapier3d-compat` | `^0.21.0` | `0.21.0` | **Active** — WASM rigid-body physics in `src/game/PhysicsWorld.ts`. |
| `react` | `^19.0.1` | `19.3.1` | **Active** — UI component framework. |
| `react-dom` | `^19.0.1` | `19.3.1` | **Active** — Browser DOM rendering (`src/main.tsx`). |
| `vite` | `^8.3.0` | `8.3.8` | **Active** — Dev middleware in `server.ts` & production bundler. |
| `@vitejs/plugin-react` | `^6.1.1` | `6.3.0` | **Active** — React JSX/Fast Refresh plugin in `vite.config.ts`. |
| `@tailwindcss/vite` | `^4.3.3` | `4.3.5` | **Active** — Tailwind CSS v4 Vite integration in `vite.config.ts`. |
| `express` | `^4.21.2` | `4.22.3` | **Active** — HTTP & API proxy server in `server.ts`. |
| `dotenv` | `^17.2.3` | `17.4.2` | **Active** — Loads `.env` variables in `server.ts`. |
| `lucide-react` | `^0.546.0` | `0.546.0` | **Active** — Icons across all React UI components. |
| `@google/genai` | `^3.6.1` | `3.6.1` | **Backend-only / Effectively Unused by Active UI** — Imported in `server.ts` for `POST /api/chat`, which is only called by orphaned `IPhone18ProMax.tsx`. |
| `@vis.gl/react-google-maps` | `^1.10.2` | `1.10.2` | **Orphaned** — Only imported in `PhoneGoogleMap.tsx`, which is only imported by orphaned `IPhone18ProMax.tsx`. |
| `motion` | `^12.23.24` | `12.43.0` | **Unused** — Not imported anywhere in `src/` or `server.ts`. |

### Development Dependencies (`devDependencies`)

| Package | Declared (`package.json`) | Resolved (`bun.lock`) | Purpose |
| --- | --- | --- | --- |
| `typescript` | `^7.0.2` | `7.0.2` | Static typechecking (`npm run lint` → `tsc --noEmit`). |
| `tsx` | `^4.21.0` | `4.23.15` | TypeScript runtime for executing `server.ts` directly. |
| `tailwindcss` | `^4.3.3` | `4.3.5` | Tailwind CSS v4 core styling engine. |
| `autoprefixer` | `^10.4.21` | `10.7.0` | CSS vendor prefixing utility. |
| `esbuild` | `^0.25.0` | `0.25.12` | Fast JS/TS bundling utility (present in devDependencies). |
| `@types/express` | `^4.17.21` | `4.17.25` | TypeScript definitions for Express 4. |
| `@types/node` | `^22.14.0` | `22.20.5` | TypeScript definitions for Node.js runtime APIs. |
| `@types/react` | `^19.3.0` | `19.3.0` | TypeScript definitions for React 19. |
| `@types/react-dom` | `^19.3.0` | `19.3.0` | TypeScript definitions for React DOM 19. |

---

## 9. Running the Project

### Prerequisites
- Node.js (exact minimum version `unknown`; `@types/node` targets Node 22) or Bun (`bun.lock` is present in the repo).
- A WebGL2-capable browser (hardware acceleration strongly recommended for 60FPS and Bloom/Contact AO post-processing).

### Environment Variables (`.env.example`)
Create a `.env` file in the project root only if you need optional integrations:
```bash
# Optional: Only needed if you use POST /api/chat in server.ts
GEMINI_API_KEY="MY_GEMINI_API_KEY"

# Optional: Hosting URL metadata
APP_URL="MY_APP_URL"

# Optional: Only referenced by orphaned PhoneGoogleMap.tsx
VITE_GOOGLE_MAPS_API_KEY=""
```
*(Core gameplay, procedural audio, and the free in-game web browser/YouTube embeds do **not** require any API key.)*

### Verified Commands (`package.json`)

```bash
# 1. Install dependencies
npm install
# (or with Bun, matching bun.lock)
bun install

# 2. Start development server (Express + Vite dev middleware on http://localhost:3000)
npm run dev

# 3. Typecheck the entire TypeScript codebase
npm run lint

# 4. Build production frontend bundle to dist/
npm run build

# 5. Start production server (serves dist/ + /api/* routes on port 3000)
NODE_ENV=production npm start

# 6. Preview static Vite build only (NOTE: /api/* browser routes require server.ts)
npm run preview

# 7. Clean build artifacts
npm run clean
```

> **Note on Network Access:** The in-game **Google Browser** (`DuoBrowserApp.tsx`), **YouTube** app, and **Instagram Reels** require live internet access to reach external endpoints (Bing RSS, Google News RSS, Wikipedia, YouTube oEmbed/embeds). Core 3D gameplay works offline once loaded.

---

## 10. Known Issues

All issues listed below were directly verified in the source code:

1. **King Kong Desktop Left-Click Smash Not Wired:** Both `MainMenu.tsx` and `GameHUD.tsx` instruct players to press `Left-Click` while riding King Kong to perform a Chest-Beat Ground Smash. However, `GameEngine.onMouseDown()` calls `triggerWebZipAction()`, which returns early when `kingKong.isRidden` is true, and never invokes `triggerKongSmash()`. Players must currently use `H`/`K`, the HUD button, or the mobile Smash button.
2. **Spider-Man Powers Available to Maya Vance:** `PlayerController.update()` and `GameEngine.ts` do not gate web-swinging, web-zipping, wall-climbing, or 360° flips behind `protagonist === 'spiderman'`, allowing grounded partner **Maya Vance** to swing and climb skyscrapers identically to Spider-Man.
3. **Map (`M`) and Inventory (`I`) Hotkeys Overridden by iPhone Duo:** `Minimap.tsx` (`Open Full City Map (M)`) and `ShopModal.tsx` (`Inventory (TAB)`) advertise dedicated hotkeys, but `GameEngine.onKeyDown()` binds `Tab`, `KeyM`, **and** `KeyI` exclusively to `onTogglePhone()`. `MapModal` and `InventoryModal` can only be opened via HUD buttons.
4. **Rapier3D Physics Bounds Mismatch (`[-560, 560]` vs. 4.2 km World):** `PhysicsWorld.ts` generates its Rapier3D terrain heightfield only within `[-560, 560]` on X and Z, leaving the expanded mega-world (`[-2100, 1850]` × `[-2050, 2050]`) outside Rapier heightfield coverage. Additionally, `NeonBoardwalkDistrict.ts` simulates its 48 knockable props with custom kinematics rather than unified Rapier3D rigid bodies.
5. **Incomplete Save Persistence:** `GameEngine.buildSaveData()` / `SaveManager.ts` does **not** persist:
   - Stock portfolio holdings and live prices (`economy.stocks`)
   - Active protagonist (`spiderman` vs `maya`) and `relationshipMeter`
   - Vehicle trunk weapon storage (`weapons.trunkGuns`) and `carriedGuns` loadout
   - Street Reputation heat tier / spotted profile (`streetRep`)
   - iPhone Duo captured photo gallery, Instagram posts, and WhatsApp chat history
6. **Disabled Police System Leaves Residual UI/Catalog Artifacts:** `PoliceAI.ts` is stubbed so wanted levels are always `0`, yet `metadata.json` still describes dynamic police chases, `AudioManager.ts` contains siren synthesis, `WorldManager.ts` includes an enterable SBPD Precinct interior (`police_clear`), `VEHICLE_CATALOG` includes `sbpd_interceptor`, and `SHOP_ITEMS` includes `elec_scanner` ("Police Scanner").
7. **Orphaned Legacy Files & Unused Dependencies:**
   - `src/components/IPhone18ProMax.tsx` (1,673 lines), `src/components/PauseModal.tsx` (244 lines), and `src/components/PhoneGoogleMap.tsx` (262 lines) are never rendered by `App.tsx`.
   - `motion` is installed in `package.json` but never imported anywhere.
   - `@google/genai` (`POST /api/chat` in `server.ts`) and `@vis.gl/react-google-maps` are only referenced by the orphaned legacy phone.
8. **Legacy Godzilla Code Comments:** Removed Godzilla mechanics still leave residual references/comments in `VFXManager.ts` (`spawnBuildingCollapseRubble`, `spawnAtomicImpact`) and `VehicleManager.ts`.
9. **TypeScript Strict Mode Disabled & Package Naming:** `tsconfig.json` does not set `"strict": true`, allowing implicit `any` or unchecked nulls; `package.json` still uses `"name": "react-example"`.
10. **Minor Codebase Discrepancies:**
    - `CinematicPostPass.ts` file header mentions Depth-of-Field even though DoF was intentionally removed for crispness.
    - `WorldManager.ts` comment states `14` enterable interiors while actually constructing `19`.
    - Two separate Mach Salt Flats strips exist (`x = -1160` in `buildWorldExpansion` and `x = -1720` in `buildInstancedMetropolis`).
11. **Fragile External Scraping in In-Game Browser:** `server.ts` (`/api/search`, `/api/suggest`, `/api/browse`) scrapes public third-party HTML/RSS endpoints (Bing, Google News, YouTube, Wikipedia), which can degrade or break if external markup changes or rate limits apply.
12. **No Automated Test Suite:** There are currently no unit, integration, or end-to-end tests in the repository.

---

## 11. Future Development Roadmap

> **Status:** All items below are **Planned / Proposed** and are **NOT** currently implemented in the codebase.

### Phase 1: Stabilization, Bug Fixes & Cleanup
- Wire desktop `Left-Click` smash while riding King Kong (`GameEngine.onMouseDown`).
- Differentiate protagonists by restricting Spider-Man web/wall powers to Spider-Man and giving Maya Vance unique grounded tactical perks (e.g., faster Focus recharge, heavier gun carry, or stealth bonus).
- Restore dedicated `M` (City Map) and `I` (Inventory) hotkeys while keeping `Tab` (or `P`/Phone button) for the iPhone Duo.
- Extend `SaveData` to persist stocks, active protagonist, relationship meter, trunk weapons, street reputation, and phone gallery/posts.
- Remove or archive orphaned files (`IPhone18ProMax.tsx`, `PauseModal.tsx`, `PhoneGoogleMap.tsx`) and prune unused npm packages (`motion`, `@vis.gl/react-google-maps`, and `@google/genai` if AI chat is not restored).
- Enable `"strict": true` in `tsconfig.json` and fix surfaced type issues.

### Phase 2: World Streaming, Assets & Realism
- Replace procedural primitive meshes with modular glTF/GLB PBR assets (compressed with Draco/Meshopt and KTX2 textures) for vehicles, characters, landmarks, and vegetation.
- Implement cell-based streaming and multi-tier HLOD (`THREE.LOD`) with texture atlasing to cut draw calls in dense districts.
- Expand or tile Rapier3D collision/heightfield streaming across the full 4.2 km world and unify `NeonBoardwalkDistrict.ts` props onto Rapier3D rigid bodies.
- Add skeletal animation blending (glTF animations + IK foot placement) for protagonists, pedestrians, and King Kong.

### Phase 3: Physics, Vehicle & Combat Depth
- Upgrade vehicles to per-wheel raycast suspension, realistic weight transfer, tire traction curves, and visual damage states (detachable panels, shattered glass).
- Add cover-taking, vaulting, ragdoll knockdowns, and destructible environment props across all districts.
- Implement an active AI companion controller so the non-active protagonist (Maya Vance or Spider-Man) physically accompanies or meets the player in the world.

### Phase 4: Living City Simulation & Content
- Upgrade pedestrian and traffic AI with pathfinding graphs, day/night population schedules, lane-changing, and emergent street events.
- Add multi-stage narrative story missions with voiced/scripted cutscenes and branching consequences tied to the Protagonist Relationship Meter and Street Reputation.
- Replace procedural Web Audio SFX/music with layered real audio buffers (`AudioBuffer`) and positional 3D `PannerNode` / `THREE.PositionalAudio` spatial soundscapes.

### Phase 5: Production Polish & Engineering
- Add automated unit tests (economy, missions, spatial hash, save serialization) and Playwright WebGL smoke tests.
- Add an optional graphics benchmark/auto-tuner and accessibility options (remappable keys, subtitles, colorblind HUD modes).

---

## 12. Technical Notes for Future AI Coding Agents

### Important Architectural Decisions
- **Single-Engine Orchestrator Pattern:** `GameEngine.ts` is the sole owner of the Three.js `Scene`, `Camera`, `WebGLRenderer`, `EffectComposer`, and main loop. React components must remain stateless presentation/controller shells that read `HUDSnapshot` and invoke methods on `engine` — never create secondary `requestAnimationFrame` loops that mutate Three.js transforms inside React components.
- **Software GL Compatibility:** The preview/CI environment may run SwiftShader/llvmpipe software WebGL. `GameEngine.ts` explicitly detects software renderers (`isSoftwareGL`) and disables shadows, post-processing, and `requestAnimationFrame` queueing in favor of `gl.fenceSync` + `setTimeout` pacing. **Preserve this detection and fallback path.**
- **Zero-Shadow Secondary Lights:** Only the primary sun/moon `DirectionalLight` casts shadows. All neon storefront lights and vehicle headlights intentionally have `castShadow = false` and are strictly pooled (4 neon lights max) to maintain 60FPS.
- **No Police Loop by Design:** `PoliceAI.ts` is intentionally disabled in favor of `StreetReputationSystem.ts` (witnesses, CCTV cameras, disguise alleys). Do not re-enable police pursuits unless explicitly requested by the user.
- **Client/Server Dev Architecture:** `server.ts` mounts Vite middleware (`app.use(vite.middlewares)`) on port `3000`. Do **not** mount Express inside `vite.config.ts` or change the port away from `3000`.

### High-Priority Files to Inspect Before Making Changes
1. `src/game/types.ts` — Central source of truth for all interfaces (`HUDSnapshot`, `SaveData`, `VehicleSpec`, `WeaponId`, `DistrictZone`, catalogs). Almost every cross-system change starts here.
2. `src/game/GameEngine.ts` — Main loop, input bindings, modal triggers, save serialization, frustum culling, and renderer/post-processing setup.
3. `src/game/WorldManager.ts` & `src/game/NeonBoardwalkDistrict.ts` — Coordinate conventions, district bounds, spatial hash grids (`colliderGrid`, `buildingGrid`), terrain height math (`getGroundHeight`), and interior teleport anchors (`y = -80`).
4. `src/App.tsx` — Connects `GameEngine` callbacks to React modals/HUD/phone and owns phone-local React state (`photos`, `posts`, `chats`).
5. `server.ts` — Required whenever modifying browser/search/AI endpoints or static serving behavior.

### Existing Coding Conventions
- **TypeScript + ESM (`"type": "module"`):** Top-level imports; path alias `@/*` resolves to project root (`tsconfig.json`, `vite.config.ts`).
- **Tailwind CSS v4:** Uses `@import "tailwindcss";` in `src/index.css`; avoid adding legacy Tailwind v3 config files or inline style sprawl where utility classes fit.
- **Manager Separation:** Each gameplay domain lives in its own class under `src/game/` receiving `THREE.Scene` or sibling managers via constructor or method arguments.
- **Pooled / Zero-Allocation Hot Paths:** Avoid allocating `new THREE.Vector3()` / `new THREE.Matrix4()` inside per-frame loops (`tick`, `update`, `performAggressiveFrustumCulling`); reuse scratch vectors/matrices as existing managers do.

### Potential Compatibility Issues
- **Bleed-Edge Dependency Versions:** The repo runs **Three.js `0.187.0`**, **React `19.3.1`**, **Vite `8.3.8`**, **Tailwind `4.3.5`**, and **TypeScript `7.0.2`**. Verify Three.js addon import paths (`three/examples/jsm/...`) and React 19 / TS 7 compatibility when upgrading or adding libraries.
- **Iframe & Pointer Lock Constraints:** The app frequently runs inside an embedded preview iframe where `window.alert`, `window.open`, or Pointer Lock may be blocked. Keep the click-drag mouse look fallback intact and use in-app HUD notifications instead of browser alerts.
- **Tailwind v4 + `index.css`:** Custom 3D hinge keyframes (`duo-flip-open`, `duo-flip-close`, `duo-glint`) live in `src/index.css`; changing class names in `IPhoneDuo.tsx` requires matching keyframes there.

### Systems That Should Not Be Unnecessarily Rewritten
- **`WorldManager.ts` Spatial Hash Grids & `getGroundHeight()`:** All vehicles, NPCs, ramps, cameras, and Rapier3D heightfield generation depend on these exact coordinate functions and grid layouts.
- **`GameEngine.ts` Frustum Culling & Software GL Pacing:** Carefully tuned to prevent browser stalls and keep dense urban areas smooth at 60FPS.
- **`CinematicPostPass.ts` & `EffectComposer` Setup:** Specifically calibrated for crisp zero-DoF Vice City color grading, CAS sharpening, and half-res bloom without blurriness.
- **`AudioManager.ts` Procedural Synth Engine:** Self-contained, zero-asset, and free of external audio loading failures; extend rather than replace unless moving to a full managed audio asset pipeline.
- **`DuoBrowserApp.tsx` + `server.ts` Free Web Proxy:** Purpose-built to work without paid search API quotas; only touch when fixing specific upstream scraper regressions.
