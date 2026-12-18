import { SaveData, SaveSlotSummary } from './types';

const STORAGE_KEY = 'project_vice_city_solana_save_v1';
const SLOT_PREFIX = 'project_vice_city_solana_slot_v1_';

export class SaveManager {
  public static save(data: SaveData): boolean {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  public static load(): SaveData | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SaveData;
      if (!parsed || typeof parsed.version !== 'number') return null;
      return parsed;
    } catch {
      return null;
    }
  }

  public static hasSave(): boolean {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  }

  public static clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  public static saveSlot(slot: 1 | 2 | 3, data: SaveData): boolean {
    try {
      localStorage.setItem(`${SLOT_PREFIX}${slot}`, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  public static loadSlot(slot: 1 | 2 | 3): SaveData | null {
    try {
      const raw = localStorage.getItem(`${SLOT_PREFIX}${slot}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SaveData;
      if (!parsed || typeof parsed.version !== 'number') return null;
      return parsed;
    } catch {
      return null;
    }
  }

  public static clearSlot(slot: 1 | 2 | 3): void {
    try {
      localStorage.removeItem(`${SLOT_PREFIX}${slot}`);
    } catch {
      // ignore
    }
  }

  public static getSlotSummaries(): SaveSlotSummary[] {
    const slots: (1 | 2 | 3)[] = [1, 2, 3];
    return slots.map((slot) => {
      const data = this.loadSlot(slot);
      if (!data) return { slot, exists: false };
      return {
        slot,
        exists: true,
        savedAt: data.savedAt,
        wallet: data.wallet,
        bankBalance: data.bankBalance,
        outfitId: data.currentOutfitId,
      };
    });
  }
}

