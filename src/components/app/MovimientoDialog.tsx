import { useState, type ReactNode } from "react";
import { toast } from "sonner";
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
import {
  CATEGORIAS_MOVIMIENTO,
  addMovimiento,
  type CategoriaMovimiento,
  type Movimiento,
} from "@/lib/obras-store";
import { hoyFecha } from "@/lib/finanzas";

/** Alta de un cobro o un pago. Se usa desde la ficha de la obra y desde la tarjeta. */
export function MovimientoDialog({
  obraId,
  trigger,
  tipoInicial = "egreso",
}: {
  obraId: string;
  trigger: ReactNode;
  tipoInicial?: Movimiento["tipo"];
}) {
  const [open, setOpen] = useState(false);
  const [tipo, setTipo] = useState<Movimiento["tipo"]>(tipoInicial);
  const [contra, setContra] = useState("");
  const [fecha, setFecha] = useState(hoyFecha());
  const [monto, setMonto] = useState("");
  const [concepto, setConcepto] = useState("");
  const [categoria, setCategoria] = useState<CategoriaMovimiento>(
    tipoInicial === "egreso" ? "materiales" : "otros",
  );
  const [pagado, setPagado] = useState(true);
  const [vencimiento, setVencimiento] = useState("");

  const limpiar = () => {
    setContra("");
    setMonto("");
    setConcepto("");
    setFecha(hoyFecha());
    setPagado(true);
    setVencimiento("");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Registrar movimiento</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const valor = parseFloat(monto.replace(",", "."));
            if (!Number.isFinite(valor) || valor <= 0) {
              toast.error("Poné un monto mayor que cero.");
              return;
            }
            addMovimiento(obraId, {
              tipo,
              fecha,
              contra: contra.trim(),
              concepto: concepto.trim(),
              monto: valor,
              categoria,
              pagado,
              vencimiento: pagado ? "" : vencimiento,
            });
            toast.success(tipo === "ingreso" ? "Cobro registrado." : "Pago registrado.");
            limpiar();
            setOpen(false);
          }}
        >
          <div className="grid gap-1.5">
            <Label>Tipo</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as Movimiento["tipo"])}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ingreso">Ingreso — cobro al cliente</SelectItem>
                <SelectItem value="egreso">Egreso — pago a proveedor o personal</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="m-contra">¿A quién o de quién?</Label>
            <Input
              id="m-contra"
              value={contra}
              onChange={(e) => setContra(e.target.value)}
              placeholder="Corralón Pico, cliente, albañil…"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="m-fecha">Fecha</Label>
              <Input
                id="m-fecha"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="m-monto">Monto (ARS)</Label>
              <Input
                id="m-monto"
                type="number"
                min="0"
                step="1"
                inputMode="decimal"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Categoría</Label>
            <Select value={categoria} onValueChange={(v) => setCategoria(v as CategoriaMovimiento)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIAS_MOVIMIENTO.map((c) => (
                  <SelectItem key={c.key} value={c.key}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Alcanza para el resumen de gastos por categoría y para separar lo tuyo de lo
              subcontratado.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>¿Ya se cobró / se pagó?</Label>
              <Select
                value={pagado ? "pagado" : "pendiente"}
                onValueChange={(v) => setPagado(v === "pagado")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pagado">Realizado — salió del banco</SelectItem>
                  <SelectItem value="pendiente">Pendiente — cuenta a cobrar o a pagar</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="m-vencimiento">
                {pagado ? "Vencimiento (sin efecto)" : "Vence el"}
              </Label>
              <Input
                id="m-vencimiento"
                type="date"
                value={vencimiento}
                disabled={pagado}
                onChange={(e) => setVencimiento(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="m-concepto">Concepto</Label>
            <Input
              id="m-concepto"
              value={concepto}
              onChange={(e) => setConcepto(e.target.value)}
              placeholder="Certificado 3, cemento y arena…"
            />
          </div>
          <DialogFooter>
            <Button type="submit">Guardar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
