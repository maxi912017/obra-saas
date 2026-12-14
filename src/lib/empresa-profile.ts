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
  /** Color de acento (hex) para líneas y encabezados de PDFs — editable en Premium. */
  pdfColorHex?: string;
  /** Altura del logo en el encabezado del PDF (en mm, 8 a 22). */
  pdfLogoHeightMm?: number;
}

export const PDF_COLOR_PRESETS: Array<{ label: string; hex: string }> = [
  { label: "Verde ObraPro", hex: "#4d7c0f" },
  { label: "Esmeralda", hex: "#047857" },
  { label: "Negro ejecutivo", hex: "#18181b" },
  { label: "Azul ingeniería", hex: "#1d4ed8" },
  { label: "Terracota", hex: "#b45309" },
  { label: "Bordó clásico", hex: "#991b1b" },
];

export const DEFAULT_EMPRESA_PROFILE: EmpresaProfile = {
  nombreEmpresa: "Mi Constructora",
  titular: "",
  matricula: "",
  direccion: "",
  telefono: "",
  email: "",
  logoDataUrl: "",
  pdfColorHex: "#4d7c0f",
  pdfLogoHeightMm: 12,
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
