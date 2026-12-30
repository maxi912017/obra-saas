import { useSyncExternalStore } from "react";

export const SOPORTE_WHATSAPP_NUMERO = "5492664484918";
const LOG_STORAGE_KEY = "arconstructora:error_log:v1";
const MAX_ENTRIES = 50;

export interface ErrorLogEntry {
  id: string;
  at: string;
  origen: string;
  ruta: string;
  mensaje: string;
  detalle?: string;
}

let entries: ErrorLogEntry[] = [];
let loaded = false;
let initialized = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function loadFromStorage() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(LOG_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      entries = parsed.slice(0, MAX_ENTRIES);
    }
  } catch {
    entries = [];
  }
}

function saveToStorage() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    /* almacenamiento lleno o bloqueado */
  }
}

function formatError(err: unknown): { mensaje: string; detalle?: string } {
  if (err instanceof Error) {
    return {
      mensaje: err.message || err.name || "Error desconocido",
      ...(err.stack ? { detalle: err.stack.split("\n").slice(0, 4).join("\n").slice(0, 400) } : {}),
    };
  }
  if (typeof err === "string") {
    return { mensaje: err.slice(0, 400) };
  }
  try {
    return { mensaje: JSON.stringify(err).slice(0, 400) };
  } catch {
    return { mensaje: String(err).slice(0, 400) };
  }
}

export function logAppError(origen: string, err: unknown) {
  loadFromStorage();
  const { mensaje, detalle } = formatError(err);
  const ruta = typeof window !== "undefined" ? window.location.pathname : "";
  const prev = entries[0];
  if (prev && prev.mensaje === mensaje && prev.origen === origen) {
    const diffMs = Date.now() - new Date(prev.at).getTime();
    if (diffMs < 3000) return;
  }

  const nextEntry: ErrorLogEntry = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    at: new Date().toISOString(),
    origen,
    ruta,
    mensaje: mensaje.slice(0, 400),
    ...(detalle ? { detalle } : {}),
  };

  entries = [nextEntry, ...entries].slice(0, MAX_ENTRIES);
  saveToStorage();
  emit();
}

export function clearErrorLog() {
  entries = [];
  saveToStorage();
  emit();
}

export function getErrorLog(): ErrorLogEntry[] {
  loadFromStorage();
  return entries;
}

const EMPTY_ERROR_LOG: ErrorLogEntry[] = [];

export function useErrorLog(): ErrorLogEntry[] {
  return useSyncExternalStore(
    (l) => {
      loadFromStorage();
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => entries,
    () => EMPTY_ERROR_LOG,
  );
}

export function initErrorLog() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  loadFromStorage();

  window.addEventListener("error", (ev) => {
    logAppError("runtime", ev.error ?? ev.message ?? "Error de ejecución");
  });

  window.addEventListener("unhandledrejection", (ev) => {
    logAppError("promesa", ev.reason ?? "Promesa rechazada sin capturar");
  });

  const originalConsoleError = console.error.bind(console);
  let recording = false;
  console.error = (...args: unknown[]) => {
    if (!recording) {
      recording = true;
      try {
        const errArg = args.find((a) => a instanceof Error) ?? args.map((a) => (typeof a === "string" ? a : "")).filter(Boolean).join(" ");
        if (errArg) logAppError("consola", errArg);
      } finally {
        recording = false;
      }
    }
    originalConsoleError(...args);
  };
}

export function buildWhatsAppErrorUrl(opts: {
  userEmail?: string | null;
  notaUsuario?: string;
}): string {
  const logs = getErrorLog().slice(0, 8);
  const fecha = new Date().toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
  const ruta = typeof window !== "undefined" ? window.location.pathname : "-";
  const dispositivo =
    typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 90) : "desconocido";

  const lineas = [
    `*ObraPro — Reporte de errores*`,
    `Fecha: ${fecha}`,
    `Usuario: ${opts.userEmail || "sin sesión"}`,
    `Ruta: ${ruta}`,
    `Equipo: ${dispositivo}`,
  ];

  if (opts.notaUsuario?.trim()) {
    lineas.push(`Nota: ${opts.notaUsuario.trim().slice(0, 250)}`);
  }

  if (logs.length === 0) {
    lineas.push("", "No hay errores registrados automáticamente en este equipo.");
  } else {
    lineas.push("", `Últimos ${logs.length} errores:`);
    for (const item of logs) {
      const hora = new Date(item.at).toLocaleString("es-AR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
      lineas.push(`• [${hora}] (${item.origen} · ${item.ruta || "/"}) ${item.mensaje.slice(0, 140)}`);
    }
  }

  const texto = lineas.join("\n").slice(0, 1800);
  return `https://wa.me/${SOPORTE_WHATSAPP_NUMERO}?text=${encodeURIComponent(texto)}`;
}
