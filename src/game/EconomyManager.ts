import {
  BankTransaction,
  InventoryItem,
  OUTFIT_CATALOG,
  OwnedVehicle,
  PROPERTIES_CATALOG,
  SHOP_ITEM_CATALOG,
  VEHICLE_CATALOG,
  WEAPON_CATALOG,
  WeaponId,
} from './types';
import { WeaponManager } from './WeaponManager';

export class EconomyManager {
  public wallet = 4500;
  public bankBalance = 18000;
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

  constructor() {
    this.logTransaction('deposit', 18000, 'Solana National Bank Opening Balance');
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
