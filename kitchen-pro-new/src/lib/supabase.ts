// ─── Supabase Client ──────────────────────────────────────────────────────────
// Configura le variabili d'ambiente nel file .env:
//   VITE_SUPABASE_URL=https://xxxx.supabase.co
//   VITE_SUPABASE_ANON_KEY=your-anon-key

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

export const hasSupabase = !!supabase;

// ─── Schema SQL da eseguire in Supabase ────────────────────────────────────────
/*
  -- Crea le tabelle nel tuo progetto Supabase (SQL Editor):

  create table kitchen_sync (
    id          text primary key,
    kitchen_id  text not null,
    payload     jsonb not null,
    updated_at  timestamptz default now()
  );

  create table piatti (
    id          uuid primary key default gen_random_uuid(),
    kitchen_id  text not null,
    data        jsonb not null,
    updated_at  timestamptz default now()
  );

  -- Abilita RLS e crea policy pubbliche per sviluppo:
  alter table kitchen_sync enable row level security;
  create policy "allow all" on kitchen_sync for all using (true);

  alter table piatti enable row level security;
  create policy "allow all" on piatti for all using (true);
*/

export async function syncKitchenToCloud(kitchenId: string, payload: object) {
  if (!supabase) return;
  await supabase.from("kitchen_sync").upsert({
    id: kitchenId,
    kitchen_id: kitchenId,
    payload,
    updated_at: new Date().toISOString(),
  });
}

export async function loadKitchenFromCloud(kitchenId: string) {
  if (!supabase) return null;
  const { data } = await supabase
    .from("kitchen_sync")
    .select("payload")
    .eq("id", kitchenId)
    .single();
  return data?.payload ?? null;
}

// ─── Piatti sync ──────────────────────────────────────────────────────────────
export async function syncPiattiToCloud(kitchenId: string, piatti: object[]) {
  if (!supabase) return;
  // upsert un record per kitchen
  await supabase.from("piatti").upsert({
    kitchen_id: kitchenId,
    data: piatti,
    updated_at: new Date().toISOString(),
  });
}

export async function loadPiattiFromCloud(kitchenId: string) {
  if (!supabase) return null;
  const { data } = await supabase
    .from("piatti")
    .select("data")
    .eq("kitchen_id", kitchenId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .single();
  return data?.data ?? null;
}

// ─── Realtime subscription ────────────────────────────────────────────────────
export function subscribeToKitchen(
  kitchenId: string,
  onUpdate: (payload: object) => void
) {
  if (!supabase) return () => {};
  const channel = supabase
    .channel(`kitchen:${kitchenId}`)
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "kitchen_sync",
        filter: `id=eq.${kitchenId}`,
      },
      (payload) => {
        if (payload.new?.payload) onUpdate(payload.new.payload);
      }
    )
    .subscribe();

  return () => supabase.removeChannel(channel);
}
