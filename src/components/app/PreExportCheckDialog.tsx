import { Link } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, FileDown, MessageCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PresupuestoConfig, PresupuestoItem } from "@/lib/computo/calc";
import type { EmpresaProfile } from "@/lib/empresa-profile";
import type { Obra } from "@/lib/obras-store";

export type PreExportModo = "pdf" | "whatsapp_corralon" | "whatsapp_presupuesto";

export interface PreExportAudit {
  nombreGenerico: boolean;
  itemsSinMo: PresupuestoItem[];
  itemsSinMat: PresupuestoItem[];
  empresaIncompleta: boolean;
  tieneProblemas: boolean;
}

export function auditarDatosPreEnvio({
  modo,
  obraNombre,
  presupuestoConfig,
  incluyePresupuestoEnPdf,
  empresaNombre,
}: {
  modo: PreExportModo;
  obraNombre: string;
  presupuestoConfig: PresupuestoConfig;
  incluyePresupuestoEnPdf?: boolean;
  empresaNombre?: string;
}): PreExportAudit {
  const nombre = (obraNombre || "").trim();
  const nombreGenerico =
    !nombre || nombre.toLowerCase() === "cómputo sin guardar" || nombre.toLowerCase() === "computo sin guardar";

  const evaluaPrecios =
    modo === "whatsapp_presupuesto" || (modo === "pdf" && Boolean(incluyePresupuestoEnPdf));

  const activos = presupuestoConfig.items.filter((i) => i.incluido);
  const itemsSinMo = evaluaPrecios ? activos.filter((i) => i.costoManoObra <= 0) : [];
  const itemsSinMat =
    evaluaPrecios && presupuestoConfig.alcance === "completo"
      ? activos.filter((i) => i.costoMateriales <= 0)
      : [];

  const emp = (empresaNombre || "").trim();
  const empresaIncompleta =
    modo === "pdf" && (!emp || emp.toLowerCase() === "mi constructora");

  return {
    nombreGenerico,
    itemsSinMo,
    itemsSinMat,
    empresaIncompleta,
    tieneProblemas:
      nombreGenerico || itemsSinMo.length > 0 || itemsSinMat.length > 0 || empresaIncompleta,
  };
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modo: PreExportModo;
  obra: Obra;
  presupuestoConfig: PresupuestoConfig;
  incluyePresupuestoEnPdf?: boolean;
  empresa: EmpresaProfile;
  onActualizarObraNombre: (nombre: string) => void;
  onPatchPresupuestoItem: (id: string, patch: Partial<PresupuestoItem>) => void;
  onCompletarPreciosEstimados: () => void;
  onConfirmar: () => void;
}

const num = (v: string) => {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

export function PreExportCheckDialog({
  open,
  onOpenChange,
  modo,
  obra,
  presupuestoConfig,
  incluyePresupuestoEnPdf = false,
  empresa,
  onActualizarObraNombre,
  onPatchPresupuestoItem,
  onCompletarPreciosEstimados,
  onConfirmar,
}: Props) {
  const audit = auditarDatosPreEnvio({
    modo,
    obraNombre: obra.nombre,
    presupuestoConfig,
    incluyePresupuestoEnPdf,
    empresaNombre: empresa.nombreEmpresa,
  });

  const idsPendientes = new Set([
    ...audit.itemsSinMo.map((i) => i.id),
    ...audit.itemsSinMat.map((i) => i.id),
  ]);
  const itemsPendientes = presupuestoConfig.items.filter((i) => idsPendientes.has(i.id));
  const esWhatsapp = modo !== "pdf";

  const titulo =
    modo === "pdf"
      ? "Control rápido antes de descargar PDF"
      : modo === "whatsapp_presupuesto"
        ? "Control rápido antes de enviar presupuesto"
        : "Control rápido antes de compartir lista";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-lg">
            {audit.tieneProblemas ? (
              <AlertTriangle className="h-5 w-5 text-amber-500" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-primary" />
            )}
            {titulo}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {audit.tieneProblemas
              ? "Detectamos algunos datos faltantes para que tu documento salga completo y prolijo. Podés completarlos ahora o continuar igual."
              : "Todo listo: los datos principales están completos."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1 text-xs">
          {audit.nombreGenerico && (
            <div className="space-y-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
              <Label htmlFor="pre-obra-nombre" className="text-xs font-semibold">
                Nombre de la obra o cliente
              </Label>
              <Input
                id="pre-obra-nombre"
                className="h-9 bg-background text-sm"
                placeholder="Ej. Casa Familia Pérez — Pared medianera"
                value={obra.nombre}
                onChange={(e) => onActualizarObraNombre(e.target.value)}
              />
            </div>
          )}

          {itemsPendientes.length > 0 && (
            <div className="space-y-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-foreground">
                  {itemsPendientes.length} ítem{itemsPendientes.length > 1 ? "s" : ""} con precios en $0
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 bg-background text-xs"
                  onClick={onCompletarPreciosEstimados}
                >
                  <Sparkles className="h-3.5 w-3.5 text-primary" /> Autocompletar con UOCRA
                </Button>
              </div>
              <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                {itemsPendientes.map((it) => (
                  <div
                    key={it.id}
                    className="space-y-1.5 rounded-md border bg-background p-2.5"
                  >
                    <p className="font-semibold leading-snug text-foreground">
                      {it.descripcion || "Ítem sin descripción"}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {presupuestoConfig.alcance === "completo" && (
                        <div className="grid gap-1">
                          <Label className="text-[11px] text-muted-foreground">Materiales ($)</Label>
                          <Input
                            type="number"
                            min="0"
                            inputMode="decimal"
                            className="h-8 text-right text-xs"
                            value={it.costoMateriales || ""}
                            placeholder="0"
                            onChange={(e) =>
                              onPatchPresupuestoItem(it.id, { costoMateriales: num(e.target.value) })
                            }
                          />
                        </div>
                      )}
                      <div className="grid gap-1">
                        <Label className="text-[11px] text-muted-foreground">Mano de obra ($)</Label>
                        <Input
                          type="number"
                          min="0"
                          inputMode="decimal"
                          className="h-8 text-right text-xs"
                          value={it.costoManoObra || ""}
                          placeholder="0"
                          onChange={(e) =>
                            onPatchPresupuestoItem(it.id, { costoManoObra: num(e.target.value) })
                          }
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {audit.empresaIncompleta && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 p-3">
              <span className="text-muted-foreground">
                Todavía no personalizaste el nombre de tu empresa/logo para el encabezado del PDF.
              </span>
              <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                <Link to="/configuracion">Configurar</Link>
              </Button>
            </div>
          )}
        </div>

        <DialogFooter className="flex-wrap gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          {itemsPendientes.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onConfirmar();
              }}
            >
              {esWhatsapp ? "Compartir igual" : "Exportar igual sin precios"}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onOpenChange(false);
              onConfirmar();
            }}
          >
            {esWhatsapp ? (
              <>
                <MessageCircle className="h-4 w-4" /> Enviar por WhatsApp
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4" /> Descargar PDF ahora
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
