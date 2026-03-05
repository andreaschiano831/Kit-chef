import { useEffect, useMemo, useState } from "react";
import { v4 as uuid } from "uuid";
import { useKitchen } from "../store/kitchenStore";
import type { Piatto, CategoriaPiatto, Ingrediente, Stagione, StatoPiatto } from "../types/piatti";
import { loadPiatti, savePiatti, pullPiattiFromCloud } from "../utils/piattiStorage";
import { hasSupabase } from "../lib/supabase";

const CATEGORIE: CategoriaPiatto[] = [
  "amuse-bouche", "antipasto", "primo", "secondo",
  "pre-dessert", "dessert", "snack", "altro",
];
const STAGIONI: Stagione[] = ["primavera", "estate", "autunno", "inverno", "tutto anno"];
const STATI: StatoPiatto[] = ["in sviluppo", "in carta", "sospeso", "archiviato"];

const STATO_COLORS: Record<StatoPiatto, string> = {
  "in carta": "bg-green-100 text-green-800 border-green-200",
  "in sviluppo": "bg-blue-100 text-blue-800 border-blue-200",
  "sospeso": "bg-orange-100 text-orange-800 border-orange-200",
  "archiviato": "bg-neutral-100 text-neutral-500 border-neutral-200",
};

const CAT_EMOJI: Record<CategoriaPiatto, string> = {
  "amuse-bouche": "✨",
  "antipasto": "🥗",
  "primo": "🍝",
  "secondo": "🥩",
  "pre-dessert": "🍋",
  "dessert": "🍮",
  "snack": "🫒",
  "altro": "🍽️",
};

function emptyPiatto(kitchenId: string): Omit<Piatto, "id"> {
  return {
    kitchenId,
    nome: "",
    categoria: "antipasto",
    stato: "in sviluppo",
    descrizione: "",
    ingredienti: [],
    visibileInSala: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export default function Piatti() {
  const { state } = useKitchen();
  const kitchen = useMemo(
    () => state.kitchens.find((k) => k.id === state.currentKitchenId),
    [state]
  );

  const [piatti, setPiatti] = useState<Piatto[]>([]);
  const [filtroStato, setFiltroStato] = useState<StatoPiatto | "tutti">("tutti");
  const [filtroCategoria, setFiltroCategoria] = useState<CategoriaPiatto | "tutti">("tutti");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editPiatto, setEditPiatto] = useState<Piatto | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!kitchen) return;
    setPiatti(loadPiatti(kitchen.id));
  }, [kitchen?.id]);

  function save(next: Piatto[]) {
    if (!kitchen) return;
    setPiatti(next);
    savePiatti(kitchen.id, next);
  }

  async function pullFromCloud() {
    if (!kitchen || !hasSupabase) {
      setSyncMsg("Supabase non configurato. Aggiungi VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY al .env");
      setTimeout(() => setSyncMsg(null), 4000);
      return;
    }
    setSyncing(true);
    const remote = await pullPiattiFromCloud(kitchen.id);
    setSyncing(false);
    if (remote) {
      setPiatti(remote);
      setSyncMsg(`✅ Sincronizzati ${remote.length} piatti dal cloud`);
    } else {
      setSyncMsg("ℹ️ Nessun dato cloud. I piatti locali sono stati caricati.");
    }
    setTimeout(() => setSyncMsg(null), 3000);
  }

  const filtered = useMemo(() => {
    return piatti
      .filter((p) => filtroStato === "tutti" || p.stato === filtroStato)
      .filter((p) => filtroCategoria === "tutti" || p.categoria === filtroCategoria)
      .filter((p) => !search || p.nome.toLowerCase().includes(search.toLowerCase()));
  }, [piatti, filtroStato, filtroCategoria, search]);

  const grouped = useMemo(() => {
    const map: Partial<Record<CategoriaPiatto, Piatto[]>> = {};
    for (const p of filtered) {
      if (!map[p.categoria]) map[p.categoria] = [];
      map[p.categoria]!.push(p);
    }
    return map;
  }, [filtered]);

  function openNew() {
    if (!kitchen) return;
    setEditPiatto({ id: uuid(), ...emptyPiatto(kitchen.id) });
    setModalOpen(true);
  }

  function openEdit(p: Piatto) {
    setEditPiatto({ ...p });
    setModalOpen(true);
  }

  function handleSave(p: Piatto) {
    const updated = { ...p, updatedAt: new Date().toISOString() };
    const idx = piatti.findIndex((x) => x.id === p.id);
    const next = idx >= 0
      ? piatti.map((x) => (x.id === p.id ? updated : x))
      : [...piatti, updated];
    save(next);
    setModalOpen(false);
  }

  function handleDelete(id: string) {
    save(piatti.filter((p) => p.id !== id));
    setModalOpen(false);
  }

  function toggleSala(p: Piatto) {
    save(piatti.map((x) => x.id === p.id ? { ...x, visibileInSala: !x.visibileInSala, updatedAt: new Date().toISOString() } : x));
  }

  if (!kitchen) {
    return (
      <div className="container-pro py-6">
        <div className="card p-5">
          <div className="h1">Piatti</div>
          <p className="p-muted mt-2">Seleziona una kitchen prima.</p>
        </div>
      </div>
    );
  }

  const inCartaCount = piatti.filter((p) => p.stato === "in carta").length;
  const inSvCount = piatti.filter((p) => p.stato === "in sviluppo").length;
  const salaCount = piatti.filter((p) => p.visibileInSala && p.stato === "in carta").length;

  return (
    <div className="container-pro py-4 space-y-4">
      {/* Header */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="h1">🍽️ Piatti</div>
            <p className="p-muted text-xs">Catalogo ricette & sync sala</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={pullFromCloud}
              disabled={syncing}
              className="btn btn-ghost px-3 py-2 text-xs"
              title="Sincronizza dal cloud"
            >
              {syncing ? (
                <span className="w-3 h-3 border border-neutral-300 border-t-neutral-700 rounded-full animate-spin inline-block" />
              ) : "☁️"}
            </button>
            <button onClick={openNew} className="btn btn-primary px-3 py-2 text-xs">+ Nuovo</button>
          </div>
        </div>

        {syncMsg && (
          <div className="bg-blue-50 text-blue-800 text-xs rounded-xl px-3 py-2 mb-3 border border-blue-200">
            {syncMsg}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { val: inCartaCount, label: "In carta", color: "text-green-700" },
            { val: inSvCount, label: "In sviluppo", color: "text-blue-700" },
            { val: salaCount, label: "Visibili sala", color: "text-amber-700" },
          ].map((s) => (
            <div key={s.label} className="bg-neutral-50 rounded-xl p-2 text-center border border-neutral-100">
              <div className={`text-lg font-bold ${s.color}`}>{s.val}</div>
              <div className="text-xs text-neutral-500">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Filtri */}
      <div className="card p-3 space-y-2">
        <input
          className="input w-full"
          placeholder="🔍 Cerca piatto..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="flex gap-1 overflow-x-auto pb-1">
          <button
            onClick={() => setFiltroStato("tutti")}
            className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition ${filtroStato === "tutti" ? "bg-accent text-white border-accent" : "border-neutral-200 text-neutral-500"}`}
          >
            Tutti
          </button>
          {STATI.map((s) => (
            <button
              key={s}
              onClick={() => setFiltroStato(filtroStato === s ? "tutti" : s)}
              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition ${filtroStato === s ? "bg-accent text-white border-accent" : "border-neutral-200 text-neutral-500"}`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex gap-1 overflow-x-auto pb-1">
          <button
            onClick={() => setFiltroCategoria("tutti")}
            className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition ${filtroCategoria === "tutti" ? "bg-amber-500 text-white border-amber-500" : "border-neutral-200 text-neutral-500"}`}
          >
            Tutti
          </button>
          {CATEGORIE.map((c) => (
            <button
              key={c}
              onClick={() => setFiltroCategoria(filtroCategoria === c ? "tutti" : c)}
              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition ${filtroCategoria === c ? "bg-amber-500 text-white border-amber-500" : "border-neutral-200 text-neutral-500"}`}
            >
              {CAT_EMOJI[c]} {c}
            </button>
          ))}
        </div>
      </div>

      {/* Lista per categoria */}
      {Object.keys(grouped).length === 0 && (
        <div className="card p-8 text-center">
          <div className="text-4xl mb-3">🍽️</div>
          <p className="font-semibold">Nessun piatto trovato</p>
          <p className="p-muted text-sm mt-1">Aggiungi il primo piatto con il pulsante + Nuovo</p>
        </div>
      )}

      {CATEGORIE.filter((c) => grouped[c]?.length).map((cat) => (
        <div key={cat} className="space-y-2">
          <div className="flex items-center gap-2 px-1">
            <span className="text-base">{CAT_EMOJI[cat]}</span>
            <span className="h2">{cat}</span>
            <span className="badge text-xs">{grouped[cat]!.length}</span>
          </div>
          {grouped[cat]!.map((p) => (
            <div
              key={p.id}
              className="row cursor-pointer hover:bg-neutral-50 transition-all"
              onClick={() => openEdit(p)}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm">{p.nome || "—"}</span>
                  <span className={`badge border text-xs ${STATO_COLORS[p.stato]}`}>{p.stato}</span>
                  {p.visibileInSala && (
                    <span className="badge border text-xs bg-amber-50 text-amber-700 border-amber-200">🪄 sala</span>
                  )}
                </div>
                {p.descrizione && (
                  <p className="text-xs p-muted mt-0.5 truncate">{p.descrizione}</p>
                )}
                <p className="text-xs p-muted mt-0.5">
                  {p.ingredienti.length} ingredienti
                  {p.stagione ? ` · ${p.stagione}` : ""}
                  {p.prezzoSala != null ? ` · €${p.prezzoSala.toFixed(2)}` : ""}
                </p>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); toggleSala(p); }}
                className={`ml-2 px-2 py-1 rounded-lg text-xs border transition-all ${p.visibileInSala ? "bg-amber-100 border-amber-300 text-amber-800" : "border-neutral-200 text-neutral-400"}`}
                title="Visibile in sala"
              >
                {p.visibileInSala ? "👁 sala" : "sala"}
              </button>
            </div>
          ))}
        </div>
      ))}

      {/* Modal edit/new */}
      {modalOpen && editPiatto && (
        <PiattoModal
          piatto={editPiatto}
          onSave={handleSave}
          onDelete={handleDelete}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

// ─── Modal Piatto ──────────────────────────────────────────────────────────────
function PiattoModal({
  piatto,
  onSave,
  onDelete,
  onClose,
}: {
  piatto: Piatto;
  onSave: (p: Piatto) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const [p, setP] = useState<Piatto>(piatto);
  const [newIng, setNewIng] = useState<Omit<Ingrediente, "id">>({
    nome: "", quantita: 1, unit: "pz",
  });

  const isNew = !piatto.nome;

  function setF<K extends keyof Piatto>(key: K, val: Piatto[K]) {
    setP((prev) => ({ ...prev, [key]: val }));
  }

  function addIngrediente() {
    if (!newIng.nome.trim()) return;
    setP((prev) => ({
      ...prev,
      ingredienti: [...prev.ingredienti, { id: uuid(), ...newIng }],
    }));
    setNewIng({ nome: "", quantita: 1, unit: "pz" });
  }

  function removeIng(id: string) {
    setP((prev) => ({ ...prev, ingredienti: prev.ingredienti.filter((x) => x.id !== id) }));
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center">
      <div className="w-full max-w-lg bg-white rounded-t-2xl sm:rounded-2xl p-4 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="h1">{isNew ? "Nuovo Piatto" : "Modifica Piatto"}</div>
          <button onClick={onClose} className="text-neutral-400 text-xl leading-none">✕</button>
        </div>

        <div className="space-y-3">
          <input className="input w-full text-base font-semibold" placeholder="Nome del piatto *" value={p.nome} onChange={(e) => setF("nome", e.target.value)} />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs p-muted mb-1 block">Categoria</label>
              <select className="input w-full" value={p.categoria} onChange={(e) => setF("categoria", e.target.value as CategoriaPiatto)}>
                {CATEGORIE.map((c) => <option key={c} value={c}>{CAT_EMOJI[c]} {c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs p-muted mb-1 block">Stato</label>
              <select className="input w-full" value={p.stato} onChange={(e) => setF("stato", e.target.value as StatoPiatto)}>
                {STATI.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs p-muted mb-1 block">Stagione</label>
              <select className="input w-full" value={p.stagione ?? ""} onChange={(e) => setF("stagione", (e.target.value || undefined) as Stagione | undefined)}>
                <option value="">—</option>
                {STAGIONI.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs p-muted mb-1 block">Prezzo sala (€)</label>
              <input type="number" min="0" step="0.5" className="input w-full" placeholder="—" value={p.prezzoSala ?? ""} onChange={(e) => setF("prezzoSala", e.target.value ? Number(e.target.value) : undefined)} />
            </div>
          </div>

          <div>
            <label className="text-xs p-muted mb-1 block">Descrizione</label>
            <textarea className="input w-full resize-none" rows={2} placeholder="Note, tecnica, impiatto..." value={p.descrizione ?? ""} onChange={(e) => setF("descrizione", e.target.value)} />
          </div>

          {/* Sync sala */}
          <div className="flex items-center justify-between row">
            <div>
              <p className="text-sm font-semibold">Visibile in sala</p>
              <p className="text-xs p-muted">Sincronizza con l'app di servizio sala</p>
            </div>
            <button
              onClick={() => setF("visibileInSala", !p.visibileInSala)}
              className={`w-10 h-6 rounded-full transition-colors relative ${p.visibileInSala ? "bg-amber-400" : "bg-neutral-200"}`}
            >
              <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all ${p.visibileInSala ? "right-1" : "left-1"}`} />
            </button>
          </div>

          {/* Ingredienti */}
          <div>
            <p className="text-xs font-semibold p-muted uppercase tracking-wide mb-2">Ingredienti ({p.ingredienti.length})</p>
            <div className="space-y-1 mb-2">
              {p.ingredienti.map((ing) => (
                <div key={ing.id} className="flex items-center gap-2 px-3 py-2 bg-neutral-50 rounded-xl border border-neutral-100">
                  <span className="text-sm flex-1">{ing.quantita} {ing.unit} <strong>{ing.nome}</strong>{ing.prep ? <span className="text-neutral-400"> · {ing.prep}</span> : null}</span>
                  <button onClick={() => removeIng(ing.id)} className="text-neutral-400 hover:text-red-500 text-xs">✕</button>
                </div>
              ))}
            </div>
            <div className="flex gap-2 flex-wrap">
              <input className="input flex-1 min-w-[100px] text-sm" placeholder="Ingrediente" value={newIng.nome} onChange={(e) => setNewIng((prev) => ({ ...prev, nome: e.target.value }))} onKeyDown={(e) => e.key === "Enter" && addIngrediente()} />
              <input type="number" min="0.1" step="0.1" className="input w-16 text-sm" value={newIng.quantita} onChange={(e) => setNewIng((prev) => ({ ...prev, quantita: Number(e.target.value) }))} />
              <select className="input text-sm" value={newIng.unit} onChange={(e) => setNewIng((prev) => ({ ...prev, unit: e.target.value }))}>
                {["pz","g","kg","ml","l","tsp","tbsp","qb"].map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
              <button onClick={addIngrediente} className="btn btn-gold px-3 py-2 text-sm">+</button>
            </div>
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          {!isNew && (
            <button onClick={() => { if (confirm("Eliminare questo piatto?")) onDelete(p.id); }} className="btn btn-ghost text-red-500 px-3 py-2 text-sm">🗑</button>
          )}
          <button onClick={onClose} className="btn btn-ghost flex-1">Annulla</button>
          <button onClick={() => onSave(p)} disabled={!p.nome.trim()} className="btn btn-primary flex-1">
            {isNew ? "Crea Piatto" : "Salva"}
          </button>
        </div>
      </div>
    </div>
  );
}
