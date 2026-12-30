import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Calculator,
  CalendarClock,
  Check,
  CloudUpload,
  Download,
  ExternalLink,
  FileText,
  ImagePlus,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AyudaSeccion } from "@/components/app/AyudaSeccion";
import { Metric, ModuloHeader, Panel, Vacio } from "@/components/app/Modulo";
import { snapshot, restoreSnapshot, useAppState } from "@/lib/obras-store";
import {
  getEmpresaProfile,
  PDF_COLOR_PRESETS,
  saveEmpresaProfile,
  useEmpresaProfile,
} from "@/lib/empresa-profile";
import { cargarDemo, hayDemo, quitarDemo } from "@/lib/demo";
import {
  CATEGORIAS_UOCRA,
  COEFICIENTE_CARGAS_SOCIALES,
  EDICION_REFERENCIAS,
  JORNADA_HORAS,
  PRECIOS_REFERENCIA,
} from "@/lib/referencias";
import {
  abrirArchivoNube,
  canEditCloud,
  connectGoogleWorkspacePermissions,
  descargarArchivoNube,
  eliminarArchivoNube,
  getGoogleProviderToken,
  listarArchivosNube,
  lockVault,
  isDeveloperSuperuser,
  refreshProfile,
  restaurarBackupNube,
  subirBackupNube,
  subirPdfNube,
  syncFromCloud,
  useCloudStatus,
  type ArchivoNube,
} from "@/lib/cloud-sync";
import { CloudStatusBar, portalRenewUrl } from "@/components/app/AuthGate";
import { LogoEditorDialog } from "@/components/app/LogoEditorDialog";
import { formatArsPrice, useLiveAppPricing } from "@/lib/live-pricing";
import { downloadBlob, fmtMoney } from "@/lib/format";

export const Route = createFileRoute("/configuracion")({
  head: () => ({
    meta: [
      { title: "Configuración — ObraPro" },
      {
        name: "description",
        content: "Copias de seguridad en la nube, PDFs archivados, logo propio y referencias.",
      },
    ],
  }),
  component: Configuracion,
});

function Configuracion() {
  const { obras, settings, empleados, contactos, ordenesCompra } = useAppState();
  const cloud = useCloudStatus();
  const livePricing = useLiveAppPricing();
  const archivo = useRef<HTMLInputElement>(null);
  const pdfArchivo = useRef<HTMLInputElement>(null);
  const logoArchivo = useRef<HTMLInputElement>(null);
  const [logoEditorOpen, setLogoEditorOpen] = useState(false);
  const [logoEditorSource, setLogoEditorSource] = useState<string | null>(null);
  const [demo, setDemo] = useState(hayDemo(obras));
  const [backups, setBackups] = useState<ArchivoNube[]>([]);
  const [pdfs, setPdfs] = useState<ArchivoNube[]>([]);
  const [subiendoBackup, setSubiendoBackup] = useState(false);
  const [subiendoPdf, setSubiendoPdf] = useState(false);
  const empresaSaved = useEmpresaProfile();
  const [empresaForm, setEmpresaForm] = useState(() => getEmpresaProfile());
  const isDevSuper =
    isDeveloperSuperuser(cloud.profile) || isDeveloperSuperuser(cloud.user?.email ?? null);
  // Durante la demo activa se habilitan todas las funciones completas; recién se bloquean al vencer.
  const esPlanTrial =
    !isDevSuper &&
    Boolean(cloud.license && (!cloud.license.isActive || cloud.license.status === "expired"));
  useEffect(() => {
    setEmpresaForm(empresaSaved);
  }, [empresaSaved]);

  const subirLogoEmpresa = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setLogoEditorSource(String(reader.result));
      setLogoEditorOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const cargarNube = async () => {
    if (!cloud.configured || !cloud.session || cloud.vaultStatus !== "unlocked") return;
    try {
      const [bks, docs] = await Promise.all([
        listarArchivosNube("backups"),
        listarArchivosNube("pdfs"),
      ]);
      setBackups(bks);
      setPdfs(docs);
    } catch {
      /* silencioso si la sesión está cambiando */
    }
  };

  useEffect(() => {
    void cargarNube();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloud.session?.user?.id, cloud.vaultStatus]);

  const exportar = () => {
    const data = JSON.stringify({ app: "ObraPro", ...snapshot() }, null, 2);
    downloadBlob(
      new Blob([data], { type: "application/json" }),
      `respaldo-obrapro-${Date.now()}.json`,
    );
    toast.success("Respaldo descargado.");
  };

  const importar = (file: File) => {
    const lector = new FileReader();
    lector.onload = () => {
      try {
        restoreSnapshot(String(lector.result));
        toast.success("Respaldo restaurado y sincronizado con la nube.");
      } catch {
        toast.error("El archivo no es un respaldo de la app.");
      }
    };
    lector.readAsText(file);
  };

  const guardarBackupNube = async () => {
    setSubiendoBackup(true);
    try {
      await subirBackupNube();
      toast.success("Backup guardado en la nube.");
      await cargarNube();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo subir la copia.");
    } finally {
      setSubiendoBackup(false);
    }
  };

  const preciosConValor = Object.values(settings.precios).filter((p) => p && p > 0).length;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6">
      <ModuloHeader kicker="Sistema" title="Configuración">
        <div className="flex flex-wrap items-center gap-2">
          <AyudaSeccion seccion="configuracion" />
          <CloudStatusBar hideLicense />
          <Button asChild variant="outline" size="sm">
            <Link to="/calculadora">
              <Calculator className="h-4 w-4" /> Precios y parámetros
            </Link>
          </Button>
        </div>
      </ModuloHeader>

      <Panel
        title="Datos de mi empresa (encabezado de PDFs y reportes)"
        desc="Personalizá el nombre, matrícula y contacto que salen en los cómputos y presupuestos PDF."
        actions={
          <Button
            size="sm"
            onClick={() => {
              saveEmpresaProfile(empresaForm);
              toast.success("Datos de la empresa guardados.");
            }}
          >
            Guardar datos
          </Button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="grid gap-1.5">
            <Label htmlFor="emp-nombre">Nombre de la empresa</Label>
            <Input id="emp-nombre" value={empresaForm.nombreEmpresa} onChange={(e) => setEmpresaForm((p) => ({ ...p, nombreEmpresa: e.target.value }))} placeholder="Ej. Constructora Sur" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="emp-titular">Responsable / Titular</Label>
            <Input id="emp-titular" value={empresaForm.titular} onChange={(e) => setEmpresaForm((p) => ({ ...p, titular: e.target.value }))} placeholder="Ej. Arq. / M.M.O. ..." />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="emp-mat">Matrícula / CUIT</Label>
            <Input id="emp-mat" value={empresaForm.matricula} onChange={(e) => setEmpresaForm((p) => ({ ...p, matricula: e.target.value }))} placeholder="Ej. Mat. 1234" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="emp-dir">Dirección / Ciudad</Label>
            <Input id="emp-dir" value={empresaForm.direccion} onChange={(e) => setEmpresaForm((p) => ({ ...p, direccion: e.target.value }))} placeholder="Calle, ciudad, provincia" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="emp-tel">Teléfono / WhatsApp</Label>
            <Input id="emp-tel" value={empresaForm.telefono} onChange={(e) => setEmpresaForm((p) => ({ ...p, telefono: e.target.value }))} placeholder="+54 9 ..." />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="emp-mail">Email comercial</Label>
            <Input id="emp-mail" value={empresaForm.email} onChange={(e) => setEmpresaForm((p) => ({ ...p, email: e.target.value }))} placeholder="contacto@empresa.com" />
          </div>
        </div>
        <div className="mt-4 rounded-xl border bg-muted/30 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {empresaForm.logoDataUrl ? (
                <img
                  src={empresaForm.logoDataUrl}
                  alt="Logo de tu empresa"
                  className="h-12 w-auto max-w-[140px] rounded-md border bg-white object-contain p-1"
                />
              ) : (
                <div className="grid h-12 w-12 place-items-center rounded-md border bg-background text-muted-foreground">
                  <ImagePlus className="h-5 w-5" />
                </div>
              )}
              <div className="text-xs">
                <p className="font-semibold">Logo propio de tu empresa (PDFs)</p>
                <p className="text-muted-foreground">
                  {esPlanTrial
                    ? "Función Premium: suscribite para quitar la marca de agua y mostrar tu logo en los presupuestos."
                    : "Se imprime automáticamente en la cabecera de tus cómputos y presupuestos PDF."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {esPlanTrial ? (
                <Button asChild size="sm" variant="outline">
                  <a href={portalRenewUrl} target="_blank" rel="noreferrer">
                    <Sparkles className="h-4 w-4" /> Desbloquear con Premium
                  </a>
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => logoArchivo.current?.click()}
                  >
                    <ImagePlus className="h-4 w-4" />{" "}
                    {empresaForm.logoDataUrl ? "Cambiar logo" : "Subir logo"}
                  </Button>
                  {empresaForm.logoDataUrl && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setLogoEditorSource(empresaForm.logoDataUrl ?? null);
                          setLogoEditorOpen(true);
                        }}
                      >
                        Ajustar / recortar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEmpresaForm((p) => ({ ...p, logoDataUrl: "" }));
                          saveEmpresaProfile({ ...empresaForm, logoDataUrl: "" });
                          toast.success("Logo eliminado.");
                        }}
                      >
                        Quitar
                      </Button>
                    </>
                  )}
                  <input
                    ref={logoArchivo}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) subirLogoEmpresa(f);
                    }}
                  />
                </>
              )}
            </div>
          </div>

          <div className="mt-3.5 border-t pt-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <p className="font-semibold">Color de acento de tus PDFs</p>
                <p className="text-muted-foreground">
                  {esPlanTrial
                    ? "Función Premium: elegí el color de líneas y encabezados para combinar con tu marca."
                    : "Se aplica a las líneas y encabezados de tus cómputos y presupuestos PDF."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {PDF_COLOR_PRESETS.map((preset) => {
                  const selected =
                    (empresaForm.pdfColorHex ?? "#4d7c0f").toLowerCase() ===
                    preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      disabled={esPlanTrial}
                      title={preset.label}
                      onClick={() => {
                        setEmpresaForm((p) => ({ ...p, pdfColorHex: preset.hex }));
                        saveEmpresaProfile({ ...empresaForm, pdfColorHex: preset.hex });
                        toast.success(`Color de PDF: ${preset.label}`);
                      }}
                      className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 disabled:cursor-not-allowed disabled:opacity-40 ${
                        selected ? "border-foreground ring-2 ring-ring" : "border-transparent"
                      }`}
                      style={{ backgroundColor: preset.hex }}
                    />
                  );
                })}
                <input
                  type="color"
                  disabled={esPlanTrial}
                  title="Color personalizado"
                  value={empresaForm.pdfColorHex ?? "#4d7c0f"}
                  onChange={(e) => {
                    const hex = e.target.value;
                    setEmpresaForm((p) => ({ ...p, pdfColorHex: hex }));
                    saveEmpresaProfile({ ...empresaForm, pdfColorHex: hex });
                  }}
                  className="h-7 w-8 cursor-pointer rounded border bg-background p-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                />
              </div>
            </div>
          </div>
        </div>
      </Panel>

      {cloud.configured && cloud.session && cloud.license && (
        <Panel
          title="Plan y suscripción"
          desc="Tu licencia se gestiona de forma segura desde tu cuenta de Impulsa Tu Negocio con Mercado Pago."
          actions={
            isDevSuper ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
                <ShieldCheck className="h-3.5 w-3.5" /> Desarrollador · Superusuario
              </span>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => void refreshProfile()}>
                  <RefreshCw className="h-4 w-4" /> Verificar pago
                </Button>
                <Button asChild size="sm">
                  <a href={portalRenewUrl} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-4 w-4" />{" "}
                    {cloud.license.planType === "trial" ? "Elegir plan y comprar" : "Renovar suscripción"}
                  </a>
                </Button>
              </div>
            )
          }
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border bg-muted/40 p-3 text-xs">
              <p className="text-muted-foreground">Estado actual</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold">
                <CalendarClock className="h-4 w-4 text-primary" />
                {isDevSuper
                  ? "Desarrollador · Superusuario"
                  : cloud.license.planType === "trial"
                    ? "Demo gratuita"
                    : cloud.license.planType === "pago_unico"
                      ? "Acceso vitalicio"
                      : "Suscripción activa"}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3 text-xs">
              <p className="text-muted-foreground">Tiempo restante</p>
              <p className="mt-1 text-sm font-bold">
                {cloud.license.planType === "pago_unico" && cloud.license.expiresAt === null
                  ? "Sin vencimiento"
                  : `${cloud.license.daysLeft ?? 0} ${cloud.license.daysLeft === 1 ? "día" : "días"}`}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-3 text-xs">
              <p className="text-muted-foreground">Planes disponibles</p>
              {livePricing.plans[0] && (
                <p className="mt-1 text-sm font-bold">
                  {formatArsPrice(livePricing.plans[0].priceArs)} / {livePricing.plans[0].days} días
                </p>
              )}
              {livePricing.plans[1] && (
                <p className="text-[11px] text-muted-foreground">
                  {livePricing.plans[1].label}: {formatArsPrice(livePricing.plans[1].priceArs)} /{" "}
                  {livePricing.plans[1].days} días
                </p>
              )}
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border bg-muted/30 p-3.5 text-xs">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-sm font-bold">Incluido en Plan Gratis (Demo)</p>
                <span className="rounded-full border bg-background px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  {livePricing.trialDays} días de prueba
                </span>
              </div>
              <ul className="space-y-1.5 text-muted-foreground">
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    Calculadora de materiales con redondeo comercial de corralón y cálculo rápido por
                    ambiente o medidas.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    Asistente de Obra por voz y texto: cálculos, presupuestos estimados, vencimientos
                    de hoy, pagos a personal y recetas de mezclas sin límite.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    <b>3 consultas diarias gratis con IA Google Gemini</b> para preguntas técnicas
                    abiertas.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    Control de obras, agenda con alertas, caja, jornales y referencia salarial UOCRA.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    Sincronización cifrada en PC y celular instalable (PWA) + exportación de PDFs con
                    marca de agua de prueba.
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-primary/35 bg-primary/5 p-3.5 text-xs">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-bold text-primary">
                  <Sparkles className="h-4 w-4" /> Todo lo que suma el Plan Premium
                </p>
                <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                  Completo
                </span>
              </div>
              <ul className="space-y-1.5 text-foreground/90">
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    <b>PDFs profesionales sin marca de agua</b> listos para entregar a tus clientes.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    <b>Logo propio de tu empresa</b> (con editor de recorte y tamaño) +{" "}
                    <b>colores de marca</b> personalizados en tus presupuestos PDF.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    <b>IA Google Gemini ampliada (hasta 40 consultas por día)</b> por voz o texto
                    dentro de la app.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    <b>Guardar y restaurar backups en la nube</b> + descarga de respaldo local en
                    archivo (<code>.json</code>).
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    <b>Archivos en la nube por obra</b> (planos PDF, comprobantes, recibos y fotos).
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    <b>Todas las funciones nuevas futuras incluidas gratis</b> + soporte técnico
                    directo por WhatsApp.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </Panel>
      )}

      {cloud.configured && cloud.session && (
        <Panel
          title="Integraciones Google (Calendar y Contactos)"
          desc="Opcional: autorizá solo si querés agendar vencimientos en tu Google Calendar e importar contactos desde Google."
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void connectGoogleWorkspacePermissions()}
            >
              <RefreshCw className="h-4 w-4" />{" "}
              {getGoogleProviderToken()
                ? "Reconectar Google Calendar y Contactos"
                : "Conectar Google Calendar y Contactos"}
            </Button>
          }
        >
          <p className="text-xs text-muted-foreground">
            {getGoogleProviderToken()
              ? "Permisos de Google Calendar y Contactos activos en esta sesión."
              : "No conectado. El inicio de sesión principal solo usa tu email y perfil; estos permisos se piden únicamente al tocar el botón de arriba."}
          </p>
        </Panel>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Obras guardadas" value={String(obras.length)} accent />
        <Metric
          label="Personal / Contactos"
          value={`${empleados.length} / ${contactos.length}`}
          hint={`${ordenesCompra.length} compras`}
        />
        <Metric label="Materiales con precio" value={String(preciosConValor)} />
        <Metric
          label="Valor hora oficial"
          value={settings.valorHoraOficial > 0 ? fmtMoney(settings.valorHoraOficial) : "—"}
          hint={`${JORNADA_HORAS} h de jornada`}
        />
      </section>

      {cloud.configured && cloud.session && (
        <>
          <Panel
            title="Copias de seguridad en la nube"
            desc="Guardá una copia completa de tus obras, empleados, pagos, contactos, compras y parámetros en la nube."
            actions={
              esPlanTrial ? (
                <Button asChild size="sm" variant="outline">
                  <a href={portalRenewUrl} target="_blank" rel="noreferrer">
                    <Sparkles className="h-4 w-4" /> Desbloquear con Premium
                  </a>
                </Button>
              ) : canEditCloud(cloud.profile) ? (
                <Button size="sm" onClick={guardarBackupNube} disabled={subiendoBackup}>
                  <CloudUpload className="h-4 w-4" />{" "}
                  {subiendoBackup ? "Subiendo…" : "Guardar backup en la nube"}
                </Button>
              ) : undefined
            }
          >
            {esPlanTrial ? (
              <Vacio>
                Función Premium: pasate a un plan pago para guardar y restaurar backups completos
                en la nube cuando lo necesites.
              </Vacio>
            ) : backups.length === 0 ? (
              <Vacio>
                Todavía no hay copias de seguridad guardadas en la nube. Creá la primera con el
                botón de arriba.
              </Vacio>
            ) : (
              <ul className="divide-y">
                {backups.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{b.nombre}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(b.createdAt).toLocaleString("es-AR", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}{" "}
                        · {Math.max(1, Math.round(b.sizeBytes / 1024))} KB
                      </p>
                    </div>
                    {canEditCloud(cloud.profile) && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={async () => {
                          if (!confirm(`¿Restaurar toda la app desde ${b.nombre}?`)) return;
                          try {
                            await restaurarBackupNube(b);
                            toast.success("Copia restaurada y sincronizada.");
                          } catch (e) {
                            toast.error(e instanceof Error ? e.message : "Error al restaurar.");
                          }
                        }}
                      >
                        Restaurar
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title="Descargar JSON"
                      onClick={() => void descargarArchivoNube(b)}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    {canEditCloud(cloud.profile) && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        title="Eliminar"
                        onClick={async () => {
                          try {
                            await eliminarArchivoNube(b);
                            toast.success("Copia eliminada.");
                            await cargarNube();
                          } catch (e) {
                            toast.error(e instanceof Error ? e.message : "No se pudo eliminar.");
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Archivo de PDFs en la nube"
            desc="Presupuestos exportados y documentos PDF subidos desde la calculadora o desde cada obra."
            actions={
              canEditCloud(cloud.profile) ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={subiendoPdf}
                    onClick={() => pdfArchivo.current?.click()}
                  >
                    <CloudUpload className="h-4 w-4" /> {subiendoPdf ? "Subiendo…" : "Subir PDF"}
                  </Button>
                  <input
                    ref={pdfArchivo}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      setSubiendoPdf(true);
                      try {
                        await subirPdfNube({ blob: f, nombreArchivo: f.name });
                        toast.success("PDF guardado en la nube.");
                        await cargarNube();
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : "No se pudo subir el PDF.");
                      } finally {
                        setSubiendoPdf(false);
                      }
                    }}
                  />
                </>
              ) : undefined
            }
          >
            {pdfs.length === 0 ? (
              <Vacio>No hay PDFs archivados en la nube todavía.</Vacio>
            ) : (
              <ul className="divide-y">
                {pdfs.map((doc) => {
                  const obraDoc = obras.find((o) => o.id === doc.obraId);
                  return (
                    <li key={doc.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                      <FileText className="h-4 w-4 shrink-0 text-primary" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{doc.nombre}</p>
                        <p className="text-xs text-muted-foreground">
                          {obraDoc ? `${obraDoc.nombre} · ` : ""}
                          {new Date(doc.createdAt).toLocaleString("es-AR", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}{" "}
                          · {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        title="Abrir PDF"
                        onClick={() => void abrirArchivoNube(doc)}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        title="Descargar"
                        onClick={() => void descargarArchivoNube(doc)}
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                      {canEditCloud(cloud.profile) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          title="Eliminar"
                          onClick={async () => {
                            try {
                              await eliminarArchivoNube(doc);
                              toast.success("PDF eliminado.");
                              await cargarNube();
                            } catch (e) {
                              toast.error(e instanceof Error ? e.message : "No se pudo eliminar.");
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel
            title="Bóveda cifrada y cuenta privada"
            desc="Cada usuario autorizado tiene su propia base de datos aislada y cifrada de extremo a extremo (AES-256-GCM)."
            actions={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  lockVault();
                  toast.success("Bóveda bloqueada.");
                }}
              >
                <Lock className="h-4 w-4" /> Bloquear bóveda
              </Button>
            }
          >
            <ul className="space-y-1 text-sm">
              <li className="flex flex-wrap justify-between gap-2 border-b py-2">
                <span className="text-muted-foreground">Cuenta conectada</span>
                <span className="font-semibold">{cloud.profile?.email}</span>
              </li>
              <li className="flex flex-wrap justify-between gap-2 border-b py-2">
                <span className="text-muted-foreground">Rol</span>
                <span className="font-medium">
                  {isDevSuper
                    ? "Desarrollador · Superusuario (acceso total sin vencimiento)"
                    : cloud.profile?.rol === "admin"
                      ? "Administrador"
                      : "Cuenta independiente (datos aislados)"}
                </span>
              </li>
              <li className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-muted-foreground">Estado del cifrado</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-4 w-4" /> Activo (AES-256-GCM)
                </span>
              </li>
            </ul>
          </Panel>
        </>
      )}

      <Panel
        title="Respaldo local en archivo (.json)"
        desc="Descargá o restaurá un archivo JSON completo desde tu equipo."
        actions={
          esPlanTrial ? (
            <Button asChild size="sm" variant="outline">
              <a href={portalRenewUrl} target="_blank" rel="noreferrer">
                <Sparkles className="h-4 w-4" /> Desbloquear con Premium
              </a>
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="h-11 md:h-9" onClick={exportar}>
                <Download className="h-4 w-4" /> Descargar
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-11 md:h-9"
                onClick={() => archivo.current?.click()}
              >
                <Upload className="h-4 w-4" /> Restaurar
              </Button>
              <input
                ref={archivo}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) importar(f);
                  e.target.value = "";
                }}
              />
            </div>
          )
        }
      >
        <p className="text-xs text-muted-foreground">
          {esPlanTrial
            ? "Función Premium: exportá e importá respaldos locales completos (.json) en cualquier momento."
            : cloud.configured
              ? "La app guarda automáticamente en la nube y mantiene caché local en este navegador para seguir funcionando rápido."
              : "Los datos viven en este navegador (localStorage)."}
        </p>
      </Panel>

      <Panel
        title="Obras de ejemplo"
        desc="Tres obras cargadas con cómputo, caja y vencimientos, para ver las pantallas pobladas sin tocar tus datos en la nube."
        actions={
          <div className="flex gap-2">
            <Button
              variant={demo ? "outline" : "default"}
              size="sm"
              className="h-11 md:h-9"
              onClick={() => {
                cargarDemo();
                setDemo(true);
                toast.success("Obras de ejemplo cargadas localmente.");
              }}
            >
              <Sparkles className="h-4 w-4" /> Cargar ejemplo
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-11 md:h-9"
              onClick={() => {
                quitarDemo();
                setDemo(false);
                toast.success("Ejemplos quitados.");
              }}
            >
              <RotateCcw className="h-4 w-4" /> Quitar ejemplo
            </Button>
          </div>
        }
      >
        <p className="text-xs text-muted-foreground">
          Las obras de ejemplo viven solo en este dispositivo y no se suben a la nube para no
          ensuciar la caja real.
        </p>
      </Panel>

      <Panel
        title="Referencias de costos"
        desc={`Edición ${EDICION_REFERENCIAS} del bundle ar de CERP, con licencia de atribución.`}
      >
        <ul className="space-y-1 text-sm">
          <li className="flex flex-wrap justify-between gap-2 border-b py-2">
            <span className="text-muted-foreground">Materiales con precio de referencia</span>
            <span className="tabular">{PRECIOS_REFERENCIA.length} de 39</span>
          </li>
          <li className="flex flex-wrap justify-between gap-2 border-b py-2">
            <span className="text-muted-foreground">Categorías UOCRA cargadas</span>
            <span className="tabular">{CATEGORIAS_UOCRA.map((c) => c.nombre).join(", ")}</span>
          </li>
          <li className="flex flex-wrap justify-between gap-2 py-2">
            <span className="text-muted-foreground">Coeficiente cargas sociales</span>
            <span className="tabular">{COEFICIENTE_CARGAS_SOCIALES} × jornal (CAMARCO)</span>
          </li>
        </ul>
      </Panel>

      <LogoEditorDialog
        open={logoEditorOpen}
        sourceDataUrl={logoEditorSource}
        empresa={empresaForm}
        onClose={() => setLogoEditorOpen(false)}
        onSave={({ logoDataUrl, pdfLogoHeightMm }) => {
          const next = { ...empresaForm, logoDataUrl, pdfLogoHeightMm };
          setEmpresaForm(next);
          saveEmpresaProfile(next);
          toast.success("Logo y tamaño en PDF guardados.");
        }}
      />
    </div>
  );
}
