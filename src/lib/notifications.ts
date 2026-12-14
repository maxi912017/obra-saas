import { hoyFecha } from "./finanzas";
import type { Obra } from "./obras-store";

const NOTIF_LOG_KEY = "arconstructora:notif_sent:v1";
const NOTIF_ASKED_KEY = "arconstructora:notif_asked:v1";
const scheduledTimers = new Map<string, number>();

export async function registerNotificationWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register("/sw.js");
  } catch {
    return null;
  }
}

export async function initAutoNotifications(): Promise<NotificationPermission | "unsupported"> {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  await registerNotificationWorker();
  if (Notification.permission !== "default") return Notification.permission;
  if (localStorage.getItem(NOTIF_ASKED_KEY)) return Notification.permission;

  try {
    localStorage.setItem(NOTIF_ASKED_KEY, "1");
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  await registerNotificationWorker();
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  const res = await Notification.requestPermission();
  return res === "granted";
}

export async function showSystemNotification(title: string, body: string, tag?: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const reg = await registerNotificationWorker();
  const options: NotificationOptions = {
    body,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    ...(tag ? { tag } : {}),
  };

  if (reg && typeof reg.showNotification === "function") {
    await reg.showNotification(title, options);
  } else {
    new Notification(title, options);
  }
}

export function programarNotificacionLocal(opts: {
  id: string;
  titulo: string;
  cuerpo: string;
  fecha: string;
  hora?: string;
}) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const hora = opts.hora && /^\d{2}:\d{2}$/.test(opts.hora) ? opts.hora : "09:00";
  const targetMs = new Date(`${opts.fecha}T${hora}:00`).getTime();
  if (!Number.isFinite(targetMs)) return;

  const delayMs = targetMs - Date.now();
  if (delayMs <= 0 || delayMs > 24 * 60 * 60 * 1000) return;

  const prev = scheduledTimers.get(opts.id);
  if (prev) window.clearTimeout(prev);

  const timer = window.setTimeout(() => {
    void showSystemNotification(opts.titulo, opts.cuerpo, opts.id);
    scheduledTimers.delete(opts.id);
  }, delayMs);
  scheduledTimers.set(opts.id, timer);
}

export function dispararNotificacionesDelDia(obras: Obra[]) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const hoy = hoyFecha();
  let sent: Record<string, string> = {};
  try {
    sent = JSON.parse(localStorage.getItem(NOTIF_LOG_KEY) ?? "{}") as Record<string, string>;
  } catch {
    sent = {};
  }

  let changed = false;
  for (const o of obras) {
    for (const r of o.recordatorios) {
      if (r.hecho || !r.fecha) continue;
      if (r.fecha === hoy && sent[r.id] !== hoy) {
        if (r.hora) {
          programarNotificacionLocal({
            id: r.id,
            titulo: r.titulo,
            cuerpo: `${o.nombre} · Hoy ${r.hora}`,
            fecha: r.fecha,
            hora: r.hora,
          });
        } else {
          void showSystemNotification(`Recordatorio: ${r.titulo}`, `Obra: ${o.nombre}`, r.id);
        }
        sent[r.id] = hoy;
        changed = true;
      }
    }
  }

  if (changed) {
    try {
      localStorage.setItem(NOTIF_LOG_KEY, JSON.stringify(sent));
    } catch {
      /* ignorar */
    }
  }
}
