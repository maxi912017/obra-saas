import { useEffect, useState } from "react";

/** Nombre con el que la app saluda al profesional. */
export const NOMBRE_SALUDO = "Alexis";

export function saludoParaHora(h: number): "Buen día" | "Buenas tardes" | "Buenas noches" {
  if (h < 6) return "Buenas noches";
  if (h < 12) return "Buen día";
  if (h < 20) return "Buenas tardes";
  return "Buenas noches";
}

export function saludoCompleto(h: number): string {
  return `${saludoParaHora(h)}, ${NOMBRE_SALUDO}`;
}

// El servidor renderiza sin conocer la hora local del visitante, así que se arranca con la
// mañana fija y se corrige al montar; si cada lado calculara su propia hora, hidrataría distinto.
const SALUDO_INICIAL = saludoCompleto(9);

export function useSaludo(): string {
  const [saludo, setSaludo] = useState(SALUDO_INICIAL);
  useEffect(() => {
    setSaludo(saludoCompleto(new Date().getHours()));
  }, []);
  return saludo;
}
