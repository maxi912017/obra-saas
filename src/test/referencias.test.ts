import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, totals, calcAll } from "@/lib/computo/calc";
import { MATERIALES, type MaterialKey } from "@/lib/computo/data";
import {
  CATEGORIAS_UOCRA,
  JORNADA_HORAS,
  PRECIOS_REFERENCIA,
  horaDesdeDia,
  precioComercial,
  preciosSugeridos,
  valorDia,
  valorHora,
} from "@/lib/referencias";

describe("referencias UOCRA", () => {
  const oficial = CATEGORIAS_UOCRA.find((c) => c.clave === "oficial");
  const sereno = CATEGORIAS_UOCRA.find((c) => c.clave === "sereno");

  it("el costo por día es la jornada por el valor hora", () => {
    expect(oficial).toBeTruthy();
    const hora = valorHora(oficial!, "A");
    expect(valorDia(oficial!, "A")).toBeCloseTo(hora! * JORNADA_HORAS);
  });

  it("el sereno se paga por mes y no tiene valor hora", () => {
    expect(valorHora(sereno!, "A")).toBeNull();
    expect(valorDia(sereno!, "A")).toBeGreaterThan(0);
  });

  it("con cargas siempre cuesta más que el jornal solo", () => {
    expect(valorDia(oficial!, "A", true)).toBeGreaterThan(valorDia(oficial!, "A", false)!);
  });

  it("pasar un pago diario a valor hora divide por la jornada", () => {
    expect(horaDesdeDia(80000)).toBeCloseTo(10000);
    expect(horaDesdeDia(0)).toBe(0);
  });
});

describe("precios de referencia", () => {
  it("cada referencia existe en la planilla y está en un rango creíble por unidad base", () => {
    for (const ref of PRECIOS_REFERENCIA) {
      expect(MATERIALES[ref.clave as MaterialKey]).toBeTruthy();
      // Un precio por encima de 5 M/m³ por m³ o por kg denuncia un factor de conversión al revés.
      expect(ref.precioUnidadBase).toBeGreaterThan(0);
      expect(ref.precioUnidadBase).toBeLessThan(500_000);
    }
  });

  it("pasa la unidad base a unidad comercial según el envase", () => {
    const cemento = PRECIOS_REFERENCIA.find((r) => r.clave === "cemento")!;
    expect(precioComercial("cemento", cemento.precioUnidadBase, DEFAULT_SETTINGS)).toBeCloseTo(cemento.valorFuente, 0);
    expect(precioComercial("cemento", cemento.precioUnidadBase, { ...DEFAULT_SETTINGS, bolsaCemento: 25 })).toBeCloseTo(
      cemento.precioUnidadBase * 25,
    );
    const arena = PRECIOS_REFERENCIA.find((r) => r.clave === "arena_gruesa")!;
    expect(precioComercial("arena_gruesa", arena.precioUnidadBase, DEFAULT_SETTINGS)).toBeCloseTo(arena.precioUnidadBase * 1000);
  });

  it("soloVacios no pisa un precio ya cargado por la empresa", () => {
    const s = { ...DEFAULT_SETTINGS, precios: { cemento: 999999 } };
    const out = preciosSugeridos(s);
    expect(out["cemento"]).toBeUndefined();
    expect(out["ladrillo_comun"]).toBeGreaterThan(0);
    expect(preciosSugeridos(s, { soloVacios: false })["cemento"]).toBeGreaterThan(0);
  });
});

describe("líneas sueltas del pedido", () => {
  it("se suman al costo total sin tocar materiales ni mano de obra", () => {
    const s = { ...DEFAULT_SETTINGS, valorHoraOficial: 100, valorHoraAyudante: 50, precios: { cemento: 1000 } };
    const res = calcAll({ carpeta_hidrofuga: 10 }, s);
    const base = totals(res, s);
    const conSueltas = totals(res, s, [
      { id: "a", nombre: "Flete arena", unidad: "viaje", cantidad: 2, precioUnitario: 30000 },
      { id: "b", nombre: "Peón extra", unidad: "día", cantidad: 1, precioUnitario: 0 },
    ]);
    expect(base.costoSueltas).toBe(0);
    expect(conSueltas.costoSueltas).toBe(60000);
    expect(conSueltas.costoMateriales).toBe(base.costoMateriales);
    expect(conSueltas.costoManoObra).toBe(base.costoManoObra);
    expect(conSueltas.total).toBe(base.total + 60000);
  });
});
