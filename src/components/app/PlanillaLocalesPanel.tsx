import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, LayoutGrid, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { calcPlanillaLocales, type Cantidades, type LocalItem } from "@/lib/computo/calc";
import { fmtNum } from "@/lib/format";
import { newId } from "@/lib/obras-store";

interface Props {
  obraId: string;
  onApplyPatch: (patch: Cantidades) => void;
}

type DestinoKey =
  | "contrapiso"
  | "carpeta_hidrofuga"
  | "piso_cer_int"
  | "zocalo_granitico"
  | "cielorraso_cal"
  | "grueso_int"
  | "fino_int"
  | "pintura_latex_int";

const DESTINOS: { key: DestinoKey; label: string; fuente: "superficie" | "zocalo" | "muros" }[] = [
  { key: "contrapiso", label: "Contrapiso H° pobre", fuente: "superficie" },
  { key: "carpeta_hidrofuga", label: "Carpeta hidrófuga", fuente: "superficie" },
  { key: "piso_cer_int", label: "Piso cerámico interior", fuente: "superficie" },
  { key: "zocalo_granitico", label: "Zócalos (ml)", fuente: "zocalo" },
  { key: "cielorraso_cal", label: "Cielorraso a la cal", fuente: "superficie" },
  { key: "grueso_int", label: "Revoque grueso interior", fuente: "muros" },
  { key: "fino_int", label: "Revoque fino interior", fuente: "muros" },
  { key: "pintura_latex_int", label: "Pintura látex interior", fuente: "muros" },
];

const DEFAULT_DESTINOS: Record<DestinoKey, boolean> = {
  contrapiso: true,
  carpeta_hidrofuga: true,
  piso_cer_int: true,
  zocalo_granitico: true,
  cielorraso_cal: true,
  grueso_int: true,
  fino_int: true,
  pintura_latex_int: true,
};

const num = (v: string) => {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

function loadLocales(obraId: string): LocalItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`ar_locales_${obraId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function PlanillaLocalesPanel({ obraId, onApplyPatch }: Props) {
  const [locales, setLocales] = useState<LocalItem[]>(() => loadLocales(obraId));
  const [destinos, setDestinos] = useState<Record<DestinoKey, boolean>>(DEFAULT_DESTINOS);

  useEffect(() => {
    setLocales(loadLocales(obraId));
  }, [obraId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(`ar_locales_${obraId}`, JSON.stringify(locales));
    } catch {
      /* cuota local */
    }
  }, [obraId, locales]);

  const resumen = useMemo(() => calcPlanillaLocales(locales), [locales]);

  const addLocal = () => {
    setLocales((prev) => [
      ...prev,
      { id: newId(), nombre: `Local ${prev.length + 1}`, largo: 0, ancho: 0, alto: 2.7, puertas: 1, ventanas: 1 },
    ]);
  };

  const patchLocal = (id: string, patch: Partial<LocalItem>) => {
    setLocales((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const delLocal = (id: string) => {
    setLocales((prev) => prev.filter((l) => l.id !== id));
  };

  const aplicar = () => {
    if (resumen.superficieTotal <= 0 && resumen.murosNetosTotal <= 0) {
      toast.error("Cargá largo, ancho y alto en al menos un local antes de aplicar.");
      return;
    }
    const patch: Cantidades = {};
    let aplicadas = 0;
    for (const d of DESTINOS) {
      if (!destinos[d.key]) continue;
      const val =
        d.fuente === "superficie"
          ? resumen.superficieTotal
          : d.fuente === "zocalo"
            ? resumen.perimetroZocaloTotal
            : resumen.murosNetosTotal;
      if (val > 0) {
        patch[d.key] = val;
        aplicadas++;
      }
    }
    if (aplicadas === 0) {
      toast.error("Seleccioná al menos una tarea destino.");
      return;
    }
    onApplyPatch(patch);
    toast.success(`Planilla aplicada a ${aplicadas} tarea${aplicadas > 1 ? "s" : ""} de la calculadora.`);
  };

  return (
    <Collapsible className="rounded-xl border bg-card p-4 shadow-card">
      <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 text-left">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <LayoutGrid className="h-4 w-4 text-primary" />
            <h2 className="text-base font-bold">Planilla de locales (Chandías Ap. III.a)</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            {locales.length > 0
              ? `${locales.length} local${locales.length > 1 ? "es" : ""} · ${fmtNum(resumen.superficieTotal)} m² piso · ${fmtNum(resumen.murosNetosTotal)} m² muros netos`
              : "Cargá ambientes (L × A × H y aberturas) para completar pisos, zócalos, revoques, cielorrasos y pintura de una sola vez."}
          </p>
        </div>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>

      <CollapsibleContent className="mt-3 space-y-3 border-t pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            Descuento estándar por abertura: puerta 1,60 m² (0,85 ml de zócalo) y ventana 1,80 m².
          </p>
          <Button variant="outline" size="sm" onClick={addLocal}>
            <Plus className="h-4 w-4" /> Agregar ambiente
          </Button>
        </div>

        {locales.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
            Todavía no hay ambientes cargados. Tocá “Agregar ambiente” para empezar (ej. Living, Cocina, Dormitorio, Baño).
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[720px] text-xs">
              <thead className="bg-muted text-left text-muted-foreground">
                <tr>
                  <th className="px-2.5 py-2">Ambiente</th>
                  <th className="px-2 py-2 text-right">Largo (m)</th>
                  <th className="px-2 py-2 text-right">Ancho (m)</th>
                  <th className="px-2 py-2 text-right">Alto (m)</th>
                  <th className="px-2 py-2 text-right">Puertas</th>
                  <th className="px-2 py-2 text-right">Ventanas</th>
                  <th className="px-2 py-2 text-right">Sup. (m²)</th>
                  <th className="px-2 py-2 text-right">Zócalo (ml)</th>
                  <th className="px-2 py-2 text-right">Muros (m²)</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y tabular">
                {locales.map((l, idx) => {
                  const calc = resumen.porLocal[idx];
                  return (
                    <tr key={l.id}>
                      <td className="px-2 py-1.5">
                        <Input
                          aria-label="Nombre del ambiente"
                          className="h-8 min-w-[120px] text-xs"
                          value={l.nombre}
                          onChange={(e) => patchLocal(l.id, { nombre: e.target.value })}
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input type="number" min="0" step="0.05" inputMode="decimal" className="ml-auto h-8 w-16 text-right text-xs" value={l.largo || ""} placeholder="0" onChange={(e) => patchLocal(l.id, { largo: num(e.target.value) })} />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input type="number" min="0" step="0.05" inputMode="decimal" className="ml-auto h-8 w-16 text-right text-xs" value={l.ancho || ""} placeholder="0" onChange={(e) => patchLocal(l.id, { ancho: num(e.target.value) })} />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input type="number" min="0" step="0.05" inputMode="decimal" className="ml-auto h-8 w-16 text-right text-xs" value={l.alto || ""} placeholder="2.7" onChange={(e) => patchLocal(l.id, { alto: num(e.target.value) })} />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input type="number" min="0" step="1" inputMode="numeric" className="ml-auto h-8 w-14 text-right text-xs" value={l.puertas || ""} placeholder="0" onChange={(e) => patchLocal(l.id, { puertas: num(e.target.value) })} />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input type="number" min="0" step="1" inputMode="numeric" className="ml-auto h-8 w-14 text-right text-xs" value={l.ventanas || ""} placeholder="0" onChange={(e) => patchLocal(l.id, { ventanas: num(e.target.value) })} />
                      </td>
                      <td className="px-2 py-1.5 text-right font-semibold">{fmtNum(calc?.superficie ?? 0, 2)}</td>
                      <td className="px-2 py-1.5 text-right">{fmtNum(calc?.perimetroZocalo ?? 0, 2)}</td>
                      <td className="px-2 py-1.5 text-right font-semibold">{fmtNum(calc?.murosNetos ?? 0, 2)}</td>
                      <td className="px-1.5 py-1.5 text-right">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" aria-label="Quitar ambiente" onClick={() => delLocal(l.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-2 bg-muted/50 font-semibold tabular">
                <tr>
                  <td className="px-2.5 py-2" colSpan={6}>Totales de locales</td>
                  <td className="px-2 py-2 text-right">{fmtNum(resumen.superficieTotal, 2)} m²</td>
                  <td className="px-2 py-2 text-right">{fmtNum(resumen.perimetroZocaloTotal, 2)} ml</td>
                  <td className="px-2 py-2 text-right">{fmtNum(resumen.murosNetosTotal, 2)} m²</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {locales.length > 0 && (
          <div className="space-y-2.5 rounded-lg border bg-muted/30 p-3">
            <div className="text-xs font-medium">Tareas a completar automáticamente:</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DESTINOS.map((d) => (
                <label key={d.key} className="flex cursor-pointer items-center gap-2 text-xs">
                  <Checkbox
                    checked={destinos[d.key]}
                    onCheckedChange={(v) => setDestinos((prev) => ({ ...prev, [d.key]: v === true }))}
                  />
                  <span>{d.label}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={aplicar}>
                Aplicar a tareas de la calculadora
              </Button>
            </div>
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
