import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
  BellPlus,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Compass,
  Mic,
  Plus,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCloudStatus } from "@/lib/cloud-sync";

const TOUR_PREFIX = "obrapro:tour_guiado:v2";

interface TourStep {
  id: string;
  kicker: string;
  titulo: string;
  queHacer: string;
  color: string;
  icon: typeof Compass;
  selectors?: string[];
}

const PASOS: TourStep[] = [
  {
    id: "bienvenida",
    kicker: "Guía rápida · 30 segundos",
    titulo: "¡Bienvenido a ObraPro! Usá la app en obra sin complicarte",
    queHacer:
      "Simplificamos todo para que puedas anotar cosas en la obra, agendar recordatorios y calcular materiales en segundos. Te mostramos dónde está cada botón con flechas de colores.",
    color: "#22c55e",
    icon: Compass,
  },
  {
    id: "acciones-obra",
    kicker: "Paso 1 de 5 · En la obra",
    titulo: "Cargá notas, recordatorios, fotos o planos en 1 toque",
    queHacer:
      "Si estás en plena obra, tocá Notas o Recordatorios: podés escribir o tocar el micrófono para dictar con la voz sin teclear. Con Fotos y Planos guardás imágenes cifradas al instante.",
    color: "#22c55e",
    icon: BellPlus,
    selectors: ['[data-tour="acciones-obra"]'],
  },
  {
    id: "carga-rapida",
    kicker: "Paso 2 de 5 · Carga rápida",
    titulo: "Botón rápido siempre a mano",
    queHacer:
      "En el celular tenés el botón (+) abajo al centro (y en PC «Nueva obra» arriba). Tocalo desde cualquier pantalla para anotar algo urgente, crear una alarma o abrir una obra nueva.",
    color: "#f59e0b",
    icon: Plus,
    selectors: ['[data-tour="quick-add-btn"]', '[data-tour="btn-nueva-obra"]'],
  },
  {
    id: "voz-ia",
    kicker: "Paso 3 de 5 · Voz e Inteligencia Artificial",
    titulo: "Hablale a la app para calcular o presupuestar",
    queHacer:
      "Tocá «Voz e IA», presioná Dictar por audio y decí por ejemplo: «Pared de 8 por 2,60 con ladrillo del 12». Podés grabar varios audios seguidos para armar un presupuesto completo.",
    color: "#38bdf8",
    icon: Mic,
    selectors: ['[data-tour="header-asistente"]'],
  },
  {
    id: "calculadora",
    kicker: "Paso 4 de 5 · Materiales y PDF",
    titulo: "Calculadora simple en 2 medidas",
    queHacer:
      "Elegí el dibujo de la tarea (pared, platea, revoque, techo), poné largo y alto, y mandá la lista al corralón por WhatsApp o descargá el presupuesto en PDF.",
    color: "#a855f7",
    icon: Calculator,
    selectors: ['[data-tour="nav-calculadora"]'],
  },
  {
    id: "kpis",
    kicker: "Paso 5 de 5 · Control de caja",
    titulo: "Tus obras y tu plata de un vistazo",
    queHacer:
      "Acá ves cuántas obras tenés activas, cuánto falta cobrar, cuánto falta pagar y tu saldo. Si estás mostrando la pantalla a un cliente, tocá el ojito arriba para ocultar los montos.",
    color: "#eab308",
    icon: Wallet,
    selectors: ['[data-tour="kpis-resumen"]'],
  },
];

function isVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const st = window.getComputedStyle(el);
  return st.visibility !== "hidden" && st.display !== "none" && st.opacity !== "0";
}

function findVisibleTarget(selectors?: string[]): HTMLElement | null {
  if (!selectors || typeof document === "undefined") return null;
  for (const sel of selectors) {
    const nodes = document.querySelectorAll<HTMLElement>(sel);
    for (const node of nodes) {
      if (isVisible(node)) return node;
    }
  }
  return null;
}

export function QuickTourDialog() {
  const cloud = useCloudStatus();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (r) => r.location.pathname });

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [vp, setVp] = useState({ w: 390, h: 844 });
  const primaryBtnRef = useRef<HTMLButtonElement>(null);

  const userKey = `${TOUR_PREFIX}:${cloud.user?.id ?? "local"}`;
  const authReady =
    !cloud.configured ||
    (!cloud.loadingAuth &&
      Boolean(cloud.session) &&
      cloud.vaultStatus !== "needs_setup" &&
      cloud.vaultStatus !== "locked");

  const startTour = useCallback(
    (initialStep = 0) => {
      if (pathname !== "/") {
        void navigate({ to: "/" });
      }
      setStep(initialStep);
      setOpen(true);
    },
    [navigate, pathname],
  );

  // Auto-open on first login for each authenticated user
  useEffect(() => {
    if (typeof window === "undefined" || !authReady) return;
    try {
      if (!window.localStorage.getItem(userKey)) {
        const t = window.setTimeout(() => startTour(0), 550);
        return () => window.clearTimeout(t);
      }
    } catch {
      /* ignorar */
    }
    return undefined;
  }, [authReady, userKey, startTour]);

  // Listen to explicit "Ver tutorial" triggers across the app
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOpenTour = () => startTour(0);
    window.addEventListener("app:open-tour", onOpenTour);
    return () => window.removeEventListener("app:open-tour", onOpenTour);
  }, [startTour]);

  const cerrar = useCallback(() => {
    setOpen(false);
    try {
      window.localStorage.setItem(userKey, "1");
    } catch {
      /* ignorar */
    }
  }, [userKey]);

  // Make background main content inert during tour & handle Escape key
  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const main = document.querySelector("main");
    if (main) main.inert = true;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") cerrar();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      if (main) main.inert = false;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, cerrar]);

  // Focus primary action when step changes
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => primaryBtnRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open, step]);

  // Track visible target DOMRect & scroll into view when needed
  useLayoutEffect(() => {
    if (!open || typeof window === "undefined") return;
    const actual = PASOS[step];
    const updateViewport = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    updateViewport();

    if (!actual?.selectors) {
      setRect(null);
      return;
    }

    let rafId = 0;
    let scrolledOnce = false;

    const measure = () => {
      updateViewport();
      const target = findVisibleTarget(actual.selectors);
      if (!target) {
        setRect(null);
        return;
      }
      const r = target.getBoundingClientRect();
      if (!scrolledOnce && (r.top < 64 || r.bottom > window.innerHeight - 80)) {
        scrolledOnce = true;
        target.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      setRect(target.getBoundingClientRect());
    };

    measure();
    const timer = window.setTimeout(measure, 260);
    const onMove = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(measure);
    };

    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, { passive: true, capture: true });
    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, { capture: true });
    };
  }, [open, step, pathname]);

  if (!open || typeof document === "undefined") return null;

  const actual = PASOS[step]!;
  const Icon = actual.icon;
  const isWelcome = step === 0 || !rect;
  const totalSpotlight = PASOS.length - 1;

  // Card placement & arrow geometry
  const margin = 12;
  const cardWidth = Math.min(360, vp.w - margin * 2);
  const targetCx = rect ? rect.left + rect.width / 2 : vp.w / 2;
  const targetCy = rect ? rect.top + rect.height / 2 : vp.h / 2;
  const placeBelow = rect ? targetCy < vp.h * 0.52 : true;

  const cardLeft = Math.max(margin, Math.min(vp.w - cardWidth - margin, targetCx - cardWidth / 2));
  const arrowSize = 36;
  const arrowGap = 10;

  // Spotlight padded box
  const pad = 6;
  const spotTop = rect ? Math.max(2, rect.top - pad) : 0;
  const spotLeft = rect ? Math.max(2, rect.left - pad) : 0;
  const spotWidth = rect ? Math.min(vp.w - spotLeft - 2, rect.width + pad * 2) : 0;
  const spotHeight = rect ? Math.min(vp.h - spotTop - 2, rect.height + pad * 2) : 0;

  const cardTop = rect
    ? placeBelow
      ? Math.min(vp.h - 270, spotTop + spotHeight + arrowSize + arrowGap)
      : Math.max(margin, spotTop - arrowSize - arrowGap - 235)
    : undefined;

  const cardBottom =
    rect && !placeBelow
      ? Math.max(margin, vp.h - (spotTop - arrowSize - arrowGap))
      : undefined;

  const arrowLeft = Math.max(16, Math.min(vp.w - 48, targetCx - 18));
  const arrowTop = rect
    ? placeBelow
      ? spotTop + spotHeight + 4
      : Math.max(margin, spotTop - arrowSize - 4)
    : 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[70]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-step-title"
    >
      {/* Dim backdrop (no spotlight on welcome step) */}
      {isWelcome ? (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
          onClick={cerrar}
        />
      ) : (
        <>
          {/* Click-blocker backdrop */}
          <div className="fixed inset-0 bg-transparent" onClick={cerrar} />
          {/* Spotlight cutout ring */}
          <div
            className="pointer-events-none fixed rounded-2xl transition-all duration-300"
            style={{
              top: spotTop,
              left: spotLeft,
              width: spotWidth,
              height: spotHeight,
              border: `2.5px solid ${actual.color}`,
              boxShadow: `0 0 0 9999px rgba(0, 0, 0, 0.74), 0 0 24px ${actual.color}99, inset 0 0 12px ${actual.color}33`,
            }}
          />
          {/* Animated colored directional SVG arrow */}
          <div
            className="pointer-events-none fixed z-[72] flex items-center justify-center animate-bounce"
            style={{
              top: arrowTop,
              left: arrowLeft,
              width: 36,
              height: arrowSize,
              filter: `drop-shadow(0 2px 10px ${actual.color})`,
            }}
            aria-hidden="true"
          >
            {placeBelow ? (
              <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
                <path
                  d="M18 33V8M18 8L7 19M18 8L29 19"
                  stroke={actual.color}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : (
              <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
                <path
                  d="M18 3V28M18 28L7 17M18 28L29 17"
                  stroke={actual.color}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>
        </>
      )}

      {/* Explanation Card */}
      <div
        className={
          isWelcome
            ? "fixed left-1/2 top-1/2 z-[73] w-[calc(100vw-24px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-card p-5 text-card-foreground shadow-2xl"
            : "fixed z-[73] rounded-2xl border bg-card p-4 text-card-foreground shadow-2xl transition-all duration-300"
        }
        style={
          isWelcome
            ? { borderColor: `${actual.color}66`, boxShadow: `0 20px 60px rgba(0,0,0,0.6), 0 0 28px ${actual.color}22` }
            : {
                width: cardWidth,
                left: cardLeft,
                ...(placeBelow ? { top: Math.max(margin, cardTop ?? margin) } : { bottom: cardBottom }),
                borderColor: actual.color,
                boxShadow: `0 18px 50px rgba(0,0,0,0.65), 0 0 22px ${actual.color}33`,
              }
        }
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
            style={{
              backgroundColor: `${actual.color}22`,
              color: actual.color,
            }}
          >
            {actual.kicker}
          </span>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <div className="flex gap-1" aria-hidden="true">
                {Array.from({ length: totalSpotlight }).map((_, idx) => (
                  <span
                    key={idx}
                    className="h-1.5 rounded-full transition-all"
                    style={{
                      width: idx + 1 === step ? 18 : 6,
                      backgroundColor:
                        idx + 1 <= step ? actual.color : "rgba(148,163,184,0.35)",
                    }}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={cerrar}
              aria-label="Cerrar guía"
              className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
            style={{
              backgroundColor: `${actual.color}22`,
              color: actual.color,
            }}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="tour-step-title"
              className="font-display text-base font-bold leading-snug sm:text-lg"
            >
              {actual.titulo}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-foreground/85 sm:text-sm">
              {actual.queHacer}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={cerrar}>
            {step === 0 ? "Saltar por ahora" : "Cerrar"}
          </Button>
          <div className="flex items-center gap-1.5">
            {step > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Atrás
              </Button>
            )}
            {step < PASOS.length - 1 ? (
              <Button
                ref={primaryBtnRef}
                type="button"
                size="sm"
                className="h-8 px-3 text-xs font-bold text-zinc-950"
                style={{ backgroundColor: actual.color }}
                onClick={() => setStep((s) => s + 1)}
              >
                {step === 0 ? "Empezar guía" : "Siguiente"}
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                ref={primaryBtnRef}
                type="button"
                size="sm"
                className="h-8 px-3 text-xs font-bold text-zinc-950"
                style={{ backgroundColor: actual.color }}
                onClick={cerrar}
              >
                ¡Listo, empezar!
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
