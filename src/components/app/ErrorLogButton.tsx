import { useState } from "react";
import { toast } from "sonner";
import { Bug, Copy, MessageCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCloudStatus } from "@/lib/cloud-sync";
import { buildWhatsAppErrorUrl, clearErrorLog, useErrorLog } from "@/lib/error-log";

export function ErrorLogButton({
  compact = false,
  sidebar = false,
}: {
  compact?: boolean;
  sidebar?: boolean;
}) {
  const logs = useErrorLog();
  const cloud = useCloudStatus();
  const [open, setOpen] = useState(false);
  const [nota, setNota] = useState("");

  const enviarWhatsApp = () => {
    const url = buildWhatsAppErrorUrl({
      userEmail: cloud.user?.email ?? null,
      notaUsuario: nota,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const copiar = async () => {
    try {
      const url = buildWhatsAppErrorUrl({
        userEmail: cloud.user?.email ?? null,
        notaUsuario: nota,
      });
      const text = decodeURIComponent(url.split("?text=")[1] ?? "");
      await navigator.clipboard.writeText(text);
      toast.success("Log copiado al portapapeles.");
    } catch {
      toast.error("No se pudo copiar el log.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {sidebar ? (
          <button
            type="button"
            className={
              compact
                ? "relative grid h-7 w-7 place-items-center rounded-md text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-primary"
                : "relative inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-sidebar-border bg-sidebar-accent/40 px-2 py-1.5 text-[10px] font-semibold text-sidebar-foreground/90 transition-colors hover:border-sidebar-primary/50 hover:text-sidebar-primary"
            }
            title="Registro de errores y soporte por WhatsApp"
          >
            <Bug className="h-3 w-3" />
            {!compact && <span>Log / Reportar error</span>}
            {logs.length > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                {logs.length > 9 ? "9+" : logs.length}
              </span>
            )}
          </button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size={compact ? "icon" : "sm"}
            className={
              compact
                ? "relative h-8 w-8"
                : "relative h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
            }
            title="Registro de errores y soporte por WhatsApp"
          >
            <Bug className="h-3.5 w-3.5" />
            {!compact && <span className="hidden sm:inline">Log</span>}
            {logs.length > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                {logs.length > 9 ? "9+" : logs.length}
              </span>
            )}
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-h-[88vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registro automático de errores</DialogTitle>
          <DialogDescription>
            Si la app falla al guardar, subir fotos o sincronizar, podés enviar este detalle por
            WhatsApp al +54 9 2664 484918.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border bg-muted/30 p-3">
            {logs.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No hay errores registrados automáticamente en este dispositivo.
              </p>
            ) : (
              logs.map((entry) => (
                <div key={entry.id} className="rounded-md border bg-background p-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                    <span className="font-semibold uppercase text-primary">{entry.origen}</span>
                    <span>
                      {new Date(entry.at).toLocaleString("es-AR", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}{" "}
                      · {entry.ruta || "/"}
                    </span>
                  </div>
                  <p className="mt-1 break-words font-medium text-foreground">{entry.mensaje}</p>
                </div>
              ))
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="log-nota">Comentario opcional (qué estabas haciendo)</Label>
            <Textarea
              id="log-nota"
              rows={2}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Ej: estaba cargando un pago de mano de obra en la obra..."
            />
          </div>
        </div>

        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={logs.length === 0}
              onClick={() => {
                clearErrorLog();
                toast.success("Historial de errores limpio.");
              }}
            >
              <Trash2 className="h-3.5 w-3.5" /> Limpiar
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => void copiar()}>
              <Copy className="h-3.5 w-3.5" /> Copiar
            </Button>
          </div>
          <Button type="button" size="sm" onClick={enviarWhatsApp}>
            <MessageCircle className="h-4 w-4" /> Enviar por WhatsApp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
