import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtNum } from "@/lib/format";
import { newId } from "@/lib/obras-store";
import { cn } from "@/lib/utils";

interface Tramo {
  id: string;
  nombre: string;
  largo: number;
  ancho: number;
  alto: number;
  puertas: number;
}

interface DimState {
  modoMl: "tramos" | "ambiente";
  tramos: Tramo[];
  descPuertas: number;
  descVentanas: number;
  descLibreM2: number;
}

interface Props {
  obraId: string;
  taskId: string;
  unidad: "m²" | "m³" | "ml";
  conAberturas?: boolean;
  onApplyTotal: (total: number) => void;
}

const num = (v: string) => {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

function defaultState(unidad: "m²" | "m³" | "ml"): DimState {
  return {
    modoMl: "tramos",
    tramos: [{ id: newId(), nombre: "Tramo 1", largo: 0, ancho: unidad === "ml" ? 1 : 0, alto: 0, puertas: 0 }],
    descPuertas: 0,
    descVentanas: 0,
    descLibreM2: 0,
  };
}

function loadState(obraId: string, taskId: string, unidad: "m²" | "m³" | "ml"): DimState {
  if (typeof window === "undefined") return defaultState(unidad);
  try {
    const raw = localStorage.getItem(`ar_dim_${obraId}_${taskId}`);
    if (!raw) return defaultState(unidad);
    const p = JSON.parse(raw);
    return { ...defaultState(unidad), ...p, tramos: Array.isArray(p?.tramos) && p.tramos.length ? p.tramos : defaultState(unidad).tramos };
  } catch {
    return defaultState(unidad);
  }
}

export function calcDimTotal(st: DimState, unidad: "m²" | "m³" | "ml", conAberturas?: boolean): number {
  let bruto = 0;
  for (const t of st.tramos) {
    if (unidad === "m²") {
      bruto += t.largo * t.ancho;
    } else if (unidad === "m³") {
      bruto += t.largo * t.ancho * t.alto;
    } else if (st.modoMl === "ambiente") {
      const perim = t.largo > 0 && t.ancho > 0 ? 2 * (t.largo + t.ancho) : 0;
      bruto += Math.max(0, perim - t.puertas * 0.8);
    } else {
      bruto += t.largo * (t.ancho > 0 ? t.ancho : 1);
    }
  }
  const descuento =
    unidad === "m²" && conAberturas
      ? st.descPuertas * 1.6 + st.descVentanas * 1.65 + st.descLibreM2
      : 0;
  return r2(Math.max(0, bruto - descuento));
}

export function MiniCalcDimensional({ obraId, taskId, unidad, conAberturas, onApplyTotal }: Props) {
  const [state, setState] = useState<DimState>(() => loadState(obraId, taskId, unidad));

  useEffect(() => {
    setState(loadState(obraId, taskId, unidad));
  }, [obraId, taskId, unidad]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(`ar_dim_${obraId}_${taskId}`, JSON.stringify(state));
    } catch {
      /* cuota local */
    }
  }, [obraId, taskId, state]);

  const total = useMemo(() => calcDimTotal(state, unidad, conAberturas), [state, unidad, conAberturas]);

  const updateAndSync = (updater: (prev: DimState) => DimState) => {
    setState((prev) => {
      const next = updater(prev);
      onApplyTotal(calcDimTotal(next, unidad, conAberturas));
      return next;
    });
  };

  const addTramo = () => {
    updateAndSync((prev) => ({
      ...prev,
      tramos: [
        ...prev.tramos,
        {
          id: newId(),
          nombre: `Tramo ${prev.tramos.length + 1}`,
          largo: 0,
          ancho: unidad === "ml" && prev.modoMl === "tramos" ? 1 : 0,
          alto: 0,
          puertas: 0,
        },
      ],
    }));
  };

  const patchTramo = (id: string, patch: Partial<Tramo>) => {
    updateAndSync((prev) => ({
      ...prev,
      tramos: prev.tramos.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  };

  const delTramo = (id: string) => {
    updateAndSync((prev) => ({
      ...prev,
      tramos: prev.tramos.filter((t) => t.id !== id),
    }));
  };

  return (
    <div className="mt-2.5 space-y-2.5 rounded-lg border bg-background/90 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-foreground">Calculadora dimensional ({unidad})</span>
          {unidad === "ml" && (
            <div className="inline-flex rounded border bg-muted/60 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => updateAndSync((p) => ({ ...p, modoMl: "tramos" }))}
                className={cn(
                  "rounded px-2 py-0.5 font-medium",
                  state.modoMl === "tramos" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
                )}
              >
                Tramos lineales
              </button>
              <button
                type="button"
                onClick={() => updateAndSync((p) => ({ ...p, modoMl: "ambiente" }))}
                className={cn(
                  "rounded px-2 py-0.5 font-medium",
                  state.modoMl === "ambiente" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
                )}
              >
                Perímetro ambiente
              </button>
            </div>
          )}
        </div>
        <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={addTramo}>
          <Plus className="h-3.5 w-3.5" /> Sumar tramo
        </Button>
      </div>

      <div className="space-y-1.5">
        {state.tramos.map((t) => {
          const sub =
            unidad === "m²"
              ? t.largo * t.ancho
              : unidad === "m³"
                ? t.largo * t.ancho * t.alto
                : state.modoMl === "ambiente"
                  ? Math.max(0, (t.largo > 0 && t.ancho > 0 ? 2 * (t.largo + t.ancho) : 0) - t.puertas * 0.8)
                  : t.largo * (t.ancho > 0 ? t.ancho : 1);
          return (
            <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_repeat(3,4.5rem)_auto_auto] items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_5.5rem_5rem_auto]">
              <Input
                aria-label="Nombre del tramo"
                className="h-8 text-xs"
                value={t.nombre}
                onChange={(e) => patchTramo(t.id, { nombre: e.target.value })}
              />
              <Input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="Largo (m)"
                title="Largo en metros"
                className="h-8 text-right text-xs tabular"
                value={t.largo || ""}
                onChange={(e) => patchTramo(t.id, { largo: num(e.target.value) })}
              />
              {unidad === "ml" && state.modoMl === "tramos" ? (
                <Input
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  placeholder="Cant."
                  title="Cantidad de tramos iguales"
                  className="h-8 text-right text-xs tabular"
                  value={t.ancho || ""}
                  onChange={(e) => patchTramo(t.id, { ancho: num(e.target.value) })}
                />
              ) : (
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder={unidad === "m²" ? "Ancho/Alto" : "Ancho (m)"}
                  title="Ancho o alto en metros"
                  className="h-8 text-right text-xs tabular"
                  value={t.ancho || ""}
                  onChange={(e) => patchTramo(t.id, { ancho: num(e.target.value) })}
                />
              )}
              {unidad === "m³" ? (
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="Prof. (m)"
                  title="Profundidad o altura en metros"
                  className="h-8 text-right text-xs tabular"
                  value={t.alto || ""}
                  onChange={(e) => patchTramo(t.id, { alto: num(e.target.value) })}
                />
              ) : unidad === "ml" && state.modoMl === "ambiente" ? (
                <Input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  placeholder="Puertas"
                  title="Puertas a descontar (0,80 m c/u)"
                  className="h-8 text-right text-xs tabular"
                  value={t.puertas || ""}
                  onChange={(e) => patchTramo(t.id, { puertas: num(e.target.value) })}
                />
              ) : (
                <span />
              )}
              <span className="text-right font-semibold tabular text-muted-foreground">
                {fmtNum(sub, 2)} {unidad}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                disabled={state.tramos.length <= 1}
                onClick={() => delTramo(t.id)}
                aria-label="Quitar tramo"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          );
        })}
      </div>

      {unidad === "m²" && conAberturas && (
        <div className="flex flex-wrap items-center gap-2 border-t pt-2">
          <span className="text-muted-foreground">Descontar aberturas:</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-[11px]"
            onClick={() => updateAndSync((p) => ({ ...p, descPuertas: p.descPuertas + 1 }))}
          >
            + Puerta 0,80×2,00 ({state.descPuertas})
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-[11px]"
            onClick={() => updateAndSync((p) => ({ ...p, descVentanas: p.descVentanas + 1 }))}
          >
            + Ventana 1,50×1,10 ({state.descVentanas})
          </Button>
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-muted-foreground">Otro (m²):</span>
            <Input
              type="number"
              min="0"
              step="0.1"
              inputMode="decimal"
              className="h-7 w-16 text-right text-[11px] tabular"
              value={state.descLibreM2 || ""}
              placeholder="0"
              onChange={(e) => updateAndSync((p) => ({ ...p, descLibreM2: num(e.target.value) }))}
            />
          </div>
          {(state.descPuertas > 0 || state.descVentanas > 0 || state.descLibreM2 > 0) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={() => updateAndSync((p) => ({ ...p, descPuertas: 0, descVentanas: 0, descLibreM2: 0 }))}
            >
              Limpiar desc.
            </Button>
          )}
        </div>
      )}

      <div className="flex items-center justify-between border-t pt-1.5 text-xs">
        <span className="text-muted-foreground">Se carga automáticamente en la tarea (podés editar el campo directo si preferís).</span>
        <span className="font-bold tabular text-foreground">
          Total: {fmtNum(total, 2)} {unidad}
        </span>
      </div>
    </div>
  );
}
