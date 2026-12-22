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
  type PresupuestoItem,
} from "@/lib/computo/calc";
import { downloadBlob, slug } from "@/lib/format";
import { responderConsultaCompleta, type RespuestaAsistente } from "@/lib/obra-assistant";
import { blankObra, newId, upsertObra, type AppState, type Obra } from "@/lib/obras-store";
import { DEFAULT_PDF_SECCIONES, pdfComputo } from "@/lib/pdf";
import {
  CATEGORIAS_UOCRA,
  JORNADA_HORAS,
  preciosSugeridos,
  valorHora,
  type ZonaSalarial,
} from "@/lib/referencias";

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
 * Devuelve una copia de `CalcSettings` rellenando precios de materiales y valor hora
 * oficial/ayudante vacíos con las referencias vigentes (UOCRA + precios de referencia),
 * sin sobrescribir jamás los valores propios cargados por el usuario.
 */
export function settingsConReferencias(
  settings: CalcSettings,
  zona: ZonaSalarial = "A",
): CalcSettings {
  const catOf = CATEGORIAS_UOCRA.find((c) => c.clave === "oficial");
  const catAy = CATEGORIAS_UOCRA.find((c) => c.clave === "ayudante");
  const uocraOf = catOf ? (valorHora(catOf, zona, false) ?? 0) : 0;
  const uocraAy = catAy ? (valorHora(catAy, zona, false) ?? 0) : 0;
  const sugeridos = preciosSugeridos(settings, { soloVacios: true });

  return {
    ...settings,
    valorHoraOficial: settings.valorHoraOficial > 0 ? settings.valorHoraOficial : uocraOf,
    valorHoraAyudante: settings.valorHoraAyudante > 0 ? settings.valorHoraAyudante : uocraAy,
    precios: { ...sugeridos, ...settings.precios },
  };
}

/**
 * Completa los costos faltantes (en $0) de los ítems de un presupuesto usando
 * la escala UOCRA vigente y los precios de referencia, manteniendo intacto lo ya editado.
 */
export function completarCostosEstimadosItems(
  items: PresupuestoItem[],
  settings: CalcSettings,
  zona: ZonaSalarial = "A",
): { items: PresupuestoItem[]; actualizados: number } {
  const eff = settingsConReferencias(settings, zona);
  const catOf = CATEGORIAS_UOCRA.find((c) => c.clave === "oficial");
  const catAy = CATEGORIAS_UOCRA.find((c) => c.clave === "ayudante");
  const hOf = eff.valorHoraOficial > 0 ? eff.valorHoraOficial : (catOf ? (valorHora(catOf, zona, false) ?? 0) : 0);
  const hAy = eff.valorHoraAyudante > 0 ? eff.valorHoraAyudante : (catAy ? (valorHora(catAy, zona, false) ?? 0) : 0);

  let actualizados = 0;
  const next = items.map((it) => {
    let changed = false;
    let costoManoObra = it.costoManoObra;
    let costoMateriales = it.costoMateriales;

    if (costoManoObra <= 0 && (it.horasOficial > 0 || it.horasAyudante > 0)) {
      const estMo = Math.round(it.horasOficial * hOf + it.horasAyudante * hAy);
      if (estMo > 0) {
        costoManoObra = estMo;
        changed = true;
      }
    }

    if (costoMateriales <= 0 && it.cantidad > 0 && it.unidad !== "gl") {
      const estMat = buildPresupuestoItemsFromCalc(
        calcAll({ [it.id]: it.cantidad }, eff),
        eff,
      )[0]?.costoMateriales;
      if (typeof estMat === "number" && estMat > 0) {
        costoMateriales = Math.round(estMat);
        changed = true;
      }
    }

    if (changed) actualizados += 1;
    return changed ? { ...it, costoManoObra, costoMateriales } : it;
  });

  return { items: next, actualizados };
}

/**
 * Convierte un audio transcripto o texto libre en uno o más ítems editables de presupuesto.
 * - Si el texto coincide con tareas del catálogo, calcula cantidades, materiales y MO UOCRA.
 * - Si es un ítem libre (ej. "limpieza de terreno y retiro de escombros"), igualmente lo crea
 *   como ítem editable con unidad `gl` para que el usuario solo complete el precio.
 */
export function construirItemsPresupuestoDesdeTexto(
  texto: string,
  state: AppState,
): PresupuestoItem[] {
  const limpio = texto.trim();
  if (!limpio) return [];

  const effSettings = settingsConReferencias(state.settings);
  const res = responderConsultaCompleta(limpio, state);

  if (res && Object.keys(res.patch).length > 0) {
    const results = calcAll(res.patch, effSettings);
    if (results.length > 0) {
      const rawItems = buildPresupuestoItemsFromCalc(results, effSettings);
      return rawItems.map((it) => ({
        ...it,
        id: newId(),
        descripcion:
          res.resumenMedidas && !it.descripcion.includes("(")
            ? `${it.descripcion} (${res.resumenMedidas})`
            : it.descripcion,
        costoMateriales: Math.round(it.costoMateriales),
        costoManoObra: Math.round(it.costoManoObra),
        incluido: true,
      }));
    }
  }

  // Fallback libre: permite dictar cualquier ítem fuera de catálogo (ej. flete, limpieza, permisos)
  const sinMuletillas = limpio
    .replace(/^(agreg[aá]|sum[aá]|pon[eé]|inclu[ií]|cargar|añad[ií])\s+(un\s+|una\s+|al\s+presupuesto\s+)?/i, "")
    .trim();
  const descripcion = sinMuletillas
    ? sinMuletillas.charAt(0).toUpperCase() + sinMuletillas.slice(1)
    : limpio;

  return [
    {
      id: newId(),
      descripcion,
      unidad: "gl",
      cantidad: 1,
      horasOficial: 0,
      horasAyudante: 0,
      costoMateriales: 0,
      costoManoObra: 0,
      incluido: true,
    },
  ];
}

export interface AgregarItemsAPresupuestoParams {
  items: PresupuestoItem[];
  obras: Obra[];
  settings: CalcSettings;
  obraDestinoId: string;
  alcance?: AlcancePresupuesto;
  reemplazar?: boolean;
  nombreNuevaObra?: string;
}

/**
 * Persiste ítems acumulados (multi-audio) en el presupuesto de una obra nueva o existente.
 */
export function agregarItemsAPresupuestoObra({
  items,
  obras,
  obraDestinoId,
  alcance = "completo",
  reemplazar = false,
  nombreNuevaObra,
}: AgregarItemsAPresupuestoParams): { obra: Obra; totalItems: number; precioFinal: number } {
  const existente = obras.find((o) => o.id === obraDestinoId);
  const obraBase =
    existente ??
    blankObra({
      nombre:
        nombreNuevaObra?.trim() ||
        items[0]?.descripcion.slice(0, 60) ||
        "Presupuesto dictado por voz",
    });

  let baseConfig: PresupuestoConfig = DEFAULT_PRESUPUESTO_CONFIG;
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(`ar_presupuesto_${obraBase.id}`);
      if (raw) baseConfig = { ...DEFAULT_PRESUPUESTO_CONFIG, ...JSON.parse(raw) };
    } catch {
      /* ignorar */
    }
  }

  const nextItems = reemplazar ? items : [...baseConfig.items, ...items];
  const nextConfig: PresupuestoConfig = {
    ...baseConfig,
    alcance,
    items: nextItems,
    copiadoEn: new Date().toISOString(),
  };

  const resumen = calcPresupuesto(nextConfig, obraBase.superficie || 0);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(`ar_presupuesto_${obraBase.id}`, JSON.stringify(nextConfig));
    } catch {
      /* cuota local */
    }
  }

  const obraActualizada: Obra = {
    ...obraBase,
    presupuesto:
      resumen.precioFinal > 0 ? Math.round(resumen.precioFinal) : obraBase.presupuesto,
  };
  upsertObra(obraActualizada);

  return {
    obra: obraActualizada,
    totalItems: nextItems.length,
    precioFinal: resumen.precioFinal,
  };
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

  const effSettings = settingsConReferencias(settings);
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

    const items = buildPresupuestoItemsFromCalc(calcAll(obra.cantidades, effSettings), effSettings).map(
      (it) => ({
        ...it,
        costoMateriales: Math.round(it.costoMateriales),
        costoManoObra: Math.round(it.costoManoObra),
      }),
    );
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
