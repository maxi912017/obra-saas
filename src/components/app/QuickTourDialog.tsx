import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
  BellPlus,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileSpreadsheet,
  FolderOpen,
  HardHat,
  Mic,
  Plus,
  Settings,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCloudStatus } from "@/lib/cloud-sync";
import { RELEASE_SEEN_PREFIX } from "@/components/app/ReleaseNoticeAndOptIn";

const TOUR_PREFIX = "obrapro:tour_guiado:v3";

type TourModuleKey =
  | "inicio"
  | "presupuestos"
  | "calculadora"
  | "obras"
  | "documentos"
  | "finanzas"
  | "clientes"
  | "configuracion";

interface TourStep {
  id: string;
  kicker: string;
  titulo: string;
  queHacer: string;
  color: string;
  icon: typeof Compass;
  selectors?: string[];
}

interface TourModuleDef {
  key: TourModuleKey;
  label: string;
  route: string;
  steps: TourStep[];
}

const TOUR_MODULES: Record<TourModuleKey, TourModuleDef> = {
  inicio: {
    key: "inicio",
    label: "Inicio",
    route: "/",
    steps: [
      {
        id: "bienvenida",
        kicker: "Inicio · Guía rápida",
        titulo: "¡Bienvenido! Elegí en 1 toque qué querés hacer",
        queHacer:
          "Acá tenés todo ordenado para trabajar sin estrés en obra o en oficina. Te mostramos con flechas de colores dónde está cada herramienta.",
        color: "#22c55e",
        icon: Compass,
      },
      {
        id: "selector-rapido",
        kicker: "Inicio · 1 de 5",
        titulo: "Selector rápido: Nota, Cálculo, Cómputo o Presupuesto",
        queHacer:
          "Desde estas 4 tarjetas elegís directo: anotar algo en obra, calcular materiales en 2 medidas, hacer un cómputo completo o ir al módulo separado de Presupuestos.",
        color: "#22c55e",
        icon: Zap,
        selectors: ['[aria-label="Selector rápido de acciones"]'],
      },
      {
        id: "acciones-obra",
        kicker: "Inicio · 2 de 5",
        titulo: "Nube de documentos y notas en obra",
        queHacer:
          "Tocá Notas o Recordatorios para escribir o dictar por voz. Con Planos y Fotos subís y descargás archivos cifrados al instante.",
        color: "#38bdf8",
        icon: BellPlus,
        selectors: ['[data-tour="acciones-obra"]'],
      },
      {
        id: "carga-rapida",
        kicker: "Inicio · 3 de 5",
        titulo: "Botón rápido siempre a mano",
        queHacer:
          "En celular tenés el botón (+) abajo al centro y arriba «¿Qué hacer?» en cualquier pantalla para cargar una nota, alarma o abrir cualquier módulo.",
        color: "#f59e0b",
        icon: Plus,
        selectors: ['[data-tour="quick-add-btn"]', '[data-tour="btn-nueva-obra"]'],
      },
      {
        id: "voz-ia",
        kicker: "Inicio · 4 de 5",
        titulo: "Voz e Inteligencia Artificial",
        queHacer:
          "Tocá «Voz e IA» arriba y dictale medidas o tareas como «Pared de 8 por 2,60». También podés grabar varios audios seguidos.",
        color: "#a855f7",
        icon: Mic,
        selectors: ['[data-tour="header-asistente"]'],
      },
      {
        id: "kpis",
        kicker: "Inicio · 5 de 5",
        titulo: "Control de caja y obras activas",
        queHacer:
          "Mirá tus obras activas, cuánto falta cobrar y pagar, y tu saldo. Si estás frente a un cliente, tocá el ojito arriba para ocultar los montos.",
        color: "#eab308",
        icon: Wallet,
        selectors: ['[data-tour="kpis-resumen"]'],
      },
    ],
  },
  presupuestos: {
    key: "presupuestos",
    label: "Presupuestos",
    route: "/presupuestos",
    steps: [
      {
        id: "pres-intro",
        kicker: "Presupuestos · 1 de 4",
        titulo: "Módulo independiente de Presupuestos ($)",
        queHacer:
          "Acá armás presupuestos comerciales en pesos sin mezclar pantallas. Y lo mejor: al crear el presupuesto, la app calcula el cómputo de materiales sola en segundo plano.",
        color: "#f59e0b",
        icon: FileSpreadsheet,
      },
      {
        id: "pres-plantillas",
        kicker: "Presupuestos · 2 de 4",
        titulo: "Arrancá en 1 toque con plantillas o elegí tu obra",
        queHacer:
          "Elegí una obra existente o tocá una plantilla (Vivienda 80 m², 120 m², Baño, Cocina, Quincho) para no arrancar de cero. Todo es 100% editable.",
        color: "#22c55e",
        icon: Zap,
        selectors: ['#p-nombre'],
      },
      {
        id: "pres-computo-auto",
        kicker: "Presupuestos · 3 de 4",
        titulo: "Cómputo automático (descarga opcional)",
        queHacer:
          "Apenas cargás tareas, te avisamos arriba cuántos materiales se calcularon. Solo se descarga en PDF o se envía por WhatsApp si vos hacés clic.",
        color: "#38bdf8",
        icon: Calculator,
        selectors: ['[aria-live="polite"]'],
      },
      {
        id: "pres-exportar",
        kicker: "Presupuestos · 4 de 4",
        titulo: "Guardá, ajustá márgenes y enviá al cliente",
        queHacer:
          "Ajustá gastos generales, beneficio e IVA y descargá el Presupuesto PDF con tu logo o compartilo directo por WhatsApp.",
        color: "#a855f7",
        icon: FileSpreadsheet,
        selectors: ['[data-tour="header-asistente"]'],
      },
    ],
  },
  calculadora: {
    key: "calculadora",
    label: "Calculadora",
    route: "/calculadora",
    steps: [
      {
        id: "calc-intro",
        kicker: "Calculadora · 1 de 3",
        titulo: "Calculadora física de materiales (corralón)",
        queHacer:
          "Este módulo está dedicado exclusivamente a calcular materiales, mezclas en baldes, horas de mano de obra y lista para pedir al corralón.",
        color: "#38bdf8",
        icon: Calculator,
      },
      {
        id: "calc-tabs",
        kicker: "Calculadora · 2 de 3",
        titulo: "Elegí Cálculo rápido o Cómputo completo",
        queHacer:
          "Usá «Cálculo rápido» para sacar una pared, platea o revoque en 2 medidas, o abrí «Más herramientas» para computar por rubro, locales y m².",
        color: "#22c55e",
        icon: Zap,
        selectors: ['[role="tablist"]'],
      },
      {
        id: "calc-export",
        kicker: "Calculadora · 3 de 3",
        titulo: "Lista al corralón por WhatsApp o PDF completo",
        queHacer:
          "Guardá el cómputo en la obra, mandá la lista de bolsas y áridos por WhatsApp o descargá el informe completo en PDF.",
        color: "#a855f7",
        icon: FileSpreadsheet,
        selectors: ['#c-nombre'],
      },
    ],
  },
  obras: {
    key: "obras",
    label: "Obras",
    route: "/obras",
    steps: [
      {
        id: "obras-intro",
        kicker: "Obras · 1 de 2",
        titulo: "Todas tus obras organizadas por etapa",
        queHacer:
          "Filtrá por estado (Cotización, Estructura, Revoques, Entregado) o buscá por cliente. Tocá cualquier obra para abrir su ficha completa.",
        color: "#22c55e",
        icon: HardHat,
        selectors: ['[role="tablist"]'],
      },
      {
        id: "obras-ficha",
        kicker: "Obras · 2 de 2",
        titulo: "Ficha de obra: movimientos, fotos y recordatorios",
        queHacer:
          "Dentro de cada obra podés registrar cobros y pagos, subir fotos de avance y anotar recordatorios sin mezclar una obra con otra.",
        color: "#38bdf8",
        icon: Compass,
      },
    ],
  },
  documentos: {
    key: "documentos",
    label: "Documentos",
    route: "/documentos",
    steps: [
      {
        id: "docs-intro",
        kicker: "Documentos · 1 de 2",
        titulo: "Planos, fotos y comprobantes cifrados en la nube",
        queHacer:
          "Arrastrá archivos desde la PC o sacá una foto directo desde la obra. Todo se cifra antes de subir.",
        color: "#a855f7",
        icon: FolderOpen,
      },
      {
        id: "docs-ver",
        kicker: "Documentos · 2 de 2",
        titulo: "Ver en grande o descargar en 1 toque",
        queHacer:
          "Tocá cualquier foto para verla en pantalla completa o usá los botones «Ver» y «Descargar» para abrir planos y PDFs al instante.",
        color: "#38bdf8",
        icon: FolderOpen,
      },
    ],
  },
  finanzas: {
    key: "finanzas",
    label: "Pagos y Caja",
    route: "/finanzas",
    steps: [
      {
        id: "fin-intro",
        kicker: "Finanzas · 1 de 2",
        titulo: "Control real de pagos a personal y proveedores",
        queHacer:
          "Mirá al instante cuánto tenés pendiente con empleados, proveedores y subcontratos, sin planillas complicadas.",
        color: "#eab308",
        icon: Wallet,
        selectors: ['[role="tablist"]'],
      },
      {
        id: "fin-filtros",
        kicker: "Finanzas · 2 de 2",
        titulo: "Filtrá pendientes y marcá pagos realizados",
        queHacer:
          "Usá las pestañas para separar Empleados, Proveedores y Pendientes, y actualizá el estado apenas pagás.",
        color: "#22c55e",
        icon: Wallet,
      },
    ],
  },
  clientes: {
    key: "clientes",
    label: "Contactos",
    route: "/clientes",
    steps: [
      {
        id: "cli-intro",
        kicker: "Contactos · 1 de 1",
        titulo: "Clientes, corralones y equipo en un solo lugar",
        queHacer:
          "Guardá teléfonos y datos de tus clientes y proveedores para abrir WhatsApp o asociarlos rápido a una obra o presupuesto.",
        color: "#38bdf8",
        icon: Users,
      },
    ],
  },
  configuracion: {
    key: "configuracion",
    label: "Configuración",
    route: "/configuracion",
    steps: [
      {
        id: "conf-intro",
        kicker: "Configuración · 1 de 2",
        titulo: "Tu empresa, logo propio y copias de respaldo",
        queHacer:
          "Cargá el nombre de tu empresa y tu logo para que todos los PDFs de presupuestos y cómputos salgan con tu identidad profesional.",
        color: "#22c55e",
        icon: Settings,
      },
      {
        id: "conf-nube",
        kicker: "Configuración · 2 de 2",
        titulo: "Sincronización cifrada y archivo JSON local",
        queHacer:
          "Tus datos se sincronizan cifrados en la nube y también podés descargar un respaldo completo en archivo JSON cuando quieras.",
        color: "#a855f7",
        icon: Settings,
      },
    ],
  },
};

const MODULE_ORDER: TourModuleKey[] = [
  "inicio",
  "presupuestos",
  "calculadora",
  "obras",
  "documentos",
  "finanzas",
  "clientes",
  "configuracion",
];

function moduleFromPath(pathname: string): TourModuleKey {
  if (pathname.startsWith("/presupuestos")) return "presupuestos";
  if (pathname.startsWith("/calculadora")) return "calculadora";
  if (pathname.startsWith("/obras") || pathname.startsWith("/compras") || pathname.startsWith("/catalogo")) {
    return "obras";
  }
  if (pathname.startsWith("/documentos")) return "documentos";
  if (
    pathname.startsWith("/finanzas") ||
    pathname.startsWith("/personal") ||
    pathname.startsWith("/subcontratos")
  ) {
    return "finanzas";
  }
  if (pathname.startsWith("/clientes")) return "clientes";
  if (pathname.startsWith("/configuracion")) return "configuracion";
  return "inicio";
}

function isVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const st = window.getComputedStyle(el);
  return st.visibility !== "hidden" && st.display !== "none" && st.opacity !== "0";
}

function findVisibleTarget(selectors?: string[]): HTMLElement | null {
  if (!selectors || typeof document === "undefined") return null;
  for (const sel of selectors) {
    try {
      const nodes = document.querySelectorAll<HTMLElement>(sel);
      for (const node of nodes) {
        if (isVisible(node)) return node;
      }
    } catch {
      /* selector inválido */
    }
  }
  return null;
}

export function QuickTourDialog() {
  const cloud = useCloudStatus();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (r) => r.location.pathname });

  const [open, setOpen] = useState(false);
  const [activeModule, setActiveModule] = useState<TourModuleKey>("inicio");
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [vp, setVp] = useState({ w: 390, h: 844 });
  const primaryBtnRef = useRef<HTMLButtonElement>(null);

  const authReady =
    !cloud.configured ||
    (!cloud.loadingAuth &&
      Boolean(cloud.session) &&
      cloud.vaultStatus !== "needs_setup" &&
      cloud.vaultStatus !== "locked");

  const moduleTourKey = useCallback(
    (mod: TourModuleKey) => `${TOUR_PREFIX}:${mod}:${cloud.user?.id ?? "local"}`,
    [cloud.user?.id],
  );

  const startModuleTour = useCallback(
    (mod: TourModuleKey, initialStep = 0) => {
      const targetRoute = TOUR_MODULES[mod].route;
      if (pathname !== targetRoute && !(mod === "obras" && pathname.startsWith("/obras"))) {
        void navigate({ to: targetRoute as "/" });
      }
      setActiveModule(mod);
      setStep(initialStep);
      setOpen(true);
    },
    [navigate, pathname],
  );

  // Auto-open on first visit to Inicio, Presupuestos, or Calculadora for each user
  useEffect(() => {
    if (typeof window === "undefined" || !authReady) return;
    const mod = moduleFromPath(pathname);
    if (mod !== "inicio" && mod !== "presupuestos" && mod !== "calculadora") return;
    const key = moduleTourKey(mod);
    const releaseKey = `${RELEASE_SEEN_PREFIX}${cloud.user?.id ?? "local"}`;
    try {
      // Wait until the release notice has been dismissed so both dialogs never stack
      if (!window.localStorage.getItem(releaseKey)) return;
      if (!window.localStorage.getItem(key)) {
        const t = window.setTimeout(() => {
          if (document.querySelector('[role="dialog"][data-state="open"]')) return;
          startModuleTour(mod, 0);
        }, 550);
        return () => window.clearTimeout(t);
      }
    } catch {
      /* ignorar */
    }
    return undefined;
  }, [authReady, pathname, moduleTourKey, startModuleTour, cloud.user?.id]);

  // Listen to explicit "Ver tutorial" triggers across any module
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOpenTour = () => startModuleTour(moduleFromPath(pathname), 0);
    window.addEventListener("app:open-tour", onOpenTour);
    return () => window.removeEventListener("app:open-tour", onOpenTour);
  }, [pathname, startModuleTour]);

  const cerrar = useCallback(() => {
    setOpen(false);
    try {
      window.localStorage.setItem(moduleTourKey(activeModule), "1");
    } catch {
      /* ignorar */
    }
  }, [activeModule, moduleTourKey]);

  const steps = TOUR_MODULES[activeModule].steps;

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

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => primaryBtnRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open, step, activeModule]);

  useLayoutEffect(() => {
    if (!open || typeof window === "undefined") return;
    const actual = steps[step];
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
    const timer = window.setTimeout(measure, 280);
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
  }, [open, step, steps, pathname]);

  if (!open || typeof document === "undefined") return null;

  const actual = steps[step] ?? steps[0]!;
  const Icon = actual.icon;
  const isWelcome = !rect;
  const totalSteps = steps.length;

  const margin = 12;
  const cardWidth = Math.min(380, vp.w - margin * 2);
  const targetCx = rect ? rect.left + rect.width / 2 : vp.w / 2;
  const targetCy = rect ? rect.top + rect.height / 2 : vp.h / 2;
  const placeBelow = rect ? targetCy < vp.h * 0.52 : true;

  const cardLeft = Math.max(margin, Math.min(vp.w - cardWidth - margin, targetCx - cardWidth / 2));
  const arrowSize = 36;
  const arrowGap = 10;

  const pad = 6;
  const spotTop = rect ? Math.max(2, rect.top - pad) : 0;
  const spotLeft = rect ? Math.max(2, rect.left - pad) : 0;
  const spotWidth = rect ? Math.min(vp.w - spotLeft - 2, rect.width + pad * 2) : 0;
  const spotHeight = rect ? Math.min(vp.h - spotTop - 2, rect.height + pad * 2) : 0;

  const cardTop = rect
    ? placeBelow
      ? Math.min(vp.h - 290, spotTop + spotHeight + arrowSize + arrowGap)
      : Math.max(margin, spotTop - arrowSize - arrowGap - 260)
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
      className="fixed inset-0 z-[90]"
      style={{ pointerEvents: "auto" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-step-title"
    >
      {isWelcome ? (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
          onClick={cerrar}
        />
      ) : (
        <>
          <div className="fixed inset-0 bg-transparent" onClick={cerrar} />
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

      <div
        className={
          isWelcome
            ? "fixed left-1/2 top-1/2 z-[73] w-[calc(100vw-24px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-card p-5 text-card-foreground shadow-2xl"
            : "fixed z-[73] rounded-2xl border bg-card p-4 text-card-foreground shadow-2xl transition-all duration-300"
        }
        style={
          isWelcome
            ? {
                borderColor: `${actual.color}66`,
                boxShadow: `0 20px 60px rgba(0,0,0,0.6), 0 0 28px ${actual.color}22`,
              }
            : {
                width: cardWidth,
                left: cardLeft,
                ...(placeBelow
                  ? { top: Math.max(margin, cardTop ?? margin) }
                  : { bottom: cardBottom }),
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
            <div className="flex gap-1" aria-hidden="true">
              {Array.from({ length: totalSteps }).map((_, idx) => (
                <span
                  key={idx}
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: idx === step ? 18 : 6,
                    backgroundColor:
                      idx <= step ? actual.color : "rgba(148,163,184,0.35)",
                  }}
                />
              ))}
            </div>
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

        {/* Selector rápido de tutorial por módulo */}
        <div className="mt-3 flex gap-1 overflow-x-auto border-t pt-2.5">
          {MODULE_ORDER.map((mKey) => {
            const m = TOUR_MODULES[mKey];
            const selected = mKey === activeModule;
            return (
              <button
                key={mKey}
                type="button"
                onClick={() => startModuleTour(mKey, 0)}
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-muted/40 text-muted-foreground hover:text-foreground"
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={cerrar}>
            {step === 0 ? "Saltar" : "Cerrar"}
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
            {step < totalSteps - 1 ? (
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
                ¡Listo!
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
