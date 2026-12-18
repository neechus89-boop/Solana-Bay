import { useState } from 'react';
import {
  Building2,
  Check,
  Coins,
  Dumbbell,
  Flame,
  Gem,
  Home,
  Music,
  Plane,
  Scissors,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  ChainStyleId,
  HairStyleId,
  OUTFIT_CATALOG,
  PROPERTIES_CATALOG,
  SHOP_ITEM_CATALOG,
  ShopType,
  VEHICLE_CATALOG,
  WEAPON_CATALOG,
  WatchStyleId,
  WeaponId,
} from '../game/types';
import { GameEngine } from '../game/GameEngine';

interface ShopModalProps {
  engine: GameEngine;
  shopType: ShopType;
  title: string;
  revision: number;
  onSwitchShop?: (shopType: ShopType, title: string) => void;
  onClose: () => void;
}

const PAINT_SWATCHES = [
  { name: 'Crimson Red', hex: '#e11d48' },
  { name: 'Solaris Amber', hex: '#f59e0b' },
  { name: 'Pacific Blue', hex: '#2563eb' },
  { name: 'Emerald Coast', hex: '#10b981' },
  { name: 'Obsidian Matte', hex: '#18181b' },
  { name: 'Pearl White', hex: '#f8fafc' },
  { name: 'Mirage Violet', hex: '#7c3aed' },
  { name: 'Electric Cyan', hex: '#06b6d4' },
];

const UNDERGLOW_SWATCHES = [
  { name: 'Vice Flamingo', hex: '#ec4899' },
  { name: 'Electric Cyan', hex: '#22d3ee' },
  { name: 'Mirage Violet', hex: '#a855f7' },
  { name: 'Solaris Gold', hex: '#fbbf24' },
  { name: 'Venom Lime', hex: '#84cc16' },
  { name: 'Crimson Pulse', hex: '#f43f5e' },
];

const RIM_SWATCHES = [
  { name: 'Chrome Silver', hex: '#e4e4e7' },
  { name: '24K Gold Alloy', hex: '#f59e0b' },
  { name: 'Stealth Black', hex: '#18181b' },
  { name: 'Bronze Sport', hex: '#b45309' },
  { name: 'Ice Cyan', hex: '#38bdf8' },
];

const HAIR_STYLES: { id: HairStyleId; name: string; price: number; desc: string }[] = [
  { id: 'fade', name: 'Coastal Taper Fade', price: 85, desc: 'Clean high-top fade favored along Oceanfront Strip.' },
  { id: 'short', name: 'Classic Executive Crop', price: 65, desc: 'Sharp low-maintenance cut for Downtown.' },
  { id: 'pompadour', name: 'Vice Sunset Pompadour', price: 140, desc: 'Swept high-volume retro coastal silhouette.' },
  { id: 'afro', name: 'Solana Natural Crown', price: 110, desc: 'Full sculpted crown silhouette.' },
  { id: 'long', name: 'Surfer Waves', price: 130, desc: 'Shoulder-length Golden Coast beach flow.' },
];

const HAIR_COLORS = [
  { name: 'Jet Black', hex: '#1c1917' },
  { name: 'Espresso', hex: '#451a03' },
  { name: 'Sun-Bleached Blonde', hex: '#d97706' },
  { name: 'Platinum Silver', hex: '#e4e4e7' },
  { name: 'Mirage Pink', hex: '#ec4899' },
  { name: 'Cyber Teal', hex: '#06b6d4' },
];

const SHADES_OPTIONS: { name: string; hex: string | null; price: number }[] = [
  { name: 'No Shades', hex: null, price: 0 },
  { name: 'Obsidian Wayfarers', hex: '#09090b', price: 120 },
  { name: 'Vice Flamingo Tint', hex: '#ec4899', price: 180 },
  { name: 'Cyber Cyan Visor', hex: '#06b6d4', price: 210 },
  { name: 'Gold Sunset Aviators', hex: '#f59e0b', price: 240 },
];

const CHAIN_OPTIONS: { id: ChainStyleId; name: string; price: number; desc: string }[] = [
  { id: 'none', name: 'Remove Chain', price: 0, desc: 'Clean collar with no neckwear.' },
  { id: 'obsidian', name: 'Obsidian Titanium Link', price: 1450, desc: 'Brushed dark titanium Cuban link.' },
  { id: 'gold', name: '24K Solana Cuban Chain', price: 2400, desc: 'Heavy mirror-polished gold links.' },
  { id: 'diamond', name: 'Ice Diamond Tennis Chain', price: 5800, desc: 'VVS radiant white-gold statement piece.' },
];

const WATCH_OPTIONS: { id: WatchStyleId; name: string; price: number; desc: string }[] = [
  { id: 'none', name: 'No Wristwatch', price: 0, desc: 'Bare wrist.' },
  { id: 'gold', name: 'Aurelia 24K Chronograph', price: 1950, desc: 'Swiss-inspired gold diver timepiece.' },
  { id: 'cyber', name: 'Solana Cyber Holo-Watch', price: 2800, desc: 'Luminous cyan titanium smart chronometer.' },
];

export function ShopModal({ engine, shopType, title, onSwitchShop, onClose }: ShopModalProps) {
  const [selectedColor, setSelectedColor] = useState('#e11d48');
  const [selectedUnderglow, setSelectedUnderglow] = useState('#ec4899');
  const [selectedRim, setSelectedRim] = useState('#f59e0b');
  const [bankAmount, setBankAmount] = useState('500');
  const [feedback, setFeedback] = useState<string | null>(null);

  const wallet = engine.economy.wallet;
  const bank = engine.economy.bankBalance;
  const dirtyLoot = engine.economy.dirtyLoot;
  const parsedAmt = Math.max(0, Math.floor(Number(bankAmount) || 0));
  const app = engine.player.appearance;
  const stats = engine.player.stats;
  const pendingDividends = Math.floor(engine.economy.pendingPropertyIncome);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/88 p-2.5 sm:p-6">
      <div className="w-full max-w-4xl rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4 border-b border-zinc-800">
          <div className="min-w-0">
            <h2 className="font-gta text-2xl sm:text-3xl tracking-wider text-white truncate leading-none">{title}</h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs font-mono-tabular">
              <span className="text-emerald-400">Cash: ${wallet.toLocaleString()}</span>
              <span className="text-zinc-600">·</span>
              <span className="text-sky-400">Bank: ${bank.toLocaleString()}</span>
              {dirtyLoot > 0 && (
                <>
                  <span className="text-zinc-600">·</span>
                  <span className="text-amber-400">Stolen Loot: ${dirtyLoot.toLocaleString()}</span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {feedback && (
          <div className="px-6 py-2.5 bg-zinc-900 border-b border-zinc-800 text-xs text-amber-300 font-medium">
            {feedback}
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* BANK & ATM */}
          {(shopType === 'bank' || shopType === 'atm') && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
                  <h3 className="font-display text-sm font-semibold text-zinc-200">
                    Solana National Account Transfer
                  </h3>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">Amount (USD)</label>
                    <input
                      type="number"
                      min={1}
                      value={bankAmount}
                      onChange={(e) => setBankAmount(e.target.value)}
                      className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm font-mono-tabular text-zinc-100 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[100, 500, 1000, 2500, 5000].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setBankAmount(String(v))}
                        className="px-2.5 py-1 text-xs font-mono-tabular rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                      >
                        ${v.toLocaleString()}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const ok = engine.bankDeposit(parsedAmt);
                        setFeedback(ok ? `Deposited $${parsedAmt.toLocaleString()}.` : 'Insufficient wallet cash.');
                      }}
                      className="py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
                    >
                      Deposit Cash
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const ok = engine.bankWithdraw(parsedAmt);
                        setFeedback(ok ? `Withdrew $${parsedAmt.toLocaleString()}.` : 'Insufficient bank balance.');
                      }}
                      className="py-2.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
                    >
                      Withdraw Cash
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4 flex flex-col max-h-80">
                <h3 className="font-display text-sm font-semibold text-zinc-200 mb-3">
                  Transaction History
                </h3>
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {engine.economy.transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-2 py-2 border-b border-zinc-800/80 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="text-zinc-200 truncate">{tx.description}</div>
                        <div className="text-[11px] text-zinc-500 font-mono-tabular">{tx.timestamp}</div>
                      </div>
                      <span
                        className={`font-mono-tabular font-semibold whitespace-nowrap ${
                          tx.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {tx.amount >= 0 ? '+' : ''}${Math.abs(tx.amount).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* CLOTHING STORE */}
          {shopType === 'clothing' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {OUTFIT_CATALOG.map((o) => {
                const owned = engine.economy.ownedOutfits.includes(o.id);
                const equipped = engine.player.currentOutfitId === o.id;
                return (
                  <div
                    key={o.id}
                    className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-sm font-bold text-zinc-100">{o.name}</h3>
                        <span className="font-mono-tabular text-xs font-semibold text-amber-400">
                          {owned ? 'Owned' : `$${o.price.toLocaleString()}`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">{o.description}</p>
                      <div className="mt-3 flex items-center gap-2">
                        <span className="w-5 h-5 rounded border border-zinc-600" style={{ backgroundColor: o.jacketColor }} title="Jacket" />
                        <span className="w-5 h-5 rounded border border-zinc-600" style={{ backgroundColor: o.shirtColor }} title="Shirt" />
                        <span className="w-5 h-5 rounded border border-zinc-600" style={{ backgroundColor: o.pantsColor }} title="Pants" />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const res = engine.buyOrEquipOutfit(o.id);
                        setFeedback(res.message);
                      }}
                      className={`w-full py-2 px-3 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                        equipped
                          ? 'bg-emerald-600/20 border border-emerald-500/50 text-emerald-300'
                          : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Equipped
                        </>
                      ) : owned ? (
                        'Wear Outfit'
                      ) : (
                        `Buy for $${o.price.toLocaleString()}`
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* BARBER & TATTOO STUDIO */}
          {shopType === 'barber' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-sm font-bold text-zinc-200 mb-3 flex items-center gap-2">
                  <Scissors className="w-4 h-4 text-amber-400" />
                  <span>Hairstyles</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {HAIR_STYLES.map((hs) => {
                    const active = app.hairStyle === hs.id;
                    return (
                      <div
                        key={hs.id}
                        className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-bold text-zinc-100">{hs.name}</span>
                            <span className="font-mono-tabular text-xs text-amber-400">${hs.price}</span>
                          </div>
                          <p className="mt-1 text-xs text-zinc-400">{hs.desc}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setFeedback(engine.buyBarberStyle({ hairStyle: hs.id }, active ? 0 : hs.price, hs.name).message)
                          }
                          className={`w-full py-1.5 rounded-md text-xs font-semibold ${
                            active
                              ? 'bg-emerald-600/20 border border-emerald-500/50 text-emerald-300'
                              : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                          }`}
                        >
                          {active ? 'Current Style' : `Style ($${hs.price})`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
                  <h4 className="font-display text-sm font-bold text-zinc-100">Hair Dye ($45)</h4>
                  <div className="flex flex-wrap gap-2">
                    {HAIR_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() =>
                          setFeedback(engine.buyBarberStyle({ hairColor: c.hex }, 45, `${c.name} Dye`).message)
                        }
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-xs ${
                          app.hairColor === c.hex
                            ? 'border-amber-400 bg-zinc-800 text-zinc-100'
                            : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:bg-zinc-800'
                        }`}
                      >
                        <span className="w-3.5 h-3.5 rounded-sm border border-zinc-600" style={{ backgroundColor: c.hex }} />
                        <span>{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
                  <h4 className="font-display text-sm font-bold text-zinc-100">Designer Shades & Ink</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {SHADES_OPTIONS.map((sh) => {
                      const active = app.shadesColor === sh.hex;
                      return (
                        <button
                          key={sh.name}
                          type="button"
                          onClick={() =>
                            setFeedback(engine.buyBarberStyle({ shadesColor: sh.hex }, active ? 0 : sh.price, sh.name).message)
                          }
                          className={`px-2.5 py-1.5 rounded-md border text-xs ${
                            active
                              ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                              : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:bg-zinc-800'
                          }`}
                        >
                          {sh.name} {sh.price > 0 && !active ? `($${sh.price})` : ''}
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-2 border-t border-zinc-800 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-zinc-200">Tribal Forearm Tattoo Sleeve</div>
                      <div className="text-[11px] text-zinc-400">Visible custom forearm ink artwork</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFeedback(
                          engine.buyBarberStyle(
                            { tattooSleeve: !app.tattooSleeve },
                            app.tattooSleeve ? 0 : 220,
                            app.tattooSleeve ? 'Laser Removal' : 'Forearm Tattoo Sleeve'
                          ).message
                        )
                      }
                      className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold"
                    >
                      {app.tattooSleeve ? 'Remove Ink' : 'Apply Ink ($220)'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* LUXURY JEWELRY BOUTIQUE */}
          {shopType === 'jewelry' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-sm font-bold text-zinc-200 mb-3 flex items-center gap-2">
                  <Gem className="w-4 h-4 text-cyan-400" />
                  <span>Statement Neck Chains</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {CHAIN_OPTIONS.map((ch) => {
                    const active = app.chainStyle === ch.id;
                    return (
                      <div
                        key={ch.id}
                        className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-display text-sm font-bold text-zinc-100">{ch.name}</span>
                            <span className="font-mono-tabular text-xs font-semibold text-amber-400">
                              {ch.price === 0 ? 'Free' : `$${ch.price.toLocaleString()}`}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-zinc-400">{ch.desc}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setFeedback(engine.buyJewelry({ chainStyle: ch.id }, active ? 0 : ch.price, ch.name).message)
                          }
                          className={`w-full py-2 rounded-md text-xs font-semibold ${
                            active
                              ? 'bg-emerald-600/20 border border-emerald-500/50 text-emerald-300'
                              : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                          }`}
                        >
                          {active ? 'Currently Wearing' : ch.price === 0 ? 'Remove' : `Buy & Wear ($${ch.price.toLocaleString()})`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-bold text-zinc-200 mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Luxury Timepieces</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {WATCH_OPTIONS.map((w) => {
                    const active = app.watchStyle === w.id;
                    return (
                      <div
                        key={w.id}
                        className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-bold text-zinc-100">{w.name}</span>
                            <span className="font-mono-tabular text-xs text-amber-400">
                              {w.price === 0 ? 'Free' : `$${w.price.toLocaleString()}`}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-zinc-400">{w.desc}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setFeedback(engine.buyJewelry({ watchStyle: w.id }, active ? 0 : w.price, w.name).message)
                          }
                          className={`w-full py-2 rounded-md text-xs font-semibold ${
                            active
                              ? 'bg-emerald-600/20 border border-emerald-500/50 text-emerald-300'
                              : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                          }`}
                        >
                          {active ? 'Wearing' : w.price === 0 ? 'Remove' : `Purchase ($${w.price.toLocaleString()})`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* IRON COAST BEACHFRONT GYM */}
          {shopType === 'gym' && (
            <div className="space-y-5">
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div>
                  <div className="text-[11px] text-zinc-400">Max Health</div>
                  <div className="font-display text-lg font-bold text-emerald-400 font-mono-tabular">
                    {engine.player.maxHealth}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-zinc-400">Max Stamina</div>
                  <div className="font-display text-lg font-bold text-sky-400 font-mono-tabular">
                    {engine.player.maxStamina}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-zinc-400">Sprint Bonus</div>
                  <div className="font-display text-lg font-bold text-amber-400 font-mono-tabular">
                    +{stats.sprintBonus.toFixed(1)} m/s
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-zinc-400">Workouts Logged</div>
                  <div className="font-display text-lg font-bold text-zinc-100 font-mono-tabular">
                    {stats.gymSessions}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <Dumbbell className="w-5 h-5 text-emerald-400 mb-2" />
                    <h3 className="font-display text-sm font-bold text-zinc-100">Heavy Bench Press</h3>
                    <p className="mt-1 text-xs text-zinc-400">
                      Permanently adds +10 Max Health (up to 150 HP) and restores full health.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={stats.maxHealthBonus >= 50}
                    onClick={() => setFeedback(engine.trainAtGym('strength').message)}
                    className={`w-full py-2 rounded-md text-xs font-semibold ${
                      stats.maxHealthBonus >= 50
                        ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    {stats.maxHealthBonus >= 50 ? 'Maxed Out' : 'Train Strength ($150)'}
                  </button>
                </div>

                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <Flame className="w-5 h-5 text-sky-400 mb-2" />
                    <h3 className="font-display text-sm font-bold text-zinc-100">Oceanfront Cardio</h3>
                    <p className="mt-1 text-xs text-zinc-400">
                      Permanently adds +15 Max Stamina (up to 175) for longer sprints and dodge rolls.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={stats.maxStaminaBonus >= 75}
                    onClick={() => setFeedback(engine.trainAtGym('cardio').message)}
                    className={`w-full py-2 rounded-md text-xs font-semibold ${
                      stats.maxStaminaBonus >= 75
                        ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                        : 'bg-sky-600 hover:bg-sky-500 text-white'
                    }`}
                  >
                    {stats.maxStaminaBonus >= 75 ? 'Maxed Out' : 'Train Cardio ($150)'}
                  </button>
                </div>

                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <Sparkles className="w-5 h-5 text-amber-400 mb-2" />
                    <h3 className="font-display text-sm font-bold text-zinc-100">Boardwalk Sprint Drills</h3>
                    <p className="mt-1 text-xs text-zinc-400">
                      Permanently increases top foot sprint velocity by +0.6 m/s (up to +2.4).
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={stats.sprintBonus >= 2.4}
                    onClick={() => setFeedback(engine.trainAtGym('sprint').message)}
                    className={`w-full py-2 rounded-md text-xs font-semibold ${
                      stats.sprintBonus >= 2.4
                        ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                        : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                    }`}
                  >
                    {stats.sprintBonus >= 2.4 ? 'Maxed Out' : 'Train Agility ($150)'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* REAL ESTATE BROKERAGE */}
          {shopType === 'realty' && (
            <div className="space-y-5">
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-zinc-400">Owned Solana Bay Portfolio</div>
                  <div className="mt-0.5 font-display text-base font-bold text-zinc-100">
                    {engine.economy.ownedProperties.length} Estates ·{' '}
                    <span className="text-emerald-400 font-mono-tabular">
                      +${engine.economy.getDailyPropertyIncome().toLocaleString()}/day
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={pendingDividends <= 0}
                  onClick={() => setFeedback(engine.collectPropertyIncome().message)}
                  className={`px-4 py-2 rounded-md text-xs font-semibold font-mono-tabular ${
                    pendingDividends > 0
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  Collect Dividends (${pendingDividends.toLocaleString()})
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {PROPERTIES_CATALOG.map((prop) => {
                  const owned = engine.economy.ownedProperties.includes(prop.id);
                  return (
                    <div
                      key={prop.id}
                      className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-base font-bold text-zinc-100 flex items-center gap-1.5">
                              <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
                              <span>{prop.name}</span>
                            </h3>
                            <div className="text-[11px] text-zinc-400 mt-0.5">{prop.district}</div>
                          </div>
                          <span className="font-mono-tabular text-xs font-semibold text-amber-400">
                            {owned ? 'Owned' : `$${prop.price.toLocaleString()}`}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-zinc-400">{prop.description}</p>
                        <div className="mt-2 text-xs font-mono-tabular text-emerald-400">
                          Passive Income: +${prop.dailyIncome.toLocaleString()} / day
                        </div>
                      </div>
                      {owned ? (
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
                            Set GPS
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setFeedback(engine.buyProperty(prop.id).message)}
                          className="w-full py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold"
                        >
                          Purchase Estate (${prop.price.toLocaleString()})
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VEHICLE DEALERSHIP */}
          {shopType === 'dealership' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-zinc-400 mr-2">Select Factory Finish:</span>
                {PAINT_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    onClick={() => setSelectedColor(sw.hex)}
                    title={sw.name}
                    className={`w-6 h-6 rounded-md border-2 transition-transform ${
                      selectedColor === sw.hex ? 'border-amber-400 scale-110' : 'border-zinc-700'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Object.values(VEHICLE_CATALOG)
                  .filter((v) => v.purchasable)
                  .map((v) => (
                    <div
                      key={v.id}
                      className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="font-display text-base font-bold text-zinc-100">{v.name}</h3>
                          <span className="font-mono-tabular text-sm font-semibold text-amber-400">
                            ${v.price.toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 mt-0.5 capitalize">
                          {v.category} · {v.description}
                        </p>
                        <div className="mt-3 space-y-1.5 text-[11px]">
                          <SpecRow label="Top Speed" pct={Math.min(100, Math.round((v.topSpeed / 48) * 100))} />
                          <SpecRow label="Acceleration" pct={Math.min(100, Math.round((v.accel / 28) * 100))} />
                          <SpecRow label="Handling" pct={Math.min(100, Math.round((v.handling / 3.8) * 100))} />
                          <SpecRow label="Durability" pct={Math.min(100, Math.round((v.maxHealth / 260) * 100))} />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const res = engine.buyVehicle(v.id, selectedColor);
                          setFeedback(res.message);
                        }}
                        className="w-full py-2 px-4 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition-colors"
                      >
                        Purchase & Deliver Outside
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* RESTAURANT / COFFEE / NIGHTCLUB / CONVENIENCE / ELECTRONICS / SURPLUS / ARCADE / PHARMACY / BJP */}
          {(shopType === 'restaurant' ||
            shopType === 'coffee' ||
            shopType === 'nightclub' ||
            shopType === 'convenience' ||
            shopType === 'electronics' ||
            shopType === 'surplus' ||
            shopType === 'arcade' ||
            shopType === 'pharmacy' ||
            shopType === 'bjp') && (
            <div className="space-y-4">
              {shopType === 'bjp' && (
                <div className="rounded-lg border border-orange-500/50 bg-gradient-to-r from-orange-950/60 via-zinc-900/90 to-emerald-950/60 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-gta text-2xl tracking-wider text-orange-400 leading-none">
                      BJP · KERALA MEGA EMPORIUM
                    </div>
                    <div className="text-xs text-zinc-200 mt-1">
                      Official Kochi Avenue flagship — HIT Cockroach Repellent Spray, Kerala elixirs, Sadya meals, Munnar honey &amp; quantum cells.
                    </div>
                  </div>
                </div>
              )}

              {shopType === 'pharmacy' && (
                <div className="rounded-lg border border-emerald-500/45 bg-emerald-950/35 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-gta text-xl tracking-wider text-emerald-300 leading-none">
                      SOLANA GENERAL HOSPITAL PHARMACY · RX
                    </div>
                    <div className="text-xs text-zinc-300 mt-1">
                      Dispensed directly by licensed pharmacists — clinical medkits, overheal serums &amp; adrenaline injectors apply immediately.
                    </div>
                  </div>
                </div>
              )}

              {shopType === 'nightclub' && (
                <div className="rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Music className="w-5 h-5 text-fuchsia-400" />
                    <div>
                      <div className="font-display text-sm font-bold text-zinc-100">Club Mirage Main Dance Floor</div>
                      <div className="text-xs text-zinc-300">
                        Jump on the neon floor and dance alongside the live Club Mirage crowd.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      engine.triggerEmote('dance');
                      onClose();
                    }}
                    className="px-4 py-2 rounded-md bg-fuchsia-500 hover:bg-fuchsia-400 text-zinc-950 text-xs font-bold"
                  >
                    Hit Dance Floor
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {SHOP_ITEM_CATALOG.filter((item) => item.shop === shopType).map((item) => {
                  const isHitSpray = item.id === 'bjp_hit_spray';
                  return (
                    <div
                      key={item.id}
                      className={`rounded-lg border p-4 flex flex-col justify-between gap-3 ${
                        isHitSpray
                          ? 'border-red-500/60 bg-gradient-to-br from-red-950/45 via-zinc-900/85 to-zinc-900/85'
                          : 'border-zinc-800 bg-zinc-900/70'
                      }`}
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="font-display text-sm font-bold text-zinc-100 flex items-center gap-2">
                            <span>{item.name}</span>
                            {isHitSpray && (
                              <span className="px-1.5 py-0.5 rounded bg-red-600 text-[9px] font-bold uppercase tracking-wider text-white">
                                Anti-Pest Spray
                              </span>
                            )}
                          </h3>
                          <span className="font-mono-tabular text-sm font-semibold text-amber-400">
                            ${item.price.toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-zinc-400">{item.description}</p>
                        <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-emerald-400 font-mono-tabular">
                          {item.healthRestore && <span>+{item.healthRestore} Health</span>}
                          {item.hungerRestore && <span>+{item.hungerRestore} Hunger</span>}
                          {item.staminaRestore && <span>+{item.staminaRestore} Stamina</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const res = engine.buyShopItem(item.id);
                          setFeedback(res.message);
                        }}
                        className={`w-full py-2 px-3 rounded-md text-xs font-semibold transition-colors ${
                          isHitSpray
                            ? 'bg-red-500 hover:bg-red-400 text-white'
                            : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                        }`}
                      >
                        {isHitSpray
                          ? 'Buy & Spray HIT ($40)'
                          : shopType === 'restaurant' ||
                            shopType === 'coffee' ||
                            shopType === 'nightclub' ||
                            shopType === 'arcade'
                          ? 'Order & Enjoy Now'
                          : 'Buy Item'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* BAYSIDE PAWN & FENCE */}
          {shopType === 'pawn' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-500/40 bg-zinc-900/80 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-amber-400 font-display text-base font-bold">
                    <Coins className="w-5 h-5" />
                    <span>No-Questions Cash Laundering (+15% Fence Bonus)</span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Convert stolen shop registers, bank vault bags, and pickpocketed cash into clean wallet funds.
                  </p>
                  <div className="pt-1 text-sm font-mono-tabular text-zinc-200">
                    Stolen Loot Held:{' '}
                    <span className="text-amber-400 font-bold">${dirtyLoot.toLocaleString()}</span>
                    {dirtyLoot > 0 && (
                      <span className="text-emerald-400 ml-2">
                        → Clean Payout: ${Math.round(dirtyLoot * 1.15).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={dirtyLoot <= 0}
                  onClick={() => setFeedback(engine.fenceDirtyLoot().message)}
                  className={`px-5 py-2.5 rounded-lg text-xs font-bold transition-colors ${
                    dirtyLoot > 0
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  {dirtyLoot > 0
                    ? `Fence All Loot (+$${Math.round(dirtyLoot * 1.15).toLocaleString()})`
                    : 'No Stolen Loot to Fence'}
                </button>
              </div>
            </div>
          )}

          {/* AVIATION CHARTER & COASTAL HANGAR */}
          {(shopType === 'flight_school' || shopType === 'hangar') && (
            <div className="space-y-4">
              <div className="rounded-lg border border-sky-500/30 bg-sky-500/5 px-4 py-3 text-xs text-sky-200 flex items-center gap-2.5">
                <Plane className="w-4 h-4 text-sky-400 shrink-0" />
                <span>
                  {shopType === 'hangar'
                    ? 'Launching from Paloma Bluff Private Coastal Hangar — aircraft will spawn on your private runway.'
                    : 'Launching from Solana International Airport Charter — aircraft will spawn on Runway 09.'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Object.values(VEHICLE_CATALOG)
                  .filter(
                    (v) =>
                      v.isAircraft && (v.purchasable || engine.economy.ownedAircraft.includes(v.id))
                  )
                  .map((v) => {
                    const owned = engine.economy.ownedAircraft.includes(v.id);
                    return (
                      <div
                        key={v.id}
                        className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-display text-base font-bold text-zinc-100">{v.name}</h3>
                            <span className="font-mono-tabular text-xs font-semibold text-amber-400">
                              {owned ? 'Owned in Hangar' : `$${v.price.toLocaleString()}`}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-zinc-400 capitalize">
                            {v.category} · {v.description}
                          </p>
                          <div className="mt-3 space-y-1.5 text-[11px]">
                            <SpecRow
                              label="Airspeed"
                              pct={Math.min(100, Math.round((v.topSpeed / 95) * 100))}
                            />
                            <SpecRow
                              label="Agility"
                              pct={Math.min(100, Math.round(((v.rollRate || 1.8) / 2.6) * 100))}
                            />
                            <SpecRow
                              label="Airframe"
                              pct={Math.min(100, Math.round((v.maxHealth / 300) * 100))}
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const res = engine.buyOrLaunchAircraft(v.id, shopType === 'hangar');
                            if (res.ok) {
                              onClose();
                            } else {
                              setFeedback(res.message);
                            }
                          }}
                          className={`w-full py-2 px-4 rounded-md text-xs font-semibold transition-colors ${
                            owned
                              ? 'bg-sky-600 hover:bg-sky-500 text-white'
                              : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                          }`}
                        >
                          {owned ? 'Prep on Runway' : `Acquire & Prep ($${v.price.toLocaleString()})`}
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* PALOMA BLUFF SAFEHOUSE VILLA HUB */}
          {shopType === 'safehouse' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-emerald-500/40 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3">
                <div>
                  <Home className="w-5 h-5 text-emerald-400 mb-2" />
                  <h3 className="font-display text-base font-bold text-zinc-100">
                    Rest & Save Villa Progress
                  </h3>
                  <p className="mt-1 text-xs text-zinc-400">
                    Rest in the Paloma Bluff master suite to restore 100% Health, Stamina, Hunger, and force a save.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedback(engine.safehouseRestAndSave())}
                  className="w-full py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  Rest & Save Now
                </button>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3">
                <div>
                  <Building2 className="w-5 h-5 text-sky-400 mb-2" />
                  <h3 className="font-display text-base font-bold text-zinc-100">
                    Safehouse Vault & Bank Terminal
                  </h3>
                  <p className="mt-1 text-xs text-zinc-400">
                    Deposit cash safely off-person and inspect your Solana National Bank ledger.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSwitchShop?.('bank', 'Paloma Villa Vault & Bank')}
                  className="w-full py-2 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                >
                  Open Vault Terminal
                </button>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3">
                <div>
                  <Wrench className="w-5 h-5 text-amber-400 mb-2" />
                  <h3 className="font-display text-base font-bold text-zinc-100">
                    4-Bay Private Garage Workshop
                  </h3>
                  <p className="mt-1 text-xs text-zinc-400">
                    Repair, respray, add neon underglow, or install twin-turbo & nitro upgrades.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSwitchShop?.('garage', 'Paloma Villa Private Garage')}
                  className="w-full py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold"
                >
                  Open Garage Tuning
                </button>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3">
                <div>
                  <Plane className="w-5 h-5 text-fuchsia-400 mb-2" />
                  <h3 className="font-display text-base font-bold text-zinc-100">
                    Private Coastal Hangar
                  </h3>
                  <p className="mt-1 text-xs text-zinc-400">
                    Launch your Skyhawk prop plane, Maverick patrol helicopter, or Eclipse executive jet.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSwitchShop?.('hangar', 'Paloma Bluff Private Coastal Hangar')}
                  className="w-full py-2 rounded-md bg-fuchsia-500 hover:bg-fuchsia-400 text-zinc-950 text-xs font-semibold"
                >
                  Open Coastal Hangar
                </button>
              </div>
            </div>
          )}

          {/* ARMORY (WEAPONS & AMMO) */}
          {shopType === 'armory' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(['stun_baton', 'pistol', 'shotgun', 'smg', 'rifle'] as WeaponId[]).map((wid) => {
                const spec = WEAPON_CATALOG[wid];
                const slot = engine.weapons.slots[wid];
                return (
                  <div
                    key={wid}
                    className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-sm font-bold text-zinc-100">{spec.name}</h3>
                        <span className="font-mono-tabular text-xs font-semibold text-amber-400">
                          {slot.owned
                            ? `Ammo +${spec.ammoPack}: $${spec.ammoPrice}`
                            : `$${spec.price.toLocaleString()}`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">{spec.description}</p>
                      <div className="mt-2 flex items-center gap-3 text-[11px] text-zinc-400 font-mono-tabular">
                        <span>Power {spec.damage * spec.pellets}</span>
                        <span>·</span>
                        <span>Range {spec.range}m</span>
                        {slot.owned && (
                          <>
                            <span>·</span>
                            <span className="text-sky-400">
                              Stock {slot.ammoInMag}/{slot.ammoReserve}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const res = engine.buyWeaponOrAmmo(wid);
                        setFeedback(res.message);
                      }}
                      className="w-full py-2 px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition-colors"
                    >
                      {slot.owned ? `Buy Ammo Pack ($${spec.ammoPrice})` : `Purchase ($${spec.price.toLocaleString()})`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* REPAIR GARAGE & CUSTOMIZATION (APEX CUSTOMS) */}
          {shopType === 'garage' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
                  <h3 className="font-display text-sm font-bold text-zinc-100">Bodywork & Full Repair</h3>
                  <p className="text-xs text-zinc-400">
                    Restores chassis integrity to 100% on your current or nearest parked vehicle.
                  </p>
                  <button
                    type="button"
                    onClick={() => setFeedback(engine.garageService('repair').message)}
                    className="w-full py-2 px-4 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                  >
                    Repair Vehicle ($250)
                  </button>
                </div>

                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
                  <h3 className="font-display text-sm font-bold text-zinc-100">Metallic Clearcoat Respray</h3>
                  <div className="flex flex-wrap gap-2">
                    {PAINT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => setSelectedColor(sw.hex)}
                        title={sw.name}
                        className={`w-7 h-7 rounded-md border-2 ${
                          selectedColor === sw.hex ? 'border-amber-400 scale-110' : 'border-zinc-700'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeedback(engine.garageService('paint', selectedColor).message)}
                    className="w-full py-2 px-4 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold"
                  >
                    Apply Respray ($400)
                  </button>
                </div>

                {/* NEON UNDERGLOW KIT */}
                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
                  <h3 className="font-display text-sm font-bold text-zinc-100">Vice Neon Underglow Kit</h3>
                  <div className="flex flex-wrap gap-2">
                    {UNDERGLOW_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => setSelectedUnderglow(sw.hex)}
                        title={sw.name}
                        className={`w-7 h-7 rounded-md border-2 ${
                          selectedUnderglow === sw.hex ? 'border-white scale-110' : 'border-zinc-700'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFeedback(engine.garageService('underglow', selectedUnderglow).message)}
                      className="py-2 px-3 rounded-md bg-fuchsia-500 hover:bg-fuchsia-400 text-zinc-950 text-xs font-semibold"
                    >
                      Install Neon ($650)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedback(engine.garageService('underglow', null).message)}
                      className="py-2 px-3 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold"
                    >
                      Remove Glow
                    </button>
                  </div>
                </div>

                {/* ALLOY RIMS */}
                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
                  <h3 className="font-display text-sm font-bold text-zinc-100">Custom Alloy Wheel Rims</h3>
                  <div className="flex flex-wrap gap-2">
                    {RIM_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => setSelectedRim(sw.hex)}
                        title={sw.name}
                        className={`w-7 h-7 rounded-md border-2 ${
                          selectedRim === sw.hex ? 'border-amber-400 scale-110' : 'border-zinc-700'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeedback(engine.garageService('rims', selectedRim).message)}
                    className="w-full py-2 px-4 rounded-md bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-zinc-700 text-xs font-semibold"
                  >
                    Install Alloy Rims ($500)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-bold text-zinc-100">Street Nitro Boost</h4>
                    <p className="mt-1 text-xs text-zinc-400">Hold Shift while driving for blue-flame turbo warp.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeedback(engine.garageService('nitro').message)}
                    className="w-full py-2 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                  >
                    Install Nitro ($2,200)
                  </button>
                </div>

                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-bold text-zinc-100">Twin-Turbo Engine</h4>
                    <p className="mt-1 text-xs text-zinc-400">+14% Top Speed and Acceleration per stage (max 3).</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeedback(engine.garageService('engine').message)}
                    className="w-full py-2 rounded-md bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-zinc-700 text-xs font-semibold"
                  >
                    Upgrade Engine ($1,500)
                  </button>
                </div>

                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-bold text-zinc-100">Sport Suspension</h4>
                    <p className="mt-1 text-xs text-zinc-400">+12% Cornering Grip & drift control per stage.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeedback(engine.garageService('handling').message)}
                    className="w-full py-2 rounded-md bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-zinc-700 text-xs font-semibold"
                  >
                    Upgrade Handling ($1,200)
                  </button>
                </div>

                <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-bold text-zinc-100">Reinforced Frame</h4>
                    <p className="mt-1 text-xs text-zinc-400">+25% Max Chassis Durability against impacts.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeedback(engine.garageService('armor').message)}
                    className="w-full py-2 rounded-md bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-zinc-700 text-xs font-semibold"
                  >
                    Upgrade Armor ($1,400)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SpecRow({ label, pct }: { label: string; pct: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-20 text-zinc-400">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
        <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-8 text-right font-mono-tabular text-zinc-300">{pct}</span>
    </div>
  );
}
