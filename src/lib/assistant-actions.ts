import {
  buildPresupuestoItemsFromCalc,
  calcAll,
  calcDuracion,
  calcPresupuesto,
  consolidate,
  CUADRILLAS_KEY,
  DEFAULT_PRESUPUESTO_CONFIG,
  laborByRubro,
  totals,
  type AlcancePresupuesto,
  type CalcSettings,
  type PresupuestoConfig,
} from "@/lib/computo/calc";
import { downloadBlob, slug } from "@/lib/format";
import type { RespuestaAsistente } from "@/lib/obra-assistant";
import { blankObra, upsertObra, type Obra } from "@/lib/obras-store";
import { DEFAULT_PDF_SECCIONES, pdfComputo } from "@/lib/pdf";
import { JORNADA_HORAS } from "@/lib/referencias";

export type ModoCreacionAsistente = "computo" | "presupuesto" | "ambos";

export interface EjecutarAccionAsistenteParams {
  respuesta: RespuestaAsistente;
  obras: Obra[];
  settings: CalcSettings;
  obraDestinoId: string;
  modo: ModoCreacionAsistente;
  alcance?: AlcancePresupuesto;
  generarPdf?: boolean;
}

export interface ResultadoAccionAsistente {
  obra: Obra;
  tabDestino: "pedido" | "presupuesto";
  pdfGenerado: boolean;
}

/**
 * Crea o actualiza una obra con el cómputo del asistente, opcionalmente arma
 * el presupuesto detallado en `ar_presupuesto_<id>` y descarga el PDF.
 */
export async function ejecutarAccionAsistente({
  respuesta,
  obras,
  settings,
  obraDestinoId,
  modo,
  alcance = "completo",
  generarPdf = false,
}: EjecutarAccionAsistenteParams): Promise<ResultadoAccionAsistente> {
  const existente = obras.find((o) => o.id === obraDestinoId);
  let obra: Obra;

  if (existente) {
    const sumadas = { ...existente.cantidades };
    for (const [k, v] of Object.entries(respuesta.patch)) {
      if (typeof v === "number" && v > 0) {
        sumadas[k] = (sumadas[k] ?? 0) + v;
      }
    }
    obra = { ...existente, cantidades: sumadas };
  } else {
    obra = blankObra({
      nombre: `${respuesta.titulo} (${respuesta.resumenMedidas})`,
      presupuesto: respuesta.presupuesto?.precioClienteCompletoArs ?? 0,
      cantidades: { ...respuesta.patch },
    });
  }

  const results = calcAll(obra.cantidades, settings);
  const pedido = consolidate(results, settings);
  const labor = laborByRubro(results, settings);
  const tot = totals(results, settings, obra.lineasSueltas ?? []);
  const cuadrillas = Math.max(1, Math.round(obra.cantidades[CUADRILLAS_KEY] ?? 1));
  const duracion = calcDuracion(tot.horasOficial, tot.horasAyudante, cuadrillas, JORNADA_HORAS);

  let presupuestoConfig: PresupuestoConfig | undefined;
  let presupuestoResumen = calcPresupuesto(DEFAULT_PRESUPUESTO_CONFIG, obra.superficie || 0);

  if (modo === "presupuesto" || modo === "ambos") {
    let baseConfig = DEFAULT_PRESUPUESTO_CONFIG;
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(`ar_presupuesto_${obra.id}`);
        if (raw) baseConfig = { ...DEFAULT_PRESUPUESTO_CONFIG, ...JSON.parse(raw) };
      } catch {
        /* ignorar */
      }
    }

    const items = buildPresupuestoItemsFromCalc(results, settings);
    presupuestoConfig = {
      ...baseConfig,
      alcance,
      items,
      costoSueltas: tot.costoSueltas,
      copiadoEn: new Date().toISOString(),
    };
    presupuestoResumen = calcPresupuesto(presupuestoConfig, obra.superficie || 0);

    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(`ar_presupuesto_${obra.id}`, JSON.stringify(presupuestoConfig));
      } catch {
        /* cuota local */
      }
    }

    if (presupuestoResumen.precioFinal > 0) {
      obra = { ...obra, presupuesto: Math.round(presupuestoResumen.precioFinal) };
    }
  }

  upsertObra(obra);

  let pdfGenerado = false;
  if (generarPdf) {
    const incluyePresup = modo === "presupuesto" || modo === "ambos";
    const blob = await pdfComputo({
      obra,
      results,
      pedido,
      labor,
      tot,
      duracion,
      ...(presupuestoConfig && presupuestoConfig.items.length > 0
        ? { presupuesto: { config: presupuestoConfig, resumen: presupuestoResumen } }
        : {}),
      secciones: {
        ...DEFAULT_PDF_SECCIONES,
        tareas: true,
        materiales: modo === "computo" || modo === "ambos",
        manoObra: true,
        totales: true,
        presupuesto: incluyePresup,
      },
    });
    const sufijo = incluyePresup ? "-presupuesto" : "-materiales";
    downloadBlob(blob, `${slug(obra.nombre)}${sufijo}.pdf`);
    pdfGenerado = true;
  }

  return {
    obra,
    tabDestino: modo === "presupuesto" ? "presupuesto" : "pedido",
    pdfGenerado,
  };
}
