import { useEffect } from "react";
import type { FreezerItem } from "../types/freezer";
import { expiryLevel } from "./expiry";

const NOTIF_KEY = "kitchen-pro:notified:v1";

function getNotified(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(NOTIF_KEY) || "{}");
  } catch {
    return {};
  }
}

function setNotified(map: Record<string, number>) {
  localStorage.setItem(NOTIF_KEY, JSON.stringify(map));
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  const result = await Notification.requestPermission();
  return result === "granted";
}

export function sendNotification(title: string, body: string, tag?: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  new Notification(title, {
    body,
    tag,
    icon: "/vite.svg",
    badge: "/vite.svg",
  });
}

export function useExpiryNotifications(
  items: FreezerItem[],
  kitchenName: string
) {
  useEffect(() => {
    if (!("Notification" in window) || Notification.permission !== "granted") return;

    const now = Date.now();
    const notified = getNotified();
    const updated = { ...notified };
    let changed = false;

    for (const item of items) {
      const level = expiryLevel(item.expiresAt);
      if (level === "none" || level === "ok") continue;

      const lastNotified = notified[item.id] ?? 0;
      const cooldown = 4 * 60 * 60 * 1000; // 4 ore

      if (now - lastNotified < cooldown) continue;

      let msg = "";
      if (level === "expired") msg = `⚠️ SCADUTO: ${item.name} è scaduto!`;
      else if (level === "h24") msg = `🔴 ${item.name} scade nelle prossime 24h`;
      else if (level === "h72") msg = `🟠 ${item.name} scade nei prossimi 3 giorni`;

      sendNotification(`Kitchen-Pro · ${kitchenName}`, msg, `expiry-${item.id}`);
      updated[item.id] = now;
      changed = true;
    }

    if (changed) setNotified(updated);
  }, [items, kitchenName]);
}

export function scheduleExpiryCheck(
  items: FreezerItem[],
  kitchenName: string
) {
  // Controlla ogni 30 minuti
  const check = () => {
    const now = Date.now();
    const notified = getNotified();
    const updated = { ...notified };
    let changed = false;

    for (const item of items) {
      const level = expiryLevel(item.expiresAt);
      if (level === "none" || level === "ok") continue;
      const lastNotified = notified[item.id] ?? 0;
      if (now - lastNotified < 4 * 60 * 60 * 1000) continue;

      let msg = "";
      if (level === "expired") msg = `SCADUTO: ${item.name}`;
      else if (level === "h24") msg = `${item.name} scade in <24h`;
      else msg = `${item.name} scade in <72h`;

      sendNotification(`Kitchen-Pro · ${kitchenName}`, msg, `expiry-${item.id}`);
      updated[item.id] = now;
      changed = true;
    }
    if (changed) setNotified(updated);
  };

  check();
  const id = setInterval(check, 30 * 60 * 1000);
  return () => clearInterval(id);
}
