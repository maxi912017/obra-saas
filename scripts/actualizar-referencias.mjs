/**
 * Regenera src/lib/referencias-generado.ts desde el catálogo abierto
 * cerptech/cerp-items-data (bundle Argentina).
 *
 *   bun run scripts/actualizar-referencias.mjs                 # pide la red
 *   bun run scripts/actualizar-referencias.mjs --from a.json   # usa un JSON local
 *
 * El MAPEO de materiales es humano y queda declarado acá; la máquina solo aporta
 * los VALORES y su edición. Así el diff de cada actualización es verificable y
 * ningún precio entra sin unidad conocida.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "https://raw.githubusercontent.com/cerptech/cerp-items-data/master/ar";

const MANO_DE_OBRA = [
  { clave: "ayudante", id: "mo-ar-ayudante-cct-76-75" },
  { clave: "medio_oficial", id: "mo-ar-medio-oficial-cct-76-75" },
  { clave: "oficial", id: "mo-ar-oficial-cct-76-75" },
  { clave: "oficial_especializado", id: "mo-ar-oficial-especializado-cct-76-75" },
  { clave: "sereno", id: "mo-ar-sereno-cct-76-75" },
];

/**
 * clave de la app -> ítem del catálogo. `factor` pasa el valor de la fuente a ARS
 * por la UNIDAD BASE de la planilla (kg, u, ml, m², m³). `nota` declara toda
 * suposición y se muestra en pantalla.
 */
const MATERIALES = [
  { clave: "cemento", id: "mt-ar-cemento-portland-compuesto-cpc40-en-bolsa-de-50-kg", factor: 1 / 50, nota: "la fuente precio la bolsa de 50 kg" },
  { clave: "cal_hidraulica", id: "mt-ar-cal-hidraulica-en-polvo-por-kg", factor: 1 },
  { clave: "cal_aerea", id: "mt-ar-cal-hidratada-en-bolsa-de-25-kg", factor: 1 / 25, nota: "la fuente precio la bolsa de 25 kg" },
  { clave: "arena_gruesa", id: "mt-ar-arena-gruesa-a-granel", factor: 1 / 1500, nota: "densidad asumida 1,50 t/m³" },
  { clave: "arena_fina", id: "mt-ar-arena-fina-a-granel", factor: 1 / 1500, nota: "densidad asumida 1,50 t/m³" },
  { clave: "piedra", id: "mt-ar-piedra-partida-6-a-20-mm-a-granel", factor: 1 / 1600, nota: "densidad asumida 1,60 t/m³" },
  { clave: "cascote", id: "mt-ar-cascote-de-ladrillo-triturado-a-granel", factor: 1 },
  { clave: "ladrillo_comun", id: "mt-ar-ladrillo-comun-de-tierra-cocida-25x12x5-cm", factor: 1 },
  { clave: "ladrillo_comun_02", id: "mt-ar-ladrillo-comun-de-tierra-cocida-25x12x5-cm", factor: 1 },
  { clave: "ladrillo_hueco_18", id: "mt-ar-ladrillo-ceramico-portante-18x19x33-cm", factor: 1 },
  { clave: "hierro_8", id: "mt-ar-hierro-nervurado-adn-420-diametro-8-mm-en-barra-de-12-m", factor: 1 / 12, nota: "la fuente precio la barra de 12 m" },
  { clave: "hierro_6", id: "mt-ar-hierro-nervurado-adn-420-diametro-6-mm-en-barra-de-12-m", factor: 1 / 12, nota: "la fuente precio la barra de 12 m" },
  { clave: "clavos", id: "mt-ar-clavos-de-punta-paris-de-2-pulgadas", factor: 1 },
  { clave: "tablas", id: "mt-ar-amortizacion-de-madera-de-encofrado", factor: 1, nota: "amortización de encofrado, no compra de madera" },
  { clave: "tirantes", id: "mt-ar-tirante-de-1x1-pulgada-con-chanfle", factor: 1 },
  { clave: "viguetas", id: "mt-ar-vigueta-pretensada-de-hormigon-para-losa-en-pieza-de-4-m", factor: 1, nota: "pieza de 4 m" },
  { clave: "plastes", id: "mt-ar-ladrillo-ceramico-para-losa-alivianada-de-16-5-cm", factor: 1, nota: "cerámico de losa; verificá el formato" },
  { clave: "malla_sima_m2", id: "mt-ar-malla-de-acero-soldada-4-2-mm-15x15-cm", factor: 1, nota: "malla soldada ø4,2 mm 15x15" },
  { clave: "malla_sima_panel", id: "mt-ar-malla-de-acero-soldada-4-2-mm-15x15-cm", factor: 7.2, nota: "panel de 3 x 2,4 m = 7,2 m²" },
  { clave: "tornillos_techo", id: "mt-ar-tornillo-autoperforante-14x1-pulgada", factor: 1 },
  { clave: "chapa_sinusoidal", id: "mt-ar-chapa-sinusoidal-galvanizada-n-25", factor: 1 },
  { clave: "machimbre", id: "mt-ar-machimbre-de-1x4-pulgadas", factor: 1 },
  { clave: "alfajias", id: "mt-ar-alfajia-de-pino-de-1x3-pulgadas", factor: 1, nota: "la fuente usa 1x3 pulgadas" },
  { clave: "membrana", id: "mt-ar-membrana-asfaltica-de-4-mm-con-terminacion-de-aluminio", factor: 1 },
  { clave: "ceramico_piso", id: "mt-ar-ceramico-esmaltado-para-piso-51x51-cm", factor: 1, nota: "formato 51x51 de referencia" },
  { clave: "ceramico_revest", id: "mt-ar-revestimiento-ceramico-esmaltado-blanco-20x30-cm", factor: 1 },
  { clave: "pegamento_ceramico", id: "mt-ar-adhesivo-cementicio-impermeable-para-ceramicos-por-kg", factor: 1 },
  { clave: "pastina", id: "mt-ar-pastina-para-juntas", factor: 1 },
  { clave: "mosaico_granitico", id: "mt-ar-mosaico-granitico-30x30-cm", factor: 1 },
  { clave: "hormigon_h21", id: "mt-ar-hormigon-elaborado-h-21-puesto-en-obra", factor: 1, nota: "puesto en obra" },
  { clave: "nylon", id: "mt-ar-film-de-polietileno-de-200-micrones", factor: 1 },
];

const ZONA_ETIQUETA = { A: "Zona A", B: "Zona B", C: "Zona C", "C-AUSTRAL": "Zona C Austral" };

const arg = process.argv.slice(2);
const local = arg[arg.indexOf("--from") + 1] || null;

async function bajar(ruta) {
  const r = await fetch(`${BASE}/${ruta}`);
  if (!r.ok) throw new Error(`No se pudo bajar ${ruta}: HTTP ${r.status}`);
  return await r.text();
}

const texto = local ? readFileSync(local, "utf8") : await bajar("basicos.json");
const version = local ? "(archivo local)" : ((await bajar("VERSION").catch(() => "")) || "").trim();
const basicos = JSON.parse(texto);
const porId = new Map(basicos.items.map((i) => [i.id, i]));
const ultimo = (lista) => lista.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).pop();
const deTipo = (item, kind, zona) =>
  ultimo((item.prices || []).filter((p) => p.kind === kind && p.currency === "ARS" && p.scope?.zone === zona));

const oficial = porId.get("mo-ar-oficial-cct-76-75");
if (!oficial) throw new Error("El catálogo descargado no trae la escala UOCRA (mo-ar-oficial-cct-76-75).");
const jornalRef = deTipo(oficial, "list", "A");
const empresaRef = deTipo(oficial, "curated", "A");
const COEFICIENTE_CARGAS =
  jornalRef && empresaRef ? Math.round((empresaRef.value / jornalRef.value) * 1000) / 1000 : 2.135;

const zonas = [
  ...new Set(
    (oficial.prices || []).filter((p) => p.scope?.zone && p.kind === "list").map((p) => p.scope.zone),
  ),
];

const categorias = MANO_DE_OBRA.map(({ clave, id }) => {
  const item = porId.get(id);
  if (!item) throw new Error(`Falta el ítem ${id}`);
  const porZona = {};
  for (const z of zonas) {
    const lista = deTipo(item, "list", z);
    if (!lista) continue;
    const empresa = deTipo(item, "curated", z);
    porZona[z] = {
      jornal: Math.round(lista.value),
      costoEmpresa: Math.round(empresa ? empresa.value : lista.value * COEFICIENTE_CARGAS),
    };
  }
  return {
    clave,
    nombre: item.summary.replace(/\s*\(CCT 76\/75\)/, ""),
    unidad: item.unit === "mes" ? "mes" : "h",
    edicion: ultimo((item.prices || []).filter((p) => p.kind === "list")).date,
    porZona,
  };
});

const materiales = [];
for (const m of MATERIALES) {
  const item = porId.get(m.id);
  if (!item) {
    console.warn(`  sin ítem: ${m.clave} -> ${m.id}`);
    continue;
  }
  const p = ultimo((item.prices || []).filter((x) => x.currency === "ARS"));
  if (!p) {
    console.warn(`  sin precio ARS: ${m.clave} (${item.summary})`);
    continue;
  }
  materiales.push({
    clave: m.clave,
    nombre: item.summary,
    fuenteUnidad: item.unit,
    valorFuente: p.value,
    factor: m.factor,
    precioUnidadBase: Math.round(p.value * m.factor * 100) / 100,
    edicion: p.date,
    ...(m.nota ? { nota: m.nota } : {}),
  });
}

const edicionMO = categorias.map((c) => c.edicion).sort().pop();
const j = (v) => JSON.stringify(v);

const salida = `// GENERATED por scripts/actualizar-referencias.mjs — no editar a mano.
// Fuente: cerptech/cerp-items-data v${version} (bundle ar/), edición ${edicionMO}.

export const CERP_AR_LICENCIA =
  "Datos de referencia de cerptech/cerp-items-data (v${version}). Escala salarial CCT 76/75 (UOCRA — CAMARCO/FAEC) homologada por la Secretaría de Trabajo; precios de materiales de Revista CIFRAS. Estructura y curación: CERP Tech. Uso con atribución.";

export const EDICION_REFERENCIAS = "${edicionMO}";

/** Horas de la jornada legal: sirve para pasar jornal/hora <-> costo/día. */
export const JORNADA_HORAS = 8;

/** Incidencia de cargas sociales sobre el jornal (CAMARCO), derivada de la fuente. */
export const COEFICIENTE_CARGAS_SOCIALES = ${COEFICIENTE_CARGAS};

export type ZonaSalarial = ${zonas.map((z) => j(z)).join(" | ")};

export const ZONAS_SALARIALES: { clave: ZonaSalarial; etiqueta: string }[] = [
${zonas.map((z) => `  { clave: ${j(z)}, etiqueta: ${j(ZONA_ETIQUETA[z] ?? z)} },`).join("\n")}
];

export interface CategoriaUocra {
  clave: string;
  nombre: string;
  /** "h" = valor por hora; "mes" = monto mensual (sereno). */
  unidad: "h" | "mes";
  edicion: string;
  porZona: Partial<Record<ZonaSalarial, { jornal: number; costoEmpresa: number }>>;
}

export const CATEGORIAS_UOCRA: CategoriaUocra[] = [
${categorias.map((c) => `  ${j(c)},`).join("\n")}
];

export interface PrecioReferencia {
  /** Clave de MaterialKey de la planilla. */
  clave: string;
  nombre: string;
  fuenteUnidad: string;
  valorFuente: number;
  factor: number;
  /** ARS por la unidad base de la planilla (kg, u, ml, m², m³). */
  precioUnidadBase: number;
  edicion: string;
  nota?: string;
}

export const PRECIOS_REFERENCIA: PrecioReferencia[] = [
${materiales.map((m) => `  ${j(m)},`).join("\n")}
];
`;

const destino = join(RAIZ, "src", "lib", "referencias-generado.ts");
writeFileSync(destino, salida, "utf8");
console.log(
  `OK ${destino}: ${materiales.length} materiales con referencia, ${categorias.length} categorías UOCRA, zonas ${zonas.join("/")}, coeficiente cargas ${COEFICIENTE_CARGAS}.`,
);
