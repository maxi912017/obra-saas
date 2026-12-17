import {
  calcAll,
  consolidate,
  type CalcSettings,
  type Cantidades,
  type ConsolidatedLine,
} from "@/lib/computo/calc";
import { DOSAJES_HORMIGON, MATERIALES } from "@/lib/computo/data";
import { fmtMoney, fmtNum } from "@/lib/format";
import { hoyFecha, obrasEnRiesgo, pendientes, proximosVencimientos, resumenCartera } from "@/lib/finanzas";
import type { AppState } from "@/lib/obras-store";
import { CATEGORIAS_UOCRA, EDICION_REFERENCIAS, precioComercial, referenciaDe, valorDia, valorHora } from "@/lib/referencias";

/** Formatea cantidades con redondeo real de corralón, singular/plural y unidades sin ambigüedad. */
export function formatCompraCorralon(item: ConsolidatedLine): string {
  const { key, base, comercial } = item;
  const qty = comercial.cantidad;
  const unit = comercial.unidad;

  if (key === "arena_gruesa" || key === "arena_fina" || key === "piedra") {
    const bolsones500 = Math.max(1, Math.ceil(base / 500));
    const totalKg = bolsones500 * 500;
    if (bolsones500 % 2 === 0) {
      const ton = bolsones500 / 2;
      return ton === 1 ? "1 bolsón 1.000 kg (1 t)" : `${ton} bolsones 1.000 kg (${ton} t)`;
    }
    return bolsones500 === 1
      ? "1 bolsón 500 kg"
      : `${bolsones500} bolsones 500 kg (${fmtNum(totalKg / 1000, 1)} t)`;
  }

  if (key === "clavos") {
    const bolsas = Math.max(1, Math.ceil(base));
    return bolsas === 1 ? "1 bolsa 1 kg" : `${bolsas} bolsas 1 kg`;
  }

  if (key === "alambre" || key === "alambre_recocido") {
    const medioKg = Math.max(1, Math.ceil(base * 2));
    const kg = medioKg / 2;
    return `${fmtNum(kg, kg % 1 === 0 ? 0 : 1)} kg`;
  }

  if (key === "hidrofugo") {
    return `${Math.max(1, Math.ceil(base))} kg`;
  }

  if (unit === "u") {
    return `${Math.ceil(qty)} u`;
  }

  if (key === "tablas" || unit === "p²") {
    const m2 = Math.ceil(base * 10) / 10;
    return `${fmtNum(m2, m2 % 1 === 0 ? 0 : 1)} m²`;
  }

  if (unit === "ml") {
    return `${fmtNum(Math.ceil(qty * 10) / 10, qty % 1 === 0 ? 0 : 1)} metros lineales`;
  }

  if (unit.startsWith("bolsas ")) {
    const rest = unit.slice("bolsas ".length);
    const n = Math.ceil(qty);
    return `${n} ${n === 1 ? "bolsa" : "bolsas"} ${rest}`;
  }
  if (unit.startsWith("barras ")) {
    const rest = unit.slice("barras ".length);
    const n = Math.ceil(qty);
    return `${n} ${n === 1 ? "barra" : "barras"} ${rest}`;
  }
  if (unit === "paneles") {
    const n = Math.ceil(qty);
    return `${n} ${n === 1 ? "panel" : "paneles"}`;
  }

  const rounded = Math.ceil(qty * 10) / 10;
  return `${fmtNum(rounded, rounded % 1 === 0 ? 0 : 1)} ${unit}`;
}

export interface RecetaMezcla {
  titulo: string;
  proporcion: string;
  indicacion: string;
}

export interface PresupuestoEstimado {
  materialesArs: number;
  manoObraArs: number;
  costoDirectoArs: number;
  precioClienteCompletoArs: number;
  precioClienteSoloMoArs: number;
  usoReferencias: boolean;
}

export interface RespuestaAsistente {
  kind?: "calculo" | "operativo" | "tecnico" | "ia";
  pregunta: string;
  titulo: string;
  resumenMedidas: string;
  textoRespuesta?: string;
  bullets?: string[];
  patch: Cantidades;
  pedido: ConsolidatedLine[];
  recetas: RecetaMezcla[];
  horasOficial: number;
  horasAyudante: number;
  presupuesto?: PresupuestoEstimado;
  iaRespuesta?: string;
  /** El usuario pidió por voz/texto crear el listado de materiales y/o el presupuesto. */
  intencion?: IntencionCreacion;
  alcancePresupuesto?: "completo" | "solo_mano_obra";
  pdfSolicitado?: boolean;
  aviso?: string;
}

function norm(txt: string): string {
  return txt
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Convierte números hablados habituales en dictado por voz ("ocho por dos sesenta", "seis por diez"). */
function replaceSpokenNumbers(s: string): string {
  const words: Record<string, string> = {
    un: "1",
    uno: "1",
    una: "1",
    dos: "2",
    tres: "3",
    cuatro: "4",
    cinco: "5",
    seis: "6",
    siete: "7",
    ocho: "8",
    nueve: "9",
    diez: "10",
    once: "11",
    doce: "12",
    quince: "15",
    veinte: "20",
    treinta: "30",
    cuarenta: "40",
    cincuenta: "50",
    sesenta: "60",
    setenta: "70",
    ochenta: "80",
    noventa: "90",
    cien: "100",
    trece: "13",
    catorce: "14",
    dieciseis: "16",
    veinticinco: "25",
  };
  let out = s.replace(
    /\b(\d+|un|uno|dos|tres|cuatro)\s+(?:con|coma|punto)\s+(\d+|diez|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)\b/g,
    (_m, a: string, b: string) => `${words[a] ?? a}.${words[b] ?? b}`,
  );
  out = out.replace(
    /\b(uno|dos|tres|cuatro)\s+(veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)\b/g,
    (_m, a: string, b: string) => `${words[a] ?? a}.${words[b] ?? b}`,
  );
  out = out.replace(
    /\b(veinticinco|dieciseis|trece|catorce|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien)\b/g,
    (w) => words[w] ?? w,
  );
  return out;
}

/** Normaliza el texto hablado/escrito: números en palabras, comas decimales, "2 m y medio", "2 m con 50". */
function normalizarMedidas(raw: string): string {
  let s = replaceSpokenNumbers(norm(raw)).replace(/(\d),(\d)/g, "$1.$2");
  const N = "(\\d+(?:\\.\\d+)?)";
  const U = "(?:\\s*(?:m|mts?|metros?)\\b)?";
  s = s.replace(new RegExp(`${N}${U}\\s+y\\s+tres\\s+cuartos\\b`, "g"), (_m, n: string) =>
    String(Number(n) + 0.75),
  );
  s = s.replace(new RegExp(`${N}${U}\\s+y\\s+medio\\b`, "g"), (_m, n: string) =>
    String(Number(n) + 0.5),
  );
  s = s.replace(new RegExp(`${N}${U}\\s+y\\s+cuarto\\b`, "g"), (_m, n: string) =>
    String(Number(n) + 0.25),
  );
  s = s.replace(
    /(\d+(?:\.\d+)?)\s*(?:m|mts?|metros?)\s+con\s+(\d{1,2})\b(?!\s*(?:cm|mm|kg|%|puertas?|ventanas?|aberturas?|columnas?|vigas?|\d))/g,
    (_m, a: string, b: string) => `${a}.${b}`,
  );
  return s.replace(/,/g, ".");
}

function extractDimensions(
  raw: string,
): { l: number; h: number; isArea: boolean; isLinear: boolean } | null {
  const s = normalizarMedidas(raw);
  const N = "(\\d+(?:\\.\\d+)?)";
  const U = "(?:\\s*(?:m|mts?|metros?)\\b)?";
  const LARGO = "(?:largo|longitud|frente|extension)";
  const ALTO = "(?:alto|altura|ancho|profundidad|fondo)";
  const despues = (lab: string) => s.match(new RegExp(`\\b${lab}\\s*(?:de|es|:|=)?\\s*${N}`));
  const antes = (lab: string) =>
    s.match(new RegExp(`${N}${U}\\s*(?:de\\s+|en\\s+)?${lab}\\b`));
  const lg = despues(LARGO) ?? antes(LARGO);
  const al = despues(ALTO) ?? antes(ALTO);
  if (lg && al) {
    const l = Number(lg[1]);
    const h = Number(al[1]);
    if (l > 0 && h > 0) return { l, h, isArea: false, isLinear: false };
  }
  const prod = s.match(
    new RegExp(
      `(?<![\\d.])(?<!\\d\\s*(?:x|×)\\s*)${N}${U}\\s*(?:de\\s+(?:largo|ancho|alto|altura|longitud|frente|fondo)\\s*)?(?:x|×|\\*|por)\\s*${N}(?![\\d.])(?!\\s*(?:x|×)\\s*\\d)`,
    ),
  );
  if (prod) {
    const l = Number(prod[1]);
    const h = Number(prod[2]);
    if (l > 0 && h > 0) return { l, h, isArea: false, isLinear: false };
  }
  const area = s.match(/(\d+(?:\.\d+)?)\s*(?:m2|m²|metros?\s+cuadrados?)\b/);
  if (area) {
    const a = Number(area[1]);
    if (a > 0) return { l: a, h: 1, isArea: true, isLinear: false };
  }
  const lin = s.match(/(\d+(?:\.\d+)?)\s*(?:ml|mts?|metros?(?:\s+lineales)?|m)\b/);
  if (lin) {
    const l = Number(lin[1]);
    if (l > 0) return { l, h: 1, isArea: false, isLinear: true };
  }
  return null;
}

function extractOpeningsDiscount(raw: string): number {
  const s = replaceSpokenNumbers(norm(raw));
  let desc = 0;
  const puerta = s.match(/(\d+)?\s*puertas?/);
  if (puerta) {
    const n = puerta[1] ? Number(puerta[1]) : 1;
    if (Number.isFinite(n) && n > 0 && n <= 20) desc += n * 1.6;
  }
  const ventana = s.match(/(\d+)?\s*ventanas?/);
  if (ventana) {
    const n = ventana[1] ? Number(ventana[1]) : 1;
    if (Number.isFinite(n) && n > 0 && n <= 20) desc += n * 1.65;
  }
  return desc;
}

function getRatesWithFallback(settings: CalcSettings): {
  oficialH: number;
  ayudanteH: number;
  usoRefMo: boolean;
} {
  const catOf = CATEGORIAS_UOCRA.find((c) => c.clave === "oficial");
  const catAy = CATEGORIAS_UOCRA.find((c) => c.clave === "ayudante");
  const refOf = (catOf && valorHora(catOf, "A", false)) || 5000;
  const refAy = (catAy && valorHora(catAy, "A", false)) || 4200;
  const oficialH = settings.valorHoraOficial > 0 ? settings.valorHoraOficial : refOf;
  const ayudanteH = settings.valorHoraAyudante > 0 ? settings.valorHoraAyudante : refAy;
  return {
    oficialH,
    ayudanteH,
    usoRefMo: settings.valorHoraOficial <= 0 || settings.valorHoraAyudante <= 0,
  };
}

export type IntencionCreacion = "computo" | "presupuesto" | "ambos";

const GRUPOS_MATERIAL: { patron: RegExp; claves: RegExp; etiqueta: string }[] = [
  { patron: /\barena\b/, claves: /^arena_/, etiqueta: "arena" },
  { patron: /\bcemento\b/, claves: /^cemento$/, etiqueta: "cemento" },
  { patron: /\bcal\b/, claves: /^cal_/, etiqueta: "cal" },
  { patron: /\bladrillos?\b/, claves: /^ladrillo_/, etiqueta: "ladrillos" },
  { patron: /\bpiedra\b/, claves: /^piedra$/, etiqueta: "piedra" },
  { patron: /\bhierros?\b/, claves: /^hierro_/, etiqueta: "hierro" },
];

/** Detecta si el usuario pidió crear listado/presupuesto/PDF y responde directo a "cuántos kilos de X". */
function extrasAsistente(
  s: string,
  pedido: ConsolidatedLine[],
  resumenMedidas: string,
): Partial<
  Pick<RespuestaAsistente, "intencion" | "alcancePresupuesto" | "pdfSolicitado" | "textoRespuesta">
> {
  const out: Partial<
    Pick<RespuestaAsistente, "intencion" | "alcancePresupuesto" | "pdfSolicitado" | "textoRespuesta">
  > = {};

  const presup = /\bpresupuest/.test(s);
  const listado = /\b(?:listado|lista|computo|planilla)\b/.test(s);
  if (presup && listado) out.intencion = "ambos";
  else if (presup) out.intencion = "presupuesto";
  else if (listado) out.intencion = "computo";

  if (
    /solo\s+(?:la\s+)?mano\s+de\s+obra|(?:unicamente|solamente)\s+(?:la\s+)?mano\s+de\s+obra|mano\s+de\s+obra\s+(?:sola|solamente|nomas)/.test(
      s,
    )
  ) {
    out.alcancePresupuesto = "solo_mano_obra";
  }

  if (/\bsin\s+pdf\b/.test(s)) out.pdfSolicitado = false;
  else if (/\bpdf\b/.test(s)) out.pdfSolicitado = true;

  const pideCantidad =
    /\b(?:cuantos?|cuantas?|cuanto|que\s+cantidad|kilos?|kg|bolsas?|toneladas?|bolsones?)\b/.test(s);
  if (pideCantidad) {
    for (const g of GRUPOS_MATERIAL) {
      if (!g.patron.test(s)) continue;
      const items = pedido.filter((it) => g.claves.test(it.key));
      if (items.length === 0) continue;
      const lineas = items.map(
        (it) =>
          `• ${MATERIALES[it.key].nombre}: ~${fmtNum(Math.ceil(it.base), 0)} ${MATERIALES[it.key].unidad} → comprar ${formatCompraCorralon(it)}`,
      );
      out.textoRespuesta = `Para ${resumenMedidas} necesitás de ${g.etiqueta}:\n${lineas.join("\n")}`;
      break;
    }
  }
  return out;
}

export function estimarPresupuestoRapido(
  pedido: ConsolidatedLine[],
  horasOficial: number,
  horasAyudante: number,
  settings: CalcSettings,
): PresupuestoEstimado {
  let materialesArs = 0;
  let usoRefMat = false;
  for (const item of pedido) {
    const userPrice = settings.precios[item.key] ?? 0;
    if (userPrice > 0) {
      materialesArs += item.comercial.cantidad * userPrice;
    } else {
      const ref = referenciaDe(item.key);
      if (ref) {
        materialesArs +=
          item.comercial.cantidad * precioComercial(item.key, ref.precioUnidadBase, settings);
        usoRefMat = true;
      }
    }
  }
  const { oficialH, ayudanteH, usoRefMo } = getRatesWithFallback(settings);
  const manoObraArs = horasOficial * oficialH + horasAyudante * ayudanteH;
  const costoDirectoArs = materialesArs + manoObraArs;
  // +12% gastos generales + 15% beneficio comercial estándar
  const factorComercial = 1.12 * 1.15;
  return {
    materialesArs: Math.round(materialesArs),
    manoObraArs: Math.round(manoObraArs),
    costoDirectoArs: Math.round(costoDirectoArs),
    precioClienteCompletoArs: Math.round(costoDirectoArs * factorComercial),
    precioClienteSoloMoArs: Math.round(manoObraArs * factorComercial),
    usoReferencias: usoRefMat || usoRefMo,
  };
}

/** Interpreta un pedido de cálculo o presupuesto de tarea usando los coeficientes locales verificados. */
export function responderConsultaObra(
  pregunta: string,
  settings: CalcSettings,
): RespuestaAsistente | null {
  const clean = pregunta.trim();
  if (!clean) return null;
  const s = norm(clean);

  // Evitar confundir consultas administrativas o preguntas técnicas abiertas (para IA) con cálculos de medidas
  if (
    /\bvencimientos?\b|\brecordatorios?\b|\bagenda\b|\bcitas?\b|\bempleados?\b|\bjornal(?:es)?\b|\bsaldo\s+de\s+caja\b/.test(
      s,
    )
  ) {
    return null;
  }

  const esPreguntaAbiertaIa =
    /\bque\s+cuidados?\b|\bcuidados?\s+al\b|\bconsejos?\b|\brecomend|\bpor\s+que\b|\bporque\b|\bcada\s+cuanto\b|\bconviene\b|\bdiferencias?\b|\bfisuras?\b|\bgrietas?\b|\bcalor\b|\bfrio\b|\bheladas?\b|\blluvias?\b|\bverano\b|\binvierno\b|\bfraguad|\bdesencofr|\bcurar\b|\bcurado\b|\btiempo\s+de\b|\bcomo\s+evitar\b|\bque\s+pasa\s+si\b|\berrores?\s+comunes?\b|\bpaso\s+a\s+paso\b|\baditivos?\b/.test(
      s,
    );

  const pideCalculoExplicito =
    /\bcalcul|\bpresupuest|\bcuantos?\s+material|\bcuantas?\s+bolsas|\bcuanto\s+(?:sale|cuesta|necesito|lleva|gasto)\b|\blista\s+de\s+(?:material|compra)/.test(
      s,
    );

  if (esPreguntaAbiertaIa && !pideCalculoExplicito) {
    return null;
  }

  const dims = extractDimensions(clean);

  // Si NO indicó medidas, solo usar ejemplo numérico si pidió explícitamente calcular/presupuestar o escribió el nombre corto del rubro (<= 3 palabras sin signos de pregunta)
  if (!dims) {
    const palabras = s.split(/\s+/).filter(Boolean);
    const parecePregunta =
      clean.includes("?") ||
      clean.includes("¿") ||
      /^(?:que|como|cuando|donde|cual|cuales|por|puedo|debo|hay|es|son|sirve)\b/.test(s);
    if (!pideCalculoExplicito && (parecePregunta || palabras.length > 3)) {
      return null;
    }
  }
  const quiereHidrofugo = /hidrofug|azotad|humedad|impermeab/.test(s);
  const quiereEncadenado = /\bencadenad|\bvigas?\b/.test(s);

  let titulo = "Cálculo de obra";
  let patch: Cantidades = {};
  const recetas: RecetaMezcla[] = [];
  let resumenMedidas = "";
  let aviso: string | undefined;

  const isPared = /\bpared(?:es)?\b|\bmuros?\b|\btabiques?\b|\bladrillos?\b/.test(s);
  const isPlatea = /\bplateas?\b/.test(s);
  const isContrapiso = /\bcontrapisos?\b/.test(s);
  const isRevoque = /\brevoqu|\bgrueso\b|\bfino\b|\bazotad/.test(s);
  const isCarpeta = /\bcarpetas?\b/.test(s);
  const isViga = /(\bvigas?\b|\bencadenad|\bcolumnas?\b)/.test(s) && !isPared;
  const isTecho = /\btechos?\b|\bchapas?\b/.test(s);
  const isPiso = /\bpisos?\b|\bceramic|\bporcelanat/.test(s);
  const isPintura = /\bpintur|\blatex\b|\besmalte\b|\bpintar\b/.test(s);
  const isCimiento = /\bcimientos?\b|\bzapatas?\b/.test(s);
  const isLosa = /\blosas?\b|\bviguet/.test(s);
  const isCapaAisladora = /capa\s+aisladora|cajon\s+hidrofug/.test(s);
  const isMembrana = /\bmembranas?\b/.test(s);
  const isCielorraso = /\bcielorras|\bdurlock\b|\bknauf\b|\byeso\b/.test(s);

  const descuento = isPared || isRevoque || isPintura ? extractOpeningsDiscount(clean) : 0;
  const unaSolaMedida = Boolean(dims?.isLinear) && (isPared || isRevoque || isPintura);
  const ALTURA_POR_DEFECTO = 2.6;
  const area = dims
    ? Math.max(0.5, dims.l * (unaSolaMedida ? ALTURA_POR_DEFECTO : dims.h) - descuento)
    : 0;
  const medidasTxt = !dims
    ? ""
    : unaSolaMedida
      ? `${fmtNum(dims.l, 2)} × ${fmtNum(ALTURA_POR_DEFECTO, 2)} m = `
      : !dims.isArea && !dims.isLinear
        ? `${fmtNum(dims.l, 2)} × ${fmtNum(dims.h, 2)} m = `
        : "";
  const avisoMedida: string | undefined =
    dims && dims.isLinear
      ? unaSolaMedida
        ? `Indicaste una sola medida (${fmtNum(dims.l, 2)} m): usé ${fmtNum(ALTURA_POR_DEFECTO, 2)} m de alto. Decime el alto real para ajustarlo (ej. “${fmtNum(dims.l, 0)} de largo por 3 de alto”).`
        : isPlatea || isContrapiso || isCarpeta || isPiso || isTecho || isLosa || isMembrana || isCielorraso
          ? `Indicaste una sola medida (${fmtNum(dims.l, 2)} m): decime largo y ancho (ej. “6 por 10”) para calcular los m² reales.`
          : undefined
      : undefined;

  if (isPared) {
    let taskId = "mamp_cer_12_noport";
    let label = "Pared de ladrillo hueco 12×18×33";
    if (/\b18\b/.test(s)) {
      taskId = /portante/.test(s) ? "mamp_cer_18_port" : "mamp_cer_18_noport";
      label = /portante/.test(s)
        ? "Pared de ladrillo portante 18×19×33"
        : "Pared de ladrillo hueco 18×18×33";
    } else if (/comun/.test(s)) {
      taskId = /\b20\b|0\.20/.test(s) ? "mamp_comun_020" : "mamp_comun_015";
      label = /\b20\b|0\.20/.test(s)
        ? "Pared de ladrillo común 0,20 m"
        : "Pared de ladrillo común 0,15 m";
    } else if (/portante/.test(s)) {
      taskId = "mamp_cer_12_port";
      label = "Pared de ladrillo portante 12×18×33";
    }

    const m2 = dims ? area : 10;
    const largo = dims ? (dims.isArea ? Math.sqrt(dims.l) : dims.l) : 4;
    if (!dims) aviso = "No indicaste medidas: usé 10 m² de ejemplo. Probá decir ej. “pared de 8 por 2,60”.";
    titulo = label;
    resumenMedidas = dims
      ? `${medidasTxt}${fmtNum(m2, 2)} m²${descuento > 0 ? ` (descontando ${fmtNum(descuento, 2)} m² de aberturas)` : ""}`
      : "10 m² (referencia)";
    patch = { [taskId]: m2 };
    recetas.push({
      titulo: "Mortero para asentar ladrillos",
      proporcion: "1 cemento : 1 cal : 3 arena (o 1 : 1/2 : 3 en muros portantes)",
      indicacion: "Mezclá en seco primero, sumá agua de a poco hasta lograr pasta cremosa.",
    });
    if (quiereHidrofugo) {
      patch["azotado_ext"] = m2;
      recetas.push({
        titulo: "Azotado hidrófugo",
        proporcion: "1 cemento : 3 arena + hidrófugo en el agua (1:10)",
        indicacion: "Aplicá con cuchara dejando textura áspera para que agarre el revoque grueso.",
      });
    }
    if (quiereEncadenado) {
      patch["encadenado"] = largo;
      recetas.push({
        titulo: "Hormigón para encadenado (1:3:3)",
        proporcion: "1 cemento : 3 arena gruesa : 3 piedra partida",
        indicacion: "Usá agua limpia sin exceso y chuceá bien para evitar huecos en los hierros.",
      });
    }
  } else if (isPlatea) {
    const m2 = dims ? area : 60;
    if (!dims) aviso = "No indicaste medidas: usé 60 m² de ejemplo (ej. “platea de 6 por 10”).";
    titulo = "Platea de H° A° H21";
    resumenMedidas = `${fmtNum(m2, 2)} m²`;
    patch = { platea_h21: m2 };
    recetas.push({
      titulo: "Hormigón armado H21",
      proporcion: "Elaborado H21 (o en obra: 1 cemento : 2 arena gruesa : 3 piedra)",
      indicacion: "Colocá film de polietileno debajo y levantá la malla con separadores.",
    });
  } else if (isContrapiso) {
    const m2 = dims ? area : 40;
    if (!dims) aviso = "No indicaste medidas: usé 40 m² de ejemplo.";
    titulo = "Contrapiso de H° pobre";
    resumenMedidas = `${fmtNum(m2, 2)} m²`;
    patch = { contrapiso: m2 };
    recetas.push({
      titulo: "Hormigón pobre para contrapiso",
      proporcion: "1/4 cemento : 1 cal : 4 arena gruesa : 8 cascote",
      indicacion: "Compactá y humedecé el suelo antes de volcar el contrapiso.",
    });
  } else if (isRevoque) {
    const m2 = dims ? area : 20;
    if (!dims) aviso = "No indicaste medidas: usé 20 m² de ejemplo.";
    if (/ext|afuera|frente/.test(s) || quiereHidrofugo) {
      titulo = "Revoque exterior (Azotado + Grueso + Fino)";
      patch = { azotado_ext: m2, grueso_ext: m2, fino_ext: m2 };
      recetas.push(
        {
          titulo: "Azotado hidrófugo",
          proporcion: "1 cemento : 3 arena + hidrófugo en el agua (1:10)",
          indicacion: "Mojá la pared antes de aplicar y dejala rugosa.",
        },
        {
          titulo: "Revoque grueso",
          proporcion: "1/4 cemento : 1 cal : 3 arena",
          indicacion: "Aplicá sobre fajas a plomo y fratasá suave.",
        },
        {
          titulo: "Revoque fino",
          proporcion: "1/4 cemento : 1 cal aérea : 3 arena fina zarandeada",
          indicacion: "Terminá con fratás de fieltro húmedo.",
        },
      );
    } else {
      titulo = "Revoque interior (Grueso + Fino)";
      patch = { grueso_int: m2, fino_int: m2 };
      recetas.push(
        {
          titulo: "Revoque grueso",
          proporcion: "1/4 cemento : 1 cal : 3 arena",
          indicacion: "Aplicá sobre fajas a plomo y emparejá con regla.",
        },
        {
          titulo: "Revoque fino",
          proporcion: "1/4 cemento : 1 cal aérea : 3 arena fina zarandeada",
          indicacion: "Listo para fijador y pintura.",
        },
      );
    }
    resumenMedidas = `${fmtNum(m2, 2)} m²`;
  } else if (isCarpeta) {
    const m2 = dims ? area : 20;
    if (!dims) aviso = "No indicaste medidas: usé 20 m² de ejemplo.";
    const hid = quiereHidrofugo || !/comun|nivelac/.test(s);
    titulo = hid ? "Carpeta hidrófuga" : "Carpeta común de nivelación";
    resumenMedidas = `${fmtNum(m2, 2)} m²`;
    patch = { [hid ? "carpeta_hidrofuga" : "carpeta_nivelacion"]: m2 };
    recetas.push({
      titulo,
      proporcion: hid ? "1 cemento : 3 arena + hidrófugo (1:10)" : "1 cemento : 3 a 4 arena gruesa",
      indicacion: "Espesor mínimo 2–3 cm; mantenela húmeda 48 h para evitar fisuras.",
    });
  } else if (isViga) {
    const ml = dims ? dims.l : 10;
    if (!dims) aviso = "No indicaste longitud: usé 10 metros lineales de ejemplo.";
    const esCol = /columna/.test(s);
    titulo = esCol ? "Columna de encadenado 15×20 cm" : "Viga de encadenado 20×20 cm";
    resumenMedidas = `${fmtNum(ml, 2)} metros lineales`;
    patch = { [esCol ? "encadenado_columna" : "encadenado"]: ml };
    recetas.push({
      titulo: "Hormigón estructural (1:3:3)",
      proporcion: "1 cemento : 3 arena gruesa : 3 piedra partida",
      indicacion: "Atá los estribos con alambre recocido y respetá el recubrimiento.",
    });
  } else if (isTecho) {
    const m2 = dims ? area : 40;
    if (!dims) aviso = "No indicaste medidas: usé 40 m² de ejemplo.";
    const esMadera = /madera|machimbre/.test(s);
    titulo = esMadera ? "Techo de chapa sobre madera" : "Techo de chapa sinusoidal";
    resumenMedidas = `${fmtNum(m2, 2)} m²`;
    patch = { [esMadera ? "chapa_madera" : "chapa_sinusoidal"]: m2 };
  } else if (isPiso) {
    const m2 = dims ? area : 20;
    if (!dims) aviso = "No indicaste medidas: usé 20 m² de ejemplo.";
    const esExt = /ext|patio|afuera|vereda/.test(s);
    titulo = esExt ? "Piso cerámico exterior" : "Piso cerámico interior";
    resumenMedidas = `${fmtNum(m2, 2)} m²`;
    patch = { [esExt ? "piso_cer_ext" : "piso_cer_int"]: m2 };
    recetas.push({
      titulo: "Adhesivo y pastina",
      proporcion: "Usar agua indicada en la bolsa (pegamento impermeable en exteriores)",
      indicacion: "Peiná con llana dentada de 8–10 mm y dejá junta con separadores.",
    });
  } else if (isPintura) {
    const m2 = dims ? area : 30;
    if (!dims) aviso = "No indicaste medidas: usé 30 m² de ejemplo.";
    const esExt = /ext|frente|afuera|impermeab/.test(s);
    titulo = esExt ? "Pintura látex impermeable exterior" : "Pintura látex interior";
    resumenMedidas = `${fmtNum(m2, 2)} m²`;
    patch = { [esExt ? "pintura_latex_ext" : "pintura_latex_int"]: m2 };
  } else if (isCimiento) {
    const m3 = dims
      ? dims.isLinear
        ? Math.max(0.5, dims.l * 0.4 * 0.6)
        : Math.max(0.5, area * 0.5)
      : 3;
    if (!dims) aviso = "No indicaste medidas: usé 3 m³ de ejemplo (ej. “cimiento de 12 metros”).";
    const arm = /zapata|armad|hierro/.test(s);
    titulo = arm ? "Zapata corrida de H° A°" : "Cimientos de H° simple";
    resumenMedidas = `${fmtNum(m3, 2)} m³`;
    patch = { [arm ? "zapata_corrida_hoao" : "cimiento_hs"]: m3 };
    recetas.push({
      titulo: arm ? "Hormigón estructural (1:3:3)" : "Hormigón pobre de cimientos",
      proporcion: arm
        ? "1 cemento : 3 arena gruesa : 3 piedra partida"
        : "1/4 cemento : 1 cal : 4 arena gruesa : 8 cascote",
      indicacion: "Apisoná el fondo de la zanja y humedecé antes de colar.",
    });
  } else if (isLosa) {
    const m2 = dims ? area : 25;
    if (!dims) aviso = "No indicaste medidas: usé 25 m² de ejemplo.";
    titulo = "Losa cerámica con viguetas y capa de compresión";
    resumenMedidas = `${fmtNum(m2, 2)} m²`;
    patch = { losa_ceramica: m2 };
    recetas.push({
      titulo: "Capa de compresión (H21)",
      proporcion: "1 cemento : 2 arena gruesa : 3 piedra chica",
      indicacion: "Apuntalá al centro de la luz y mojá bien los ladrillos antes de hormigonar.",
    });
  } else if (isCapaAisladora) {
    const ml = dims ? dims.l : 15;
    if (!dims) aviso = "No indicaste longitud: usé 15 metros lineales de ejemplo.";
    titulo = "Capa aisladora horizontal tipo cajón";
    resumenMedidas = `${fmtNum(ml, 2)} metros lineales`;
    patch = { capa_aisladora: ml };
    recetas.push({
      titulo: "Mortero impermeable",
      proporcion: "1 cemento : 3 arena fina + hidrófugo en el agua (1:10)",
      indicacion: "Uní bien la capa horizontal con ambos azotados laterales sin dejar poros.",
    });
  } else if (isMembrana) {
    const m2 = dims ? area : 30;
    if (!dims) aviso = "No indicaste medidas: usé 30 m² de ejemplo.";
    titulo = "Cubierta con membrana asfáltica 4 mm";
    resumenMedidas = `${fmtNum(m2, 2)} m²`;
    patch = { membrana_4mm: m2 };
  } else if (isCielorraso) {
    const m2 = dims ? area : 20;
    if (!dims) aviso = "No indicaste medidas: usé 20 m² de ejemplo.";
    const durlock = /durlock|knauf|placa/.test(s) || !/cal/.test(s);
    titulo = durlock ? "Cielorraso suspendido de placa de yeso (Durlock)" : "Cielorraso a la cal";
    resumenMedidas = `${fmtNum(m2, 2)} m²`;
    patch = { [durlock ? "cielorraso_durlock" : "cielorraso_cal"]: m2 };
  } else {
    return null;
  }

  if (avisoMedida && !aviso) aviso = avisoMedida;
  const resultados = calcAll(patch, settings);
  const pedido = consolidate(resultados, settings);
  const horasOficial = resultados.reduce((acc, r) => acc + r.horasOficial, 0);
  const horasAyudante = resultados.reduce((acc, r) => acc + r.horasAyudante, 0);
  const presupuesto = estimarPresupuestoRapido(pedido, horasOficial, horasAyudante, settings);

  return {
    kind: "calculo",
    pregunta: clean,
    titulo,
    resumenMedidas,
    patch,
    pedido,
    recetas,
    horasOficial,
    horasAyudante,
    presupuesto,
    ...extrasAsistente(s, pedido, resumenMedidas),
    ...(aviso ? { aviso } : {}),
  };
}

/** Responde consultas operativas (vencimientos, agenda, pagos a empleados, caja) y técnicas de mezclas. */
export function responderConsultaCompleta(
  pregunta: string,
  state: AppState,
): RespuestaAsistente | null {
  const clean = pregunta.trim();
  if (!clean) return null;
  const s = norm(clean);
  const hoy = hoyFecha();

  // 1) Vencimientos, recordatorios, citas y agenda
  if (
    /\bvencimientos?\b|\brecordatorios?\b|\bagenda\b|\bcitas?\b|\bvisitas?\b|\bpendientes?\s+(?:de\s+)?hoy\b|\bhoy\s+tengo\b|\bpara\s+hoy\b|\bpara\s+manana\b/.test(
      s,
    )
  ) {
    const soloHoy = /\bhoy\b/.test(s);
    const soloManana = /\bmanana\b/.test(s);
    const horizonte = soloHoy ? 0 : soloManana ? 1 : 14;
    const venc = proximosVencimientos(state.obras, horizonte, hoy).filter((v) =>
      soloManana ? v.dias === 1 : true,
    );
    const pagosPend = pendientes(state.obras, "egreso", hoy).filter((p) =>
      soloHoy ? p.dias !== null && p.dias <= 0 : soloManana ? p.dias === 1 : p.dias === null || p.dias <= 14,
    );
    const cobrosPend = pendientes(state.obras, "ingreso", hoy).filter((p) =>
      soloHoy ? p.dias !== null && p.dias <= 0 : soloManana ? p.dias === 1 : p.dias === null || p.dias <= 14,
    );

    const bullets: string[] = [];
    for (const v of venc.slice(0, 8)) {
      const cuando = v.dias < 0 ? `Vencido (${v.recordatorio.fecha})` : v.dias === 0 ? "Hoy" : `En ${v.dias} d (${v.recordatorio.fecha})`;
      bullets.push(`📅 ${cuando}: ${v.recordatorio.titulo} — ${v.obraNombre}${v.recordatorio.hora ? ` (${v.recordatorio.hora} hs)` : ""}`);
    }
    for (const p of pagosPend.slice(0, 6)) {
      bullets.push(`💸 Por pagar: ${p.movimiento.concepto || p.movimiento.contra || "Pago"} (${fmtMoney(p.movimiento.monto)}) — ${p.obraNombre}`);
    }
    for (const c of cobrosPend.slice(0, 4)) {
      bullets.push(`💰 Por cobrar: ${c.movimiento.concepto || c.movimiento.contra || "Cobro"} (${fmtMoney(c.movimiento.monto)}) — ${c.obraNombre}`);
    }

    const etiquetaTiempo = soloHoy ? "para hoy (y atrasados)" : soloManana ? "para mañana" : "en los próximos 14 días";
    return {
      kind: "operativo",
      pregunta: clean,
      titulo: `Agenda y vencimientos ${etiquetaTiempo}`,
      resumenMedidas: `${venc.length} recordatorios · ${pagosPend.length} pagos pendientes · ${cobrosPend.length} cobros pendientes`,
      textoRespuesta:
        bullets.length === 0
          ? `No tenés recordatorios ni pagos con vencimiento registrados ${etiquetaTiempo}.`
          : `Encontré estos compromisos ${etiquetaTiempo}:`,
      bullets,
      patch: {},
      pedido: [],
      recetas: [],
      horasOficial: 0,
      horasAyudante: 0,
    };
  }

  // 2) Empleados, jornales, pagos a personal y escala UOCRA
  if (/\bempleados?\b|\bjornal(?:es)?\b|\bpersonal\b|\bsueldos?\b|\buocra\b|\bcuadrillas?\b/.test(s)) {
    const activos = state.empleados.filter((e) => e.activo);
    const pagosPend = state.pagosEmpleados.filter((p) => !p.pagado);
    const pagosHechos = state.pagosEmpleados.filter((p) => p.pagado);
    const totalPend = pagosPend.reduce((acc, p) => acc + p.monto, 0);
    const totalPagado = pagosHechos.reduce((acc, p) => acc + p.monto, 0);

    const catOf = CATEGORIAS_UOCRA.find((c) => c.clave === "oficial");
    const catAy = CATEGORIAS_UOCRA.find((c) => c.clave === "ayudante");
    const uocraOfDia = catOf ? valorDia(catOf, "A", false) : null;
    const uocraAyDia = catAy ? valorDia(catAy, "A", false) : null;

    const bullets: string[] = [
      `👷 Empleados activos: ${activos.length} (${state.empleados.length} registrados en total).`,
      `✅ Total abonado a personal: ${fmtMoney(totalPagado)} (${pagosHechos.length} liquidaciones).`,
      `⏳ Pendiente de pago a personal: ${fmtMoney(totalPend)} (${pagosPend.length} pendientes).`,
    ];
    if (uocraOfDia && uocraAyDia) {
      bullets.push(
        `📋 Referencia UOCRA Zona A (${EDICION_REFERENCIAS}): Oficial ${fmtMoney(Math.round(uocraOfDia))}/día · Ayudante ${fmtMoney(Math.round(uocraAyDia))}/día.`,
      );
    }
    for (const p of pagosPend.slice(0, 5)) {
      const emp = state.empleados.find((e) => e.id === p.empleadoId);
      bullets.push(`• Pendiente: ${emp?.nombre ?? "Empleado"} — ${fmtMoney(p.monto)} (${p.diasTrabajados} días · ${p.fecha})`);
    }

    return {
      kind: "operativo",
      pregunta: clean,
      titulo: "Estado de personal, pagos y referencia UOCRA",
      resumenMedidas: `${activos.length} activos · Pendiente ${fmtMoney(totalPend)}`,
      textoRespuesta: "Resumen actual de tu equipo y jornales registrados:",
      bullets,
      patch: {},
      pedido: [],
      recetas: [],
      horasOficial: 0,
      horasAyudante: 0,
    };
  }

  // 3) Caja, finanzas, obras activas, por cobrar y por pagar
  if (
    /\bcaja\b|\bfinanzas?\b|\bpor\s+cobrar\b|\bpor\s+pagar\b|\bsaldo\b|\bresumen\s+de\s+obras?\b|\bobras?\s+activas?\b/.test(
      s,
    )
  ) {
    const cartera = resumenCartera(state.obras, hoy);
    const activas = state.obras.filter((o) => o.estado !== "entregado");
    const riesgo = obrasEnRiesgo(state.obras);
    const bullets: string[] = [
      `🏗️ Obras activas: ${activas.length} (de ${state.obras.length} totales).`,
      `💵 Saldo de caja actual: ${fmtMoney(cartera.resultado)} (cobrado ${fmtMoney(cartera.cobrado)} − pagado ${fmtMoney(cartera.pagado)}).`,
      `📥 Pendiente por cobrar a clientes: ${fmtMoney(cartera.porCobrar)}.`,
      `📤 Pendiente por pagar (proveedores/personal): ${fmtMoney(cartera.porPagar)}.`,
    ];
    for (const r of riesgo.slice(0, 3)) {
      bullets.push(
        `⚠️ Atención en “${r.obra.nombre}”: avance ${fmtNum(r.avance, 0)}% vs. gasto ${fmtNum(r.gastado, 0)}%.`,
      );
    }
    return {
      kind: "operativo",
      pregunta: clean,
      titulo: "Resumen de obras, cobros y saldo de caja",
      resumenMedidas: `Caja ${fmtMoney(cartera.resultado)} · ${activas.length} obras activas`,
      textoRespuesta: "Estado financiero consolidado de tus obras:",
      bullets,
      patch: {},
      pedido: [],
      recetas: [],
      horasOficial: 0,
      horasAyudante: 0,
    };
  }

  // 4) Preguntas técnicas de proporciones, dosajes o mezclas rápidas (sin medidas y que no sean consultas abiertas de obra/clima/patologías para Gemini)
  const esConsultaAbiertaParaGemini =
    /\bque\s+cuidados?\b|\bcuidados?\s+al\b|\bconsejos?\b|\bpor\s+que\b|\bporque\b|\bcada\s+cuanto\b|\bconviene\b|\bdiferencias?\b|\bfisuras?\b|\bgrietas?\b|\bcalor\b|\bfrio\b|\bheladas?\b|\blluvias?\b|\bverano\b|\binvierno\b|\bfraguad|\bdesencofr|\bcomo\s+evitar\b|\bque\s+pasa\s+si\b|\berrores?\s+comunes?\b|\baditivos?\b/.test(
      s,
    );

  const preguntaTecnica =
    !esConsultaAbiertaParaGemini &&
    /\bcomo\s+prepar|\bproporcion|\bdosaje|\bmezcla\s+para\b|\bcuanto\s+rinde\b/.test(s) &&
    !extractDimensions(clean);

  if (preguntaTecnica) {
    const h21 = DOSAJES_HORMIGON.h21;
    const h17 = DOSAJES_HORMIGON.h17;
    const est = DOSAJES_HORMIGON["1:3:3"];
    const bullets: string[] = [
      `🧱 Asiento de ladrillos comunes / huecos: 1 balde cemento : 1 cal hidratada : 3 arena gruesa (en muros portantes reforzar a 1 : 1/2 : 3).`,
      `💧 Azotado hidrófugo / capa aisladora: 1 balde cemento : 3 arena + hidrófugo diluido al 10% en el agua de empaste (1 L de hidrófugo cada 10 L de agua).`,
      `🪣 Revoque grueso: 1/4 cemento : 1 cal : 3 arena gruesa · Revoque fino: 1/4 cemento : 1 cal aérea : 3 arena fina zarandeada.`,
      `🏗️ Hormigón estructural 1:3:3 (encadenados/vigas): ${est.cemento} kg cemento (6 bolsas de 50 kg), ${est.arena_gruesa} kg arena y ${est.piedra} kg piedra por m³.`,
      `🏢 Hormigón H-21 en obra (plateas/losas): 1 : 2 : 3 → ${h21.cemento} kg cemento (7 bolsas de 50 kg), ${h21.arena_gruesa} kg arena, ${h21.piedra} kg piedra y ~${h21.agua} L agua por m³.`,
      `🪨 Hormigón H-17: ${h17.cemento} kg cemento, ${h17.arena_gruesa} kg arena, ${h17.piedra} kg piedra por m³ · Contrapiso H° pobre: 1/4 cemento : 1 cal : 4 arena : 8 cascote.`,
      `🚿 Curado recomendado: mantener húmedas carpetas, plateas y losas al menos 48 a 72 h (ideal 7 días en verano) para evitar fisuras por retracción.`,
    ];
    return {
      kind: "tecnico",
      pregunta: clean,
      titulo: "Guía rápida de mezclas, proporciones y dosajes en obra",
      resumenMedidas: "Proporciones prácticas en baldes y por m³",
      textoRespuesta:
        "Acá tenés las proporciones estándar verificadas de albañilería y hormigón. Si querés una consulta más específica, tocá “Ampliar con IA Gemini”:",
      bullets,
      patch: {},
      pedido: [],
      recetas: [],
      horasOficial: 0,
      horasAyudante: 0,
    };
  }

  // 5) Cálculo constructivo + presupuesto estimado
  return responderConsultaObra(clean, state.settings);
}

/** Construye un resumen compacto y anónimo del estado de la app para darle contexto seguro a Gemini. */
export function buildSafeAppSnapshotForAi(state: AppState): string {
  const hoy = hoyFecha();
  const cartera = resumenCartera(state.obras, hoy);
  const venc = proximosVencimientos(state.obras, 7, hoy);
  const pagosEmpPend = state.pagosEmpleados.filter((p) => !p.pagado);
  const pagosObraPend = pendientes(state.obras, "egreso", hoy);
  const cobrosObraPend = pendientes(state.obras, "ingreso", hoy);
  const catOf = CATEGORIAS_UOCRA.find((c) => c.clave === "oficial");
  const catAy = CATEGORIAS_UOCRA.find((c) => c.clave === "ayudante");
  const uocraOf = catOf ? valorDia(catOf, "A", false) : null;
  const uocraAy = catAy ? valorDia(catAy, "A", false) : null;

  return [
    `Fecha local hoy: ${hoy}.`,
    `Obras activas: ${state.obras.filter((o) => o.estado !== "entregado").length} de ${state.obras.length}.`,
    `Caja: saldo ${fmtMoney(cartera.resultado)} (cobrado ${fmtMoney(cartera.cobrado)}, pagado ${fmtMoney(cartera.pagado)}, por cobrar ${fmtMoney(cartera.porCobrar)}, por pagar ${fmtMoney(cartera.porPagar)}).`,
    `Empleados activos: ${state.empleados.filter((e) => e.activo).length}. Liquidaciones pendientes a empleados: ${pagosEmpPend.length} por ${fmtMoney(pagosEmpPend.reduce((s, p) => s + p.monto, 0))}.`,
    `Referencia UOCRA Zona A (${EDICION_REFERENCIAS}): Oficial ${uocraOf ? fmtMoney(Math.round(uocraOf)) : "s/d"}/día, Ayudante ${uocraAy ? fmtMoney(Math.round(uocraAy)) : "s/d"}/día.`,
    `Recordatorios próximos (7 días): ${
      venc.length === 0
        ? "ninguno"
        : venc
            .slice(0, 6)
            .map((v) => `[${v.recordatorio.fecha}${v.recordatorio.hora ? ` ${v.recordatorio.hora}` : ""}] ${v.recordatorio.titulo} (${v.obraNombre})`)
            .join("; ")
    }.`,
    `Pagos pendientes en obras: ${
      pagosObraPend.length === 0
        ? "ninguno"
        : pagosObraPend
            .slice(0, 5)
            .map((p) => `${p.movimiento.concepto || "Pago"} ${fmtMoney(p.movimiento.monto)} (${p.obraNombre}${p.movimiento.vencimiento ? `, vence ${p.movimiento.vencimiento}` : ""})`)
            .join("; ")
    }.`,
    `Cobros pendientes en obras: ${
      cobrosObraPend.length === 0
        ? "ninguno"
        : cobrosObraPend
            .slice(0, 4)
            .map((c) => `${c.movimiento.concepto || "Cobro"} ${fmtMoney(c.movimiento.monto)} (${c.obraNombre})`)
            .join("; ")
    }.`,
  ].join("\n");
}

/** Construye un prompt técnico listo para pegar en Gemini externo si el usuario lo prefiere. */
export function buildGeminiPrompt(params: {
  titulo: string;
  resumenMedidas: string;
  pedido: ConsolidatedLine[];
  recetas: RecetaMezcla[];
  horasOficial: number;
  horasAyudante: number;
}): string {
  const lineas = [
    `Soy constructor en Argentina y necesito una explicación práctica en obra para:`,
    `- Tarea: ${params.titulo}`,
    `- Medidas: ${params.resumenMedidas}`,
    ``,
    ...(params.pedido.length > 0
      ? [
          `Mi calculadora arrojó esta lista comercial estimada:`,
          ...params.pedido.map((it) => `- ${MATERIALES[it.key].nombre}: ${formatCompraCorralon(it)}`),
        ]
      : []),
    ...(params.recetas.length > 0
      ? [
          ``,
          `Mezclas base consideradas:`,
          ...params.recetas.map((r) => `- ${r.titulo}: ${r.proporcion}`),
        ]
      : []),
    ...(params.horasOficial + params.horasAyudante > 0
      ? [
          ``,
          `Mano de obra estimada: ${fmtNum(params.horasOficial, 1)} h oficial / ${fmtNum(params.horasAyudante, 1)} h ayudante.`,
        ]
      : []),
    ``,
    `Decime en lenguaje claro de obra en Argentina:`,
    `1) Consejos prácticos y errores comunes a evitar.`,
    `2) Cómo organizar los pastones (en baldes de albañil de 10 L) y orden de trabajo.`,
    `3) Si falta algún insumo menor antes de comprar en el corralón.`,
  ];
  return lineas.join("\n");
}

export async function abrirEnGemini(prompt: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(prompt);
  } catch {
    /* igual abrimos Gemini */
  }
  window.open("https://gemini.google.com/app", "_blank", "noopener,noreferrer");
}
