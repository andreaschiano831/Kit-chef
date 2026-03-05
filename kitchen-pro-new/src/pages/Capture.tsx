import { useEffect, useMemo, useRef, useState } from "react";
import { useKitchen } from "../store/kitchenStore";
import { parseQuickAddText, type QuickAddDraft } from "../utils/quickAdd";
import { v4 as uuid } from "uuid";
import type { FreezerItem, Unit } from "../types/freezer";
import type { MEPTask } from "../utils/mepStorage";
import { loadMEP, saveMEP } from "../utils/mepStorage";

type AIMode = "text" | "voice" | "camera";
type AITarget = "auto" | "giacenze" | "mep";
interface AIDraft {
  tipo: "giacenza" | "mep";
  nome: string;
  quantita?: number;
  unit?: string;
  location?: string;
  categoria?: string;
  station?: string;
  expiresAt?: string | null;
  confidence: number;
  note?: string;
}

async function analyzeWithAI(prompt: string, imageBase64?: string): Promise<AIDraft[]> {
  const sys = `Sei l'AI di Kitchen-Pro per cucine professionali. Classifica ogni elemento in "giacenza" (ingrediente da aggiungere a stock) o "mep" (task preparazione). Rispondi SOLO con JSON array senza markdown:\n[{"tipo":"giacenza"|"mep","nome":"...","quantita":num,"unit":"pz|g|kg|ml|l","location":"freezer|fridge|dry|counter","categoria":"proteine|pesce|verdure|erbe|latticini|cereali|grassi|fermentati|spezie|fondi|cantina|consumabili|default","station":"nome stazione","expiresAt":"YYYY-MM-DD"|null,"confidence":0.9,"note":"..."}]`;
  const msgs: object[] = [];
  if (imageBase64) {
    msgs.push({ role:"user", content:[{ type:"image", source:{ type:"base64", media_type:"image/jpeg", data:imageBase64 }},{ type:"text", text:`Analizza questa immagine. ${prompt||"Identifica ingredienti e preparazioni."}` }]});
  } else {
    msgs.push({ role:"user", content:`Input cuoco: "${prompt}"` });
  }
  const res = await fetch("https://api.anthropic.com/v1/messages",{ method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ model:"claude-sonnet-4-20250514", max_tokens:1000, system:sys, messages:msgs })});
  const data = await res.json();
  const text = (data.content||[]).map((b: {type:string;text?:string}) => b.type==="text"?b.text:"").join("");
  try { return JSON.parse(text.replace(/```json|```/g,"").trim()); } catch { return []; }
}

export default function Capture() {
  const { state, addFreezerItem } = useKitchen();
  const kitchen = useMemo(() => state.kitchens.find(k => k.id===state.currentKitchenId), [state]);
  const [mode, setMode] = useState<AIMode>("text");
  const [target, setTarget] = useState<AITarget>("auto");
  const [raw, setRaw] = useState("");
  const [open, setOpen] = useState(false);
  const [drafts, setDrafts] = useState<QuickAddDraft[]>([]);
  const [aiDrafts, setAiDrafts] = useState<AIDraft[]>([]);
  const [location, setLocation] = useState<"freezer"|"fridge">("fridge");
  const [loading, setLoading] = useState(false);
  const [useAI, setUseAI] = useState(true);
  const [capturedImage, setCapturedImage] = useState<string|null>(null);
  const [aiError, setAiError] = useState<string|null>(null);
  const speechRef = useRef<SpeechRecognition|null>(null);
  const [listening, setListening] = useState(false);
  const videoRef = useRef<HTMLVideoElement|null>(null);
  const canvasRef = useRef<HTMLCanvasElement|null>(null);
  const streamRef = useRef<MediaStream|null>(null);
  const [cameraOn, setCameraOn] = useState(false);

  function startVoice() {
    const SR = ((window as Record<string,unknown>).SpeechRecognition ?? (window as Record<string,unknown>).webkitSpeechRecognition) as typeof SpeechRecognition;
    if(!SR){alert("Browser non supporta il riconoscimento vocale.");return;}
    const rec = new SR(); rec.lang="it-IT"; rec.continuous=true; rec.interimResults=false;
    rec.onresult=(e)=>{ const t=Array.from(e.results).map(r=>r[0].transcript).join(" "); setRaw(p=>p?p+" "+t:t); };
    rec.onend=()=>setListening(false); rec.start(); speechRef.current=rec; setListening(true);
  }
  function stopVoice(){ speechRef.current?.stop(); setListening(false); }

  async function startCamera() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});
      streamRef.current=s; if(videoRef.current) videoRef.current.srcObject=s; setCameraOn(true);
    } catch { alert("Impossibile accedere alla fotocamera."); }
  }
  function stopCamera(){ streamRef.current?.getTracks().forEach(t=>t.stop()); streamRef.current=null; setCameraOn(false); }
  function capturePhoto(){
    if(!videoRef.current||!canvasRef.current) return;
    const v=videoRef.current,c=canvasRef.current; c.width=v.videoWidth; c.height=v.videoHeight;
    c.getContext("2d")?.drawImage(v,0,0);
    setCapturedImage(c.toDataURL("image/jpeg",0.85).split(",")[1]); stopCamera();
  }

  async function handleAnalyze() {
    if(!raw.trim()&&!capturedImage) return;
    setLoading(true); setAiError(null);
    try {
      if(useAI){
        const res = await analyzeWithAI(raw, capturedImage??undefined);
        if(res.length>0){ setAiDrafts(res); setOpen(true); setLoading(false); return; }
      }
      const parsed = parseQuickAddText(raw);
      setDrafts(parsed); setAiDrafts([]); setOpen(true);
    } catch { setAiError("Errore AI, uso parser classico."); const p=parseQuickAddText(raw); setDrafts(p); setAiDrafts([]); setOpen(true); }
    setLoading(false);
  }

  function confirmAIDrafts(selected: AIDraft[]) {
    if(!kitchen) return;
    const mepTasks: MEPTask[] = [];
    const today = new Date().toISOString().slice(0,10);
    const existing = loadMEP(kitchen.id);
    for(const d of selected){
      if(d.tipo==="giacenza"){
        addFreezerItem({ id:uuid(), name:d.nome, quantity:d.quantita??1, unit:(d.unit??"pz") as Unit, location:(d.location??"fridge") as FreezerItem["location"], insertedAt:new Date().toISOString(), expiresAt:d.expiresAt&&d.expiresAt!=="?"?new Date(d.expiresAt).toISOString():undefined, category:d.categoria, notes:d.note, parLevel:d.unit==="pz"?5:undefined });
      } else {
        mepTasks.push({ id:uuid(), title:d.nome, station:d.station??"Cucina", done:false, createdAt:new Date().toISOString() });
      }
    }
    if(mepTasks.length>0) saveMEP(kitchen.id, today, [...existing.tasks, ...mepTasks]);
    setOpen(false); setAiDrafts([]); setDrafts([]); setRaw(""); setCapturedImage(null);
  }

  function confirmDrafts(selected: QuickAddDraft[]) {
    for(const d of selected){ addFreezerItem({ id:uuid(), name:d.name, quantity:d.quantity, unit:d.unit as Unit, location:d.location??location, insertedAt:new Date().toISOString(), expiresAt:d.expiresAt&&d.expiresAt!=="?"?new Date(d.expiresAt).toISOString():undefined, category:d.category, notes:d.notes, parLevel:d.parLevel }); }
    setOpen(false); setDrafts([]); setRaw("");
  }

  useEffect(()=>()=>{ stopCamera(); speechRef.current?.stop(); },[]);

  if(!kitchen) return <div className="container-pro py-6"><div className="card p-5"><div className="h1">AI Capture</div><p className="p-muted mt-2">Seleziona una kitchen prima.</p></div></div>;

  return (
    <div className="container-pro py-4 space-y-4">
      <div className="card p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center text-xl">🤖</div>
        <div><div className="h1">AI Capture</div><p className="p-muted text-xs">Foto · Voce · Testo → Giacenze & MEP</p></div>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs p-muted">AI</span>
          <button onClick={()=>setUseAI(v=>!v)} className={`w-10 h-6 rounded-full transition-colors relative ${useAI?"bg-accent":"bg-neutral-200"}`}>
            <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all ${useAI?"right-1":"left-1"}`}/>
          </button>
        </div>
      </div>

      <div className="card p-1 flex gap-1">
        {(["text","voice","camera"] as AIMode[]).map(m=>(
          <button key={m} onClick={()=>{setMode(m);if(m==="camera")startCamera();else stopCamera();}} className={`flex-1 py-2.5 text-sm font-semibold rounded-xl transition-all ${mode===m?"bg-accent text-white shadow":"text-neutral-500 hover:bg-neutral-100"}`}>
            {m==="text"?"✏️ Testo":m==="voice"?"🎙️ Voce":"📷 Foto"}
          </button>
        ))}
      </div>

      <div className="card p-3 space-y-2">
        <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">Destinazione AI</p>
        <div className="flex gap-2">
          {(["auto","giacenze","mep"] as AITarget[]).map(t=>(
            <button key={t} onClick={()=>setTarget(t)} className={`flex-1 py-2 text-sm rounded-xl border transition-all ${target===t?"border-accent/50 bg-accent/5 text-accent font-semibold":"border-neutral-200 text-neutral-500"}`}>
              {t==="auto"?"🔀 Auto":t==="giacenze"?"🧊 Giacenze":"📋 MEP"}
            </button>
          ))}
        </div>
      </div>

      {mode==="text" && (
        <div className="card p-4 space-y-3">
          <p className="text-xs p-muted italic">"2kg petto d'anatra fridge, brunoise sedano rapa per domani, 500g burro Bordier freezer"</p>
          <textarea className="input w-full min-h-[120px] resize-none" placeholder="Scrivi ingredienti o task MEP..." value={raw} onChange={e=>setRaw(e.target.value)}/>
        </div>
      )}

      {mode==="voice" && (
        <div className="card p-6 text-center space-y-4">
          <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center text-4xl cursor-pointer transition-all ${listening?"bg-red-100 animate-pulse":"bg-neutral-100"}`} onClick={listening?stopVoice:startVoice}>🎙️</div>
          <p className="text-sm font-medium">{listening?"🔴 In ascolto...":"Tocca per iniziare"}</p>
          {raw && <div className="bg-neutral-50 rounded-xl p-3 text-sm text-left"><p className="text-xs font-semibold text-neutral-400 mb-1">TRASCRITTO:</p><p>{raw}</p></div>}
        </div>
      )}

      {mode==="camera" && (
        <div className="card p-4 space-y-3">
          {capturedImage ? (
            <div className="space-y-3">
              <img src={`data:image/jpeg;base64,${capturedImage}`} alt="Cattura" className="w-full rounded-xl object-cover max-h-64"/>
              <div className="flex gap-2">
                <button onClick={()=>{setCapturedImage(null);startCamera();}} className="btn btn-ghost">🔄 Riprendi</button>
                <textarea className="input flex-1 text-sm" placeholder="Contesto aggiuntivo..." value={raw} onChange={e=>setRaw(e.target.value)} rows={2}/>
              </div>
            </div>
          ) : (
            <div className="relative">
              <video ref={videoRef} autoPlay playsInline className="w-full rounded-xl bg-black" style={{maxHeight:280}}/>
              <canvas ref={canvasRef} className="hidden"/>
              {cameraOn && <button onClick={capturePhoto} className="absolute bottom-3 left-1/2 -translate-x-1/2 w-14 h-14 bg-white rounded-full shadow-xl flex items-center justify-center text-2xl">📸</button>}
            </div>
          )}
        </div>
      )}

      {aiError && <div className="card p-3 border-orange-200 bg-orange-50"><p className="text-sm text-orange-700">⚠️ {aiError}</p></div>}

      <button className="btn btn-primary w-full py-3 text-base font-semibold" onClick={handleAnalyze} disabled={loading||(!raw.trim()&&!capturedImage)}>
        {loading ? <span className="flex items-center justify-center gap-2"><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"/>Analisi AI...</span> : useAI ? "🤖 Analizza con AI" : "⚡ Analizza"}
      </button>

      {open && aiDrafts.length>0 && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="w-full bg-white rounded-t-2xl p-4 space-y-3 max-h-[80vh] overflow-y-auto">
            <div className="h1">🤖 Risultati AI ({aiDrafts.length})</div>
            {aiDrafts.map((d,i)=>(
              <div key={i} className="row">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xl">{d.tipo==="giacenza"?"🧊":"📋"}</span>
                  <div>
                    <p className="font-semibold text-sm">{d.tipo==="giacenza"?`${d.quantita??1} ${d.unit??""} ${d.nome}`:d.nome}</p>
                    <p className="text-xs p-muted">{d.tipo==="giacenza"?`${d.location??""} · ${d.categoria??""}`:`MEP · ${d.station??""}`}</p>
                  </div>
                </div>
                <span className="text-xs p-muted">{Math.round((d.confidence??1)*100)}%</span>
              </div>
            ))}
            <div className="flex gap-2 pt-2">
              <button onClick={()=>setOpen(false)} className="btn btn-ghost flex-1">Annulla</button>
              <button onClick={()=>confirmAIDrafts(aiDrafts)} className="btn btn-primary flex-1">✅ Aggiungi tutto</button>
            </div>
          </div>
        </div>
      )}

      {open && drafts.length>0 && aiDrafts.length===0 && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="w-full bg-white rounded-t-2xl p-4 space-y-3 max-h-[80vh] overflow-y-auto">
            <div className="h1">Conferma elementi</div>
            <div className="flex gap-2">
              {(["fridge","freezer"] as const).map(l=>(
                <button key={l} onClick={()=>setLocation(l)} className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition ${location===l?"bg-accent text-white border-accent":"border-neutral-200 text-neutral-500"}`}>{l==="fridge"?"❄️ Frigo":"🧊 Freezer"}</button>
              ))}
            </div>
            {drafts.map((d,i)=>(
              <div key={i} className="row"><div><p className="font-semibold text-sm">{d.quantity} {d.unit} {d.name}</p><p className="text-xs p-muted">{d.category} · {d.expiresAt??"?"}</p></div></div>
            ))}
            <div className="flex gap-2 pt-2">
              <button onClick={()=>setOpen(false)} className="btn btn-ghost flex-1">Annulla</button>
              <button onClick={()=>confirmDrafts(drafts)} className="btn btn-primary flex-1">Aggiungi</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
