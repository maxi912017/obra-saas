import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Bell,
  BellPlus,
  Building2,
  Calculator,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Coins,
  Plus,
  Search,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { ObraCard } from "@/components/app/ObraCard";
import { ObraDialog } from "@/components/app/ObraDialog";
import { AsistenteObraModal } from "@/components/app/AsistenteObraModal";
import { AyudaSeccion } from "@/components/app/AyudaSeccion";
import {
  addRecordatorio,
  ESTADOS,
  TIPOS_RECORDATORIO,
  toggleRecordatorio,
  useAppState,
  type Estado,
  type TipoRecordatorio,
} from "@/lib/obras-store";
import { hoyFecha, proximosVencimientos, resumenCartera } from "@/lib/finanzas";
import { crearEventoGoogleCalendar } from "@/lib/google-api";
import {
  getNotificationPermission,
  programarNotificacionLocal,
  requestNotificationPermission,
} from "@/lib/notifications";
import { fmtMoney } from "@/lib/format";
import { useSaludo } from "@/lib/saludo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Inicio y Agenda — ObraPro" },
      {
        name: "description",
        content: "Obras activas, saldo pendiente de cobro/pago y próximos recordatorios.",
      },
    ],
  }),
  component: Dashboard,
});

function KpiCompacto({
  icon: Icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: typeof Building2;
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border px-3.5 py-3 shadow-card",
        accent ? "bg-secondary text-secondary-foreground" : "bg-card",
      )}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider opacity-70">
        <Icon className="h-3.5 w-3.5 text-primary" /> {label}
      </div>
      <div className="mt-1 truncate text-xl font-bold tabular sm:text-2xl">{value}</div>
      {hint && <div className="mt-0.5 truncate text-[11px] opacity-60">{hint}</div>}
    </div>
  );
}

function NuevoRecordatorioModal({ trigger }: { trigger: React.ReactNode }) {
  const { obras } = useAppState();
  const [open, setOpen] = useState(false);
  const [obraId, setObraId] = useState(obras[0]?.id ?? "");
  const [tipo, setTipo] = useState<TipoRecordatorio>("cita");
  const [titulo, setTitulo] = useState("");
  const [fecha, setFecha] = useState(hoyFecha());
  const [hora, setHora] = useState("09:00");
  const [notificar, setNotificar] = useState(true);
  const [agendarGoogle, setAgendarGoogle] = useState(true);

  const reset = () => {
    setObraId(obras[0]?.id ?? "");
    setTipo("cita");
    setTitulo("");
    setFecha(hoyFecha());
    setHora("09:00");
    setNotificar(true);
    setAgendarGoogle(true);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!obraId) {
      toast.error("Creá primero una obra para asociarle el recordatorio.");
      return;
    }
    if (!titulo.trim() || !fecha) {
      toast.error("Completá el título y la fecha.");
      return;
    }

    addRecordatorio(obraId, {
      tipo,
      titulo: titulo.trim(),
      fecha,
      ...(hora ? { hora } : {}),
    });

    const obraNombre = obras.find((o) => o.id === obraId)?.nombre ?? "Obra";

    if (notificar) {
      const granted = await requestNotificationPermission();
      if (granted) {
        programarNotificacionLocal({
          id: `${obraId}-${Date.now()}`,
          titulo: titulo.trim(),
          cuerpo: `${obraNombre}${hora ? ` · ${hora} hs` : ""}`,
          fecha,
          ...(hora ? { hora } : {}),
        });
      }
    }

    if (agendarGoogle) {
      const calRes = await crearEventoGoogleCalendar({
        titulo: `${titulo.trim()} (${obraNombre})`,
        fecha,
        ...(hora ? { hora } : {}),
        descripcion: `ObraPro · ${TIPOS_RECORDATORIO.find((t) => t.key === tipo)?.label ?? tipo} · ${obraNombre}`,
      });
      if (calRes.via === "api") {
        toast.success("Recordatorio guardado y sincronizado con Google Calendar.");
      } else {
        toast.info(
          "Recordatorio guardado. Reconectá Google en Configuración para sincronizarlo automáticamente con Calendar.",
        );
      }
    } else {
      toast.success("Recordatorio guardado.");
    }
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
          <DialogTitle>Nuevo recordatorio / cita</DialogTitle>
          <DialogDescription>
            Citas con clientes, visitas a obra, pagos o vencimientos con alerta en celular y Google
            Calendar.
          </DialogDescription>
        </DialogHeader>

        {obras.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">
            Todavía no hay obras cargadas. Creá una obra primero para agendarle recordatorios.
          </p>
        ) : (
          <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
            <div className="grid gap-1.5">
              <Label>Tipo</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as TipoRecordatorio)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_RECORDATORIO.map((t) => (
                    <SelectItem key={t.key} value={t.key}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>Obra asociada</Label>
              <Select value={obraId} onValueChange={setObraId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {obras.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="rec-titulo">Detalle</Label>
              <Input
                id="rec-titulo"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej: Reunión en terreno con cliente / Pago cemento"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="rec-fecha">Fecha</Label>
                <Input
                  id="rec-fecha"
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="rec-hora">Hora (alarma)</Label>
                <Input
                  id="rec-hora"
                  type="time"
                  value={hora}
                  onChange={(e) => setHora(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-xs">
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox
                  checked={notificar}
                  onCheckedChange={(v) => setNotificar(v === true)}
                />
                <span>Activar notificación en este dispositivo</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox
                  checked={agendarGoogle}
                  onCheckedChange={(v) => setAgendarGoogle(v === true)}
                />
                <span>Agendar en Google Calendar (despierta Android / iPhone)</span>
              </label>
            </div>

            <DialogFooter>
              <Button type="submit" className="w-full">
                Guardar recordatorio
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Dashboard() {
  const { obras } = useAppState();
  const saludo = useSaludo();
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<Estado | "todas">("todas");
  const [permisoNotif, setPermisoNotif] = useState(getNotificationPermission());

  const stats = useMemo(() => {
    const activas = obras.filter((o) => o.estado !== "entregado");
    const enEjecucion = activas.filter((o) => o.estado !== "cotizacion");
    const cartera = resumenCartera(obras);
    return {
      activas,
      enEjecucion: enEjecucion.length,
      cartera,
      agenda: proximosVencimientos(obras, 14),
    };
  }, [obras]);

  const visibles = stats.activas.filter(
    (o) =>
      (filtro === "todas" || o.estado === filtro) &&
      `${o.nombre} ${o.cliente} ${o.ubicacion}`.toLowerCase().includes(q.toLowerCase()),
  );

  const agendarEnCalendar = async (
    titulo: string,
    fecha: string,
    hora: string | undefined,
    obraNombre: string,
  ) => {
    if (!fecha) {
      toast.error("El recordatorio no tiene fecha definida.");
      return;
    }
    try {
      const res = await crearEventoGoogleCalendar({
        titulo: `${titulo} (${obraNombre})`,
        fecha,
        ...(hora ? { hora } : {}),
        descripcion: `Recordatorio de ObraPro — Obra: ${obraNombre}`,
      });
      if (res.via === "api") {
        toast.success("Evento agendado en Google Calendar.");
      } else {
        toast.info(
          "Reconectá Google en Configuración para agendar eventos automáticamente sin salir de la app.",
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo agendar.");
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Inicio y Agenda
          </p>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{saludo}</h1>
            <AyudaSeccion seccion="inicio" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <AsistenteObraModal />
          <NuevoRecordatorioModal
            trigger={
              <Button variant="outline" size="sm">
                <BellPlus className="h-4 w-4" /> Nuevo recordatorio
              </Button>
            }
          />
          <Button asChild variant="outline" size="sm">
            <Link to="/calculadora">
              <Calculator className="h-4 w-4" /> Calculadora de materiales y presupuestos
            </Link>
          </Button>
          <ObraDialog
            trigger={
              <Button size="sm">
                <Plus className="h-4 w-4" /> Nueva obra
              </Button>
            }
          />
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCompacto
          icon={Building2}
          label="Obras activas"
          value={String(stats.activas.length)}
          hint={`${stats.enEjecucion} en ejecución`}
          accent
        />
        <KpiCompacto
          icon={Coins}
          label="Por cobrar"
          value={stats.cartera.porCobrar > 0 ? fmtMoney(stats.cartera.porCobrar) : "—"}
          hint="Saldo pendiente clientes"
        />
        <KpiCompacto
          icon={Wallet}
          label="Por pagar"
          value={stats.cartera.porPagar > 0 ? fmtMoney(stats.cartera.porPagar) : "—"}
          hint="Proveedores y personal"
        />
        <KpiCompacto
          icon={Calendar}
          label="Saldo de caja"
          value={fmtMoney(stats.cartera.resultado)}
          hint={`Cobrado ${fmtMoney(stats.cartera.cobrado)}`}
        />
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-accent/50 px-4 py-3 text-xs">
        <div className="space-y-0.5">
          <p className="font-bold text-foreground">
            Personalizá tus presupuestos PDF con tu marca
          </p>
          <p className="text-muted-foreground">
            En <b>Configuración</b> podés cargar tu <b>logo propio</b>, elegir el <b>color de tus PDFs</b> y quitar la marca de agua (funciones Premium).
          </p>
        </div>
        <Button asChild size="sm" variant="outline" className="h-8 shrink-0 text-xs">
          <Link to="/configuracion">Ir a Configuración</Link>
        </Button>
      </section>

      <section className="rounded-xl border bg-card p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Calendar className="h-4 w-4 text-primary" /> Agenda y próximos recordatorios (14 días)
          </h2>
          <div className="flex items-center gap-2">
            {permisoNotif === "default" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={async () => {
                  const ok = await requestNotificationPermission();
                  setPermisoNotif(getNotificationPermission());
                  toast[ok ? "success" : "info"](
                    ok ? "Notificaciones activadas en este dispositivo." : "Permiso denegado.",
                  );
                }}
              >
                <Bell className="h-3.5 w-3.5" /> Activar alertas
              </Button>
            )}
            <NuevoRecordatorioModal
              trigger={
                <Button variant="ghost" size="sm" className="h-8 text-xs">
                  <Plus className="h-3.5 w-3.5" /> Agregar
                </Button>
              }
            />
          </div>
        </div>
        <ul className="mt-2 divide-y">
          {stats.agenda.length === 0 && (
            <li className="py-4 text-sm text-muted-foreground">
              Sin recordatorios próximos. Usá <b>Nuevo recordatorio</b> para agendar citas con
              clientes, visitas a obra, pagos o vencimientos.
            </li>
          )}
          {stats.agenda.map((v) => (
            <li key={v.recordatorio.id} className="flex items-center gap-2.5 py-2.5 text-sm">
              <button
                type="button"
                onClick={() => toggleRecordatorio(v.obraId, v.recordatorio.id)}
                className="shrink-0 text-muted-foreground hover:text-primary"
                title="Marcar como hecho"
              >
                <CheckCircle2 className="h-4 w-4" />
              </button>
              <Link
                to="/obras/$id"
                params={{ id: v.obraId }}
                className="min-w-0 flex-1 truncate hover:underline"
              >
                <span className="font-medium">{v.recordatorio.titulo}</span>
                <span className="text-xs text-muted-foreground">
                  {" "}
                  · {v.obraNombre}
                  {v.recordatorio.hora ? ` · ${v.recordatorio.hora} hs` : ""}
                </span>
              </Link>
              <span
                className={cn(
                  "shrink-0 text-xs tabular",
                  v.vencido ? "font-semibold text-primary" : "text-muted-foreground",
                )}
              >
                {v.dias < 0
                  ? `vencido ${Math.abs(v.dias)} d`
                  : v.dias === 0
                    ? "hoy"
                    : `en ${v.dias} d`}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                title="Agendar en Google Calendar"
                onClick={() =>
                  void agendarEnCalendar(
                    v.recordatorio.titulo,
                    v.recordatorio.fecha,
                    v.recordatorio.hora,
                    v.obraNombre,
                  )
                }
              >
                <CalendarPlus className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h2 className="text-lg font-bold">Obras activas</h2>
          <div className="relative md:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar obra, cliente o lugar"
              className="pl-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {[
            { key: "todas" as const, label: "Todas" },
            ...ESTADOS.filter((e) => e.key !== "entregado"),
          ].map((e) => (
            <button
              key={e.key}
              onClick={() => setFiltro(e.key)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                filtro === e.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {e.label}
            </button>
          ))}
        </div>
        {visibles.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center">
            {stats.activas.length === 0 ? (
              <>
                <p className="text-sm text-muted-foreground">No hay obras activas cargadas.</p>
                <div className="mt-4 flex justify-center">
                  <ObraDialog
                    trigger={
                      <Button size="sm">
                        <Plus className="h-4 w-4" /> Crear obra
                      </Button>
                    }
                  />
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No hay obras con ese filtro.</p>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibles.map((o) => (
              <ObraCard key={o.id} obra={o} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
