import { useSyncExternalStore } from "react";
import {
  DEFAULT_SETTINGS,
  type Cantidades,
  type CalcSettings,
  type LineaSuelta,
} from "./computo/calc";

export type Estado =
  | "cotizacion"
  | "aprobado"
  | "acopio"
  | "estructura"
  | "revoques_techos"
  | "terminaciones"
  | "entregado";

export const ESTADOS: { key: Estado; label: string; tone: string }[] = [
  { key: "cotizacion", label: "Cotización", tone: "status-cotizacion" },
  { key: "aprobado", label: "Aprobado", tone: "status-aprobado" },
  { key: "acopio", label: "Acopio", tone: "status-acopio" },
  { key: "estructura", label: "Estructura", tone: "status-estructura" },
  { key: "revoques_techos", label: "Revoques y techos", tone: "status-revoques" },
  { key: "terminaciones", label: "Terminaciones", tone: "status-terminaciones" },
  { key: "entregado", label: "Llave en mano", tone: "status-entregado" },
];

/** Categorías de gasto. Mismo enum que `movimientos.categoria` en Supabase. */
export const CATEGORIAS_MOVIMIENTO = [
  { key: "materiales", label: "Materiales" },
  { key: "mano_obra", label: "Mano de obra" },
  { key: "subcontrato", label: "Subcontratos" },
  { key: "equipos", label: "Equipos y herramientas" },
  { key: "honorarios", label: "Honorarios" },
  { key: "impuestos", label: "Impuestos y tasas" },
  { key: "otros", label: "Otros" },
] as const;

export type CategoriaMovimiento = (typeof CATEGORIAS_MOVIMIENTO)[number]["key"];

const CATEGORIASVALIDAS = new Set<string>(CATEGORIAS_MOVIMIENTO.map((c) => c.key));

export function etiquetaCategoria(cat: CategoriaMovimiento): string {
  return CATEGORIAS_MOVIMIENTO.find((c) => c.key === cat)?.label ?? cat;
}

/** Movimiento de caja de la obra: cobro al cliente o pago a proveedor/empleado. */
export interface Movimiento {
  id: string;
  tipo: "ingreso" | "egreso";
  /** YYYY-MM-DD — fecha del movimiento de caja. */
  fecha: string;
  /** Cliente, proveedor o empleado. */
  contra: string;
  concepto: string;
  /** ARS, siempre positivo. */
  monto: number;
  categoria: CategoriaMovimiento;
  /** false = todavía no entró ni salió del banco: es cuenta a cobrar o a pagar. */
  pagado: boolean;
  /** YYYY-MM-DD. Sólo tiene sentido en un pendiente. */
  vencimiento: string;
  /** Vínculo opcional con un empleado si el pago salió desde Personal. */
  empleadoId?: string;
}

/** Movimientos viejos no tenían categoría ni vencimiento: se completan al leer. */
function normalizarMovimiento(m: Partial<Movimiento>): Movimiento {
  const categoria = typeof m.categoria === "string" && CATEGORIASVALIDAS.has(m.categoria);
  return {
    id: m.id ?? newId(),
    tipo: m.tipo === "ingreso" ? "ingreso" : "egreso",
    fecha: m.fecha ?? "",
    contra: m.contra ?? "",
    concepto: m.concepto ?? "",
    monto: Number.isFinite(m.monto) ? Number(m.monto) : 0,
    categoria: categoria ? (m.categoria as CategoriaMovimiento) : "otros",
    pagado: m.pagado !== false,
    vencimiento: m.vencimiento ?? "",
    ...(m.empleadoId ? { empleadoId: m.empleadoId } : {}),
  };
}

export type TipoRecordatorio =
  | "cita"
  | "visita"
  | "pago"
  | "vencimiento"
  | "material"
  | "inspeccion"
  | "otro";

export const TIPOS_RECORDATORIO: { key: TipoRecordatorio; label: string }[] = [
  { key: "cita", label: "Cita con cliente" },
  { key: "visita", label: "Visita a obra" },
  { key: "pago", label: "Pago" },
  { key: "vencimiento", label: "Vencimiento" },
  { key: "material", label: "Material" },
  { key: "inspeccion", label: "Inspección" },
  { key: "otro", label: "Otro" },
];

/** Vencimiento o cita dentro de la obra: cita, visita, pago, material, inspección. */
export interface Recordatorio {
  id: string;
  /** YYYY-MM-DD */
  fecha: string;
  /** HH:mm opcional para alarmas */
  hora?: string;
  titulo: string;
  tipo: TipoRecordatorio;
  hecho: boolean;
  creadoEn: string;
}

/** Apunte de la línea de tiempo: visita, llamada o imprevisto. */
export interface NotaObra {
  id: string;
  /** ISO completo, ordena la línea de tiempo. */
  fecha: string;
  texto: string;
}

export interface Obra {
  id: string;
  nombre: string;
  cliente: string;
  telefono: string;
  ubicacion: string;
  capataz: string;
  superficie: number;
  estado: Estado;
  progreso: number;
  presupuesto: number;
  fechaInicio: string;
  fechaFin: string;
  cantidades: Cantidades;
  /** Ítems del pedido que no salen de la planilla (flete, un servicio, material puntual). */
  lineasSueltas: LineaSuelta[];
  movimientos: Movimiento[];
  recordatorios: Recordatorio[];
  notasObra: NotaObra[];
  updatedAt: string;
}

export type RolEmpleado =
  | "oficial"
  | "ayudante"
  | "capataz"
  | "maquinista"
  | "administrativo"
  | "otro";

export const ROLES_EMPLEADO: { key: RolEmpleado; label: string }[] = [
  { key: "oficial", label: "Oficial" },
  { key: "ayudante", label: "Ayudante" },
  { key: "capataz", label: "Capataz" },
  { key: "maquinista", label: "Maquinista" },
  { key: "administrativo", label: "Administrativo" },
  { key: "otro", label: "Otro" },
];

export interface Empleado {
  id: string;
  nombre: string;
  rol: RolEmpleado;
  cuilDni: string;
  telefono: string;
  valorJornal: number;
  valorHora: number;
  obraAsignadaId: string;
  activo: boolean;
  notas: string;
  updatedAt: string;
}

export interface PagoEmpleado {
  id: string;
  empleadoId: string;
  obraId: string;
  movimientoId: string;
  fecha: string;
  diasTrabajados: number;
  horasExtra: number;
  monto: number;
  concepto: string;
  pagado: boolean;
  updatedAt: string;
}

export type TipoContacto = "cliente" | "proveedor" | "empleado" | "subcontratista" | "otro";

export const TIPOS_CONTACTO: { key: TipoContacto; label: string }[] = [
  { key: "cliente", label: "Cliente" },
  { key: "proveedor", label: "Proveedor / Corralón" },
  { key: "empleado", label: "Empleado" },
  { key: "subcontratista", label: "Subcontratista" },
  { key: "otro", label: "Otro" },
];

export interface Contacto {
  id: string;
  tipo: TipoContacto;
  nombre: string;
  empresa: string;
  rubro: string;
  telefono: string;
  email: string;
  cuit: string;
  direccion: string;
  notas: string;
  activo: boolean;
  updatedAt: string;
}

export type EstadoOrdenCompra = "pendiente" | "comprado" | "recibido";

export const ESTADOS_COMPRA: { key: EstadoOrdenCompra; label: string }[] = [
  { key: "pendiente", label: "Pendiente" },
  { key: "comprado", label: "Comprado" },
  { key: "recibido", label: "Recibido en obra / depósito" },
];

export interface OrdenCompra {
  id: string;
  obraId: string;
  proveedor: string;
  materialKey: string;
  materialNombre: string;
  cantidad: number;
  unidad: string;
  monto: number;
  estado: EstadoOrdenCompra;
  fecha: string;
  notas: string;
  movimientoId: string;
  updatedAt: string;
}

export interface AppState {
  version: 2;
  obras: Obra[];
  settings: CalcSettings;
  empleados: Empleado[];
  pagosEmpleados: PagoEmpleado[];
  contactos: Contacto[];
  ordenesCompra: OrdenCompra[];
}

export type StoreMutation =
  | { kind: "upsert_obra"; obra: Obra }
  | { kind: "delete_obra"; id: string }
  | { kind: "upsert_movimiento"; obraId: string; movimiento: Movimiento }
  | { kind: "delete_movimiento"; id: string }
  | { kind: "upsert_recordatorio"; obraId: string; recordatorio: Recordatorio }
  | { kind: "delete_recordatorio"; id: string }
  | { kind: "add_nota"; obraId: string; nota: NotaObra }
  | { kind: "delete_nota"; id: string }
  | { kind: "update_settings"; settings: CalcSettings }
  | { kind: "upsert_empleado"; empleado: Empleado }
  | { kind: "delete_empleado"; id: string }
  | { kind: "upsert_pago_empleado"; pago: PagoEmpleado }
  | { kind: "delete_pago_empleado"; id: string }
  | { kind: "upsert_contacto"; contacto: Contacto }
  | { kind: "delete_contacto"; id: string }
  | { kind: "upsert_orden_compra"; orden: OrdenCompra }
  | { kind: "delete_orden_compra"; id: string }
  | { kind: "replace_all"; state: AppState };

const KEY = "arconstructora:v2";
/** Esquema anterior, con `notas` como texto libre y sin finanzas. Se sigue leyendo. */
const KEY_V1 = "arconstructora:v1";

/** Los movimientos guardados antes de la categoría no la traen: la lectura los completa. */
export type ObraV1 = Omit<Partial<Obra>, "movimientos"> & {
  notas?: string;
  movimientos?: Partial<Movimiento>[];
};

/** Deja cualquier obra guardada en formato v2: rellena colecciones y pasa `notas` a la línea de tiempo. */
export function normalizarObra(bruta: ObraV1): Obra {
  const { notas, ...campos } = bruta;
  const base = blankObra();
  const obra: Obra = {
    ...base,
    ...campos,
    cantidades: bruta.cantidades ?? {},
    lineasSueltas: Array.isArray(bruta.lineasSueltas) ? bruta.lineasSueltas : [],
    movimientos: Array.isArray(bruta.movimientos)
      ? bruta.movimientos.map(normalizarMovimiento)
      : [],
    recordatorios: Array.isArray(bruta.recordatorios) ? bruta.recordatorios : [],
    notasObra: Array.isArray(bruta.notasObra) ? bruta.notasObra : [],
  };
  const notaVieja = typeof notas === "string" ? notas.trim() : "";
  if (notaVieja && obra.notasObra.length === 0) {
    obra.notasObra = [
      { id: newId(), fecha: obra.updatedAt || new Date().toISOString(), texto: notaVieja },
    ];
  }
  return obra;
}

function normalizarEmpleado(e: Partial<Empleado>): Empleado {
  return {
    id: e.id ?? newId(),
    nombre: e.nombre ?? "",
    rol: e.rol ?? "oficial",
    cuilDni: e.cuilDni ?? "",
    telefono: e.telefono ?? "",
    valorJornal: Number.isFinite(e.valorJornal) ? Number(e.valorJornal) : 0,
    valorHora: Number.isFinite(e.valorHora) ? Number(e.valorHora) : 0,
    obraAsignadaId: e.obraAsignadaId ?? "",
    activo: e.activo !== false,
    notas: e.notas ?? "",
    updatedAt: e.updatedAt ?? new Date().toISOString(),
  };
}

function normalizarPagoEmpleado(p: Partial<PagoEmpleado>): PagoEmpleado {
  return {
    id: p.id ?? newId(),
    empleadoId: p.empleadoId ?? "",
    obraId: p.obraId ?? "",
    movimientoId: p.movimientoId ?? "",
    fecha: p.fecha ?? "",
    diasTrabajados: Number.isFinite(p.diasTrabajados) ? Number(p.diasTrabajados) : 0,
    horasExtra: Number.isFinite(p.horasExtra) ? Number(p.horasExtra) : 0,
    monto: Number.isFinite(p.monto) ? Number(p.monto) : 0,
    concepto: p.concepto ?? "",
    pagado: p.pagado !== false,
    updatedAt: p.updatedAt ?? new Date().toISOString(),
  };
}

function normalizarContacto(c: Partial<Contacto>): Contacto {
  return {
    id: c.id ?? newId(),
    tipo: c.tipo ?? "proveedor",
    nombre: c.nombre ?? "",
    empresa: c.empresa ?? "",
    rubro: c.rubro ?? "",
    telefono: c.telefono ?? "",
    email: c.email ?? "",
    cuit: c.cuit ?? "",
    direccion: c.direccion ?? "",
    notas: c.notas ?? "",
    activo: c.activo !== false,
    updatedAt: c.updatedAt ?? new Date().toISOString(),
  };
}

function normalizarOrdenCompra(o: Partial<OrdenCompra>): OrdenCompra {
  return {
    id: o.id ?? newId(),
    obraId: o.obraId ?? "",
    proveedor: o.proveedor ?? "",
    materialKey: o.materialKey ?? "",
    materialNombre: o.materialNombre ?? "",
    cantidad: Number.isFinite(o.cantidad) ? Number(o.cantidad) : 0,
    unidad: o.unidad ?? "",
    monto: Number.isFinite(o.monto) ? Number(o.monto) : 0,
    estado: o.estado ?? "pendiente",
    fecha: o.fecha ?? "",
    notas: o.notas ?? "",
    movimientoId: o.movimientoId ?? "",
    updatedAt: o.updatedAt ?? new Date().toISOString(),
  };
}

/** La app arranca vacía: las obras reales las carga quien la usa. */
const SEED: AppState = {
  version: 2,
  settings: DEFAULT_SETTINGS,
  obras: [],
  empleados: [],
  pagosEmpleados: [],
  contactos: [],
  ordenesCompra: [],
};

let state: AppState = SEED;
let hydrated = false;
let activeOwnerId: string | null = null;
const listeners = new Set<() => void>();
const mutationListeners = new Set<(m: StoreMutation) => void>();

function storageKey(): string {
  return activeOwnerId ? `${KEY}:${activeOwnerId}` : KEY;
}

function emit() {
  for (const l of listeners) l();
}

function emitMutation(m: StoreMutation) {
  for (const l of mutationListeners) l(m);
}

export function onStoreMutation(fn: (m: StoreMutation) => void): () => void {
  mutationListeners.add(fn);
  return () => mutationListeners.delete(fn);
}

function persist() {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(state));
  } catch {
    /* almacenamiento lleno o bloqueado */
  }
}

/** Aísla el caché local por usuario autenticado y limpia memoria al cerrar sesión. */
export function setStoreOwner(userId: string | null) {
  activeOwnerId = userId;
  hydrated = false;
  state = SEED;
  if (userId) {
    hydrateStore();
  } else {
    emit();
  }
}

export function clearStoreCache(userId: string) {
  try {
    localStorage.removeItem(`${KEY}:${userId}`);
  } catch {
    /* ignorar */
  }
}

function leerObras(brutas: ObraV1[]): Obra[] {
  return brutas.map(normalizarObra);
}

function normalizarEstado(parsed: Partial<AppState>): AppState {
  return {
    version: 2,
    obras: Array.isArray(parsed.obras) ? leerObras(parsed.obras) : [],
    settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    empleados: Array.isArray(parsed.empleados) ? parsed.empleados.map(normalizarEmpleado) : [],
    pagosEmpleados: Array.isArray(parsed.pagosEmpleados)
      ? parsed.pagosEmpleados.map(normalizarPagoEmpleado)
      : [],
    contactos: Array.isArray(parsed.contactos) ? parsed.contactos.map(normalizarContacto) : [],
    ordenesCompra: Array.isArray(parsed.ordenesCompra)
      ? parsed.ordenesCompra.map(normalizarOrdenCompra)
      : [],
  };
}

/** Lee lo guardado en este dispositivo. Se llama una vez en el cliente. */
export function hydrateStore() {
  if (hydrated) return;
  hydrated = true;
  try {
    // v1 se conserva a propósito en modo local sin nube; con usuario autenticado solo se lee su clave aislada.
    const raw = activeOwnerId
      ? localStorage.getItem(storageKey())
      : (localStorage.getItem(KEY) ?? localStorage.getItem(KEY_V1));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      state = normalizarEstado(parsed);
      emit();
    }
  } catch {
    /* datos corruptos: la app sigue vacía en vez de romper */
  }
}

/** Reemplaza el estado desde Supabase sin disparar una re-subida inmediata. */
export function applyCloudState(next: Partial<AppState>) {
  state = normalizarEstado(next);
  persist();
  emit();
}

function set(next: AppState, mutation?: StoreMutation) {
  state = next;
  persist();
  emit();
  if (mutation) emitMutation(mutation);
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => SEED,
  );
}

export function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : String(Date.now());
}

export function blankObra(partial: Partial<Obra> = {}): Obra {
  return {
    id: newId(),
    nombre: "Nueva obra",
    cliente: "",
    telefono: "",
    ubicacion: "",
    capataz: "",
    superficie: 0,
    estado: "cotizacion",
    progreso: 0,
    presupuesto: 0,
    fechaInicio: "",
    fechaFin: "",
    cantidades: {},
    lineasSueltas: [],
    movimientos: [],
    recordatorios: [],
    notasObra: [],
    updatedAt: new Date().toISOString(),
    ...partial,
  };
}

export function upsertObra(obra: Obra) {
  const o = { ...obra, updatedAt: new Date().toISOString() };
  const exists = state.obras.some((x) => x.id === o.id);
  set(
    {
      ...state,
      obras: exists ? state.obras.map((x) => (x.id === o.id ? o : x)) : [o, ...state.obras],
    },
    { kind: "upsert_obra", obra: o },
  );
}

export function deleteObra(id: string) {
  set({ ...state, obras: state.obras.filter((x) => x.id !== id) }, { kind: "delete_obra", id });
}

function patchObra(
  id: string,
  fn: (obra: Obra) => Obra,
  buildMutation?: (updated: Obra) => StoreMutation | undefined,
) {
  const objetivo = state.obras.find((x) => x.id === id);
  if (!objetivo) return;
  const updated = { ...fn(objetivo), updatedAt: new Date().toISOString() };
  set(
    {
      ...state,
      obras: state.obras.map((x) => (x.id === id ? updated : x)),
    },
    buildMutation?.(updated),
  );
}

export function addMovimiento(obraId: string, datos: Omit<Movimiento, "id">) {
  const nuevo: Movimiento = { ...datos, id: newId() };
  patchObra(
    obraId,
    (o) => ({ ...o, movimientos: [nuevo, ...o.movimientos] }),
    () => ({ kind: "upsert_movimiento", obraId, movimiento: nuevo }),
  );
  return nuevo;
}

export function toggleMovimientoPagado(obraId: string, movimientoId: string) {
  let actualizado: Movimiento | undefined;
  patchObra(
    obraId,
    (o) => ({
      ...o,
      movimientos: o.movimientos.map((m) => {
        if (m.id !== movimientoId) return m;
        actualizado = { ...m, pagado: !m.pagado };
        return actualizado;
      }),
    }),
    () => (actualizado ? { kind: "upsert_movimiento", obraId, movimiento: actualizado } : undefined),
  );
}

export function deleteMovimiento(obraId: string, movimientoId: string) {
  patchObra(
    obraId,
    (o) => ({
      ...o,
      movimientos: o.movimientos.filter((m) => m.id !== movimientoId),
    }),
    () => ({ kind: "delete_movimiento", id: movimientoId }),
  );
}

export function addRecordatorio(
  obraId: string,
  datos: Omit<Recordatorio, "id" | "creadoEn" | "hecho">,
) {
  const nuevo: Recordatorio = { ...datos, id: newId(), hecho: false, creadoEn: new Date().toISOString() };
  patchObra(
    obraId,
    (o) => ({
      ...o,
      recordatorios: [nuevo, ...o.recordatorios],
    }),
    () => ({ kind: "upsert_recordatorio", obraId, recordatorio: nuevo }),
  );
}

export function toggleRecordatorio(obraId: string, recordatorioId: string) {
  let actualizado: Recordatorio | undefined;
  patchObra(
    obraId,
    (o) => ({
      ...o,
      recordatorios: o.recordatorios.map((r) => {
        if (r.id !== recordatorioId) return r;
        actualizado = { ...r, hecho: !r.hecho };
        return actualizado;
      }),
    }),
    () =>
      actualizado ? { kind: "upsert_recordatorio", obraId, recordatorio: actualizado } : undefined,
  );
}

export function deleteRecordatorio(obraId: string, recordatorioId: string) {
  patchObra(
    obraId,
    (o) => ({
      ...o,
      recordatorios: o.recordatorios.filter((r) => r.id !== recordatorioId),
    }),
    () => ({ kind: "delete_recordatorio", id: recordatorioId }),
  );
}

export function addNota(obraId: string, texto: string) {
  const limpio = texto.trim();
  if (!limpio) return;
  const nueva: NotaObra = { id: newId(), fecha: new Date().toISOString(), texto: limpio };
  patchObra(
    obraId,
    (o) => ({
      ...o,
      notasObra: [nueva, ...o.notasObra],
    }),
    () => ({ kind: "add_nota", obraId, nota: nueva }),
  );
}

export function deleteNota(obraId: string, notaId: string) {
  patchObra(
    obraId,
    (o) => ({ ...o, notasObra: o.notasObra.filter((n) => n.id !== notaId) }),
    () => ({ kind: "delete_nota", id: notaId }),
  );
}

export function updateSettings(patch: Partial<CalcSettings>) {
  const nextSettings = { ...state.settings, ...patch };
  set({ ...state, settings: nextSettings }, { kind: "update_settings", settings: nextSettings });
}

export function upsertEmpleado(datos: Omit<Empleado, "id" | "updatedAt"> & { id?: string }) {
  const emp: Empleado = normalizarEmpleado({
    ...datos,
    id: datos.id ?? newId(),
    updatedAt: new Date().toISOString(),
  });
  const exists = state.empleados.some((x) => x.id === emp.id);
  set(
    {
      ...state,
      empleados: exists
        ? state.empleados.map((x) => (x.id === emp.id ? emp : x))
        : [emp, ...state.empleados],
    },
    { kind: "upsert_empleado", empleado: emp },
  );
  return emp;
}

export function deleteEmpleado(id: string) {
  set(
    {
      ...state,
      empleados: state.empleados.filter((x) => x.id !== id),
      pagosEmpleados: state.pagosEmpleados.filter((p) => p.empleadoId !== id),
    },
    { kind: "delete_empleado", id },
  );
}

export function addPagoEmpleado(
  datos: Omit<PagoEmpleado, "id" | "updatedAt" | "movimientoId"> & {
    id?: string;
    registrarEnCajaObra?: boolean;
  },
) {
  const emp = state.empleados.find((e) => e.id === datos.empleadoId);
  let movimientoId = "";
  let nextObras = state.obras;
  let movimientoCreado: Movimiento | null = null;

  if (datos.obraId && datos.registrarEnCajaObra !== false) {
    const mov: Movimiento = {
      id: newId(),
      tipo: "egreso",
      fecha: datos.fecha,
      contra: emp?.nombre || "Personal",
      concepto: datos.concepto || "Pago de mano de obra",
      monto: datos.monto,
      categoria: "mano_obra",
      pagado: datos.pagado,
      vencimiento: datos.pagado ? "" : datos.fecha,
      empleadoId: datos.empleadoId,
    };
    movimientoId = mov.id;
    movimientoCreado = mov;
    nextObras = state.obras.map((o) =>
      o.id === datos.obraId
        ? { ...o, movimientos: [mov, ...o.movimientos], updatedAt: new Date().toISOString() }
        : o,
    );
  }

  const pago: PagoEmpleado = normalizarPagoEmpleado({
    ...datos,
    id: datos.id ?? newId(),
    movimientoId,
    updatedAt: new Date().toISOString(),
  });

  set(
    {
      ...state,
      obras: nextObras,
      pagosEmpleados: [pago, ...state.pagosEmpleados],
    },
    undefined,
  );
  if (movimientoCreado && datos.obraId) {
    emitMutation({ kind: "upsert_movimiento", obraId: datos.obraId, movimiento: movimientoCreado });
  }
  emitMutation({ kind: "upsert_pago_empleado", pago });
  return pago;
}

export function deletePagoEmpleado(id: string) {
  const pago = state.pagosEmpleados.find((p) => p.id === id);
  let nextObras = state.obras;
  if (pago?.movimientoId && pago.obraId) {
    nextObras = state.obras.map((o) =>
      o.id === pago.obraId
        ? {
            ...o,
            movimientos: o.movimientos.filter((m) => m.id !== pago.movimientoId),
            updatedAt: new Date().toISOString(),
          }
        : o,
    );
  }
  set(
    {
      ...state,
      obras: nextObras,
      pagosEmpleados: state.pagosEmpleados.filter((p) => p.id !== id),
    },
    { kind: "delete_pago_empleado", id },
  );
  if (pago?.movimientoId) {
    emitMutation({ kind: "delete_movimiento", id: pago.movimientoId });
  }
}

export function upsertContacto(datos: Omit<Contacto, "id" | "updatedAt"> & { id?: string }) {
  const contacto: Contacto = normalizarContacto({
    ...datos,
    id: datos.id ?? newId(),
    updatedAt: new Date().toISOString(),
  });
  const exists = state.contactos.some((x) => x.id === contacto.id);
  set(
    {
      ...state,
      contactos: exists
        ? state.contactos.map((x) => (x.id === contacto.id ? contacto : x))
        : [contacto, ...state.contactos],
    },
    { kind: "upsert_contacto", contacto },
  );
  return contacto;
}

export function deleteContacto(id: string) {
  set(
    { ...state, contactos: state.contactos.filter((c) => c.id !== id) },
    { kind: "delete_contacto", id },
  );
}

export function upsertOrdenCompra(datos: Omit<OrdenCompra, "id" | "updatedAt"> & { id?: string }) {
  const orden: OrdenCompra = normalizarOrdenCompra({
    ...datos,
    id: datos.id ?? newId(),
    updatedAt: new Date().toISOString(),
  });
  const exists = state.ordenesCompra.some((x) => x.id === orden.id);
  set(
    {
      ...state,
      ordenesCompra: exists
        ? state.ordenesCompra.map((x) => (x.id === orden.id ? orden : x))
        : [orden, ...state.ordenesCompra],
    },
    { kind: "upsert_orden_compra", orden },
  );
  return orden;
}

export function deleteOrdenCompra(id: string) {
  set(
    { ...state, ordenesCompra: state.ordenesCompra.filter((o) => o.id !== id) },
    { kind: "delete_orden_compra", id },
  );
}

/** Archivo de proyecto (.json) para guardar/cargar fuera de la app. */
export interface ProyectoArchivo {
  app: "ARConstructora";
  version: 2;
  obra: Obra;
  settings: CalcSettings;
}

export function parseProyecto(text: string): ProyectoArchivo {
  const data = JSON.parse(text) as Partial<ProyectoArchivo> & { version?: number };
  if (data.app !== "ARConstructora" || !data.obra || typeof data.obra !== "object") {
    throw new Error("El archivo no es un proyecto de AR Constructora.");
  }
  return {
    app: "ARConstructora",
    version: 2,
    obra: normalizarObra(data.obra),
    settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) },
  };
}

/** Copia de seguridad de todo: las obras, personal, contactos, compras y configuración. */
export function snapshot(): AppState {
  return state;
}

/** Reemplaza el estado completo por un respaldo leído de archivo. */
export function restoreSnapshot(text: string) {
  const data = JSON.parse(text) as Partial<AppState>;
  if (!Array.isArray(data.obras)) {
    throw new Error("El archivo no es un respaldo de AR Constructora.");
  }
  const next = normalizarEstado(data);
  set(next, { kind: "replace_all", state: next });
}
