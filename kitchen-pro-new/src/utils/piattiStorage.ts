import type { Piatto } from "../types/piatti";
import { syncPiattiToCloud, loadPiattiFromCloud } from "../lib/supabase";

const KEY = (kitchenId: string) => `kitchen-pro:piatti:v1:${kitchenId}`;

export function loadPiatti(kitchenId: string): Piatto[] {
  try {
    const raw = localStorage.getItem(KEY(kitchenId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePiatti(kitchenId: string, piatti: Piatto[]) {
  localStorage.setItem(KEY(kitchenId), JSON.stringify(piatti));
  // sync cloud in background
  syncPiattiToCloud(kitchenId, piatti).catch(() => {});
}

export async function pullPiattiFromCloud(kitchenId: string): Promise<Piatto[] | null> {
  const remote = await loadPiattiFromCloud(kitchenId);
  if (!remote || !Array.isArray(remote)) return null;
  localStorage.setItem(KEY(kitchenId), JSON.stringify(remote));
  return remote as Piatto[];
}
