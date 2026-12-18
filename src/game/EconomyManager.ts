import {
  BankTransaction,
  InventoryItem,
  OUTFIT_CATALOG,
  OwnedVehicle,
  PROPERTIES_CATALOG,
  SHOP_ITEM_CATALOG,
  StockQuote,
  StockSymbol,
  VEHICLE_CATALOG,
  VehicleCategory,
  WEAPON_CATALOG,
  WeaponId,
} from './types';
import { WeaponManager } from './WeaponManager';

export class EconomyManager {
  public wallet = 4500;
  public bankBalance = 18000;
  public vaultCash = 5000; // Tier 3: Safe physical cash stored in Safehouse Vault
  public dirtyLoot = 0;
  public transactions: BankTransaction[] = [];
  public ownedOutfits: string[] = ['coastal_casual'];
  public ownedProperties: string[] = ['prop_paloma_safehouse'];
  public ownedAircraft: string[] = ['skyhawk_prop'];
  public safehouseUpgrades: string[] = [];
  public pendingPropertyIncome = 0;

  public ownedVehicles: OwnedVehicle[] = [
    {
      uid: 'owned_starter_gt',
      specId: 'solaris_gt',
      colorHex: '#b91c1c',
      engineLevel: 0,
      handlingLevel: 0,
      armorLevel: 0,
      underglowHex: null,
      nitroInstalled: true,
      rimColor: '#d4d4d8',
    },
  ];
  public activeOwnedVehicleUid: string | null = 'owned_starter_gt';
  public inventory: InventoryItem[] = [
    {
      id: 'first_aid',
      name: 'Compact Medkit',
      category: 'medical',
      quantity: 2,
      healthRestore: 65,
      description: 'Field trauma bandages to restore 65 HP anytime.',
    },
    {
      id: 'snack_bar',
      name: 'Protein Trail Bar',
      category: 'snack',
      quantity: 3,
      hungerRestore: 30,
      staminaRestore: 40,
      description: 'Portable nutrition bar stored in your inventory.',
    },
  ];

  public stocks: StockQuote[] = [
    {
      symbol: 'APEX',
      name: 'Apex Motorsport Group',
      sector: 'Hypercars & Tuning',
      price: 142.5,
      basePrice: 142.5,
      changePct: 1.4,
      history: [138, 139.5, 141, 140.2, 141.8, 142.5],
      sharesOwned: 0,
      avgCost: 0,
      rivalCategories: ['sports', 'supercar', 'hypercar'],
      color: '#ec4899',
    },
    {
      symbol: 'PCGO',
      name: 'Pacific Cargo Logistics',
      sector: 'Freight & Vans',
      price: 68.4,
      basePrice: 68.4,
      changePct: -0.6,
      history: [70, 69.4, 68.9, 69.2, 68.8, 68.4],
      sharesOwned: 0,
      avgCost: 0,
      rivalCategories: ['truck', 'van', 'pickup'],
      color: '#f59e0b',
    },
    {
      symbol: 'SOLT',
      name: 'Solana Transit Corp',
      sector: 'Cabs & Coaches',
      price: 44.2,
      basePrice: 44.2,
      changePct: 0.9,
      history: [43.1, 43.4, 43.8, 43.6, 44.0, 44.2],
      sharesOwned: 0,
      avgCost: 0,
      rivalCategories: ['taxi', 'bus'],
      color: '#38bdf8',
    },
    {
      symbol: 'MIRG',
      name: 'Mirage Luxury Holdings',
      sector: 'Resorts & SUVs',
      price: 215.0,
      basePrice: 215.0,
      changePct: 2.1,
      history: [208, 210, 211.5, 213, 214, 215],
      sharesOwned: 0,
      avgCost: 0,
      rivalCategories: ['suv', 'convertible'],
      color: '#c084fc',
    },
    {
      symbol: 'BAYX',
      name: 'BayCoin (Crypto)',
      sector: 'Solana Digital Asset',
      price: 312.0,
      basePrice: 312.0,
      changePct: 3.4,
      history: [292, 298, 305, 301, 309, 312],
      sharesOwned: 0,
      avgCost: 0,
      rivalCategories: ['sedan', 'hatchback', 'motorcycle'],
      color: '#10b981',
    },
  ];
  private stockTickAccum = 0;

  constructor() {
    this.logTransaction('deposit', 18000, 'Solana National Bank Opening Balance');
  }

  public tickStocks(dt: number) {
    this.stockTickAccum += dt;
    if (this.stockTickAccum < 4.5) return;
    this.stockTickAccum = 0;
    for (const s of this.stocks) {
      const vol = s.symbol === 'BAYX' ? 0.038 : 0.016;
      const meanRevert = (s.basePrice - s.price) * 0.025;
      const delta = (Math.random() - 0.49) * s.price * vol + meanRevert;
      s.price = Math.max(8, Number((s.price + delta).toFixed(2)));
      s.changePct = Number((((s.price - s.basePrice) / s.basePrice) * 100).toFixed(2));
      s.history.push(s.price);
      if (s.history.length > 20) s.history.shift();
    }
  }

  public onRivalVehicleHit(category: VehicleCategory, destroyed: boolean): string | null {
    const hitStock = this.stocks.find((s) => s.rivalCategories.includes(category));
    if (!hitStock) return null;
    const dropFactor = destroyed ? 0.14 : 0.045;
    hitStock.price = Math.max(6, Number((hitStock.price * (1 - dropFactor)).toFixed(2)));
    hitStock.changePct = Number((((hitStock.price - hitStock.basePrice) / hitStock.basePrice) * 100).toFixed(2));
    hitStock.history.push(hitStock.price);
    if (hitStock.history.length > 20) hitStock.history.shift();

    // Rival competitors surge slightly on the chaos!
    let boosted: StockQuote | null = null;
    for (const other of this.stocks) {
      if (other.symbol === hitStock.symbol) continue;
      const boost = destroyed ? 0.055 : 0.015;
      other.price = Number((other.price * (1 + boost)).toFixed(2));
      other.changePct = Number((((other.price - other.basePrice) / other.basePrice) * 100).toFixed(2));
      other.history.push(other.price);
      if (other.history.length > 20) other.history.shift();
      if (!boosted) boosted = other;
    }
    if (destroyed) {
      return `MARKET ALERT: ${hitStock.symbol} tumbled -${Math.round(dropFactor * 100)}% after fleet loss! ${boosted ? `${boosted.symbol} surged!` : ''}`;
    }
    return null;
  }

  public buyStock(symbol: StockSymbol, shares = 1): { ok: boolean; message: string } {
    const s = this.stocks.find((x) => x.symbol === symbol);
    if (!s || shares <= 0) return { ok: false, message: 'Invalid ticker.' };
    const totalCost = Math.round(s.price * shares);
    if (!this.spend(totalCost, `Buy ${shares} ${s.symbol} @ $${s.price.toFixed(2)}`)) {
      return { ok: false, message: `Need $${totalCost.toLocaleString()} in Wallet + Bank.` };
    }
    const prevVal = s.sharesOwned * s.avgCost;
    s.sharesOwned += shares;
    s.avgCost = Number(((prevVal + totalCost) / s.sharesOwned).toFixed(2));
    return { ok: true, message: `Bought ${shares} ${s.symbol} for $${totalCost.toLocaleString()}.` };
  }

  public sellStock(symbol: StockSymbol, shares = 1): { ok: boolean; message: string } {
    const s = this.stocks.find((x) => x.symbol === symbol);
    if (!s || shares <= 0 || s.sharesOwned < shares) {
      return { ok: false, message: 'Not enough shares to sell.' };
    }
    const proceeds = Math.round(s.price * shares);
    s.sharesOwned -= shares;
    if (s.sharesOwned === 0) s.avgCost = 0;
    this.bankBalance += proceeds;
    this.logTransaction('reward', proceeds, `Sold ${shares} ${s.symbol} @ $${s.price.toFixed(2)}`);
    return { ok: true, message: `Sold ${shares} ${s.symbol} for $${proceeds.toLocaleString()} (deposited to Bank).` };
  }

  public getPortfolioValue(): number {
    return Math.round(this.stocks.reduce((sum, s) => sum + s.sharesOwned * s.price, 0));
  }

  private logTransaction(type: BankTransaction['type'], amount: number, description: string) {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    this.transactions.unshift({
      id: `tx_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      timestamp: ts,
      type,
      amount,
      description,
      balanceAfter: this.bankBalance,
    });
    if (this.transactions.length > 45) this.transactions.pop();
  }

  public addReward(amount: number, reason: string) {
    this.wallet += amount;
    this.logTransaction('reward', amount, reason);
  }

  public addDirtyLoot(amount: number) {
    const cleanAmt = Math.max(0, Math.round(amount));
    this.dirtyLoot += cleanAmt;
  }

  public fenceDirtyLoot(): { ok: boolean; lootSold: number; payout: number; message: string } {
    if (this.dirtyLoot <= 0) {
      return { ok: false, lootSold: 0, payout: 0, message: 'No stolen loot to fence right now.' };
    }
    const sold = this.dirtyLoot;
    const payout = Math.round(sold * 1.15);
    this.dirtyLoot = 0;
    this.wallet += payout;
    this.logTransaction('heist', payout, `Bayside Pawn Fence ($${sold.toLocaleString()} goods @ 1.15x)`);
    return {
      ok: true,
      lootSold: sold,
      payout,
      message: `Fenced $${sold.toLocaleString()} stolen goods for $${payout.toLocaleString()} clean cash!`,
    };
  }

  public buyAircraft(specId: string): { ok: boolean; message: string } {
    const spec = VEHICLE_CATALOG[specId];
    if (!spec || !spec.isAircraft) return { ok: false, message: 'Aircraft unavailable.' };
    if (this.ownedAircraft.includes(specId)) {
      return { ok: true, message: `${spec.name} is already in your Hangar fleet.` };
    }
    if (!this.spend(spec.price, `Aircraft: ${spec.name}`)) {
      return { ok: false, message: `Need $${spec.price.toLocaleString()} in Wallet + Bank.` };
    }
    this.ownedAircraft.push(specId);
    return { ok: true, message: `Purchased ${spec.name}! Ready for takeoff on the runway.` };
  }

  public spend(amount: number, description: string): boolean {
    if (amount <= 0) return true;
    if (this.wallet >= amount) {
      this.wallet -= amount;
      this.logTransaction('purchase', -amount, `${description} (Wallet)`);
      return true;
    }
    if (this.wallet + this.bankBalance >= amount) {
      const fromBank = amount - this.wallet;
      this.wallet = 0;
      this.bankBalance -= fromBank;
      this.logTransaction('purchase', -fromBank, `${description} (Card)`);
      return true;
    }
    return false;
  }

  public deposit(amount: number): boolean {
    const amt = Math.floor(amount);
    if (amt <= 0 || this.wallet < amt) return false;
    this.wallet -= amt;
    this.bankBalance += amt;
    this.logTransaction('deposit', amt, 'Cash Deposit');
    return true;
  }

  public withdraw(amount: number): boolean {
    const amt = Math.floor(amount);
    if (amt <= 0 || this.bankBalance < amt) return false;
    this.bankBalance -= amt;
    this.wallet += amt;
    this.logTransaction('withdraw', -amt, 'Cash Withdrawal');
    return true;
  }

  public depositToVault(amount: number): boolean {
    const amt = Math.floor(amount);
    if (amt <= 0 || this.wallet < amt) return false;
    this.wallet -= amt;
    this.vaultCash += amt;
    this.logTransaction('deposit', amt, 'Safehouse Cash Vault Stash');
    return true;
  }

  public withdrawFromVault(amount: number): boolean {
    const amt = Math.floor(amount);
    if (amt <= 0 || this.vaultCash < amt) return false;
    this.vaultCash -= amt;
    this.wallet += amt;
    this.logTransaction('withdraw', -amt, 'Safehouse Vault Withdrawal');
    return true;
  }

  public launderVaultWithSheru(sheruRespect: number): { ok: boolean; payout: number; message: string } {
    if (this.dirtyLoot <= 0) {
      return { ok: false, payout: 0, message: 'No dirty loot to launder via Sheru Bhai off-shore network.' };
    }
    const mult = 1.25 + Math.min(0.4, (sheruRespect / 100) * 0.4);
    const sold = this.dirtyLoot;
    const payout = Math.round(sold * mult);
    this.dirtyLoot = 0;
    this.vaultCash += payout;
    this.logTransaction('heist', payout, `Sheru Bhai Off-Shore Launder (${mult.toFixed(2)}x -> Vault)`);
    return {
      ok: true,
      payout,
      message: `Sheru Bhai laundered $${sold.toLocaleString()} into $${payout.toLocaleString()} untraceable Safehouse Vault cash!`,
    };
  }

  public forgeVehicleRegistration(cost = 600): { ok: boolean; message: string } {
    if (!this.spend(cost, 'Sheru Syndicate Forged Vehicle Plates')) {
      return { ok: false, message: `Need $${cost.toLocaleString()} for forged Leonida plates.` };
    }
    return { ok: true, message: 'Forged Leonida license plates installed! Vehicle recognition wiped clean.' };
  }

  public buyOutfit(outfitId: string): { ok: boolean; message: string } {
    const spec = OUTFIT_CATALOG.find((o) => o.id === outfitId);
    if (!spec) return { ok: false, message: 'Outfit not found.' };
    if (this.ownedOutfits.includes(outfitId)) {
      return { ok: true, message: `Equipped ${spec.name}.` };
    }
    if (!this.spend(spec.price, `Outfit: ${spec.name}`)) {
      return { ok: false, message: 'Insufficient funds.' };
    }
    this.ownedOutfits.push(outfitId);
    return { ok: true, message: `Purchased and equipped ${spec.name}!` };
  }

  public buyVehicle(specId: string, colorHex?: string): { ok: boolean; owned?: OwnedVehicle; message: string } {
    const spec = VEHICLE_CATALOG[specId];
    if (!spec || !spec.purchasable) return { ok: false, message: 'Vehicle unavailable.' };
    if (!this.spend(spec.price, `Vehicle: ${spec.name}`)) {
      return { ok: false, message: 'Insufficient funds in Wallet + Bank.' };
    }
    const owned: OwnedVehicle = {
      uid: `owned_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      specId,
      colorHex: colorHex || '#' + spec.defaultColor.toString(16).padStart(6, '0'),
      engineLevel: 0,
      handlingLevel: 0,
      armorLevel: 0,
      underglowHex: null,
      nitroInstalled: spec.category === 'supercar' || spec.category === 'sports' || spec.category === 'convertible',
      rimColor: '#e4e4e7',
    };
    this.ownedVehicles.push(owned);
    this.activeOwnedVehicleUid = owned.uid;
    return { ok: true, owned, message: `Purchased ${spec.name}! Delivered outside & saved to Garage.` };
  }

  public buyProperty(propId: string): { ok: boolean; message: string } {
    const spec = PROPERTIES_CATALOG.find((p) => p.id === propId);
    if (!spec) return { ok: false, message: 'Property not found.' };
    if (this.ownedProperties.includes(propId)) {
      return { ok: false, message: `You already own ${spec.name}.` };
    }
    if (!this.spend(spec.price, `Real Estate: ${spec.name}`)) {
      return { ok: false, message: `Insufficient funds ($${spec.price.toLocaleString()} required).` };
    }
    this.ownedProperties.push(propId);
    return { ok: true, message: `Acquired ${spec.name}! Earns $${spec.dailyIncome.toLocaleString()} daily.` };
  }

  public getDailyPropertyIncome(): number {
    let total = 0;
    for (const id of this.ownedProperties) {
      const p = PROPERTIES_CATALOG.find((x) => x.id === id);
      if (p) total += p.dailyIncome;
    }
    return total;
  }

  public collectPropertyIncome(): number {
    const amt = Math.floor(this.pendingPropertyIncome);
    if (amt <= 0) return 0;
    this.pendingPropertyIncome = 0;
    this.bankBalance += amt;
    this.logTransaction('reward', amt, 'Solana Realty Property Dividends');
    return amt;
  }

  public buyShopItem(itemId: string): { ok: boolean; item?: (typeof SHOP_ITEM_CATALOG)[number]; message: string } {
    const item = SHOP_ITEM_CATALOG.find((s) => s.id === itemId);
    if (!item) return { ok: false, message: 'Item not found.' };
    if (!this.spend(item.price, item.name)) {
      return { ok: false, message: 'Insufficient funds.' };
    }

    const immediateConsume =
      item.shop === 'restaurant' ||
      item.shop === 'coffee' ||
      item.shop === 'nightclub' ||
      item.shop === 'arcade';
    if (!immediateConsume) {
      const existing = this.inventory.find((i) => i.id === item.id);
      if (existing) {
        existing.quantity += 1;
      } else {
        this.inventory.push({
          id: item.id,
          name: item.name,
          category: item.category,
          quantity: 1,
          healthRestore: item.healthRestore,
          hungerRestore: item.hungerRestore,
          staminaRestore: item.staminaRestore,
          description: item.description,
        });
      }
    }
    return { ok: true, item, message: `Purchased ${item.name}.` };
  }

  public buyWeaponOrAmmo(
    weaponId: WeaponId,
    weaponManager: WeaponManager
  ): { ok: boolean; message: string } {
    const spec = WEAPON_CATALOG[weaponId];
    const slot = weaponManager.slots[weaponId];
    if (!spec || !slot) return { ok: false, message: 'Unavailable.' };

    if (!slot.owned) {
      if (!this.spend(spec.price, `Weapon: ${spec.name}`)) {
        return { ok: false, message: 'Insufficient funds.' };
      }
      slot.owned = true;
      slot.ammoInMag = spec.magSize;
      slot.ammoReserve = spec.ammoPack * 2;
      weaponManager.equip(weaponId);
      return { ok: true, message: `Purchased ${spec.name}!` };
    } else {
      if (!this.spend(spec.ammoPrice, `Ammo: ${spec.name}`)) {
        return { ok: false, message: 'Insufficient funds for ammo.' };
      }
      slot.ammoReserve += spec.ammoPack;
      return { ok: true, message: `Added +${spec.ammoPack} rounds for ${spec.name}.` };
    }
  }

  public consumeInventoryItem(itemId: string): InventoryItem | null {
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return null;
    const item = this.inventory[idx];
    if (item.category === 'electronics') return null;
    item.quantity -= 1;
    if (item.quantity <= 0) {
      this.inventory.splice(idx, 1);
    }
    return item;
  }
}
