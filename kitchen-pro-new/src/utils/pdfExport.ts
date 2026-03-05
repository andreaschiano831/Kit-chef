import type { Kitchen } from "../store/kitchenStore";
import { expiryLevel, isUrgent } from "./expiry";
import type { Piatto } from "../types/piatti";

// Genera PDF tramite HTML stampabile (compatibile con tutti i browser senza dipendenze extra)
function pdfShell(html: string, title: string): string {
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8"/>
<title>${title}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Source+Sans+3:wght@400;600&display=swap');

  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Source Sans 3', Arial, sans-serif;
    color: #111;
    background: #fff;
    font-size: 11pt;
    line-height: 1.5;
  }
  .page { padding: 28px 32px; max-width: 900px; margin: 0 auto; }

  .header {
    display: flex; align-items: flex-start; justify-content: space-between;
    border-bottom: 2px solid #C6A75E; padding-bottom: 14px; margin-bottom: 20px;
  }
  .brand-name {
    font-family: 'Playfair Display', Georgia, serif;
    font-size: 22pt; color: #7A0C0C; letter-spacing: .04em;
  }
  .report-title { font-size: 13pt; font-weight: 600; margin-top: 4px; }
  .report-sub { font-size: 9pt; color: #666; margin-top: 2px; }
  .badge-gold {
    background: #FFF7E6; border: 1px solid #C6A75E;
    color: #6b4f12; font-size: 9pt; padding: 4px 10px;
    border-radius: 999px; font-weight: 600;
  }

  h2 {
    font-size: 10pt; font-weight: 700; letter-spacing: .08em;
    text-transform: uppercase; color: #7A0C0C;
    margin: 20px 0 10px; padding-bottom: 4px;
    border-bottom: 1px solid #eee;
  }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  th {
    background: #FAFAF8; text-align: left;
    padding: 7px 10px; font-size: 9pt;
    font-weight: 700; text-transform: uppercase; letter-spacing: .05em;
    border-bottom: 2px solid #C6A75E; color: #444;
  }
  td {
    padding: 7px 10px; font-size: 10pt;
    border-bottom: 1px solid #F0F0EE;
    vertical-align: middle;
  }
  tr:last-child td { border-bottom: none; }
  .urgent { color: #7A0C0C; font-weight: 700; }
  .ok { color: #2d7a2d; }
  .muted { color: #888; font-size: 9pt; }
  .badge {
    display: inline-block; padding: 2px 8px; border-radius: 999px;
    font-size: 9pt; font-weight: 600;
  }
  .badge-red { background: #FFF1F1; color: #7A0C0C; border: 1px solid #7A0C0C33; }
  .badge-orange { background: #FFF7ED; color: #C2410C; border: 1px solid #C2410C33; }
  .badge-green { background: #F0FDF4; color: #166534; border: 1px solid #16653433; }
  .stat-grid {
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px;
    margin-bottom: 20px;
  }
  .stat-card {
    border: 1px solid #E8E8E6; border-radius: 10px;
    padding: 12px 16px; background: #FAFAF8;
  }
  .stat-val { font-size: 20pt; font-weight: 700; color: #7A0C0C; }
  .stat-label { font-size: 9pt; color: #666; margin-top: 2px; }
  .footer {
    margin-top: 24px; padding-top: 12px; border-top: 1px solid #eee;
    font-size: 9pt; color: #999; text-align: right;
  }
  @media print {
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .no-print { display: none; }
  }
</style>
</head>
<body>
<div class="page">
${html}
<div class="footer">
  Generato da Kitchen-Pro &nbsp;•&nbsp; ${new Date().toLocaleString("it-IT")}
</div>
</div>
<script>window.onload = () => window.print();</script>
</body>
</html>`;
}

function openPrint(html: string, title: string) {
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(pdfShell(html, title));
  win.document.close();
}

// ─── Report completo giacenze ─────────────────────────────────────────────────
export function exportPDFGiacenze(kitchen: Kitchen) {
  const items = kitchen.freezer || [];
  const today = new Date().toLocaleDateString("it-IT");

  const expired = items.filter((x) => isUrgent(expiryLevel(x.expiresAt)));
  const lowStock = items.filter(
    (x) => x.unit === "pz" && Number(x.quantity ?? 0) < Number(x.parLevel ?? 5)
  );

  const stats = `
  <div class="stat-grid">
    <div class="stat-card">
      <div class="stat-val">${items.length}</div>
      <div class="stat-label">Prodotti totali</div>
    </div>
    <div class="stat-card">
      <div class="stat-val" style="color:#C2410C">${expired.length}</div>
      <div class="stat-label">Scadenze urgenti</div>
    </div>
    <div class="stat-card">
      <div class="stat-val" style="color:#7A0C0C">${lowStock.length}</div>
      <div class="stat-label">Low stock</div>
    </div>
    <div class="stat-card">
      <div class="stat-val" style="color:#166534">${items.filter((x) => !isUrgent(expiryLevel(x.expiresAt))).length}</div>
      <div class="stat-label">Prodotti OK</div>
    </div>
  </div>`;

  const rows = items.map((it) => {
    const lv = expiryLevel(it.expiresAt);
    const expBadge = lv === "expired"
      ? `<span class="badge badge-red">SCADUTO</span>`
      : lv === "h24"
      ? `<span class="badge badge-red">&lt;24h</span>`
      : lv === "h72"
      ? `<span class="badge badge-orange">&lt;72h</span>`
      : lv === "ok"
      ? `<span class="badge badge-green">OK</span>`
      : `<span class="muted">—</span>`;

    const locIcon: Record<string, string> = {
      freezer: "🧊", fridge: "❄️", dry: "📦", counter: "🍽️",
    };

    return `<tr>
      <td><strong>${it.name}</strong></td>
      <td>${it.quantity} ${it.unit}</td>
      <td>${locIcon[it.location] ?? ""} ${it.location}</td>
      <td>${it.category ?? "—"}</td>
      <td>${it.expiresAt?.slice(0, 10) ?? "—"}</td>
      <td>${expBadge}</td>
      <td class="muted">${it.parLevel ?? "—"}</td>
    </tr>`;
  });

  const html = `
  <div class="header">
    <div>
      <div class="brand-name">Kitchen-Pro</div>
      <div class="report-title">${kitchen.name} — Report Giacenze</div>
      <div class="report-sub">Data: ${today}</div>
    </div>
    <div class="badge-gold">PDF EXPORT</div>
  </div>

  ${stats}

  <h2>Giacenze Complete</h2>
  <table>
    <thead>
      <tr>
        <th>Prodotto</th><th>Qtà</th><th>Posizione</th>
        <th>Categoria</th><th>Scadenza</th><th>Stato</th><th>MIN</th>
      </tr>
    </thead>
    <tbody>${rows.join("")}</tbody>
  </table>

  ${
    lowStock.length > 0
      ? `<h2>⚠️ Low Stock</h2>
      <table>
        <thead><tr><th>Prodotto</th><th>Qtà attuale</th><th>MIN</th><th>Da ordinare</th></tr></thead>
        <tbody>
          ${lowStock.map((x) => `<tr>
            <td class="urgent">${x.name}</td>
            <td>${x.quantity} pz</td>
            <td>${x.parLevel ?? 5} pz</td>
            <td class="urgent">+${Math.max(0, Number(x.parLevel ?? 5) - Number(x.quantity ?? 0))} pz</td>
          </tr>`).join("")}
        </tbody>
      </table>`
      : ""
  }`;

  openPrint(html, `Giacenze ${kitchen.name}`);
}

// ─── Report urgente ────────────────────────────────────────────────────────────
export function exportPDFUrgenti(kitchen: Kitchen) {
  const items = kitchen.freezer || [];
  const today = new Date().toLocaleDateString("it-IT");

  const urgent = items.filter((x) => isUrgent(expiryLevel(x.expiresAt)));
  const low = items.filter(
    (x) => x.unit === "pz" && Number(x.quantity ?? 0) < Number(x.parLevel ?? 5)
  );

  const html = `
  <div class="header">
    <div>
      <div class="brand-name">Kitchen-Pro</div>
      <div class="report-title">${kitchen.name} — Urgenti</div>
      <div class="report-sub">Report: scadenze + low stock · ${today}</div>
    </div>
    <div class="badge-gold">URGENTE</div>
  </div>

  <h2>🔴 Scadenze Urgenti (oggi / 24h / 72h)</h2>
  <table>
    <thead><tr><th>Prodotto</th><th>Posizione</th><th>Scadenza</th><th>Stato</th></tr></thead>
    <tbody>
      ${urgent.length === 0
        ? `<tr><td colspan="4" class="muted">Nessuna scadenza urgente. ✓</td></tr>`
        : urgent.map((x) => {
            const lv = expiryLevel(x.expiresAt);
            return `<tr>
              <td class="urgent">${x.name}</td>
              <td>${x.location}</td>
              <td>${x.expiresAt?.slice(0, 10) ?? "—"}</td>
              <td><span class="badge badge-red">${lv === "expired" ? "SCADUTO" : lv === "h24" ? "<24h" : "<72h"}</span></td>
            </tr>`;
          }).join("")
      }
    </tbody>
  </table>

  <h2>⚠️ Low Stock (sotto par level)</h2>
  <table>
    <thead><tr><th>Prodotto</th><th>Qtà</th><th>MIN</th><th>Da ordinare</th></tr></thead>
    <tbody>
      ${low.length === 0
        ? `<tr><td colspan="4" class="muted">Nessun prodotto sotto soglia. ✓</td></tr>`
        : low.map((x) => `<tr>
            <td class="urgent">${x.name}</td>
            <td>${x.quantity} pz</td>
            <td>${x.parLevel ?? 5} pz</td>
            <td class="urgent">+${Math.max(0, Number(x.parLevel ?? 5) - Number(x.quantity ?? 0))} pz</td>
          </tr>`).join("")
      }
    </tbody>
  </table>`;

  openPrint(html, `Urgenti ${kitchen.name}`);
}

// ─── Report Piatti (per la sala) ───────────────────────────────────────────────
export function exportPDFPiatti(kitchen: Kitchen, piatti: import("../types/piatti").Piatto[]) {
  const today = new Date().toLocaleDateString("it-IT");
  const attivi = piatti.filter((p) => p.stato === "in carta" && p.visibileInSala);

  const categorie = [
    "amuse-bouche", "antipasto", "primo", "secondo",
    "pre-dessert", "dessert", "snack", "altro",
  ] as const;

  let body = `
  <div class="header">
    <div>
      <div class="brand-name">Kitchen-Pro</div>
      <div class="report-title">${kitchen.name} — Carta dei Piatti</div>
      <div class="report-sub">Aggiornato: ${today}</div>
    </div>
    <div class="badge-gold">MENU EXPORT</div>
  </div>`;

  for (const cat of categorie) {
    const group = attivi.filter((p) => p.categoria === cat);
    if (group.length === 0) continue;

    body += `<h2>${cat.toUpperCase()}</h2>
    <table>
      <thead><tr><th>Piatto</th><th>Descrizione</th><th>Stagione</th><th>Prezzo</th><th>Allergeni</th></tr></thead>
      <tbody>
        ${group.map((p) => `<tr>
          <td><strong>${p.nome}</strong></td>
          <td class="muted">${p.descrizione ?? "—"}</td>
          <td>${p.stagione ?? "—"}</td>
          <td>${p.prezzoSala != null ? `€${p.prezzoSala.toFixed(2)}` : "—"}</td>
          <td class="muted">${(p.allergenico ?? []).join(", ") || "—"}</td>
        </tr>`).join("")}
      </tbody>
    </table>`;
  }

  openPrint(body, `Menu ${kitchen.name}`);
}
