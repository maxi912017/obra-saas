import {
  calcAll,
  consolidate,
  type CalcSettings,
  type Cantidades,
  type ConsolidatedLine,
} from "@/lib/computo/calc";
import { MATERIALES } from "@/lib/computo/data";
import { fmtNum } from "@/lib/format";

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

export interface RespuestaAsistente {
  pregunta: string;
  titulo: string;
  resumenMedidas: string;
  patch: Cantidades;
  pedido: ConsolidatedLine[];
  recetas: RecetaMezcla[];
  horasOficial: number;
  horasAyudante: number;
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
  };
  let out = s.replace(/\b(\d+|un|uno|dos|tres|cuatro)\s+(?:con|coma|punto)\s+(\d+|diez|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)\b/g, (_m, a: string, b: string) => {
    const na = words[a] ?? a;
    const nb = words[b] ?? b;
    return `${na}.${nb}`;
  });
  out = out.replace(
    /\b(uno|dos|tres|cuatro)\s+(veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)\b/g,
    (_m, a: string, b: string) => `${words[a] ?? a}.${words[b] ?? b}`,
  );
  out = out.replace(
    /\b(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)\b/g,
    (w) => words[w] ?? w,
  );
  return out;
}

function extractDimensions(raw: string): { l: number; h: number; isArea: boolean; isLinear: boolean } | null {
  const s = replaceSpokenNumbers(norm(raw)).replace(/,/g, ".");
  // Patrón L x H (ej. 8 x 2.6, 8m x 2.6m, 8 por 2.6)
  const prod = s.match(/(\d+(?:\.\d+)?)\s*(?:m|mts?|metros?)?\s*(?:x|×|por)\s*(\d+(?:\.\d+)?)\s*(?:m|mts?|metros?)?/);
  if (prod) {
    const l = Number(prod[1]);
    const h = Number(prod[2]);
    if (l > 0 && h > 0) return { l, h, isArea: false, isLinear: false };
  }
  // Patrón área directa (ej. 20 m2, 20 metros cuadrados)
  const area = s.match(/(\d+(?:\.\d+)?)\s*(?:m2|m²|metros?\s+cuadrados?)/);
  if (area) {
    const a = Number(area[1]);
    if (a > 0) return { l: a, h: 1, isArea: true, isLinear: false };
  }
  // Patrón metros lineales (ej. 15 m, 15 ml, 15 metros)
  const lin = s.match(/(\d+(?:\.\d+)?)\s*(?:ml|m|mts?|metros?(?:\s+lineales)?)/);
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

/** Interpreta un pedido en lenguaje natural usando los coeficientes locales verificados. */
export function responderConsultaObra(
  pregunta: string,
  settings: CalcSettings,
): RespuestaAsistente | null {
  const clean = pregunta.trim();
  if (!clean) return null;
  const s = norm(clean);

  const dims = extractDimensions(clean);
  const quiereHidrofugo = /hidrofug|azotad|humedad|impermeab/.test(s);
  const quiereEncadenado = /encadenad|viga/.test(s);

  let titulo = "Cálculo de obra";
  let patch: Cantidades = {};
  const recetas: RecetaMezcla[] = [];
  let resumenMedidas = "";
  let aviso: string | undefined;

  const isPared = /pared|muro|tabique|ladrill/.test(s);
  const isPlatea = /platea/.test(s);
  const isContrapiso = /contrapiso/.test(s);
  const isRevoque = /revoq|grueso|fino|azotad/.test(s);
  const isCarpeta = /carpeta/.test(s);
  const isViga = /(viga|encadenad|columna)/.test(s) && !isPared;
  const isTecho = /techo|chapa/.test(s);
  const isPiso = /piso|ceramic|porcelanat/.test(s);
  const isPintura = /pintur|latex|esmalte|pintar/.test(s);
  const isCimiento = /cimient|zapata/.test(s);
  const isLosa = /losa|viguet/.test(s);
  const isCapaAisladora = /capa\s+aisladora|cajon\s+hidrofug/.test(s);
  const isMembrana = /membrana/.test(s);
  const isCielorraso = /cielorras|durlock|knauf|yeso/.test(s);

  const descuento = isPared || isRevoque || isPintura ? extractOpeningsDiscount(clean) : 0;
  const area = dims ? Math.max(0.5, dims.l * dims.h - descuento) : 0;

  if (isPared) {
    let taskId = "mamp_cer_12_noport";
    let label = "Pared de ladrillo hueco 12×18×33";
    if (/18/.test(s)) {
      taskId = /portante/.test(s) ? "mamp_cer_18_port" : "mamp_cer_18_noport";
      label = /portante/.test(s)
        ? "Pared de ladrillo portante 18×19×33"
        : "Pared de ladrillo hueco 18×18×33";
    } else if (/comun/.test(s)) {
      taskId = /20|0\.20/.test(s) ? "mamp_comun_020" : "mamp_comun_015";
      label = /20|0\.20/.test(s)
        ? "Pared de ladrillo común 0,20 m"
        : "Pared de ladrillo común 0,15 m";
    } else if (/portante/.test(s)) {
      taskId = "mamp_cer_12_port";
      label = "Pared de ladrillo portante 12×18×33";
    }

    const m2 = dims ? area : 10;
    const largo = dims ? (dims.isArea ? Math.sqrt(dims.l) : dims.l) : 4;
    if (!dims) aviso = "No indicaste medidas: usé 10 m² de ejemplo. Probá escribir ej. “pared de 8 × 2,60”.";
    titulo = label;
    resumenMedidas = dims
      ? `${fmtNum(m2, 2)} m²${descuento > 0 ? ` (descontando ${fmtNum(descuento, 2)} m² de aberturas)` : ""}`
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
    if (!dims) aviso = "No indicaste medidas: usé 60 m² de ejemplo (ej. “platea de 6 × 10”).";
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
    const m3 = dims ? (dims.isLinear ? Math.max(0.5, dims.l * 0.4 * 0.6) : Math.max(0.5, area * 0.5)) : 3;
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

  const resultados = calcAll(patch, settings);
  const pedido = consolidate(resultados, settings);
  const horasOficial = resultados.reduce((acc, r) => acc + r.horasOficial, 0);
  const horasAyudante = resultados.reduce((acc, r) => acc + r.horasAyudante, 0);

  return {
    pregunta: clean,
    titulo,
    resumenMedidas,
    patch,
    pedido,
    recetas,
    horasOficial,
    horasAyudante,
    ...(aviso ? { aviso } : {}),
  };
}

/** Construye un prompt técnico listo para pegar en Gemini y abrirlo en otra pestaña. */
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
    `Mi calculadora arrojó esta lista comercial estimada:`,
    ...params.pedido.map((it) => `- ${MATERIALES[it.key].nombre}: ${formatCompraCorralon(it)}`),
    ...(params.recetas.length > 0
      ? [
          ``,
          `Mezclas base consideradas:`,
          ...params.recetas.map((r) => `- ${r.titulo}: ${r.proporcion}`),
        ]
      : []),
    ``,
    `Mano de obra estimada: ${fmtNum(params.horasOficial, 1)} h oficial / ${fmtNum(params.horasAyudante, 1)} h ayudante.`,
    ``,
    `Decime en lenguaje claro de obra:`,
    `1) Consejos prácticos y errores comunes a evitar al ejecutar esta tarea.`,
    `2) Cómo organizar los pastones (en baldes de albañil de 10 L) y orden de trabajo.`,
    `3) Si falta algún insumo menor que convenga sumar antes de ir al corralón.`,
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
