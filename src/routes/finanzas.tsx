import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  HardHat,
  Plus,
  Search,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AyudaSeccion } from "@/components/app/AyudaSeccion";
import { ModuloHeader, Panel, Vacio } from "@/components/app/Modulo";
import {
  addMovimiento,
  addPagoEmpleado,
  etiquetaCategoria,
  toggleMovimientoPagado,
  useAppState,
  type CategoriaMovimiento,
} from "@/lib/obras-store";
import { hoyFecha } from "@/lib/finanzas";
import { crearEventoGoogleCalendar } from "@/lib/google-api";
import { fmtMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/finanzas")({
  head: () => ({
    meta: [
      { title: "Pagos y Caja — ObraPro" },
      {
        name: "description",
        content: "Pagos a personal, proveedores y subcontratos, y control de caja.",
      },
    ],
  }),
  component: PagosYCaja,
});

type FiltroTab = "todos" | "empleados" | "proveedores" | "subcontratos" | "pendientes";
type MedioPago = "Transferencia" | "Efectivo" | "Cheque / E-cheq";

const MEDIOS_PAGO: MedioPago[] = ["Transferencia", "Efectivo", "Cheque / E-cheq"];

interface DestinatarioOption {
  id: string;
  nombre: string;
  rolLabel: string;
  kind: "empleado" | "proveedor" | "subcontratista" | "cliente" | "otro";
  obraDefaultId?: string;
}

function RegistrarPagoModal({ trigger }: { trigger: ReactNode }) {
  const { obras, contactos, empleados } = useAppState();
  const [open, setOpen] = useState(false);
  const [busquedaDest, setBusquedaDest] = useState("");
  const [destSeleccionado, setDestSeleccionado] = useState<DestinatarioOption | null>(null);
  const [obraId, setObraId] = useState<string>(obras[0]?.id ?? "__general__");
  const [monto, setMonto] = useState("");
  const [medio, setMedio] = useState<MedioPago>("Transferencia");
  const [pagado, setPagado] = useState(true);
  const [vencimiento, setVencimiento] = useState(hoyFecha());
  const [agendarCalendar, setAgendarCalendar] = useState(true);

  const destinatarios = useMemo<DestinatarioOption[]>(() => {
    const out: DestinatarioOption[] = [];
    for (const e of empleados) {
      out.push({
        id: `emp:${e.id}`,
        nombre: e.nombre,
        rolLabel: "Empleado",
        kind: "empleado",
        ...(e.obraAsignadaId ? { obraDefaultId: e.obraAsignadaId } : {}),
      });
    }
    for (const c of contactos) {
      const label =
        c.tipo === "cliente"
          ? "Cliente"
          : c.tipo === "proveedor"
            ? "Proveedor"
            : c.tipo === "subcontratista"
              ? "Subcontratista"
              : "Otro";
      out.push({
        id: `con:${c.id}`,
        nombre: c.empresa ? `${c.nombre} (${c.empresa})` : c.nombre,
        rolLabel: label,
        kind: c.tipo,
      });
    }
    return out;
  }, [empleados, contactos]);

  const sugerencias = useMemo(() => {
    const q = busquedaDest.trim().toLowerCase();
    return destinatarios
      .filter((d) => !q || `${d.nombre} ${d.rolLabel}`.toLowerCase().includes(q))
      .slice(0, 6);
  }, [destinatarios, busquedaDest]);

  const reset = () => {
    setBusquedaDest("");
    setDestSeleccionado(null);
    setObraId(obras[0]?.id ?? "__general__");
    setMonto("");
    setMedio("Transferencia");
    setPagado(true);
    setVencimiento(hoyFecha());
    setAgendarCalendar(true);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nombreFinal = (destSeleccionado?.nombre ?? busquedaDest).trim();
    if (!nombreFinal) {
      toast.error("Indicá un destinatario.");
      return;
    }
    const valor = parseFloat(monto.replace(",", "."));
    if (!Number.isFinite(valor) || valor <= 0) {
      toast.error("Ingresá un monto mayor que cero.");
      return;
    }

    const esEmpleado = destSeleccionado?.kind === "empleado";
    const categoria: CategoriaMovimiento = esEmpleado
      ? "mano_obra"
      : destSeleccionado?.kind === "subcontratista"
        ? "subcontrato"
        : "materiales";
    const tipoMov = destSeleccionado?.kind === "cliente" ? "ingreso" : "egreso";
    const concepto = `${medio}${!pagado && vencimiento ? ` · Vence ${vencimiento}` : ""}`;
    const targetObraId = obraId === "__general__" ? "" : obraId;

    if (esEmpleado && destSeleccionado) {
      const empId = destSeleccionado.id.replace("emp:", "");
      addPagoEmpleado({
        empleadoId: empId,
        obraId: targetObraId,
        fecha: hoyFecha(),
        diasTrabajados: 0,
        horasExtra: 0,
        monto: valor,
        concepto,
        pagado,
        registrarEnCajaObra: Boolean(targetObraId),
      });
    } else if (targetObraId) {
      addMovimiento(targetObraId, {
        tipo: tipoMov,
        fecha: hoyFecha(),
        contra: nombreFinal,
        concepto,
        monto: valor,
        categoria,
        pagado,
        vencimiento: pagado ? "" : vencimiento,
      });
    } else {
      toast.error("Elegí una obra asociada para imputar pagos a proveedores o subcontratos.");
      return;
    }

    if (!pagado && vencimiento && agendarCalendar) {
      const obraNombre = obras.find((o) => o.id === targetObraId)?.nombre ?? "Gasto general";
      await crearEventoGoogleCalendar({
        titulo: `Pago pendiente: ${nombreFinal} (${fmtMoney(valor)})`,
        fecha: vencimiento,
        descripcion: `ObraPro · ${obraNombre} · Medio: ${medio}`,
      });
    }

    toast.success(pagado ? "Pago registrado." : "Pago pendiente guardado.");
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) reset();
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>+ Registrar Pago</DialogTitle>
        </DialogHeader>

        <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
          {/* 1. Destinatario */}
          <div className="grid gap-1.5">
            <Label htmlFor="pago-dest">1. Destinatario</Label>
            <Input
              id="pago-dest"
              value={busquedaDest}
              onChange={(e) => {
                setBusquedaDest(e.target.value);
                setDestSeleccionado(null);
              }}
              placeholder="Buscar contacto o empleado…"
              required
            />
            {sugerencias.length > 0 && !destSeleccionado && (
              <div className="max-h-36 divide-y overflow-y-auto rounded-lg border bg-muted/30">
                {sugerencias.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setDestSeleccionado(d);
                      setBusquedaDest(d.nombre);
                      if (d.obraDefaultId) setObraId(d.obraDefaultId);
                    }}
                    className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-accent"
                  >
                    <span className="truncate font-medium">{d.nombre}</span>
                    <span className="ml-2 shrink-0 rounded bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {d.rolLabel}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2. Obra asociada */}
          <div className="grid gap-1.5">
            <Label>2. Obra asociada</Label>
            <Select value={obraId} onValueChange={setObraId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__general__">Gasto general (sin obra)</SelectItem>
                {obras.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 3. Monto ($) */}
          <div className="grid gap-1.5">
            <Label htmlFor="pago-rapido-monto">3. Monto ($)</Label>
            <Input
              id="pago-rapido-monto"
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              placeholder="0"
              required
            />
          </div>

          {/* 4. Medio de pago */}
          <div className="grid gap-1.5">
            <Label>4. Medio de pago</Label>
            <div className="flex flex-wrap gap-2">
              {MEDIOS_PAGO.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMedio(m)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                    medio === m
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Estado */}
          <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="pago-estado-switch">5. Estado</Label>
                <p className="text-xs text-muted-foreground">
                  {pagado ? "Pagado (impacta en caja)" : "Pendiente (cuenta por pagar)"}
                </p>
              </div>
              <Switch
                id="pago-estado-switch"
                checked={pagado}
                onCheckedChange={setPagado}
              />
            </div>

            {!pagado && (
              <div className="space-y-2 border-t pt-2.5">
                <div className="grid gap-1">
                  <Label htmlFor="pago-venc" className="text-xs">
                    Fecha de vencimiento
                  </Label>
                  <Input
                    id="pago-venc"
                    type="date"
                    value={vencimiento}
                    onChange={(e) => setVencimiento(e.target.value)}
                  />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <Checkbox
                    checked={agendarCalendar}
                    onCheckedChange={(v) => setAgendarCalendar(v === true)}
                  />
                  Agendar recordatorio en Google Calendar
                </label>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="submit" className="w-full">
              {pagado ? "Registrar pago" : "Guardar como pendiente"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PagosYCaja() {
  const { obras, pagosEmpleados, empleados } = useAppState();
  const [tab, setTab] = useState<FiltroTab>("todos");
  const [q, setQ] = useState("");

  const mesActual = hoyFecha().slice(0, 7);

  const items = useMemo(() => {
    const movIdsPagos = new Set(pagosEmpleados.map((p) => p.movimientoId).filter(Boolean));
    const list: {
      id: string;
      obraId: string;
      obraNombre: string;
      destinatario: string;
      concepto: string;
      categoria: CategoriaMovimiento;
      tipo: "ingreso" | "egreso";
      monto: number;
      fecha: string;
      vencimiento: string;
      pagado: boolean;
      canToggle: boolean;
    }[] = [];

    for (const o of obras) {
      for (const m of o.movimientos) {
        list.push({
          id: m.id,
          obraId: o.id,
          obraNombre: o.nombre,
          destinatario: m.contra || (m.tipo === "ingreso" ? "Cobro cliente" : "Pago"),
          concepto: m.concepto,
          categoria: m.categoria,
          tipo: m.tipo,
          monto: m.monto,
          fecha: m.fecha,
          vencimiento: m.vencimiento,
          pagado: m.pagado,
          canToggle: true,
        });
      }
    }

    for (const p of pagosEmpleados) {
      if (p.movimientoId && movIdsPagos.has(p.movimientoId)) continue;
      const emp = empleados.find((e) => e.id === p.empleadoId);
      const obra = obras.find((o) => o.id === p.obraId);
      list.push({
        id: `pe:${p.id}`,
        obraId: p.obraId,
        obraNombre: obra?.nombre ?? "Gasto general",
        destinatario: emp?.nombre ?? "Empleado",
        concepto: p.concepto,
        categoria: "mano_obra",
        tipo: "egreso",
        monto: p.monto,
        fecha: p.fecha,
        vencimiento: p.pagado ? "" : p.fecha,
        pagado: p.pagado,
        canToggle: false,
      });
    }

    return list.sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [obras, pagosEmpleados, empleados]);

  const kpis = useMemo(() => {
    let pagadoMes = 0;
    let pendienteProveedores = 0;
    let pendientePersonal = 0;

    for (const item of items) {
      if (item.tipo !== "egreso") continue;
      if (item.pagado && item.fecha.startsWith(mesActual)) {
        pagadoMes += item.monto;
      } else if (!item.pagado) {
        if (item.categoria === "mano_obra") {
          pendientePersonal += item.monto;
        } else {
          pendienteProveedores += item.monto;
        }
      }
    }
    return { pagadoMes, pendienteProveedores, pendientePersonal };
  }, [items, mesActual]);

  const filtrados = useMemo(() => {
    const query = q.trim().toLowerCase();
    return items.filter((item) => {
      if (tab === "empleados" && item.categoria !== "mano_obra") return false;
      if (tab === "proveedores" && item.categoria !== "materiales") return false;
      if (tab === "subcontratos" && item.categoria !== "subcontrato") return false;
      if (tab === "pendientes" && item.pagado) return false;
      if (!query) return true;
      return `${item.destinatario} ${item.concepto} ${item.obraNombre}`.toLowerCase().includes(query);
    });
  }, [items, tab, q]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6">
      <ModuloHeader kicker="Finanzas" title="Pagos y Caja">
        <AyudaSeccion seccion="finanzas" />
        <Button asChild variant="outline" size="sm">
          <Link to="/personal">
            <HardHat className="h-4 w-4" /> Empleados
          </Link>
        </Button>
        <RegistrarPagoModal
          trigger={
            <Button size="sm">
              <Plus className="h-4 w-4" /> Registrar Pago
            </Button>
          }
        />
      </ModuloHeader>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card px-4 py-3 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Pagado (Mes)
          </p>
          <p className="mt-1 text-2xl font-bold tabular">{fmtMoney(kpis.pagadoMes)}</p>
        </div>
        <div className="rounded-xl border bg-card px-4 py-3 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Pendiente a Proveedores
          </p>
          <p className="mt-1 text-2xl font-bold text-primary tabular">
            {fmtMoney(kpis.pendienteProveedores)}
          </p>
        </div>
        <div className="rounded-xl border bg-card px-4 py-3 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Pendiente a Personal
          </p>
          <p className="mt-1 text-2xl font-bold text-primary tabular">
            {fmtMoney(kpis.pendientePersonal)}
          </p>
        </div>
      </section>

      <Panel
        title="Movimientos y pagos"
        actions={
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar destinatario u obra…"
              className="h-9 pl-9"
            />
          </div>
        }
      >
        <Tabs value={tab} onValueChange={(v) => setTab(v as FiltroTab)} className="mb-4">
          <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
            <TabsTrigger value="todos">Todos</TabsTrigger>
            <TabsTrigger value="empleados">Empleados</TabsTrigger>
            <TabsTrigger value="proveedores">Proveedores</TabsTrigger>
            <TabsTrigger value="subcontratos">Subcontratos</TabsTrigger>
            <TabsTrigger value="pendientes">Pendientes</TabsTrigger>
          </TabsList>
        </Tabs>

        {filtrados.length === 0 ? (
          <Vacio>No hay movimientos registrados con ese filtro.</Vacio>
        ) : (
          <ul className="divide-y">
            {filtrados.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold">{item.destinatario}</span>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {etiquetaCategoria(item.categoria)}
                    </span>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.obraNombre} · {item.fecha}
                    {item.concepto ? ` · ${item.concepto}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "font-bold tabular",
                      item.tipo === "ingreso" ? "text-emerald-600 dark:text-emerald-400" : "",
                    )}
                  >
                    {item.tipo === "ingreso" ? "+" : ""}
                    {fmtMoney(item.monto)}
                  </span>

                  {item.canToggle && (
                    <Button
                      type="button"
                      variant={item.pagado ? "ghost" : "outline"}
                      size="sm"
                      className="h-7 gap-1 px-2 text-xs"
                      onClick={() => toggleMovimientoPagado(item.obraId, item.id)}
                      title={item.pagado ? "Marcar como pendiente" : "Marcar como pagado"}
                    >
                      {item.pagado ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Pagado
                        </>
                      ) : (
                        <>
                          <Clock className="h-3.5 w-3.5 text-primary" /> Pendiente
                        </>
                      )}
                    </Button>
                  )}

                  {!item.pagado && item.vencimiento && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Agendar vencimiento en Google Calendar"
                      onClick={() =>
                        void crearEventoGoogleCalendar({
                          titulo: `Pago pendiente: ${item.destinatario} (${fmtMoney(item.monto)})`,
                          fecha: item.vencimiento,
                          descripcion: `ObraPro · ${item.obraNombre}`,
                        }).then((res) => {
                          if (res.via === "api") {
                            toast.success("Agendado en Google Calendar.");
                          } else {
                            toast.info(
                              "Reconectá Google en Configuración para sincronizar con Calendar automáticamente.",
                            );
                          }
                        })
                      }
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
