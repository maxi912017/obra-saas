import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Bell,
  BellPlus,
  Building2,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Coins,
  Compass,
  Plus,
  Search,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PanelAccionesEnObra,
  QuickRecordatorioModal,
} from "@/components/app/AccionesCampoObra";
import { QuickActionHubCard } from "@/components/app/QuickHubWidget";
import { ObraCard } from "@/components/app/ObraCard";
import { ObraDialog } from "@/components/app/ObraDialog";
import { AyudaSeccion } from "@/components/app/AyudaSeccion";
import {
  ESTADOS,
  toggleRecordatorio,
  useAppState,
  type Estado,
} from "@/lib/obras-store";
import { proximosVencimientos, resumenCartera } from "@/lib/finanzas";
import { crearEventoGoogleCalendar } from "@/lib/google-api";
import {
  getNotificationPermission,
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
        content: "Acciones rápidas en obra, agenda y resumen de obras activas.",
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
        "min-w-0 rounded-xl border px-3.5 py-3 shadow-card",
        accent ? "bg-secondary text-secondary-foreground" : "bg-card",
      )}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider opacity-70">
        <Icon className="h-3.5 w-3.5 shrink-0 text-primary" /> <span className="truncate">{label}</span>
      </div>
      <div className="mt-1 truncate text-xl font-bold tabular sm:text-2xl">{value}</div>
      {hint && <div className="mt-0.5 truncate text-[11px] opacity-60">{hint}</div>}
    </div>
  );
}

function Dashboard() {
  const { obras } = useAppState();
  const saludo = useSaludo();
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<Estado | "todas">("todas");
  const [verTodaAgenda, setVerTodaAgenda] = useState(false);
  const [permisoNotif, setPermisoNotif] = useState<NotificationPermission | "unsupported">(
    "unsupported",
  );

  useEffect(() => {
    setPermisoNotif(getNotificationPermission());
  }, []);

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

  const agendaVisible = verTodaAgenda ? stats.agenda : stats.agenda.slice(0, 4);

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
    <div className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Panel de obra
          </p>
          <div className="flex items-center gap-1.5">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{saludo}</h1>
            <AyudaSeccion seccion="inicio" compacto />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.dispatchEvent(new CustomEvent("app:open-tour"))}
          >
            <Compass className="h-4 w-4 text-primary" /> Guía paso a paso
          </Button>
          <ObraDialog
            trigger={
              <Button size="sm" data-tour="btn-nueva-obra">
                <Plus className="h-4 w-4" /> Nueva obra
              </Button>
            }
          />
        </div>
      </section>

      <QuickActionHubCard />

      <section data-tour="kpis-resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
          hint="Clientes"
        />
        <KpiCompacto
          icon={Wallet}
          label="Por pagar"
          value={stats.cartera.porPagar > 0 ? fmtMoney(stats.cartera.porPagar) : "—"}
          hint="Proveedores / equipo"
        />
        <KpiCompacto
          icon={Calendar}
          label="Saldo de caja"
          value={fmtMoney(stats.cartera.resultado)}
          hint={`Cobrado ${fmtMoney(stats.cartera.cobrado)}`}
        />
      </section>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold sm:text-lg">Obras activas</h2>
          <Link
            to="/obras"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Ver todas &gt;
          </Link>
        </div>
        <PanelAccionesEnObra />
      </div>

      <section className="rounded-xl border bg-card p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold sm:text-base">
            <Calendar className="h-4 w-4 text-primary" /> Agenda próxima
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
            <QuickRecordatorioModal
              trigger={
                <Button variant="ghost" size="sm" className="h-8 text-xs">
                  <BellPlus className="h-3.5 w-3.5" /> Recordatorio
                </Button>
              }
            />
          </div>
        </div>

        <ul className="mt-2 divide-y">
          {stats.agenda.length === 0 && (
            <li className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs text-muted-foreground sm:text-sm">
              <span>Sin recordatorios próximos.</span>
              <QuickRecordatorioModal
                trigger={
                  <Button type="button" variant="outline" size="sm" className="h-8 text-xs">
                    <Plus className="h-3.5 w-3.5" /> Agregar recordatorio
                  </Button>
                }
              />
            </li>
          )}
          {agendaVisible.map((v) => (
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

        {stats.agenda.length > 4 && (
          <div className="mt-2 border-t pt-2 text-center">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-primary"
              onClick={() => setVerTodaAgenda((v) => !v)}
            >
              {verTodaAgenda
                ? "Mostrar menos"
                : `Ver los ${stats.agenda.length} recordatorios`}
            </Button>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h2 className="text-lg font-bold">Obras activas</h2>
          {stats.activas.length > 2 && (
            <div className="relative md:w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar obra, cliente o lugar"
                className="pl-9"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          )}
        </div>

        {stats.activas.length > 2 && (
          <div className="flex w-full max-w-full gap-2 overflow-x-auto pb-1 sm:flex-wrap">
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
        )}

        {visibles.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center">
            {stats.activas.length === 0 ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Todavía no creaste ninguna obra. Podés usar las acciones rápidas de arriba o crear
                  tu primera obra.
                </p>
                <div className="mt-4 flex justify-center">
                  <ObraDialog
                    trigger={
                      <Button size="sm">
                        <Plus className="h-4 w-4" /> Crear primera obra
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
