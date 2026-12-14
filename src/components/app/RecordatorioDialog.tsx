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
import { TIPOS_RECORDATORIO, addRecordatorio, type TipoRecordatorio } from "@/lib/obras-store";
import { hoyFecha } from "@/lib/finanzas";

/** Vencimiento o cita dentro de la obra: cita, visita, pago, material, inspección. */
export function RecordatorioDialog({ obraId, trigger }: { obraId: string; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState<TipoRecordatorio>("pago");
  const [fecha, setFecha] = useState(hoyFecha());
  const [hora, setHora] = useState("09:00");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Nuevo recordatorio</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!titulo.trim()) {
              toast.error("Poné un título.");
              return;
            }
            addRecordatorio(obraId, {
              titulo: titulo.trim(),
              tipo,
              fecha,
              ...(hora ? { hora } : {}),
            });
            toast.success("Recordatorio creado.");
            setTitulo("");
            setOpen(false);
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="r-titulo">Qué hay que hacer</Label>
            <Input
              id="r-titulo"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Certificado de avance N.º 3"
              autoFocus
            />
          </div>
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
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="r-fecha">Fecha</Label>
              <Input
                id="r-fecha"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="r-hora">Hora (opcional)</Label>
              <Input
                id="r-hora"
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit">Guardar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
