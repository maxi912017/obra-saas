import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Barrita, Metric, ModuloHeader, Panel, Vacio } from "@/components/app/Modulo";
import { useAppState } from "@/lib/obras-store";
import { fmtMoney, fmtNum } from "@/lib/format";

export const Route = createFileRoute("/subcontratos")({
  head: () => ({
    meta: [
      { title: "Subcontratos — AR Constructora" },
      {
        name: "description",
        content: "Lo contratado a terceros por obra y su peso sobre el presupuesto.",
      },
    ],
  }),
  component: Subcontratos,
});

interface Contrato {
  clave: string;
  obraId: string;
  obraNombre: string;
  proveedor: string;
  pagado: number;
  pendiente: number;
}

function Subcontratos() {
  const { obras } = useAppState();

  const contratos = useMemo(() => {
    const map = new Map<string, Contrato>();
    for (const obra of obras) {
      for (const m of obra.movimientos) {
        if (m.tipo !== "egreso" || m.categoria !== "subcontrato") continue;
        const proveedor = m.contra.trim() || "Proveedor sin nombre";
        const clave = `${obra.id}|${proveedor.toLowerCase()}`;
        const cur =
          map.get(clave) ??
          ({
            clave,
            obraId: obra.id,
            obraNombre: obra.nombre,
            proveedor,
            pagado: 0,
            pendiente: 0,
          } as Contrato);
        if (m.pagado) cur.pagado += m.monto;
        else cur.pendiente += m.monto;
        map.set(clave, cur);
      }
    }
    return [...map.values()].sort((a, b) => b.pagado + b.pendiente - (a.pagado + a.pendiente));
  }, [obras]);

  const total = contratos.reduce((s, c) => s + c.pagado + c.pendiente, 0);
  const comprometido = contratos.reduce((s, c) => s + c.pendiente, 0);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      <ModuloHeader
        kicker="ERP"
        title="Subcontratos"
        desc="Electricidad, plomería, pintura y todo lo que se le terceriza a otro, tomado de los movimientos etiquetados como subcontrato."
      />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Contratistas" value={String(contratos.length)} accent />
        <Metric
          label="Total contratado"
          value={total > 0 ? fmtMoney(total) : "—"}
          hint="Pagado más pendiente"
        />
        <Metric
          label="Pagado"
          value={total - comprometido > 0 ? fmtMoney(total - comprometido) : "—"}
        />
        <Metric label="Pendiente de pago" value={comprometido > 0 ? fmtMoney(comprometido) : "—"} />
      </section>

      <Panel
        title="Por contratista y obra"
        desc="Se alimenta solo de los movimientos de la ficha: no hay que cargarlo dos veces."
      >
        {contratos.length === 0 ? (
          <Vacio>
            Todavía no hay egresos con categoría <b className="text-foreground">Subcontratos</b>. Al
            registrar un pago en la ficha de la obra, elegí esa categoría y el contratista aparece
            acá.
            <div className="mt-4 flex justify-center">
              <Button asChild variant="outline" size="sm" className="h-11 md:h-9">
                <Link to="/">Ir al panel de obras</Link>
              </Button>
            </div>
          </Vacio>
        ) : (
          <ul className="space-y-4">
            {contratos.map((c) => {
              const obra = obras.find((o) => o.id === c.obraId);
              const peso =
                obra && obra.presupuesto > 0
                  ? ((c.pagado + c.pendiente) / obra.presupuesto) * 100
                  : null;
              return (
                <li key={c.clave}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold">{c.proveedor}</span>
                    <span className="tabular text-muted-foreground">
                      {fmtMoney(c.pagado + c.pendiente)}
                      {c.pendiente > 0 && (
                        <span className="text-primary"> · {fmtMoney(c.pendiente)} pendiente</span>
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <Link to="/obras/$id" params={{ id: c.obraId }} className="hover:underline">
                      {c.obraNombre}
                    </Link>
                    {peso !== null && ` · ${fmtNum(peso, 1)} % del presupuesto`}
                  </p>
                  {peso !== null && (
                    <div className="mt-1">
                      <Barrita pct={peso} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Falta el certificado de avance con % sobre contrato y su retención, que es lo que se usa
          para pagar por lo ejecutado. Entra cuando el módulo de subcontratos tenga su propia
          pantalla de alta.
        </p>
      </Panel>
    </div>
  );
}
