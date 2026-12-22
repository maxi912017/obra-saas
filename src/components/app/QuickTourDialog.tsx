import { useEffect, useState } from "react";
import { Calculator, ChevronLeft, ChevronRight, Mic, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const TOUR_KEY = "obrapro:tour_visto:v1";

const PASOS = [
  {
    icon: Mic,
    kicker: "Paso 1 de 3",
    titulo: "Dictá o calculá materiales en segundos",
    texto:
      "Tocá el botón Asistente (arriba o en la barra inferior del celu) para dictar medidas por audio o escribir qué vas a construir. La app calcula materiales redondeados para el corralón y proporciones de mezcla en baldes.",
  },
  {
    icon: Calculator,
    kicker: "Paso 2 de 3",
    titulo: "Armá presupuestos por ítems y ajustá precios",
    texto:
      "Podés grabar varios audios seguidos para sumar ítems a un presupuesto (paredes, revoques, contrapisos o ítems libres). Se precargan con referencia UOCRA y podés editar cada texto y precio en segundos.",
  },
  {
    icon: Send,
    kicker: "Paso 3 de 3",
    titulo: "Compartí por WhatsApp o PDF profesional",
    texto:
      "Antes de descargar o enviar, la app controla si falta el nombre de la obra o precios de mano de obra. Elegí mandar la lista de cantidades al corralón o el presupuesto final en PDF con tu logo.",
  },
] as const;

export function QuickTourDialog() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (!window.localStorage.getItem(TOUR_KEY)) {
        const t = window.setTimeout(() => setOpen(true), 600);
        return () => window.clearTimeout(t);
      }
    } catch {
      /* ignorar */
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOpenTour = () => {
      setStep(0);
      setOpen(true);
    };
    window.addEventListener("app:open-tour", onOpenTour);
    return () => window.removeEventListener("app:open-tour", onOpenTour);
  }, []);

  const cerrar = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(TOUR_KEY, "1");
    } catch {
      /* ignorar */
    }
  };

  const actual = PASOS[step]!;
  const Icon = actual.icon;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) cerrar();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-primary">
              {actual.kicker}
            </span>
            <div className="flex gap-1">
              {PASOS.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 w-6 rounded-full transition-colors ${
                    i <= step ? "bg-primary" : "bg-muted"
                  }`}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
              <Icon className="h-5 w-5" />
            </div>
            <DialogTitle className="font-display text-lg leading-snug">
              {actual.titulo}
            </DialogTitle>
          </div>
          <DialogDescription className="pt-2 text-sm leading-relaxed text-foreground/85">
            {actual.texto}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-2 flex-row items-center justify-between gap-2 sm:justify-between">
          <Button type="button" variant="ghost" size="sm" onClick={cerrar}>
            Saltar
          </Button>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                <ChevronLeft className="h-4 w-4" /> Anterior
              </Button>
            )}
            {step < PASOS.length - 1 ? (
              <Button type="button" size="sm" onClick={() => setStep((s) => s + 1)}>
                Siguiente <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button type="button" size="sm" onClick={cerrar}>
                Empezar a usar
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
