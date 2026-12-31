import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Calculator, ChevronDown, CloudUpload, FileDown, FileSpreadsheet, FileText, FolderOpen, Info, MessageCircle, MoreVertical, Plus, Save, Share2, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { AyudaSeccion } from "@/components/app/AyudaSeccion";
import { ObraDialog } from "@/components/app/ObraDialog";
import { PreExportCheckDialog, auditarDatosPreEnvio, type PreExportModo } from "@/components/app/PreExportCheckDialog";
import { PrintReport } from "@/components/app/PrintReport";
import { CatalogoModal } from "@/components/app/CatalogoModal";
import { PlanillaLocalesPanel } from "@/components/app/PlanillaLocalesPanel";
import { CalculoRapidoPanel } from "@/components/app/CalculoRapidoPanel";
import { MiniCalcDimensional } from "@/components/app/MiniCalcDimensional";
import { QtyStepperInput } from "@/components/app/QtyStepperInput";
import { completarCostosEstimadosItems } from "@/lib/assistant-actions";
import { useEmpresaProfile } from "@/lib/empresa-profile";
import { blankObra, newId, parseProyecto, updateSettings, upsertObra, useAppState, type Obra } from "@/lib/obras-store";
import {
  auditoriaPorM2,
  calcAll,
  calcDuracion,
  calcPlateaVolumes,
  calcPresupuesto,
  calcTask,
  consolidate,
  CUADRILLAS_KEY,
  DEFAULT_PRESUPUESTO_CONFIG,
  factorPendienteTecho,
  H17_MODO_KEY,
  h17DosajeFromCantidades,
  laborByRubro,
  parametric,
  PLATEA_ANCHO_KEY,
  PLATEA_BOMBA_KEY,
  PLATEA_DESP_KEY,
  PLATEA_ENC_ALTO_KEY,
  PLATEA_ENC_ANCHO_KEY,
  PLATEA_ENC_ML_KEY,
  PLATEA_ENCOFRADO_KEY,
  PLATEA_ESPESOR_KEY,
  PLATEA_FORMA_KEY,
  PLATEA_LARGO_KEY,
  PLATEA_MODO_KEY,
  PLATEA_SOLAPE_MALLA_KEY,
  plateaOptionsFromCantidades,
  TAREAS_ESPESOR_BASE,
  TAREAS_PINTURA_MANOS_BASE,
  TAREAS_TECHO_PENDIENTE,
  taskDespKey,
  taskEspesorKey,
  taskManosKey,
  taskOptionsFromCantidades,
  techoPendienteKey,
  toCommercial,
  totals,
  VENTANA_MEDIDA_KEY,
  VENTANA_MEDIDAS,
  ZOCALO_PEGAMENTO_KEY,
  type Cantidades,
  type DuracionEstimada,
  type LineaSuelta,
  type PresupuestoConfig,
} from "@/lib/computo/calc";
import { MATERIALES, RUBROS, SUPERFICIE_MODELO, TAREAS, type MaterialKey, type RubroKey } from "@/lib/computo/data";
import { CATEGORIAS_UOCRA, CERP_AR_LICENCIA, COEFICIENTE_CARGAS_SOCIALES, EDICION_REFERENCIAS, JORNADA_HORAS, ZONAS_SALARIALES, horaDesdeDia, precioComercial, preciosSugeridos, referenciaDe, valorDia, valorHora, type ZonaSalarial } from "@/lib/referencias";
import { downloadBlob, fmtMoney, fmtNum, slug } from "@/lib/format";
import { DEFAULT_PDF_SECCIONES, pdfComputo, type PdfSecciones } from "@/lib/pdf";
import { canEditCloud, subirPdfNube, useCloudStatus } from "@/lib/cloud-sync";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/calculadora")({
  validateSearch: (search: Record<string, unknown>): { obra?: string; tab?: string } => ({
    ...(typeof search["obra"] === "string" && search["obra"] ? { obra: search["obra"] } : {}),
    ...(typeof search["tab"] === "string" && search["tab"] ? { tab: search["tab"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Calculadora de materiales — ObraPro" },
      { name: "description", content: "Cómputo de materiales y mano de obra por rubro, pedido de corralón y costos." },
      { property: "og:title", content: "Calculadora de materiales — ObraPro" },
      { property: "og:description", content: "Cómputo de materiales y mano de obra por rubro, pedido de corralón y costos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Calculadora,
});

const NUEVO = "__nuevo__";
const num = (v: string) => {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

function Calculadora() {
  const { obras, settings } = useAppState();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/calculadora" });
  const source = obras.find((o) => o.id === search.obra);
  const [draft, setDraft] = useState<Obra>(() => source ?? blankObra({ nombre: "Cómputo sin guardar" }));
  const [dirty, setDirty] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (source) setDraft(source);
    else if (!search.obra) setDraft((d) => (obras.some((o) => o.id === d.id) ? blankObra({ nombre: "Cómputo sin guardar" }) : d));
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.obra, source?.updatedAt]);

  const cantidades = draft.cantidades;
  const setQty = (id: string, v: number) => {
    setDraft((d) => ({ ...d, cantidades: { ...d.cantidades, [id]: v } }));
    setDirty(true);
  };
  const replaceQty = (c: Cantidades) => {
    setDraft((d) => ({ ...d, cantidades: c }));
    setDirty(true);
  };
  const patchCantidades = (patch: Cantidades) => {
    setDraft((d) => {
      const next = { ...d, cantidades: { ...d.cantidades, ...patch } };
      const nextRes = calcAll(next.cantidades, settings);
      const nextPed = consolidate(nextRes, settings);
      if (nextPed.length > 0) {
        toast.success(`Cómputo de materiales actualizado (${nextPed.length} insumos)`, {
          description: "Podés enviarlo rápido por WhatsApp o descargarlo completo en PDF si querés.",
          duration: 6000,
          action: {
            label: "PDF completo",
            onClick: () => setPdfDialogOpen(true),
          },
        });
      }
      return next;
    });
    setDirty(true);
  };

  const results = useMemo(() => calcAll(cantidades, settings), [cantidades, settings]);
  const pedido = useMemo(() => consolidate(results, settings), [results, settings]);
  const labor = useMemo(() => laborByRubro(results, settings), [results, settings]);
  const sueltas = draft.lineasSueltas ?? [];
  const tot = useMemo(() => totals(results, settings, sueltas), [results, settings, sueltas]);
  const cuadrillas = Math.max(1, Math.round(cantidades[CUADRILLAS_KEY] ?? 1));
  const duracion = useMemo(
    () => calcDuracion(tot.horasOficial, tot.horasAyudante, cuadrillas, JORNADA_HORAS),
    [tot.horasOficial, tot.horasAyudante, cuadrillas],
  );

  const [presupuestoConfig, setPresupuestoConfig] = useState<PresupuestoConfig>(() => {
    if (typeof window === "undefined") return DEFAULT_PRESUPUESTO_CONFIG;
    try {
      const raw = localStorage.getItem(`ar_presupuesto_${draft.id}`);
      return raw ? { ...DEFAULT_PRESUPUESTO_CONFIG, ...JSON.parse(raw) } : DEFAULT_PRESUPUESTO_CONFIG;
    } catch {
      return DEFAULT_PRESUPUESTO_CONFIG;
    }
  });
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(`ar_presupuesto_${draft.id}`);
      setPresupuestoConfig(raw ? { ...DEFAULT_PRESUPUESTO_CONFIG, ...JSON.parse(raw) } : DEFAULT_PRESUPUESTO_CONFIG);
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
  const presupuestoResumen = useMemo(
    () => calcPresupuesto(presupuestoConfig, draft.superficie || 0),
    [presupuestoConfig, draft.superficie],
  );

  const patchSuelta = (id: string, patch: Partial<LineaSuelta>) => {
    setDraft((d) => ({ ...d, lineasSueltas: d.lineasSueltas.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
    setDirty(true);
  };
  const addSuelta = () => {
    setDraft((d) => ({ ...d, lineasSueltas: [...d.lineasSueltas, { id: newId(), nombre: "", unidad: "", cantidad: 1, precioUnitario: 0 }] }));
    setDirty(true);
  };
  const delSuelta = (id: string) => {
    setDraft((d) => ({ ...d, lineasSueltas: d.lineasSueltas.filter((l) => l.id !== id) }));
    setDirty(true);
  };

  const save = () => {
    upsertObra(draft);
    setDirty(false);
    if (search.obra !== draft.id) navigate({ search: { obra: draft.id } });
    toast.success("Cómputo guardado en la obra");
  };

  const empresa = useEmpresaProfile();
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [preCheckState, setPreCheckState] = useState<{
    open: boolean;
    modo: PreExportModo;
    overridePdfSecciones?: Partial<PdfSecciones>;
  }>({ open: false, modo: "pdf" });
  const [pdfSecciones, setPdfSecciones] = useState<PdfSecciones>(DEFAULT_PDF_SECCIONES);
  const [soloCargadas, setSoloCargadas] = useState(false);
  const [activeTab, setActiveTab] = useState<string>(() => search.tab || "rapido");
  const [modoCompleto, setModoCompleto] = useState<boolean>(
    () =>
      search.tab === "analitico" ||
      search.tab === "parametrico" ||
      search.tab === "mano",
  );
  useEffect(() => {
    if (search.tab === "presupuesto") {
      void navigate({
        to: "/presupuestos",
        search: source ? { obra: source.id } : {},
        replace: true,
      });
      return;
    }
    if (search.tab) {
      setActiveTab(search.tab);
      if (
        search.tab === "analitico" ||
        search.tab === "parametrico" ||
        search.tab === "mano"
      ) {
        setModoCompleto(true);
      }
    }
  }, [search.tab, navigate, source]);

  const ejecutarDescargaPdf = async (overrideSecciones?: Partial<PdfSecciones>) => {
    try {
      const blob = await pdfComputo({
        obra: draft,
        results,
        pedido,
        labor,
        tot,
        duracion,
        ...(presupuestoConfig.items.length > 0
          ? { presupuesto: { config: presupuestoConfig, resumen: presupuestoResumen } }
          : {}),
        secciones: overrideSecciones ? { ...pdfSecciones, ...overrideSecciones } : pdfSecciones,
      });
      downloadBlob(blob, `${slug(draft.nombre)}.pdf`);
      toast.success("PDF generado.");
      setPdfDialogOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo generar el PDF");
    }
  };

  const descargarPdf = async (overrideSecciones?: Partial<PdfSecciones>) => {
    const effSec = overrideSecciones ? { ...pdfSecciones, ...overrideSecciones } : pdfSecciones;
    const audit = auditarDatosPreEnvio({
      modo: "pdf",
      obraNombre: draft.nombre,
      presupuestoConfig,
      incluyePresupuestoEnPdf: effSec.presupuesto && presupuestoConfig.items.length > 0,
      empresaNombre: empresa.nombreEmpresa,
    });
    if (audit.tieneProblemas) {
      setPdfDialogOpen(false);
      setPreCheckState({
        open: true,
        modo: "pdf",
        ...(overrideSecciones ? { overridePdfSecciones: overrideSecciones } : {}),
      });
      return;
    }
    await ejecutarDescargaPdf(overrideSecciones);
  };

  const completarPreciosPreCheck = () => {
    const { items, actualizados } = completarCostosEstimadosItems(presupuestoConfig.items, settings);
    if (actualizados > 0) {
      setPresupuestoConfig({ ...presupuestoConfig, items });
      toast.success(`Se completaron ${actualizados} ítems con referencia UOCRA y materiales.`);
    } else {
      toast.info("Completá manualmente los ítems libres que no tienen horas cargadas.");
    }
  };

  const cloud = useCloudStatus();
  const [subiendoPdf, setSubiendoPdf] = useState(false);
  const guardarPdfNube = async () => {
    setSubiendoPdf(true);
    try {
      const blob = await pdfComputo({
        obra: draft,
        results,
        pedido,
        labor,
        tot,
        duracion,
        ...(presupuestoConfig.items.length > 0
          ? { presupuesto: { config: presupuestoConfig, resumen: presupuestoResumen } }
          : {}),
        secciones: pdfSecciones,
      });
      await subirPdfNube({
        blob,
        nombreArchivo: `${slug(draft.nombre)}.pdf`,
        ...(source ? { obraId: draft.id } : {}),
      });
      toast.success("PDF guardado en tu nube privada.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo subir el PDF");
    } finally {
      setSubiendoPdf(false);
    }
  };

  const importJson = async (f: File) => {
    try {
      const p = parseProyecto(await f.text());
      upsertObra(p.obra);
      updateSettings(p.settings);
      navigate({ search: { obra: p.obra.id } });
      toast.success(`Proyecto "${p.obra.nombre}" cargado`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo leer el archivo");
    }
  };

  const extras = sueltas.filter((l) => l.nombre.trim() && l.cantidad > 0);

  const shareCorralon = async () => {
    const lines = pedido.map((l) => `• ${MATERIALES[l.key].nombre}: ${fmtNum(l.comercial.cantidad)} ${l.comercial.unidad}`);
    const text = `ObraPro — Pedido de materiales\n${draft.nombre}\n\n${[...lines, ...extras.map((l) => `• ${l.nombre}: ${fmtNum(l.cantidad)} ${l.unidad}`)].join("\n")}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Pedido de materiales", text });
        return;
      } catch {
        /* cancelado */
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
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
      esCompleto ? "Modalidad: Trabajo completo (Materiales + Mano de Obra)" : "Modalidad: Solo Mano de Obra",
      "",
      ...lines,
      "",
      `*TOTAL ESTIMADO: ${fmtMoney(presupuestoResumen.precioFinal)}*`,
      empresa.nombreEmpresa ? `\n${empresa.nombreEmpresa}${empresa.telefono ? ` · ${empresa.telefono}` : ""}` : "",
    ]
      .filter((x) => x !== undefined)
      .join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const solicitarSharePresupuesto = () => {
    const audit = auditarDatosPreEnvio({
      modo: "whatsapp_presupuesto",
      obraNombre: draft.nombre,
      presupuestoConfig,
    });
    if (audit.tieneProblemas) {
      setShareDialogOpen(false);
      setPreCheckState({ open: true, modo: "whatsapp_presupuesto" });
      return;
    }
    sharePresupuestoWhatsapp();
  };

  const share = () => {
    setShareDialogOpen(true);
  };

  const rubros = Object.keys(RUBROS) as RubroKey[];

  return (
    <>
      <div className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6 print:hidden">
        <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Cómputo métrico</p>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-3xl font-bold sm:text-4xl">Calculadora de materiales</h1>
              <AyudaSeccion seccion="calculadora" />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Módulo exclusivo de <b>cómputo físico de materiales</b> y lista para corralón.{" "}
              <Link
                to="/presupuestos"
                search={source ? { obra: source.id } : {}}
                className="font-semibold text-primary underline underline-offset-2"
              >
                Ir al módulo separado de Presupuestos ($)
              </Link>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={save} className="h-10 md:h-9"><Save className="h-4 w-4" /> Guardar{dirty ? " *" : ""}</Button>
            <Button variant="outline" onClick={() => setPdfDialogOpen(true)} className="h-10 md:h-9"><FileDown className="h-4 w-4" /> Descargar PDF</Button>
            <Button
              variant="outline"
              onClick={share}
              disabled={pedido.length === 0 && extras.length === 0 && presupuestoConfig.items.length === 0}
              className="h-10 md:h-9"
            >
              <Share2 className="h-4 w-4" /> Compartir
            </Button>
            <Button asChild variant="secondary" className="h-10 md:h-9">
              <Link to="/presupuestos" search={source ? { obra: source.id } : {}}>
                <FileSpreadsheet className="h-4 w-4" /> Presupuestos ($)
              </Link>
            </Button>
            <div className="hidden flex-wrap items-center gap-2 md:flex">
              <Button variant="outline" onClick={() => fileRef.current?.click()} className="h-9"><FolderOpen className="h-4 w-4" /> Cargar .json</Button>
              <CatalogoModal />
              {cloud.configured && cloud.session && canEditCloud(cloud.profile) && (
                <Button variant="outline" onClick={guardarPdfNube} disabled={subiendoPdf} className="h-9">
                  <CloudUpload className="h-4 w-4" /> {subiendoPdf ? "Subiendo…" : "Guardar PDF en nube"}
                </Button>
              )}
            </div>
            <div className="md:hidden">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" className="h-10 w-10" aria-label="Más acciones">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => fileRef.current?.click()}>
                    <FolderOpen className="mr-2 h-4 w-4" /> Cargar proyecto guardado (.json)
                  </DropdownMenuItem>
                  {cloud.configured && cloud.session && canEditCloud(cloud.profile) && (
                    <DropdownMenuItem onClick={() => void guardarPdfNube()} disabled={subiendoPdf}>
                      <CloudUpload className="mr-2 h-4 w-4" /> {subiendoPdf ? "Subiendo…" : "Guardar PDF en nube"}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importJson(f);
                e.target.value = "";
              }}
            />
          </div>
        </section>

        <Collapsible className="rounded-xl border bg-card p-3 shadow-card sm:p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="grid flex-1 gap-2.5 sm:grid-cols-2">
              <div className="grid gap-1">
                <Label className="text-xs">Obra</Label>
                <Select value={source ? source.id : NUEVO} onValueChange={(v) => navigate({ search: v === NUEVO ? {} : { obra: v } })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NUEVO}>Cómputo nuevo (sin obra)</SelectItem>
                    {obras.map((o) => <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1">
                <Label htmlFor="c-nombre" className="text-xs">Nombre del cómputo</Label>
                <Input id="c-nombre" className="h-9" value={draft.nombre} onChange={(e) => { setDraft((d) => ({ ...d, nombre: e.target.value })); setDirty(true); }} />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ObraDialog obra={draft} trigger={<Button variant="secondary" size="sm" className="h-9">Datos</Button>} onSaved={(o) => navigate({ search: { obra: o.id } })} />
              <CollapsibleTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="group h-9 gap-1.5 text-xs">
                  Ajustes y UOCRA
                  <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180" />
                </Button>
              </CollapsibleTrigger>
            </div>
          </div>

          <CollapsibleContent className="mt-4 space-y-4 border-t pt-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Tareas con cantidad" value={String(results.length)} />
              <Stat label="Horas oficial" value={fmtNum(tot.horasOficial, 1)} />
              <Stat label="Horas ayudante" value={fmtNum(tot.horasAyudante, 1)} />
              <Stat label="Costo estimado" value={tot.total > 0 ? fmtMoney(tot.total) : "Cargá precios"} accent />
            </div>
            <Settings />
            <UocraReference />
          </CollapsibleContent>
        </Collapsible>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <TabsList className="h-auto w-full flex-wrap justify-start sm:w-auto">
              <TabsTrigger value="rapido">Cálculo rápido</TabsTrigger>
              <TabsTrigger value="pedido">Lista de materiales</TabsTrigger>
              {modoCompleto && (
                <>
                  <TabsTrigger value="analitico">Cómputo detallado</TabsTrigger>
                  <TabsTrigger value="parametrico">Rápido por m²</TabsTrigger>
                  <TabsTrigger value="mano">Mano de obra</TabsTrigger>
                </>
              )}
            </TabsList>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-auto min-h-8 max-w-full whitespace-normal px-2 py-1 text-left text-xs text-primary"
              onClick={() => setModoCompleto((v) => !v)}
            >
              {modoCompleto
                ? "Ocultar pestañas avanzadas"
                : "Más herramientas (cómputo por rubro, m² y mano de obra)"}
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {activeTab === "rapido" && "Elegí tarea y medidas para sacar materiales redondeados y mezcla en baldes al instante."}
            {activeTab === "analitico" && "Planilla por locales, descuento de aberturas y cómputo rubro por rubro."}
            {activeTab === "parametrico" && "Estimación rápida partiendo de los m² totales de la vivienda u obra."}
            {activeTab === "pedido" && "Lista consolidada de compras redondeadas para pasar al corralón."}
            {activeTab === "mano" && "Horas oficiales y ayudantes estimadas según escala UOCRA."}
          </p>

          <TabsContent value="rapido" className="mt-4">
            <CalculoRapidoPanel settings={settings} onApplyPatch={patchCantidades} />
          </TabsContent>

          <TabsContent value="analitico" className="mt-4 space-y-3">
            <PlanillaLocalesPanel obraId={draft.id} onApplyPatch={patchCantidades} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">Ingresá la cantidad de cada tarea o usá el ícono de calculadora para cargar medidas parciales.</p>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium shadow-sm">
                <Checkbox
                  checked={soloCargadas}
                  onCheckedChange={(v) => setSoloCargadas(v === true)}
                />
                <span>Ver solo tareas cargadas ({results.length})</span>
              </label>
            </div>
            {soloCargadas && results.length === 0 ? (
              <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                No hay tareas con cantidad mayor a 0. Destildá “Ver solo tareas cargadas” para cargar una tarea.
              </div>
            ) : (
              rubros.map((r) => (
                <RubroBlock
                  key={r}
                  rubro={r}
                  obraId={draft.id}
                  cantidades={cantidades}
                  soloCargadas={soloCargadas}
                  onChange={setQty}
                  onPatchCantidades={patchCantidades}
                />
              ))
            )}
          </TabsContent>

          <TabsContent value="parametrico" className="mt-4">
            <Parametrico onApply={replaceQty} defaultM2={draft.superficie || SUPERFICIE_MODELO} />
          </TabsContent>

          <TabsContent value="pedido" className="mt-4 space-y-4">
            <PedidoTable pedido={pedido} />
            <AuditoriaPanel results={results} superficie={draft.superficie || 0} />
            <LineasSueltas sueltas={sueltas} onPatch={patchSuelta} onAdd={addSuelta} onDelete={delSuelta} />
          </TabsContent>

          <TabsContent value="mano" className="mt-4">
            <ManoObra
              labor={labor}
              tot={tot}
              cuadrillas={cuadrillas}
              duracion={duracion}
              onCuadrillasChange={(v) => setQty(CUADRILLAS_KEY, Math.max(1, Math.round(v)))}
            />
          </TabsContent>
        </Tabs>
      </div>
      <Dialog open={pdfDialogOpen} onOpenChange={setPdfDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Opciones del PDF</DialogTitle>
            <DialogDescription>
              Elegí qué secciones incluir en el informe descargable (podés omitir mano de obra o
              totales si solo necesitás el listado de materiales).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1 text-sm">
            {(
              [
                ["tareas", "Tareas computadas"],
                ["materiales", "Pedido de materiales (corralón)"],
                ["sueltas", "Líneas sueltas (flete, servicios, extras)"],
                ["manoObra", "Mano de obra (horas y costos)"],
                ["totales", "Resumen de totales"],
                ["presupuesto", "Presupuesto comercial en pesos"],
              ] as const
            ).map(([key, label]) => {
              const disabledPresupuesto = key === "presupuesto" && presupuestoConfig.items.length === 0;
              return (
                <label key={key} className={cn("flex cursor-pointer items-center gap-2.5", disabledPresupuesto && "opacity-50")}>
                  <Checkbox
                    disabled={disabledPresupuesto}
                    checked={pdfSecciones[key]}
                    onCheckedChange={(v) =>
                      setPdfSecciones((prev) => ({ ...prev, [key]: v === true }))
                    }
                  />
                  <span>
                    {label}
                    {disabledPresupuesto && " (armá ítems en la pestaña 6 primero)"}
                  </span>
                </label>
              );
            })}
          </div>
          <DialogFooter className="flex-wrap gap-2">
            {cloud.configured && cloud.session && canEditCloud(cloud.profile) && (
              <Button variant="outline" onClick={guardarPdfNube} disabled={subiendoPdf}>
                <CloudUpload className="h-4 w-4" /> {subiendoPdf ? "Subiendo…" : "Guardar en nube"}
              </Button>
            )}
            <Button
              onClick={() => void descargarPdf()}
              disabled={!Object.values(pdfSecciones).some(Boolean)}
            >
              <FileDown className="h-4 w-4" /> Descargar PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-lg">¿Qué querés compartir por WhatsApp?</DialogTitle>
            <DialogDescription className="text-xs">
              Elegí si querés mandar solo las cantidades para comprar en el corralón o el presupuesto en pesos para tu cliente.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5 py-1">
            <Button
              variant="outline"
              className="h-auto w-full justify-start gap-3 p-3.5 text-left"
              disabled={pedido.length === 0 && extras.length === 0}
              onClick={() => {
                setShareDialogOpen(false);
                void shareCorralon();
              }}
            >
              <MessageCircle className="h-5 w-5 shrink-0 text-primary" />
              <div>
                <div className="text-sm font-bold">Lista de materiales (Corralón)</div>
                <div className="text-xs font-normal text-muted-foreground">
                  Solo cantidades redondeadas, sin precios ni mano de obra.
                </div>
              </div>
            </Button>
            <Button
              variant="outline"
              className="h-auto w-full justify-start gap-3 p-3.5 text-left"
              disabled={presupuestoConfig.items.length === 0}
              onClick={() => {
                setShareDialogOpen(false);
                solicitarSharePresupuesto();
              }}
            >
              <Sparkles className="h-5 w-5 shrink-0 text-primary" />
              <div>
                <div className="text-sm font-bold">Presupuesto en pesos (Cliente)</div>
                <div className="text-xs font-normal text-muted-foreground">
                  Ítems y total final. Antes revisamos si falta algún precio o nombre.
                </div>
              </div>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <PreExportCheckDialog
        open={preCheckState.open}
        onOpenChange={(open) => setPreCheckState((s) => ({ ...s, open }))}
        modo={preCheckState.modo}
        obra={draft}
        presupuestoConfig={presupuestoConfig}
        incluyePresupuestoEnPdf={
          (preCheckState.overridePdfSecciones?.presupuesto ?? pdfSecciones.presupuesto) &&
          presupuestoConfig.items.length > 0
        }
        empresa={empresa}
        onActualizarObraNombre={(nombre) => {
          setDraft((d) => ({ ...d, nombre }));
          setDirty(true);
        }}
        onPatchPresupuestoItem={(id, patch) => {
          setPresupuestoConfig((cfg) => ({
            ...cfg,
            items: cfg.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
          }));
        }}
        onCompletarPreciosEstimados={completarPreciosPreCheck}
        onConfirmar={() => {
          if (preCheckState.modo === "pdf") {
            void ejecutarDescargaPdf(preCheckState.overridePdfSecciones);
          } else if (preCheckState.modo === "whatsapp_presupuesto") {
            sharePresupuestoWhatsapp();
          } else {
            void shareCorralon();
          }
        }}
      />
      <PrintReport obra={draft} pedido={pedido} labor={labor} tot={tot} results={results} />
    </>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={cn("rounded-xl border p-3 shadow-card", accent ? "bg-primary text-primary-foreground" : "bg-card")}>
      <div className="text-[11px] font-semibold uppercase tracking-wider opacity-70">{label}</div>
      <div className="mt-1 truncate font-display text-xl font-bold tabular sm:text-2xl">{value}</div>
    </div>
  );
}

function Settings() {
  const { settings } = useAppState();
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <Collapsible className="rounded-xl border bg-card p-4 shadow-card">
        <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 text-left">
          <div>
            <h2 className="text-base font-bold">Costos por empleado</h2>
            <p className="text-xs text-muted-foreground">
              Oficial {settings.valorHoraOficial > 0 ? fmtMoney(settings.valorHoraOficial) : "—"}/h ·
              Ayudante {settings.valorHoraAyudante > 0 ? fmtMoney(settings.valorHoraAyudante) : "—"}/h
            </p>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-3">
          <p className="text-xs text-muted-foreground">
            Valor hora de la cuadrilla según la paritaria vigente. Rige para todas las obras.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="s-of">Valor hora oficial ($)</Label>
              <Input id="s-of" type="number" min="0" inputMode="decimal" className="h-11 text-right tabular md:h-9" value={settings.valorHoraOficial || ""} placeholder="0" onChange={(e) => updateSettings({ valorHoraOficial: num(e.target.value) })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="s-ay">Valor hora ayudante ($)</Label>
              <Input id="s-ay" type="number" min="0" inputMode="decimal" className="h-11 text-right tabular md:h-9" value={settings.valorHoraAyudante || ""} placeholder="0" onChange={(e) => updateSettings({ valorHoraAyudante: num(e.target.value) })} />
            </div>
          </div>
          <div className="mt-3 border-t pt-3">
            <p className="text-xs text-muted-foreground">
              ¿Pagás por jornada? Escribí el monto del día y lo pasamos a valor hora con la jornada de{" "}
              {JORNADA_HORAS} h.
            </p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <CampoPorDia label="Pago por día al oficial" onApply={(v) => updateSettings({ valorHoraOficial: Math.round(horaDesdeDia(v) * 100) / 100 })} />
              <CampoPorDia label="Pago por día al ayudante" onApply={(v) => updateSettings({ valorHoraAyudante: Math.round(horaDesdeDia(v) * 100) / 100 })} />
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>

      <Collapsible className="rounded-xl border bg-card p-4 shadow-card">
        <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 text-left">
          <div>
            <h2 className="text-base font-bold">Parámetros de cómputo</h2>
            <p className="text-xs text-muted-foreground">
              {settings.desperdicioDiferenciado ? "Desp. diferenciado por material" : `Desperdicio ${settings.desperdicio}%`} · Bolsa {settings.bolsaCemento} kg · Barra {settings.barraHierro} m
            </p>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="s-desp">Desperdicio (%)</Label>
              <Input id="s-desp" type="number" min="0" step="1" disabled={Boolean(settings.desperdicioDiferenciado)} className="h-11 text-right tabular md:h-9" value={settings.desperdicio} onChange={(e) => updateSettings({ desperdicio: num(e.target.value) })} />
            </div>
            <div className="grid gap-1.5">
              <Label>Bolsa de cemento</Label>
              <Select value={String(settings.bolsaCemento)} onValueChange={(v) => updateSettings({ bolsaCemento: v === "25" ? 25 : 50 })}>
                <SelectTrigger className="h-11 md:h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="50">50 kg</SelectItem>
                  <SelectItem value="25">25 kg</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="s-barra">Metros por barra</Label>
              <Input id="s-barra" type="number" min="1" step="1" className="h-11 text-right tabular md:h-9" value={settings.barraHierro} onChange={(e) => updateSettings({ barraHierro: num(e.target.value) || 12 })} />
            </div>
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
            <Checkbox
              checked={Boolean(settings.desperdicioDiferenciado)}
              onCheckedChange={(v) => updateSettings({ desperdicioDiferenciado: v === true })}
            />
            <span>
              Usar desperdicio diferenciado por material (cemento 3%, áridos 5–6%, ladrillos 5–6%, acero 6–7%, cerámicos 7–8%, mallas/nylon 10%).
            </span>
          </label>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}

/** Entrada de "cuánto pagamos por día": la empresa decide el monto, la app lo pasa a hora. */
function CampoPorDia({ label, onApply }: { label: string; onApply: (montoPorDia: number) => void }) {
  const [dia, setDia] = useState("");
  const aplicar = () => {
    const v = num(dia);
    if (v <= 0) {
      toast.error(`Escribí cuánto se paga por día (${label.toLowerCase()}).`);
      return;
    }
    onApply(v);
    toast.success(`${label}: ${fmtMoney(v)} por día = ${fmtNum(horaDesdeDia(v))} $/hora`);
  };
  return (
    <div className="grid gap-1.5">
      <Label>{label} ($)</Label>
      <div className="flex gap-2">
        <Input type="number" min="0" inputMode="decimal" aria-label={`${label} en pesos por día`} className="h-11 text-right tabular md:h-9" value={dia} placeholder="0" onChange={(e) => setDia(e.target.value)} onKeyDown={(e) => e.key === "Enter" && aplicar()} />
        <Button variant="outline" size="sm" className="h-11 shrink-0 px-3 md:h-9" onClick={aplicar}>
          A valor hora
        </Button>
      </div>
    </div>
  );
}

/** Escala UOCRA como referencia: nunca pisa lo que carga la empresa. */
function UocraReference() {
  const { settings } = useAppState();
  const [zona, setZona] = useState<ZonaSalarial>("A");
  const [conCargas, setConCargas] = useState(false);

  const usar = (clave: string, rol: "oficial" | "ayudante", hora: number) => {
    const v = Math.round(hora * 100) / 100;
    updateSettings(rol === "oficial" ? { valorHoraOficial: v } : { valorHoraAyudante: v });
    toast.success(`${rol === "oficial" ? "Valor hora oficial" : "Valor hora ayudante"}: ${fmtMoney(v)} (referencia ${clave.replace(/_/g, " ")})`);
  };

  return (
    <Collapsible className="rounded-xl border bg-card p-4 shadow-card">
      <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 text-left">
        <div>
          <h2 className="text-base font-bold">Referencia UOCRA por día</h2>
          <p className="text-xs text-muted-foreground">
            Escala CCT 76/75 ({EDICION_REFERENCIAS}) · Zona {zona}
          </p>
        </div>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Jornada de {JORNADA_HORAS} h. Es una guía: cada empresa paga lo que decide, y el valor que cargás arriba siempre manda.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:w-80">
          <div className="grid gap-1.5">
            <Label>Zona salarial</Label>
            <Select value={zona} onValueChange={(v) => setZona(v as ZonaSalarial)}>
              <SelectTrigger className="h-11 md:h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ZONAS_SALARIALES.map((z) => <SelectItem key={z.clave} value={z.clave}>{z.etiqueta}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>Base del cálculo</Label>
            <Select value={conCargas ? "cargas" : "jornal"} onValueChange={(v) => setConCargas(v === "cargas")}>
              <SelectTrigger className="h-11 md:h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="jornal">Solo jornal</SelectItem>
                <SelectItem value="cargas">Con cargas ({COEFICIENTE_CARGAS_SOCIALES}×)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[420px] text-sm">
          <thead className="bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Categoría</th>
              <th className="px-3 py-2 text-right">Por día</th>
              <th className="px-3 py-2 text-right">Usar como</th>
            </tr>
          </thead>
          <tbody className="tabular">
            {CATEGORIAS_UOCRA.map((c) => {
              const dia = valorDia(c, zona, conCargas);
              const hora = valorHora(c, zona, conCargas);
              if (!dia) return null;
              return (
                <tr key={c.clave} className="border-t">
                  <td className="px-3 py-2">
                    {c.nombre}
                    <span className="block text-xs text-muted-foreground">
                      {hora ? `${fmtMoney(hora)} por hora` : "sueldo mensual, sin valor hora"}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right font-semibold">{fmtMoney(dia)}</td>
                  <td className="px-3 py-2">
                    {hora ? (
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" className="h-11 px-3 text-xs md:h-8 md:px-2" onClick={() => usar(c.clave, "oficial", hora)} disabled={Math.round(settings.valorHoraOficial * 100) === Math.round(hora * 100)}>
                          oficial
                        </Button>
                        <Button variant="ghost" size="sm" className="h-11 px-3 text-xs md:h-8 md:px-2" onClick={() => usar(c.clave, "ayudante", hora)} disabled={Math.round(settings.valorHoraAyudante * 100) === Math.round(hora * 100)}>
                          ayudante
                        </Button>
                      </div>
                    ) : (
                      <span className="block text-right text-xs text-muted-foreground">no aplica</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{CERP_AR_LICENCIA}</p>
      </CollapsibleContent>
    </Collapsible>
  );
}

function RubroBlock({
  rubro,
  obraId,
  cantidades,
  soloCargadas,
  onChange,
  onPatchCantidades,
}: {
  rubro: RubroKey;
  obraId: string;
  cantidades: Cantidades;
  soloCargadas: boolean;
  onChange: (id: string, v: number) => void;
  onPatchCantidades: (patch: Cantidades) => void;
}) {
  const allTasks = TAREAS.filter((t) => t.rubro === rubro);
  const tasks = soloCargadas ? allTasks.filter((t) => (cantidades[t.id] ?? 0) > 0) : allTasks;
  const activas = allTasks.filter((t) => (cantidades[t.id] ?? 0) > 0).length;
  const [paqExtM2, setPaqExtM2] = useState("");
  const [paqIntM2, setPaqIntM2] = useState("");

  if (soloCargadas && tasks.length === 0) return null;

  const aplicarPaqueteExt = () => {
    const v = num(paqExtM2);
    if (v <= 0) {
      toast.error("Ingresá los m² para el paquete exterior.");
      return;
    }
    onPatchCantidades({ azotado_ext: v, grueso_ext: v, fino_ext: v });
    toast.success(`Cargados ${fmtNum(v)} m² en Azotado + Grueso + Fino exterior.`);
  };

  const aplicarPaqueteInt = () => {
    const v = num(paqIntM2);
    if (v <= 0) {
      toast.error("Ingresá los m² para el paquete interior.");
      return;
    }
    onPatchCantidades({ grueso_int: v, fino_int: v });
    toast.success(`Cargados ${fmtNum(v)} m² en Grueso + Fino interior.`);
  };

  const importarPintura = () => {
    const cielorraso =
      (cantidades["cielorraso_cal"] ?? 0) +
      (cantidades["cielorraso_armado"] ?? 0) +
      (cantidades["enlucido_yeso"] ?? 0) +
      (cantidades["cielorraso_durlock"] ?? 0);
    const intM2 = (cantidades["fino_int"] || cantidades["grueso_int"] || 0) + cielorraso;
    const extM2 = cantidades["fino_ext"] || cantidades["revoque_texturado"] || cantidades["grueso_ext"] || 0;
    if (intM2 <= 0 && extM2 <= 0) {
      toast.error("Cargá primero m² en Revoques o Cielorrasos para poder importarlos.");
      return;
    }
    const patch: Cantidades = {};
    if (intM2 > 0) patch["pintura_latex_int"] = Math.round(intM2 * 100) / 100;
    if (extM2 > 0) patch["pintura_latex_ext"] = Math.round(extM2 * 100) / 100;
    onPatchCantidades(patch);
    toast.success("Superficies importadas desde Revoques y Cielorrasos.");
  };

  return (
    <Collapsible defaultOpen={rubro === "mamposteria" || (soloCargadas && tasks.length > 0)} className="overflow-hidden rounded-xl border bg-card shadow-card">
      <CollapsibleTrigger className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-4 text-left">
        <span className="flex min-w-0 items-center gap-3">
          <span className="hatch h-8 w-1.5 shrink-0 rounded-full" />
          <span className="truncate font-display text-lg font-bold">{RUBROS[rubro]}</span>
        </span>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          {activas > 0 && <span className="rounded-full bg-accent px-2 py-0.5 font-semibold text-accent-foreground">{activas} cargada{activas > 1 ? "s" : ""}</span>}
          <span>{allTasks.length} tarea{allTasks.length > 1 ? "s" : ""}</span>
          <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="divide-y border-t">
        {rubro === "revoques" && (
          <div className="flex flex-wrap items-center gap-3 bg-muted/30 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-muted-foreground">Paquete muro ext.:</span>
              <Input type="number" min="0" step="1" inputMode="decimal" className="h-7 w-20 text-right text-xs tabular" placeholder="m²" value={paqExtM2} onChange={(e) => setPaqExtM2(e.target.value)} />
              <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-[11px]" onClick={aplicarPaqueteExt}>
                Azotado + Grueso + Fino
              </Button>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-muted-foreground">Paquete muro int.:</span>
              <Input type="number" min="0" step="1" inputMode="decimal" className="h-7 w-20 text-right text-xs tabular" placeholder="m²" value={paqIntM2} onChange={(e) => setPaqIntM2(e.target.value)} />
              <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-[11px]" onClick={aplicarPaqueteInt}>
                Grueso + Fino
              </Button>
            </div>
          </div>
        )}
        {rubro === "pintura" && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/30 px-4 py-2.5 text-xs">
            <span className="text-muted-foreground">¿Ya computaste revoques y cielorrasos?</span>
            <Button type="button" variant="outline" size="sm" className="h-7 px-2.5 text-xs" onClick={importarPintura}>
              <Sparkles className="h-3.5 w-3.5" /> Importar m² desde Revoques / Cielorrasos
            </Button>
          </div>
        )}
        {tasks.map((t) => (
          <TaskRow
            key={t.id}
            taskId={t.id}
            obraId={obraId}
            value={cantidades[t.id] ?? 0}
            cantidades={cantidades}
            onChange={(v) => onChange(t.id, v)}
            onChangeKey={onChange}
          />
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}

function TaskRow({
  taskId,
  obraId,
  value,
  cantidades,
  onChange,
  onChangeKey,
}: {
  taskId: string;
  obraId: string;
  value: number;
  cantidades: Cantidades;
  onChange: (v: number) => void;
  onChangeKey: (id: string, v: number) => void;
}) {
  const { settings } = useAppState();
  const task = TAREAS.find((t) => t.id === taskId);
  const [open, setOpen] = useState(false);
  const [dimOpen, setDimOpen] = useState(false);
  const [notaOpen, setNotaOpen] = useState(false);
  if (!task) return null;
  const esPlatea = task.id === "platea_h21";
  const usaH17 = Boolean(task.materiales.hormigon_h17);
  const plateaOpts = plateaOptionsFromCantidades(cantidades);
  const plateaModo = cantidades[PLATEA_MODO_KEY] ?? 0;
  const plateaForma = cantidades[PLATEA_FORMA_KEY] ?? 0; // 0 = rectangular, 1 = directa
  const plateaRect = esPlatea && plateaForma === 0;
  const plateaVols = esPlatea ? calcPlateaVolumes(value, plateaOpts) : null;
  const h17Modo = cantidades[H17_MODO_KEY] ?? 0;
  const h17Dosaje = h17DosajeFromCantidades(cantidades);
  const usaPendienteTecho = TAREAS_TECHO_PENDIENTE.has(task.id);
  const pendienteRaw = cantidades[techoPendienteKey(task.id)] ?? 0;
  const pendienteTecho = typeof pendienteRaw === "number" && Number.isFinite(pendienteRaw) && pendienteRaw > 0 ? pendienteRaw : 0;
  const esExcavacion = task.id === "excavacion_zanjas" || task.id === "excavacion_masiva";
  const soportaDim = !esPlatea && (task.unidad === "m²" || task.unidad === "m³" || task.unidad === "ml");
  const conAberturasDim =
    task.rubro === "revoques" ||
    task.rubro === "revestimientos" ||
    task.rubro === "mamposteria" ||
    task.rubro === "pintura";
  const espBase = TAREAS_ESPESOR_BASE[task.id];
  const manosBase = TAREAS_PINTURA_MANOS_BASE[task.id];
  const espActual = cantidades[taskEspesorKey(task.id)] ?? espBase;
  const manosActual = cantidades[taskManosKey(task.id)] ?? manosBase;
  const zocaloPegamento = task.id === "zocalo_granitico" && (cantidades[ZOCALO_PEGAMENTO_KEY] ?? 0) === 1;
  const ventanaMedida = cantidades[VENTANA_MEDIDA_KEY] ?? 0;
  const despRaw = cantidades[taskDespKey(task.id)];
  const despMostrado = despRaw !== undefined ? despRaw : settings.desperdicio;
  const taskOpts = taskOptionsFromCantidades(task.id, cantidades, usaH17 ? h17Dosaje : undefined);
  const r = calcTask(
    task,
    value,
    settings,
    esPlatea ? { platea: plateaOpts } : taskOpts,
  );
  const tierraEsponjadaLine = esExcavacion ? r.materiales.find((m) => m.key === "tierra_esponjada") : undefined;
  const plateaEtiquetaHormigon =
    plateaModo === 1 ? "H-21 en obra" : plateaModo === 2 ? "1:3:3 en obra" : "H21 elaborado";
  const plateaTieneEnc = (plateaOpts.encMl ?? 0) > 0;
  const tituloTarea = esPlatea
    ? `Platea ${plateaEtiquetaHormigon} (esp. ${fmtNum(plateaOpts.espesorCm ?? 10, 1)} cm${
        plateaTieneEnc
          ? `, encad. ${fmtNum(plateaOpts.encMl ?? 0, 1)} ml de ${fmtNum(plateaOpts.encAnchoCm ?? 15, 0)}×${fmtNum(plateaOpts.encAltoCm ?? 20, 0)} cm`
          : ", sin encadenado"
      })`
    : task.nombre;
  const actualizarPlateaDim = (nextAncho: number, nextLargo: number) => {
    if (nextAncho > 0 && nextLargo > 0) {
      onChange(Math.round(nextAncho * nextLargo * 100) / 100);
    } else {
      onChange(0);
    }
  };
  return (
    <div className={cn("px-4 py-3", value > 0 && "bg-accent/30")}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="flex min-w-0 items-start gap-1.5">
          <button type="button" onClick={() => setOpen((o) => !o)} className="min-w-0 flex-1 text-left">
            <span className="flex items-center gap-1.5 text-sm font-medium">
              <span className="truncate">{tituloTarea}</span>
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {value > 0 ? `${fmtNum(r.horasOficial, 1)} h oficial · ${fmtNum(r.horasAyudante, 1)} h ayudante` : "Ver coeficientes"}
            </span>
          </button>
          {task.nota && !esPlatea && (
            <button
              type="button"
              title={task.nota}
              onClick={() => setNotaOpen((v) => !v)}
              className="mt-0.5 shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Ver nota técnica"
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <QtyStepperInput
            value={value}
            unidad={task.unidad}
            ariaLabel={`Cantidad ${tituloTarea}`}
            disabled={plateaRect}
            title={plateaRect ? "Calculado automáticamente desde Ancho × Largo" : undefined}
            onChange={onChange}
          />
          {soportaDim && (
            <Button
              type="button"
              variant={dimOpen ? "secondary" : "ghost"}
              size="icon"
              className="h-9 w-9 shrink-0"
              title="Calculadora dimensional (Largo × Ancho × Alto)"
              aria-label={`Calculadora dimensional para ${tituloTarea}`}
              onClick={() => setDimOpen((v) => !v)}
            >
              <Calculator className="h-4 w-4" />
            </Button>
          )}
        </div>
        <Button variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={() => setOpen((o) => !o)}>
          {open ? "Ocultar" : "Detalle"}
        </Button>
      </div>
      {notaOpen && task.nota && (
        <p className="mt-2 rounded-md border bg-muted/40 px-2.5 py-1.5 text-xs text-muted-foreground">
          {task.nota}
        </p>
      )}
      {dimOpen && soportaDim && (
        <MiniCalcDimensional
          obraId={obraId}
          taskId={task.id}
          unidad={task.unidad as "m²" | "m³" | "ml"}
          conAberturas={conAberturasDim}
          onApplyTotal={onChange}
        />
      )}
      {esPlatea && (
        <div className="mt-3 space-y-3 rounded-lg border bg-background/80 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-md border bg-muted/50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  onChangeKey(PLATEA_FORMA_KEY, 0);
                  actualizarPlateaDim(plateaOpts.ancho ?? 0, plateaOpts.largo ?? 0);
                }}
                className={cn(
                  "rounded px-2.5 py-1 font-medium transition-colors",
                  plateaForma === 0 ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                Medidas rectangulares
              </button>
              <button
                type="button"
                onClick={() => onChangeKey(PLATEA_FORMA_KEY, 1)}
                className={cn(
                  "rounded px-2.5 py-1 font-medium transition-colors",
                  plateaForma === 1 ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                Superficie directa (m²)
              </button>
            </div>
            <span className="text-[11px] text-muted-foreground">
              {plateaForma === 0
                ? "El campo m² se calcula automáticamente con Ancho × Largo."
                : "Ideal para plateas en L o formas irregulares."}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {plateaForma === 0 && (
              <>
                <div className="grid gap-1">
                  <Label htmlFor="platea-ancho" className="text-xs">Ancho (m)</Label>
                  <Input
                    id="platea-ancho"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="1"
                    className="h-9 text-right tabular"
                    value={plateaOpts.ancho || ""}
                    placeholder="0"
                    onChange={(e) => {
                      const v = num(e.target.value);
                      onChangeKey(PLATEA_ANCHO_KEY, v);
                      actualizarPlateaDim(v, plateaOpts.largo ?? 0);
                    }}
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="platea-largo" className="text-xs">Largo (m)</Label>
                  <Input
                    id="platea-largo"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="1"
                    className="h-9 text-right tabular"
                    value={plateaOpts.largo || ""}
                    placeholder="0"
                    onChange={(e) => {
                      const v = num(e.target.value);
                      onChangeKey(PLATEA_LARGO_KEY, v);
                      actualizarPlateaDim(plateaOpts.ancho ?? 0, v);
                    }}
                  />
                </div>
              </>
            )}
            <div className="grid gap-1">
              <Label htmlFor="platea-espesor" className="text-xs">Espesor losa (cm)</Label>
              <Input
                id="platea-espesor"
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                className="h-9 text-right tabular"
                value={cantidades[PLATEA_ESPESOR_KEY] ?? ""}
                placeholder="10"
                onChange={(e) => onChangeKey(PLATEA_ESPESOR_KEY, num(e.target.value))}
              />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Tipo de hormigón</Label>
              <Select value={String(plateaModo)} onValueChange={(v) => onChangeKey(PLATEA_MODO_KEY, Number(v))}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Elaborado H21</SelectItem>
                  <SelectItem value="1">En obra H-21 (350 kg cem/m³)</SelectItem>
                  <SelectItem value="2">En obra 1:3:3 (300 kg cem/m³)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 border-t pt-3 sm:grid-cols-5">
            <div className="grid gap-1">
              <Label htmlFor="platea-enc-ml" className="text-xs">Encadenado / vigas (ml)</Label>
              <Input
                id="platea-enc-ml"
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                className="h-9 text-right tabular"
                value={cantidades[PLATEA_ENC_ML_KEY] || ""}
                placeholder="0"
                onChange={(e) => onChangeKey(PLATEA_ENC_ML_KEY, num(e.target.value))}
              />
            </div>
            <div className={cn("grid gap-1", !plateaTieneEnc && "opacity-45")}>
              <Label htmlFor="platea-enc-ancho" className="text-xs">Ancho viga (cm)</Label>
              <Input
                id="platea-enc-ancho"
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                disabled={!plateaTieneEnc}
                className="h-9 text-right tabular"
                value={cantidades[PLATEA_ENC_ANCHO_KEY] ?? ""}
                placeholder="15"
                onChange={(e) => onChangeKey(PLATEA_ENC_ANCHO_KEY, num(e.target.value))}
              />
            </div>
            <div className={cn("grid gap-1", !plateaTieneEnc && "opacity-45")}>
              <Label htmlFor="platea-enc-alto" className="text-xs">Alto viga total (cm)</Label>
              <Input
                id="platea-enc-alto"
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                disabled={!plateaTieneEnc}
                className="h-9 text-right tabular"
                value={cantidades[PLATEA_ENC_ALTO_KEY] ?? ""}
                placeholder="20"
                onChange={(e) => onChangeKey(PLATEA_ENC_ALTO_KEY, num(e.target.value))}
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="platea-desp" className="text-xs">Desperdicio H° (%)</Label>
              <Input
                id="platea-desp"
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                className="h-9 text-right tabular"
                value={cantidades[PLATEA_DESP_KEY] ?? ""}
                placeholder="7"
                onChange={(e) => onChangeKey(PLATEA_DESP_KEY, num(e.target.value))}
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="platea-solape" className="text-xs">Solape malla (%)</Label>
              <Input
                id="platea-solape"
                type="number"
                inputMode="decimal"
                min="0"
                max="50"
                step="1"
                className="h-9 text-right tabular"
                value={cantidades[PLATEA_SOLAPE_MALLA_KEY] ?? ""}
                placeholder="12"
                onChange={(e) => onChangeKey(PLATEA_SOLAPE_MALLA_KEY, num(e.target.value))}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-2.5 text-xs">
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox
                checked={Boolean(plateaOpts.incluyeEncofrado)}
                onCheckedChange={(v) => onChangeKey(PLATEA_ENCOFRADO_KEY, v === true ? 1 : 0)}
              />
              <span>Incluir encofrado perimetral (tablas, tirantes y clavos)</span>
            </label>
            {plateaModo === 0 && (
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox
                  checked={Boolean(plateaOpts.incluyeBomba)}
                  onCheckedChange={(v) => onChangeKey(PLATEA_BOMBA_KEY, v === true ? 1 : 0)}
                />
                <span>Incluye servicio de bomba pluma</span>
              </label>
            )}
          </div>

          {value > 0 && plateaVols && (
            <div className="space-y-1.5">
              <p className="rounded-md bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground tabular">
                Losa: <b className="text-foreground">{fmtNum(plateaVols.volLosa, 2)} m³</b>
                {plateaVols.volEnc > 0 && (
                  <>
                    {" "}· Encadenado ({fmtNum(plateaVols.encBajoLosaCm, 1)} cm bajo losa): <b className="text-foreground">{fmtNum(plateaVols.volEnc, 2)} m³</b>
                  </>
                )}{" "}
                · Desp. {fmtNum(plateaOpts.desperdicioPct ?? 7, 0)}% →{" "}
                Total hormigón: <b className="text-foreground">{fmtNum(plateaVols.volTotal, 2)} m³</b>
                {plateaOpts.dosaje ? " (desglosado en cemento, arena, piedra y agua)" : ""}
              </p>
              {(plateaOpts.espesorCm ?? 10) > 25 && (
                <p className="flex items-center gap-1.5 rounded-md border border-status-acopio/40 bg-status-acopio/10 px-2.5 py-1.5 text-xs text-foreground">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-status-acopio" />
                  <span>
                    Espesor de losa inusualmente alto ({fmtNum(plateaOpts.espesorCm ?? 10, 1)} cm). Para plateas residenciales lo habitual es 10–18 cm; verificá el valor cargado.
                  </span>
                </p>
              )}
            </div>
          )}
        </div>
      )}
      {usaH17 && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Hormigón H17:</span>
          <Select value={String(h17Modo)} onValueChange={(v) => onChangeKey(H17_MODO_KEY, Number(v))}>
            <SelectTrigger className="h-8 w-56 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="0">Elaborado H17 (m³)</SelectItem>
              <SelectItem value="1">En obra 1:3:3 (desglosado)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
      {usaPendienteTecho && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Label htmlFor={`pend-${task.id}`} className="text-xs">Pendiente de cubierta (%):</Label>
          <Input
            id={`pend-${task.id}`}
            type="number"
            min="0"
            max="150"
            step="1"
            inputMode="decimal"
            className="h-8 w-20 text-right text-xs tabular"
            value={pendienteTecho || ""}
            placeholder="0"
            onChange={(e) => onChangeKey(techoPendienteKey(task.id), num(e.target.value))}
          />
          {pendienteTecho > 0 && value > 0 && (
            <span className="rounded bg-muted px-2 py-0.5 text-[11px] tabular text-foreground">
              Superficie real inclinada: <b>{fmtNum(r.cantidad, 2)} m²</b> (×{fmtNum(factorPendienteTecho(pendienteTecho), 3)})
            </span>
          )}
        </div>
      )}
      {!esPlatea && (value > 0 || espBase || manosBase || task.id === "zocalo_granitico" || task.id === "ventana_aluminio") && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {espBase && (
            <div className="flex items-center gap-1.5">
              <span>Espesor:</span>
              <Select value={String(espActual)} onValueChange={(v) => onChangeKey(taskEspesorKey(task.id), Number(v))}>
                <SelectTrigger className="h-7 w-24 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(task.id === "contrapiso" ? [8, 10, 12, 15] : [2, 2.5, 3, 4]).map((cm) => (
                    <SelectItem key={cm} value={String(cm)}>{fmtNum(cm, 1)} cm</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {manosBase && (
            <div className="flex items-center gap-1.5">
              <span>Manos:</span>
              <Select value={String(manosActual)} onValueChange={(v) => onChangeKey(taskManosKey(task.id), Number(v))}>
                <SelectTrigger className="h-7 w-28 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="2">2 manos</SelectItem>
                  <SelectItem value="3">3 manos</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {task.id === "zocalo_granitico" && (
            <div className="flex items-center gap-1.5">
              <span>Colocación:</span>
              <Select value={zocaloPegamento ? "1" : "0"} onValueChange={(v) => onChangeKey(ZOCALO_PEGAMENTO_KEY, Number(v))}>
                <SelectTrigger className="h-7 w-44 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Mezcla tradicional</SelectItem>
                  <SelectItem value="1">Pegamento cementicio</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {task.id === "ventana_aluminio" && (
            <div className="flex items-center gap-1.5">
              <span>Medida estándar:</span>
              <Select value={String(ventanaMedida)} onValueChange={(v) => onChangeKey(VENTANA_MEDIDA_KEY, Number(v))}>
                <SelectTrigger className="h-7 w-48 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {VENTANA_MEDIDAS.map((m) => (
                    <SelectItem key={m.value} value={String(m.value)}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {value > 0 && (
            <div className="flex items-center gap-1.5">
              <span>Desperdicio:</span>
              <Input
                aria-label={`Desperdicio % ${tituloTarea}`}
                type="number"
                min="0"
                max="50"
                step="1"
                className="h-7 w-16 text-right text-xs tabular"
                value={despMostrado}
                onChange={(e) => onChangeKey(taskDespKey(task.id), num(e.target.value))}
              />
              <span>%</span>
              {(task.id === "piso_cer_int" || task.id === "piso_cer_ext") && (
                <>
                  <Button type="button" variant={despMostrado === 10 ? "secondary" : "ghost"} size="sm" className="h-6 px-1.5 text-[10px]" onClick={() => onChangeKey(taskDespKey(task.id), 10)}>
                    Recta 10%
                  </Button>
                  <Button type="button" variant={despMostrado === 15 ? "secondary" : "ghost"} size="sm" className="h-6 px-1.5 text-[10px]" onClick={() => onChangeKey(taskDespKey(task.id), 15)}>
                    Diagonal 15%
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}
      {esExcavacion && value > 0 && tierraEsponjadaLine && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {(() => {
            const vq = toCommercial("tierra_esponjada", tierraEsponjadaLine.cantidad, settings);
            return (
              <span className="rounded-md bg-muted px-2 py-1 text-[11px] tabular text-foreground">
                Volumen esponjado: <b>{fmtNum(tierraEsponjadaLine.cantidad, 2)} m³</b> →{" "}
                <b>{fmtNum(vq.cantidad, 0)} {vq.unidad}</b>
              </span>
            );
          })()}
        </div>
      )}
      {open && (
        <div className="mt-3 space-y-3">
          <div className="space-y-1.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Materiales
            </h4>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-xs">
                <thead className="bg-muted text-left text-muted-foreground">
                  <tr>
                    <th className="px-2 py-1.5">Insumo</th>
                    <th className="px-2 py-1.5 text-right">Por {task.unidad}</th>
                    <th className="px-2 py-1.5 text-right">Teórico</th>
                    <th className="px-2 py-1.5 text-right">Comercial</th>
                  </tr>
                </thead>
                <tbody className="tabular">
                  {r.materiales.map((m) => {
                    const c = toCommercial(m.key, m.cantidad, settings);
                    const coefDisplay = value > 0 ? m.cantidad / value : 0;
                    const aridoM3 =
                      MATERIALES[m.key].densidadKgM3 && MATERIALES[m.key].unidad === "kg"
                        ? m.cantidad / (MATERIALES[m.key].densidadKgM3 ?? 1600)
                        : undefined;
                    return (
                      <tr key={m.key} className="border-t">
                        <td className="px-2 py-1.5">{MATERIALES[m.key].nombre}</td>
                        <td className="px-2 py-1.5 text-right text-muted-foreground">
                          {value > 0 ? `${fmtNum(coefDisplay, 3)} ${MATERIALES[m.key].unidad}` : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          {fmtNum(m.cantidad, 2)} {MATERIALES[m.key].unidad}
                          {aridoM3 !== undefined && m.cantidad > 0 && (
                            <span className="block text-[10px] text-muted-foreground">
                              ≈ {fmtNum(aridoM3, 2)} m³ · pedir {fmtNum(Math.ceil(aridoM3 * 2) / 2, 1)} m³
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-right font-semibold">
                          {value > 0 ? `${fmtNum(c.cantidad)} ${c.unidad}` : `0 ${c.unidad}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Mano de obra
            </h4>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-xs">
                <thead className="bg-muted text-left text-muted-foreground">
                  <tr>
                    <th className="px-2 py-1.5">Categoría</th>
                    <th className="px-2 py-1.5 text-right">Por {task.unidad}</th>
                    <th className="px-2 py-1.5 text-right">Total (hs)</th>
                    <th className="px-2 py-1.5 text-right">Jornales ({JORNADA_HORAS} h)</th>
                  </tr>
                </thead>
                <tbody className="tabular">
                  <tr className="border-t">
                    <td className="px-2 py-1.5">Oficial</td>
                    <td className="px-2 py-1.5 text-right text-muted-foreground">{fmtNum(task.oficial, 2)} h</td>
                    <td className="px-2 py-1.5 text-right">{fmtNum(r.horasOficial, 1)} h</td>
                    <td className="px-2 py-1.5 text-right font-semibold">{fmtNum(r.horasOficial / JORNADA_HORAS, 2)} j</td>
                  </tr>
                  <tr className="border-t">
                    <td className="px-2 py-1.5">Ayudante</td>
                    <td className="px-2 py-1.5 text-right text-muted-foreground">{fmtNum(task.ayudante, 2)} h</td>
                    <td className="px-2 py-1.5 text-right">{fmtNum(r.horasAyudante, 1)} h</td>
                    <td className="px-2 py-1.5 text-right font-semibold">{fmtNum(r.horasAyudante / JORNADA_HORAS, 2)} j</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Parametrico({ onApply, defaultM2 }: { onApply: (c: Cantidades) => void; defaultM2: number }) {
  const [m2, setM2] = useState(defaultM2);
  useEffect(() => setM2(defaultM2), [defaultM2]);
  const q = parametric(m2);
  const rows = TAREAS.filter((t) => (q[t.id] ?? 0) > 0);
  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="space-y-4 rounded-xl border bg-secondary p-5 text-secondary-foreground shadow-card">
        <Sparkles className="h-6 w-6 text-primary" />
        <h3 className="font-display text-xl font-bold">Presupuesto rápido llave en mano</h3>
        <p className="text-sm opacity-75">
          Proyecta las cantidades del proyecto modelo de la planilla ({fmtNum(SUPERFICIE_MODELO)} m²: platea H21, mampostería portante y de cerramiento, revoques, encadenados, losa y chapa) a la superficie que ingreses.
        </p>
        <div className="grid gap-1.5">
          <Label htmlFor="p-m2" className="text-secondary-foreground">Superficie cubierta (m²)</Label>
          <Input id="p-m2" type="number" min="0" step="1" className="bg-background text-foreground" value={m2 || ""} onChange={(e) => setM2(num(e.target.value))} />
        </div>
        <Button
          className="w-full"
          disabled={m2 <= 0}
          onClick={() => {
            onApply(q);
            toast.success("Cantidades cargadas en el cómputo analítico");
          }}
        >
          Usar estas cantidades
        </Button>
        <p className="text-xs opacity-60">Reemplaza las cantidades actuales. Después podés ajustarlas tarea por tarea.</p>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card shadow-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Tarea</th>
              <th className="px-3 py-2 text-right">Modelo</th>
              <th className="px-3 py-2 text-right">Proyectado</th>
            </tr>
          </thead>
          <tbody className="tabular">
            {rows.map((t) => (
              <tr key={t.id} className="border-t">
                <td className="px-3 py-2">{t.nombre}</td>
                <td className="px-3 py-2 text-right text-muted-foreground">{fmtNum(t.modelo)} {t.unidad}</td>
                <td className="px-3 py-2 text-right font-semibold">{fmtNum(q[t.id] ?? 0)} {t.unidad}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PedidoTable({ pedido }: { pedido: ReturnType<typeof consolidate> }) {
  const { settings } = useAppState();
  const setPrecio = (key: MaterialKey, v: number) =>
    updateSettings({ precios: { ...settings.precios, [key]: v } });

  const sugerir = () => {
    const sugeridos = preciosSugeridos(settings);
    const cargables = pedido.filter((l) => sugeridos[l.key]);
    if (cargables.length === 0) {
      toast.info("Estos materiales ya tienen precio o no hay referencia publicada.");
      return;
    }
    updateSettings({ precios: { ...settings.precios, ...sugeridos } });
    toast.success(
      `Precios de referencia cargados en ${cargables.length} materiales (edición ${EDICION_REFERENCIAS}). Cambialos si tu corralón cotiza distinto.`,
    );
  };

  const total = pedido.reduce((s, l) => s + l.costo, 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 rounded-xl border bg-card p-3 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          El precio se carga por unidad comercial (bolsa, tonelada, barra). Lo que pongas acá es lo que vale: la referencia es orientativa.
        </p>
        <Button variant="secondary" onClick={sugerir} disabled={pedido.length === 0}>
          <Sparkles className="h-4 w-4" /> Sugerir precios de referencia
        </Button>
      </div>
      {pedido.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">Cargá cantidades en el cómputo analítico para armar el pedido.</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-secondary text-left text-xs uppercase tracking-wider text-secondary-foreground">
              <tr>
                <th className="px-3 py-2.5">Material</th>
                <th className="px-3 py-2.5 text-right">Cantidad base</th>
                <th className="px-3 py-2.5 text-right">A pedir</th>
                <th className="px-3 py-2.5">Marca sugerida</th>
                <th className="px-3 py-2.5 text-right">Referencia</th>
                <th className="px-3 py-2.5 text-right">Precio unit. ($)</th>
                <th className="px-3 py-2.5 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {pedido.map((l) => {
                const ref = referenciaDe(l.key);
                const refPrecio = ref ? Math.round(precioComercial(l.key, ref.precioUnidadBase, settings) * 100) / 100 : 0;
                const cargado = settings.precios[l.key] ?? 0;
                return (
                  <tr key={l.key} className="border-t">
                    <td className="px-3 py-2 font-medium">
                      {MATERIALES[l.key].nombre}
                      {ref?.nota && <span className="block text-[11px] font-normal text-muted-foreground">{ref.nota}</span>}
                    </td>
                    <td className="px-3 py-2 text-right text-muted-foreground">
                      {fmtNum(l.base)} {MATERIALES[l.key].unidad}
                      {l.m3 !== undefined && (
                        <span className="block text-[11px]">
                          ≈ {fmtNum(l.m3, 2)} m³ · pedir {fmtNum(Math.ceil(l.m3 * 2) / 2, 1)} m³
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right font-bold">{fmtNum(l.comercial.cantidad)} <span className="font-normal text-muted-foreground">{l.comercial.unidad}</span></td>
                    <td className="px-3 py-2 text-muted-foreground">{MATERIALES[l.key].marca ?? "—"}</td>
                    <td className="px-3 py-2 text-right">
                      {refPrecio > 0 ? (
                        <button type="button" title="Usar este precio de referencia" onClick={() => setPrecio(l.key, refPrecio)} className={cn("rounded-md px-2 py-1 text-right underline decoration-dotted underline-offset-4 hover:bg-accent", cargado > 0 ? "text-muted-foreground" : "font-semibold text-primary")}>
                          {fmtMoney(refPrecio)}
                        </button>
                      ) : (
                        <span className="text-muted-foreground">sin dato</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Input
                        aria-label={`Precio ${MATERIALES[l.key].nombre}`}
                        type="number"
                        min="0"
                        className="ml-auto h-11 w-32 text-right tabular md:h-9"
                        value={cargado || ""}
                        placeholder="0"
                        onChange={(e) => setPrecio(l.key, num(e.target.value))}
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-semibold">{l.costo > 0 ? fmtMoney(l.costo) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-primary">
                <td className="px-3 py-3 font-display text-base font-bold" colSpan={6}>Total materiales</td>
                <td className="px-3 py-3 text-right font-display text-base font-bold">{fmtMoney(total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

function AuditoriaPanel({ results, superficie }: { results: ReturnType<typeof calcAll>; superficie: number }) {
  const { settings } = useAppState();
  if (results.length === 0) return null;
  const a = auditoriaPorM2(results, settings, superficie);
  const items = [
    { label: "Áridos totales (flete)", val: `${fmtNum(a.m3AridosTotales, 2)} m³`, ref: `≈ ${fmtNum(a.pesoAridosTon, 2)} t` },
    ...(superficie > 0
      ? [
          { label: "Cemento / m²", val: `${fmtNum(a.cementoKgM2, 1)} kg`, ref: "Ref. 100–145 kg/m²" },
          { label: "Cal / m²", val: `${fmtNum(a.calKgM2, 1)} kg`, ref: "Ref. 40–65 kg/m²" },
          { label: "Acero / m²", val: `${fmtNum(a.aceroKgM2, 1)} kg`, ref: "Ref. 20–28 kg/m²" },
          { label: "Mano de obra / m²", val: `${fmtNum(a.horasTotalesM2, 1)} h`, ref: "Ref. 22–30 h/m²" },
        ]
      : []),
  ];
  return (
    <div className="rounded-xl border bg-card p-4 shadow-card">
      <h2 className="text-sm font-bold">Auditoría rápida y volumen de flete</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {superficie > 0
          ? `Indicadores calculados sobre ${fmtNum(superficie)} m² de la obra.`
          : "Cargá la superficie cubierta en Datos de la obra para ver los ratios por m²."}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((it) => (
          <div key={it.label} className="rounded-lg border bg-background p-2.5">
            <div className="text-[11px] text-muted-foreground">{it.label}</div>
            <div className="mt-0.5 font-display text-base font-bold tabular">{it.val}</div>
            <div className="text-[10px] text-muted-foreground">{it.ref}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LineasSueltas({ sueltas, onPatch, onAdd, onDelete }: { sueltas: LineaSuelta[]; onPatch: (id: string, patch: Partial<LineaSuelta>) => void; onAdd: () => void; onDelete: (id: string) => void }) {
  const total = sueltas.reduce((s, l) => s + l.cantidad * l.precioUnitario, 0);
  return (
    <div className="rounded-xl border bg-card shadow-card">
      <div className="flex flex-col gap-2 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold">Líneas sueltas</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Lo que no está en la planilla: flete, un servicio, un material puntual. Se suma al costo del cómputo y sale en el PDF.
          </p>
        </div>
        <Button variant="outline" onClick={onAdd}>
          <Plus className="h-4 w-4" /> Agregar línea
        </Button>
      </div>
      {sueltas.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">Sin líneas sueltas todavía. Es el lugar del camión de arena, el peón extra o la chapista que no entra en los ítems fijos.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-muted text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Concepto</th>
                <th className="px-3 py-2">Unidad</th>
                <th className="px-3 py-2 text-right">Cantidad</th>
                <th className="px-3 py-2 text-right">Precio unit. ($)</th>
                <th className="px-3 py-2 text-right">Subtotal</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {sueltas.map((l) => (
                <tr key={l.id} className="border-t align-top">
                  <td className="px-3 py-2">
                    <Input aria-label="Concepto de la línea suelta" className="h-11 md:h-9" value={l.nombre} placeholder="Flete arena, servicio de topado…" onChange={(e) => onPatch(l.id, { nombre: e.target.value })} />
                  </td>
                  <td className="px-3 py-2">
                    <Input aria-label="Unidad" className="h-11 w-24 md:h-9" value={l.unidad} placeholder="viaje" onChange={(e) => onPatch(l.id, { unidad: e.target.value })} />
                  </td>
                  <td className="px-3 py-2">
                    <Input aria-label="Cantidad" type="number" min="0" step="1" inputMode="decimal" className="ml-auto h-11 w-24 text-right tabular md:h-9" value={l.cantidad || ""} placeholder="0" onChange={(e) => onPatch(l.id, { cantidad: num(e.target.value) })} />
                  </td>
                  <td className="px-3 py-2">
                    <Input aria-label="Precio unitario" type="number" min="0" inputMode="decimal" className="ml-auto h-11 w-32 text-right tabular md:h-9" value={l.precioUnitario || ""} placeholder="0" onChange={(e) => onPatch(l.id, { precioUnitario: num(e.target.value) })} />
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular">{l.cantidad * l.precioUnitario > 0 ? fmtMoney(l.cantidad * l.precioUnitario) : "—"}</td>
                  <td className="px-3 py-2 text-right">
                    <Button variant="ghost" size="icon" className="h-11 w-11 text-muted-foreground hover:text-destructive md:h-9 md:w-9" aria-label="Quitar línea" onClick={() => onDelete(l.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-primary">
                <td className="px-3 py-3 font-display text-base font-bold" colSpan={4}>Total líneas sueltas</td>
                <td className="px-3 py-3 text-right font-display text-base font-bold tabular">{fmtMoney(total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

function ManoObra({
  labor,
  tot,
  cuadrillas,
  duracion,
  onCuadrillasChange,
}: {
  labor: ReturnType<typeof laborByRubro>;
  tot: ReturnType<typeof totals>;
  cuadrillas: number;
  duracion: DuracionEstimada;
  onCuadrillasChange: (n: number) => void;
}) {
  if (labor.length === 0)
    return <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">Sin tareas cargadas todavía.</div>;
  const max = Math.max(...labor.map((l) => l.horasOficial + l.horasAyudante), 1);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-3 rounded-xl border bg-card p-4 shadow-card">
        {labor.map((l) => {
          const h = l.horasOficial + l.horasAyudante;
          return (
            <div key={l.rubro}>
              <div className="mb-1 grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-sm">
                <span className="truncate font-medium">{RUBROS[l.rubro]}</span>
                <span className="tabular text-muted-foreground">{fmtNum(l.horasOficial, 1)} h of. · {fmtNum(l.horasAyudante, 1)} h ay.{l.costoManoObra > 0 ? ` · ${fmtMoney(l.costoManoObra)}` : ""}</span>
              </div>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
                <div className="bg-primary" style={{ width: `${(l.horasOficial / max) * 100}%` }} />
                <div className="bg-chart-2" style={{ width: `${(l.horasAyudante / max) * 100}%` }} />
              </div>
            </div>
          );
        })}
        <div className="flex gap-4 pt-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-primary" /> Oficial</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-chart-2" /> Ayudante</span>
        </div>
      </div>
      <div className="space-y-2 rounded-xl border bg-secondary p-5 text-secondary-foreground shadow-card">
        <h3 className="font-display text-xl font-bold">Resumen de costos</h3>
        <Row label="Horas oficial" value={`${fmtNum(tot.horasOficial, 1)} h`} />
        <Row label="Horas ayudante" value={`${fmtNum(tot.horasAyudante, 1)} h`} />
        <div className="flex items-center justify-between gap-2 pt-1 text-sm">
          <label htmlFor="obra-cuadrillas" className="opacity-70">Cuadrillas (of. + ay.)</label>
          <Input
            id="obra-cuadrillas"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            className="h-8 w-16 bg-background text-right text-xs text-foreground tabular"
            value={cuadrillas}
            onChange={(e) => onCuadrillasChange(num(e.target.value) || 1)}
          />
        </div>
        {duracion.diasHabiles > 0 && (
          <Row
            label="Duración estimada"
            value={`${duracion.diasHabiles} días (~${fmtNum(duracion.semanas, 1)} sem.)`}
          />
        )}
        <Row label="Mano de obra" value={fmtMoney(tot.costoManoObra)} />
        <Row label="Materiales" value={fmtMoney(tot.costoMateriales)} />
        {tot.costoSueltas > 0 && <Row label="Líneas sueltas" value={fmtMoney(tot.costoSueltas)} />}
        <div className="hatch my-2 h-1 rounded-full" />
        <Row label="Total" value={fmtMoney(tot.total)} big />
        <p className="pt-2 text-xs opacity-60">Falta cargar los precios del corralón (pestaña 3) para cerrar el costo total.</p>
      </div>
    </div>
  );
}

function Row({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-2 tabular", big ? "font-display text-2xl font-bold" : "text-sm")}>
      <span className={big ? "" : "opacity-70"}>{label}</span>
      <span>{value}</span>
    </div>
  );
}
