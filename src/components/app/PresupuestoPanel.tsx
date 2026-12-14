import { useMemo } from "react";
import { toast } from "sonner";
import { Copy, FileDown, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  buildPresupuestoItemsFromCalc,
  calcPresupuesto,
  type AlcancePresupuesto,
  type CalcSettings,
  type PresupuestoConfig,
  type PresupuestoItem,
  type PresupuestoResumen,
  type TaskResult,
  type Totales,
} from "@/lib/computo/calc";
import { fmtMoney, fmtNum } from "@/lib/format";
import { newId } from "@/lib/obras-store";
import { cn } from "@/lib/utils";

interface Props {
  results: TaskResult[];
  settings: CalcSettings;
  tot: Totales;
  superficie: number;
  config: PresupuestoConfig;
  resumen: PresupuestoResumen;
  onChange: (next: PresupuestoConfig) => void;
  onDescargarPdf: () => void;
}

const num = (v: string) => {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

export function PresupuestoPanel({
  results,
  settings,
  tot,
  superficie,
  config,
  resumen,
  onChange,
  onDescargarPdf,
}: Props) {
  const esCompleto = config.alcance === "completo";

  const copiarDeCalculadora = () => {
    if (results.length === 0) {
      toast.error("Todavía no hay tareas cargadas en la calculadora para copiar.");
      return;
    }
    const items = buildPresupuestoItemsFromCalc(results, settings);
    onChange({
      ...config,
      items,
      costoSueltas: tot.costoSueltas,
      copiadoEn: new Date().toISOString(),
    });
    toast.success(`Se copiaron ${items.length} tarea${items.length > 1 ? "s" : ""} precargadas de la calculadora.`);
  };

  const calcSignature = useMemo(
    () => `${results.length}|${Math.round(tot.costoMateriales)}|${Math.round(tot.costoManoObra)}|${Math.round(tot.costoSueltas)}`,
    [results.length, tot.costoMateriales, tot.costoManoObra, tot.costoSueltas],
  );

  const syncedSignature = useMemo(() => {
    const mat = config.items.reduce((s, i) => s + i.costoMateriales, 0);
    const mo = config.items.reduce((s, i) => s + i.costoManoObra, 0);
    return `${config.items.length}|${Math.round(mat)}|${Math.round(mo)}|${Math.round(config.costoSueltas)}`;
  }, [config.items, config.costoSueltas]);

  const desfasado = config.items.length > 0 && results.length > 0 && calcSignature !== syncedSignature;

  const patchItem = (id: string, patch: Partial<PresupuestoItem>) => {
    onChange({
      ...config,
      items: config.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    });
  };

  const addItemManual = () => {
    onChange({
      ...config,
      items: [
        ...config.items,
        {
          id: newId(),
          descripcion: "",
          unidad: "gl",
          cantidad: 1,
          horasOficial: 0,
          horasAyudante: 0,
          costoMateriales: 0,
          costoManoObra: 0,
          incluido: true,
        },
      ],
    });
  };

  const delItem = (id: string) => {
    onChange({
      ...config,
      items: config.items.filter((it) => it.id !== id),
    });
  };

  const setAlcance = (alcance: AlcancePresupuesto) => onChange({ ...config, alcance });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold">Presupuesto comercial (opcional · Chandías Cap. 20.1)</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Módulo aparte para cotizar al cliente sin alterar el cómputo técnico ni el pedido de corralón. Elegí si presupuestás trabajo completo o solo mano de obra.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={copiarDeCalculadora} variant={config.items.length === 0 || desfasado ? "default" : "outline"}>
            <Copy className="h-4 w-4" /> Copiar datos de la calculadora
          </Button>
          {config.items.length > 0 && (
            <Button variant="outline" onClick={onDescargarPdf}>
              <FileDown className="h-4 w-4" /> PDF con presupuesto
            </Button>
          )}
        </div>
      </div>

      {desfasado && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
          <span>Las tareas o precios de la calculadora cambiaron desde la última copia.</span>
          <Button size="sm" variant="outline" onClick={copiarDeCalculadora}>
            Actualizar desde calculadora
          </Button>
        </div>
      )}

      <div className="rounded-xl border bg-card p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold">Modalidad de presupuesto</div>
            <p className="text-xs text-muted-foreground">
              Podés cotizar llave en mano (materiales + mano de obra) o solo ejecución de mano de obra.
            </p>
          </div>
          <div className="inline-flex rounded-lg border bg-muted/50 p-1 text-xs">
            <button
              type="button"
              onClick={() => setAlcance("completo")}
              className={cn(
                "rounded-md px-3 py-1.5 font-medium transition-colors",
                esCompleto ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              Trabajo completo (Materiales + MO)
            </button>
            <button
              type="button"
              onClick={() => setAlcance("solo_mano_obra")}
              className={cn(
                "rounded-md px-3 py-1.5 font-medium transition-colors",
                !esCompleto ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              Solo Mano de obra
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          <div className="rounded-xl border bg-card shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
              <div>
                <h3 className="text-sm font-bold">Detalle de tareas a presupuestar</h3>
                <p className="text-xs text-muted-foreground">
                  Destildá tareas que no entren en esta cotización o ajustá sus montos manualmente.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={addItemManual}>
                <Plus className="h-4 w-4" /> Agregar ítem
              </Button>
            </div>

            {config.items.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                Todavía no copiaste tareas. Tocá <b className="text-foreground">“Copiar datos de la calculadora”</b> arriba para precargar todas las tareas, cantidades y costos automáticamente.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[660px] text-xs">
                  <thead className="bg-muted text-left text-muted-foreground">
                    <tr>
                      <th className="w-8 px-3 py-2" />
                      <th className="px-2 py-2">Tarea</th>
                      <th className="px-2 py-2 text-right">Cant.</th>
                      {esCompleto && <th className="px-2 py-2 text-right">Materiales ($)</th>}
                      <th className="px-2 py-2 text-right">Mano de obra ($)</th>
                      <th className="px-2 py-2 text-right">Subtotal directo</th>
                      <th className="px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y tabular">
                    {config.items.map((it) => {
                      const sub = (esCompleto ? it.costoMateriales : 0) + it.costoManoObra;
                      return (
                        <tr key={it.id} className={cn(!it.incluido && "opacity-45")}>
                          <td className="px-3 py-2">
                            <Checkbox
                              checked={it.incluido}
                              onCheckedChange={(v) => patchItem(it.id, { incluido: v === true })}
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <Input
                              className="h-8 text-xs"
                              value={it.descripcion}
                              placeholder="Descripción de la tarea"
                              onChange={(e) => patchItem(it.id, { descripcion: e.target.value })}
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right whitespace-nowrap text-muted-foreground">
                            {fmtNum(it.cantidad, 2)} {it.unidad}
                          </td>
                          {esCompleto && (
                            <td className="px-2 py-1.5 text-right">
                              <Input
                                type="number"
                                min="0"
                                inputMode="decimal"
                                className="ml-auto h-8 w-28 text-right text-xs"
                                value={it.costoMateriales || ""}
                                placeholder="0"
                                onChange={(e) => patchItem(it.id, { costoMateriales: num(e.target.value) })}
                              />
                            </td>
                          )}
                          <td className="px-2 py-1.5 text-right">
                            <Input
                              type="number"
                              min="0"
                              inputMode="decimal"
                              className="ml-auto h-8 w-28 text-right text-xs"
                              value={it.costoManoObra || ""}
                              placeholder="0"
                              onChange={(e) => patchItem(it.id, { costoManoObra: num(e.target.value) })}
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right font-semibold">{fmtMoney(sub)}</td>
                          <td className="px-2 py-1.5 text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              aria-label="Quitar ítem"
                              onClick={() => delItem(it.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-xl border bg-card p-4 shadow-card">
            <h3 className="text-sm font-bold">Parámetros del precio final (Chandías Cap. 20.1, págs. 333–353)</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Beneficio, eventualidad, imprevistos y seguridad se aplican sobre el costo directo + gastos generales.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {esCompleto && (
                <PctField
                  label="Líneas sueltas ($)"
                  value={config.costoSueltas}
                  onChange={(v) => onChange({ ...config, costoSueltas: v })}
                />
              )}
              <PctField label="Cargas sociales MO (%)" value={config.cargasSocialesPct} onChange={(v) => onChange({ ...config, cargasSocialesPct: v })} />
              <PctField label="Gastos generales (%)" value={config.gastosGeneralesPct} onChange={(v) => onChange({ ...config, gastosGeneralesPct: v })} />
              <PctField label="Beneficio (%)" value={config.beneficioPct} onChange={(v) => onChange({ ...config, beneficioPct: v })} />
              <PctField label="Eventualidad (%)" value={config.eventualidadPct} onChange={(v) => onChange({ ...config, eventualidadPct: v })} />
              <PctField label="Imprevistos (%)" value={config.imprevistosPct} onChange={(v) => onChange({ ...config, imprevistosPct: v })} />
              <PctField label="Seg. e Higiene (%)" value={config.seguridadHigienePct} onChange={(v) => onChange({ ...config, seguridadHigienePct: v })} />
              <PctField label="Ingresos Brutos (%)" value={config.iibbPct} onChange={(v) => onChange({ ...config, iibbPct: v })} />
              <div className="grid gap-1">
                <Label className="text-xs">IVA</Label>
                <Select
                  value={String(config.ivaPct)}
                  onValueChange={(v) => onChange({ ...config, ivaPct: Number(v) as 0 | 10.5 | 21 })}
                >
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Sin IVA (0%)</SelectItem>
                    <SelectItem value="10.5">Vivienda (10,5%)</SelectItem>
                    <SelectItem value="21">General (21%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        <div className="h-fit space-y-2 rounded-xl border bg-secondary p-5 text-secondary-foreground shadow-card">
          <h3 className="font-display text-xl font-bold">Cierre del presupuesto</h3>
          <div className="text-xs opacity-75">
            {esCompleto ? "Trabajo completo (Materiales + MO)" : "Solo Mano de obra"}
          </div>
          <div className="space-y-1.5 pt-1 text-sm tabular">
            {esCompleto && <Line label="Materiales + extras (A)" val={fmtMoney(resumen.materialesBase)} />}
            <Line label="Mano de obra base (B)" val={fmtMoney(resumen.manoObraBase)} />
            {resumen.cargasSociales > 0 && <Line label="Cargas sociales MO" val={fmtMoney(resumen.cargasSociales)} />}
            <Line label="Costo directo (A + B)" val={fmtMoney(resumen.costoDirecto)} bold />
            <Line label={`Gastos generales (${config.gastosGeneralesPct}%)`} val={fmtMoney(resumen.gastosGenerales)} />
            <Line label={`Beneficio (${config.beneficioPct}%)`} val={fmtMoney(resumen.beneficio)} />
            {resumen.eventualidad > 0 && <Line label={`Eventualidad (${config.eventualidadPct}%)`} val={fmtMoney(resumen.eventualidad)} />}
            {resumen.imprevistos > 0 && <Line label={`Imprevistos (${config.imprevistosPct}%)`} val={fmtMoney(resumen.imprevistos)} />}
            {resumen.seguridadHigiene > 0 && <Line label={`Seguridad e Higiene (${config.seguridadHigienePct}%)`} val={fmtMoney(resumen.seguridadHigiene)} />}
            {resumen.iibb > 0 && <Line label={`IIBB (${config.iibbPct}%)`} val={fmtMoney(resumen.iibb)} />}
            {resumen.iva > 0 && <Line label={`IVA (${config.ivaPct}%)`} val={fmtMoney(resumen.iva)} />}
          </div>
          <div className="hatch my-2 h-1 rounded-full" />
          <div className="flex justify-between font-display text-2xl font-bold tabular">
            <span>Precio final</span>
            <span>{fmtMoney(resumen.precioFinal)}</span>
          </div>
          <div className="flex justify-between text-xs opacity-80 tabular">
            <span>Coeficiente de pase K</span>
            <span>× {fmtNum(resumen.coeficienteK, 3)}</span>
          </div>
          {superficie > 0 && resumen.precioPorM2 > 0 && (
            <div className="flex justify-between text-xs opacity-80 tabular">
              <span>Referencia por m² ({fmtNum(superficie)} m²)</span>
              <span>{fmtMoney(resumen.precioPorM2)} / m²</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PctField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="grid gap-1">
      <Label className="text-xs">{label}</Label>
      <Input
        type="number"
        min="0"
        step="0.5"
        inputMode="decimal"
        className="h-9 text-right text-xs tabular"
        value={value || ""}
        placeholder="0"
        onChange={(e) => onChange(num(e.target.value))}
      />
    </div>
  );
}

function Line({ label, val, bold }: { label: string; val: string; bold?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-2", bold && "border-t border-b py-1 font-semibold")}>
      <span className={bold ? "" : "opacity-75"}>{label}</span>
      <span>{val}</span>
    </div>
  );
}
