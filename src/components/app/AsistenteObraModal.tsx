import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Crown,
  DollarSign,
  Droplets,
  ExternalLink,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  PlusCircle,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { APP_SLUG, PORTAL_URL, useCloudStatus } from "@/lib/cloud-sync";
import { MATERIALES } from "@/lib/computo/data";
import { fmtMoney, fmtNum } from "@/lib/format";
import {
  abrirEnGemini,
  buildGeminiPrompt,
  buildSafeAppSnapshotForAi,
  formatCompraCorralon,
  responderConsultaCompleta,
  type RespuestaAsistente,
} from "@/lib/obra-assistant";
import { blankObra, upsertObra, useAppState } from "@/lib/obras-store";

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

const IA_USAGE_STORAGE_KEY = "obrapro:ia_daily_usage:v1";
const TRIAL_DAILY_LIMIT = 3;
const PREMIUM_DAILY_LIMIT = 40;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function readLocalDailyIaUsage(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(IA_USAGE_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date?: string; count?: number };
    if (parsed.date !== todayIso()) return 0;
    return typeof parsed.count === "number" && parsed.count >= 0 ? parsed.count : 0;
  } catch {
    return 0;
  }
}

function saveLocalDailyIaUsage(count: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      IA_USAGE_STORAGE_KEY,
      JSON.stringify({ date: todayIso(), count }),
    );
  } catch {
    /* ignorar */
  }
}

const EJEMPLOS_RAPIDOS = [
  "Presupuestame una pared de 8 x 2,60 con ladrillo hueco del 12 y encadenado",
  "¿Tengo algún vencimiento o pago para hoy?",
  "¿Cuánto tengo pendiente de pagos a empleados y jornal UOCRA?",
  "¿Cómo preparo la mezcla para carpeta hidrófuga y hormigón H21?",
  "Platea de 6 x 10",
  "Revoque exterior de 12 x 3 con 1 puerta",
];

export function AsistenteObraModal({ trigger }: { trigger?: ReactNode }) {
  const appState = useAppState();
  const { obras } = appState;
  const cloud = useCloudStatus();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [consulta, setConsulta] = useState("");
  const [historial, setHistorial] = useState<RespuestaAsistente[]>([]);
  const [obraDestino, setObraDestino] = useState<string>("__nueva__");
  const [escuchando, setEscuchando] = useState(false);
  const [soportaVoz, setSoportaVoz] = useState(false);
  const [consultandoIa, setConsultandoIa] = useState(false);
  const [iaUsadasHoy, setIaUsadasHoy] = useState<number>(() => readLocalDailyIaUsage());

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const queriendoEscucharRef = useRef(false);
  const textoBaseVozRef = useRef("");
  const textoSesionActualRef = useRef("");
  const restartTimerRef = useRef<number | null>(null);

  const isPremium =
    Boolean(cloud.license?.isActive) &&
    (cloud.license?.planType === "mensual" || cloud.license?.planType === "pago_unico");
  const iaLimit = isPremium ? PREMIUM_DAILY_LIMIT : TRIAL_DAILY_LIMIT;
  const iaRestantes = Math.max(0, iaLimit - iaUsadasHoy);

  const detenerGrabacionSinProcesar = () => {
    queriendoEscucharRef.current = false;
    if (restartTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    try {
      recRef.current?.stop();
    } catch {
      /* ignorar */
    }
    setEscuchando(false);
  };

  useEffect(() => {
    setSoportaVoz(Boolean(getSpeechCtor()));
    setIaUsadasHoy(readLocalDailyIaUsage());
    return () => {
      detenerGrabacionSinProcesar();
    };
  }, []);

  useEffect(() => {
    if (!open && escuchando) {
      detenerGrabacionSinProcesar();
    }
  }, [open, escuchando]);

  const llamarGeminiIntegrado = async (
    pregunta: string,
    localContext?: string,
  ): Promise<{ answer: string | null; cardShown?: boolean }> => {
    const token = cloud.session?.access_token;
    if (!token) {
      toast.error("Iniciá sesión para usar las consultas avanzadas con IA Gemini.");
      return { answer: null };
    }

    setConsultandoIa(true);
    try {
      const resp = await fetch("/api/ia/assistant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          question: pregunta,
          localContext,
          appSnapshot: buildSafeAppSnapshotForAi(appState),
          clientUsedToday: iaUsadasHoy,
        }),
      });

      const data = (await resp.json()) as {
        ok?: boolean;
        answer?: string;
        code?: string;
        error?: string;
        usedToday?: number;
      };

      if (!resp.ok || !data.ok || !data.answer) {
        if (data.code === "trial_limit_reached") {
          saveLocalDailyIaUsage(TRIAL_DAILY_LIMIT);
          setIaUsadasHoy(TRIAL_DAILY_LIMIT);
          const msg =
            data.error ??
            "Alcanzaste tus 3 consultas gratis de hoy con IA Gemini. Pasate a Plan Premium para desbloquear el cupo completo.";
          toast.error(msg);
          const limitCard: RespuestaAsistente = {
            kind: "operativo",
            pregunta,
            titulo: "Cupo diario gratuito de IA alcanzado (3/3 hoy)",
            resumenMedidas: "Desbloqueá hasta 40 consultas IA diarias con Plan Premium",
            textoRespuesta: `${msg}\n\nRecordá que podés seguir consultando sin límite cálculos de materiales, presupuestos, vencimientos de hoy, pagos a empleados y mezclas.`,
            patch: {},
            pedido: [],
            recetas: [],
            horasOficial: 0,
            horasAyudante: 0,
          };
          setHistorial((prev) => [limitCard, ...prev.slice(0, 11)]);
          return { answer: null, cardShown: true };
        }
        if (data.code === "missing_api_key") {
          toast.info("Abriendo consulta en Google Gemini externo…");
          await abrirEnGemini(
            `${pregunta}\n\n${localContext ? `Contexto calculado:\n${localContext}` : ""}`,
          );
          return { answer: null, cardShown: true };
        }
        if (data.code === "gemini_quota_exceeded" || data.code === "gemini_busy") {
          const msg =
            data.error ??
            "Se alcanzó el límite gratuito momentáneo de consultas de IA. Esperá un minuto e intentá de nuevo.";
          toast.warning(msg);
          const quotaCard: RespuestaAsistente = {
            kind: "operativo",
            pregunta,
            titulo: "Límite gratuito momentáneo de IA alcanzado",
            resumenMedidas: "Los cálculos, presupuestos, vencimientos y mezclas siguen sin límite",
            textoRespuesta: msg,
            patch: {},
            pedido: [],
            recetas: [],
            horasOficial: 0,
            horasAyudante: 0,
          };
          setHistorial((prev) => [quotaCard, ...prev.slice(0, 11)]);
          return { answer: null, cardShown: true };
        }
        toast.error(data.error ?? "No se pudo consultar a IA Gemini en este momento.");
        return { answer: null };
      }

      const nextUsed =
        typeof data.usedToday === "number" ? data.usedToday : iaUsadasHoy + 1;
      saveLocalDailyIaUsage(nextUsed);
      setIaUsadasHoy(nextUsed);
      return { answer: data.answer };
    } catch {
      toast.error("Error de red al conectar con IA Gemini.");
      return { answer: null };
    } finally {
      setConsultandoIa(false);
    }
  };

  const procesarConsulta = async (texto: string) => {
    const limpio = texto.trim();
    if (!limpio) return;

    const localRes = responderConsultaCompleta(limpio, appState);
    if (localRes) {
      setHistorial((prev) => [localRes, ...prev.slice(0, 11)]);
      setConsulta("");
      return;
    }

    // Consulta abierta: usar IA Gemini integrada con control de cupo por plan
    setConsulta("");
    const { answer, cardShown } = await llamarGeminiIntegrado(limpio);
    if (answer) {
      const iaCard: RespuestaAsistente = {
        kind: "ia",
        pregunta: limpio,
        titulo: "Respuesta IA Google Gemini",
        resumenMedidas: "Asesoramiento técnico y operativo personalizado",
        textoRespuesta: answer,
        patch: {},
        pedido: [],
        recetas: [],
        horasOficial: 0,
        horasAyudante: 0,
      };
      setHistorial((prev) => [iaCard, ...prev.slice(0, 11)]);
    } else if (!cardShown) {
      // Dejar tarjeta guía útil si se agotó el cupo o no hay sesión
      const fallbackCard: RespuestaAsistente = {
        kind: "operativo",
        pregunta: limpio,
        titulo: "Sugerencias para tu consulta",
        resumenMedidas: isPremium
          ? "Intentá reformular o usar cálculo directo"
          : `Cupo IA demo hoy: ${iaRestantes} restantes`,
        textoRespuesta:
          "Podés pedirme al instante sin límite: cálculos y presupuestos con medidas (ej. “presupuestame una pared de 8 x 2,60”), “¿tengo algún vencimiento hoy?”, “pagos a empleados”, “saldo de caja” o “cómo preparar mezcla para hormigón H21”.",
        patch: {},
        pedido: [],
        recetas: [],
        horasOficial: 0,
        horasAyudante: 0,
      };
      setHistorial((prev) => [fallbackCard, ...prev.slice(0, 11)]);
    }
  };

  const iniciarInstanciaVoz = (Ctor: SpeechRecognitionCtor) => {
    const rec = new Ctor();
    rec.lang = "es-AR";
    rec.interimResults = true;
    rec.continuous = true;
    textoSesionActualRef.current = "";

    rec.onresult = (ev) => {
      const partesSesion: string[] = [];
      for (let i = 0; i < ev.results.length; i++) {
        const item = ev.results[i]?.[0];
        if (item?.transcript) partesSesion.push(item.transcript.trim());
      }
      const sesionTxt = partesSesion.filter(Boolean).join(" ").trim();
      textoSesionActualRef.current = sesionTxt;
      const combinado = [textoBaseVozRef.current, sesionTxt].filter(Boolean).join(" ").trim();
      setConsulta(combinado);
    };

    rec.onerror = (ev) => {
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        detenerGrabacionSinProcesar();
        toast.error("Habilitá el permiso del micrófono en el navegador para hablar.");
      } else if (ev.error && ev.error !== "aborted" && ev.error !== "no-speech") {
        detenerGrabacionSinProcesar();
        toast.error("No se pudo escuchar el audio. Intentá nuevamente.");
      }
    };

    rec.onend = () => {
      if (textoSesionActualRef.current) {
        textoBaseVozRef.current = [textoBaseVozRef.current, textoSesionActualRef.current]
          .filter(Boolean)
          .join(" ")
          .trim();
        textoSesionActualRef.current = "";
      }
      // Si el usuario NO presionó detener, reconectar automáticamente tras pausas de voz en móvil
      if (queriendoEscucharRef.current && typeof window !== "undefined") {
        restartTimerRef.current = window.setTimeout(() => {
          if (!queriendoEscucharRef.current) return;
          try {
            iniciarInstanciaVoz(Ctor);
          } catch {
            detenerGrabacionSinProcesar();
          }
        }, 140);
      }
    };

    recRef.current = rec;
    rec.start();
  };

  const toggleAudio = () => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      toast.error("Tu navegador no soporta dictado por voz. Probá en Chrome, Edge o Safari.");
      return;
    }

    if (escuchando) {
      const textoFinal = [textoBaseVozRef.current, textoSesionActualRef.current]
        .filter(Boolean)
        .join(" ")
        .trim() || consulta.trim();
      detenerGrabacionSinProcesar();
      if (textoFinal) {
        void procesarConsulta(textoFinal);
      }
      return;
    }

    try {
      textoBaseVozRef.current = consulta.trim();
      textoSesionActualRef.current = "";
      queriendoEscucharRef.current = true;
      iniciarInstanciaVoz(Ctor);
      setEscuchando(true);
      toast.info("Micrófono activo: hablá tranquilo, no se corta en pausas. Tocá “Detener y consultar” al terminar.");
    } catch {
      detenerGrabacionSinProcesar();
      toast.error("No se pudo iniciar el micrófono.");
    }
  };

  const ampliarTarjetaConIa = async (idx: number, r: RespuestaAsistente) => {
    const resumenLocal = [
      `Título: ${r.titulo} (${r.resumenMedidas})`,
      ...(r.pedido.length > 0
        ? [
            "Materiales: " +
              r.pedido
                .map((it) => `${MATERIALES[it.key].nombre}: ${formatCompraCorralon(it)}`)
                .join(", "),
          ]
        : []),
      ...(r.presupuesto
        ? [
            `Presupuesto estimado trabajo completo: ${fmtMoney(r.presupuesto.precioClienteCompletoArs)} (solo mano de obra: ${fmtMoney(r.presupuesto.precioClienteSoloMoArs)}).`,
          ]
        : []),
      ...(r.bullets && r.bullets.length > 0 ? r.bullets : []),
    ].join("\n");

    const preguntaAmpliada =
      r.kind === "calculo" || r.pedido.length > 0
        ? `Dame consejos prácticos de obra, orden de ejecución, proporción en baldes y cuidados clave para: ${r.pregunta}`
        : r.pregunta;

    const { answer } = await llamarGeminiIntegrado(preguntaAmpliada, resumenLocal);
    if (answer) {
      setHistorial((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, iaRespuesta: answer } : item)),
      );
    }
  };

  const compartirWhatsapp = (r: RespuestaAsistente) => {
    const lineas: string[] = [`*Asistente de Obra — ${r.titulo}*`];
    if (r.resumenMedidas) lineas.push(`${r.resumenMedidas}`);

    if (r.pedido.length > 0) {
      lineas.push(
        "",
        "*Materiales estimados para comprar:*",
        ...r.pedido.map((it) => `• ${MATERIALES[it.key].nombre}: ${formatCompraCorralon(it)}`),
      );
    }
    if (r.presupuesto) {
      lineas.push(
        "",
        "*Presupuesto orientativo:*",
        `• Trabajo completo (Mat. + M.O.): ${fmtMoney(r.presupuesto.precioClienteCompletoArs)}`,
        `• Solo Mano de Obra: ${fmtMoney(r.presupuesto.precioClienteSoloMoArs)}`,
      );
    }
    if (r.recetas.length > 0) {
      lineas.push(
        "",
        "*Cómo preparar la mezcla:*",
        ...r.recetas.map((m) => `• ${m.titulo}: ${m.proporcion}`),
      );
    }
    if (r.textoRespuesta) {
      lineas.push("", r.textoRespuesta);
    }
    if (r.bullets && r.bullets.length > 0) {
      lineas.push("", ...r.bullets);
    }
    if (r.iaRespuesta) {
      lineas.push("", "*Recomendación IA:*", r.iaRespuesta);
    }
    if (r.horasOficial + r.horasAyudante > 0) {
      lineas.push(
        "",
        `Mano de obra estimada: ${fmtNum(r.horasOficial, 1)} h oficial · ${fmtNum(r.horasAyudante, 1)} h ayudante`,
      );
    }

    window.open(
      `https://wa.me/?text=${encodeURIComponent(lineas.join("\n"))}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const consultarEnGeminiExterno = async (r: RespuestaAsistente) => {
    const prompt =
      r.pedido.length > 0
        ? buildGeminiPrompt({
            titulo: r.titulo,
            resumenMedidas: r.resumenMedidas,
            pedido: r.pedido,
            recetas: r.recetas,
            horasOficial: r.horasOficial,
            horasAyudante: r.horasAyudante,
          })
        : `Soy constructor en Argentina. Ayudame con esta consulta de obra:\n"${r.pregunta}"`;
    await abrirEnGemini(prompt);
    toast.success("Consulta copiada. Pegala en Gemini si querés seguir conversando.");
  };

  const cargarEnCalculadora = (r: RespuestaAsistente) => {
    const existente = obras.find((o) => o.id === obraDestino);
    if (existente) {
      const sumadas = { ...existente.cantidades };
      for (const [k, v] of Object.entries(r.patch)) {
        if (typeof v === "number" && v > 0) {
          sumadas[k] = (sumadas[k] ?? 0) + v;
        }
      }
      upsertObra({ ...existente, cantidades: sumadas });
      toast.success(`Sumado a “${existente.nombre}”.`);
      setOpen(false);
      void navigate({ to: "/calculadora", search: { obra: existente.id } });
      return;
    }

    const nueva = blankObra({
      nombre: `${r.titulo} (${r.resumenMedidas})`,
      presupuesto: r.presupuesto?.precioClienteCompletoArs ?? 0,
      cantidades: { ...r.patch },
    });
    upsertObra(nueva);
    toast.success("Obra creada con el cómputo y presupuesto cargados.");
    setOpen(false);
    void navigate({ to: "/calculadora", search: { obra: nueva.id } });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="sm">
            <Sparkles className="h-4 w-4 text-primary" /> Asistente de obra
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="flex max-h-[92vh] max-w-2xl flex-col overflow-hidden p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" /> Asistente Inteligente de Obra (Voz y Texto)
          </DialogTitle>
          <DialogDescription>
            Pedí cálculos y presupuestos, consultá vencimientos de hoy, pagos a empleados, saldo de
            caja o proporciones de mezclas y hormigón.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 text-[11px]">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            {isPremium ? (
              <span>
                <b>IA Google Gemini Premium activa</b> ({iaRestantes} consultas IA restantes hoy)
              </span>
            ) : (
              <span>
                <b>Demo:</b> {iaRestantes} de {TRIAL_DAILY_LIMIT} consultas IA Gemini gratis hoy ·
                Cálculos y agenda ilimitados
              </span>
            )}
          </span>
          {!isPremium && (
            <a
              href={`${PORTAL_URL}/mis-apps?buy=${APP_SLUG}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-primary underline"
            >
              <Crown className="h-3 w-3" /> Desbloquear IA en Premium
            </a>
          )}
        </div>

        <div className="space-y-2.5">
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(ev) => {
              ev.preventDefault();
              if (escuchando) {
                const textoFinal =
                  [textoBaseVozRef.current, textoSesionActualRef.current]
                    .filter(Boolean)
                    .join(" ")
                    .trim() || consulta.trim();
                detenerGrabacionSinProcesar();
                void procesarConsulta(textoFinal);
              } else {
                void procesarConsulta(consulta);
              }
            }}
          >
            <div className="relative flex-1">
              <Input
                value={consulta}
                onChange={(ev) => {
                  setConsulta(ev.target.value);
                  if (escuchando) {
                    textoBaseVozRef.current = ev.target.value;
                    textoSesionActualRef.current = "";
                  }
                }}
                placeholder={
                  escuchando
                    ? "Hablá tranquilo… no se corta en pausas"
                    : "Ej: Presupuestame una pared de 8 x 2,60 o ¿qué vencimientos tengo hoy?"
                }
                className={escuchando ? "border-destructive ring-1 ring-destructive/40" : ""}
              />
            </div>
            <div className="flex gap-2">
              {soportaVoz && (
                <Button
                  type="button"
                  variant={escuchando ? "destructive" : "outline"}
                  onClick={toggleAudio}
                  disabled={consultandoIa}
                  className={escuchando ? "animate-pulse" : ""}
                  title={
                    escuchando
                      ? "Detener grabación y enviar consulta"
                      : "Dictar consulta por micrófono"
                  }
                >
                  {escuchando ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  <span>{escuchando ? "Detener y consultar" : "Audio"}</span>
                </Button>
              )}
              <Button type="submit" disabled={consultandoIa} className="flex-1 sm:flex-initial">
                {consultandoIa ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Consultando…
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" /> Consultar
                  </>
                )}
              </Button>
            </div>
          </form>

          {escuchando && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <span>
                🎙️ <b>Escuchando de corrido:</b> podés hacer pausas sin que se corte. Cuando
                termines, tocá <b>Detener y consultar</b>.
              </span>
              <button
                type="button"
                onClick={detenerGrabacionSinProcesar}
                className="shrink-0 font-semibold underline"
              >
                Cancelar
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {EJEMPLOS_RAPIDOS.map((ej) => (
              <button
                key={ej}
                type="button"
                disabled={consultandoIa}
                onClick={() => void procesarConsulta(ej)}
                className="rounded-full border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
              >
                {ej}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Destino al cargar obra:</span>
              <Select value={obraDestino} onValueChange={setObraDestino}>
                <SelectTrigger className="h-8 w-52 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__nueva__">Crear cómputo / obra nueva</SelectItem>
                  {obras.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      Sumar a: {o.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {historial.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-muted-foreground"
                onClick={() => setHistorial([])}
              >
                <Trash2 className="h-3.5 w-3.5" /> Limpiar
              </Button>
            )}
          </div>
        </div>

        <div className="mt-2 flex-1 space-y-3 overflow-y-auto pr-1">
          {historial.length === 0 ? (
            <div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">
              Tocá <b>Audio</b> para hablar o escribí tu consulta. Podés pedir{" "}
              <b>materiales y presupuestos</b>, consultar <b>vencimientos de hoy</b>,{" "}
              <b>pagos a empleados</b> o <b>cómo preparar mezclas</b>.
            </div>
          ) : (
            historial.map((r, idx) => (
              <div key={`${r.pregunta}-${idx}`} className="space-y-3 rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] italic text-muted-foreground">“{r.pregunta}”</p>
                    <h3 className="text-sm font-bold">{r.titulo}</h3>
                    <p className="text-xs font-medium text-primary">{r.resumenMedidas}</p>
                    {r.aviso && (
                      <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                        {r.aviso}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {r.kind !== "ia" && !r.iaRespuesta && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={consultandoIa}
                        onClick={() => void ampliarTarjetaConIa(idx, r)}
                        title="Ampliar respuesta con IA Google Gemini integrada"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-primary" /> IA Gemini
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void consultarEnGeminiExterno(r)}
                      title="Abrir en app externa de Gemini"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => compartirWhatsapp(r)}>
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                    </Button>
                    {Object.keys(r.patch).length > 0 && (
                      <Button size="sm" onClick={() => cargarEnCalculadora(r)}>
                        <PlusCircle className="h-3.5 w-3.5" /> Cargar
                      </Button>
                    )}
                  </div>
                </div>

                {r.textoRespuesta && (
                  <div className="whitespace-pre-line rounded-lg border bg-background/80 p-3 text-xs leading-relaxed text-foreground">
                    {r.textoRespuesta}
                  </div>
                )}

                {r.bullets && r.bullets.length > 0 && (
                  <ul className="space-y-1.5 rounded-lg border bg-background p-3 text-xs">
                    {r.bullets.map((b, bIdx) => (
                      <li key={bIdx} className="leading-snug">
                        {b}
                      </li>
                    ))}
                  </ul>
                )}

                {r.presupuesto && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
                    <p className="mb-1.5 flex items-center gap-1 font-bold text-emerald-800 dark:text-emerald-300">
                      <DollarSign className="h-3.5 w-3.5" /> Presupuesto estimado (con margen comercial)
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-md border bg-background/90 px-2.5 py-2">
                        <span className="block text-[11px] text-muted-foreground">
                          Trabajo completo (Materiales + M.O.)
                        </span>
                        <span className="text-sm font-extrabold text-primary">
                          {fmtMoney(r.presupuesto.precioClienteCompletoArs)}
                        </span>
                        <span className="block text-[10px] text-muted-foreground">
                          Costo directo: Mat. {fmtMoney(r.presupuesto.materialesArs)} + M.O.{" "}
                          {fmtMoney(r.presupuesto.manoObraArs)}
                        </span>
                      </div>
                      <div className="rounded-md border bg-background/90 px-2.5 py-2">
                        <span className="block text-[11px] text-muted-foreground">
                          Presupuesto solo Mano de Obra
                        </span>
                        <span className="text-sm font-extrabold text-foreground">
                          {fmtMoney(r.presupuesto.precioClienteSoloMoArs)}
                        </span>
                        <span className="block text-[10px] text-muted-foreground">
                          {r.presupuesto.usoReferencias
                            ? "Calculado con precios de referencia + UOCRA"
                            : "Calculado con tus precios configurados"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {r.pedido.length > 0 && (
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {r.pedido.map((it) => (
                      <div
                        key={it.key}
                        className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-1.5 text-xs"
                      >
                        <span className="truncate font-medium">{MATERIALES[it.key].nombre}</span>
                        <span className="shrink-0 font-bold tabular text-primary">
                          {formatCompraCorralon(it)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {r.recetas.length > 0 && (
                  <div className="space-y-1.5 rounded-lg border border-primary/20 bg-primary/5 p-2.5 text-xs">
                    <p className="flex items-center gap-1 font-bold text-primary">
                      <Droplets className="h-3.5 w-3.5" /> Cómo preparar la mezcla (en baldes)
                    </p>
                    {r.recetas.map((m) => (
                      <div key={m.titulo}>
                        <b>{m.titulo}:</b> {m.proporcion}
                        <p className="text-[11px] text-muted-foreground">{m.indicacion}</p>
                      </div>
                    ))}
                  </div>
                )}

                {r.iaRespuesta && (
                  <div className="whitespace-pre-line rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs leading-relaxed">
                    <p className="mb-1 flex items-center gap-1 font-bold text-primary">
                      <Sparkles className="h-3.5 w-3.5" /> Recomendación IA Google Gemini
                    </p>
                    {r.iaRespuesta}
                  </div>
                )}

                {r.horasOficial + r.horasAyudante > 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    Mano de obra estimada: <b>{fmtNum(r.horasOficial, 1)} h</b> oficial ·{" "}
                    <b>{fmtNum(r.horasAyudante, 1)} h</b> ayudante (aprox.{" "}
                    <b>{fmtNum((r.horasOficial + r.horasAyudante) / 8, 1)} jornales</b> de 8 h).
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
