import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Calculator, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Metric, ModuloHeader, Panel, Vacio } from "@/components/app/Modulo";
import { useAppState } from "@/lib/obras-store";
import { MATERIALES, type MaterialKey } from "@/lib/computo/data";
import { precioComercial, referenciaDe } from "@/lib/referencias";
import { fmtMoney, fmtNum } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/catalogo")({
  head: () => ({
    meta: [
      { title: "Catálogo de materiales — AR Constructora" },
      {
        name: "description",
        content: "Los materiales de la planilla con su unidad de corralón y su precio.",
      },
    ],
  }),
  component: Catalogo,
});

const CLAVES = Object.keys(MATERIALES) as MaterialKey[];

/** Cómo se pide el material en el corralón, en palabras. */
function etiquetaComercial(clave: MaterialKey): string {
  const c = MATERIALES[clave].comercial;
  switch (c.kind) {
    case "bolsa":
      return c.label;
    case "tonelada":
      return "tonelada";
    case "barra":
      return `barra de ${c.metros} m`;
    case "pieza":
      return `pieza de ${c.largo} m`;
    case "rollo":
      return `ml de rollo ${c.ancho} m`;
    case "medio_m3":
      return "m³ (múlt. 0,5)";
    case "pie2":
      return "pie cuadrado (p²)";
    case "panel":
      return "panel entero";
    case "latas":
      return "litro (latas 20/10/4/1 L)";
    case "unidad":
      return "unidad";
  }
}

function Catalogo() {
  const { settings } = useAppState();
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<"todos" | "con_precio" | "sin_precio">("todos");

  const filas = useMemo(
    () =>
      CLAVES.map((clave) => {
        const def = MATERIALES[clave];
        const ref = referenciaDe(clave);
        const propio = settings.precios[clave];
        return {
          clave,
          nombre: def.nombre,
          marca: def.marca ?? "—",
          unidad: def.unidad,
          comercial: etiquetaComercial(clave),
          propio: typeof propio === "number" && propio > 0 ? propio : null,
          referencia: ref
            ? Math.round(precioComercial(clave, ref.precioUnidadBase, settings) * 100) / 100
            : null,
        };
      }),
    [settings],
  );

  const visibles = filas.filter(
    (f) =>
      (filtro === "todos" || (filtro === "con_precio" ? f.propio !== null : f.propio === null)) &&
      `${f.nombre} ${f.marca}`.toLowerCase().includes(q.toLowerCase()),
  );
  const conPrecio = filas.filter((f) => f.propio !== null).length;
  const conReferencia = filas.filter((f) => f.referencia !== null).length;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      <ModuloHeader
        kicker="Cálculo"
        title="Catálogo de materiales"
        desc="Las unidades de la planilla y cómo se piden en el corralón. El precio propio manda; la referencia CERP es solo para completar lo que no tenés cargado."
      >
        <Button asChild variant="outline">
          <Link to="/calculadora">
            <Calculator className="h-4 w-4" /> Ir a los cómputos
          </Link>
        </Button>
      </ModuloHeader>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Materiales del catálogo" value={String(filas.length)} accent />
        <Metric
          label="Con precio propio"
          value={`${conPrecio} de ${filas.length}`}
          hint="Se cargan en la calculadora"
        />
        <Metric label="Con referencia CERP" value={`${conReferencia} de ${filas.length}`} />
        <Metric
          label="Sin precio cargado"
          value={String(filas.length - conPrecio)}
          hint="Quedan sin costo en el pedido"
        />
      </section>

      <Panel title="Materiales" desc="Ordenados como en la planilla.">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar material o marca"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            {(
              [
                { key: "todos", label: "Todos" },
                { key: "con_precio", label: "Con precio" },
                { key: "sin_precio", label: "Sin precio" },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                onClick={() => setFiltro(f.key)}
                className={cn(
                  "h-11 rounded-full border px-3 text-xs font-semibold transition-colors md:h-9",
                  filtro === f.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          {visibles.length === 0 ? (
            <Vacio>Ningún material coincide con esa búsqueda.</Vacio>
          ) : (
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="p-2 font-semibold">Material</th>
                  <th className="p-2 font-semibold">Unidad planilla</th>
                  <th className="p-2 font-semibold">Se pide como</th>
                  <th className="p-2 text-right font-semibold">Precio propio</th>
                  <th className="p-2 text-right font-semibold">Referencia</th>
                  <th className="p-2 text-right font-semibold">Diferencia</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((f) => {
                  const delta =
                    f.propio !== null && f.referencia !== null && f.referencia > 0
                      ? ((f.propio - f.referencia) / f.referencia) * 100
                      : null;
                  return (
                    <tr key={f.clave} className="border-b last:border-0">
                      <td className="p-2">
                        <span className="block font-semibold">{f.nombre}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {f.marca}
                        </span>
                      </td>
                      <td className="p-2 text-xs text-muted-foreground">por {f.unidad}</td>
                      <td className="p-2 text-xs">{f.comercial}</td>
                      <td className="p-2 text-right tabular">
                        {f.propio !== null ? fmtMoney(f.propio) : "—"}
                      </td>
                      <td className="p-2 text-right tabular text-muted-foreground">
                        {f.referencia !== null ? fmtMoney(f.referencia) : "sin dato"}
                      </td>
                      <td
                        className={cn(
                          "p-2 text-right tabular text-xs",
                          delta === null
                            ? "text-muted-foreground"
                            : delta > 10
                              ? "font-semibold text-primary"
                              : "text-muted-foreground",
                        )}
                      >
                        {delta === null ? "—" : `${delta > 0 ? "+" : ""}${fmtNum(delta, 1)} %`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          La planilla original tiene 65 materiales. Este catálogo trae los 39 que participan del
          cómputo; los 22 restantes son de lista de compras y se suman cuando haga falta.
        </p>
      </Panel>
    </div>
  );
}
