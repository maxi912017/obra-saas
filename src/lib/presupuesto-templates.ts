import {
  buildPresupuestoItemsFromCalc,
  calcAll,
  consolidate,
  laborByRubro,
  parametric,
  totals,
  type CalcSettings,
  type Cantidades,
  type ConsolidatedLine,
  type PresupuestoItem,
  type ResumenRubro,
  type TaskResult,
  type Totales,
} from "@/lib/computo/calc";
import { MATERIALES, TAREAS } from "@/lib/computo/data";
import { fmtNum } from "@/lib/format";
import { settingsConReferencias } from "@/lib/assistant-actions";
import type { ZonaSalarial } from "@/lib/referencias";

export interface PresupuestoTemplate {
  id: string;
  titulo: string;
  subtitulo: string;
  badge: string;
  superficieM2: number;
  cantidades: Cantidades;
}

/** Plantillas base editables inspiradas en obras típicas argentinas (evitan la hoja en blanco). */
export const PRESUPUESTO_TEMPLATES: PresupuestoTemplate[] = [
  {
    id: "vivienda_80",
    titulo: "Vivienda 80 m²",
    subtitulo: "Obra tradicional completa escalada a 80 m²",
    badge: "Popular",
    superficieM2: 80,
    cantidades: parametric(80),
  },
  {
    id: "vivienda_120",
    titulo: "Vivienda 120 m²",
    subtitulo: "Casa familiar de 3 dormitorios escalada a 120 m²",
    badge: "Completa",
    superficieM2: 120,
    cantidades: parametric(120),
  },
  {
    id: "refaccion_bano",
    titulo: "Refacción de Baño",
    subtitulo: "Mampostería, revoques, carpeta hidrófuga, piso y pintura",
    badge: "Rápida",
    superficieM2: 6,
    cantidades: {
      mamp_cer_12_noport: 14,
      azotado_int: 20,
      grueso_int: 20,
      fino_int: 20,
      carpeta_hidrofuga: 6,
      piso_cer_int: 6,
      pintura_latex_int: 20,
    },
  },
  {
    id: "refaccion_cocina",
    titulo: "Refacción de Cocina",
    subtitulo: "Paredes, carpeta de nivelación, revestimiento y pintura",
    badge: "Rápida",
    superficieM2: 12,
    cantidades: {
      mamp_cer_12_noport: 18,
      grueso_int: 24,
      fino_int: 24,
      carpeta_nivelacion: 12,
      piso_cer_int: 12,
      pintura_latex_int: 28,
    },
  },
  {
    id: "ampliacion_30",
    titulo: "Ampliación / Quincho 30 m²",
    subtitulo: "Platea, muros, encadenado, techo de chapa y revoques",
    badge: "30 m²",
    superficieM2: 30,
    cantidades: {
      excavacion_zanjas: 8,
      mamp_cer_18_noport: 42,
      encadenado: 24,
      azotado_ext: 42,
      grueso_ext: 42,
      grueso_int: 42,
      fino_int: 42,
      carpeta_nivelacion: 30,
      chapa_sinusoidal: 34,
      pintura_latex_int: 42,
    },
  },
];

/** Costos por m² de referencia orientativos (editables por el usuario según provincia y corralón). */
export interface CostoM2Referencia {
  sistema: string;
  materialesArs: number;
  manoObraArs: number;
  totalArs: number;
  variacionMesPct: number;
}

const ZONA_MULTIPLIER: Record<ZonaSalarial, number> = {
  A: 1,
  B: 1.11,
  C: 1.38,
  C_AUSTRAL: 1.58,
};

export function getCostoM2Referencia(zona: ZonaSalarial = "A"): CostoM2Referencia[] {
  const mult = ZONA_MULTIPLIER[zona] ?? 1;
  const tradMat = Math.round(780_000 * (1 + (mult - 1) * 0.35));
  const tradMo = Math.round(520_000 * mult);
  const steelMat = Math.round(860_000 * (1 + (mult - 1) * 0.35));
  const steelMo = Math.round(430_000 * mult);
  return [
    {
      sistema: "Tradicional (ladrillo + H°A°)",
      materialesArs: tradMat,
      manoObraArs: tradMo,
      totalArs: tradMat + tradMo,
      variacionMesPct: 2.8,
    },
    {
      sistema: "Steel Framing",
      materialesArs: steelMat,
      manoObraArs: steelMo,
      totalArs: steelMat + steelMo,
      variacionMesPct: 2.4,
    },
  ];
}

export interface ComputoAutomaticoResult {
  cantidades: Cantidades;
  results: TaskResult[];
  pedido: ConsolidatedLine[];
  labor: ResumenRubro[];
  tot: Totales;
  resumenCorto: string;
  totalInsumos: number;
}

const TASK_BY_ID = new Map(TAREAS.map((t) => [t.id, t]));

/**
 * Sincroniza automáticamente el cómputo de materiales a partir de los ítems de un presupuesto.
 * Empareja cada ítem por ID de catálogo o coincidencia de descripción contra las tareas técnicas.
 */
export function calcularComputoDesdePresupuesto(
  items: PresupuestoItem[],
  baseCantidades: Cantidades,
  settings: CalcSettings,
  zona: ZonaSalarial = "A",
): ComputoAutomaticoResult {
  const effSettings = settingsConReferencias(settings, zona);
  const nextCantidades: Cantidades = { ...baseCantidades };

  for (const it of items) {
    if (!it.incluido || it.cantidad <= 0) continue;
    if (TASK_BY_ID.has(it.id)) {
      nextCantidades[it.id] = it.cantidad;
      continue;
    }
    const descNorm = it.descripcion.trim().toLowerCase();
    if (!descNorm) continue;
    const matched = TAREAS.find(
      (t) =>
        t.nombre.toLowerCase() === descNorm ||
        descNorm.includes(t.nombre.toLowerCase()) ||
        t.nombre.toLowerCase().includes(descNorm),
    );
    if (matched) {
      nextCantidades[matched.id] = it.cantidad;
    }
  }

  const results = calcAll(nextCantidades, effSettings);
  const pedido = consolidate(results, effSettings);
  const labor = laborByRubro(results, effSettings);
  const tot = totals(results, effSettings, []);

  const top3 = pedido
    .slice(0, 3)
    .map((l) => `${fmtNum(l.comercial.cantidad, 1)} ${l.comercial.unidad} de ${MATERIALES[l.key].nombre.toLowerCase()}`);

  const resumenCorto =
    pedido.length === 0
      ? "Sin insumos físicos de catálogo todavía."
      : `${top3.join(" · ")}${pedido.length > 3 ? ` (+${pedido.length - 3} insumos más)` : ""}`;

  return {
    cantidades: nextCantidades,
    results,
    pedido,
    labor,
    tot,
    resumenCorto,
    totalInsumos: pedido.length,
  };
}

/** Construye los ítems de presupuesto iniciales para una plantilla base elegida. */
export function buildItemsFromTemplate(
  template: PresupuestoTemplate,
  settings: CalcSettings,
  zona: ZonaSalarial = "A",
): { items: PresupuestoItem[]; computo: ComputoAutomaticoResult } {
  const effSettings = settingsConReferencias(settings, zona);
  const results = calcAll(template.cantidades, effSettings);
  const items = buildPresupuestoItemsFromCalc(results, effSettings);
  const pedido = consolidate(results, effSettings);
  const labor = laborByRubro(results, effSettings);
  const tot = totals(results, effSettings, []);
  const top3 = pedido
    .slice(0, 3)
    .map((l) => `${fmtNum(l.comercial.cantidad, 1)} ${l.comercial.unidad} de ${MATERIALES[l.key].nombre.toLowerCase()}`);

  return {
    items,
    computo: {
      cantidades: { ...template.cantidades },
      results,
      pedido,
      labor,
      tot,
      resumenCorto:
        pedido.length > 0
          ? `${top3.join(" · ")}${pedido.length > 3 ? ` (+${pedido.length - 3} más)` : ""}`
          : "",
      totalInsumos: pedido.length,
    },
  };
}
