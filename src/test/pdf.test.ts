import { describe, expect, it } from "vitest";

import { blankObra } from "@/lib/obras-store";
import {
  buildPresupuestoItemsFromCalc,
  calcAll,
  calcDuracion,
  calcPresupuesto,
  consolidate,
  DEFAULT_PRESUPUESTO_CONFIG,
  DEFAULT_SETTINGS,
  laborByRubro,
  parametric,
  totals,
} from "@/lib/computo/calc";
import { pdfComputo } from "@/lib/pdf";

const obra = blankObra({
  nombre: "Vivienda 83 m²",
  cliente: "Cliente real",
  superficie: 83.48,
  ubicacion: "General Pico, La Pampa",
  cantidades: parametric(83.48),
  lineasSueltas: [
    { id: "l1", nombre: "Flete al corralón", unidad: "viaje", cantidad: 2, precioUnitario: 45_000 },
  ],
});

const settings = { ...DEFAULT_SETTINGS, valorHoraOficial: 12_000, valorHoraAyudante: 9_000 };
const results = calcAll(obra.cantidades, settings);

describe("pdfComputo", () => {
  it("arma un PDF real con todas las secciones del informe", async () => {
    const blob = await pdfComputo({
      obra,
      results,
      pedido: consolidate(results, settings),
      labor: laborByRubro(results, settings),
      tot: totals(results, settings, obra.lineasSueltas),
    });

    expect(blob.type).toBe("application/pdf");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(new TextDecoder().decode(bytes.subarray(0, 5))).toBe("%PDF-");
    // Con tareas, pedido, líneas sueltas y mano de obra no puede ser un documento vacío.
    expect(bytes.length).toBeGreaterThan(4_000);
  });

  it("no rompe con un cómputo vacío", async () => {
    const vacia = blankObra({ nombre: "Sin datos" });
    const blob = await pdfComputo({
      obra: vacia,
      results: [],
      pedido: [],
      labor: [],
      tot: totals([], settings, []),
    });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(new TextDecoder().decode(bytes.subarray(0, 5))).toBe("%PDF-");
  });

  it("permite omitir mano de obra y otras secciones al exportar", async () => {
    const soloMateriales = await pdfComputo({
      obra,
      results,
      pedido: consolidate(results, settings),
      labor: laborByRubro(results, settings),
      tot: totals(results, settings, obra.lineasSueltas),
      secciones: { manoObra: false, tareas: false },
    });
    const completo = await pdfComputo({
      obra,
      results,
      pedido: consolidate(results, settings),
      labor: laborByRubro(results, settings),
      tot: totals(results, settings, obra.lineasSueltas),
    });
    expect(soloMateriales.size).toBeGreaterThan(2_000);
    expect(soloMateriales.size).toBeLessThan(completo.size);
  });

  it("incluye duración estimada y cierre de presupuesto cuando se habilita la sección", async () => {
    const items = buildPresupuestoItemsFromCalc(results, settings);
    const config = { ...DEFAULT_PRESUPUESTO_CONFIG, items, alcance: "solo_mano_obra" as const };
    const resumen = calcPresupuesto(config, obra.superficie);
    const tot = totals(results, settings, obra.lineasSueltas);
    const conPresupuesto = await pdfComputo({
      obra,
      results,
      pedido: consolidate(results, settings),
      labor: laborByRubro(results, settings),
      tot,
      duracion: calcDuracion(tot.horasOficial, tot.horasAyudante, 2),
      presupuesto: { config, resumen },
      secciones: { presupuesto: true },
    });
    const sinPresupuesto = await pdfComputo({
      obra,
      results,
      pedido: consolidate(results, settings),
      labor: laborByRubro(results, settings),
      tot,
    });
    expect(conPresupuesto.size).toBeGreaterThan(sinPresupuesto.size);
  });
});
