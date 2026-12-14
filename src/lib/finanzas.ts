import type { CategoriaMovimiento, Movimiento, Obra, Recordatorio } from "./obras-store";
import { CATEGORIAS_MOVIMIENTO } from "./obras-store";

/** "2026-11-27" en la hora local del visitante. */
export function hoyFecha(): string {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

/** Clave de mes ("2026-11") de una fecha ISO corta. */
export function mesDe(fecha: string): string {
  return fecha.slice(0, 7);
}

function diasEntre(desde: string, hasta: string): number {
  const a = Date.parse(`${desde}T12:00:00Z`);
  const b = Date.parse(`${hasta}T12:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

export interface ResumenFinanciero {
  ingresos: number;
  egresos: number;
  saldo: number;
  /** Lo que falta cobrar sobre el presupuesto; 0 si no hay presupuesto cargado o ya se cobró todo. */
  porCobrar: number;
}

export function resumenObra(obra: Obra): ResumenFinanciero {
  let ingresos = 0;
  let egresos = 0;
  for (const m of obra.movimientos) {
    if (m.tipo === "ingreso") ingresos += m.monto;
    else egresos += m.monto;
  }
  return {
    ingresos,
    egresos,
    saldo: ingresos - egresos,
    porCobrar: Math.max(0, obra.presupuesto - ingresos),
  };
}

export interface PuntoFlujo {
  mes: string;
  label: string;
  ingresos: number;
  egresos: number;
  /** Saldo acumulado mes a mes: la línea que dice si la obra va en negro. */
  acumulado: number;
}

const formatoMes = new Intl.DateTimeFormat("es-AR", { month: "short", year: "numeric" });

export function flujoPorMes(obra: Obra): PuntoFlujo[] {
  const porClave = new Map<string, { ingresos: number; egresos: number }>();
  for (const m of obra.movimientos) {
    const clave = mesDe(m.fecha);
    if (!clave) continue;
    const acum = porClave.get(clave) ?? { ingresos: 0, egresos: 0 };
    if (m.tipo === "ingreso") acum.ingresos += m.monto;
    else acum.egresos += m.monto;
    porClave.set(clave, acum);
  }
  let acumulado = 0;
  return [...porClave.keys()].sort().map((mes) => {
    const valores = porClave.get(mes) ?? { ingresos: 0, egresos: 0 };
    acumulado += valores.ingresos - valores.egresos;
    const [anio, numMes] = mes.split("-");
    const label = formatoMes.format(new Date(Number(anio), Number(numMes) - 1, 1));
    return { mes, label, ...valores, acumulado };
  });
}

/** Egresos del mes en curso de todas las obras, para el panel. */
export function egresosDelMes(obras: Obra[], mes: string = mesDe(hoyFecha())): number {
  return obras.reduce(
    (total, obra) =>
      total +
      obra.movimientos
        .filter((m) => m.tipo === "egreso" && mesDe(m.fecha) === mes)
        .reduce((s, m) => s + m.monto, 0),
    0,
  );
}

export interface Vencimiento {
  obraId: string;
  obraNombre: string;
  recordatorio: Recordatorio;
  /** Días hasta la fecha; negativo si ya venció. */
  dias: number;
  vencido: boolean;
}

/** Recordatorios pendientes de todas las obras que vencen dentro de `dias` (incluye los vencidos). */
export function proximosVencimientos(obras: Obra[], dias = 7, hoy = hoyFecha()): Vencimiento[] {
  const resultado: Vencimiento[] = [];
  for (const obra of obras) {
    if (obra.estado === "entregado") continue;
    for (const r of obra.recordatorios) {
      if (r.hecho) continue;
      const hasta = diasEntre(hoy, r.fecha);
      if (hasta > dias) continue;
      resultado.push({
        obraId: obra.id,
        obraNombre: obra.nombre,
        recordatorio: r,
        dias: hasta,
        vencido: hasta < 0,
      });
    }
  }
  return resultado.sort((a, b) => a.recordatorio.fecha.localeCompare(b.recordatorio.fecha));
}

/** Composición del gasto. Mismo corte que el gráfico "Gastos por categoría" del tablero. */
export interface GastosPorCategoria {
  key: CategoriaMovimiento;
  label: string;
  monto: number;
  /** Participación sobre lo que se está midiendo; 0 si todavía no hay gastos. */
  pct: number;
}

/**
 * Por defecto solo cuenta lo pagado: lo pendiente es compromiso, no costo.
 */
export function gastosPorCategoria(obras: Obra[], soloPagados = true): GastosPorCategoria[] {
  const montos = new Map<CategoriaMovimiento, number>();
  let suma = 0;
  for (const obra of obras) {
    for (const m of obra.movimientos) {
      if (m.tipo !== "egreso") continue;
      if (soloPagados && !m.pagado) continue;
      montos.set(m.categoria, (montos.get(m.categoria) ?? 0) + m.monto);
      suma += m.monto;
    }
  }
  return CATEGORIAS_MOVIMIENTO.map(({ key, label }) => {
    const monto = montos.get(key) ?? 0;
    return { key, label, monto, pct: suma > 0 ? (monto / suma) * 100 : 0 };
  })
    .filter((g) => g.monto > 0)
    .sort((a, b) => b.monto - a.monto);
}

/** Movimiento pendiente con su obra y su atraso, para las listas de cuentas por cobrar/pagar. */
export interface Pendiente {
  obraId: string;
  obraNombre: string;
  movimiento: Movimiento;
  /** Días hasta el vencimiento; negativo si venció. null si no tiene fecha pactada. */
  dias: number | null;
  vencido: boolean;
}

export function pendientes(obras: Obra[], tipo: Movimiento["tipo"], hoy = hoyFecha()): Pendiente[] {
  const lista: Pendiente[] = [];
  for (const obra of obras) {
    if (obra.estado === "entregado") continue;
    for (const m of obra.movimientos) {
      if (m.tipo !== tipo || m.pagado) continue;
      const dias = m.vencimiento ? diasEntre(hoy, m.vencimiento) : null;
      lista.push({
        obraId: obra.id,
        obraNombre: obra.nombre,
        movimiento: m,
        dias,
        vencido: dias !== null && dias < 0,
      });
    }
  }
  return lista.sort((a, b) => {
    if (a.dias === null) return 1;
    if (b.dias === null) return -1;
    return a.dias - b.dias;
  });
}

export interface ResumenCartera {
  cobrado: number;
  pagado: number;
  /** Cobrado menos pagado de lo ya realizado. */
  resultado: number;
  porCobrar: number;
  porPagar: number;
  vencidoPorCobrar: number;
}

/** Caja de una sola obra, realizada y pendiente. Es la unidad que leen todos los módulos. */
export function cajaObra(obra: Obra, hoy = hoyFecha()): ResumenCartera {
  let cobrado = 0;
  let pagado = 0;
  let porCobrar = 0;
  let porPagar = 0;
  let vencidoPorCobrar = 0;
  for (const m of obra.movimientos) {
    if (!m.pagado) {
      if (m.tipo === "ingreso") {
        porCobrar += m.monto;
        if (m.vencimiento && diasEntre(hoy, m.vencimiento) < 0) vencidoPorCobrar += m.monto;
      } else porPagar += m.monto;
    } else if (m.tipo === "ingreso") cobrado += m.monto;
    else pagado += m.monto;
  }
  return {
    cobrado,
    pagado,
    resultado: cobrado - pagado,
    porCobrar,
    porPagar,
    vencidoPorCobrar,
  };
}

export function resumenCartera(obras: Obra[], hoy = hoyFecha()): ResumenCartera {
  const total: ResumenCartera = {
    cobrado: 0,
    pagado: 0,
    resultado: 0,
    porCobrar: 0,
    porPagar: 0,
    vencidoPorCobrar: 0,
  };
  for (const obra of obras) {
    const c = cajaObra(obra, hoy);
    total.cobrado += c.cobrado;
    total.pagado += c.pagado;
    total.porCobrar += c.porCobrar;
    total.porPagar += c.porPagar;
    total.vencidoPorCobrar += c.vencidoPorCobrar;
  }
  total.resultado = total.cobrado - total.pagado;
  return total;
}

/** Obra que está gastando bastante más rápido de lo que avanza. */
export interface ObraEnRiesgo {
  obra: Obra;
  avance: number;
  /** % del presupuesto ya pagado. */
  gastado: number;
  /** Puntos de desvío: gastado menos avance. */
  desvio: number;
}

export function obrasEnRiesgo(obras: Obra[], minimoDesvio = 10): ObraEnRiesgo[] {
  const riesgo: ObraEnRiesgo[] = [];
  for (const obra of obras) {
    if (obra.estado === "entregado" || obra.presupuesto <= 0) continue;
    const { egresos } = resumenObra(obra);
    const gastado = (egresos / obra.presupuesto) * 100;
    const desvio = gastado - obra.progreso;
    if (desvio >= minimoDesvio || gastado > 100) {
      riesgo.push({ obra, avance: obra.progreso, gastado, desvio });
    }
  }
  return riesgo.sort((a, b) => b.desvio - a.desvio);
}
