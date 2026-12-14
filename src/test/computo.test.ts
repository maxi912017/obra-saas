import { describe, expect, it } from "vitest";
import {
  auditoriaPorM2,
  buildPresupuestoItemsFromCalc,
  calcAll,
  calcDuracion,
  calcPlanillaLocales,
  calcPresupuesto,
  calcTask,
  consolidate,
  DEFAULT_PRESUPUESTO_CONFIG,
  DEFAULT_SETTINGS,
  factorPendienteTecho,
  formatLatas,
  kgAM3Arido,
  parametric,
  PLATEA_BOMBA_KEY,
  PLATEA_DESP_KEY,
  PLATEA_ENC_ALTO_KEY,
  PLATEA_ENC_ANCHO_KEY,
  PLATEA_ENC_ML_KEY,
  PLATEA_ENCOFRADO_KEY,
  PLATEA_MODO_KEY,
  PLATEA_SOLAPE_MALLA_KEY,
  taskDespKey,
  taskEspesorKey,
  taskManosKey,
  techoPendienteKey,
  toCommercial,
  totals,
  ZOCALO_PEGAMENTO_KEY,
} from "@/lib/computo/calc";
import { calcDimTotal } from "@/components/app/MiniCalcDimensional";
import { TAREAS } from "@/lib/computo/data";

const task = (id: string) => {
  const t = TAREAS.find((x) => x.id === id);
  if (!t) throw new Error(id);
  return t;
};

describe("cómputo según la planilla + Chandías", () => {
  it("tiene las 75 tareas (63 anteriores + 12 nuevas variantes)", () => {
    expect(TAREAS).toHaveLength(75);
  });

  it("mampostería portante 18x19x33: 65,28 m² da los totales de la planilla", () => {
    const r = calcTask(task("mamp_cer_18_port"), 65.28, DEFAULT_SETTINGS);
    const get = (k: string) => r.materiales.find((m) => m.key === k)?.cantidad ?? 0;
    expect(get("cal_hidraulica")).toBeCloseTo(391.68);
    expect(get("cemento")).toBeCloseTo(365.568);
    expect(get("arena_gruesa")).toBeCloseTo(1632);
    expect(get("ladrillo_hueco_18")).toBeCloseTo(979.2);
    expect(r.horasOficial).toBeCloseTo(52.224);
    expect(r.horasAyudante).toBeCloseTo(45.696);
  });

  it("encadenado 131,31 ml: hierro del 8 = 525,24 ml y cemento corregido 12 kg/ml", () => {
    const r = calcTask(task("encadenado"), 131.31, DEFAULT_SETTINGS);
    expect(r.materiales.find((m) => m.key === "hierro_8")?.cantidad).toBeCloseTo(525.24);
    expect(r.materiales.find((m) => m.key === "cemento")?.cantidad).toBeCloseTo(131.31 * 12);
  });

  it("aplica el desperdicio global a materiales pero no a la mano de obra", () => {
    const r = calcTask(task("carpeta_hidrofuga"), 10, { ...DEFAULT_SETTINGS, desperdicio: 10 });
    expect(r.materiales.find((m) => m.key === "cemento")?.cantidad).toBeCloseTo(88);
    expect(r.horasOficial).toBeCloseTo(5.5);
  });

  it("aplica desperdicio diferenciado por material (Chandías)", () => {
    const r = calcTask(task("carpeta_hidrofuga"), 10, { ...DEFAULT_SETTINGS, desperdicioDiferenciado: true });
    expect(r.materiales.find((m) => m.key === "cemento")?.cantidad).toBeCloseTo(80 * 1.03);
    expect(r.materiales.find((m) => m.key === "arena_gruesa")?.cantidad).toBeCloseTo(240 * 1.05);
  });

  it("corrige bugs de la planilla original (grueso, cimiento_hs, mamp_visto, contrapiso, cielorraso_cal)", () => {
    const grueso = task("grueso_int");
    expect(grueso.oficial).toBeCloseTo(0.52);
    expect(grueso.ayudante).toBeCloseTo(0.38);
    expect(task("cimiento_hs").materiales.arena_gruesa).toBe(640);
    expect(task("mamp_visto").materiales.cemento).toBe(7.4);
    expect(task("contrapiso").oficial).toBeCloseTo(0.35);
    expect(task("cielorraso_cal").materiales.cascote).toBeUndefined();
  });

  it("platea en 0 m² muestra igual todos los insumos en cero (no solo mano de obra)", () => {
    const r = calcTask(task("platea_h21"), 0, DEFAULT_SETTINGS);
    const keys = r.materiales.map((m) => m.key);
    expect(keys).toContain("hormigon_h21");
    expect(keys).toContain("malla_sima_panel");
    expect(keys).toContain("nylon");
    expect(keys).toContain("separadores");
    expect(r.materiales.every((m) => m.cantidad === 0)).toBe(true);
  });

  it("platea modular: losa + encadenado + armadura + encofrado + bomba + solape malla + hormigón en obra", () => {
    const res = calcAll(
      {
        platea_h21: 100,
        [PLATEA_MODO_KEY]: 1,
        [PLATEA_ENC_ML_KEY]: 40,
        [PLATEA_ENC_ANCHO_KEY]: 15,
        [PLATEA_ENC_ALTO_KEY]: 20,
        [PLATEA_DESP_KEY]: 10,
        [PLATEA_SOLAPE_MALLA_KEY]: 15,
        [PLATEA_ENCOFRADO_KEY]: 1,
      },
      DEFAULT_SETTINGS,
    );
    const r = res[0];
    if (!r) throw new Error("sin resultado");
    const get = (k: string) => r.materiales.find((m) => m.key === k)?.cantidad ?? 0;
    // Losa 100 * 0.10 = 10 m³ + Encadenado bajo losa 40 * 0.15 * (0.20 - 0.10) = 0.6 m³ = 10.6 m³ * 1.10 = 11.66 m³
    const vol = (10 + 0.6) * 1.1;
    expect(get("hormigon_h21")).toBe(0);
    expect(get("cemento")).toBeCloseTo(vol * 350);
    expect(get("arena_gruesa")).toBeCloseTo(vol * 840);
    expect(get("piedra")).toBeCloseTo(vol * 1250);
    expect(get("agua")).toBeCloseTo(vol * 175);
    expect(get("hierro_10")).toBeGreaterThan(0);
    expect(get("hierro_6")).toBeGreaterThan(0);
    expect(get("tablas")).toBeGreaterThan(0);
    // Malla: 100 / (7.2 * 0.85) = 16.34 -> 17 paneles
    expect(toCommercial("malla_sima_panel", get("malla_sima_panel"), DEFAULT_SETTINGS)).toEqual({
      cantidad: 17,
      unidad: "paneles",
    });
    expect(r.horasOficial).toBeCloseTo(45);
    expect(r.horasAyudante).toBeCloseTo(65);

    // Con elaborado + bomba
    const resElab = calcAll({ platea_h21: 50, [PLATEA_BOMBA_KEY]: 1 }, DEFAULT_SETTINGS);
    expect(resElab[0]?.materiales.find((m) => m.key === "servicio_bomba")?.cantidad).toBe(1);
  });

  it("convierte a unidades comerciales redondeando hacia arriba", () => {
    expect(toCommercial("cemento", 101, DEFAULT_SETTINGS)).toEqual({ cantidad: 3, unidad: "bolsas 50 kg" });
    expect(toCommercial("cemento", 101, { ...DEFAULT_SETTINGS, bolsaCemento: 25 }).cantidad).toBe(5);
    expect(toCommercial("cal_hidraulica", 391.68, DEFAULT_SETTINGS).cantidad).toBe(16);
    expect(toCommercial("arena_gruesa", 1632, DEFAULT_SETTINGS)).toEqual({ cantidad: 1.7, unidad: "t" });
    expect(toCommercial("hierro_8", 525.24, DEFAULT_SETTINGS).cantidad).toBe(44);
    expect(toCommercial("tirantes", 30.99, DEFAULT_SETTINGS)).toEqual({ cantidad: 11, unidad: "tirantes 3 m" });
    expect(toCommercial("hormigon_h21", 25.68, DEFAULT_SETTINGS)).toEqual({ cantidad: 26, unidad: "m³" });
    expect(toCommercial("hormigon_h21", 10.1, DEFAULT_SETTINGS)).toEqual({ cantidad: 10.5, unidad: "m³" });
    expect(toCommercial("nylon", 66, DEFAULT_SETTINGS)).toEqual({ cantidad: 17, unidad: "ml rollo 4 m" });
    expect(toCommercial("tablas", 13.64, DEFAULT_SETTINGS)).toEqual({ cantidad: 147, unidad: "p²" });
  });

  it("convierte kg ↔ m³, calcula factor de pendiente y auditoría por m²", () => {
    expect(kgAM3Arido("arena_gruesa", 1600)).toBeCloseTo(1);
    expect(factorPendienteTecho(57.735)).toBeCloseTo(1.1547, 3);
    const res = calcAll({ bases_hoao: 1, encadenado_columna: 10 }, DEFAULT_SETTINGS);
    const aud = auditoriaPorM2(res, DEFAULT_SETTINGS, 100);
    expect(aud.cementoKgM2).toBeCloseTo(3);
    expect(aud.aceroKgM2).toBeCloseTo(0.435);
    expect(aud.m3AridosTotales).toBeGreaterThan(1);
  });

  it("el pedido de corralón suma el mismo insumo de varias tareas", () => {
    const res = calcAll({ azotado_ext: 10, carpeta_hidrofuga: 10 }, DEFAULT_SETTINGS);
    const cem = consolidate(res, DEFAULT_SETTINGS).find((l) => l.key === "cemento");
    expect(cem?.base).toBeCloseTo(52 + 80);
  });

  it("costo = unidades comerciales x precio + horas x valor hora", () => {
    const s = { ...DEFAULT_SETTINGS, valorHoraOficial: 100, valorHoraAyudante: 50, precios: { cemento: 1000 } };
    const t = totals(calcAll({ carpeta_hidrofuga: 10 }, s), s);
    expect(t.costoMateriales).toBe(2 * 1000); // 80 kg -> 2 bolsas
    expect(t.costoManoObra).toBeCloseTo(5.5 * 100 + 5.5 * 50);
  });

  it("paramétrico: duplicar la superficie duplica las cantidades del modelo", () => {
    const q = parametric(83.48 * 2);
    expect(q["mamp_cer_18_port"]).toBeCloseTo(130.56);
    expect(q["encadenado"]).toBeCloseTo(262.62);
  });

  it("volquetes automáticos: redondea tierra esponjada a volquetes enteros de 5 m³", () => {
    expect(toCommercial("tierra_esponjada", 12.5, DEFAULT_SETTINGS)).toEqual({
      cantidad: 3,
      unidad: "volquetes 5 m³",
    });
  });

  it("aplica pendiente real de techos sobre chapa_sinusoidal en calcTask y calcAll", () => {
    const r = calcAll(
      { chapa_sinusoidal: 100, [techoPendienteKey("chapa_sinusoidal")]: 30 },
      DEFAULT_SETTINGS,
    )[0];
    if (!r) throw new Error("sin resultado");
    const factor = factorPendienteTecho(30);
    expect(r.cantidadPlanta).toBe(100);
    expect(r.pendientePct).toBe(30);
    expect(r.cantidad).toBeCloseTo(100 * factor);
    expect(r.materiales.find((m) => m.key === "chapa_sinusoidal")?.cantidad).toBeCloseTo(100 * factor * 1.1);
  });

  it("calcula duración estimada según cuadrillas", () => {
    const d1 = calcDuracion(80, 120, 1, 8);
    expect(d1.diasHabiles).toBe(15);
    expect(d1.semanas).toBe(3);
    const d2 = calcDuracion(80, 120, 2, 8);
    expect(d2.diasHabiles).toBe(8);
  });

  it("calcula planilla de locales con superficie, zócalos y muros netos", () => {
    const res = calcPlanillaLocales([
      { id: "1", nombre: "Living", largo: 5, ancho: 4, alto: 2.7, puertas: 1, ventanas: 1 },
    ]);
    // Sup = 20; Perim = 18; Zocalo = 18 - 0.85 = 17.15; Vanos = 1.6 + 1.8 = 3.4; Muros = 18*2.7 - 3.4 = 45.2
    expect(res.superficieTotal).toBeCloseTo(20);
    expect(res.perimetroZocaloTotal).toBeCloseTo(17.15);
    expect(res.murosNetosTotal).toBeCloseTo(45.2);
  });

  it("presupuesto opcional: copia datos de calculadora y calcula modo completo vs solo mano de obra", () => {
    const s = { ...DEFAULT_SETTINGS, valorHoraOficial: 1000, valorHoraAyudante: 500, precios: { cemento: 10000 } };
    const res = calcAll({ carpeta_hidrofuga: 10, azotado_ext: 10 }, s);
    const tot = totals(res, s);
    const items = buildPresupuestoItemsFromCalc(res, s);
    const sumaMat = items.reduce((acc, i) => acc + i.costoMateriales, 0);
    expect(sumaMat).toBeCloseTo(tot.costoMateriales, 1);

    const completo = calcPresupuesto(
      { ...DEFAULT_PRESUPUESTO_CONFIG, alcance: "completo", items, ivaPct: 21 },
      50,
    );
    const soloMO = calcPresupuesto(
      { ...DEFAULT_PRESUPUESTO_CONFIG, alcance: "solo_mano_obra", items, ivaPct: 0 },
      50,
    );
    expect(completo.materialesBase).toBeCloseTo(tot.costoMateriales, 1);
    expect(completo.precioFinal).toBeGreaterThan(completo.costoDirecto);
    expect(completo.coeficienteK).toBeGreaterThan(1);
    expect(soloMO.materialesBase).toBe(0);
    expect(soloMO.manoObraBase).toBeCloseTo(tot.costoManoObra, 1);
  });

  it("unidades comerciales nuevas: latas de pintura, rollos de membrana y cascote en medio m³", () => {
    expect(formatLatas(34)).toEqual({ litrosTotal: 34, detalle: "1×20 L + 1×10 L + 1×4 L" });
    expect(formatLatas(18)).toEqual({ litrosTotal: 20, detalle: "1×20 L" });
    expect(toCommercial("latex_interior", 34, DEFAULT_SETTINGS)).toEqual({
      cantidad: 34,
      unidad: "L (1×20 L + 1×10 L + 1×4 L)",
    });
    expect(toCommercial("membrana", 30, DEFAULT_SETTINGS)).toEqual({
      cantidad: 4,
      unidad: "rollos (9 m² útiles)",
    });
    expect(toCommercial("cascote", 1.2, DEFAULT_SETTINGS)).toEqual({
      cantidad: 1.5,
      unidad: "m³",
    });
  });

  it("variantes de obra: espesor de carpeta/contrapiso, manos de pintura, pegamento en zócalo y desperdicio por tarea", () => {
    // Carpeta hidrófuga base 2,5 cm -> en 4 cm multiplica materiales por 1,6
    const carp4 = calcAll({ carpeta_hidrofuga: 10, [taskEspesorKey("carpeta_hidrofuga")]: 4 }, DEFAULT_SETTINGS)[0];
    expect(carp4?.materiales.find((m) => m.key === "cemento")?.cantidad).toBeCloseTo(80 * 1.6);

    // Contrapiso base 12 cm -> en 8 cm multiplica por 8/12
    const cont8 = calcAll({ contrapiso: 12, [taskEspesorKey("contrapiso")]: 8 }, DEFAULT_SETTINGS)[0];
    expect(cont8?.materiales.find((m) => m.key === "cemento")?.cantidad).toBeCloseTo(12 * 3.3 * (8 / 12));

    // Pintura látex interior base 2 manos -> 3 manos escala latex_interior y horas por 1,5 (fijador queda 1x)
    const pint3 = calcAll({ pintura_latex_int: 10, [taskManosKey("pintura_latex_int")]: 3 }, DEFAULT_SETTINGS)[0];
    expect(pint3?.materiales.find((m) => m.key === "latex_interior")?.cantidad).toBeCloseTo(10 * 0.22 * 1.5);
    expect(pint3?.materiales.find((m) => m.key === "fijador")?.cantidad).toBeCloseTo(10 * 0.1);
    expect(pint3?.horasOficial).toBeCloseTo(10 * 0.28 * 1.5);

    // Zócalo granítico con pegamento cementicio + desperdicio 15% por tarea
    const zoc = calcAll(
      { zocalo_granitico: 10, [ZOCALO_PEGAMENTO_KEY]: 1, [taskDespKey("zocalo_granitico")]: 15 },
      DEFAULT_SETTINGS,
    )[0];
    expect(zoc?.materiales.find((m) => m.key === "pegamento_ceramico")?.cantidad).toBeCloseTo(10 * 0.8 * 1.15);
    expect(zoc?.materiales.find((m) => m.key === "cemento")).toBeUndefined();
  });

  it("mini-calculadora dimensional suma tramos en m², m³ y ml descontando aberturas", () => {
    expect(
      calcDimTotal(
        {
          modoMl: "tramos",
          tramos: [
            { id: "1", nombre: "Norte", largo: 4.5, ancho: 2.8, alto: 0, puertas: 0 },
            { id: "2", nombre: "Sur", largo: 3.2, ancho: 2.8, alto: 0, puertas: 0 },
          ],
          descPuertas: 1,
          descVentanas: 1,
          descLibreM2: 0,
        },
        "m²",
        true,
      ),
    ).toBeCloseTo(4.5 * 2.8 + 3.2 * 2.8 - 1.6 - 1.65);

    expect(
      calcDimTotal(
        {
          modoMl: "ambiente",
          tramos: [{ id: "1", nombre: "Dorm", largo: 4, ancho: 3, alto: 0, puertas: 1 }],
          descPuertas: 0,
          descVentanas: 0,
          descLibreM2: 0,
        },
        "ml",
      ),
    ).toBeCloseTo(14 - 0.8);
  });
});
