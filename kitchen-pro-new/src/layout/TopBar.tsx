import { Link, useLocation } from "react-router-dom";
import { useKitchen } from "../store/kitchenStore";
import { exportPDFGiacenze, exportPDFUrgenti } from "../utils/pdfExport";
import { requestNotificationPermission } from "../utils/notifications";
import { useState } from "react";

const TITLES: Record<string,string> = {
  "/inventory": "Giacenze",
  "/mep": "MEP",
  "/orders": "Spesa",
  "/members": "Team",
  "/kitchen": "Kitchen",
  "/capture": "AI Capture",
  "/piatti": "Piatti",
  "/search": "Cerca",
  "/today": "Oggi",
  "/switch": "Switch User",
};

export default function TopBar() {
  const { state } = useKitchen();
  const loc = useLocation();
  const kitchen = state.kitchens.find(k=>k.id===state.currentKitchenId);
  const [notifOn, setNotifOn] = useState(
    typeof Notification!=="undefined" && Notification.permission==="granted"
  );

  const title = Object.entries(TITLES).find(([path]) => loc.pathname.startsWith(path))?.[1] ?? "Dashboard";

  async function handleNotif(){
    const ok = await requestNotificationPermission();
    setNotifOn(ok);
    if(ok) { try { new Notification("Kitchen-Pro", { body:"🔔 Notifiche scadenze attivate!", icon:"/vite.svg" }); } catch{} }
  }

  return (
    <header
      className="sticky top-0 z-30"
      style={{
        background:"rgba(250,250,248,.94)",
        borderBottom:"1px solid var(--border)",
        backdropFilter:"blur(12px)",
        WebkitBackdropFilter:"blur(12px)",
      }}
    >
      <div className="container flex items-center justify-between gap-3 py-3">
        <div className="min-w-0">
          <div className="h2 text-base">{title}</div>
          <div className="p-muted text-xs truncate leading-none mt-0.5">
            {kitchen ? kitchen.name : "Seleziona kitchen"}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleNotif}
            title="Notifiche scadenze"
            className={`btn btn-ghost px-2 py-2 text-sm ${notifOn?"text-amber-500":""}`}
          >
            {notifOn?"🔔":"🔕"}
          </button>
          {kitchen && loc.pathname.startsWith("/inventory") && (
            <button
              onClick={()=>exportPDFGiacenze(kitchen)}
              className="btn btn-ghost px-2 py-2 text-xs"
              title="Esporta PDF giacenze"
            >
              📄
            </button>
          )}
          <Link className="btn btn-ghost px-3 py-2 text-xs" to="/kitchen">⚙️</Link>
          <Link className="btn btn-gold px-3 py-2 text-xs" to="/orders">Export</Link>
        </div>
      </div>
    </header>
  );
}
