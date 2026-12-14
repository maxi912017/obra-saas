import { useEffect, useState } from "react";
import { useCloudStatus } from "./cloud-sync";
import { useEmpresaProfile } from "./empresa-profile";

export function saludoParaHora(h: number): "Buen día" | "Buenas tardes" | "Buenas noches" {
  if (h < 6) return "Buenas noches";
  if (h < 12) return "Buen día";
  if (h < 20) return "Buenas tardes";
  return "Buenas noches";
}

export function extractFirstName(raw?: string | null): string {
  const clean = (raw ?? "").trim();
  if (!clean) return "";
  // Evitar devolver correos crudos o strings sin sentido
  if (clean.includes("@")) return "";
  const first = clean.split(/\s+/)[0] ?? "";
  return first.length >= 2 ? first : "";
}

export function saludoCompleto(h: number, nombre?: string): string {
  const base = saludoParaHora(h);
  const first = extractFirstName(nombre);
  return first ? `${base}, ${first}` : base;
}

export function useSaludo(): string {
  const cloud = useCloudStatus();
  const empresa = useEmpresaProfile();
  const nombre =
    extractFirstName(empresa.titular) ||
    extractFirstName(cloud.profile?.nombre) ||
    "";

  const [hora, setHora] = useState(9);
  useEffect(() => {
    setHora(new Date().getHours());
  }, []);
  return saludoCompleto(hora, nombre);
}
