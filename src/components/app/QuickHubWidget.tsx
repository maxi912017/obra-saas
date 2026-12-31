import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  BellPlus,
  Calculator,
  Camera,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  HardHat,
  Sparkles,
  StickyNote,
  Zap,
} from "lucide-react";
import {
  GestorRapidoDocumentosModal,
  QuickNotaModal,
  QuickRecordatorioModal,
} from "@/components/app/AccionesCampoObra";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Selector rápido "¿Qué querés hacer?" visible en Inicio (Desktop, PWA y Móvil)
 * para llegar en 1 toque a la tarea exacta sin buscar entre menús.
 */
export function QuickActionHubCard() {
  const [notaOpen, setNotaOpen] = useState(false);
  const [recOpen, setRecOpen] = useState(false);

  return (
    <section
      aria-label="Selector rápido de acciones"
      className="rounded-2xl border bg-card p-3.5 shadow-card sm:p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary/15 text-primary">
            <Zap className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold leading-tight sm:text-base">
              ¿Qué querés hacer ahora?
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Elegí una acción directa en 1 toque (funciona en celular, PWA y PC)
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setNotaOpen(true)}
          className="group flex flex-col items-start justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3 text-left transition-all hover:border-emerald-500/55 hover:bg-emerald-500/14 active:scale-[0.99]"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <StickyNote className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              En obra
            </span>
          </div>
          <div>
            <p className="text-xs font-bold text-foreground sm:text-sm">Nota o Alarma</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              Anotá o dictá por voz en una obra
            </p>
          </div>
        </button>

        <Link
          to="/calculadora"
          search={{ tab: "rapido" }}
          className="group flex flex-col items-start justify-between gap-2 rounded-xl border border-sky-500/25 bg-sky-500/8 p-3 text-left transition-all hover:border-sky-500/55 hover:bg-sky-500/14 active:scale-[0.99]"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Calculator className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
              2 medidas
            </span>
          </div>
          <div>
            <p className="text-xs font-bold text-foreground sm:text-sm">Cálculo rápido</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              Pared, platea, revoque o techo al instante
            </p>
          </div>
        </Link>

        <Link
          to="/calculadora"
          search={{ tab: "analitico" }}
          className="group flex flex-col items-start justify-between gap-2 rounded-xl border border-violet-500/25 bg-violet-500/8 p-3 text-left transition-all hover:border-violet-500/55 hover:bg-violet-500/14 active:scale-[0.99]"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-400">
              <ClipboardList className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-300">
              Completo
            </span>
          </div>
          <div>
            <p className="text-xs font-bold text-foreground sm:text-sm">Cómputo completo</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              Por rubros, locales, m² y corralón
            </p>
          </div>
        </Link>

        <Link
          to="/presupuestos"
          className="group flex flex-col items-start justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-left transition-all hover:border-amber-500/60 hover:bg-amber-500/16 active:scale-[0.99]"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
              + Cómputo auto
            </span>
          </div>
          <div>
            <p className="text-xs font-bold text-foreground sm:text-sm">Crear Presupuesto ($)</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              Presupuestá y computá materiales solo
            </p>
          </div>
        </Link>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-[11px] text-muted-foreground">
        <span>¿Necesitás agendar una alarma o abrir Voz e IA?</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-[11px] text-amber-600 dark:text-amber-400"
            onClick={() => setRecOpen(true)}
          >
            <BellPlus className="h-3.5 w-3.5" /> Recordatorio rápido
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-[11px] text-primary"
            onClick={() => window.dispatchEvent(new CustomEvent("app:open-assistant"))}
          >
            <Sparkles className="h-3.5 w-3.5" /> Dictar con Voz e IA
          </Button>
        </div>
      </div>

      <QuickNotaModal open={notaOpen} onOpenChange={setNotaOpen} />
      <QuickRecordatorioModal open={recOpen} onOpenChange={setRecOpen} />
    </section>
  );
}

/**
 * Botón compacto para el header (Desktop, PWA y Móvil) que abre el selector rápido
 * "¿Qué querés hacer?" desde cualquier ruta de la aplicación.
 */
export function QuickHubHeaderButton() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notaOpen, setNotaOpen] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const [docModal, setDocModal] = useState<{ open: boolean; modo: "planos" | "fotos" }>({
    open: false,
    modo: "fotos",
  });

  const go = (to: "/calculadora" | "/presupuestos" | "/obras", tab?: string) => {
    setOpen(false);
    if (to === "/calculadora" && tab) {
      void navigate({ to: "/calculadora", search: { tab } });
    } else {
      void navigate({ to });
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="default"
        size="sm"
        className="h-8 gap-1 px-2 text-xs sm:px-2.5"
        onClick={() => setOpen(true)}
        title="Elegir acción rápida (nota, cálculo, cómputo o presupuesto)"
      >
        <Zap className="h-3.5 w-3.5" />
        <span className="hidden md:inline">¿Qué hacer?</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Zap className="h-5 w-5 text-primary" /> ¿Qué querés hacer ahora?
            </DialogTitle>
            <DialogDescription className="text-xs">
              Acceso directo desde cualquier pantalla, en celular, PWA o computadora.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setNotaOpen(true);
              }}
              className="flex items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-left hover:bg-emerald-500/15"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                <StickyNote className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold">Nota rápida en obra</span>
                <span className="block text-[11px] text-muted-foreground">Texto o micrófono</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setRecOpen(true);
              }}
              className="flex items-center gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-left hover:bg-amber-500/15"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400">
                <BellPlus className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold">Recordatorio / Alarma</span>
                <span className="block text-[11px] text-muted-foreground">Visita, pago o pedido</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => go("/calculadora", "rapido")}
              className="flex items-center gap-3 rounded-xl border border-sky-500/25 bg-sky-500/10 p-3 text-left hover:bg-sky-500/15"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sky-500/20 text-sky-600 dark:text-sky-400">
                <Calculator className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold">Cálculo rápido materiales</span>
                <span className="block text-[11px] text-muted-foreground">2 medidas al instante</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => go("/calculadora", "analitico")}
              className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 p-3 text-left hover:bg-violet-500/15"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet-500/20 text-violet-600 dark:text-violet-400">
                <ClipboardList className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold">Cómputo completo</span>
                <span className="block text-[11px] text-muted-foreground">Rubros, locales y m²</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => go("/presupuestos")}
              className="flex items-center gap-3 rounded-xl border border-amber-500/35 bg-amber-500/12 p-3 text-left hover:bg-amber-500/20"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-500/25 text-amber-700 dark:text-amber-300">
                <FileSpreadsheet className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold">Solo Presupuesto ($)</span>
                <span className="block text-[11px] text-muted-foreground">Calcula materiales solo</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setDocModal({ open: true, modo: "fotos" });
              }}
              className="flex items-center gap-3 rounded-xl border bg-muted/40 p-3 text-left hover:bg-muted/70"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                <Camera className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold">Fotos o Planos</span>
                <span className="block text-[11px] text-muted-foreground">Subir o ver en la nube</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => go("/obras")}
              className="flex items-center gap-3 rounded-xl border bg-muted/40 p-3 text-left hover:bg-muted/70 sm:col-span-2"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
                <HardHat className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold">Ir a Mis Obras</span>
                <span className="block text-[11px] text-muted-foreground">
                  Ver avance, pagos, notas y documentos por obra
                </span>
              </span>
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <QuickNotaModal open={notaOpen} onOpenChange={setNotaOpen} />
      <QuickRecordatorioModal open={recOpen} onOpenChange={setRecOpen} />
      <GestorRapidoDocumentosModal
        open={docModal.open}
        onOpenChange={(next) => setDocModal((prev) => ({ ...prev, open: next }))}
        modo={docModal.modo}
      />
    </>
  );
}
