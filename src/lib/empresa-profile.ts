import { useSyncExternalStore } from "react";

export interface EmpresaProfile {
  nombreEmpresa: string;
  titular: string;
  matricula: string;
  direccion: string;
  telefono: string;
  email: string;
  /** Logo propio en dataURL (JPEG/PNG) — se muestra en PDFs para cuentas Premium. */
  logoDataUrl?: string;
}

export const DEFAULT_EMPRESA_PROFILE: EmpresaProfile = {
  nombreEmpresa: "Mi Constructora",
  titular: "",
  matricula: "",
  direccion: "",
  telefono: "",
  email: "",
  logoDataUrl: "",
};

const STORAGE_KEY = "obrasaas:empresa";
const listeners = new Set<() => void>();

function readEmpresa(): EmpresaProfile {
  if (typeof window === "undefined") return DEFAULT_EMPRESA_PROFILE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_EMPRESA_PROFILE;
    return { ...DEFAULT_EMPRESA_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_EMPRESA_PROFILE;
  }
}

let cachedEmpresa: EmpresaProfile = readEmpresa();

export function getEmpresaProfile(): EmpresaProfile {
  return cachedEmpresa;
}

export function saveEmpresaProfile(patch: Partial<EmpresaProfile>): EmpresaProfile {
  cachedEmpresa = { ...cachedEmpresa, ...patch };
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedEmpresa));
    } catch {
      /* cuota local */
    }
  }
  for (const l of listeners) l();
  return cachedEmpresa;
}

export function useEmpresaProfile(): EmpresaProfile {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => cachedEmpresa,
    () => DEFAULT_EMPRESA_PROFILE,
  );
}
