import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useKitchen } from "../store/kitchenStore";
import { expiryLevel, isUrgent } from "../utils/expiry";
import { useExpiryNotifications, requestNotificationPermission } from "../utils/notifications";

export default function Dashboard() {
  const { state } = useKitchen();
  const kitchen = useMemo(() => state.kitchens.find(k=>k.id===state.currentKitchenId), [state]);
  const [notifAsked, setNotifAsked] = useState(false);

  const items = kitchen?.freezer ?? [];

  useExpiryNotifications(items, kitchen?.name ?? "");

  useEffect(()=>{
    if(notifAsked) return;
    if(typeof Notification!=="undefined" && Notification.permission==="default"){
      const timer = setTimeout(()=>{
        setNotifAsked(true);
        requestNotificationPermission().catch(()=>{});
      }, 3000);
      return ()=>clearTimeout(timer);
    }
  },[]);

  const stats = useMemo(()=>({
    total: items.length,
    expiring: items.filter(x=>isUrgent(expiryLevel(x.expiresAt))).length,
    lowStock: items.filter(x=>x.unit==="pz"&&Number(x.quantity??0)<Number(x.parLevel??5)).length,
    ok: items.filter(x=>!isUrgent(expiryLevel(x.expiresAt))).length,
  }),[items]);

  const urgent = useMemo(()=>items.filter(x=>isUrgent(expiryLevel(x.expiresAt))).slice(0,5),[items]);
  const low    = useMemo(()=>items.filter(x=>x.unit==="pz"&&Number(x.quantity??0)<Number(x.parLevel??5)).slice(0,5),[items]);

  const today = new Date().toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"});

  if(!kitchen) return (
    <div className="container-pro py-6 stagger">
      <div className="card p-6 text-center">
        <div className="text-5xl mb-4">👨‍🍳</div>
        <div className="h1 mb-2">Benvenuto in Kitchen-Pro</div>
        <p className="p-muted text-sm mb-6">Configura la tua kitchen per iniziare</p>
        <Link to="/kitchen" className="btn btn-primary px-6 py-3">Crea Kitchen →</Link>
      </div>
    </div>
  );

  return (
    <div className="container-pro py-4 space-y-4 stagger">
      {/* Greeting */}
      <div className="card p-4">
        <p className="text-xs p-muted capitalize">{today}</p>
        <div className="h1 mt-0.5">{kitchen.name}</div>
        <p className="text-xs p-muted mt-1">
          {kitchen.members.length} membri · {items.length} prodotti in stock
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { val:stats.total, label:"Prodotti", icon:"📦", color:"text-text", link:"/inventory" },
          { val:stats.expiring, label:"Scadenze", icon:"⏰", color:stats.expiring>0?"text-red-600":"text-green-600", link:"/inventory" },
          { val:stats.lowStock, label:"Low stock", icon:"⚠️", color:stats.lowStock>0?"text-amber-600":"text-green-600", link:"/inventory" },
          { val:kitchen.members.length, label:"Team", icon:"👥", color:"text-text", link:"/members" },
        ].map(s=>(
          <Link key={s.label} to={s.link} className="card p-4 card-interactive block">
            <div className="flex items-start justify-between">
              <div>
                <div className={`text-2xl font-bold ${s.color}`}>{s.val}</div>
                <div className="text-xs p-muted mt-0.5">{s.label}</div>
              </div>
              <span className="text-xl">{s.icon}</span>
            </div>
          </Link>
        ))}
      </div>

      {/* Azioni rapide */}
      <div className="card p-3">
        <p className="h2 mb-2">Azioni rapide</p>
        <div className="grid grid-cols-3 gap-2">
          {[
            { to:"/capture", icon:"🤖", label:"AI Capture" },
            { to:"/mep", icon:"📋", label:"MEP oggi" },
            { to:"/piatti", icon:"🍽️", label:"Piatti" },
          ].map(a=>(
            <Link key={a.to} to={a.to} className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-neutral-200 hover:bg-accent/5 hover:border-accent/30 transition-all text-center">
              <span className="text-2xl">{a.icon}</span>
              <span className="text-xs font-semibold">{a.label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Urgenti */}
      {urgent.length>0 && (
        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="h2">🔴 Scadenze urgenti</div>
            <Link to="/inventory" className="text-xs text-accent font-semibold">Vedi tutto →</Link>
          </div>
          <div className="space-y-2">
            {urgent.map(it=>{
              const lv = expiryLevel(it.expiresAt);
              return (
                <div key={it.id} className="row">
                  <div>
                    <p className="font-semibold text-sm">{it.name}</p>
                    <p className="text-xs p-muted">{it.location} · {it.quantity} {it.unit}</p>
                  </div>
                  <span className={`badge ${lv==="expired"?"badge-expired":lv==="h24"?"badge-expired":"badge-urgent"}`}>
                    {lv==="expired"?"SCADUTO":lv==="h24"?"<24h":"<72h"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Low stock */}
      {low.length>0 && (
        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="h2">⚠️ Low stock</div>
            <Link to="/inventory" className="text-xs text-accent font-semibold">Vedi tutto →</Link>
          </div>
          <div className="space-y-2">
            {low.map(it=>(
              <div key={it.id} className="row">
                <div>
                  <p className="font-semibold text-sm">{it.name}</p>
                  <p className="text-xs p-muted">{it.location}</p>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-amber-600">{it.quantity} / {it.parLevel??5} pz</div>
                  <div className="text-xs p-muted">mancano {Math.max(0,Number(it.parLevel??5)-Number(it.quantity??0))} pz</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {urgent.length===0&&low.length===0&&items.length>0 && (
        <div className="card p-6 text-center">
          <div className="text-4xl mb-2">✅</div>
          <p className="font-semibold text-green-700">Tutto sotto controllo!</p>
          <p className="p-muted text-sm mt-1">Nessuna scadenza urgente né low stock</p>
        </div>
      )}
    </div>
  );
}
