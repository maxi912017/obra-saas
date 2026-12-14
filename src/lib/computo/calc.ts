import {
  DOSAJES_HORMIGON,
  MATERIALES,
  SUPERFICIE_MODELO,
  TAREAS,
  type DosajeHormigonKey,
  type MaterialKey,
  type RubroKey,
  type TaskDef,
} from "./data";

export type Cantidades = Record<string, number>;

export const PLATEA_ANCHO_KEY = "platea_h21__ancho";
export const PLATEA_LARGO_KEY = "platea_h21__largo";
export const PLATEA_ESPESOR_KEY = "platea_h21__espesor";
/** 0 = Hormigón elaborado H21 (default), 1 = En obra H-21 (350 kg cem/m³), 2 = En obra 1:3:3 (300 kg cem/m³). */
export const PLATEA_MODO_KEY = "platea_h21__modo";
/** 0 = Medidas rectangulares (Ancho × Largo), 1 = Superficie directa (m²). */
export const PLATEA_FORMA_KEY = "platea_h21__forma";
/** Metros lineales de encadenado / vigas de borde e interiores. */
export const PLATEA_ENC_ML_KEY = "platea_h21__enc_ml";
/** Ancho de viga de encadenado (cm, default 15). */
export const PLATEA_ENC_ANCHO_KEY = "platea_h21__enc_ancho";
/** Alto/profundidad de viga de encadenado (cm, default 20). */
export const PLATEA_ENC_ALTO_KEY = "platea_h21__enc_alto";
/** Desperdicio editable de hormigón para platea (%, default 7). */
export const PLATEA_DESP_KEY = "platea_h21__desp";
/** Solape de malla Sima (%, default 12 sobre 7,2 m² nominales). */
export const PLATEA_SOLAPE_MALLA_KEY = "platea_h21__solape_malla";
/** 1 = Incluye encofrado perimetral opcional. */
export const PLATEA_ENCOFRADO_KEY = "platea_h21__encofrado";
/** 1 = Incluye servicio de bomba pluma (cuando es elaborado H21). */
export const PLATEA_BOMBA_KEY = "platea_h21__bomba";
/** 0 = Hormigón elaborado H17 (default), 1 = En obra 1:3:3 (300 kg cem/m³). */
export const H17_MODO_KEY = "hormigon_h17__modo";
export const TECHO_PENDIENTE_SUFFIX = "__pendiente";
export const TAREAS_TECHO_PENDIENTE = new Set<string>(["chapa_sinusoidal", "chapa_madera"]);
export const CUADRILLAS_KEY = "obra__cuadrillas";
export const ZOCALO_PEGAMENTO_KEY = "zocalo_granitico__pegamento";
export const VENTANA_MEDIDA_KEY = "ventana_aluminio__medida";

export function techoPendienteKey(taskId: string): string {
  return `${taskId}${TECHO_PENDIENTE_SUFFIX}`;
}

export function taskDespKey(id: string): string {
  return `${id}__desp`;
}

export function taskEspesorKey(id: string): string {
  return `${id}__esp`;
}

export function taskManosKey(id: string): string {
  return `${id}__manos`;
}

export const TAREAS_ESPESOR_BASE: Record<string, number> = {
  carpeta_hidrofuga: 2.5,
  carpeta_nivelacion: 2.5,
  contrapiso: 12,
};

export const TAREAS_PINTURA_MANOS_BASE: Record<string, number> = {
  pintura_latex_int: 2,
  pintura_esmalte: 2,
  pintura_latex_ext: 3,
};

export const VENTANA_MEDIDAS: { value: number; label: string; perimetro: number }[] = [
  { value: 0, label: "1,50 × 1,10 m (estándar)", perimetro: 5.2 },
  { value: 1, label: "1,20 × 1,10 m", perimetro: 4.6 },
  { value: 2, label: "2,00 × 2,00 m (balcón)", perimetro: 8.0 },
];

const PINTURA_CAPA_PRINCIPAL = new Set<MaterialKey>(["latex_interior", "latex_exterior", "esmalte_sintetico"]);

export interface PlateaOptions {
  ancho?: number;
  largo?: number;
  espesorCm?: number;
  dosaje?: DosajeHormigonKey;
  encMl?: number;
  encAnchoCm?: number;
  encAltoCm?: number;
  desperdicioPct?: number;
  solapeMallaPct?: number;
  incluyeEncofrado?: boolean;
  incluyeBomba?: boolean;
}

export function plateaOptionsFromCantidades(cantidades: Cantidades): PlateaOptions {
  const espesor = safe(cantidades[PLATEA_ESPESOR_KEY]);
  const encAncho = safe(cantidades[PLATEA_ENC_ANCHO_KEY]);
  const encAlto = safe(cantidades[PLATEA_ENC_ALTO_KEY]);
  const desp = cantidades[PLATEA_DESP_KEY];
  const solape = cantidades[PLATEA_SOLAPE_MALLA_KEY];
  const dosaje = plateaDosajeFromCantidades(cantidades);
  return {
    ancho: safe(cantidades[PLATEA_ANCHO_KEY]),
    largo: safe(cantidades[PLATEA_LARGO_KEY]),
    espesorCm: espesor > 0 ? espesor : 10,
    ...(dosaje ? { dosaje } : {}),
    encMl: safe(cantidades[PLATEA_ENC_ML_KEY]),
    encAnchoCm: encAncho > 0 ? encAncho : 15,
    encAltoCm: encAlto > 0 ? encAlto : 20,
    desperdicioPct: typeof desp === "number" && Number.isFinite(desp) && desp >= 0 ? desp : 7,
    solapeMallaPct: typeof solape === "number" && Number.isFinite(solape) && solape >= 0 && solape < 60 ? solape : 12,
    incluyeEncofrado: (cantidades[PLATEA_ENCOFRADO_KEY] ?? 0) === 1,
    incluyeBomba: (cantidades[PLATEA_BOMBA_KEY] ?? 0) === 1,
  };
}

export interface CalcSettings {
  /** Desperdicio global aplicado a materiales (porcentaje, ej. 5 = 5 %). */
  desperdicio: number;
  /** Si es true, aplica el desperdicio diferenciado por tipo de material (ref. Chandías) en lugar del global. */
  desperdicioDiferenciado?: boolean;
  /** Kg por bolsa de cemento (50 o 25). */
  bolsaCemento: 25 | 50;
  /** Metros útiles por barra de hierro. */
  barraHierro: number;
  valorHoraOficial: number;
  valorHoraAyudante: number;
  precios: Partial<Record<MaterialKey, number>>; // precio por unidad comercial
}

export const DEFAULT_SETTINGS: CalcSettings = {
  desperdicio: 0,
  desperdicioDiferenciado: false,
  bolsaCemento: 50,
  barraHierro: 12,
  valorHoraOficial: 0,
  valorHoraAyudante: 0,
  precios: {},
};

export interface MaterialLine {
  key: MaterialKey;
  cantidad: number; // en unidad base, con desperdicio
}

export interface TaskResult {
  task: TaskDef;
  cantidad: number;
  materiales: MaterialLine[];
  horasOficial: number;
  horasAyudante: number;
  pendientePct?: number;
  cantidadPlanta?: number;
}

const safe = (n: number | undefined) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0);

/** Porcentaje de desperdicio efectivo para un insumo dado. */
export function wasteFactorFor(key: MaterialKey, settings: CalcSettings): number {
  const pct = settings.desperdicioDiferenciado
    ? (MATERIALES[key].desperdicioDefault ?? safe(settings.desperdicio))
    : safe(settings.desperdicio);
  return 1 + pct / 100;
}

/** Convierte kg de árido (arena, piedra, puzolana) a m³ usando su peso específico aparente. */
export function kgAM3Arido(key: MaterialKey, baseQty: number): number | undefined {
  const def = MATERIALES[key];
  if (!def.densidadKgM3 || def.unidad !== "kg" || baseQty <= 0) return undefined;
  return baseQty / def.densidadKgM3;
}

/** Factor trigonométrico sec(α) para convertir m² de techo en planta a m² reales inclinados. */
export function factorPendienteTecho(pendientePct: number): number {
  const p = safe(pendientePct) / 100;
  return Math.sqrt(1 + p * p);
}

export function plateaHormigonPorM2(task: TaskDef, espesorCm?: number): number {
  const base = task.materiales.hormigon_h21 ?? 0.1;
  if (typeof espesorCm !== "number" || !Number.isFinite(espesorCm) || espesorCm <= 0) {
    return base;
  }
  return espesorCm / 100;
}

function addMaterial(acc: Map<MaterialKey, number>, key: MaterialKey, qty: number) {
  acc.set(key, (acc.get(key) ?? 0) + (Number.isFinite(qty) && qty > 0 ? qty : 0));
}

export function calcPlateaVolumes(superficieM2: number, opts: PlateaOptions) {
  const q = safe(superficieM2);
  const espM = (opts.espesorCm && opts.espesorCm > 0 ? opts.espesorCm : 10) / 100;
  const volLosa = q * espM;
  const encMl = safe(opts.encMl);
  const encAnchoM = (opts.encAnchoCm && opts.encAnchoCm > 0 ? opts.encAnchoCm : 15) / 100;
  const encAltoM = (opts.encAltoCm && opts.encAltoCm > 0 ? opts.encAltoCm : 20) / 100;
  // Se descuenta el espesor de la losa para no duplicar el volumen superior de la viga.
  const encBajoLosaM = Math.max(0, encAltoM - espM);
  const volEnc = encMl * encAnchoM * encBajoLosaM;
  const volNeto = volLosa + volEnc;
  const fDesp = 1 + (typeof opts.desperdicioPct === "number" && opts.desperdicioPct >= 0 ? opts.desperdicioPct : 7) / 100;
  const volTotal = volNeto * fDesp;
  return { volLosa, volEnc, encBajoLosaCm: Math.round(encBajoLosaM * 1000) / 10, volNeto, volTotal, fDesp };
}

export function calcTask(
  task: TaskDef,
  cantidad: number,
  settings: CalcSettings,
  options?: {
    plateaEspesorCm?: number;
    plateaDosaje?: DosajeHormigonKey;
    platea?: PlateaOptions;
    h17Dosaje?: DosajeHormigonKey;
    pendientePct?: number;
    desperdicioPct?: number;
    espesorCm?: number;
    manos?: number;
    zocaloPegamento?: boolean;
    ventanaMedida?: number;
  },
): TaskResult {
  const qPlanta = safe(cantidad);
  const pendiente = TAREAS_TECHO_PENDIENTE.has(task.id) ? safe(options?.pendientePct) : 0;
  const q = pendiente > 0 ? qPlanta * factorPendienteTecho(pendiente) : qPlanta;
  const acc = new Map<MaterialKey, number>();

  const taskWasteFactor = (key: MaterialKey) => {
    if (options?.desperdicioPct !== undefined && Number.isFinite(options.desperdicioPct) && options.desperdicioPct >= 0) {
      return 1 + options.desperdicioPct / 100;
    }
    return wasteFactorFor(key, settings);
  };

  if (task.id === "platea_h21") {
    const opts: PlateaOptions = options?.platea ?? {
      espesorCm: options?.plateaEspesorCm ?? 10,
      ...(options?.plateaDosaje ? { dosaje: options.plateaDosaje } : {}),
      desperdicioPct: settings.desperdicio > 0 ? settings.desperdicio : 7,
      solapeMallaPct: 12,
    };
    const { volTotal } = calcPlateaVolumes(q, opts);
    const dosaje = opts.dosaje;
    if (dosaje) {
      const d = DOSAJES_HORMIGON[dosaje];
      addMaterial(acc, "cemento", volTotal * d.cemento);
      addMaterial(acc, "arena_gruesa", volTotal * d.arena_gruesa);
      addMaterial(acc, "piedra", volTotal * d.piedra);
      addMaterial(acc, "agua", volTotal * d.agua);
    } else {
      addMaterial(acc, "hormigon_h21", volTotal);
      if (opts.incluyeBomba) addMaterial(acc, "servicio_bomba", q > 0 ? 1 : 0);
    }

    const solape = opts.solapeMallaPct ?? 12;
    const areaUtilPanel = 7.2 * (1 - solape / 100);
    addMaterial(acc, "malla_sima_panel", areaUtilPanel > 0 ? q / areaUtilPanel : 0);
    addMaterial(acc, "nylon", q * 1.1);
    addMaterial(acc, "separadores", q * 4);

    const encMl = safe(opts.encMl);
    if (encMl > 0) {
      addMaterial(acc, "hierro_10", encMl * 4 * 1.06);
      addMaterial(acc, "hierro_6", encMl * 4.3 * 1.06);
      addMaterial(acc, "alambre_recocido", encMl * 0.08);
    }

    if (opts.incluyeEncofrado) {
      const perim =
        safe(opts.ancho) > 0 && safe(opts.largo) > 0
          ? 2 * (safe(opts.ancho) + safe(opts.largo))
          : encMl > 0
            ? encMl
            : q > 0
              ? Math.sqrt(q) * 4
              : 0;
      const espM = (opts.espesorCm && opts.espesorCm > 0 ? opts.espesorCm : 10) / 100;
      addMaterial(acc, "tablas", perim * espM * 1.1);
      addMaterial(acc, "tirantes", perim);
      addMaterial(acc, "clavos", perim * 0.05);
    }

    const materiales: MaterialLine[] = [...acc.entries()].map(([key, val]) => ({ key, cantidad: val }));
    return { task, cantidad: q, materiales, horasOficial: task.oficial * q, horasAyudante: task.ayudante * q };
  }

  const espBase = TAREAS_ESPESOR_BASE[task.id];
  const factorEspesor = espBase && safe(options?.espesorCm) > 0 ? safe(options?.espesorCm) / espBase : 1;
  const manosBase = TAREAS_PINTURA_MANOS_BASE[task.id];
  const factorManos = manosBase && safe(options?.manos) > 0 ? safe(options?.manos) / manosBase : 1;
  const ventMedida =
    task.id === "ventana_aluminio"
      ? (VENTANA_MEDIDAS.find((m) => m.value === (options?.ventanaMedida ?? 0)) ?? VENTANA_MEDIDAS[0])!
      : undefined;
  const factorVentana = ventMedida ? ventMedida.perimetro / 5.2 : 1;

  const entries: [string, number | undefined][] =
    task.id === "zocalo_granitico" && options?.zocaloPegamento
      ? [
          ["zocalo_granitico_ml", task.materiales.zocalo_granitico_ml ?? 1.05],
          ["pegamento_ceramico", 0.8],
          ["pastina", 0.05],
        ]
      : Object.entries(task.materiales);

  for (const [k, coef] of entries) {
    const key = k as MaterialKey;
    let efectivo = coef ?? 0;

    if (factorEspesor !== 1) efectivo *= factorEspesor;
    if (factorManos !== 1 && PINTURA_CAPA_PRINCIPAL.has(key)) efectivo *= factorManos;
    if (factorVentana !== 1 && key !== "ventana_aluminio_u") efectivo *= factorVentana;

    if (key === "hormigon_h17" && options?.h17Dosaje) {
      const volM3 = efectivo * q;
      const d = DOSAJES_HORMIGON[options.h17Dosaje];
      addMaterial(acc, "cemento", volM3 * d.cemento * taskWasteFactor("cemento"));
      addMaterial(acc, "arena_gruesa", volM3 * d.arena_gruesa * taskWasteFactor("arena_gruesa"));
      addMaterial(acc, "piedra", volM3 * d.piedra * taskWasteFactor("piedra"));
      addMaterial(acc, "agua", volM3 * d.agua * taskWasteFactor("agua"));
      continue;
    }

    addMaterial(acc, key, efectivo * q * taskWasteFactor(key));
  }

  const materiales: MaterialLine[] = [...acc.entries()].map(([key, val]) => ({ key, cantidad: val }));
  return {
    task,
    cantidad: q,
    materiales,
    horasOficial: task.oficial * q * factorManos,
    horasAyudante: task.ayudante * q * factorManos,
    ...(pendiente > 0 ? { pendientePct: pendiente, cantidadPlanta: qPlanta } : {}),
  };
}

export function plateaDosajeFromCantidades(cantidades: Cantidades): DosajeHormigonKey | undefined {
  const m = cantidades[PLATEA_MODO_KEY] ?? 0;
  if (m === 1) return "h21";
  if (m === 2) return "1:3:3";
  return undefined;
}

export function h17DosajeFromCantidades(cantidades: Cantidades): DosajeHormigonKey | undefined {
  const m = cantidades[H17_MODO_KEY] ?? 0;
  if (m === 1) return "1:3:3";
  return undefined;
}

export function taskOptionsFromCantidades(
  taskId: string,
  cantidades: Cantidades,
  h17Dosaje?: DosajeHormigonKey,
) {
  const despRaw = cantidades[taskDespKey(taskId)];
  const espRaw = cantidades[taskEspesorKey(taskId)];
  const manosRaw = cantidades[taskManosKey(taskId)];
  const pendRaw = cantidades[techoPendienteKey(taskId)];
  return {
    ...(h17Dosaje ? { h17Dosaje } : {}),
    ...(TAREAS_TECHO_PENDIENTE.has(taskId) && pendRaw !== undefined ? { pendientePct: pendRaw } : {}),
    ...(despRaw !== undefined && Number.isFinite(despRaw) && despRaw >= 0 ? { desperdicioPct: despRaw } : {}),
    ...(TAREAS_ESPESOR_BASE[taskId] && espRaw !== undefined && espRaw > 0 ? { espesorCm: espRaw } : {}),
    ...(TAREAS_PINTURA_MANOS_BASE[taskId] && manosRaw !== undefined && manosRaw > 0 ? { manos: manosRaw } : {}),
    ...(taskId === "zocalo_granitico" && (cantidades[ZOCALO_PEGAMENTO_KEY] ?? 0) === 1
      ? { zocaloPegamento: true }
      : {}),
    ...(taskId === "ventana_aluminio" && cantidades[VENTANA_MEDIDA_KEY] !== undefined
      ? { ventanaMedida: cantidades[VENTANA_MEDIDA_KEY] }
      : {}),
  };
}

export function calcAll(cantidades: Cantidades, settings: CalcSettings): TaskResult[] {
  const platea = plateaOptionsFromCantidades(cantidades);
  const h17Dosaje = h17DosajeFromCantidades(cantidades);
  return TAREAS.map((t) => {
    if (t.id === "platea_h21") {
      return calcTask(t, cantidades[t.id] ?? 0, settings, { platea });
    }
    const opts = taskOptionsFromCantidades(t.id, cantidades, t.materiales.hormigon_h17 ? h17Dosaje : undefined);
    return calcTask(t, cantidades[t.id] ?? 0, settings, opts);
  }).filter((r) => r.cantidad > 0);
}

export interface CommercialQty {
  cantidad: number;
  unidad: string;
}

/** Descompone un volumen en litros en envases comerciales estándar (20 L, 10 L, 4 L, 1 L). */
export function formatLatas(litrosBase: number): { litrosTotal: number; detalle: string } {
  let rem = Math.ceil(safe(litrosBase));
  if (rem <= 0) return { litrosTotal: 0, detalle: "0 L" };
  let c20 = Math.floor(rem / 20);
  rem %= 20;
  let c10 = 0;
  let c4 = 0;
  let c1 = 0;
  if (rem >= 16) {
    c20 += 1;
  } else {
    c10 = Math.floor(rem / 10);
    rem %= 10;
    if (rem >= 8) {
      c10 += 1;
    } else {
      c4 = Math.floor(rem / 4);
      rem %= 4;
      if (rem === 3) c4 += 1;
      else c1 = rem;
    }
  }
  const partes: string[] = [];
  if (c20 > 0) partes.push(`${c20}×20 L`);
  if (c10 > 0) partes.push(`${c10}×10 L`);
  if (c4 > 0) partes.push(`${c4}×4 L`);
  if (c1 > 0) partes.push(`${c1}×1 L`);
  const litrosTotal = c20 * 20 + c10 * 10 + c4 * 4 + c1;
  return { litrosTotal, detalle: partes.join(" + ") };
}

/** Convierte una cantidad base a unidad comercial, redondeando hacia arriba. */
export function toCommercial(key: MaterialKey, base: number, settings: CalcSettings): CommercialQty {
  const def = MATERIALES[key];
  const c = def.comercial;
  if (base <= 0) return { cantidad: 0, unidad: def.unidad };
  switch (c.kind) {
    case "bolsa": {
      const kg = key === "cemento" ? settings.bolsaCemento : c.kg;
      return { cantidad: Math.ceil(base / kg), unidad: `bolsas ${kg} kg` };
    }
    case "tonelada":
      return { cantidad: Math.ceil((base / 1000) * 10) / 10, unidad: "t" };
    case "barra": {
      const m = settings.barraHierro > 0 ? settings.barraHierro : c.metros;
      return { cantidad: Math.ceil(base / m), unidad: `barras ${m} m` };
    }
    case "pieza":
      return { cantidad: Math.ceil(base / c.largo), unidad: c.label };
    case "rollo":
      return { cantidad: Math.ceil(base / c.ancho), unidad: c.label };
    case "medio_m3":
      return { cantidad: Math.ceil(base * 2) / 2, unidad: "m³" };
    case "pie2":
      return { cantidad: Math.ceil(base * 10.764), unidad: "p²" };
    case "panel":
      return { cantidad: Math.ceil(base), unidad: "paneles" };
    case "latas": {
      const { litrosTotal, detalle } = formatLatas(base);
      return { cantidad: litrosTotal, unidad: `L (${detalle})` };
    }
    case "unidad":
      return { cantidad: Math.ceil(base * 100) / 100, unidad: def.unidad };
  }
}

export interface ConsolidatedLine {
  key: MaterialKey;
  base: number;
  /** Equivalente en m³ cuando el material es un árido con densidad aparente definida. */
  m3?: number;
  comercial: CommercialQty;
  costo: number;
}

/** Pedido de corralón: suma los insumos de todas las tareas. */
export function consolidate(results: TaskResult[], settings: CalcSettings): ConsolidatedLine[] {
  const acc = new Map<MaterialKey, number>();
  for (const r of results) for (const m of r.materiales) acc.set(m.key, (acc.get(m.key) ?? 0) + m.cantidad);
  const order = Object.keys(MATERIALES) as MaterialKey[];
  return order
    .filter((k) => (acc.get(k) ?? 0) > 0)
    .map((k) => {
      const base = acc.get(k) ?? 0;
      const comercial = toCommercial(k, base, settings);
      const m3 = kgAM3Arido(k, base);
      return {
        key: k,
        base,
        ...(m3 !== undefined ? { m3 } : {}),
        comercial,
        costo: comercial.cantidad * safe(settings.precios[k]),
      };
    });
}

/** Ítem del pedido que no está en la planilla: flete, lluvia, un servicio puntual. */
export interface LineaSuelta {
  id: string;
  nombre: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
}

export function costoLineasSueltas(sueltas: LineaSuelta[]): number {
  return sueltas.reduce((s, l) => s + safe(l.cantidad) * safe(l.precioUnitario), 0);
}

export interface ResumenRubro {
  rubro: RubroKey;
  horasOficial: number;
  horasAyudante: number;
  costoManoObra: number;
}

export function laborByRubro(results: TaskResult[], settings: CalcSettings): ResumenRubro[] {
  const map = new Map<RubroKey, ResumenRubro>();
  for (const r of results) {
    const cur = map.get(r.task.rubro) ?? { rubro: r.task.rubro, horasOficial: 0, horasAyudante: 0, costoManoObra: 0 };
    cur.horasOficial += r.horasOficial;
    cur.horasAyudante += r.horasAyudante;
    cur.costoManoObra = cur.horasOficial * safe(settings.valorHoraOficial) + cur.horasAyudante * safe(settings.valorHoraAyudante);
    map.set(r.task.rubro, cur);
  }
  return [...map.values()];
}

export interface Totales {
  horasOficial: number;
  horasAyudante: number;
  costoMateriales: number;
  costoSueltas: number;
  costoManoObra: number;
  total: number;
}

export function totals(
  results: TaskResult[],
  settings: CalcSettings,
  sueltas: LineaSuelta[] = [],
): Totales {
  const horasOficial = results.reduce((s, r) => s + r.horasOficial, 0);
  const horasAyudante = results.reduce((s, r) => s + r.horasAyudante, 0);
  const costoMateriales = consolidate(results, settings).reduce((s, l) => s + l.costo, 0);
  const costoSueltas = costoLineasSueltas(sueltas);
  const costoManoObra = horasOficial * safe(settings.valorHoraOficial) + horasAyudante * safe(settings.valorHoraAyudante);
  return { horasOficial, horasAyudante, costoMateriales, costoSueltas, costoManoObra, total: costoMateriales + costoSueltas + costoManoObra };
}

export interface AuditoriaM2 {
  cementoKgM2: number;
  calKgM2: number;
  aceroKgM2: number;
  horasTotalesM2: number;
  m3AridosTotales: number;
  pesoAridosTon: number;
}

const PESO_LINEAL_ACERO: Partial<Record<MaterialKey, number>> = {
  hierro_6: 0.222,
  hierro_8: 0.395,
  hierro_10: 0.617,
  hierro_12: 0.888,
  hierro_16: 1.578,
  acero_adn420: 1,
};

/** Indicadores globales de auditoría por m² cubierto (ref. Chandías Ap. III.b). */
export function auditoriaPorM2(results: TaskResult[], settings: CalcSettings, superficieM2: number): AuditoriaM2 {
  const lines = consolidate(results, settings);
  const get = (k: MaterialKey) => lines.find((l) => l.key === k)?.base ?? 0;
  const sup = safe(superficieM2);

  const cementoTotal = get("cemento");
  const calTotal = get("cal_hidraulica") + get("cal_aerea");
  let aceroTotal = 0;
  for (const [k, peso] of Object.entries(PESO_LINEAL_ACERO)) {
    aceroTotal += get(k as MaterialKey) * (peso ?? 0);
  }
  const horasTotales = results.reduce((s, r) => s + r.horasOficial + r.horasAyudante, 0);

  let m3AridosTotales = 0;
  let pesoAridosTon = 0;
  for (const l of lines) {
    if (l.m3 !== undefined) {
      m3AridosTotales += l.m3;
      pesoAridosTon += l.base / 1000;
    } else if (l.key === "cascote") {
      m3AridosTotales += l.base;
      pesoAridosTon += (l.base * (MATERIALES.cascote.densidadKgM3 ?? 1250)) / 1000;
    }
  }

  return {
    cementoKgM2: sup > 0 ? cementoTotal / sup : 0,
    calKgM2: sup > 0 ? calTotal / sup : 0,
    aceroKgM2: sup > 0 ? aceroTotal / sup : 0,
    horasTotalesM2: sup > 0 ? horasTotales / sup : 0,
    m3AridosTotales,
    pesoAridosTon,
  };
}

/** Cómputo paramétrico: escala las cantidades del proyecto modelo (83,48 m²) a una nueva superficie. */
export function parametric(superficie: number): Cantidades {
  const k = safe(superficie) / SUPERFICIE_MODELO;
  const out: Cantidades = {};
  for (const t of TAREAS) if (t.modelo > 0) out[t.id] = Math.round(t.modelo * k * 100) / 100;
  return out;
}

export function modeloCantidades(): Cantidades {
  return parametric(SUPERFICIE_MODELO);
}

// ---------- Duración estimada por cuadrillas (Chandías Cap. 21.b) ----------

export interface DuracionEstimada {
  cuadrillas: number;
  jornadaHs: number;
  horasPico: number;
  diasHabiles: number;
  semanas: number;
}

export function calcDuracion(
  horasOficial: number,
  horasAyudante: number,
  cuadrillas = 1,
  jornadaHs = 8,
): DuracionEstimada {
  const c = Math.max(1, Math.round(safe(cuadrillas) || 1));
  const j = safe(jornadaHs) > 0 ? jornadaHs : 8;
  const horasPico = Math.max(safe(horasOficial), safe(horasAyudante));
  const diasHabiles = horasPico > 0 ? Math.ceil(horasPico / (j * c)) : 0;
  const semanas = diasHabiles > 0 ? Math.round((diasHabiles / 5) * 10) / 10 : 0;
  return { cuadrillas: c, jornadaHs: j, horasPico, diasHabiles, semanas };
}

// ---------- Planilla de locales (Chandías Ap. III.a) ----------

export interface LocalItem {
  id: string;
  nombre: string;
  largo: number;
  ancho: number;
  alto: number;
  puertas: number;
  ventanas: number;
  vanosExtraM2?: number;
}

export interface LocalCalc {
  id: string;
  nombre: string;
  superficie: number;
  perimetroZocalo: number;
  areaVanos: number;
  murosNetos: number;
}

export interface ResumenLocales {
  superficieTotal: number;
  perimetroZocaloTotal: number;
  areaVanosTotal: number;
  murosNetosTotal: number;
  porLocal: LocalCalc[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function calcPlanillaLocales(locales: LocalItem[]): ResumenLocales {
  const porLocal: LocalCalc[] = locales.map((l) => {
    const L = safe(l.largo);
    const A = safe(l.ancho);
    const H = safe(l.alto);
    const sup = L * A;
    const perim = L > 0 && A > 0 ? 2 * (L + A) : 0;
    const zocalo = Math.max(0, perim - safe(l.puertas) * 0.85);
    const vanos = safe(l.puertas) * 1.6 + safe(l.ventanas) * 1.8 + safe(l.vanosExtraM2);
    const muros = Math.max(0, perim * H - vanos);
    return {
      id: l.id,
      nombre: l.nombre,
      superficie: r2(sup),
      perimetroZocalo: r2(zocalo),
      areaVanos: r2(vanos),
      murosNetos: r2(muros),
    };
  });
  return {
    superficieTotal: r2(porLocal.reduce((s, x) => s + x.superficie, 0)),
    perimetroZocaloTotal: r2(porLocal.reduce((s, x) => s + x.perimetroZocalo, 0)),
    areaVanosTotal: r2(porLocal.reduce((s, x) => s + x.areaVanos, 0)),
    murosNetosTotal: r2(porLocal.reduce((s, x) => s + x.murosNetos, 0)),
    porLocal,
  };
}

// ---------- Presupuesto opcional (Chandías Cap. 20.1, págs. 333-353) ----------

export type AlcancePresupuesto = "completo" | "solo_mano_obra";

export interface PresupuestoItem {
  id: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  horasOficial: number;
  horasAyudante: number;
  costoMateriales: number;
  costoManoObra: number;
  incluido: boolean;
}

export interface PresupuestoConfig {
  alcance: AlcancePresupuesto;
  cargasSocialesPct: number;
  gastosGeneralesPct: number;
  beneficioPct: number;
  eventualidadPct: number;
  imprevistosPct: number;
  seguridadHigienePct: number;
  iibbPct: number;
  ivaPct: 0 | 10.5 | 21;
  costoSueltas: number;
  items: PresupuestoItem[];
  copiadoEn?: string;
}

export const DEFAULT_PRESUPUESTO_CONFIG: PresupuestoConfig = {
  alcance: "completo",
  cargasSocialesPct: 0,
  gastosGeneralesPct: 10,
  beneficioPct: 10,
  eventualidadPct: 3,
  imprevistosPct: 5,
  seguridadHigienePct: 1,
  iibbPct: 3,
  ivaPct: 0,
  costoSueltas: 0,
  items: [],
};

export interface PresupuestoResumen {
  materialesBase: number;
  manoObraBase: number;
  cargasSociales: number;
  manoObraConCargas: number;
  costoDirecto: number;
  gastosGenerales: number;
  subtotalABC: number;
  beneficio: number;
  eventualidad: number;
  imprevistos: number;
  seguridadHigiene: number;
  subtotalAntesImpuestos: number;
  iibb: number;
  iva: number;
  precioFinal: number;
  coeficienteK: number;
  precioPorM2: number;
}

/** Construye los ítems del presupuesto copiando las tareas computadas sin inflar el redondeo comercial. */
export function buildPresupuestoItemsFromCalc(
  results: TaskResult[],
  settings: CalcSettings,
): PresupuestoItem[] {
  const consolidado = consolidate(results, settings);
  const costoPorMat = new Map<MaterialKey, number>();
  const baseTotalPorMat = new Map<MaterialKey, number>();

  for (const l of consolidado) {
    costoPorMat.set(l.key, l.costo);
    baseTotalPorMat.set(l.key, l.base);
  }

  return results.map((r) => {
    let costoMat = 0;
    for (const m of r.materiales) {
      const baseTot = baseTotalPorMat.get(m.key) ?? 0;
      const costoTot = costoPorMat.get(m.key) ?? 0;
      if (baseTot > 0 && costoTot > 0) {
        costoMat += costoTot * (m.cantidad / baseTot);
      }
    }
    const costoMO =
      r.horasOficial * safe(settings.valorHoraOficial) +
      r.horasAyudante * safe(settings.valorHoraAyudante);

    return {
      id: r.task.id,
      descripcion: r.task.nombre,
      unidad: r.task.unidad,
      cantidad: r2(r.cantidad),
      horasOficial: r2(r.horasOficial),
      horasAyudante: r2(r.horasAyudante),
      costoMateriales: r2(costoMat),
      costoManoObra: r2(costoMO),
      incluido: true,
    };
  });
}

export function calcPresupuesto(
  config: PresupuestoConfig,
  superficieM2 = 0,
): PresupuestoResumen {
  const activos = config.items.filter((i) => i.incluido);
  const materialesBase =
    config.alcance === "completo"
      ? activos.reduce((s, i) => s + safe(i.costoMateriales), 0) + safe(config.costoSueltas)
      : 0;
  const manoObraBase = activos.reduce((s, i) => s + safe(i.costoManoObra), 0);
  const cargasSociales = manoObraBase * (safe(config.cargasSocialesPct) / 100);
  const manoObraConCargas = manoObraBase + cargasSociales;
  const costoDirecto = materialesBase + manoObraConCargas;
  const gastosGenerales = costoDirecto * (safe(config.gastosGeneralesPct) / 100);
  const subtotalABC = costoDirecto + gastosGenerales;
  const beneficio = subtotalABC * (safe(config.beneficioPct) / 100);
  const eventualidad = subtotalABC * (safe(config.eventualidadPct) / 100);
  const imprevistos = subtotalABC * (safe(config.imprevistosPct) / 100);
  const seguridadHigiene = subtotalABC * (safe(config.seguridadHigienePct) / 100);
  const subtotalAntesImpuestos =
    subtotalABC + beneficio + eventualidad + imprevistos + seguridadHigiene;
  const iibb = subtotalAntesImpuestos * (safe(config.iibbPct) / 100);
  const iva = (subtotalAntesImpuestos + iibb) * (safe(config.ivaPct) / 100);
  const precioFinal = subtotalAntesImpuestos + iibb + iva;
  const coeficienteK = costoDirecto > 0 ? precioFinal / costoDirecto : 0;
  const sup = safe(superficieM2);
  const precioPorM2 = sup > 0 ? precioFinal / sup : 0;

  return {
    materialesBase: r2(materialesBase),
    manoObraBase: r2(manoObraBase),
    cargasSociales: r2(cargasSociales),
    manoObraConCargas: r2(manoObraConCargas),
    costoDirecto: r2(costoDirecto),
    gastosGenerales: r2(gastosGenerales),
    subtotalABC: r2(subtotalABC),
    beneficio: r2(beneficio),
    eventualidad: r2(eventualidad),
    imprevistos: r2(imprevistos),
    seguridadHigiene: r2(seguridadHigiene),
    subtotalAntesImpuestos: r2(subtotalAntesImpuestos),
    iibb: r2(iibb),
    iva: r2(iva),
    precioFinal: r2(precioFinal),
    coeficienteK: Math.round(coeficienteK * 1000) / 1000,
    precioPorM2: r2(precioPorM2),
  };
}
