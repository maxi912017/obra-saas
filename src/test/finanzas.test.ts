import { describe, expect, it } from "vitest";

import {
  cajaObra,
  egresosDelMes,
  flujoPorMes,
  gastosPorCategoria,
  obrasEnRiesgo,
  pendientes,
  proximosVencimientos,
  resumenCartera,
  resumenObra,
} from "@/lib/finanzas";
import { blankObra, type Movimiento, type Obra, type Recordatorio } from "@/lib/obras-store";

const mov = (parcial: Partial<Movimiento>): Movimiento => ({
  id: Math.random().toString(36).slice(2),
  tipo: "egreso",
  fecha: "2026-11-01",
  contra: "",
  concepto: "",
  monto: 0,
  categoria: "otros",
  pagado: true,
  vencimiento: "",
  ...parcial,
});

const rec = (parcial: Partial<Recordatorio>): Recordatorio => ({
  id: Math.random().toString(36).slice(2),
  fecha: "2026-12-01",
  titulo: "",
  tipo: "otro",
  hecho: false,
  creadoEn: "2026-11-01T00:00:00.000Z",
  ...parcial,
});

const obraCon = (
  movimientos: Movimiento[],
  recordatorios: Recordatorio[] = [],
  extra: Partial<Obra> = {},
): Obra => ({
  ...blankObra(),
  movimientos,
  recordatorios,
  ...extra,
});

describe("resumenObra", () => {
  it("separa ingresos, egresos y saldo", () => {
    const obra = obraCon([
      mov({ tipo: "ingreso", monto: 5_000_000 }),
      mov({ tipo: "egreso", monto: 1_200_000 }),
      mov({ tipo: "egreso", monto: 800_000 }),
    ]);
    expect(resumenObra(obra)).toEqual({
      ingresos: 5_000_000,
      egresos: 2_000_000,
      saldo: 3_000_000,
      porCobrar: 0,
    });
  });

  it("muestra cuánto falta cobrar sobre el presupuesto", () => {
    const obra = obraCon([mov({ tipo: "ingreso", monto: 3_000_000 })], [], {
      presupuesto: 10_000_000,
    });
    expect(resumenObra(obra).porCobrar).toBe(7_000_000);
  });
});

describe("flujoPorMes", () => {
  it("agrupa por mes, ordena cronológico y acumula el saldo", () => {
    const obra = obraCon([
      mov({ tipo: "ingreso", fecha: "2026-10-05", monto: 4_000_000 }),
      mov({ tipo: "egreso", fecha: "2026-10-20", monto: 1_000_000 }),
      mov({ tipo: "egreso", fecha: "2026-11-03", monto: 2_500_000 }),
    ]);
    const puntos = flujoPorMes(obra);
    expect(puntos.map((p) => p.mes)).toEqual(["2026-10", "2026-11"]);
    expect(puntos[0]).toMatchObject({
      ingresos: 4_000_000,
      egresos: 1_000_000,
      acumulado: 3_000_000,
    });
    expect(puntos[1]).toMatchObject({ ingresos: 0, egresos: 2_500_000, acumulado: 500_000 });
  });

  it("sin movimientos no dibuja nada", () => {
    expect(flujoPorMes(obraCon([]))).toEqual([]);
  });
});

describe("egresosDelMes", () => {
  it("cuenta solo los egresos del mes indicado, en todas las obras", () => {
    const obras = [
      obraCon([
        mov({ tipo: "egreso", fecha: "2026-11-04", monto: 1000 }),
        mov({ tipo: "ingreso", fecha: "2026-11-05", monto: 9000 }),
      ]),
      obraCon([
        mov({ tipo: "egreso", fecha: "2026-11-20", monto: 500 }),
        mov({ tipo: "egreso", fecha: "2026-10-20", monto: 700 }),
      ]),
    ];
    expect(egresosDelMes(obras, "2026-11")).toBe(1500);
  });
});

describe("proximosVencimientos", () => {
  const hoy = "2026-11-27";

  it("trae vencidos, de hoy y de la semana, ordenados por fecha", () => {
    const obras = [
      obraCon([], [rec({ fecha: "2026-11-20", titulo: "Pago de certificado" })], {
        id: "vencido",
        nombre: "Obra vencida",
      }),
      obraCon([], [rec({ fecha: "2026-12-01", titulo: "Pedir cemento" })], {
        id: "semana",
        nombre: "Obra próxima",
      }),
      obraCon([], [rec({ fecha: "2026-11-27", titulo: "Inspección" })], {
        id: "hoy",
        nombre: "Obra de hoy",
      }),
    ];
    const lista = proximosVencimientos(obras, 7, hoy);
    expect(lista.map((v) => v.recordatorio.titulo)).toEqual([
      "Pago de certificado",
      "Inspección",
      "Pedir cemento",
    ]);
    expect(lista[0]).toMatchObject({ obraId: "vencido", vencido: true, dias: -7 });
    expect(lista[1]).toMatchObject({ obraId: "hoy", vencido: false, dias: 0 });
  });

  it("ignora lo hecho, lo muy lejano y las obras entregadas", () => {
    const obras = [
      obraCon([], [rec({ fecha: "2026-11-28", hecho: true })], { id: "a" }),
      obraCon([], [rec({ fecha: "2027-03-01" })], { id: "b" }),
      obraCon([], [rec({ fecha: "2026-11-28" })], { id: "c", estado: "entregado" }),
    ];
    expect(proximosVencimientos(obras, 7, hoy)).toEqual([]);
  });
});

describe("gastosPorCategoria", () => {
  const obras = [
    obraCon([
      mov({ tipo: "egreso", categoria: "materiales", monto: 4_800_000 }),
      mov({ tipo: "egreso", categoria: "mano_obra", monto: 3_100_000 }),
      mov({ tipo: "egreso", categoria: "materiales", monto: 200_000 }),
      mov({ tipo: "ingreso", categoria: "materiales", monto: 9_000_000 }),
    ]),
  ];

  it("suma por categoría, en orden decreciente y con porcentaje", () => {
    const g = gastosPorCategoria(obras);
    expect(g.map((x) => x.key)).toEqual(["materiales", "mano_obra"]);
    expect(g[0]).toMatchObject({ monto: 5_000_000, label: "Materiales" });
    expect(g[0]!.pct).toBeCloseTo(61.728, 3);
    expect(g.reduce((s, x) => s + x.pct, 0)).toBeCloseTo(100, 6);
  });

  it("deja afuera lo pendiente salvo que se pida lo contrario", () => {
    const conPendiente = [
      obraCon([
        mov({ tipo: "egreso", categoria: "subcontrato", monto: 1_000_000 }),
        mov({ tipo: "egreso", categoria: "equipos", monto: 500_000, pagado: false }),
      ]),
    ];
    expect(gastosPorCategoria(conPendiente).map((x) => x.key)).toEqual(["subcontrato"]);
    expect(gastosPorCategoria(conPendiente, false).map((x) => x.key)).toEqual([
      "subcontrato",
      "equipos",
    ]);
  });

  it("sin egresos no inventa categorías", () => {
    expect(gastosPorCategoria([obraCon([mov({ tipo: "ingreso", monto: 1 })])])).toEqual([]);
  });
});

describe("pendientes", () => {
  const hoy = "2026-11-27";
  const obras = [
    obraCon(
      [
        mov({ id: "v", tipo: "ingreso", pagado: false, vencimiento: "2026-11-20", monto: 10 }),
        mov({ id: "h", tipo: "ingreso", pagado: false, vencimiento: "2026-12-02", monto: 20 }),
        mov({ id: "s", tipo: "ingreso", pagado: false, vencimiento: "", monto: 30 }),
        mov({ id: "p", tipo: "egreso", pagado: false, vencimiento: "2026-11-25", monto: 40 }),
        mov({ id: "o", tipo: "ingreso", pagado: true, monto: 50 }),
      ],
      [],
      { id: "obra-1", nombre: "Obra 1" },
    ),
    obraCon([mov({ tipo: "egreso", pagado: false, vencimiento: "2026-11-25" })], [], {
      id: "obra-2",
      estado: "entregado",
    }),
  ];

  it("filtra por tipo y por pendiente, y ordena por cercanía", () => {
    const cobrar = pendientes(obras, "ingreso", hoy);
    expect(cobrar.map((p) => p.movimiento.id)).toEqual(["v", "h", "s"]);
    expect(cobrar[0]).toMatchObject({ obraNombre: "Obra 1", vencido: true, dias: -7 });
    expect(cobrar[2]).toMatchObject({ dias: null, vencido: false });
  });

  it("no cuenta pendientes de obras entregadas", () => {
    expect(pendientes(obras, "egreso", hoy)).toHaveLength(1);
  });
});

describe("resumenCartera", () => {
  it("separa lo realizado de lo comprometido", () => {
    const obras = [
      obraCon([
        mov({ tipo: "ingreso", pagado: true, monto: 5_000_000 }),
        mov({ tipo: "egreso", pagado: true, monto: 2_000_000 }),
        mov({ tipo: "ingreso", pagado: false, monto: 900_000, vencimiento: "2026-11-20" }),
        mov({ tipo: "egreso", pagado: false, monto: 400_000, vencimiento: "2026-12-10" }),
      ]),
    ];
    expect(resumenCartera(obras, "2026-11-27")).toEqual({
      cobrado: 5_000_000,
      pagado: 2_000_000,
      resultado: 3_000_000,
      porCobrar: 900_000,
      porPagar: 400_000,
      vencidoPorCobrar: 900_000,
    });
  });
});

describe("cajaObra", () => {
  const obra = obraCon([
    mov({ id: "r1", tipo: "ingreso", pagado: true, monto: 5_000_000 }),
    mov({ id: "r2", tipo: "egreso", pagado: true, monto: 2_000_000 }),
    mov({
      id: "p1",
      tipo: "ingreso",
      pagado: false,
      monto: 900_000,
      vencimiento: "2026-11-20",
    }),
    mov({
      id: "p2",
      tipo: "egreso",
      pagado: false,
      monto: 400_000,
      vencimiento: "2026-12-10",
    }),
  ]);

  it("mide la caja de una obra sin mezclar lo pendiente", () => {
    expect(cajaObra(obra, "2026-11-27")).toEqual({
      cobrado: 5_000_000,
      pagado: 2_000_000,
      resultado: 3_000_000,
      porCobrar: 900_000,
      porPagar: 400_000,
      vencidoPorCobrar: 900_000,
    });
  });

  it("la cartera de la empresa es la suma de la caja de cada obra", () => {
    const otra = obraCon([mov({ tipo: "egreso", pagado: true, monto: 250_000 })]);
    const total = resumenCartera([obra, otra], "2026-11-27");
    expect(total.pagado).toBe(cajaObra(obra).pagado + cajaObra(otra).pagado);
    expect(total.porPagar).toBe(400_000);
  });
});

describe("obrasEnRiesgo", () => {
  it("marca la obra que gasta más rápido de lo que avanza", () => {
    const obras = [
      obraCon([mov({ tipo: "egreso", monto: 14_100_000 })], [], {
        id: "riesgo",
        presupuesto: 22_000_000,
        progreso: 40,
      }),
      obraCon([mov({ tipo: "egreso", monto: 5_700_000 })], [], {
        id: "ok",
        presupuesto: 11_800_000,
        progreso: 48,
      }),
    ];
    const riesgo = obrasEnRiesgo(obras);
    expect(riesgo.map((r) => r.obra.id)).toEqual(["riesgo"]);
    expect(riesgo[0]!.gastado).toBeCloseTo(64.09, 2);
    expect(riesgo[0]!.desvio).toBeCloseTo(24.09, 2);
  });

  it("ignora obras sin presupuesto y las ya entregadas", () => {
    const obras = [
      obraCon([mov({ tipo: "egreso", monto: 1_000_000 })], [], { id: "sin" }),
      obraCon([mov({ tipo: "egreso", monto: 30_000_000 })], [], {
        id: "entregada",
        presupuesto: 10_000_000,
        estado: "entregado",
      }),
    ];
    expect(obrasEnRiesgo(obras)).toEqual([]);
  });
});
