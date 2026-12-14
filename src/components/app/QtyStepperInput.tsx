import { useEffect, useRef } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface QtyStepperInputProps {
  value: number;
  unidad: string;
  ariaLabel: string;
  disabled?: boolean | undefined;
  title?: string | undefined;
  onChange: (next: number) => void;
}

const round2 = (n: number) => Math.max(0, Math.round(n * 100) / 100);

/**
 * Input numérico con flechas personalizadas:
 * - Clic corto: ±1 unidad
 * - Mantener presionado: salta de ±5 y luego ±10
 * - Permite escribir decimales libremente (ej. 12.5)
 */
export function QtyStepperInput({
  value,
  unidad,
  ariaLabel,
  disabled,
  title,
  onChange,
}: QtyStepperInputProps) {
  const valueRef = useRef(value);
  valueRef.current = value;

  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef(0);

  const stopHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (repeatTimerRef.current) {
      clearInterval(repeatTimerRef.current);
      repeatTimerRef.current = null;
    }
  };

  useEffect(() => stopHold, []);

  const stepBy = (delta: number) => {
    if (disabled) return;
    onChange(round2((valueRef.current || 0) + delta));
  };

  const startHold = (dir: 1 | -1) => {
    if (disabled) return;
    stopHold();
    // Clic inmediato: ±1
    stepBy(dir * 1);
    startedAtRef.current = Date.now();
    holdTimerRef.current = setTimeout(() => {
      repeatTimerRef.current = setInterval(() => {
        const heldMs = Date.now() - startedAtRef.current;
        const mag = heldMs > 1400 ? 10 : 5;
        stepBy(dir * mag);
      }, 120);
    }, 380);
  };

  return (
    <div className="relative flex w-32 items-center sm:w-36">
      <Input
        aria-label={ariaLabel}
        type="number"
        inputMode="decimal"
        min="0"
        step="1"
        disabled={disabled}
        title={title}
        className={cn(
          "pr-16 text-right tabular [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          disabled && "bg-muted/70",
        )}
        value={value || ""}
        placeholder="0"
        onChange={(e) => {
          const parsed = Number(e.target.value.replace(",", "."));
          onChange(Number.isFinite(parsed) && parsed > 0 ? parsed : 0);
        }}
      />
      <span className="pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
        {unidad}
      </span>
      <div className="absolute right-1 top-1/2 flex -translate-y-1/2 flex-col">
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label={`Aumentar ${ariaLabel}`}
          title="Clic: +1 · Mantener: +5 / +10"
          onPointerDown={(e) => {
            e.preventDefault();
            startHold(1);
          }}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          className="flex h-4 w-5 items-center justify-center rounded-t text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-30"
        >
          <ChevronUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label={`Disminuir ${ariaLabel}`}
          title="Clic: -1 · Mantener: -5 / -10"
          onPointerDown={(e) => {
            e.preventDefault();
            startHold(-1);
          }}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          className="flex h-4 w-5 items-center justify-center rounded-b text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-30"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
