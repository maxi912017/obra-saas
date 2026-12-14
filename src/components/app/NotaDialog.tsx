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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { addNota } from "@/lib/obras-store";

/** Apunte fechado de la línea de tiempo: visita, llamada o imprevisto. */
export function NotaDialog({ obraId, trigger }: { obraId: string; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [texto, setTexto] = useState("");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Nota rápida</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!texto.trim()) {
              toast.error("La nota quedó vacía.");
              return;
            }
            addNota(obraId, texto);
            toast.success("Nota agregada a la obra.");
            setTexto("");
            setOpen(false);
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="n-texto">¿Qué pasó?</Label>
            <Textarea
              id="n-texto"
              rows={4}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Falta encofrar la losa del segundo piso; el yesero arranca el lunes."
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button type="submit">Guardar nota</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
