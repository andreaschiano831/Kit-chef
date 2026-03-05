import { useEffect, useMemo, useState } from "react";
import { useKitchen } from "../store/kitchenStore";
import { loadMEP, saveMEP, type MEPTask } from "../utils/mepStorage";
import { v4 as uuid } from "uuid";

type FilterStation = "tutte" | string;
type FilterStatus = "tutti" | "da fare" | "completati";

const STATIONS = [
  "Cucina","Garde Manger","Saucier","Patissier","Rotisseur","Poissonnier","Pastry","Bar","Prep"
];

export default function MEP() {
  const { state, getCurrentRole, addFreezerItem } = useKitchen();
  const role = getCurrentRole();
  const canEdit = role==="admin"||role==="chef"||role==="sous-chef"||role==="capo-partita";
  const kitchenId = state.currentKitchenId;

  const [date] = useState(new Date().toISOString().slice(0,10));
  const [tasks, setTasks] = useState<MEPTask[]>([]);
  const [title, setTitle] = useState("");
  const [station, setStation] = useState("Cucina");
  const [customStation, setCustomStation] = useState("");

  // Filtri
  const [filterStation, setFilterStation] = useState<FilterStation>("tutte");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("tutti");
  const [search, setSearch] = useState("");

  // Modal trasferisci in giacenza
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<MEPTask|null>(null);
  const [qty, setQty] = useState(1);
  const [location, setLocation] = useState<"fridge"|"freezer">("fridge");

  useEffect(()=>{
    if(!kitchenId) return;
    setTasks(loadMEP(kitchenId).tasks);
  },[kitchenId]);

  function persist(next: MEPTask[]){ setTasks(next); if(kitchenId) saveMEP(kitchenId, date, next); }

  function addTask(){
    const s = customStation.trim()||station;
    if(!title.trim()) return;
    const t: MEPTask = { id:uuid(), title:title.trim(), station:s, done:false, createdAt:new Date().toISOString() };
    persist([...tasks, t]);
    setTitle(""); setCustomStation("");
  }

  function toggleTask(id: string){
    persist(tasks.map(t=>t.id===id?{...t, done:!t.done, doneAt:!t.done?new Date().toISOString():undefined}:t));
  }

  function removeTask(id: string){ persist(tasks.filter(t=>t.id!==id)); }

  function openTransfer(t: MEPTask){ setSelectedTask(t); setQty(1); setModalOpen(true); }

  function confirmTransfer(){
    if(!selectedTask||!kitchenId) return;
    addFreezerItem({ id:uuid(), name:selectedTask.title, quantity:qty, unit:"pz", location, insertedAt:new Date().toISOString() });
    persist(tasks.filter(t=>t.id!==selectedTask.id));
    setModalOpen(false); setSelectedTask(null);
  }

  // Stazioni uniche presenti
  const stationsPresent = useMemo(()=>{
    const s = new Set(tasks.map(t=>t.station||"Cucina"));
    return ["tutte", ...Array.from(s)];
  },[tasks]);

  const filtered = useMemo(()=>{
    return tasks
      .filter(t=>filterStation==="tutte"||(t.station||"Cucina")===filterStation)
      .filter(t=>filterStatus==="tutti"||(filterStatus==="da fare"&&!t.done)||(filterStatus==="completati"&&t.done))
      .filter(t=>!search||t.title.toLowerCase().includes(search.toLowerCase())||(t.station||"").toLowerCase().includes(search.toLowerCase()));
  },[tasks, filterStation, filterStatus, search]);

  const grouped = useMemo(()=>{
    const m: Record<string, MEPTask[]> = {};
    for(const t of filtered){
      const s = t.station||"Cucina";
      if(!m[s]) m[s]=[];
      m[s].push(t);
    }
    return m;
  },[filtered]);

  const doneCount = tasks.filter(t=>t.done).length;
  const progress = tasks.length>0?Math.round((doneCount/tasks.length)*100):0;

  if(!kitchenId) return <div className="container-pro py-6"><div className="card p-5"><div className="h1">MEP</div><p className="p-muted mt-2">Seleziona una kitchen prima.</p></div></div>;

  return (
    <div className="container-pro py-4 space-y-4">
      {/* Header + progress */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="h1">📋 MEP · {date}</div>
            <p className="p-muted text-xs">{doneCount}/{tasks.length} completati</p>
          </div>
          <div className="text-lg font-bold text-accent">{progress}%</div>
        </div>
        <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
          <div className="h-full bg-accent rounded-full transition-all duration-500" style={{width:`${progress}%`}}/>
        </div>
      </div>

      {/* Filtri */}
      <div className="card p-3 space-y-2">
        <input className="input w-full text-sm" placeholder="🔍 Cerca task o stazione..." value={search} onChange={e=>setSearch(e.target.value)}/>
        <div className="flex gap-1 overflow-x-auto pb-1">
          {(["tutti","da fare","completati"] as FilterStatus[]).map(s=>(
            <button key={s} onClick={()=>setFilterStatus(s)} className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition ${filterStatus===s?"bg-accent text-white border-accent":"border-neutral-200 text-neutral-500"}`}>{s}</button>
          ))}
        </div>
        <div className="flex gap-1 overflow-x-auto pb-1">
          {stationsPresent.map(s=>(
            <button key={s} onClick={()=>setFilterStation(s)} className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition ${filterStation===s?"bg-amber-500 text-white border-amber-500":"border-neutral-200 text-neutral-500"}`}>{s}</button>
          ))}
        </div>
      </div>

      {/* Add task */}
      {canEdit && (
        <div className="card p-3 space-y-2">
          <p className="text-xs font-semibold p-muted uppercase tracking-wide">+ Nuovo Task</p>
          <input className="input w-full" placeholder="Preparazione (es: brunoise sedano, gel di agrumi...)" value={title} onChange={e=>setTitle(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addTask()}/>
          <div className="flex gap-2">
            <select className="input flex-1 text-sm" value={station} onChange={e=>setStation(e.target.value)}>
              {STATIONS.map(s=><option key={s} value={s}>{s}</option>)}
            </select>
            <input className="input w-32 text-sm" placeholder="Stazione custom" value={customStation} onChange={e=>setCustomStation(e.target.value)}/>
            <button onClick={addTask} disabled={!title.trim()} className="btn btn-primary px-4">+</button>
          </div>
        </div>
      )}

      {/* Task list groupata */}
      {Object.keys(grouped).length===0 && (
        <div className="card p-8 text-center">
          <div className="text-4xl mb-3">✅</div>
          <p className="font-semibold">{tasks.length===0?"Nessun task oggi":"Nessun task corrisponde ai filtri"}</p>
          <p className="p-muted text-sm mt-1">{tasks.length===0?"Aggiungi i task di mise en place per oggi":"Modifica i filtri per vedere altri task"}</p>
        </div>
      )}

      {Object.entries(grouped).map(([staz, stTasks])=>(
        <div key={staz} className="space-y-2">
          <div className="flex items-center gap-2 px-1">
            <span className="h2">{staz}</span>
            <span className="badge text-xs">{stTasks.filter(t=>!t.done).length} da fare</span>
          </div>
          {stTasks.map(t=>(
            <div key={t.id} className={`row transition-all ${t.done?"opacity-60":""}`}>
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <button
                  onClick={()=>toggleTask(t.id)}
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${t.done?"bg-green-500 border-green-500 text-white":"border-neutral-300"}`}
                >
                  {t.done&&<span className="text-xs">✓</span>}
                </button>
                <div className="min-w-0">
                  <p className={`text-sm font-semibold ${t.done?"line-through text-neutral-400":""}`}>{t.title}</p>
                  {t.doneAt && <p className="text-xs p-muted">Fatto alle {new Date(t.doneAt).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"})}</p>}
                </div>
              </div>
              <div className="flex items-center gap-1">
                {t.done && (
                  <button onClick={()=>openTransfer(t)} className="btn btn-ghost px-2 py-1 text-xs" title="Trasferisci in giacenza">🧊</button>
                )}
                {canEdit && (
                  <button onClick={()=>removeTask(t.id)} className="btn btn-ghost px-2 py-1 text-xs text-neutral-400">✕</button>
                )}
              </div>
            </div>
          ))}
        </div>
      ))}

      {/* Modal trasferisci */}
      {modalOpen && selectedTask && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="w-full bg-white rounded-t-2xl p-4 space-y-4">
            <div className="h1">🧊 Trasferisci in Giacenza</div>
            <p className="text-sm p-muted">{selectedTask.title}</p>
            <div className="flex gap-2">
              <input type="number" min="1" className="input flex-1" value={qty} onChange={e=>setQty(Number(e.target.value))}/>
              <span className="input bg-neutral-50 text-neutral-500">pz</span>
            </div>
            <div className="flex gap-2">
              {(["fridge","freezer"] as const).map(l=>(
                <button key={l} onClick={()=>setLocation(l)} className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition ${location===l?"bg-accent text-white border-accent":"border-neutral-200"}`}>
                  {l==="fridge"?"❄️ Frigo":"🧊 Freezer"}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={()=>setModalOpen(false)} className="btn btn-ghost flex-1">Annulla</button>
              <button onClick={confirmTransfer} className="btn btn-primary flex-1">Conferma</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
