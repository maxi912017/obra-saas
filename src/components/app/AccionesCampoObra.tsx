import {
  cloneElement,
  isValidElement,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  BellPlus,
  Camera,
  FileText,
  FolderOpen,
  HardHat,
  Mic,
  MicOff,
  Sparkles,
  StickyNote,
  Upload,
} from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ObraDialog } from "@/components/app/ObraDialog";
import {
  canEditCloud,
  subirDocumentoObraNube,
  subirFotoNube,
  useCloudStatus,
} from "@/lib/cloud-sync";
import { hoyFecha } from "@/lib/finanzas";
import { crearEventoGoogleCalendar } from "@/lib/google-api";
import { programarNotificacionLocal, requestNotificationPermission } from "@/lib/notifications";
import {
  addNota,
  addRecordatorio,
  blankObra,
  upsertObra,
  useAppState,
  type Obra,
  type TipoRecordatorio,
} from "@/lib/obras-store";
import { cn } from "@/lib/utils";

const GENERAL_OPTION = "__general__";
const APP_LABEL = "ObraPro";

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function fechaOffsetIso(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function ensureObraParaCaptura(
  selectedObraId: string,
  obras: Obra[],
  requireRealNonDemo = false,
): Obra {
  const isValidCandidate = (o: Obra | undefined): o is Obra =>
    Boolean(o && (!requireRealNonDemo || !o.id.startsWith("demo-")));

  if (selectedObraId && selectedObraId !== GENERAL_OPTION && selectedObraId !== "__auto__") {
    const elegida = obras.find((o) => o.id === selectedObraId);
    if (isValidCandidate(elegida)) return elegida;
  }

  if (selectedObraId === "__auto__") {
    const primeraActiva = obras.find((o) => o.estado !== "entregado" && isValidCandidate(o));
    if (primeraActiva) return primeraActiva;
    const cualquiera = obras.find((o) => isValidCandidate(o));
    if (cualquiera) return cualquiera;
  }

  const generalExistente = obras.find(
    (o) =>
      o.nombre.trim().toLowerCase() === "obra general" &&
      isValidCandidate(o),
  );
  if (generalExistente) return generalExistente;

  const nueva = blankObra({ nombre: "Obra general", estado: "estructura" });
  upsertObra(nueva);
  return nueva;
}

export function useDictadoCampo(onText: (txt: string) => void) {
  const [escuchando, setEscuchando] = useState(false);
  const [soportaVoz, setSoportaVoz] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const baseRef = useRef("");

  useEffect(() => {
    setSoportaVoz(Boolean(getSpeechCtor()));
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        /* ignorar */
      }
    };
  }, []);

  const detener = () => {
    try {
      recRef.current?.stop();
    } catch {
      /* ignorar */
    }
    setEscuchando(false);
  };

  const toggle = (textoActual: string) => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      toast.error("Tu navegador no soporta dictado por voz.");
      return;
    }
    if (escuchando) {
      detener();
      return;
    }
    try {
      baseRef.current = textoActual.trim();
      const rec = new Ctor();
      rec.lang = "es-AR";
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = (ev) => {
        const partes: string[] = [];
        for (let i = 0; i < ev.results.length; i++) {
          const item = ev.results[i]?.[0];
          if (item?.transcript) partes.push(item.transcript.trim());
        }
        const dictado = partes.filter(Boolean).join(" ").trim();
        const combinado = [baseRef.current, dictado].filter(Boolean).join(" ").trim();
        onText(combinado);
      };
      rec.onerror = (ev) => {
        setEscuchando(false);
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          toast.error("Permití el micrófono en el navegador para dictar.");
        }
      };
      rec.onend = () => setEscuchando(false);
      recRef.current = rec;
      rec.start();
      setEscuchando(true);
    } catch {
      setEscuchando(false);
      toast.error("No se pudo iniciar el micrófono.");
    }
  };

  return { escuchando, soportaVoz, toggle, detener };
}

function wrapTrigger(trigger: ReactNode | undefined, onOpen: () => void) {
  if (!trigger) return null;
  if (isValidElement(trigger)) {
    return cloneElement(trigger as ReactElement<{ onClick?: (e: MouseEvent) => void }>, {
      onClick: (e: MouseEvent) => {
        const orig = (trigger as ReactElement<{ onClick?: (e: MouseEvent) => void }>).props.onClick;
        orig?.(e);
        onOpen();
      },
    });
  }
  return (
    <button type="button" onClick={onOpen}>
      {trigger}
    </button>
  );
}

const TIPOS_RAPIDOS: { key: TipoRecordatorio; label: string }[] = [
  { key: "visita", label: "Visita" },
  { key: "material", label: "Material" },
  { key: "pago", label: "Pago" },
  { key: "cita", label: "Cita" },
  { key: "otro", label: "Otro" },
];

const FECHAS_RAPIDAS = [
  { label: "Hoy", offset: 0 },
  { label: "Mañana", offset: 1 },
  { label: "En 3 días", offset: 3 },
  { label: "Próx. semana", offset: 7 },
] as const;

export function QuickNotaModal({
  open: controlledOpen,
  onOpenChange,
  defaultObraId,
  trigger,
}: {
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  defaultObraId?: string;
  trigger?: ReactNode;
}) {
  const { obras } = useAppState();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

  const activas = useMemo(() => obras.filter((o) => o.estado !== "entregado"), [obras]);
  const [obraId, setObraId] = useState<string>(GENERAL_OPTION);
  const [texto, setTexto] = useState("");
  const dictado = useDictadoCampo(setTexto);

  useEffect(() => {
    if (!open) {
      dictado.detener();
      return;
    }
    const sugerida =
      defaultObraId && obras.some((o) => o.id === defaultObraId)
        ? defaultObraId
        : activas[0]?.id ?? GENERAL_OPTION;
    setObraId(sugerida);
    setTexto("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultObraId]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const limpia = texto.trim();
    if (!limpia) {
      toast.error("Escribí o dictá una nota antes de guardar.");
      return;
    }
    const obra = ensureObraParaCaptura(obraId, obras);
    addNota(obra.id, limpia);
    toast.success(`Nota guardada en "${obra.nombre}".`);
    setTexto("");
    setOpen(false);
  };

  return (
    <>
      {wrapTrigger(trigger, () => setOpen(true))}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <StickyNote className="h-5 w-5 text-emerald-500" />
              Nota rápida de obra
            </DialogTitle>
            <DialogDescription className="text-xs">
              Anotá o dictá un detalle en segundos. Si no elegís obra, se guarda en Obra general.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid gap-1.5">
              <Label className="text-xs">Obra</Label>
              <Select value={obraId} onValueChange={setObraId}>
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {activas.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.nombre}
                    </SelectItem>
                  ))}
                  <SelectItem value={GENERAL_OPTION}>Obra general (rápida)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="quick-nota-texto" className="text-xs">
                  ¿Qué querés anotar?
                </Label>
                {dictado.soportaVoz && (
                  <Button
                    type="button"
                    size="sm"
                    variant={dictado.escuchando ? "destructive" : "outline"}
                    className={cn("h-7 gap-1 px-2 text-xs", dictado.escuchando && "animate-pulse")}
                    onClick={() => dictado.toggle(texto)}
                  >
                    {dictado.escuchando ? (
                      <MicOff className="h-3.5 w-3.5" />
                    ) : (
                      <Mic className="h-3.5 w-3.5 text-primary" />
                    )}
                    {dictado.escuchando ? "Parar voz" : "Dictar nota"}
                  </Button>
                )}
              </div>
              <Textarea
                id="quick-nota-texto"
                rows={4}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Ej: Falta traer 10 bolsas de cal para el lunes…"
                className={cn(dictado.escuchando && "border-destructive ring-1 ring-destructive/40")}
                autoFocus
              />
            </div>

            <DialogFooter>
              <Button type="submit" className="h-11 w-full text-sm font-semibold">
                Guardar nota
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function QuickRecordatorioModal({
  open: controlledOpen,
  onOpenChange,
  defaultObraId,
  trigger,
}: {
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  defaultObraId?: string;
  trigger?: ReactNode;
}) {
  const { obras } = useAppState();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

  const activas = useMemo(() => obras.filter((o) => o.estado !== "entregado"), [obras]);
  const [obraId, setObraId] = useState<string>(GENERAL_OPTION);
  const [tipo, setTipo] = useState<TipoRecordatorio>("visita");
  const [titulo, setTitulo] = useState("");
  const [fecha, setFecha] = useState(hoyFecha());
  const [hora, setHora] = useState("09:00");
  const [notificar, setNotificar] = useState(true);
  const [agendarGoogle, setAgendarGoogle] = useState(false);
  const dictado = useDictadoCampo(setTitulo);

  useEffect(() => {
    if (!open) {
      dictado.detener();
      return;
    }
    const sugerida =
      defaultObraId && obras.some((o) => o.id === defaultObraId)
        ? defaultObraId
        : activas[0]?.id ?? GENERAL_OPTION;
    setObraId(sugerida);
    setTipo("visita");
    setTitulo("");
    setFecha(hoyFecha());
    setHora("09:00");
    setNotificar(true);
    setAgendarGoogle(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultObraId]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !fecha) {
      toast.error("Escribí o dictá qué hay que recordar y la fecha.");
      return;
    }
    const obra = ensureObraParaCaptura(obraId, obras);

    addRecordatorio(obra.id, {
      tipo,
      titulo: titulo.trim(),
      fecha,
      ...(hora ? { hora } : {}),
    });

    if (notificar) {
      const granted = await requestNotificationPermission();
      if (granted) {
        programarNotificacionLocal({
          id: `${obra.id}-${Date.now()}`,
          titulo: titulo.trim(),
          cuerpo: `${obra.nombre}${hora ? ` · ${hora} hs` : ""}`,
          fecha,
          ...(hora ? { hora } : {}),
        });
      }
    }

    if (agendarGoogle) {
      const calRes = await crearEventoGoogleCalendar({
        titulo: `${titulo.trim()} (${obra.nombre})`,
        fecha,
        ...(hora ? { hora } : {}),
        descripcion: `${APP_LABEL} · ${obra.nombre}`,
      });
      if (calRes.via === "api") {
        toast.success(`Recordatorio guardado en "${obra.nombre}" y Google Calendar.`);
      } else {
        toast.info(
          `Recordatorio guardado en "${obra.nombre}". Conectá Google en Configuración si querés sincronizar Calendar.`,
        );
      }
    } else {
      toast.success(`Recordatorio guardado en "${obra.nombre}".`);
    }

    setOpen(false);
  };

  return (
    <>
      {wrapTrigger(trigger, () => setOpen(true))}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <BellPlus className="h-5 w-5 text-amber-500" />
              Recordatorio rápido
            </DialogTitle>
            <DialogDescription className="text-xs">
              Tocá una fecha rápida o dictá con el micrófono. Sin vueltas.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={(e) => void onSubmit(e)} className="space-y-3.5">
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="quick-rec-titulo" className="text-xs">
                  ¿Qué hay que recordar?
                </Label>
                {dictado.soportaVoz && (
                  <Button
                    type="button"
                    size="sm"
                    variant={dictado.escuchando ? "destructive" : "outline"}
                    className={cn("h-7 gap-1 px-2 text-xs", dictado.escuchando && "animate-pulse")}
                    onClick={() => dictado.toggle(titulo)}
                  >
                    {dictado.escuchando ? (
                      <MicOff className="h-3.5 w-3.5" />
                    ) : (
                      <Mic className="h-3.5 w-3.5 text-primary" />
                    )}
                    {dictado.escuchando ? "Parar voz" : "Dictar"}
                  </Button>
                )}
              </div>
              <Input
                id="quick-rec-titulo"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej: Recibir arena / Ver cliente en obra"
                className={cn(
                  "h-10",
                  dictado.escuchando && "border-destructive ring-1 ring-destructive/40",
                )}
                required
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">¿Cuándo?</Label>
              <div className="grid grid-cols-4 gap-1.5">
                {FECHAS_RAPIDAS.map((f) => {
                  const iso = fechaOffsetIso(f.offset);
                  const active = fecha === iso;
                  return (
                    <button
                      key={f.label}
                      type="button"
                      onClick={() => setFecha(iso)}
                      className={cn(
                        "rounded-lg border px-1.5 py-2 text-center text-[11px] font-semibold transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-muted/40 text-foreground hover:border-primary/50",
                      )}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="grid gap-1">
                  <Label htmlFor="quick-rec-fecha" className="text-[11px] text-muted-foreground">
                    Fecha
                  </Label>
                  <Input
                    id="quick-rec-fecha"
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className="h-9"
                    required
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="quick-rec-hora" className="text-[11px] text-muted-foreground">
                    Hora (alarma)
                  </Label>
                  <Input
                    id="quick-rec-hora"
                    type="time"
                    value={hora}
                    onChange={(e) => setHora(e.target.value)}
                    className="h-9"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Tipo</Label>
              <div className="flex flex-wrap gap-1.5">
                {TIPOS_RAPIDOS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTipo(t.key)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                      tipo === t.key
                        ? "border-primary bg-primary/15 text-primary"
                        : "bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label className="text-xs">Obra</Label>
              <Select value={obraId} onValueChange={setObraId}>
                <SelectTrigger className="h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {activas.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.nombre}
                    </SelectItem>
                  ))}
                  <SelectItem value={GENERAL_OPTION}>Obra general (rápida)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <details className="rounded-lg border bg-muted/30 px-3 py-2 text-xs">
              <summary className="cursor-pointer font-medium text-muted-foreground">
                Opciones de alerta (celular y Google Calendar)
              </summary>
              <div className="mt-2.5 space-y-2">
                <label className="flex cursor-pointer items-center gap-2">
                  <Checkbox
                    checked={notificar}
                    onCheckedChange={(v) => setNotificar(v === true)}
                  />
                  <span>Activar notificación en este dispositivo</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <Checkbox
                    checked={agendarGoogle}
                    onCheckedChange={(v) => setAgendarGoogle(v === true)}
                  />
                  <span>Agendar también en Google Calendar</span>
                </label>
              </div>
            </details>

            <DialogFooter>
              <Button type="submit" className="h-11 w-full text-sm font-semibold">
                Guardar recordatorio
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function PanelAccionesEnObra() {
  const { obras } = useAppState();
  const cloud = useCloudStatus();
  const navigate = useNavigate();

  const activas = useMemo(() => obras.filter((o) => o.estado !== "entregado"), [obras]);
  const [selectedObraId, setSelectedObraId] = useState<string>(GENERAL_OPTION);
  const [notaOpen, setNotaOpen] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const [planosOpen, setPlanosOpen] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [subiendoPlano, setSubiendoPlano] = useState(false);

  const fotoInputRef = useRef<HTMLInputElement>(null);
  const planoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selectedObraId === GENERAL_OPTION && activas.length > 0) {
      setSelectedObraId(activas[0]!.id);
    } else if (
      selectedObraId !== GENERAL_OPTION &&
      !activas.some((o) => o.id === selectedObraId)
    ) {
      setSelectedObraId(activas[0]?.id ?? GENERAL_OPTION);
    }
  }, [activas, selectedObraId]);

  const nubeLista =
    cloud.configured &&
    Boolean(cloud.session) &&
    cloud.vaultStatus === "unlocked" &&
    canEditCloud(cloud.profile);

  const onClickFotos = () => {
    if (!nubeLista) {
      toast.info("Abrimos Archivos para revisar tus fotos guardadas.");
      void navigate({ to: "/documentos" });
      return;
    }
    fotoInputRef.current?.click();
  };

  const onFotoChange = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setSubiendoFoto(true);
    try {
      const obra = ensureObraParaCaptura(selectedObraId, obras, true);
      await subirFotoNube({ blob: file, nombreArchivo: file.name, obraId: obra.id });
      toast.success(`Foto guardada en "${obra.nombre}".`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir la foto.");
    } finally {
      setSubiendoFoto(false);
    }
  };

  const onPlanoChange = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setSubiendoPlano(true);
    try {
      const obra = ensureObraParaCaptura(selectedObraId, obras, true);
      const nombre = /^\[.+\]\s+/.test(file.name) ? file.name : `[Plano] ${file.name}`;
      await subirDocumentoObraNube({ blob: file, nombreArchivo: nombre, obraId: obra.id });
      toast.success(`Plano guardado en "${obra.nombre}".`);
      setPlanosOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir el plano.");
    } finally {
      setSubiendoPlano(false);
    }
  };

  return (
    <section
      data-tour="acciones-obra"
      className="rounded-2xl border bg-card p-3.5 shadow-card sm:p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-bold sm:text-base">Acciones rápidas en obra</h2>
          <p className="text-[11px] text-muted-foreground">
            Anotá, agendá o subí fotos en 1 toque
          </p>
        </div>
        <select
          aria-label="Obra seleccionada para acciones rápidas"
          value={selectedObraId}
          onChange={(e) => setSelectedObraId(e.target.value)}
          className="h-8 max-w-[190px] truncate rounded-full border bg-background px-3 text-xs font-medium text-foreground"
        >
          {activas.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nombre}
            </option>
          ))}
          <option value={GENERAL_OPTION}>Obra general</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setNotaOpen(true)}
          className="flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-center transition-all active:scale-[0.98] hover:border-emerald-500/50 hover:bg-emerald-500/15"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
            <StickyNote className="h-5 w-5" />
          </span>
          <span className="text-xs font-bold leading-none text-foreground">Notas</span>
        </button>

        <button
          type="button"
          onClick={() => setRecOpen(true)}
          className="flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-center transition-all active:scale-[0.98] hover:border-amber-500/50 hover:bg-amber-500/15"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400">
            <BellPlus className="h-5 w-5" />
          </span>
          <span className="text-xs font-bold leading-none text-foreground">Recordatorios</span>
        </button>

        <button
          type="button"
          disabled={subiendoFoto}
          onClick={onClickFotos}
          className="flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-xl border border-sky-500/25 bg-sky-500/10 p-3 text-center transition-all active:scale-[0.98] hover:border-sky-500/50 hover:bg-sky-500/15 disabled:opacity-60"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-sky-500/20 text-sky-600 dark:text-sky-400">
            <Camera className="h-5 w-5" />
          </span>
          <span className="text-xs font-bold leading-none text-foreground">
            {subiendoFoto ? "Subiendo…" : "Fotos"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setPlanosOpen(true)}
          className="flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-xl border border-violet-500/25 bg-violet-500/10 p-3 text-center transition-all active:scale-[0.98] hover:border-violet-500/50 hover:bg-violet-500/15"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-violet-500/20 text-violet-600 dark:text-violet-400">
            <FileText className="h-5 w-5" />
          </span>
          <span className="text-xs font-bold leading-none text-foreground">Planos y PDFs</span>
        </button>
      </div>

      <input
        ref={fotoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void onFotoChange(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={planoInputRef}
        type="file"
        accept="application/pdf,image/*"
        className="hidden"
        onChange={(e) => {
          void onPlanoChange(e.target.files);
          e.target.value = "";
        }}
      />

      <QuickNotaModal
        open={notaOpen}
        onOpenChange={setNotaOpen}
        defaultObraId={selectedObraId === GENERAL_OPTION ? undefined : selectedObraId}
      />
      <QuickRecordatorioModal
        open={recOpen}
        onOpenChange={setRecOpen}
        defaultObraId={selectedObraId === GENERAL_OPTION ? undefined : selectedObraId}
      />

      <Dialog open={planosOpen} onOpenChange={setPlanosOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <FileText className="h-5 w-5 text-violet-500" />
              Planos y PDFs
            </DialogTitle>
            <DialogDescription className="text-xs">
              Elegí si querés subir un archivo nuevo o abrir los que ya tenés guardados.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5 pt-1">
            <Button
              type="button"
              className="h-12 w-full justify-start gap-3 text-sm font-semibold"
              disabled={subiendoPlano}
              onClick={() => {
                if (!nubeLista) {
                  setPlanosOpen(false);
                  toast.info("Abrimos Archivos en la nube para gestionar tus planos.");
                  void navigate({ to: "/documentos" });
                  return;
                }
                planoInputRef.current?.click();
              }}
            >
              <Upload className="h-5 w-5" />
              {subiendoPlano ? "Subiendo archivo…" : "Subir plano o PDF ahora"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 w-full justify-start gap-3 text-sm font-semibold"
              onClick={() => {
                setPlanosOpen(false);
                void navigate({ to: "/documentos" });
              }}
            >
              <FolderOpen className="h-5 w-5 text-violet-500" />
              Ver planos guardados
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

export function QuickAddMenuModal({ trigger }: { trigger: ReactNode }) {
  const { obras } = useAppState();
  const cloud = useCloudStatus();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [notaOpen, setNotaOpen] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const [obraOpen, setObraOpen] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const fotoInputRef = useRef<HTMLInputElement>(null);

  const nubeLista =
    cloud.configured &&
    Boolean(cloud.session) &&
    cloud.vaultStatus === "unlocked" &&
    canEditCloud(cloud.profile);

  const onFotoChange = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setSubiendoFoto(true);
    try {
      const obra = ensureObraParaCaptura("__auto__", obras, true);
      await subirFotoNube({ blob: file, nombreArchivo: file.name, obraId: obra.id });
      toast.success(`Foto guardada en "${obra.nombre}".`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir la foto.");
    } finally {
      setSubiendoFoto(false);
    }
  };

  return (
    <>
      {wrapTrigger(trigger, () => setMenuOpen(true))}

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg">¿Qué querés cargar?</DialogTitle>
            <DialogDescription className="text-xs">
              Elegí una acción rápida sin salir de donde estás.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setNotaOpen(true);
              }}
              className="flex items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-left transition-colors hover:bg-emerald-500/15"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                <StickyNote className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-foreground">
                  Nota rápida de obra
                </span>
                <span className="block text-xs text-muted-foreground">
                  Texto o micrófono en 1 toque
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setRecOpen(true);
              }}
              className="flex items-center gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-left transition-colors hover:bg-amber-500/15"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400">
                <BellPlus className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-foreground">
                  Recordatorio o alarma
                </span>
                <span className="block text-xs text-muted-foreground">
                  Visita, material, pago o cita
                </span>
              </span>
            </button>

            <button
              type="button"
              disabled={subiendoFoto}
              onClick={() => {
                setMenuOpen(false);
                if (!nubeLista) {
                  toast.info("Abrimos Archivos en la nube para gestionar fotos.");
                  void navigate({ to: "/documentos" });
                  return;
                }
                fotoInputRef.current?.click();
              }}
              className="flex items-center gap-3 rounded-xl border border-sky-500/25 bg-sky-500/10 p-3 text-left transition-colors hover:bg-sky-500/15 disabled:opacity-60"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-sky-500/20 text-sky-600 dark:text-sky-400">
                <Camera className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-foreground">
                  {subiendoFoto ? "Subiendo foto…" : "Foto de avance"}
                </span>
                <span className="block text-xs text-muted-foreground">
                  Guardada y cifrada en tu obra
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                if (typeof window !== "undefined") {
                  window.dispatchEvent(new CustomEvent("app:open-assistant"));
                }
              }}
              className="flex items-center gap-3 rounded-xl border border-primary/25 bg-primary/10 p-3 text-left transition-colors hover:bg-primary/15"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/20 text-primary">
                <Sparkles className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-foreground">
                  Dictar cálculo o presupuesto (Voz e IA)
                </span>
                <span className="block text-xs text-muted-foreground">
                  Hablá medidas y sacá materiales o precios
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setObraOpen(true);
              }}
              className="flex items-center gap-3 rounded-xl border bg-muted/40 p-3 text-left transition-colors hover:bg-muted/70"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                <HardHat className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-foreground">Nueva obra</span>
                <span className="block text-xs text-muted-foreground">
                  Crear una carpeta de obra completa
                </span>
              </span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <input
        ref={fotoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void onFotoChange(e.target.files);
          e.target.value = "";
        }}
      />

      <QuickNotaModal open={notaOpen} onOpenChange={setNotaOpen} />
      <QuickRecordatorioModal open={recOpen} onOpenChange={setRecOpen} />
      <ObraDialog
        open={obraOpen}
        onOpenChange={setObraOpen}
        trigger={<span className="hidden" aria-hidden="true" />}
      />
    </>
  );
}
