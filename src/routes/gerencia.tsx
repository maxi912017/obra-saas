import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Barrita } from "@/components/app/Modulo";
import { ESTADOS, useAppState, type Estado } from "@/lib/obras-store";
import { calcAll, consolidate } from "@/lib/computo/calc";
import { MATERIALES } from "@/lib/computo/data";
import { cajaObra, gastosPorCategoria, obrasEnRiesgo } from "@/lib/finanzas";
import { fmtMoney, fmtNum } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/gerencia")({
  head: () => ({
    meta: [
      { title: "Resumen de gerencia — AR Constructora" },
      {
        name: "description",
        content: "Obras por estado, materiales globales y rentabilidad por obra.",
      },
    ],
  }),
  component: Gerencia,
});

const estadoColor: Record<Estado, string> = {
  cotizacion: "var(--status-cotizacion)",
  aprobado: "var(--status-aprobado)",
  acopio: "var(--status-acopio)",
  estructura: "var(--status-estructura)",
  revoques_techos: "var(--status-revoques)",
  terminaciones: "var(--status-terminaciones)",
  entregado: "var(--status-entregado)",
};

const CLAVE_MATERIALES = [
  "cemento",
  "cal_hidraulica",
  "cal_aerea",
  "arena_gruesa",
  "arena_fina",
  "piedra",
];

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  color: "var(--popover-foreground)",
};

function Gerencia() {
  const { obras, settings } = useAppState();

  const datos = useMemo(() => {
    const activas = obras.filter((o) => o.estado !== "entregado");
    const porEstado = ESTADOS.map((e) => ({
      name: e.label,
      key: e.key,
      value: obras.filter((o) => o.estado === e.key).length,
    })).filter((d) => d.value > 0);

    const consolidado = consolidate(
      activas.flatMap((o) => calcAll(o.cantidades, settings)),
      settings,
    );
    const materiales = consolidado
      .filter((l) => CLAVE_MATERIALES.includes(l.key))
      .map((l) => ({
        name: MATERIALES[l.key]?.nombre ?? l.key,
        value: l.comercial.cantidad,
        unidad: l.comercial.unidad,
      }));

    const totales = obras.map((o) => {
      const caja = cajaObra(o);
      return {
        obra: o,
        presupuesto: o.presupuesto,
        pagado: caja.pagado,
        porPagar: caja.porPagar,
        saldo: caja.resultado,
        margen: o.presupuesto > 0 ? (caja.resultado / o.presupuesto) * 100 : null,
      };
    });
    const global = totales.reduce(
      (a, t) => ({
        presupuesto: a.presupuesto + t.presupuesto,
        pagado: a.pagado + t.pagado,
        porPagar: a.porPagar + t.porPagar,
        saldo: a.saldo + t.saldo,
      }),
      { presupuesto: 0, pagado: 0, porPagar: 0, saldo: 0 },
    );

    return {
      porEstado,
      materiales,
      totales,
      global,
      categorias: gastosPorCategoria(obras),
      riesgo: obrasEnRiesgo(obras),
    };
  }, [obras, settings]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">
            Resumen de gerencia
          </p>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">
            La cartera de obras en números
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Vista de conjunto: en qué etapa está cada obra, qué hay que pedir y cuánto deja cada
            una.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/">Volver al panel</Link>
        </Button>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Obras en cartera
          </p>
          <p className="mt-2 font-display text-2xl font-bold tabular sm:text-3xl">{obras.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Presupuesto total
          </p>
          <p className="mt-2 truncate font-display text-2xl font-bold tabular sm:text-3xl">
            {datos.global.presupuesto > 0 ? fmtMoney(datos.global.presupuesto) : "—"}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Egresos pagados
          </p>
          <p className="mt-2 truncate font-display text-2xl font-bold tabular text-primary sm:text-3xl">
            {fmtMoney(datos.global.pagado)}
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground tabular">
            {fmtMoney(datos.global.porPagar)} por pagar
          </p>
        </div>
        <div className="rounded-xl border bg-secondary p-4 text-secondary-foreground shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wider opacity-70">
            Resultado de caja
          </p>
          <p className="mt-2 truncate font-display text-2xl font-bold tabular sm:text-3xl">
            {fmtMoney(datos.global.saldo)}
          </p>
          <p className="mt-1 text-xs opacity-60">Cobrado menos pagado, sin contar lo pendiente.</p>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-5">
        <div className="rounded-xl border bg-card p-4 shadow-card lg:col-span-2">
          <h2 className="font-display text-lg font-bold">Obras por estado</h2>
          <div className="h-64">
            {datos.porEstado.length === 0 ? (
              <p className="grid h-full place-items-center text-sm text-muted-foreground">
                Todavía no hay obras.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={datos.porEstado}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="55%"
                    outerRadius="85%"
                    paddingAngle={3}
                    stroke="none"
                  >
                    {datos.porEstado.map((d) => (
                      <Cell key={d.key} fill={estadoColor[d.key]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {datos.porEstado.map((d) => (
              <li key={d.key} className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: estadoColor[d.key] }}
                />
                {d.name} ({d.value})
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-card lg:col-span-3">
          <h2 className="font-display text-lg font-bold">Materiales principales a pedir</h2>
          <p className="text-xs text-muted-foreground">
            Suma de los cómputos de las obras activas, en unidades de corralón.
          </p>
          <div className="mt-2 h-64">
            {datos.materiales.length === 0 ? (
              <p className="grid h-full place-items-center text-sm text-muted-foreground">
                Cargá un cómputo para ver los materiales.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={datos.materiales} margin={{ left: -10, right: 8 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    interval={0}
                    angle={-15}
                    dy={8}
                    height={50}
                  />
                  <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    formatter={(v, _n, p) => [
                      `${fmtNum(Number(v))} ${(p.payload as { unidad: string }).unidad}`,
                      "Cantidad",
                    ]}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="value" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-4 shadow-card">
          <h2 className="font-display text-lg font-bold">Gastos por categoría</h2>
          <p className="text-xs text-muted-foreground">
            Sobre lo pagado en todas las obras. Se etiqueta al registrar cada movimiento.
          </p>
          {datos.categorias.length === 0 ? (
            <p className="mt-6 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              Todavía no hay egresos registrados.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {datos.categorias.map((c) => (
                <li key={c.key}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold">{c.label}</span>
                    <span className="tabular text-muted-foreground">
                      {fmtMoney(c.monto)} · {c.pct.toFixed(1)} %
                    </span>
                  </div>
                  <div className="mt-1">
                    <Barrita pct={c.pct} tone="foreground" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border bg-card p-4 shadow-card">
          <h2 className="font-display text-lg font-bold">Obras en riesgo</h2>
          <p className="text-xs text-muted-foreground">
            Gasta más de lo que avanza, o se pasó del presupuesto.
          </p>
          {datos.riesgo.length === 0 ? (
            <p className="mt-6 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              Ninguna obra desvía más de 10 puntos su gasto. Si no hay obras con presupuesto y
              avance, esta lista no puede evaluar nada.
            </p>
          ) : (
            <ul className="mt-2 divide-y">
              {datos.riesgo.map((r) => (
                <li key={r.obra.id} className="flex items-start gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/obras/$id"
                      params={{ id: r.obra.id }}
                      className="font-semibold hover:underline"
                    >
                      {r.obra.nombre}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      avance {fmtNum(r.avance, 0)} % · gastado {fmtNum(r.gastado, 0)} % del
                      presupuesto
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary tabular">
                    +{fmtNum(r.desvio, 0)} pts
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-bold">Totales por obra</h2>
        <div className="overflow-x-auto rounded-xl border bg-card shadow-card">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                <th className="p-3 font-semibold">Obra</th>
                <th className="p-3 font-semibold">Estado</th>
                <th className="p-3 text-right font-semibold">Presupuesto</th>
                <th className="p-3 text-right font-semibold">Pagado</th>
                <th className="p-3 text-right font-semibold">Por pagar</th>
                <th className="p-3 text-right font-semibold">Saldo de caja</th>
                <th className="p-3 text-right font-semibold">Margen</th>
              </tr>
            </thead>
            <tbody>
              {datos.totales.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-muted-foreground">
                    Todavía no hay obras cargadas.
                  </td>
                </tr>
              )}
              {datos.totales.map((t) => (
                <tr key={t.obra.id} className="border-b last:border-0">
                  <td className="p-3">
                    <Link
                      to="/obras/$id"
                      params={{ id: t.obra.id }}
                      className="font-semibold hover:underline"
                    >
                      {t.obra.nombre}
                    </Link>
                    <span className="block truncate text-xs text-muted-foreground">
                      {t.obra.cliente || "Sin cliente"}
                    </span>
                  </td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: estadoColor[t.obra.estado] }}
                      />
                      {ESTADOS.find((e) => e.key === t.obra.estado)?.label}
                    </span>
                  </td>
                  <td className="p-3 text-right tabular">
                    {t.presupuesto > 0 ? fmtMoney(t.presupuesto) : "—"}
                  </td>
                  <td className="p-3 text-right tabular text-primary">{fmtMoney(t.pagado)}</td>
                  <td className="p-3 text-right tabular text-muted-foreground">
                    {t.porPagar > 0 ? fmtMoney(t.porPagar) : "—"}
                  </td>
                  <td
                    className={cn(
                      "p-3 text-right font-semibold tabular",
                      t.saldo < 0 && "text-primary",
                    )}
                  >
                    {fmtMoney(t.saldo)}
                  </td>
                  <td className="p-3 text-right tabular">
                    {t.margen === null ? "—" : `${fmtNum(t.margen, 1)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          El saldo de caja es lo cobrado menos lo pagado, sin contar la columna “Por pagar”. Todo
          sale de los movimientos registrados en cada ficha: no es el costo real de la obra, solo
          cuenta lo que cargaste.
        </p>
      </section>
    </div>
  );
}
