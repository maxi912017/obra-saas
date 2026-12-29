import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { BellPlus, Banknote, Calculator, FileUp, MapPin, MessageCircle, Pencil, Ruler, StickyNote, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ObraDialog } from "./ObraDialog";
import { MovimientoDialog } from "./MovimientoDialog";
import { QuickNotaModal, QuickRecordatorioModal } from "./AccionesCampoObra";
import { canEditCloud, subirDocumentoObraNube, useCloudStatus } from "@/lib/cloud-sync";
import { ESTADOS, deleteObra, upsertObra, type Estado, type Obra } from "@/lib/obras-store";
import { fmtMoney, fmtNum } from "@/lib/format";
import { cn } from "@/lib/utils";

export const estadoBg: Record<Estado, string> = {
  cotizacion: "bg-status-cotizacion",
  aprobado: "bg-status-aprobado",
  acopio: "bg-status-acopio",
  estructura: "bg-status-estructura",
  revoques_techos: "bg-status-revoques",
  terminaciones: "bg-status-terminaciones",
  entregado: "bg-status-entregado",
};

const initials = (s: string) =>
  s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "—";

export function ObraCard({ obra }: { obra: Obra }) {
  const wa = obra.telefono.replace(/\D/g, "");
  const cloud = useCloudStatus();
  const puedeSubirDoc = cloud.configured && cloud.session && canEditCloud(cloud.profile);
  const docInputRef = useRef<HTMLInputElement>(null);
  const [subiendoDoc, setSubiendoDoc] = useState(false);
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border bg-card shadow-card transition-shadow hover:shadow-lg">
      <div className={cn("h-1.5 w-full", estadoBg[obra.estado])} />
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-display text-lg font-bold leading-tight"><Link to="/obras/$id" params={{ id: obra.id }} className="hover:underline">{obra.nombre}</Link></h3>
            <p className="truncate text-sm text-muted-foreground">{obra.cliente || "Sin cliente"}</p>
          </div>
          <div className="flex shrink-0 gap-0.5">
            <ObraDialog obra={obra} trigger={<Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Editar obra"><Pencil className="h-4 w-4" /></Button>} />
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 text-muted-foreground hover:text-destructive"
              aria-label="Eliminar obra"
              onClick={() => {
                if (confirm(`¿Eliminar la obra "${obra.nombre}"?`)) deleteObra(obra.id);
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={obra.estado} onValueChange={(v) => upsertObra({ ...obra, estado: v as Estado })}>
            <SelectTrigger className={cn("h-7 w-auto gap-1.5 rounded-full border-0 px-3 text-xs font-semibold text-primary-foreground", estadoBg[obra.estado])}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ESTADOS.map((e) => <SelectItem key={e.key} value={e.key}>{e.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div>
          <div className="mb-1.5 flex justify-between text-xs">
            <span className="text-muted-foreground">Avance</span>
            <span className="font-semibold tabular">{obra.progreso}%</span>
          </div>
          <Progress value={obra.progreso} className="h-2" />
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex min-w-0 items-center gap-1.5"><Ruler className="h-3.5 w-3.5 shrink-0 text-primary" /><span className="truncate tabular">{fmtNum(obra.superficie)} m²</span></div>
          <div className="min-w-0 truncate text-right font-semibold tabular">{obra.presupuesto > 0 ? fmtMoney(obra.presupuesto) : "Sin presupuesto"}</div>
          <div className="col-span-2 flex min-w-0 items-center gap-1.5 text-muted-foreground"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{obra.ubicacion || "Sin ubicación"}</span></div>
        </dl>

        <div className="mt-auto space-y-3 border-t pt-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground" title={`Capataz: ${obra.capataz || "sin asignar"}`}>
                {initials(obra.capataz)}
              </div>
              <span className="min-w-0 truncate text-xs text-muted-foreground">{obra.capataz || "Capataz sin asignar"}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {wa && (
                <Button asChild variant="ghost" size="icon" className="h-9 w-9 shrink-0" aria-label="WhatsApp al cliente" title="WhatsApp al cliente">
                  <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" /></a>
                </Button>
              )}
              <Button asChild size="sm" variant="secondary" className="h-9 shrink-0">
                <Link to="/calculadora" search={{ obra: obra.id }}>
                  <Calculator className="h-4 w-4" /> Cómputo
                </Link>
              </Button>
            </div>
          </div>

          <div className={cn("grid gap-1.5", puedeSubirDoc ? "grid-cols-4" : "grid-cols-3")}>
            <MovimientoDialog
              obraId={obra.id}
              trigger={
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto min-h-11 w-full flex-col gap-1 px-1.5 py-2 text-center text-[11px] font-medium leading-tight"
                  aria-label="Registrar pagos o cobros"
                  title="Registrar pagos o cobros"
                >
                  <Banknote className="h-4 w-4 shrink-0 text-primary" />
                  <span className="w-full truncate">Pagos</span>
                </Button>
              }
            />
            <QuickNotaModal
              defaultObraId={obra.id}
              trigger={
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto min-h-11 w-full flex-col gap-1 px-1.5 py-2 text-center text-[11px] font-medium leading-tight"
                  aria-label="Nota rápida por texto o voz"
                  title="Nota rápida por texto o voz"
                >
                  <StickyNote className="h-4 w-4 shrink-0 text-emerald-500" />
                  <span className="w-full truncate">Nota</span>
                </Button>
              }
            />
            <QuickRecordatorioModal
              defaultObraId={obra.id}
              trigger={
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto min-h-11 w-full flex-col gap-1 px-1.5 py-2 text-center text-[11px] font-medium leading-tight"
                  aria-label="Nuevo recordatorio o alarma"
                  title="Nuevo recordatorio o alarma"
                >
                  <BellPlus className="h-4 w-4 shrink-0 text-amber-500" />
                  <span className="w-full truncate">Alerta</span>
                </Button>
              }
            />
            {puedeSubirDoc && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto min-h-11 w-full flex-col gap-1 px-1.5 py-2 text-center text-[11px] font-medium leading-tight"
                  aria-label="Subir comprobante, recibo, pago, foto o plano"
                  title="Subir comprobante, recibo, pago, foto o plano"
                  disabled={subiendoDoc}
                  onClick={() => docInputRef.current?.click()}
                >
                  <FileUp className="h-4 w-4 shrink-0 text-sky-500" />
                  <span className="w-full truncate">{subiendoDoc ? "Subiendo…" : "Archivo"}</span>
                </Button>
                <input
                  ref={docInputRef}
                  type="file"
                  accept="application/pdf,image/*,.dwg,.dxf,.doc,.docx,.xls,.xlsx"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    setSubiendoDoc(true);
                    try {
                      await subirDocumentoObraNube({ blob: f, nombreArchivo: f.name, obraId: obra.id });
                      toast.success(`"${f.name}" cifrado y guardado en la obra.`);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "No se pudo subir el documento.");
                    } finally {
                      setSubiendoDoc(false);
                    }
                  }}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
