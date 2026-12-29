import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  BellPlus,
  Camera,
  ChevronRight,
  Cloud,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  HardHat,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  StickyNote,
  Trash2,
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
  abrirArchivoNube,
  canEditCloud,
  descargarArchivoNube,
  eliminarArchivoNube,
  listarArchivosNube,
  obtenerUrlArchivoNube,
  subirDocumentoObraNube,
  subirFotoNube,
  useCloudStatus,
  type ArchivoNube,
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
const CATEGORIAS_DOC = ["Plano", "Comprobante", "Recibo", "Otro"] as const;
type CategoriaDoc = (typeof CATEGORIAS_DOC)[number];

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

export function parseCategoriaArchivo(nombre: string): {
  categoria: string | null;
  limpio: string;
  badgeCls: string;
} {
  const m = /^\[([^\]]+)\]\s*(.+)$/.exec(nombre.trim());
  if (!m) return { categoria: null, limpio: nombre, badgeCls: "" };
  const cat = m[1]!.trim();
  const low = cat.toLowerCase();
  const badgeCls = low.includes("plano")
    ? "border-violet-500/35 bg-violet-500/15 text-violet-600 dark:text-violet-300"
    : low.includes("comprobante")
      ? "border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300"
      : low.includes("recibo")
        ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
        : "border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300";
  return { categoria: cat, limpio: m[2]!.trim(), badgeCls };
}

/* Custom crisp line-art icons matching the mobile field mockup */
function IconoPlanosCad({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <path
        d="M9 5.5H24.5L31.5 12.5V33C31.5 34.4 30.4 35.5 29 35.5H9C7.6 35.5 6.5 34.4 6.5 33V8C6.5 6.6 7.6 5.5 9 5.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M24 5.5V13H31.5" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M11 11H19M11 15H22M11 19.5H27M18 19.5V26.5M27 19.5V26.5M11 26.5H18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="19" y="23" width="11" height="8" rx="1.5" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.4" />
      <text
        x="24.5"
        y="29"
        textAnchor="middle"
        fill="currentColor"
        fontSize="5.4"
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
      >
        CAD
      </text>
    </svg>
  );
}

function IconoFotosLinea({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <path
        d="M7 13.5C7 12.1 8.1 11 9.5 11H13.2L15.4 7.8C15.9 7.1 16.7 6.7 17.6 6.7H22.4C23.3 6.7 24.1 7.1 24.6 7.8L26.8 11H30.5C31.9 11 33 12.1 33 13.5V29.5C33 30.9 31.9 32 30.5 32H9.5C8.1 32 7 30.9 7 29.5V13.5Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="21" r="5.6" stroke="currentColor" strokeWidth="2.1" />
      <circle cx="28" cy="15.8" r="1.2" fill="currentColor" />
    </svg>
  );
}

function IconoNotasLinea({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect
        x="8"
        y="6.5"
        width="19"
        height="27"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="2.1"
      />
      <path
        d="M12.5 12.5H22.5M12.5 17H22.5M12.5 21.5H19M12.5 26H16.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M21.5 28.5L31.2 18.8C32.1 17.9 33.5 17.9 34.4 18.8C35.3 19.7 35.3 21.1 34.4 22L24.7 31.7L20.3 32.8L21.5 28.5Z"
        fill="var(--card)"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconoRecordatoriosLinea({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect
        x="7"
        y="10"
        width="26"
        height="23.5"
        rx="3"
        stroke="currentColor"
        strokeWidth="2.1"
      />
      <path d="M7 16.5H33" stroke="currentColor" strokeWidth="2" />
      <path
        d="M13.5 6.5V12M26.5 6.5V12"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <rect x="11.5" y="20.5" width="3.4" height="3.2" rx="0.8" fill="currentColor" />
      <rect x="18.3" y="20.5" width="3.4" height="3.2" rx="0.8" fill="currentColor" />
      <rect x="25.1" y="20.5" width="3.4" height="3.2" rx="0.8" fill="currentColor" />
      <rect x="11.5" y="26.5" width="3.4" height="3.2" rx="0.8" fill="currentColor" />
      <rect x="18.3" y="26.5" width="3.4" height="3.2" rx="0.8" fill="currentColor" fillOpacity="0.45" />
    </svg>
  );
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

/** Modal rápido para subir, ver y descargar Planos/PDFs o Fotos sin salir de donde estás */
export function GestorRapidoDocumentosModal({
  open,
  onOpenChange,
  modo,
  defaultObraId,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  modo: "planos" | "fotos";
  defaultObraId?: string;
}) {
  const { obras } = useAppState();
  const cloud = useCloudStatus();
  const navigate = useNavigate();

  const activas = useMemo(() => obras.filter((o) => o.estado !== "entregado"), [obras]);
  const [obraId, setObraId] = useState<string>(GENERAL_OPTION);
  const [categoria, setCategoria] = useState<CategoriaDoc>("Plano");
  const [pdfs, setPdfs] = useState<ArchivoNube[]>([]);
  const [fotos, setFotos] = useState<{ archivo: ArchivoNube; url: string }[]>([]);
  const [cargando, setCargando] = useState(false);
  const [progresoSubida, setProgresoSubida] = useState<{ actual: number; total: number } | null>(
    null,
  );
  const [arrastrando, setArrastrando] = useState(false);
  const [busy, setBusy] = useState<{ id: string; accion: "ver" | "descargar" | "borrar" } | null>(
    null,
  );

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const camaraInputRef = useRef<HTMLInputElement>(null);
  const galeriaInputRef = useRef<HTMLInputElement>(null);

  const nubeLista =
    cloud.configured &&
    Boolean(cloud.session) &&
    cloud.vaultStatus === "unlocked" &&
    canEditCloud(cloud.profile);

  useEffect(() => {
    if (!open) return;
    const sugerida =
      defaultObraId && obras.some((o) => o.id === defaultObraId)
        ? defaultObraId
        : activas[0]?.id ?? GENERAL_OPTION;
    setObraId(sugerida);
    setCategoria("Plano");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultObraId, modo]);

  const cargarArchivos = useCallback(async () => {
    if (!open || !cloud.configured || !cloud.session || cloud.vaultStatus !== "unlocked") return;
    setCargando(true);
    try {
      const targetFilter = obraId !== GENERAL_OPTION && !obraId.startsWith("demo-") ? obraId : undefined;
      if (modo === "planos") {
        const docs = await listarArchivosNube("pdfs", targetFilter);
        setPdfs(docs);
      } else {
        const imgs = await listarArchivosNube("fotos", targetFilter);
        const conUrls = await Promise.all(
          imgs.map(async (archivo) => ({
            archivo,
            url: await obtenerUrlArchivoNube(archivo),
          })),
        );
        setFotos((prev) => {
          for (const p of prev) URL.revokeObjectURL(p.url);
          return conUrls;
        });
      }
    } catch {
      /* silencioso si cambia la sesión */
    } finally {
      setCargando(false);
    }
  }, [open, modo, obraId, cloud.configured, cloud.session, cloud.vaultStatus]);

  useEffect(() => {
    void cargarArchivos();
    return () => {
      setFotos((prev) => {
        for (const p of prev) URL.revokeObjectURL(p.url);
        return [];
      });
    };
  }, [cargarArchivos]);

  const subirArchivos = async (files: FileList | File[] | null, forzarFoto = false) => {
    const lista = files ? Array.from(files) : [];
    if (lista.length === 0) return;
    if (!nubeLista) {
      toast.info("Iniciá sesión y desbloqueá tu nube privada para subir archivos.");
      return;
    }
    const targetObra = ensureObraParaCaptura(obraId, obras, true);
    setProgresoSubida({ actual: 0, total: lista.length });
    let ok = 0;
    try {
      for (let i = 0; i < lista.length; i++) {
        const file = lista[i]!;
        setProgresoSubida({ actual: i + 1, total: lista.length });
        const esImagen = forzarFoto || file.type.startsWith("image/");
        if (modo === "fotos" || (forzarFoto && esImagen)) {
          const nombre = /^\[.+\]\s+/.test(file.name) ? file.name : `[Foto de avance] ${file.name}`;
          await subirFotoNube({ blob: file, nombreArchivo: nombre, obraId: targetObra.id });
        } else {
          const nombre =
            categoria !== "Otro" && !/^\[.+\]\s+/.test(file.name)
              ? `[${categoria}] ${file.name}`
              : file.name;
          await subirDocumentoObraNube({ blob: file, nombreArchivo: nombre, obraId: targetObra.id });
        }
        ok += 1;
      }
      toast.success(
        ok === 1
          ? `Archivo guardado en "${targetObra.nombre}".`
          : `${ok} archivos guardados en "${targetObra.nombre}".`,
      );
      if (obraId === GENERAL_OPTION) setObraId(targetObra.id);
      await cargarArchivos();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir el archivo.");
    } finally {
      setProgresoSubida(null);
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setArrastrando(false);
    void subirArchivos(e.dataTransfer.files, modo === "fotos");
  };

  const ejecutarAccion = async (doc: ArchivoNube, accion: "ver" | "descargar" | "borrar") => {
    setBusy({ id: doc.id, accion });
    try {
      if (accion === "ver") {
        await abrirArchivoNube(doc);
      } else if (accion === "descargar") {
        await descargarArchivoNube(doc);
        toast.success(`Descarga lista: ${doc.nombre}`);
      } else {
        await eliminarArchivoNube(doc);
        toast.success("Archivo eliminado.");
        await cargarArchivos();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo completar la acción.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-4 overflow-hidden sm:max-w-xl">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2 text-lg">
            {modo === "planos" ? (
              <IconoPlanosCad className="h-6 w-6 text-primary" />
            ) : (
              <Camera className="h-5 w-5 text-primary" />
            )}
            {modo === "planos" ? "Planos, PDFs y documentos" : "Fotos de obra"}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {modo === "planos"
              ? "Subí planos o comprobantes arrastrando o eligiendo archivos, y descargalos al instante."
              : "Sacá fotos desde la obra o elegí de tu galería. Se guardan cifradas en tu nube."}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-0.5">
          {/* Selector de obra */}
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
                <SelectItem value={GENERAL_OPTION}>Obra general (todas / sin obra)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Zona de carga rápida */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setArrastrando(true);
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={onDrop}
            className={cn(
              "space-y-3 rounded-xl border-2 border-dashed p-4 text-center transition-colors",
              arrastrando
                ? "border-primary bg-primary/10"
                : "border-border bg-muted/25 hover:border-primary/40",
            )}
          >
            {modo === "planos" && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {CATEGORIAS_DOC.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoria(cat)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                      categoria === cat
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {progresoSubida ? (
              <div className="space-y-2 py-2">
                <div className="flex items-center justify-center gap-2 text-xs font-semibold text-primary">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Cifrando y subiendo {progresoSubida.actual} de {progresoSubida.total}…
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{
                      width: `${Math.round((progresoSubida.actual / Math.max(1, progresoSubida.total)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ) : modo === "planos" ? (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Arrastrá tus PDFs o imágenes acá, o tocá el botón:
                </p>
                <Button
                  type="button"
                  disabled={!nubeLista}
                  onClick={() => pdfInputRef.current?.click()}
                  className="h-11 w-full gap-2 text-sm font-bold sm:w-auto sm:px-6"
                >
                  <Upload className="h-4 w-4" /> Subir PDF o Plano
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  disabled={!nubeLista}
                  onClick={() => camaraInputRef.current?.click()}
                  className="h-11 gap-2 text-xs font-bold"
                >
                  <Camera className="h-4 w-4" /> Sacar foto ahora
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!nubeLista}
                  onClick={() => galeriaInputRef.current?.click()}
                  className="h-11 gap-2 text-xs font-bold"
                >
                  <ImagePlus className="h-4 w-4 text-primary" /> Elegir de galería
                </Button>
              </div>
            )}

            {!nubeLista && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                Conectá y desbloqueá tu nube privada para subir archivos.
              </p>
            )}
          </div>

          {/* Lista / grilla de archivos guardados con Ver y Descargar claros */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {modo === "planos"
                  ? `Documentos guardados (${pdfs.length})`
                  : `Fotos guardadas (${fotos.length})`}
              </p>
              {cargando && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
            </div>

            {modo === "planos" ? (
              pdfs.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  {cargando
                    ? "Descifrando documentos…"
                    : "Todavía no hay PDFs ni planos guardados para esta selección."}
                </p>
              ) : (
                <ul className="divide-y rounded-xl border bg-card">
                  {pdfs.map((doc) => {
                    const parsed = parseCategoriaArchivo(doc.nombre);
                    const isBusyVer = busy?.id === doc.id && busy.accion === "ver";
                    const isBusyDesc = busy?.id === doc.id && busy.accion === "descargar";
                    return (
                      <li key={doc.id} className="flex flex-wrap items-center gap-2.5 p-3 text-xs">
                        <FileText className="h-5 w-5 shrink-0 text-primary" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {parsed.categoria && (
                              <span
                                className={cn(
                                  "rounded border px-1.5 py-0.5 text-[10px] font-bold",
                                  parsed.badgeCls,
                                )}
                              >
                                {parsed.categoria}
                              </span>
                            )}
                            <span className="truncate font-semibold text-foreground">
                              {parsed.limpio}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {new Date(doc.createdAt).toLocaleDateString("es-AR")} ·{" "}
                            {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1 px-2.5 text-xs"
                            disabled={Boolean(busy)}
                            onClick={() => void ejecutarAccion(doc, "ver")}
                          >
                            {isBusyVer ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <ExternalLink className="h-3.5 w-3.5" />
                            )}
                            <span>{isBusyVer ? "Abriendo…" : "Ver"}</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            className="h-8 gap-1 px-2.5 text-xs font-semibold"
                            disabled={Boolean(busy)}
                            onClick={() => void ejecutarAccion(doc, "descargar")}
                          >
                            {isBusyDesc ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            <span>{isBusyDesc ? "Bajando…" : "Descargar"}</span>
                          </Button>
                          {nubeLista && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              disabled={Boolean(busy)}
                              title="Eliminar"
                              onClick={() => void ejecutarAccion(doc, "borrar")}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : fotos.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                {cargando
                  ? "Descifrando fotos…"
                  : "Todavía no hay fotos guardadas para esta selección."}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {fotos.map(({ archivo, url }) => {
                  const isBusyDesc = busy?.id === archivo.id && busy.accion === "descargar";
                  return (
                    <div
                      key={archivo.id}
                      className="overflow-hidden rounded-xl border bg-card"
                    >
                      <button
                        type="button"
                        onClick={() => void ejecutarAccion(archivo, "ver")}
                        className="block aspect-square w-full overflow-hidden bg-muted"
                        title="Abrir foto"
                      >
                        <img
                          src={url}
                          alt={archivo.nombre}
                          className="h-full w-full object-cover"
                        />
                      </button>
                      <div className="flex items-center justify-between gap-1 p-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 flex-1 gap-1 px-2 text-[11px]"
                          disabled={Boolean(busy)}
                          onClick={() => void ejecutarAccion(archivo, "descargar")}
                        >
                          {isBusyDesc ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Download className="h-3 w-3" />
                          )}
                          <span>{isBusyDesc ? "Bajando…" : "Descargar"}</span>
                        </Button>
                        {nubeLista && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                            disabled={Boolean(busy)}
                            onClick={() => void ejecutarAccion(archivo, "borrar")}
                            title="Eliminar foto"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <input
          ref={pdfInputRef}
          type="file"
          accept="application/pdf,.pdf,image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void subirArchivos(e.target.files, false);
            e.target.value = "";
          }}
        />
        <input
          ref={camaraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void subirArchivos(e.target.files, true);
            e.target.value = "";
          }}
        />
        <input
          ref={galeriaInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void subirArchivos(e.target.files, true);
            e.target.value = "";
          }}
        />

        <DialogFooter className="shrink-0 border-t pt-3 sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="gap-1.5 text-xs text-primary"
            onClick={() => {
              onOpenChange(false);
              void navigate({ to: "/documentos" });
            }}
          >
            <FolderOpen className="h-4 w-4" />
            Abrir todos los archivos
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Grilla 2×2 estilo app móvil: Planos · Fotos · Notas · Recordatorios */
export function PanelAccionesEnObra() {
  const { obras } = useAppState();

  const activas = useMemo(() => obras.filter((o) => o.estado !== "entregado"), [obras]);
  const [selectedObraId, setSelectedObraId] = useState<string>(GENERAL_OPTION);
  const [notaOpen, setNotaOpen] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const [docModal, setDocModal] = useState<{ open: boolean; modo: "planos" | "fotos" }>({
    open: false,
    modo: "planos",
  });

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

  const tileCls =
    "group flex min-h-[112px] flex-col items-center justify-center gap-2.5 rounded-xl border border-border/80 bg-muted/30 px-3 py-4 text-center transition-all hover:border-primary/50 hover:bg-primary/[0.06] active:scale-[0.98] dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-primary/55 dark:hover:bg-white/[0.06]";

  return (
    <section
      data-tour="acciones-obra"
      className="rounded-2xl border bg-card p-3.5 shadow-card sm:p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
            <Cloud className="h-4 w-4" />
          </span>
          <h2 className="truncate text-sm font-bold sm:text-base">
            Nube de documentos y obra
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Obra seleccionada para acciones rápidas"
            value={selectedObraId}
            onChange={(e) => setSelectedObraId(e.target.value)}
            className="h-8 max-w-[160px] truncate rounded-full border bg-background px-2.5 text-xs font-medium text-foreground"
          >
            {activas.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nombre}
              </option>
            ))}
            <option value={GENERAL_OPTION}>Obra general</option>
          </select>
          <Link
            to="/documentos"
            className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
          >
            <span>Ver todo</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setDocModal({ open: true, modo: "planos" })}
          className={tileCls}
        >
          <IconoPlanosCad className="h-10 w-10 text-foreground transition-transform group-hover:scale-105 group-hover:text-primary" />
          <span className="text-xs font-semibold leading-none text-foreground sm:text-sm">
            Planos
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDocModal({ open: true, modo: "fotos" })}
          className={tileCls}
        >
          <IconoFotosLinea className="h-10 w-10 text-foreground transition-transform group-hover:scale-105 group-hover:text-primary" />
          <span className="text-xs font-semibold leading-none text-foreground sm:text-sm">
            Fotos
          </span>
        </button>

        <button
          type="button"
          onClick={() => setNotaOpen(true)}
          className={tileCls}
        >
          <IconoNotasLinea className="h-10 w-10 text-foreground transition-transform group-hover:scale-105 group-hover:text-primary" />
          <span className="text-xs font-semibold leading-none text-foreground sm:text-sm">
            Notas
          </span>
        </button>

        <button
          type="button"
          onClick={() => setRecOpen(true)}
          className={tileCls}
        >
          <IconoRecordatoriosLinea className="h-10 w-10 text-foreground transition-transform group-hover:scale-105 group-hover:text-primary" />
          <span className="text-xs font-semibold leading-none text-foreground sm:text-sm">
            Recordatorios
          </span>
        </button>
      </div>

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
      <GestorRapidoDocumentosModal
        open={docModal.open}
        onOpenChange={(next) => setDocModal((prev) => ({ ...prev, open: next }))}
        modo={docModal.modo}
        defaultObraId={selectedObraId === GENERAL_OPTION ? undefined : selectedObraId}
      />
    </section>
  );
}

export function QuickAddMenuModal({ trigger }: { trigger: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notaOpen, setNotaOpen] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const [obraOpen, setObraOpen] = useState(false);
  const [docModal, setDocModal] = useState<{ open: boolean; modo: "planos" | "fotos" }>({
    open: false,
    modo: "planos",
  });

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
              onClick={() => {
                setMenuOpen(false);
                setDocModal({ open: true, modo: "fotos" });
              }}
              className="flex items-center gap-3 rounded-xl border border-sky-500/25 bg-sky-500/10 p-3 text-left transition-colors hover:bg-sky-500/15"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-sky-500/20 text-sky-600 dark:text-sky-400">
                <Camera className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-foreground">
                  Fotos de avance (subir o bajar)
                </span>
                <span className="block text-xs text-muted-foreground">
                  Sacar foto ahora o ver galería cifrada
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setDocModal({ open: true, modo: "planos" });
              }}
              className="flex items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/10 p-3 text-left transition-colors hover:bg-violet-500/15"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-violet-500/20 text-violet-600 dark:text-violet-400">
                <FileText className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-foreground">
                  Planos y PDFs (subir o descargar)
                </span>
                <span className="block text-xs text-muted-foreground">
                  Planos, comprobantes y recibos en 1 clic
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

      <QuickNotaModal open={notaOpen} onOpenChange={setNotaOpen} />
      <QuickRecordatorioModal open={recOpen} onOpenChange={setRecOpen} />
      <GestorRapidoDocumentosModal
        open={docModal.open}
        onOpenChange={(next) => setDocModal((prev) => ({ ...prev, open: next }))}
        modo={docModal.modo}
      />
      <ObraDialog
        open={obraOpen}
        onOpenChange={setObraOpen}
        trigger={<span className="hidden" aria-hidden="true" />}
      />
    </>
  );
}
