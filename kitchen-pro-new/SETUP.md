# Kitchen-Pro v2.0 — Setup Guide

## 1. Installazione
```bash
cd kitchen-pro
npm install
```

## 2. Configurazione ambiente
```bash
cp .env.example .env
```
Modifica `.env` con le tue credenziali.

## 3. Supabase (sync cloud)
1. Crea account su https://supabase.com
2. Crea nuovo progetto
3. Vai in **SQL Editor** ed esegui:
```sql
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
alter table kitchen_sync enable row level security;
create policy "allow all" on kitchen_sync for all using (true);
alter table piatti enable row level security;
create policy "allow all" on piatti for all using (true);
```
4. Copia `Project URL` e `anon key` nel `.env`

## 4. Sviluppo
```bash
npm run dev
```

## 5. Build produzione
```bash
npm run build
```

## 6. Sync con App Sala
La sezione **Piatti** permette di marcare ricette come "visibili in sala".
Quando Supabase è configurato, i piatti vengono sincronizzati in tempo reale.
L'app sala può leggere i piatti dalla tabella `piatti` filtrando `visibileInSala=true`.

## 7. Notifiche push scadenze
- Clicca 🔕 nella barra superiore per attivare
- Le notifiche vengono inviate ogni 4h per prodotti in scadenza

## 8. Export PDF
- Nella barra superiore di **Giacenze**: clicca 📄
- In **Spesa → Export**: export HTML/Word
- In **Piatti**: future versioni includeranno export menu stampabile
