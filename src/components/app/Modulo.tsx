import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Encabezado de pantalla: nombre del módulo y sus acciones. */
export function ModuloHeader({
  kicker,
  title,
  desc,
  children,
}: {
  kicker: string;
  title: string;
  desc?: string;
  children?: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{kicker}</p>
        <h1 className="font-sans text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {desc && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{desc}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </section>
  );
}

export function Metric({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border p-4 shadow-card",
        accent ? "bg-secondary text-secondary-foreground" : "bg-card",
      )}
    >
      <p className="text-xs font-semibold uppercase tracking-wider opacity-70">{label}</p>
      <p className="mt-2 truncate font-display text-2xl font-bold tabular sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs opacity-60">{hint}</p>}
    </div>
  );
}

/** Bloque de contenido con título. `cols` define el ancho en el grid de la pantalla. */
export function Panel({
  title,
  desc,
  children,
  className,
  actions,
}: {
  title: string;
  desc?: string;
  children: ReactNode;
  className?: string;
  actions?: ReactNode;
}) {
  return (
    <div className={cn("rounded-xl border bg-card p-4 shadow-card", className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold">{title}</h2>
          {desc && <p className="text-xs text-muted-foreground">{desc}</p>}
        </div>
        {actions}
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

/** Estado vacío honesto: dice qué falta y para qué sirve cuando se carga. */
export function Vacio({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

/** Barra de porcentaje, usada en composición de gasto y en riesgo de obra. */
export function Barrita({ pct, tone }: { pct: number; tone?: "primary" | "foreground" }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn(
          "h-full rounded-full",
          tone === "foreground" ? "bg-foreground" : "bg-primary",
        )}
        style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
      />
    </div>
  );
}
