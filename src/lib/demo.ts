import { blankObra, deleteObra, upsertObra, type Obra } from "./obras-store";
import { parametric } from "./computo/calc";

const DEMO_PREFIX = "demo-";

/** Tres obras de muestra para probar las pantallas. Viven en la lista real y se borran de un clic. */
export function obrasDemo(): Obra[] {
  const hoy = new Date();
  const dia = (delta: number) => {
    const d = new Date(hoy);
    d.setDate(d.getDate() + delta);
    return d.toISOString().slice(0, 10);
  };

  return [
    blankObra({
      id: `${DEMO_PREFIX}1`,
      nombre: "Vivienda 83 m² (ejemplo)",
      cliente: "Cliente de ejemplo 1",
      telefono: "",
      ubicacion: "General Pico, La Pampa",
      capataz: "Capataz de ejemplo",
      superficie: 83.48,
      estado: "estructura",
      progreso: 62,
      presupuesto: 18_500_000,
      fechaInicio: dia(-90),
      fechaFin: dia(60),
      cantidades: parametric(83.48),
      movimientos: [
        {
          id: "demo-m1",
          tipo: "ingreso",
          fecha: dia(-20),
          contra: "Cliente de ejemplo 1",
          concepto: "Certificado 2",
          monto: 8_000_000,
          categoria: "otros",
          pagado: true,
          vencimiento: "",
        },
        {
          id: "demo-m2",
          tipo: "egreso",
          fecha: dia(-12),
          contra: "Corralón de ejemplo",
          concepto: "Cemento, cal y arena",
          monto: 3_400_000,
          categoria: "materiales",
          pagado: true,
          vencimiento: "",
        },
        {
          id: "demo-m3",
          tipo: "egreso",
          fecha: dia(-5),
          contra: "Cuadrilla",
          concepto: "Jornales de la semana",
          monto: 1_200_000,
          categoria: "mano_obra",
          pagado: true,
          vencimiento: "",
        },
        {
          id: "demo-m4",
          tipo: "egreso",
          fecha: dia(0),
          contra: "Electricista de ejemplo",
          concepto: "Instalación primera etapa",
          monto: 900_000,
          categoria: "subcontrato",
          pagado: false,
          vencimiento: dia(6),
        },
      ],
      recordatorios: [
        {
          id: "demo-r1",
          fecha: dia(0),
          titulo: "Pago a corralón",
          tipo: "pago",
          hecho: false,
          creadoEn: new Date().toISOString(),
        },
        {
          id: "demo-r2",
          fecha: dia(3),
          titulo: "Inspección de losa",
          tipo: "inspeccion",
          hecho: false,
          creadoEn: new Date().toISOString(),
        },
      ],
      notasObra: [
        {
          id: "demo-n1",
          fecha: new Date().toISOString(),
          texto: "Obra de muestra: serví solo para ver las pantallas cargadas.",
        },
      ],
    }),
    blankObra({
      id: `${DEMO_PREFIX}2`,
      nombre: "Local comercial (ejemplo)",
      cliente: "Cliente de ejemplo 2",
      ubicacion: "General Pico, La Pampa",
      capataz: "Capataz de ejemplo",
      superficie: 120,
      estado: "revoques_techos",
      progreso: 40,
      presupuesto: 22_000_000,
      fechaInicio: dia(-140),
      fechaFin: dia(45),
      cantidades: parametric(120),
      movimientos: [
        {
          id: "demo-m5",
          tipo: "ingreso",
          fecha: dia(-40),
          contra: "Cliente de ejemplo 2",
          concepto: "Anticipo",
          monto: 10_000_000,
          categoria: "otros",
          pagado: true,
          vencimiento: "",
        },
        {
          id: "demo-m6",
          tipo: "egreso",
          fecha: dia(-8),
          contra: "Hormigonera de ejemplo",
          concepto: "Hormigón de losa",
          monto: 4_100_000,
          categoria: "materiales",
          pagado: false,
          vencimiento: dia(-2),
        },
      ],
    }),
    blankObra({
      id: `${DEMO_PREFIX}3`,
      nombre: "Ampliación (ejemplo)",
      cliente: "Cliente de ejemplo 3",
      ubicacion: "Winifreda, La Pampa",
      superficie: 55,
      estado: "acopio",
      progreso: 15,
      presupuesto: 11_800_000,
      fechaInicio: dia(-25),
      fechaFin: dia(120),
      cantidades: parametric(55),
      movimientos: [
        {
          id: "demo-m7",
          tipo: "ingreso",
          fecha: dia(-3),
          contra: "Cliente de ejemplo 3",
          concepto: "Certificado 1 por cobrar",
          monto: 2_400_000,
          categoria: "otros",
          pagado: false,
          vencimiento: dia(-1),
        },
      ],
    }),
  ];
}

export function cargarDemo() {
  for (const obra of obrasDemo()) upsertObra(obra);
}

export function quitarDemo() {
  for (const id of ["demo-1", "demo-2", "demo-3"]) deleteObra(id);
}

export function hayDemo(obras: Obra[]): boolean {
  return obras.some((o) => o.id.startsWith(DEMO_PREFIX));
}
