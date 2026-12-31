import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  BellRing,
  Calculator,
  CheckCircle2,
  ChevronDown,
  CloudUpload,
  FileDown,
  FileSpreadsheet,
  MessageCircle,
  Save,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ObraDialog } from "@/components/app/ObraDialog";
import {
  PreExportCheckDialog,
  auditarDatosPreEnvio,
  type PreExportModo,
} from "@/components/app/PreExportCheckDialog";
import { PresupuestoPanel } from "@/components/app/PresupuestoPanel";
import { completarCostosEstimadosItems } from "@/lib/assistant-actions";
import { canEditCloud, subirPdfNube, useCloudStatus } from "@/lib/cloud-sync";
import {
  calcDuracion,
  calcPresupuesto,
  CUADRILLAS_KEY,
  DEFAULT_PRESUPUESTO_CONFIG,
  type PresupuestoConfig,
} from "@/lib/computo/calc";
import { MATERIALES } from "@/lib/computo/data";
import { useEmpresaProfile } from "@/lib/empresa-profile";
import { downloadBlob, fmtMoney, fmtNum, slug } from "@/lib/format";
import { blankObra, updateSettings, upsertObra, useAppState, type Obra } from "@/lib/obras-store";
import { DEFAULT_PDF_SECCIONES, pdfComputo } from "@/lib/pdf";
import {
  buildItemsFromTemplate,
  calcularComputoDesdePresupuesto,
  getCostoM2Referencia,
  PRESUPUESTO_TEMPLATES,
  type PresupuestoTemplate,
} from "@/lib/presupuesto-templates";
import {
  CATEGORIAS_UOCRA,
  COEFICIENTE_CARGAS_SOCIALES,
  EDICION_REFERENCIAS,
  horaDesdeDia,
  JORNADA_HORAS,
  valorDia,
  valorHora,
  ZONAS_SALARIALES,
  type ZonaSalarial,
} from "@/lib/referencias";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/presupuestos")({
  validateSearch: (search: Record<string, unknown>): { obra?: string } => ({
    ...(typeof search["obra"] === "string" && search["obra"] ? { obra: search["obra"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Presupuestos — ObraPro" },
      {
        name: "description",
        content:
          "Creá presupuestos comerciales con plantillas argentinas, escala UOCRA y cómputo automático de materiales.",
      },
    ],
  }),
  component: PresupuestosPage,
});

const NUEVO = "__nuevo__";

function PresupuestosPage() {
  const { obras, settings } = useAppState();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/presupuestos" });
  const empresa = useEmpresaProfile();
  const cloud = useCloudStatus();

  const source = obras.find((o) => o.id === search.obra);
  const [draft, setDraft] = useState<Obra>(
    () => source ?? blankObra({ nombre: "Presupuesto sin guardar" }),
  );
  const [dirty, setDirty] = useState(false);
  const [zona, setZona] = useState<ZonaSalarial>("A");
  const [subiendoPdf, setSubiendoPdf] = useState(false);
  const [notificacionComputo, setNotificacionComputo] = useState<{
    visible: boolean;
    totalInsumos: number;
    resumenCorto: string;
  }>({ visible: false, totalInsumos: 0, resumenCorto: "" });
  const [preCheckState, setPreCheckState] = useState<{
    open: boolean;
    modo: PreExportModo;
  }>({ open: false, modo: "pdf" });

  useEffect(() => {
    if (source) setDraft(source);
    else if (!search.obra) {
      setDraft((d) =>
        obras.some((o) => o.id === d.id)
          ? blankObra({ nombre: "Presupuesto sin guardar" })
          : d,
      );
    }
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.obra, source?.updatedAt]);

  const [presupuestoConfig, setPresupuestoConfig] = useState<PresupuestoConfig>(() => {
    if (typeof window === "undefined") return DEFAULT_PRESUPUESTO_CONFIG;
    try {
      const raw = localStorage.getItem(`ar_presupuesto_${draft.id}`);
      return raw
        ? { ...DEFAULT_PRESUPUESTO_CONFIG, ...JSON.parse(raw) }
        : DEFAULT_PRESUPUESTO_CONFIG;
    } catch {
      return DEFAULT_PRESUPUESTO_CONFIG;
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(`ar_presupuesto_${draft.id}`);
      setPresupuestoConfig(
        raw
          ? { ...DEFAULT_PRESUPUESTO_CONFIG, ...JSON.parse(raw) }
          : DEFAULT_PRESUPUESTO_CONFIG,
      );
    } catch {
      setPresupuestoConfig(DEFAULT_PRESUPUESTO_CONFIG);
    }
  }, [draft.id]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(`ar_presupuesto_${draft.id}`, JSON.stringify(presupuestoConfig));
    } catch {
      /* cuota local */
    }
  }, [draft.id, presupuestoConfig]);

  // Cómputo automático en segundo plano cada vez que cambian los ítems del presupuesto
  const computoAuto = useMemo(
    () =>
      calcularComputoDesdePresupuesto(
        presupuestoConfig.items,
        draft.cantidades,
        settings,
        zona,
      ),
    [presupuestoConfig.items, draft.cantidades, settings, zona],
  );

  const presupuestoResumen = useMemo(
    () => calcPresupuesto(presupuestoConfig, draft.superficie || 0),
    [presupuestoConfig, draft.superficie],
  );

  const cuadrillas = Math.max(1, Math.round(computoAuto.cantidades[CUADRILLAS_KEY] ?? 1));
  const duracion = useMemo(
    () =>
      calcDuracion(
        computoAuto.tot.horasOficial,
        computoAuto.tot.horasAyudante,
        cuadrillas,
        JORNADA_HORAS,
      ),
    [computoAuto.tot.horasOficial, computoAuto.tot.horasAyudante, cuadrillas],
  );

  const costosM2Ref = useMemo(() => getCostoM2Referencia(zona), [zona]);
  const lastToastKeyRef = useRef<string>("");

  const compartirComputoWhatsapp = async () => {
    if (computoAuto.pedido.length === 0) {
      toast.info("Todavía no hay insumos físicos en este presupuesto.");
      return;
    }
    const lines = computoAuto.pedido.map(
      (l) => `• ${MATERIALES[l.key].nombre}: ${fmtNum(l.comercial.cantidad)} ${l.comercial.unidad}`,
    );
    const text = `ObraPro — Cómputo de materiales\n${draft.nombre}\n\n${lines.join("\n")}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Cómputo de materiales", text });
        return;
      } catch {
        /* cancelado */
      }
    }
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const descargarComputoPdfCompleto = async () => {
    if (computoAuto.results.length === 0) {
      toast.info("Agregá tareas de obra o aplicá una plantilla para generar el PDF completo.");
      return;
    }
    try {
      const blob = await pdfComputo({
        obra: { ...draft, cantidades: computoAuto.cantidades },
        results: computoAuto.results,
        pedido: computoAuto.pedido,
        labor: computoAuto.labor,
        tot: computoAuto.tot,
        duracion,
        secciones: {
          ...DEFAULT_PDF_SECCIONES,
          presupuesto: false,
          resumen: true,
          pedido: true,
          tareas: true,
          manoObra: true,
        },
      });
      downloadBlob(blob, `${slug(draft.nombre)}-computo-materiales.pdf`);
      toast.success("Cómputo completo descargado en PDF.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo generar el PDF de materiales.");
    }
  };

  const notificarComputoListo = (totalInsumos: number, resumenCorto: string) => {
    if (totalInsumos <= 0) return;
    setNotificacionComputo({ visible: true, totalInsumos, resumenCorto });
    const toastKey = `${draft.id}:${totalInsumos}:${resumenCorto}`;
    if (lastToastKeyRef.current === toastKey) return;
    lastToastKeyRef.current = toastKey;

    toast.success(`Cómputo de materiales listo (${totalInsumos} insumos)`, {
      description: `${resumenCorto}. Descargalo solo si lo necesitás.`,
      duration: 7000,
      action: {
        label: "PDF completo",
        onClick: () => void descargarComputoPdfCompleto(),
      },
    });
  };

  const handlePresupuestoChange = (next: PresupuestoConfig) => {
    const prevCount = presupuestoConfig.items.length;
    setPresupuestoConfig(next);
    setDirty(true);

    const calc = calcularComputoDesdePresupuesto(
      next.items,
      draft.cantidades,
      settings,
      zona,
    );
    setDraft((d) => ({ ...d, cantidades: calc.cantidades }));
    if (calc.totalInsumos > 0 && next.items.length !== prevCount) {
      notificarComputoListo(calc.totalInsumos, calc.resumenCorto);
    }
  };

  const aplicarPlantilla = (tpl: PresupuestoTemplate) => {
    const { items, computo } = buildItemsFromTemplate(tpl, settings, zona);
    const nextConfig: PresupuestoConfig = {
      ...presupuestoConfig,
      items,
      copiadoEn: new Date().toISOString(),
    };
    setPresupuestoConfig(nextConfig);
    setDraft((d) => ({
      ...d,
      nombre:
        d.nombre === "Presupuesto sin guardar" || d.nombre.startsWith("Plantilla ")
          ? tpl.titulo
          : d.nombre,
      superficie: d.superficie > 0 ? d.superficie : tpl.superficieM2,
      cantidades: computo.cantidades,
    }));
    setDirty(true);
    notificarComputoListo(computo.totalInsumos, computo.resumenCorto);
  };

  const guardarPresupuesto = () => {
    const updatedObra: Obra = {
      ...draft,
      cantidades: computoAuto.cantidades,
      presupuesto:
        presupuestoResumen.precioFinal > 0
          ? Math.round(presupuestoResumen.precioFinal)
          : draft.presupuesto,
    };
    upsertObra(updatedObra);
    setDraft(updatedObra);
    setDirty(false);
    if (search.obra !== updatedObra.id) {
      navigate({ search: { obra: updatedObra.id } });
    }
    toast.success("Presupuesto guardado en la obra.");
    if (computoAuto.totalInsumos > 0) {
      notificarComputoListo(computoAuto.totalInsumos, computoAuto.resumenCorto);
    }
  };

  const ejecutarPdfPresupuesto = async () => {
    try {
      const blob = await pdfComputo({
        obra: { ...draft, cantidades: computoAuto.cantidades },
        results: computoAuto.results,
        pedido: computoAuto.pedido,
        labor: computoAuto.labor,
        tot: computoAuto.tot,
        duracion,
        presupuesto: { config: presupuestoConfig, resumen: presupuestoResumen },
        secciones: {
          ...DEFAULT_PDF_SECCIONES,
          presupuesto: true,
          resumen: false,
          pedido: false,
          tareas: false,
          manoObra: false,
        },
      });
      downloadBlob(blob, `${slug(draft.nombre)}-presupuesto.pdf`);
      toast.success("Presupuesto descargado en PDF.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo generar el PDF.");
    }
  };

  const solicitarPdfPresupuesto = () => {
    if (presupuestoConfig.items.length === 0) {
      toast.error("Agregá al menos un ítem o elegí una plantilla antes de descargar.");
      return;
    }
    const audit = auditarDatosPreEnvio({
      modo: "pdf",
      obraNombre: draft.nombre,
      presupuestoConfig,
      incluyePresupuestoEnPdf: true,
      empresaNombre: empresa.nombreEmpresa,
    });
    if (audit.tieneProblemas) {
      setPreCheckState({ open: true, modo: "pdf" });
      return;
    }
    void ejecutarPdfPresupuesto();
  };

  const sharePresupuestoWhatsapp = () => {
    const activos = presupuestoConfig.items.filter((i) => i.incluido);
    const esCompleto = presupuestoConfig.alcance === "completo";
    const lines = activos.map((it) => {
      const sub = (esCompleto ? it.costoMateriales : 0) + it.costoManoObra;
      return `• ${it.descripcion || "Ítem"} (${fmtNum(it.cantidad, 2)} ${it.unidad}): ${fmtMoney(sub)}`;
    });
    const text = [
      `*Presupuesto — ${draft.nombre}*`,
      esCompleto
        ? "Modalidad: Trabajo completo (Materiales + Mano de Obra)"
        : "Modalidad: Solo Mano de Obra",
      "",
      ...lines,
      "",
      `*TOTAL ESTIMADO: ${fmtMoney(presupuestoResumen.precioFinal)}*`,
      empresa.nombreEmpresa
        ? `\n${empresa.nombreEmpresa}${empresa.telefono ? ` · ${empresa.telefono}` : ""}`
        : "",
    ]
      .filter((x) => x !== undefined)
      .join("\n");
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const solicitarSharePresupuesto = () => {
    const audit = auditarDatosPreEnvio({
      modo: "whatsapp_presupuesto",
      obraNombre: draft.nombre,
      presupuestoConfig,
    });
    if (audit.tieneProblemas) {
      setPreCheckState({ open: true, modo: "whatsapp_presupuesto" });
      return;
    }
    sharePresupuestoWhatsapp();
  };

  const guardarPdfNube = async () => {
    if (presupuestoConfig.items.length === 0) return;
    setSubiendoPdf(true);
    try {
      const blob = await pdfComputo({
        obra: { ...draft, cantidades: computoAuto.cantidades },
        results: computoAuto.results,
        pedido: computoAuto.pedido,
        labor: computoAuto.labor,
        tot: computoAuto.tot,
        duracion,
        presupuesto: { config: presupuestoConfig, resumen: presupuestoResumen },
        secciones: {
          ...DEFAULT_PDF_SECCIONES,
          presupuesto: true,
          resumen: false,
          pedido: false,
          tareas: false,
          manoObra: false,
        },
      });
      await subirPdfNube({
        blob,
        nombreArchivo: `${slug(draft.nombre)}-presupuesto.pdf`,
        ...(source ? { obraId: draft.id } : {}),
      });
      toast.success("Presupuesto PDF guardado en tu nube privada.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar en la nube.");
    } finally {
      setSubiendoPdf(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">
            Módulo comercial independiente
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Presupuestos de obra
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Armá tu presupuesto paso a paso. El <b>cómputo de materiales se calcula solo</b> en
            segundo plano y lo descargás únicamente si querés.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={guardarPresupuesto} size="sm" className="h-9">
            <Save className="h-4 w-4" /> Guardar{dirty ? " *" : ""}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            onClick={solicitarPdfPresupuesto}
          >
            <FileDown className="h-4 w-4" /> Presupuesto PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            onClick={solicitarSharePresupuesto}
            disabled={presupuestoConfig.items.length === 0}
          >
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </Button>
          {cloud.configured && cloud.session && canEditCloud(cloud.profile) && (
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              onClick={() => void guardarPdfNube()}
              disabled={subiendoPdf || presupuestoConfig.items.length === 0}
            >
              <CloudUpload className="h-4 w-4" /> {subiendoPdf ? "Subiendo…" : "Guardar en nube"}
            </Button>
          )}
          <Button asChild variant="ghost" size="sm" className="h-9 text-xs text-primary">
            <Link to="/calculadora" search={source ? { obra: source.id } : {}}>
              <Calculator className="h-3.5 w-3.5" /> Ir a Calculadora
            </Link>
          </Button>
        </div>
      </section>

      {/* Paso 1: Obra, Zona UOCRA y Referencia m² del mes */}
      <section className="grid gap-3 lg:grid-cols-12">
        <div className="rounded-xl border bg-card p-3.5 shadow-card lg:col-span-7">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="grid gap-1">
              <Label className="text-xs">1. Elegí la obra</Label>
              <Select
                value={source ? source.id : NUEVO}
                onValueChange={(v) => navigate({ search: v === NUEVO ? {} : { obra: v } })}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NUEVO}>Presupuesto nuevo</SelectItem>
                  {obras.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="p-nombre" className="text-xs">
                Nombre del presupuesto
              </Label>
              <Input
                id="p-nombre"
                className="h-9 text-xs"
                value={draft.nombre}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, nombre: e.target.value }));
                  setDirty(true);
                }}
              />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Zona salarial UOCRA</Label>
              <Select value={zona} onValueChange={(v) => setZona(v as ZonaSalarial)}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ZONAS_SALARIALES.map((z) => (
                    <SelectItem key={z.clave} value={z.clave}>
                      {z.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
            <span className="text-[11px] text-muted-foreground">
              Flujo simple: <b>1. Plantilla/Obra → 2. Tareas/Precios → 3. Márgenes → 4. PDF/WhatsApp</b>
            </span>
            <ObraDialog
              obra={draft}
              trigger={
                <Button variant="secondary" size="sm" className="h-8 text-xs">
                  Datos del cliente / obra
                </Button>
              }
              onSaved={(o) => navigate({ search: { obra: o.id } })}
            />
          </div>
        </div>

        {/* Hero Metric del README: Referencia Costo por m² */}
        <div className="rounded-xl border bg-card p-3.5 shadow-card lg:col-span-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
              <TrendingUp className="h-3.5 w-3.5" /> Referencia m² · Zona {zona}
            </span>
            <span className="text-[10px] text-muted-foreground">Orientativo editable</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {costosM2Ref.map((ref) => (
              <div key={ref.sistema} className="rounded-lg border bg-muted/35 p-2.5">
                <p className="truncate text-[11px] font-semibold text-foreground">{ref.sistema}</p>
                <p className="mt-0.5 text-sm font-extrabold text-primary tabular">
                  {fmtMoney(ref.totalArs)}/m²
                </p>
                <p className="mt-0.5 text-[10px] text-muted-foreground tabular">
                  Mat: {fmtMoney(ref.materialesArs)} · MO: {fmtMoney(ref.manoObraArs)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Plantillas base editables (evitan la hoja en blanco) */}
      <section className="rounded-xl border bg-card p-3.5 shadow-card">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Plantillas rápidas (editables)
            </h2>
          </div>
          <span className="text-[11px] text-muted-foreground">
            Al elegir una plantilla se arma el presupuesto y su cómputo de materiales automáticamente
          </span>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {PRESUPUESTO_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => aplicarPlantilla(tpl)}
              className="flex min-w-[185px] shrink-0 flex-col justify-between rounded-xl border bg-muted/30 p-2.5 text-left transition-colors hover:border-primary/50 hover:bg-primary/5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-foreground">{tpl.titulo}</span>
                <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                  {tpl.badge}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{tpl.subtitulo}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Notificación de cómputo automático (descarga opcional) */}
      {(notificacionComputo.visible || computoAuto.totalInsumos > 0) && (
        <section
          aria-live="polite"
          className={cn(
            "flex flex-col gap-3 rounded-xl border p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between",
            notificacionComputo.visible
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-primary/25 bg-primary/5",
          )}
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
              {notificacionComputo.visible ? (
                <BellRing className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-foreground sm:text-sm">
                Cómputo de materiales calculado automáticamente ({computoAuto.totalInsumos}{" "}
                insumos)
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {computoAuto.resumenCorto}. Solo se descarga o envía si vos lo elegís:
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => void compartirComputoWhatsapp()}
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" /> Rápido WhatsApp
            </Button>
            <Button
              type="button"
              variant="default"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => void descargarComputoPdfCompleto()}
            >
              <FileDown className="h-3.5 w-3.5" /> Completo en PDF
            </Button>
          </div>
        </section>
      )}

      {/* Ajustes de mano de obra, costos por empleado y escala UOCRA */}
      <AjustesCostosYUocra zona={zona} onZonaChange={setZona} />

      {/* Panel comercial de presupuesto */}
      <PresupuestoPanel
        results={computoAuto.results}
        settings={settings}
        tot={computoAuto.tot}
        superficie={draft.superficie || 0}
        config={presupuestoConfig}
        resumen={presupuestoResumen}
        onChange={handlePresupuestoChange}
        onDescargarPdf={solicitarPdfPresupuesto}
        onCompartirWhatsapp={solicitarSharePresupuesto}
      />

      <PreExportCheckDialog
        open={preCheckState.open}
        onOpenChange={(open) => setPreCheckState((s) => ({ ...s, open }))}
        modo={preCheckState.modo}
        obraNombre={draft.nombre}
        presupuestoConfig={presupuestoConfig}
        incluyePresupuestoEnPdf={preCheckState.modo === "pdf"}
        empresaNombre={empresa.nombreEmpresa}
        onCompletarUocra={() => {
          const { items, actualizados } = completarCostosEstimadosItems(
            presupuestoConfig.items,
            settings,
            zona,
          );
          if (actualizados > 0) {
            handlePresupuestoChange({ ...presupuestoConfig, items });
            toast.success(`Se completaron ${actualizados} ítems con escala UOCRA.`);
          } else {
            toast.info("Completá manualmente los ítems libres sin horas.");
          }
        }}
        onContinuar={() => {
          setPreCheckState((s) => ({ ...s, open: false }));
          if (preCheckState.modo === "whatsapp_presupuesto") {
            sharePresupuestoWhatsapp();
          } else {
            void ejecutarPdfPresupuesto();
          }
        }}
      />
    </div>
  );
}

function AjustesCostosYUocra({
  zona,
  onZonaChange,
}: {
  zona: ZonaSalarial;
  onZonaChange: (z: ZonaSalarial) => void;
}) {
  const { settings } = useAppState();
  const [conCargas, setConCargas] = useState(false);
  const [diaOficial, setDiaOficial] = useState("");
  const [diaAyudante, setDiaAyudante] = useState("");

  const aplicarDia = (rol: "oficial" | "ayudante", raw: string) => {
    const v = Number(raw.replace(",", "."));
    if (!Number.isFinite(v) || v <= 0) {
      toast.error("Escribí cuánto se paga por día antes de convertir a valor hora.");
      return;
    }
    const hora = Math.round(horaDesdeDia(v) * 100) / 100;
    updateSettings(rol === "oficial" ? { valorHoraOficial: hora } : { valorHoraAyudante: hora });
    toast.success(`Valor hora ${rol}: ${fmtMoney(hora)} (${fmtMoney(v)} / ${JORNADA_HORAS} h)`);
  };

  const usarUocra = (clave: string, rol: "oficial" | "ayudante", hora: number) => {
    const v = Math.round(hora * 100) / 100;
    updateSettings(rol === "oficial" ? { valorHoraOficial: v } : { valorHoraAyudante: v });
    toast.success(
      `${rol === "oficial" ? "Valor hora oficial" : "Valor hora ayudante"}: ${fmtMoney(v)} (referencia ${clave.replace(/_/g, " ")})`,
    );
  };

  return (
    <section className="grid gap-3 lg:grid-cols-2">
      <Collapsible className="rounded-xl border bg-card p-4 shadow-card">
        <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 text-left">
          <div>
            <h2 className="text-sm font-bold">Costos por empleado</h2>
            <p className="text-xs text-muted-foreground">
              Oficial {settings.valorHoraOficial > 0 ? fmtMoney(settings.valorHoraOficial) : "—"}/h ·
              Ayudante {settings.valorHoraAyudante > 0 ? fmtMoney(settings.valorHoraAyudante) : "—"}/h
            </p>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-3 pt-3">
          <p className="text-xs text-muted-foreground">
            Valor hora de la cuadrilla para calcular mano de obra en presupuestos.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="p-of">Valor hora oficial ($)</Label>
              <Input
                id="p-of"
                type="number"
                min="0"
                inputMode="decimal"
                className="h-9 text-right tabular"
                value={settings.valorHoraOficial || ""}
                placeholder="0"
                onChange={(e) =>
                  updateSettings({ valorHoraOficial: Math.max(0, Number(e.target.value) || 0) })
                }
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="p-ay">Valor hora ayudante ($)</Label>
              <Input
                id="p-ay"
                type="number"
                min="0"
                inputMode="decimal"
                className="h-9 text-right tabular"
                value={settings.valorHoraAyudante || ""}
                placeholder="0"
                onChange={(e) =>
                  updateSettings({ valorHoraAyudante: Math.max(0, Number(e.target.value) || 0) })
                }
              />
            </div>
          </div>
          <div className="grid gap-2 border-t pt-3 sm:grid-cols-2">
            <div className="grid gap-1">
              <Label className="text-xs">Pago por día al oficial ($)</Label>
              <div className="flex gap-1.5">
                <Input
                  type="number"
                  min="0"
                  inputMode="decimal"
                  className="h-8 text-right text-xs tabular"
                  value={diaOficial}
                  placeholder="0"
                  onChange={(e) => setDiaOficial(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 px-2 text-xs"
                  onClick={() => aplicarDia("oficial", diaOficial)}
                >
                  A hora
                </Button>
              </div>
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Pago por día al ayudante ($)</Label>
              <div className="flex gap-1.5">
                <Input
                  type="number"
                  min="0"
                  inputMode="decimal"
                  className="h-8 text-right text-xs tabular"
                  value={diaAyudante}
                  placeholder="0"
                  onChange={(e) => setDiaAyudante(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 px-2 text-xs"
                  onClick={() => aplicarDia("ayudante", diaAyudante)}
                >
                  A hora
                </Button>
              </div>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>

      <Collapsible className="rounded-xl border bg-card p-4 shadow-card">
        <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 text-left">
          <div>
            <h2 className="text-sm font-bold">Ajustes y referencia UOCRA por día</h2>
            <p className="text-xs text-muted-foreground">
              Escala CCT 76/75 ({EDICION_REFERENCIAS}) · Zona {zona}
            </p>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-3 pt-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1">
              <Label className="text-xs">Zona salarial</Label>
              <Select value={zona} onValueChange={(v) => onZonaChange(v as ZonaSalarial)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ZONAS_SALARIALES.map((z) => (
                    <SelectItem key={z.clave} value={z.clave}>
                      {z.etiqueta}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Base del cálculo</Label>
              <Select
                value={conCargas ? "cargas" : "jornal"}
                onValueChange={(v) => setConCargas(v === "cargas")}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="jornal">Solo jornal</SelectItem>
                  <SelectItem value="cargas">Con cargas ({COEFICIENTE_CARGAS_SOCIALES}×)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[380px] text-xs">
              <thead className="bg-muted text-left text-[11px] text-muted-foreground">
                <tr>
                  <th className="px-2.5 py-1.5">Categoría</th>
                  <th className="px-2.5 py-1.5 text-right">Por día</th>
                  <th className="px-2.5 py-1.5 text-right">Usar como</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {CATEGORIAS_UOCRA.map((c) => {
                  const dia = valorDia(c, zona, conCargas);
                  const hora = valorHora(c, zona, conCargas);
                  if (!dia) return null;
                  return (
                    <tr key={c.clave} className="border-t">
                      <td className="px-2.5 py-1.5">
                        {c.nombre}
                        <span className="block text-[10px] text-muted-foreground">
                          {hora ? `${fmtMoney(hora)}/h` : "sueldo mensual"}
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-semibold">{fmtMoney(dia)}</td>
                      <td className="px-2.5 py-1.5">
                        {hora ? (
                          <div className="flex justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-[11px]"
                              onClick={() => usarUocra(c.clave, "oficial", hora)}
                            >
                              oficial
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-[11px]"
                              onClick={() => usarUocra(c.clave, "ayudante", hora)}
                            >
                              ayudante
                            </Button>
                          </div>
                        ) : (
                          <span className="block text-right text-[10px] text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
