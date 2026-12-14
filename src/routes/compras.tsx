import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Calculator, Plus, Printer, ShoppingCart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { Metric, ModuloHeader, Panel, Vacio } from "@/components/app/Modulo";
import { CatalogoModal } from "@/components/app/CatalogoModal";
import {
  ESTADOS_COMPRA,
  addMovimiento,
  deleteOrdenCompra,
  upsertOrdenCompra,
  useAppState,
  type EstadoOrdenCompra,
} from "@/lib/obras-store";
import { calcAll, consolidate } from "@/lib/computo/calc";
import { MATERIALES, type MaterialKey } from "@/lib/computo/data";
import { hoyFecha } from "@/lib/finanzas";
import { fmtMoney, fmtNum } from "@/lib/format";

export const Route = createFileRoute("/compras")({
  head: () => ({
    meta: [
      { title: "Compras e inventario — AR Constructora" },
      {
        name: "description",
        content: "Lo que pide el cómputo de cada obra, frente a las órdenes de compra registradas.",
      },
    ],
  }),
  component: Compras,
});

function NuevaCompraDialog({
  obraIdInicial,
  materialKeyInicial,
  materialNombreInicial,
  unidadInicial,
  cantidadSugerida,
  montoSugerido,
  trigger,
}: {
  obraIdInicial: string;
  materialKeyInicial?: string;
  materialNombreInicial?: string;
  unidadInicial?: string;
  cantidadSugerida?: number;
  montoSugerido?: number;
  trigger: ReactNode;
}) {
  const { obras } = useAppState();
  const [open, setOpen] = useState(false);
  const [obraId, setObraId] = useState(obraIdInicial);
  const [proveedor, setProveedor] = useState("");
  const [materialNombre, setMaterialNombre] = useState(materialNombreInicial ?? "");
  const [cantidad, setCantidad] = useState(cantidadSugerida ? String(cantidadSugerida) : "");
  const [unidad, setUnidad] = useState(unidadInicial ?? "u");
  const [monto, setMonto] = useState(montoSugerido ? String(Math.round(montoSugerido)) : "");
  const [estado, setEstado] = useState<EstadoOrdenCompra>("comprado");
  const [fecha, setFecha] = useState(hoyFecha());
  const [registrarCaja, setRegistrarCaja] = useState(true);
  const [notas, setNotas] = useState("");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setObraId(obraIdInicial);
          setMaterialNombre(materialNombreInicial ?? "");
          setCantidad(cantidadSugerida ? String(cantidadSugerida) : "");
          setUnidad(unidadInicial ?? "u");
          setMonto(montoSugerido ? String(Math.round(montoSugerido)) : "");
          setFecha(hoyFecha());
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Registrar compra de material</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const cant = parseFloat(cantidad.replace(",", ".")) || 0;
            const total = parseFloat(monto.replace(",", ".")) || 0;
            if (!materialNombre.trim() || cant <= 0) {
              toast.error("Completá el material y la cantidad.");
              return;
            }
            let movimientoId = "";
            if (registrarCaja && obraId && total > 0) {
              const mov = addMovimiento(obraId, {
                tipo: "egreso",
                fecha,
                contra: proveedor.trim() || "Corralón",
                concepto: `Compra: ${materialNombre.trim()} (${cant} ${unidad})`,
                monto: total,
                categoria: "materiales",
                pagado: estado !== "pendiente",
                vencimiento: estado === "pendiente" ? fecha : "",
              });
              if (mov) movimientoId = mov.id;
            }
            upsertOrdenCompra({
              obraId,
              proveedor: proveedor.trim(),
              materialKey: materialKeyInicial ?? "personalizado",
              materialNombre: materialNombre.trim(),
              cantidad: cant,
              unidad: unidad.trim() || "u",
              monto: total,
              estado,
              fecha,
              notas: notas.trim(),
              movimientoId,
            });
            toast.success("Orden de compra guardada en la nube.");
            setOpen(false);
          }}
        >
          <div className="grid gap-1.5">
            <Label>Obra</Label>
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
            <Label htmlFor="oc-mat">Material</Label>
            <Input
              id="oc-mat"
              value={materialNombre}
              onChange={(e) => setMaterialNombre(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="oc-cant">Cantidad</Label>
              <Input
                id="oc-cant"
                type="number"
                step="0.01"
                min="0"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="oc-unid">Unidad</Label>
              <Input
                id="oc-unid"
                value={unidad}
                onChange={(e) => setUnidad(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="oc-prov">Proveedor / Corralón</Label>
              <Input
                id="oc-prov"
                value={proveedor}
                onChange={(e) => setProveedor(e.target.value)}
                placeholder="Corralón Pico…"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="oc-monto">Monto total (ARS)</Label>
              <Input
                id="oc-monto"
                type="number"
                min="0"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Estado</Label>
              <Select value={estado} onValueChange={(v) => setEstado(v as EstadoOrdenCompra)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ESTADOS_COMPRA.map((ec) => (
                    <SelectItem key={ec.key} value={ec.key}>
                      {ec.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="oc-fecha">Fecha</Label>
              <Input
                id="oc-fecha"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Imputar gasto en caja de la obra</Label>
            <Select
              value={registrarCaja ? "si" : "no"}
              onValueChange={(v) => setRegistrarCaja(v === "si")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="si">Sí, registrar egreso en Finanzas de la obra</SelectItem>
                <SelectItem value="no">No, solo registrar la compra</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="oc-notas">Notas / Remito</Label>
            <Input
              id="oc-notas"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="N° remito, entrega…"
            />
          </div>
          <DialogFooter>
            <Button type="submit">Guardar compra</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Compras() {
  const { obras, settings, ordenesCompra } = useAppState();
  const conComputo = obras.filter(
    (o) => o.estado !== "entregado" && Object.keys(o.cantidades).length > 0,
  );
  const [obraId, setObraId] = useState<string>(conComputo[0]?.id ?? "ninguna");
  const obra = conComputo.find((o) => o.id === obraId) ?? conComputo[0];

  const lineas = useMemo(() => {
    if (!obra) return [];
    return consolidate(calcAll(obra.cantidades, settings), settings).map((l) => {
      const precio = settings.precios[l.key as MaterialKey];
      const tienePrecio = typeof precio === "number" && precio > 0;
      const comprado = ordenesCompra
        .filter(
          (oc) =>
            oc.obraId === obra.id &&
            oc.materialKey === l.key &&
            (oc.estado === "comprado" || oc.estado === "recibido"),
        )
        .reduce((s, oc) => s + oc.cantidad, 0);
      const aPedir = Math.max(0, l.comercial.cantidad - comprado);
      return {
        clave: l.key,
        nombre: MATERIALES[l.key]?.nombre ?? l.key,
        cantidad: l.comercial.cantidad,
        comprado,
        aPedir,
        unidad: l.comercial.unidad,
        precio: tienePrecio ? precio : null,
        subtotal: tienePrecio ? aPedir * precio : 0,
      };
    });
  }, [obra, settings, ordenesCompra]);

  const total = lineas.reduce((s, l) => s + l.subtotal, 0);
  const sinPrecio = lineas.filter((l) => l.precio === null).length;

  if (conComputo.length === 0) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
        <ModuloHeader
          kicker="ERP"
          title="Compras e inventario"
          desc="Lo que falta pedir por obra, saliendo del cómputo."
        />
        <Vacio>
          Ninguna obra tiene cantidades cargadas todavía. Cargá el cómputo en la calculadora y este
          pedido se arma solo.
          <div className="mt-4 flex justify-center gap-2">
            <Button asChild>
              <Link to="/calculadora">
                <Calculator className="h-4 w-4" /> Abrir cómputos
              </Link>
            </Button>
          </div>
        </Vacio>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      <ModuloHeader
        kicker="ERP"
        title="Compras e inventario"
        desc="Lo que calcula cada obra contra lo ya comprado y recibido. Todo se sincroniza en la nube."
      >
        <div className="flex flex-wrap gap-2">
          <CatalogoModal />
          {obra && (
            <NuevaCompraDialog
              obraIdInicial={obra.id}
              trigger={
                <Button>
                  <Plus className="h-4 w-4" /> Registrar compra
                </Button>
              }
            />
          )}
          <Button asChild variant="outline">
            <Link to="/calculadora">
              <Calculator className="h-4 w-4" /> Cargar cantidades
            </Link>
          </Button>
        </div>
      </ModuloHeader>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          label="Obras con cómputo"
          value={String(conComputo.length)}
          hint="Se puede pedir de cada una"
          accent
        />
        <Metric label="Órdenes guardadas" value={String(ordenesCompra.length)} />
        <Metric
          label="Costo pendiente del pedido"
          value={total > 0 ? fmtMoney(total) : "—"}
          hint="Con los precios cargados"
        />
        <Metric
          label="Sin precio"
          value={String(sinPrecio)}
          hint="Se pueden completar con referencia"
        />
      </section>

      <Panel
        title="Pedido sugerido desde el cómputo"
        desc="Calculado = cantidades de la planilla con el desperdicio activo."
        actions={
          <Select value={obra?.id ?? ""} onValueChange={setObraId}>
            <SelectTrigger className="h-11 w-full md:h-9 md:w-64">
              <SelectValue placeholder="Elegí la obra" />
            </SelectTrigger>
            <SelectContent>
              {conComputo.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.nombre} · {o.cliente || "sin cliente"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                <th className="p-2 font-semibold">Material</th>
                <th className="p-2 text-right font-semibold">Calculado</th>
                <th className="p-2 text-right font-semibold">Comprado</th>
                <th className="p-2 text-right font-semibold">A pedir</th>
                <th className="p-2 text-right font-semibold">Precio</th>
                <th className="p-2 text-right font-semibold">Subtotal</th>
                <th className="p-2 text-right font-semibold">Acción</th>
              </tr>
            </thead>
            <tbody>
              {lineas.map((l) => (
                <tr key={l.clave} className="border-b last:border-0">
                  <td className="p-2 font-semibold">{l.nombre}</td>
                  <td className="p-2 text-right tabular">
                    {fmtNum(l.cantidad)}{" "}
                    <span className="text-xs text-muted-foreground">{l.unidad}</span>
                  </td>
                  <td className="p-2 text-right tabular text-muted-foreground">
                    {l.comprado > 0 ? fmtNum(l.comprado) : "—"}
                  </td>
                  <td className="p-2 text-right font-semibold tabular">{fmtNum(l.aPedir)}</td>
                  <td className="p-2 text-right tabular">
                    {l.precio !== null ? fmtMoney(l.precio) : "—"}
                  </td>
                  <td className="p-2 text-right tabular">
                    {l.precio !== null ? fmtMoney(l.subtotal) : "—"}
                  </td>
                  <td className="p-2 text-right">
                    {obra && (
                      <NuevaCompraDialog
                        obraIdInicial={obra.id}
                        materialKeyInicial={l.clave}
                        materialNombreInicial={l.nombre}
                        unidadInicial={l.unidad}
                        cantidadSugerida={l.aPedir || l.cantidad}
                        montoSugerido={l.subtotal}
                        trigger={
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs">
                            <ShoppingCart className="h-3.5 w-3.5" /> Comprar
                          </Button>
                        }
                      />
                    )}
                  </td>
                </tr>
              ))}
              <tr className="bg-muted/40">
                <td colSpan={5} className="p-2 text-xs font-semibold uppercase tracking-wider">
                  Total pendiente del pedido
                </td>
                <td className="p-2 text-right font-semibold tabular">
                  {total > 0 ? fmtMoney(total) : "—"}
                </td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Printer className="h-3.5 w-3.5" /> Para imprimir o mandar el pedido por WhatsApp, usá la
          ficha de la obra o la calculadora.
        </p>
      </Panel>

      <Panel
        title="Historial de órdenes de compra"
        desc="Compras registradas por obra."
      >
        {ordenesCompra.length === 0 ? (
          <Vacio>Todavía no registraste órdenes de compra.</Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="p-2 font-semibold">Fecha</th>
                  <th className="p-2 font-semibold">Obra</th>
                  <th className="p-2 font-semibold">Material</th>
                  <th className="p-2 font-semibold">Proveedor</th>
                  <th className="p-2 font-semibold">Estado</th>
                  <th className="p-2 text-right font-semibold">Monto</th>
                  <th className="p-2 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {ordenesCompra.map((oc) => {
                  const obraOc = obras.find((o) => o.id === oc.obraId);
                  return (
                    <tr key={oc.id} className="border-b last:border-0">
                      <td className="p-2 tabular text-muted-foreground">{oc.fecha || "—"}</td>
                      <td className="p-2">{obraOc?.nombre ?? "—"}</td>
                      <td className="p-2 font-semibold">
                        {oc.materialNombre} · {fmtNum(oc.cantidad)} {oc.unidad}
                      </td>
                      <td className="p-2 text-muted-foreground">{oc.proveedor || "—"}</td>
                      <td className="p-2">
                        <Select
                          value={oc.estado}
                          onValueChange={(v) =>
                            upsertOrdenCompra({ ...oc, estado: v as EstadoOrdenCompra })
                          }
                        >
                          <SelectTrigger className="h-8 w-44 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ESTADOS_COMPRA.map((ec) => (
                              <SelectItem key={ec.key} value={ec.key}>
                                {ec.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="p-2 text-right tabular">
                        {oc.monto > 0 ? fmtMoney(oc.monto) : "—"}
                      </td>
                      <td className="p-2 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() => {
                            deleteOrdenCompra(oc.id);
                            toast.success("Orden eliminada.");
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
    </div>
  );
}
