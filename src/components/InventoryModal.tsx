import { useState } from 'react';
import {
  Building2,
  Car,
  CheckCircle2,
  Crosshair,
  Package,
  Shirt,
  Smile,
  Target,
  X,
} from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import {
  EMOTE_CATALOG,
  MISSIONS_CATALOG,
  OUTFIT_CATALOG,
  PROPERTIES_CATALOG,
  VEHICLE_CATALOG,
  WEAPON_CATALOG,
  WeaponId,
} from '../game/types';

interface InventoryModalProps {
  engine: GameEngine;
  revision: number;
  onClose: () => void;
}

type TabId = 'missions' | 'garage' | 'properties' | 'inventory' | 'weapons' | 'wardrobe' | 'emotes';

export function InventoryModal({ engine, onClose }: InventoryModalProps) {
  const [tab, setTab] = useState<TabId>('missions');

  const tabs: { id: TabId; label: string; icon: typeof Target }[] = [
    { id: 'missions', label: 'Missions', icon: Target },
    { id: 'garage', label: 'Garage', icon: Car },
    { id: 'properties', label: 'Properties', icon: Building2 },
    { id: 'inventory', label: 'Supplies', icon: Package },
    { id: 'weapons', label: 'Weapons', icon: Crosshair },
    { id: 'wardrobe', label: 'Style', icon: Shirt },
    { id: 'emotes', label: 'Emotes', icon: Smile },
  ];

  const pendingDividends = Math.floor(engine.economy.pendingPropertyIncome);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/88 p-2.5 sm:p-6">
      <div className="w-full max-w-5xl rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header + Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 sm:px-6 py-3 border-b border-zinc-800">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-gta text-xl sm:text-2xl tracking-wider text-zinc-100 leading-none">
                SOLANA OS HANDHELD
              </h2>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Missions, Garage, Properties, Supplies, Weapons &amp; Style
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="sm:hidden min-w-[42px] min-h-[42px] flex items-center justify-center rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700"
              aria-label="Close Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-zinc-900 rounded-lg border border-zinc-800 overflow-x-auto max-w-full">
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`min-h-[38px] shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-amber-500 text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700"
              aria-label="Close Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6">
          {/* MISSIONS */}
          {tab === 'missions' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {MISSIONS_CATALOG.map((m) => {
                const st = engine.missions.states[m.id];
                const isActive = engine.missions.activeMissionId === m.id;
                const isDone = st?.status === 'completed';

                return (
                  <div
                    key={m.id}
                    className={`rounded-lg border p-4 flex flex-col justify-between gap-3 ${
                      isActive
                        ? 'border-amber-500/70 bg-amber-500/5'
                        : 'border-zinc-800 bg-zinc-900/65'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                        <span className="capitalize">
                          {m.category} · {m.giverName}
                        </span>
                        <span className="font-mono-tabular font-semibold text-emerald-400">
                          +${m.reward.toLocaleString()}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-bold text-zinc-100 flex items-center gap-2">
                        <span>{m.title}</span>
                        {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </h3>
                      <p className="mt-1 text-xs text-zinc-400 leading-relaxed">{m.description}</p>
                      <div className="mt-2 text-[11px] text-zinc-500">
                        Start: {m.startLocation.name} · {m.objectives.length} objectives
                        {m.timeLimit ? ` · ${m.timeLimit}s timer` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isActive ? (
                        <button
                          type="button"
                          onClick={() => engine.abandonMission()}
                          className="w-full py-2 px-3 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold"
                        >
                          Pause Active Mission
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            engine.startMission(m.id);
                            onClose();
                          }}
                          className="w-full py-2 px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold"
                        >
                          {isDone ? 'Replay Mission' : 'Track & Start Mission'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* GARAGE (OWNED VEHICLES) */}
          {tab === 'garage' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {engine.economy.ownedVehicles.map((ov) => {
                const spec = VEHICLE_CATALOG[ov.specId];
                if (!spec) return null;
                return (
                  <div
                    key={ov.uid}
                    className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-4 h-4 rounded-sm border border-zinc-600"
                            style={{ backgroundColor: ov.colorHex }}
                          />
                          <h3 className="font-display text-base font-bold text-zinc-100">
                            {spec.name}
                          </h3>
                        </div>
                        <span className="text-xs text-zinc-400 capitalize">{spec.category}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-400 font-mono-tabular">
                        <span>Engine Lv.{ov.engineLevel}</span>
                        <span>·</span>
                        <span>Handling Lv.{ov.handlingLevel}</span>
                        <span>·</span>
                        <span>Armor Lv.{ov.armorLevel}</span>
                      </div>
                      <div className="mt-2 flex items-center gap-2 text-[11px] font-medium">
                        {ov.nitroInstalled && <span className="text-sky-400">Street Nitro Equipped</span>}
                        {ov.underglowHex && (
                          <span className="flex items-center gap-1 text-fuchsia-300">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-zinc-600"
                              style={{ backgroundColor: ov.underglowHex }}
                            />
                            Neon Underglow
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (engine.summonOwnedVehicle(ov.uid)) onClose();
                      }}
                      className="w-full py-2 px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold"
                    >
                      Deliver Vehicle Nearby
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* REAL ESTATE PORTFOLIO */}
          {tab === 'properties' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-zinc-400">Solana Bay Real Estate Portfolio</div>
                  <div className="mt-0.5 font-display text-base font-bold text-zinc-100">
                    {engine.economy.ownedProperties.length} / {PROPERTIES_CATALOG.length} Estates Owned ·{' '}
                    <span className="text-emerald-400 font-mono-tabular">
                      +${engine.economy.getDailyPropertyIncome().toLocaleString()}/day
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={pendingDividends <= 0}
                  onClick={() => engine.collectPropertyIncome()}
                  className={`px-4 py-2 rounded-md text-xs font-semibold font-mono-tabular ${
                    pendingDividends > 0
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  Collect Dividends (${pendingDividends.toLocaleString()})
                </button>
              </div>

              {engine.economy.ownedProperties.length === 0 ? (
                <div className="text-center py-10 text-sm text-zinc-400">
                  No estates acquired yet. Visit Solana Realty & Brokerage in Downtown Financial to invest.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {PROPERTIES_CATALOG.filter((p) => engine.economy.ownedProperties.includes(p.id)).map((prop) => (
                    <div
                      key={prop.id}
                      className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-base font-bold text-zinc-100">{prop.name}</h3>
                          <span className="font-mono-tabular text-xs text-emerald-400">
                            +${prop.dailyIncome.toLocaleString()}/day
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 mt-1">{prop.district} · {prop.description}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            engine.fastTravelToProperty(prop.id);
                            onClose();
                          }}
                          className="py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                        >
                          Fast Travel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            engine.setWaypoint(prop.x, prop.z, prop.name);
                            onClose();
                          }}
                          className="py-2 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold"
                        >
                          Set GPS Pin
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUPPLIES & INVENTORY */}
          {tab === 'inventory' && (
            <div>
              {engine.economy.inventory.length === 0 ? (
                <div className="text-center py-12 text-sm text-zinc-400">
                  Your backpack is empty. Visit Bay Mart or Circuit Bay Electronics to stock up.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {engine.economy.inventory.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-sm font-bold text-zinc-100">{item.name}</h3>
                          <span className="font-mono-tabular text-xs text-amber-400">
                            x{item.quantity}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-zinc-400">{item.description}</p>
                      </div>
                      {item.category !== 'electronics' ? (
                        <button
                          type="button"
                          onClick={() => engine.useInventoryItem(item.id)}
                          className="px-3.5 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
                        >
                          Use
                        </button>
                      ) : (
                        <span className="text-xs text-cyan-400 font-medium whitespace-nowrap">
                          Equipped
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* WEAPONS */}
          {tab === 'weapons' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(['unarmed', 'stun_baton', 'pistol', 'shotgun', 'smg', 'rifle'] as WeaponId[]).map((wid) => {
                const spec = WEAPON_CATALOG[wid];
                const slot = engine.weapons.slots[wid];
                const active = engine.weapons.equipped === wid;
                return (
                  <div
                    key={wid}
                    className={`rounded-lg border p-4 flex flex-col justify-between gap-3 ${
                      active
                        ? 'border-amber-500/70 bg-amber-500/5'
                        : 'border-zinc-800 bg-zinc-900/65'
                    }`}
                  >
                    <div>
                      <h3 className="font-display text-sm font-bold text-zinc-100">{spec.name}</h3>
                      <p className="mt-1 text-xs text-zinc-400">{spec.description}</p>
                      <div className="mt-2 text-xs font-mono-tabular text-zinc-300">
                        {slot.owned
                          ? wid === 'unarmed'
                            ? 'Ready'
                            : `Ammo: ${slot.ammoInMag} / ${slot.ammoReserve}`
                          : 'Locked — Visit Ironworks Armory'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!slot.owned}
                      onClick={() => {
                        engine.selectWeapon(wid);
                        onClose();
                      }}
                      className={`w-full py-2 rounded-md text-xs font-semibold ${
                        !slot.owned
                          ? 'bg-zinc-900 text-zinc-600 cursor-not-allowed border border-zinc-800'
                          : active
                          ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/50'
                          : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                      }`}
                    >
                      {!slot.owned ? 'Not Owned' : active ? 'Equipped' : 'Equip'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* WARDROBE & FITNESS PROFILE */}
          {tab === 'wardrobe' && (
            <div className="space-y-5">
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                <div>
                  <div className="text-zinc-500">Max HP</div>
                  <div className="font-mono-tabular font-semibold text-emerald-400">{engine.player.maxHealth}</div>
                </div>
                <div>
                  <div className="text-zinc-500">Max Stamina</div>
                  <div className="font-mono-tabular font-semibold text-sky-400">{engine.player.maxStamina}</div>
                </div>
                <div>
                  <div className="text-zinc-500">Hairstyle</div>
                  <div className="capitalize font-semibold text-zinc-200">{engine.player.appearance.hairStyle}</div>
                </div>
                <div>
                  <div className="text-zinc-500">Jewelry</div>
                  <div className="capitalize font-semibold text-amber-300">
                    {engine.player.appearance.chainStyle === 'none'
                      ? 'Standard'
                      : `${engine.player.appearance.chainStyle} chain`}
                  </div>
                </div>
                <div>
                  <div className="text-zinc-500">Tattoo Ink</div>
                  <div className="font-semibold text-zinc-200">
                    {engine.player.appearance.tattooSleeve ? 'Forearm Sleeve' : 'None'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {OUTFIT_CATALOG.filter((o) => engine.economy.ownedOutfits.includes(o.id)).map((o) => {
                  const active = engine.player.currentOutfitId === o.id;
                  return (
                    <div
                      key={o.id}
                      className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <h3 className="font-display text-sm font-bold text-zinc-100">{o.name}</h3>
                        <p className="mt-1 text-xs text-zinc-400">{o.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => engine.buyOrEquipOutfit(o.id)}
                        className={`w-full py-2 rounded-md text-xs font-semibold ${
                          active
                            ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/50'
                            : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                        }`}
                      >
                        {active ? 'Currently Wearing' : 'Wear Outfit'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* EMOTES & CHARACTER ANIMATIONS */}
          {tab === 'emotes' && (
            <div className="space-y-4">
              <p className="text-xs text-zinc-400">
                Select an animation below or press <strong className="text-zinc-200">G</strong> anytime on foot to open the quick emote bar.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {EMOTE_CATALOG.map((em) => {
                  const active = engine.player.activeEmote === em.id;
                  return (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => {
                        engine.triggerEmote(em.id);
                        onClose();
                      }}
                      className={`rounded-lg border p-4 text-left transition-colors ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-zinc-800 bg-zinc-900/70 hover:bg-zinc-800 text-zinc-100'
                      }`}
                    >
                      <div className="font-display text-sm font-bold">{em.label}</div>
                      <div className="mt-1 text-[11px] text-zinc-400">
                        {active ? 'Currently Performing' : 'Click to Perform'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
