import { useSyncExternalStore } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import {
  applyCloudState,
  clearStoreCache,
  newId,
  onStoreMutation,
  restoreSnapshot,
  setStoreOwner,
  snapshot,
  type AppState,
  type Contacto,
  type Empleado,
  type Movimiento,
  type NotaObra,
  type Obra,
  type OrdenCompra,
  type PagoEmpleado,
  type Recordatorio,
  type StoreMutation,
} from "./obras-store";
import { DEFAULT_SETTINGS, type CalcSettings } from "./computo/calc";
import {
  createVaultCheck,
  decryptBytes,
  decryptJson,
  deriveVaultKey,
  encryptBytes,
  encryptJson,
  exportVaultKeyJwk,
  generateSalt,
  importVaultKeyJwk,
  verifyVaultCheck,
} from "./crypto-vault";
import { logAppError } from "./error-log";
import { downloadBlob, slug } from "./format";

export const APP_SLUG =
  (import.meta.env["VITE_APP_SLUG"] as string | undefined)?.trim() || "calculadora_obras";
export const PORTAL_URL =
  (import.meta.env["VITE_PORTAL_URL"] as string | undefined)?.trim() || "https://www.impulsatunegocio.digital";

export const DEVELOPER_SUPERUSER_EMAILS = new Set(["maxi.91.2017@gmail.com"]);

export function isDeveloperSuperuser(
  input?: string | { email?: string | null; rol?: string | null } | null,
): boolean {
  if (!input) return false;
  if (typeof input === "string") {
    return DEVELOPER_SUPERUSER_EMAILS.has(input.trim().toLowerCase());
  }
  const email = (input.email ?? "").trim().toLowerCase();
  return DEVELOPER_SUPERUSER_EMAILS.has(email) || input.rol === "admin";
}

export type UserRol = "admin" | "editor" | "bloqueado";
export type VaultStatus = "none" | "needs_setup" | "locked" | "unlocked";
export type LicenseStatus = "active" | "trialing" | "expired" | "none";
export type LicensePlanType = "trial" | "mensual" | "pago_unico";

export interface UserLicense {
  appSlug: string;
  status: LicenseStatus;
  planType: LicensePlanType;
  expiresAt: string | null;
  daysLeft: number | null;
  isActive: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  nombre: string;
  rol: UserRol;
  vaultSalt: string | null;
  vaultCheck: string | null;
  createdAt: string;
}

export interface ArchivoNube {
  id: string;
  bucket: "pdfs" | "backups" | "fotos";
  storagePath: string;
  nombre: string;
  tipo: "presupuesto_pdf" | "backup_json" | "documento" | "foto_obra";
  mimeType: string;
  obraId: string;
  sizeBytes: number;
  createdAt: string;
}

export type CloudSyncStatus = "disabled" | "idle" | "syncing" | "synced" | "error";

export interface CloudStatusState {
  configured: boolean;
  loadingAuth: boolean;
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  license: UserLicense | null;
  vaultStatus: VaultStatus;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  lastError: string | null;
}

let cloudState: CloudStatusState = {
  configured: isSupabaseConfigured,
  loadingAuth: isSupabaseConfigured,
  user: null,
  session: null,
  profile: null,
  license: null,
  vaultStatus: "none",
  syncStatus: isSupabaseConfigured ? "idle" : "disabled",
  lastSyncedAt: null,
  lastError: null,
};

const cloudListeners = new Set<() => void>();
let initialized = false;
let syncQueue: Promise<void> = Promise.resolve();
let unsubMutation: (() => void) | null = null;
let activeVaultKey: CryptoKey | null = null;
let lastLoadedUserId: string | null = null;
let loadSeq = 0;

function vaultStorageKey(userId: string): string {
  return `arconstructora:vkey:${userId}`;
}

function setCloud(patch: Partial<CloudStatusState>) {
  cloudState = { ...cloudState, ...patch };
  for (const l of cloudListeners) l();
}

export function getCloudStatus(): CloudStatusState {
  return cloudState;
}

export function useCloudStatus(): CloudStatusState {
  return useSyncExternalStore(
    (l) => {
      cloudListeners.add(l);
      return () => cloudListeners.delete(l);
    },
    () => cloudState,
    () => cloudState,
  );
}

export function isAllowedProfile(profile: UserProfile | null): boolean {
  if (!profile) return false;
  if (isDeveloperSuperuser(profile)) return true;
  return profile.rol === "admin" || profile.rol === "editor";
}

export function calcLicenseDaysLeft(expiresAt: string | null, nowMs = Date.now()): number | null {
  if (!expiresAt) return null;
  const target = Date.parse(expiresAt);
  if (!Number.isFinite(target)) return 0;
  return Math.max(0, Math.ceil((target - nowMs) / 86_400_000));
}

export function hasActiveLicense(license: UserLicense | null, nowMs = Date.now()): boolean {
  if (!license) return false;
  if (license.status !== "active" && license.status !== "trialing") return false;
  if (license.planType === "pago_unico" && license.expiresAt === null) return true;
  if (!license.expiresAt) return false;
  const target = Date.parse(license.expiresAt);
  return Number.isFinite(target) && target > nowMs;
}

export function parseLicenseRow(
  row: { app_slug?: string; status?: string; plan_type?: string; expires_at?: string | null } | null,
  nowMs = Date.now(),
): UserLicense | null {
  if (!row) return null;
  const status: LicenseStatus =
    row.status === "active" || row.status === "trialing" || row.status === "expired"
      ? row.status
      : "none";
  const planType: LicensePlanType =
    row.plan_type === "trial" || row.plan_type === "pago_unico" ? row.plan_type : "mensual";
  const expiresAt = row.expires_at ?? null;
  const daysLeft = calcLicenseDaysLeft(expiresAt, nowMs);
  const draft: UserLicense = {
    appSlug: row.app_slug ?? APP_SLUG,
    status,
    planType,
    expiresAt,
    daysLeft,
    isActive: false,
  };
  return { ...draft, isActive: hasActiveLicense(draft, nowMs) };
}

export function canReadCloud(profile: UserProfile | null): boolean {
  return isAllowedProfile(profile) && Boolean(cloudState.license?.isActive);
}

export function canEditCloud(profile: UserProfile | null): boolean {
  return isAllowedProfile(profile) && Boolean(cloudState.license?.isActive);
}

function requireUnlockedVault(): { sb: NonNullable<ReturnType<typeof getSupabaseClient>>; uid: string; key: CryptoKey } {
  const sb = getSupabaseClient();
  const uid = cloudState.user?.id;
  if (!sb || !uid || !isAllowedProfile(cloudState.profile)) {
    throw new Error("Iniciá sesión con una cuenta autorizada para sincronizar.");
  }
  if (!activeVaultKey || cloudState.vaultStatus !== "unlocked") {
    throw new Error("Desbloqueá tu bóveda privada antes de leer o guardar datos.");
  }
  return { sb, uid, key: activeVaultKey };
}

function enqueueSync(task: () => Promise<void>) {
  syncQueue = syncQueue
    .then(async () => {
      setCloud({ syncStatus: "syncing", lastError: null });
      await task();
      setCloud({ syncStatus: "synced", lastSyncedAt: new Date().toISOString() });
    })
    .catch((err) => {
      logAppError("nube", err);
      const msg = err instanceof Error ? err.message : "Error al sincronizar con la nube";
      setCloud({ syncStatus: "error", lastError: msg });
      toast.error(`Nube: ${msg}`);
    });
  return syncQueue;
}

function isDemoId(id: string) {
  return id.startsWith("demo-");
}

function realId(id?: string | null): string | null {
  return id && !isDemoId(id) ? id : null;
}

async function toDbObra(uid: string, key: CryptoKey, o: Obra) {
  const payload = {
    nombre: o.nombre,
    cliente: o.cliente,
    telefono: o.telefono,
    ubicacion: o.ubicacion,
    capataz: o.capataz,
    superficie: o.superficie,
    estado: o.estado,
    progreso: o.progreso,
    presupuesto: o.presupuesto,
    fechaInicio: o.fechaInicio,
    fechaFin: o.fechaFin,
    cantidades: o.cantidades,
    lineasSueltas: o.lineasSueltas,
    updatedAt: o.updatedAt || new Date().toISOString(),
  };
  return {
    id: o.id,
    owner_id: uid,
    datos_cifrados: await encryptJson(key, payload),
    updated_at: o.updatedAt || new Date().toISOString(),
  };
}

async function toDbMovimiento(uid: string, key: CryptoKey, obraId: string, m: Movimiento) {
  const payload = {
    tipo: m.tipo,
    fecha: m.fecha,
    contra: m.contra,
    concepto: m.concepto,
    monto: m.monto,
    categoria: m.categoria,
    pagado: m.pagado,
    vencimiento: m.vencimiento,
    ...(m.empleadoId ? { empleadoId: m.empleadoId } : {}),
  };
  return {
    id: m.id,
    owner_id: uid,
    obra_id: obraId,
    empleado_id: m.empleadoId || null,
    datos_cifrados: await encryptJson(key, payload),
  };
}

async function toDbRecordatorio(uid: string, key: CryptoKey, obraId: string, r: Recordatorio) {
  const payload = {
    fecha: r.fecha,
    ...(r.hora ? { hora: r.hora } : {}),
    titulo: r.titulo,
    tipo: r.tipo,
    hecho: r.hecho,
    creadoEn: r.creadoEn,
  };
  return {
    id: r.id,
    owner_id: uid,
    obra_id: obraId,
    datos_cifrados: await encryptJson(key, payload),
  };
}

async function toDbNota(uid: string, key: CryptoKey, obraId: string, n: NotaObra) {
  return {
    id: n.id,
    owner_id: uid,
    obra_id: obraId,
    datos_cifrados: await encryptJson(key, { fecha: n.fecha, texto: n.texto }),
  };
}

async function toDbEmpleado(uid: string, key: CryptoKey, e: Empleado) {
  const obraAsignadaId = realId(e.obraAsignadaId);
  const payload = {
    nombre: e.nombre,
    rol: e.rol,
    cuilDni: e.cuilDni,
    telefono: e.telefono,
    valorJornal: e.valorJornal,
    valorHora: e.valorHora,
    obraAsignadaId: obraAsignadaId ?? "",
    activo: e.activo,
    notas: e.notas,
    updatedAt: e.updatedAt || new Date().toISOString(),
  };
  return {
    id: e.id,
    owner_id: uid,
    obra_asignada_id: obraAsignadaId,
    datos_cifrados: await encryptJson(key, payload),
    updated_at: e.updatedAt || new Date().toISOString(),
  };
}

async function toDbPagoEmpleado(uid: string, key: CryptoKey, p: PagoEmpleado) {
  const obraId = realId(p.obraId);
  const movimientoId = obraId ? p.movimientoId || null : null;
  const payload = {
    fecha: p.fecha,
    diasTrabajados: p.diasTrabajados,
    horasExtra: p.horasExtra,
    monto: p.monto,
    concepto: p.concepto,
    pagado: p.pagado,
    updatedAt: p.updatedAt || new Date().toISOString(),
  };
  return {
    id: p.id,
    owner_id: uid,
    empleado_id: p.empleadoId,
    obra_id: obraId,
    movimiento_id: movimientoId,
    datos_cifrados: await encryptJson(key, payload),
    updated_at: p.updatedAt || new Date().toISOString(),
  };
}

async function toDbContacto(uid: string, key: CryptoKey, c: Contacto) {
  const payload = {
    tipo: c.tipo,
    nombre: c.nombre,
    empresa: c.empresa,
    rubro: c.rubro,
    telefono: c.telefono,
    email: c.email,
    cuit: c.cuit,
    direccion: c.direccion,
    notas: c.notas,
    activo: c.activo,
    updatedAt: c.updatedAt || new Date().toISOString(),
  };
  return {
    id: c.id,
    owner_id: uid,
    datos_cifrados: await encryptJson(key, payload),
    updated_at: c.updatedAt || new Date().toISOString(),
  };
}

async function toDbOrdenCompra(uid: string, key: CryptoKey, o: OrdenCompra) {
  const obraId = realId(o.obraId);
  const movimientoId = obraId || !o.obraId ? o.movimientoId || null : null;
  const payload = {
    proveedor: o.proveedor,
    materialKey: o.materialKey,
    materialNombre: o.materialNombre,
    cantidad: o.cantidad,
    unidad: o.unidad,
    monto: o.monto,
    estado: o.estado,
    fecha: o.fecha,
    notas: o.notas,
    movimientoId: movimientoId ?? "",
    updatedAt: o.updatedAt || new Date().toISOString(),
  };
  return {
    id: o.id,
    owner_id: uid,
    obra_id: obraId,
    movimiento_id: movimientoId,
    datos_cifrados: await encryptJson(key, payload),
    updated_at: o.updatedAt || new Date().toISOString(),
  };
}

async function upsertObraConHijos(obra: Obra) {
  if (isDemoId(obra.id)) return;
  const { sb, uid, key } = requireUnlockedVault();

  const { error: eObra } = await sb
    .from("obras")
    .upsert(await toDbObra(uid, key, obra), { onConflict: "id" });
  if (eObra) throw eObra;

  if (obra.movimientos.length > 0) {
    const rows = await Promise.all(
      obra.movimientos.map((m) => toDbMovimiento(uid, key, obra.id, m)),
    );
    const { error } = await sb.from("movimientos").upsert(rows, { onConflict: "id" });
    if (error) throw error;
  }
  if (obra.recordatorios.length > 0) {
    const rows = await Promise.all(
      obra.recordatorios.map((r) => toDbRecordatorio(uid, key, obra.id, r)),
    );
    const { error } = await sb.from("recordatorios").upsert(rows, { onConflict: "id" });
    if (error) throw error;
  }
  if (obra.notasObra.length > 0) {
    const rows = await Promise.all(obra.notasObra.map((n) => toDbNota(uid, key, obra.id, n)));
    const { error } = await sb.from("notas_obra").upsert(rows, { onConflict: "id" });
    if (error) throw error;
  }
}

export async function pushAllToCloud(st: AppState = snapshot()) {
  if (!activeVaultKey || cloudState.vaultStatus !== "unlocked" || !isAllowedProfile(cloudState.profile)) {
    return;
  }
  const { sb, uid, key } = requireUnlockedVault();

  const { error: eSet } = await sb.from("empresa_settings").upsert(
    { owner_id: uid, datos_cifrados: await encryptJson(key, st.settings) },
    { onConflict: "owner_id" },
  );
  if (eSet) throw eSet;

  const obrasReales = st.obras.filter((o) => !isDemoId(o.id));
  for (const o of obrasReales) {
    await upsertObraConHijos(o);
  }
  if (st.empleados.length > 0) {
    const rows = await Promise.all(st.empleados.map((e) => toDbEmpleado(uid, key, e)));
    const { error } = await sb.from("empleados").upsert(rows, { onConflict: "id" });
    if (error) throw error;
  }
  const pagosReales = st.pagosEmpleados.filter((p) => !p.obraId || !isDemoId(p.obraId));
  if (pagosReales.length > 0) {
    const rows = await Promise.all(pagosReales.map((p) => toDbPagoEmpleado(uid, key, p)));
    const { error } = await sb.from("pagos_empleados").upsert(rows, { onConflict: "id" });
    if (error) throw error;
  }
  if (st.contactos.length > 0) {
    const rows = await Promise.all(st.contactos.map((c) => toDbContacto(uid, key, c)));
    const { error } = await sb.from("contactos").upsert(rows, { onConflict: "id" });
    if (error) throw error;
  }
  const ordenesReales = st.ordenesCompra.filter((o) => !o.obraId || !isDemoId(o.obraId));
  if (ordenesReales.length > 0) {
    const rows = await Promise.all(ordenesReales.map((o) => toDbOrdenCompra(uid, key, o)));
    const { error } = await sb.from("ordenes_compra").upsert(rows, { onConflict: "id" });
    if (error) throw error;
  }
}

async function applyMutationToCloud(m: StoreMutation) {
  if (!activeVaultKey || cloudState.vaultStatus !== "unlocked" || !isAllowedProfile(cloudState.profile)) {
    return;
  }
  const { sb, uid, key } = requireUnlockedVault();

  switch (m.kind) {
    case "upsert_obra":
      await upsertObraConHijos(m.obra);
      break;
    case "delete_obra": {
      if (isDemoId(m.id)) break;
      const { error } = await sb.from("obras").delete().eq("id", m.id);
      if (error) throw error;
      break;
    }
    case "upsert_movimiento": {
      if (isDemoId(m.obraId)) break;
      const { error } = await sb
        .from("movimientos")
        .upsert(await toDbMovimiento(uid, key, m.obraId, m.movimiento), { onConflict: "id" });
      if (error) throw error;
      break;
    }
    case "delete_movimiento": {
      const { error } = await sb.from("movimientos").delete().eq("id", m.id);
      if (error) throw error;
      break;
    }
    case "upsert_recordatorio": {
      if (isDemoId(m.obraId)) break;
      const { error } = await sb
        .from("recordatorios")
        .upsert(await toDbRecordatorio(uid, key, m.obraId, m.recordatorio), { onConflict: "id" });
      if (error) throw error;
      break;
    }
    case "delete_recordatorio": {
      const { error } = await sb.from("recordatorios").delete().eq("id", m.id);
      if (error) throw error;
      break;
    }
    case "add_nota": {
      if (isDemoId(m.obraId)) break;
      const { error } = await sb
        .from("notas_obra")
        .upsert(await toDbNota(uid, key, m.obraId, m.nota), { onConflict: "id" });
      if (error) throw error;
      break;
    }
    case "delete_nota": {
      const { error } = await sb.from("notas_obra").delete().eq("id", m.id);
      if (error) throw error;
      break;
    }
    case "update_settings": {
      const { error } = await sb.from("empresa_settings").upsert(
        { owner_id: uid, datos_cifrados: await encryptJson(key, m.settings) },
        { onConflict: "owner_id" },
      );
      if (error) throw error;
      break;
    }
    case "upsert_empleado": {
      const { error } = await sb
        .from("empleados")
        .upsert(await toDbEmpleado(uid, key, m.empleado), { onConflict: "id" });
      if (error) throw error;
      break;
    }
    case "delete_empleado": {
      const { error } = await sb.from("empleados").delete().eq("id", m.id);
      if (error) throw error;
      break;
    }
    case "upsert_pago_empleado": {
      if (m.pago.obraId && isDemoId(m.pago.obraId)) break;
      const { error } = await sb
        .from("pagos_empleados")
        .upsert(await toDbPagoEmpleado(uid, key, m.pago), { onConflict: "id" });
      if (error) throw error;
      break;
    }
    case "delete_pago_empleado": {
      const { error } = await sb.from("pagos_empleados").delete().eq("id", m.id);
      if (error) throw error;
      break;
    }
    case "upsert_contacto": {
      const { error } = await sb
        .from("contactos")
        .upsert(await toDbContacto(uid, key, m.contacto), { onConflict: "id" });
      if (error) throw error;
      break;
    }
    case "delete_contacto": {
      const { error } = await sb.from("contactos").delete().eq("id", m.id);
      if (error) throw error;
      break;
    }
    case "upsert_orden_compra": {
      if (m.orden.obraId && isDemoId(m.orden.obraId)) break;
      const { error } = await sb
        .from("ordenes_compra")
        .upsert(await toDbOrdenCompra(uid, key, m.orden), { onConflict: "id" });
      if (error) throw error;
      break;
    }
    case "delete_orden_compra": {
      const { error } = await sb.from("ordenes_compra").delete().eq("id", m.id);
      if (error) throw error;
      break;
    }
    case "replace_all": {
      await pushAllToCloud(m.state);
      break;
    }
  }
}

export async function syncFromCloud() {
  if (!activeVaultKey || cloudState.vaultStatus !== "unlocked" || !isAllowedProfile(cloudState.profile)) {
    return;
  }
  const { sb, uid, key } = requireUnlockedVault();

  setCloud({ syncStatus: "syncing", lastError: null });
  try {
    const [
      resSettings,
      resObras,
      resMovs,
      resRecs,
      resNotas,
      resEmps,
      resPagosEmp,
      resContactos,
      resCompras,
    ] = await Promise.all([
      sb.from("empresa_settings").select("datos_cifrados").eq("owner_id", uid).maybeSingle(),
      sb.from("obras").select("id, datos_cifrados, updated_at").order("updated_at", { ascending: false }),
      sb.from("movimientos").select("id, obra_id, empleado_id, datos_cifrados").order("created_at", { ascending: false }),
      sb.from("recordatorios").select("id, obra_id, datos_cifrados"),
      sb.from("notas_obra").select("id, obra_id, datos_cifrados").order("created_at", { ascending: false }),
      sb.from("empleados").select("id, obra_asignada_id, datos_cifrados, updated_at"),
      sb.from("pagos_empleados").select("id, empleado_id, obra_id, movimiento_id, datos_cifrados, updated_at"),
      sb.from("contactos").select("id, datos_cifrados, updated_at"),
      sb.from("ordenes_compra").select("id, obra_id, movimiento_id, datos_cifrados, updated_at"),
    ]);

    for (const r of [
      resSettings,
      resObras,
      resMovs,
      resRecs,
      resNotas,
      resEmps,
      resPagosEmp,
      resContactos,
      resCompras,
    ]) {
      if (r.error) throw r.error;
    }

    const movsPorObra = new Map<string, Movimiento[]>();
    for (const row of resMovs.data ?? []) {
      if (!row.obra_id) continue;
      const d = await decryptJson<Omit<Movimiento, "id">>(key, row.datos_cifrados);
      const list = movsPorObra.get(row.obra_id) ?? [];
      list.push({
        id: row.id,
        tipo: d.tipo,
        fecha: d.fecha ?? "",
        contra: d.contra ?? "",
        concepto: d.concepto ?? "",
        monto: Number(d.monto ?? 0),
        categoria: d.categoria ?? "otros",
        pagado: d.pagado !== false,
        vencimiento: d.vencimiento ?? "",
        ...(row.empleado_id || d.empleadoId ? { empleadoId: row.empleado_id ?? d.empleadoId } : {}),
      });
      movsPorObra.set(row.obra_id, list);
    }

    const recsPorObra = new Map<string, Recordatorio[]>();
    for (const row of resRecs.data ?? []) {
      const d = await decryptJson<Omit<Recordatorio, "id">>(key, row.datos_cifrados);
      const list = recsPorObra.get(row.obra_id) ?? [];
      list.push({
        id: row.id,
        fecha: d.fecha ?? "",
        ...(d.hora ? { hora: d.hora } : {}),
        titulo: d.titulo ?? "",
        tipo: d.tipo ?? "otro",
        hecho: Boolean(d.hecho),
        creadoEn: d.creadoEn ?? "",
      });
      recsPorObra.set(row.obra_id, list);
    }

    const notasPorObra = new Map<string, NotaObra[]>();
    for (const row of resNotas.data ?? []) {
      const d = await decryptJson<Omit<NotaObra, "id">>(key, row.datos_cifrados);
      const list = notasPorObra.get(row.obra_id) ?? [];
      list.push({ id: row.id, fecha: d.fecha ?? "", texto: d.texto ?? "" });
      notasPorObra.set(row.obra_id, list);
    }

    const obras: Obra[] = await Promise.all(
      (resObras.data ?? []).map(async (row) => {
        const d = await decryptJson<Partial<Obra>>(key, row.datos_cifrados);
        return {
          id: row.id,
          nombre: d.nombre ?? "",
          cliente: d.cliente ?? "",
          telefono: d.telefono ?? "",
          ubicacion: d.ubicacion ?? "",
          capataz: d.capataz ?? "",
          superficie: Number(d.superficie ?? 0),
          estado: d.estado ?? "cotizacion",
          progreso: Number(d.progreso ?? 0),
          presupuesto: Number(d.presupuesto ?? 0),
          fechaInicio: d.fechaInicio ?? "",
          fechaFin: d.fechaFin ?? "",
          cantidades: d.cantidades ?? {},
          lineasSueltas: Array.isArray(d.lineasSueltas) ? d.lineasSueltas : [],
          movimientos: movsPorObra.get(row.id) ?? [],
          recordatorios: (recsPorObra.get(row.id) ?? []).sort((a, b) => a.fecha.localeCompare(b.fecha)),
          notasObra: notasPorObra.get(row.id) ?? [],
          updatedAt: d.updatedAt ?? row.updated_at ?? new Date().toISOString(),
        };
      }),
    );

    const empleados: Empleado[] = (
      await Promise.all(
        (resEmps.data ?? []).map(async (row) => {
          const d = await decryptJson<Partial<Empleado>>(key, row.datos_cifrados);
          return {
            id: row.id,
            nombre: d.nombre ?? "",
            rol: d.rol ?? "oficial",
            cuilDni: d.cuilDni ?? "",
            telefono: d.telefono ?? "",
            valorJornal: Number(d.valorJornal ?? 0),
            valorHora: Number(d.valorHora ?? 0),
            obraAsignadaId: row.obra_asignada_id ?? d.obraAsignadaId ?? "",
            activo: d.activo !== false,
            notas: d.notas ?? "",
            updatedAt: d.updatedAt ?? row.updated_at ?? new Date().toISOString(),
          };
        }),
      )
    ).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

    const pagosEmpleados: PagoEmpleado[] = (
      await Promise.all(
        (resPagosEmp.data ?? []).map(async (row) => {
          const d = await decryptJson<Partial<PagoEmpleado>>(key, row.datos_cifrados);
          return {
            id: row.id,
            empleadoId: row.empleado_id,
            obraId: row.obra_id ?? "",
            movimientoId: row.movimiento_id ?? "",
            fecha: d.fecha ?? "",
            diasTrabajados: Number(d.diasTrabajados ?? 0),
            horasExtra: Number(d.horasExtra ?? 0),
            monto: Number(d.monto ?? 0),
            concepto: d.concepto ?? "",
            pagado: d.pagado !== false,
            updatedAt: d.updatedAt ?? row.updated_at ?? new Date().toISOString(),
          };
        }),
      )
    ).sort((a, b) => b.fecha.localeCompare(a.fecha));

    const contactos: Contacto[] = (
      await Promise.all(
        (resContactos.data ?? []).map(async (row) => {
          const d = await decryptJson<Partial<Contacto>>(key, row.datos_cifrados);
          return {
            id: row.id,
            tipo: d.tipo ?? "proveedor",
            nombre: d.nombre ?? "",
            empresa: d.empresa ?? "",
            rubro: d.rubro ?? "",
            telefono: d.telefono ?? "",
            email: d.email ?? "",
            cuit: d.cuit ?? "",
            direccion: d.direccion ?? "",
            notas: d.notas ?? "",
            activo: d.activo !== false,
            updatedAt: d.updatedAt ?? row.updated_at ?? new Date().toISOString(),
          };
        }),
      )
    ).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

    const ordenesCompra: OrdenCompra[] = (
      await Promise.all(
        (resCompras.data ?? []).map(async (row) => {
          const d = await decryptJson<Partial<OrdenCompra>>(key, row.datos_cifrados);
          return {
            id: row.id,
            obraId: row.obra_id ?? "",
            proveedor: d.proveedor ?? "",
            materialKey: d.materialKey ?? "",
            materialNombre: d.materialNombre ?? "",
            cantidad: Number(d.cantidad ?? 0),
            unidad: d.unidad ?? "",
            monto: Number(d.monto ?? 0),
            estado: d.estado ?? "pendiente",
            fecha: d.fecha ?? "",
            notas: d.notas ?? "",
            movimientoId: row.movimiento_id ?? d.movimientoId ?? "",
            updatedAt: d.updatedAt ?? row.updated_at ?? new Date().toISOString(),
          };
        }),
      )
    ).sort((a, b) => b.fecha.localeCompare(a.fecha));

    const cloudEmpty =
      obras.length === 0 &&
      empleados.length === 0 &&
      contactos.length === 0 &&
      ordenesCompra.length === 0 &&
      !resSettings.data;

    const local = snapshot();
    const localHasRealData =
      local.obras.some((o) => !isDemoId(o.id)) ||
      local.empleados.length > 0 ||
      local.contactos.length > 0 ||
      local.ordenesCompra.length > 0;

    if (cloudEmpty && localHasRealData) {
      await pushAllToCloud(local);
      toast.success("Tus datos locales se cifraron y subieron a Supabase.");
      setCloud({ syncStatus: "synced", lastSyncedAt: new Date().toISOString() });
      return;
    }

    const decodedSettings = resSettings.data?.datos_cifrados
      ? await decryptJson<Partial<CalcSettings>>(key, resSettings.data.datos_cifrados)
      : {};

    const settings: CalcSettings = {
      ...DEFAULT_SETTINGS,
      ...decodedSettings,
    };

    applyCloudState({
      version: 2,
      obras,
      settings,
      empleados,
      pagosEmpleados,
      contactos,
      ordenesCompra,
    });
    setCloud({ syncStatus: "synced", lastSyncedAt: new Date().toISOString() });
  } catch (err) {
    logAppError("nube-sync", err);
    const msg = err instanceof Error ? err.message : "No se pudo descifrar o leer la nube";
    setCloud({ syncStatus: "error", lastError: msg });
    toast.error(`Error al sincronizar: ${msg}`);
  }
}

async function tryAutoUnlockVault(profile: UserProfile): Promise<boolean> {
  if (!profile.vaultSalt || !profile.vaultCheck || typeof window === "undefined") return false;
  try {
    const rawJwk = localStorage.getItem(vaultStorageKey(profile.id));
    if (!rawJwk) return false;
    const key = await importVaultKeyJwk(rawJwk);
    const valid = await verifyVaultCheck(key, profile.vaultCheck);
    if (!valid) {
      localStorage.removeItem(vaultStorageKey(profile.id));
      return false;
    }
    activeVaultKey = key;
    return true;
  } catch {
    localStorage.removeItem(vaultStorageKey(profile.id));
    return false;
  }
}

async function loadProfileAndSync(session: Session | null) {
  const sb = getSupabaseClient();
  const seq = ++loadSeq;
  if (!sb || !session?.user) {
    lastLoadedUserId = null;
    activeVaultKey = null;
    setStoreOwner(null);
    setCloud({
      loadingAuth: false,
      session: null,
      user: null,
      profile: null,
      license: null,
      vaultStatus: "none",
      syncStatus: isSupabaseConfigured ? "idle" : "disabled",
    });
    return;
  }

  lastLoadedUserId = session.user.id;
  if (typeof window !== "undefined" && session.access_token) {
    const portalBase = PORTAL_URL.replace(/\/$/, "");
    void fetch(`${portalBase}/api/notify/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ appSlug: APP_SLUG }),
      keepalive: true,
    }).catch(() => {});
  }
  const [{ data, error }, { data: licRow }] = await Promise.all([
    sb
      .from("profiles")
      .select("id, email, nombre, rol, vault_salt, vault_check, created_at")
      .eq("id", session.user.id)
      .maybeSingle(),
    sb
      .from("user_licenses")
      .select("app_slug, status, plan_type, expires_at")
      .eq("user_id", session.user.id)
      .eq("app_slug", APP_SLUG)
      .maybeSingle(),
  ]);

  if (seq !== loadSeq) return;

  if (error) {
    logAppError("auth-profile", error);
    activeVaultKey = null;
    setStoreOwner(null);
    setCloud({
      loadingAuth: false,
      session,
      user: session.user,
      profile: null,
      license: null,
      vaultStatus: "none",
      syncStatus: "error",
      lastError: error.message,
    });
    return;
  }

  const profile: UserProfile | null = data
    ? {
        id: data.id,
        email: (data.email ?? session.user.email ?? "").toLowerCase(),
        nombre: data.nombre ?? "",
        rol: data.rol as UserRol,
        vaultSalt: data.vault_salt ?? null,
        vaultCheck: data.vault_check ?? null,
        createdAt: data.created_at,
      }
    : null;
  const isDevSuper =
    isDeveloperSuperuser(profile) || isDeveloperSuperuser(session.user.email ?? null);
  const license: UserLicense | null = isDevSuper
    ? {
        appSlug: APP_SLUG,
        status: "active",
        planType: "pago_unico",
        expiresAt: null,
        daysLeft: null,
        isActive: true,
      }
    : parseLicenseRow(licRow);

  if ((!isAllowedProfile(profile) && !isDevSuper) || !license?.isActive) {
    activeVaultKey = null;
    setStoreOwner(null);
    setCloud({
      loadingAuth: false,
      session,
      user: session.user,
      profile,
      license,
      vaultStatus: "none",
    });
    return;
  }

  if (!profile?.vaultSalt || !profile?.vaultCheck) {
    activeVaultKey = null;
    setStoreOwner(null);
    setCloud({
      loadingAuth: false,
      session,
      user: session.user,
      profile,
      license,
      vaultStatus: "needs_setup",
    });
    return;
  }

  const unlocked = await tryAutoUnlockVault(profile);
  if (seq !== loadSeq) return;

  if (!unlocked) {
    activeVaultKey = null;
    setStoreOwner(null);
    setCloud({
      loadingAuth: false,
      session,
      user: session.user,
      profile,
      license,
      vaultStatus: "locked",
    });
    return;
  }

  setStoreOwner(session.user.id);
  setCloud({
    loadingAuth: false,
    session,
    user: session.user,
    profile,
    license,
    vaultStatus: "unlocked",
  });
  await syncFromCloud();
}

function consumeOAuthUrlError(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const rawErr = params.get("error_description") ?? params.get("error");
  if (!rawErr) return null;
  params.delete("error");
  params.delete("error_description");
  params.delete("error_code");
  const cleanSearch = params.toString();
  const nextUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ""}${window.location.hash}`;
  window.history.replaceState({}, "", nextUrl);
  return rawErr;
}

export function initCloudAuth() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const sb = getSupabaseClient();
  if (!sb) {
    setCloud({ configured: false, loadingAuth: false, syncStatus: "disabled" });
    return;
  }

  if (!unsubMutation) {
    unsubMutation = onStoreMutation((m) => {
      if (!activeVaultKey || cloudState.vaultStatus !== "unlocked" || !isAllowedProfile(cloudState.profile)) {
        return;
      }
      void enqueueSync(() => applyMutationToCloud(m));
    });
  }

  let initialHandled = false;
  sb.auth.onAuthStateChange((event, session) => {
    if (event === "TOKEN_REFRESHED") {
      if (session?.user) {
        persistGoogleProviderToken(session);
        setCloud({ session, user: session.user });
      }
      return;
    }

    if (event === "SIGNED_OUT") {
      initialHandled = true;
      void loadProfileAndSync(null);
      return;
    }

    const uid = session?.user?.id ?? null;
    if (event === "INITIAL_SESSION") {
      initialHandled = true;
      persistGoogleProviderToken(session);
      const oauthError = consumeOAuthUrlError();
      void loadProfileAndSync(session).then(() => {
        if (oauthError) {
          logAppError("oauth", oauthError);
          setCloud({ lastError: oauthError });
          toast.error(oauthError);
        }
      });
      return;
    }

    if (event === "SIGNED_IN") {
      persistGoogleProviderToken(session);
      if (initialHandled && uid === lastLoadedUserId) {
        if (session?.user) setCloud({ session, user: session.user });
        return;
      }
      initialHandled = true;
      void loadProfileAndSync(session);
      return;
    }

    if (event === "USER_UPDATED") {
      void loadProfileAndSync(session);
    }
  });
}

export async function refreshProfile() {
  const sb = getSupabaseClient();
  if (!sb) return;
  const { data } = await sb.auth.getSession();
  await loadProfileAndSync(data.session);
}

function googleTokenStorageKey(userId: string): string {
  return `arconstructora:gtoken:${userId}`;
}

function persistGoogleProviderToken(session: Session | null) {
  if (typeof window === "undefined") return;
  if (session?.user?.id && session.provider_token) {
    try {
      localStorage.setItem(googleTokenStorageKey(session.user.id), session.provider_token);
    } catch {
      /* ignorar */
    }
  }
}

export function getGoogleProviderToken(): string | null {
  if (cloudState.session?.provider_token) return cloudState.session.provider_token;
  const uid = cloudState.user?.id;
  if (uid && typeof window !== "undefined") {
    try {
      return localStorage.getItem(googleTokenStorageKey(uid));
    } catch {
      return null;
    }
  }
  return null;
}

export async function signInWithGoogleCloud() {
  const sb = getSupabaseClient();
  if (!sb) throw new Error("Supabase no está configurado.");
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: {
      ...(typeof window !== "undefined" ? { redirectTo: window.location.origin } : {}),
      queryParams: {
        prompt: "select_account",
      },
    },
  });
  if (error) {
    logAppError("auth-google", error);
    throw error;
  }
}

/**
 * Autorización incremental: solicita Calendar y Contactos solo cuando el usuario
 * presiona el botón de conectar integraciones (login principal queda limpio).
 */
export async function connectGoogleWorkspacePermissions() {
  const sb = getSupabaseClient();
  if (!sb) throw new Error("Supabase no está configurado.");
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: {
      ...(typeof window !== "undefined"
        ? { redirectTo: `${window.location.origin}/configuracion` }
        : {}),
      scopes:
        "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/contacts.readonly",
      queryParams: {
        access_type: "offline",
        prompt: "consent select_account",
      },
    },
  });
  if (error) {
    logAppError("auth-google-workspace", error);
    throw error;
  }
}

export async function signInWithEmailCloud(email: string, password: string) {
  const sb = getSupabaseClient();
  if (!sb) throw new Error("Supabase no está configurado.");
  const { error } = await sb.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) {
    logAppError("auth-email", error);
    throw error;
  }
}

export async function signUpWithEmailCloud(email: string, password: string, nombre: string) {
  const sb = getSupabaseClient();
  if (!sb) throw new Error("Supabase no está configurado.");
  const { data, error } = await sb.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: { nombre: nombre.trim() },
      ...(typeof window !== "undefined" ? { emailRedirectTo: window.location.origin } : {}),
    },
  });
  if (error) {
    logAppError("auth-signup", error);
    throw error;
  }
  return data;
}

export async function resetPasswordCloud(email: string) {
  const sb = getSupabaseClient();
  if (!sb) throw new Error("Supabase no está configurado.");
  const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    ...(typeof window !== "undefined" ? { redirectTo: window.location.origin } : {}),
  });
  if (error) {
    logAppError("auth-reset", error);
    throw error;
  }
}

export async function setupVaultPassphrase(passphrase: string, rememberDevice: boolean) {
  const sb = getSupabaseClient();
  const profile = cloudState.profile;
  if (!sb || !profile || !isAllowedProfile(profile)) {
    throw new Error("Tu cuenta no está habilitada para configurar la bóveda.");
  }

  const salt = generateSalt();
  const key = await deriveVaultKey(passphrase, salt);
  const check = await createVaultCheck(key);

  const { error } = await sb
    .from("profiles")
    .update({ vault_salt: salt, vault_check: check })
    .eq("id", profile.id);
  if (error) {
    logAppError("vault-setup", error);
    throw error;
  }

  activeVaultKey = key;
  if (typeof window !== "undefined") {
    if (rememberDevice) {
      localStorage.setItem(vaultStorageKey(profile.id), await exportVaultKeyJwk(key));
    } else {
      localStorage.removeItem(vaultStorageKey(profile.id));
    }
  }

  setStoreOwner(profile.id);
  setCloud({
    profile: { ...profile, vaultSalt: salt, vaultCheck: check },
    vaultStatus: "unlocked",
  });
  await syncFromCloud();
}

export async function unlockVaultPassphrase(passphrase: string, rememberDevice: boolean) {
  const profile = cloudState.profile;
  if (!profile?.vaultSalt || !profile?.vaultCheck || !isAllowedProfile(profile)) {
    throw new Error("La bóveda todavía no está configurada.");
  }

  const key = await deriveVaultKey(passphrase, profile.vaultSalt);
  const ok = await verifyVaultCheck(key, profile.vaultCheck);
  if (!ok) {
    throw new Error("Clave privada incorrecta.");
  }

  activeVaultKey = key;
  if (typeof window !== "undefined") {
    if (rememberDevice) {
      localStorage.setItem(vaultStorageKey(profile.id), await exportVaultKeyJwk(key));
    } else {
      localStorage.removeItem(vaultStorageKey(profile.id));
    }
  }

  setStoreOwner(profile.id);
  setCloud({ vaultStatus: "unlocked" });
  await syncFromCloud();
}

export function lockVault() {
  const uid = cloudState.user?.id;
  activeVaultKey = null;
  if (uid && typeof window !== "undefined") {
    localStorage.removeItem(vaultStorageKey(uid));
  }
  setStoreOwner(null);
  setCloud({
    vaultStatus: cloudState.profile?.vaultCheck ? "locked" : "needs_setup",
    syncStatus: "idle",
  });
}

export async function signOutCloud() {
  const sb = getSupabaseClient();
  const uid = cloudState.user?.id;
  activeVaultKey = null;
  if (uid && typeof window !== "undefined") {
    localStorage.removeItem(vaultStorageKey(uid));
    localStorage.removeItem(googleTokenStorageKey(uid));
    clearStoreCache(uid);
  }
  setStoreOwner(null);
  if (sb) {
    await sb.auth.signOut();
  }
  setCloud({
    session: null,
    user: null,
    profile: null,
    license: null,
    vaultStatus: "none",
    syncStatus: isSupabaseConfigured ? "idle" : "disabled",
    lastSyncedAt: null,
    lastError: null,
  });
}

// =====================================================================
// STORAGE CIFRADO (PDFs, Fotos y Copias de Seguridad)
// =====================================================================

async function subirArchivoCifrado({
  bucket,
  folder,
  blob,
  nombreArchivo,
  tipo,
  mimeType,
  obraId,
}: {
  bucket: "pdfs" | "backups" | "fotos";
  folder: string;
  blob: Blob;
  nombreArchivo: string;
  tipo: ArchivoNube["tipo"];
  mimeType: string;
  obraId?: string;
}): Promise<ArchivoNube> {
  const { sb, uid, key } = requireUnlockedVault();

  const encrypted = await encryptBytes(key, await blob.arrayBuffer());
  const encryptedBlob = new Blob([new Uint8Array(encrypted)], { type: "application/octet-stream" });
  const extMatch = nombreArchivo.match(/(\.[a-z0-9]{1,8})$/i);
  const baseSlug = slug(nombreArchivo.replace(/\.[^.]+$/, ""));
  const ext = extMatch?.[1]?.toLowerCase() ?? "";
  const path = `${uid}/${folder}/${Date.now()}-${baseSlug}${ext}.enc`;

  const { error: upErr } = await sb.storage
    .from(bucket)
    .upload(path, encryptedBlob, { contentType: "application/octet-stream", upsert: false });
  if (upErr) {
    logAppError("storage-upload", upErr);
    throw upErr;
  }

  const metaCifrada = await encryptJson(key, {
    nombre: nombreArchivo,
    tipo,
    mimeType,
  });

  const registro = {
    id: newId(),
    owner_id: uid,
    bucket,
    storage_path: path,
    obra_id: obraId && !isDemoId(obraId) ? obraId : null,
    size_bytes: blob.size,
    datos_cifrados: metaCifrada,
  };

  const { data, error: dbErr } = await sb
    .from("archivos_nube")
    .insert(registro)
    .select("id, bucket, storage_path, obra_id, size_bytes, datos_cifrados, created_at")
    .single();
  if (dbErr) {
    logAppError("storage-meta", dbErr);
    throw dbErr;
  }

  return {
    id: data.id,
    bucket: data.bucket,
    storagePath: data.storage_path,
    nombre: nombreArchivo,
    tipo,
    mimeType,
    obraId: data.obra_id ?? "",
    sizeBytes: Number(data.size_bytes ?? 0),
    createdAt: data.created_at,
  };
}

export async function subirPdfNube({
  blob,
  nombreArchivo,
  obraId,
}: {
  blob: Blob;
  nombreArchivo: string;
  obraId?: string;
}): Promise<ArchivoNube> {
  const limpio = nombreArchivo.endsWith(".pdf") ? nombreArchivo : `${nombreArchivo}.pdf`;
  const folder = obraId && !isDemoId(obraId) ? obraId : "general";
  return subirArchivoCifrado({
    bucket: "pdfs",
    folder,
    blob,
    nombreArchivo: limpio,
    tipo: "presupuesto_pdf",
    mimeType: "application/pdf",
    ...(obraId ? { obraId } : {}),
  });
}

export async function subirFotoNube({
  blob,
  nombreArchivo,
  obraId,
}: {
  blob: Blob;
  nombreArchivo: string;
  obraId: string;
}): Promise<ArchivoNube> {
  if (isDemoId(obraId)) {
    throw new Error("Guardá la obra primero antes de subir fotos cifradas a la nube.");
  }
  const mime = blob.type && blob.type.startsWith("image/") ? blob.type : "image/jpeg";
  return subirArchivoCifrado({
    bucket: "fotos",
    folder: obraId,
    blob,
    nombreArchivo,
    tipo: "foto_obra",
    mimeType: mime,
    obraId,
  });
}

export async function subirDocumentoObraNube({
  blob,
  nombreArchivo,
  obraId,
}: {
  blob: Blob;
  nombreArchivo: string;
  obraId: string;
}): Promise<ArchivoNube> {
  if (isDemoId(obraId)) {
    throw new Error("Guardá la obra primero antes de subir documentos a la nube.");
  }
  if (blob.type.startsWith("image/")) {
    return subirFotoNube({ blob, nombreArchivo, obraId });
  }
  const mime =
    blob.type || (nombreArchivo.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream");
  return subirArchivoCifrado({
    bucket: "pdfs",
    folder: obraId,
    blob,
    nombreArchivo,
    tipo: nombreArchivo.toLowerCase().endsWith(".pdf") ? "presupuesto_pdf" : "documento",
    mimeType: mime,
    obraId,
  });
}

export async function subirBackupNube(etiqueta?: string): Promise<ArchivoNube> {
  const st = snapshot();
  const payload = JSON.stringify(
    {
      app: "ARConstructora",
      exportedAt: new Date().toISOString(),
      ...st,
      obras: st.obras.filter((o) => !isDemoId(o.id)),
    },
    null,
    2,
  );
  const blob = new Blob([payload], { type: "application/json" });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const baseName = etiqueta?.trim()
    ? `${slug(etiqueta.trim())}-${stamp}.json`
    : `respaldo-ar-${stamp}.json`;

  return subirArchivoCifrado({
    bucket: "backups",
    folder: "respaldos",
    blob,
    nombreArchivo: baseName,
    tipo: "backup_json",
    mimeType: "application/json",
  });
}

export async function listarArchivosNube(
  bucket?: "pdfs" | "backups" | "fotos",
  obraId?: string,
): Promise<ArchivoNube[]> {
  if (!activeVaultKey || cloudState.vaultStatus !== "unlocked" || !isAllowedProfile(cloudState.profile)) {
    return [];
  }
  const { sb, key } = requireUnlockedVault();

  let q = sb
    .from("archivos_nube")
    .select("id, bucket, storage_path, obra_id, size_bytes, datos_cifrados, created_at")
    .order("created_at", { ascending: false });
  if (bucket) q = q.eq("bucket", bucket);
  if (obraId) q = q.eq("obra_id", obraId);

  const { data, error } = await q;
  if (error) {
    logAppError("storage-list", error);
    throw error;
  }

  return Promise.all(
    (data ?? []).map(async (r) => {
      const meta = await decryptJson<{
        nombre?: string;
        tipo?: ArchivoNube["tipo"];
        mimeType?: string;
      }>(key, r.datos_cifrados);
      return {
        id: r.id,
        bucket: r.bucket,
        storagePath: r.storage_path,
        nombre: meta.nombre ?? "archivo",
        tipo: meta.tipo ?? "documento",
        mimeType: meta.mimeType ?? "application/octet-stream",
        obraId: r.obra_id ?? "",
        sizeBytes: Number(r.size_bytes ?? 0),
        createdAt: r.created_at,
      };
    }),
  );
}

async function descargarYDescifrarBlob(archivo: ArchivoNube): Promise<Blob> {
  const { sb, key } = requireUnlockedVault();
  const { data, error } = await sb.storage.from(archivo.bucket).download(archivo.storagePath);
  if (error) {
    logAppError("storage-download", error);
    throw error;
  }
  const plain = await decryptBytes(key, await data.arrayBuffer());
  return new Blob([new Uint8Array(plain)], { type: archivo.mimeType });
}

export async function descargarArchivoNube(archivo: ArchivoNube) {
  const blob = await descargarYDescifrarBlob(archivo);
  downloadBlob(blob, archivo.nombre);
}

export async function abrirArchivoNube(archivo: ArchivoNube) {
  const blob = await descargarYDescifrarBlob(archivo);
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function obtenerUrlArchivoNube(archivo: ArchivoNube): Promise<string> {
  const blob = await descargarYDescifrarBlob(archivo);
  return URL.createObjectURL(blob);
}

export async function restaurarBackupNube(archivo: ArchivoNube) {
  const blob = await descargarYDescifrarBlob(archivo);
  const text = await blob.text();
  restoreSnapshot(text);
}

export async function eliminarArchivoNube(archivo: ArchivoNube) {
  const { sb } = requireUnlockedVault();
  const { error: stErr } = await sb.storage.from(archivo.bucket).remove([archivo.storagePath]);
  if (stErr) {
    logAppError("storage-delete", stErr);
    throw stErr;
  }
  const { error: dbErr } = await sb.from("archivos_nube").delete().eq("id", archivo.id);
  if (dbErr) {
    logAppError("storage-meta-delete", dbErr);
    throw dbErr;
  }
}
