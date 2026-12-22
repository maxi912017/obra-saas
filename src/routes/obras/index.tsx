import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Calculator, FolderOpen, HardHat, Plus, Search, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AyudaSeccion } from "@/components/app/AyudaSeccion";
import { CatalogoModal } from "@/components/app/CatalogoModal";
import { ModuloHeader, Panel, Vacio } from "@/components/app/Modulo";
import { ObraCard } from "@/components/app/ObraCard";
import { ObraDialog } from "@/components/app/ObraDialog";
import { calcAll, totals } from "@/lib/computo/calc";
import { fmtMoney, fmtNum } from "@/lib/format";
import { ESTADOS, useAppState, type Estado } from "@/lib/obras-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/obras/")({
  head: () => ({
    meta: [
      { title: "Obras y Cómputos — ObraPro" },
      {
        name: "description",
        content: "Gestión de obras, cómputos métricos, compras, documentos y fotos.",
      },
    ],
  }),
  component: ObrasYComputos,
});

function ObrasYComputos() {
  const { obras, ordenesCompra, settings } = useAppState();
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState<Estado | "todas">("todas");

  const filtradas = useMemo(
    () =>
      obras.filter(
        (o) =>
          (estado === "todas" || o.estado === estado) &&
          `${o.nombre} ${o.cliente} ${o.ubicacion}`.toLowerCase().includes(q.toLowerCase()),
      ),
    [obras, estado, q],
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6">
      <ModuloHeader kicker="Operación" title="Obras y Cómputos">
        <AyudaSeccion seccion="obras" />
        <CatalogoModal />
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
      </ModuloHeader>

      <Tabs defaultValue="obras" className="gap-4">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="obras">
            <HardHat className="mr-1.5 h-3.5 w-3.5" /> Obras ({obras.length})
          </TabsTrigger>
          <TabsTrigger value="computos">
            <Calculator className="mr-1.5 h-3.5 w-3.5" /> Cómputos
          </TabsTrigger>
          <TabsTrigger value="compras">
            <ShoppingCart className="mr-1.5 h-3.5 w-3.5" /> Compras ({ordenesCompra.length})
          </TabsTrigger>
          <TabsTrigger value="documentos">
            <FolderOpen className="mr-1.5 h-3.5 w-3.5" /> Documentos y fotos
          </TabsTrigger>
        </TabsList>

        <TabsContent value="obras" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {[{ key: "todas" as const, label: "Todas" }, ...ESTADOS].map((e) => (
                <button
                  key={e.key}
                  onClick={() => setEstado(e.key)}
                  className={cn(
                    "shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                    estado === e.key
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {e.label}
                </button>
              ))}
            </div>
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar obra, cliente o lugar"
                className="pl-9"
              />
            </div>
          </div>

          {filtradas.length === 0 ? (
            <Vacio>No hay obras cargadas con ese filtro.</Vacio>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtradas.map((o) => (
                <ObraCard key={o.id} obra={o} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="computos" className="space-y-4">
          <Panel
            title="Cómputos por obra"
            actions={
              <div className="flex gap-2">
                <CatalogoModal />
                <Button asChild size="sm">
                  <Link to="/calculadora">
                    <Calculator className="h-4 w-4" /> Cómputo nuevo
                  </Link>
                </Button>
              </div>
            }
          >
            {obras.length === 0 ? (
              <Vacio>Creá una obra o abrí la calculadora para empezar un cómputo.</Vacio>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="p-2">Obra</th>
                      <th className="p-2 text-right">Superficie</th>
                      <th className="p-2 text-right">Tareas</th>
                      <th className="p-2 text-right">Estimado</th>
                      <th className="p-2 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {obras.map((o) => {
                      const res = calcAll(o.cantidades, settings);
                      const tot = totals(res, settings, o.lineasSueltas);
                      return (
                        <tr key={o.id} className="border-b last:border-0">
                          <td className="p-2 font-medium">{o.nombre}</td>
                          <td className="p-2 text-right tabular">{fmtNum(o.superficie, 1)} m²</td>
                          <td className="p-2 text-right tabular">{res.length}</td>
                          <td className="p-2 text-right font-semibold tabular">
                            {tot.total > 0 ? fmtMoney(tot.total) : "—"}
                          </td>
                          <td className="p-2 text-right">
                            <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                              <Link to="/calculadora" search={{ obra: o.id }}>
                                Editar cómputo
                              </Link>
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="compras" className="space-y-4">
          <Panel
            title="Compras e inventario"
            actions={
              <div className="flex gap-2">
                <CatalogoModal />
                <Button asChild size="sm">
                  <Link to="/compras">Ir a Compras</Link>
                </Button>
              </div>
            }
          >
            {ordenesCompra.length === 0 ? (
              <Vacio>
                No hay órdenes de compra cargadas. Abrí el módulo de Compras para generar pedidos
                al corralón desde el cómputo.
              </Vacio>
            ) : (
              <ul className="divide-y">
                {ordenesCompra.slice(0, 10).map((oc) => {
                  const obra = obras.find((o) => o.id === oc.obraId);
                  return (
                    <li key={oc.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {oc.materialNombre} · {fmtNum(oc.cantidad)} {oc.unidad}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {oc.proveedor || "Sin proveedor"} · {obra?.nombre ?? "General"} ·{" "}
                          {oc.estado}
                        </p>
                      </div>
                      <span className="font-semibold tabular">
                        {oc.monto > 0 ? fmtMoney(oc.monto) : "—"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="documentos" className="space-y-4">
          <Panel
            title="Documentos, fotos y notas por obra"
            actions={
              <Button asChild size="sm">
                <Link to="/documentos">Abrir archivo completo</Link>
              </Button>
            }
          >
            {obras.length === 0 ? (
              <Vacio>Creá una obra para archivar PDFs, fotos y notas cifradas.</Vacio>
            ) : (
              <ul className="divide-y">
                {obras.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{o.nombre}</p>
                      <p className="text-xs text-muted-foreground">
                        {o.notasObra.length} notas registradas
                      </p>
                    </div>
                    <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                      <Link to="/obras/$id" params={{ id: o.id }}>
                        Ver fotos y PDFs
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
