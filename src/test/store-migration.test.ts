import { describe, expect, it } from "vitest";

import {
  addPagoEmpleado,
  blankObra,
  deleteEmpleado,
  normalizarObra,
  parseProyecto,
  restoreSnapshot,
  snapshot,
  upsertContacto,
  upsertEmpleado,
  upsertObra,
  upsertOrdenCompra,
  type ObraV1,
} from "@/lib/obras-store";

const v1: ObraV1 = {
  id: "obra-1",
  nombre: "Dúplex calle 24",
  cliente: "Cliente real",
  telefono: "",
  ubicacion: "General Pico, La Pampa",
  capataz: "Capataz A",
  superficie: 120,
  estado: "terminaciones",
  progreso: 82,
  presupuesto: 0,
  fechaInicio: "2026-05-02",
  fechaFin: "2026-12-20",
  notas: "Llamar al corralón por la cal.",
  cantidades: {},
  updatedAt: "2026-11-28T00:00:00.000Z",
};

const movimientoDePrueba = {
  id: "m-1",
  tipo: "egreso" as const,
  fecha: "2026-11-10",
  contra: "Corralón",
  concepto: "Arena",
  monto: 250000,
};

describe("migración de obras v1 a v2", () => {
  it("crea las colecciones nuevas vacías", () => {
    const obra = normalizarObra({ ...v1, notas: "" });
    expect(obra.movimientos).toEqual([]);
    expect(obra.recordatorios).toEqual([]);
    expect(obra.notasObra).toEqual([]);
    expect(obra.lineasSueltas).toEqual([]);
  });

  it("pasa la nota libre a la línea de tiempo con la fecha de la última edición", () => {
    const obra = normalizarObra(v1);
    expect(obra.notasObra).toHaveLength(1);
    expect(obra.notasObra[0]?.texto).toBe("Llamar al corralón por la cal.");
    expect(obra.notasObra[0]?.fecha).toBe("2026-11-28T00:00:00.000Z");
  });

  it("no duplica la nota si la obra ya viene en formato v2", () => {
    const obraV2 = normalizarObra(v1);
    expect(normalizarObra(obraV2).notasObra).toHaveLength(1);
  });

  it("conserva los datos de la obra y sueltas colecciones", () => {
    const obra = normalizarObra({ ...v1, movimientos: [movimientoDePrueba] });
    expect(obra.nombre).toBe("Dúplex calle 24");
    expect(obra.superficie).toBe(120);
    expect(obra.movimientos).toEqual([
      { ...movimientoDePrueba, categoria: "otros", pagado: true, vencimiento: "" },
    ]);
  });

  it("las obras nuevas nacen con las colecciones vacías", () => {
    const obra = blankObra();
    expect([obra.movimientos, obra.recordatorios, obra.notasObra, obra.lineasSueltas]).toEqual([
      [],
      [],
      [],
      [],
    ]);
  });
});

describe("archivo .arc.json", () => {
  it("migra un archivo de versión 1", () => {
    const archivo = parseProyecto(
      JSON.stringify({ app: "ARConstructora", version: 1, obra: v1, settings: {} }),
    );
    expect(archivo.version).toBe(2);
    expect(archivo.obra.movimientos).toEqual([]);
    expect(archivo.obra.notasObra[0]?.texto).toBe("Llamar al corralón por la cal.");
  });

  it("rechaza un archivo que no es de la app", () => {
    expect(() => parseProyecto(JSON.stringify({ obra: v1 }))).toThrow();
  });
});

describe("respaldo completo", () => {
  it("restaura las obras con los campos nuevos de cada movimiento", () => {
    const obra = normalizarObra({ ...v1, notas: "", movimientos: [movimientoDePrueba] });
    upsertObra(obra);
    const respaldo = JSON.stringify({ app: "ARConstructora", ...snapshot() });

    restoreSnapshot(JSON.stringify({ ...JSON.parse(respaldo), obras: [] }));
    expect(snapshot().obras).toEqual([]);

    restoreSnapshot(respaldo);
    expect(snapshot().obras.map((o) => o.id)).toEqual([obra.id]);
    expect(snapshot().obras[0]?.movimientos[0]).toMatchObject({
      categoria: "otros",
      pagado: true,
      vencimiento: "",
    });
  });

  it("rechaza un JSON que no tiene la lista de obras", () => {
    expect(() => restoreSnapshot(JSON.stringify({ obras: "todas" }))).toThrow();
  });

  it("conserva empleados, pagos, contactos y órdenes de compra en snapshot", () => {
    const obra = normalizarObra({ ...v1, notas: "" });
    upsertObra(obra);
    const emp = upsertEmpleado({
      nombre: "Carlos Gómez",
      rol: "oficial",
      cuilDni: "20-12345678-9",
      telefono: "+5492302000000",
      valorJornal: 35000,
      valorHora: 4375,
      obraAsignadaId: obra.id,
      activo: true,
      notas: "",
    });
    const pago = addPagoEmpleado({
      empleadoId: emp.id,
      obraId: obra.id,
      fecha: "2026-12-05",
      diasTrabajados: 5,
      horasExtra: 0,
      monto: 175000,
      concepto: "Semana 1",
      pagado: true,
      registrarEnCajaObra: true,
    });
    upsertContacto({
      tipo: "proveedor",
      nombre: "Corralón Pico",
      empresa: "Corralón Pico SA",
      rubro: "Materiales",
      telefono: "",
      email: "",
      cuit: "",
      direccion: "",
      notas: "",
      activo: true,
    });
    upsertOrdenCompra({
      obraId: obra.id,
      proveedor: "Corralón Pico",
      materialKey: "cemento",
      materialNombre: "Cemento",
      cantidad: 20,
      unidad: "bolsas 50kg",
      monto: 240000,
      estado: "comprado",
      fecha: "2026-12-05",
      notas: "",
      movimientoId: "",
    });

    const st = snapshot();
    expect(st.empleados.some((e) => e.id === emp.id)).toBe(true);
    expect(st.pagosEmpleados.some((p) => p.id === pago.id)).toBe(true);
    expect(st.obras.find((o) => o.id === obra.id)?.movimientos[0]?.monto).toBe(175000);
    expect(st.contactos.length).toBeGreaterThan(0);
    expect(st.ordenesCompra.length).toBeGreaterThan(0);

    deleteEmpleado(emp.id);
    expect(snapshot().empleados.some((e) => e.id === emp.id)).toBe(false);
    expect(snapshot().pagosEmpleados.some((p) => p.id === pago.id)).toBe(false);
  });
});
