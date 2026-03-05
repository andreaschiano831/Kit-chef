import { useMemo, useState } from "react";
import { useKitchen, type ShoppingCategory } from "../store/kitchenStore";
import type { Unit } from "../types/freezer";
import ExportPreviewModal from "../components/ExportPreviewModal";
import { buildKitchenReportHtml, buildUrgentReportHtml, exportEconomatoCSV } from "../utils/export";
import { exportPDFGiacenze, exportPDFUrgenti, exportPDFPiatti } from "../utils/pdfExport";
import { loadPiatti } from "../utils/piattiStorage";

const CATS: { key: ShoppingCategory; label: string; icon: string }[] = [
  { key: "economato", label: "Economato", icon: "🏪" },
  { key: "giornaliero", label: "Giornaliera", icon: "📅" },
  { key: "settimanale", label: "Settimanale", icon: "📆" },
];

export default function Orders() {
  const { state, getCurrentRole, shopAdd, shopToggle, shopRemove, shopClearChecked } = useKitchen();
  const role = getCurrentRole();
  const canEdit = role==="admin"||role==="chef"||role==="sous-chef"||role==="capo-partita";

  const kitchen = useMemo(() => state.kitchens.find(k=>k.id===state.currentKitchenId), [state]);

  const [cat, setCat] = useState<ShoppingCategory>("economato");
  const [name, setName] = useState("");
  const [qty, setQty] = useState<number>(1);
  const [unit, setUnit] = useState<Unit>("pz");
  const [notes, setNotes] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [exportHtml, setExportHtml] = useState("");
  const [exportName, setExportName] = useState("");

  const list = useMemo(() => (kitchen?.shopping||[]).filter(x=>x.category===cat), [kitchen, cat]);
  const checked = list.filter(x=>x.checked).length;

  function handleAdd() {
    if(!name.trim()||!kitchen) return;
    shopAdd(name.trim(), qty, unit, cat, notes||undefined);
    setName(""); setQty(1); setNotes("");
  }

  function openExport(type: "full"|"urgent"|"csv"|"pdf-full"|"pdf-urgent"|"pdf-piatti") {
    if(!kitchen) return;
    if(type==="csv"){ exportEconomatoCSV(kitchen); return; }
    if(type==="pdf-full"){ exportPDFGiacenze(kitchen); return; }
    if(type==="pdf-urgent"){ exportPDFUrgenti(kitchen); return; }
    if(type==="pdf-piatti"){
      const piatti = loadPiatti(kitchen.id);
      exportPDFPiatti(kitchen, piatti);
      return;
    }
    const html = type==="full" ? buildKitchenReportHtml(kitchen) : buildUrgentReportHtml(kitchen);
    const fname = type==="full" ? `report-${kitchen.name}.doc` : `urgenti-${kitchen.name}.doc`;
    setExportHtml(html); setExportName(fname); setExportOpen(true);
  }

  if(!kitchen) return (
    <div className="container-pro py-6"><div className="card p-5"><div className="h1">Spesa</div><p className="p-muted mt-2">Seleziona una kitchen prima.</p></div></div>
  );

  return (
    <div className="container-pro py-4 space-y-4">
      {/* Header */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="h1">🛒 Liste Spesa</div>
          <div className="relative group">
            <button className="btn btn-gold px-3 py-2 text-xs">📤 Export ▾</button>
            <div className="absolute right-0 top-full mt-1 z-20 hidden group-hover:block bg-white border border-neutral-200 rounded-xl shadow-lg min-w-[200px] overflow-hidden">
              {[
                { label:"📋 Report completo (Word)", fn:()=>openExport("full") },
                { label:"🔴 Solo urgenti (Word)", fn:()=>openExport("urgent") },
                { label:"📊 Economato CSV", fn:()=>openExport("csv") },
                { label:"📄 PDF Giacenze", fn:()=>openExport("pdf-full") },
                { label:"⚠️ PDF Urgenti", fn:()=>openExport("pdf-urgent") },
                { label:"🍽️ PDF Menu Piatti", fn:()=>openExport("pdf-piatti") },
              ].map(item=>(
                <button key={item.label} onClick={item.fn} className="w-full text-left px-4 py-2.5 text-sm hover:bg-neutral-50 transition-colors">{item.label}</button>
              ))}
            </div>
          </div>
        </div>

        {/* Cat tabs */}
        <div className="flex gap-1">
          {CATS.map(c=>(
            <button key={c.key} onClick={()=>setCat(c.key)} className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition-all ${cat===c.key?"bg-accent text-white border-accent":"border-neutral-200 text-neutral-500"}`}>
              {c.icon} {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Add */}
      {canEdit && (
        <div className="card p-3 space-y-2">
          <div className="flex gap-2">
            <input className="input flex-1" placeholder="Prodotto..." value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleAdd()}/>
            <input type="number" min="1" className="input w-16" value={qty} onChange={e=>setQty(Number(e.target.value))}/>
            <select className="input" value={unit} onChange={e=>setUnit(e.target.value as Unit)}>
              {["pz","g","kg","ml","l"].map(u=><option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            <input className="input flex-1 text-sm" placeholder="Note (opzionale)" value={notes} onChange={e=>setNotes(e.target.value)}/>
            <button onClick={handleAdd} disabled={!name.trim()} className="btn btn-primary px-4">+</button>
          </div>
        </div>
      )}

      {/* Stats */}
      {list.length>0 && (
        <div className="flex items-center justify-between px-1">
          <span className="text-xs p-muted">{list.length} articoli · {checked} spuntati</span>
          {checked>0 && canEdit && (
            <button onClick={()=>shopClearChecked(cat)} className="text-xs text-red-500 font-semibold">Rimuovi spuntati</button>
          )}
        </div>
      )}

      {/* List */}
      {list.length===0 && (
        <div className="card p-8 text-center">
          <div className="text-4xl mb-3">🛒</div>
          <p className="font-semibold">Lista vuota</p>
          <p className="p-muted text-sm mt-1">Aggiungi prodotti alla lista {CATS.find(c=>c.key===cat)?.label}</p>
        </div>
      )}

      <div className="space-y-2">
        {list.map(item=>(
          <div key={item.id} className={`row transition-all ${item.checked?"opacity-50":""}`}>
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <button onClick={()=>shopToggle(item.id)} className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${item.checked?"bg-green-500 border-green-500 text-white":"border-neutral-300"}`}>
                {item.checked&&<span className="text-xs">✓</span>}
              </button>
              <div className="min-w-0">
                <p className={`text-sm font-semibold ${item.checked?"line-through text-neutral-400":""}`}>{item.name}</p>
                <p className="text-xs p-muted">{item.quantity} {item.unit}{item.notes?` · ${item.notes}`:""}</p>
              </div>
            </div>
            {canEdit && <button onClick={()=>shopRemove(item.id)} className="btn btn-ghost px-2 py-1 text-xs text-neutral-400">✕</button>}
          </div>
        ))}
      </div>

      {exportOpen && (
        <ExportPreviewModal html={exportHtml} filename={exportName} onClose={()=>setExportOpen(false)}/>
      )}
    </div>
  );
}
