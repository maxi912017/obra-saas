import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { addNota } from "@/lib/obras-store";

/** Nota de una línea, sin salir de la tarjeta de obra. */
export function NotaRapida({ obraId, trigger }: { obraId: string; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [texto, setTexto] = useState("");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-3">
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const nota = texto.trim();
            if (!nota) {
              toast.error("Escribí algo para guardar la nota.");
              return;
            }
            addNota(obraId, nota);
            toast.success("Nota agregada a la obra.");
            setTexto("");
            setOpen(false);
          }}
        >
          <Textarea
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Llegó la cal, el yesero arranca el lunes…"
            rows={3}
          />
          <Button type="submit" size="sm">
            Guardar nota
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
