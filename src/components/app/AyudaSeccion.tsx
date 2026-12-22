import { useState } from "react";
import { HelpCircle, Lightbulb, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GUIAS_SECCION, type SeccionAyudaKey } from "@/lib/ayuda-contenido";

interface AyudaSeccionProps {
  seccion: SeccionAyudaKey;
  compacto?: boolean;
}

export function AyudaSeccion({ seccion, compacto = false }: AyudaSeccionProps) {
  const [open, setOpen] = useState(false);
  const guia = GUIAS_SECCION[seccion];

  const abrirTour = () => {
    setOpen(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("app:open-tour"));
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size={compacto ? "icon" : "sm"}
        onClick={() => setOpen(true)}
        className={
          compacto
            ? "h-8 w-8 rounded-full text-muted-foreground hover:text-primary"
            : "h-8 gap-1 px-2 text-xs text-muted-foreground hover:text-primary"
        }
        title={`Ayuda rápida: ${guia.titulo}`}
        aria-label={`Ayuda de ${guia.titulo}`}
      >
        <HelpCircle className="h-4 w-4" />
        {!compacto && <span className="hidden sm:inline">Ayuda</span>}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-lg">
              <HelpCircle className="h-5 w-5 text-primary" />
              {guia.titulo}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              {guia.paraQueSirve}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-1">
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
                Cómo se usa en 3 pasos
              </p>
              <ol className="space-y-2 text-sm">
                {guia.pasos.map((paso, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                      {idx + 1}
                    </span>
                    <span className="text-xs leading-snug text-foreground">{paso}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p className="leading-snug text-foreground">
                <b>Tip de obra:</b> {guia.tip}
              </p>
            </div>
          </div>

          <DialogFooter className="flex-wrap gap-2 sm:justify-between">
            <Button type="button" variant="outline" size="sm" onClick={abrirTour}>
              <PlayCircle className="h-4 w-4" /> Ver tutorial rápido (3 pasos)
            </Button>
            <Button type="button" size="sm" onClick={() => setOpen(false)}>
              Entendido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
