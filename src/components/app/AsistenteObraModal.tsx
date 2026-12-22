import {
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  ChevronDown,
  ChevronUp,
  Crown,
  DollarSign,
  Droplets,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  Lightbulb,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  agregarItemsAPresupuestoObra,
  construirItemsPresupuestoDesdeTexto,
  ejecutarAccionAsistente,
  type ModoCreacionAsistente,
} from "@/lib/assistant-actions";
import { APP_SLUG, PORTAL_URL, useCloudStatus } from "@/lib/cloud-sync";
import type { PresupuestoItem } from "@/lib/computo/calc";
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

const EJEMPLOS_CATEGORIAS = [
  {
    grupo: "Cálculos y presupuestos",
    items: [
      "Presupuestame una pared de 8 x 2,60 con ladrillo hueco del 12 y encadenado",
      "Platea de 6 x 10",
      "Revoque exterior de 12 x 3 con 1 puerta",
      "Carpeta hidrófuga de 4 x 5",
    ],
  },
  {
    grupo: "Agenda, caja y empleados",
    items: [
      "¿Tengo algún vencimiento o pago para hoy?",
      "¿Cuánto tengo pendiente de pagos a empleados y jornal UOCRA?",
      "¿Cuál es mi saldo de caja y obras activas?",
    ],
  },
  {
    grupo: "Consultas técnicas con IA",
    items: [
      "¿Qué cuidados debo tener al hormigonar una losa un día de mucho calor?",
      "¿Cómo preparo la mezcla para carpeta hidrófuga y hormigón H21?",
      "¿Cómo evitar fisuras en un revoque exterior?",
    ],
  },
];

export function AsistenteObraModal({ trigger }: { trigger?: ReactNode }) {
  const appState = useAppState();
  const { obras } = appState;
  const cloud = useCloudStatus();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [consulta, setConsulta] = useState("");
  const [historial, setHistorial] = useState<RespuestaAsistente[]>([]);
  const [borradorItems, setBorradorItems] = useState<PresupuestoItem[]>([]);
  const [modoMultiAudio, setModoMultiAudio] = useState(false);
  const [obraDestino, setObraDestino] = useState<string>("__nueva__");
  const [incluirPdfAlCrear, setIncluirPdfAlCrear] = useState(false);
  const [creandoModulo, setCreandoModulo] = useState(false);
  const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [soportaVoz, setSoportaVoz] = useState(false);
  const [consultandoIa, setConsultandoIa] = useState(false);
  const [iaUsadasHoy, setIaUsadasHoy] = useState<number>(() => readLocalDailyIaUsage());

  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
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
    if (!open) {
      if (escuchando) detenerGrabacionSinProcesar();
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, escuchando]);

  const scrollAlTopeResultados = () => {
    if (typeof window === "undefined") return;
    window.requestAnimationFrame(() => {
      scrollAreaRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    });
  };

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
    scrollAlTopeResultados();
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

  const procesarConsulta = async (texto: string, forzarSoloIa = false) => {
    const limpio = texto.trim();
    if (!limpio) return;
    setMostrarSugerencias(false);

    if (modoMultiAudio && !forzarSoloIa) {
      sumarTextoABorrador(limpio);
      setConsulta("");
      return;
    }

    if (!forzarSoloIa) {
      const localRes = responderConsultaCompleta(limpio, appState);
      if (localRes) {
        setHistorial((prev) => [localRes, ...prev.slice(0, 11)]);
        setConsulta("");
        scrollAlTopeResultados();
        return;
      }
    }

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
      scrollAlTopeResultados();
    } else if (!cardShown) {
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
      scrollAlTopeResultados();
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
      const textoFinal =
        [textoBaseVozRef.current, textoSesionActualRef.current].filter(Boolean).join(" ").trim() ||
        consulta.trim();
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

  const sumarTextoABorrador = (texto: string) => {
    const nuevos = construirItemsPresupuestoDesdeTexto(texto, appState);
    if (nuevos.length === 0) return;
    setBorradorItems((prev) => [...prev, ...nuevos]);
    toast.success(
      `Se sum${nuevos.length === 1 ? "ó 1 ítem" : `aron ${nuevos.length} ítems`} al presupuesto. Podés grabar otro audio o pasarlos ahora.`,
    );
    scrollAlTopeResultados();
  };

  const patchBorradorItem = (id: string, patch: Partial<PresupuestoItem>) => {
    setBorradorItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const delBorradorItem = (id: string) => {
    setBorradorItems((prev) => prev.filter((it) => it.id !== id));
  };

  const pasarBorradorAPresupuesto = () => {
    if (borradorItems.length === 0) return;
    const res = agregarItemsAPresupuestoObra({
      items: borradorItems,
      obras,
      settings: appState.settings,
      obraDestinoId: obraDestino,
      alcance: "completo",
      reemplazar: false,
    });
    toast.success(`Se pasaron ${borradorItems.length} ítems al presupuesto de "${res.obra.nombre}".`);
    setBorradorItems([]);
    setModoMultiAudio(false);
    setOpen(false);
    void navigate({
      to: "/calculadora",
      search: { obra: res.obra.id, tab: "presupuesto" },
    });
  };

  const totalBorrador = borradorItems.reduce(
    (s, it) => s + (it.costoMateriales || 0) + (it.costoManoObra || 0),
    0,
  );

  const ejecutarEnModulo = async (r: RespuestaAsistente, modo: ModoCreacionAsistente) => {
    setCreandoModulo(true);
    try {
      const pdf = r.pdfSolicitado ?? incluirPdfAlCrear;
      const res = await ejecutarAccionAsistente({
        respuesta: r,
        obras,
        settings: appState.settings,
        obraDestinoId: obraDestino,
        modo,
        alcance: r.alcancePresupuesto ?? "completo",
        generarPdf: pdf,
      });
      const label =
        modo === "presupuesto"
          ? "Presupuesto detallado listo para editar precios."
          : modo === "ambos"
            ? "Listado de materiales y presupuesto creados."
            : "Listado de materiales cargado.";
      toast.success(pdf ? `${label} PDF descargado.` : label);
      setOpen(false);
      void navigate({
        to: "/calculadora",
        search: { obra: res.obra.id, tab: res.tabDestino },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo crear el módulo.");
    } finally {
      setCreandoModulo(false);
    }
  };

  const triggerNode = isValidElement(trigger) ? (
    cloneElement(trigger as ReactElement<{ onClick?: (e: MouseEvent) => void }>, {
      onClick: (e: MouseEvent) => {
        const orig = (trigger as ReactElement<{ onClick?: (e: MouseEvent) => void }>).props.onClick;
        orig?.(e);
        setOpen(true);
      },
    })
  ) : (
    <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
      <Sparkles className="h-4 w-4 text-primary" /> Asistente de obra
    </Button>
  );

  const sugerenciasVisibles = historial.length === 0 || mostrarSugerencias;

  return (
    <>
      {triggerNode}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Asistente Inteligente de Obra"
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-background shadow-2xl sm:h-[86vh] sm:max-h-[780px] sm:max-w-2xl sm:rounded-2xl sm:border">
              {/* Encabezado compacto fijo */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b bg-card px-3.5 py-2.5 sm:px-5 sm:py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 shrink-0 text-primary" />
                    <h2 className="truncate text-sm font-bold sm:text-base">
                      Asistente de Obra (Voz e IA)
                    </h2>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                    {isPremium ? (
                      <span>
                        IA Gemini Premium ({iaRestantes} hoy) · Cálculos ilimitados
                      </span>
                    ) : (
                      <>
                        <span>
                          Demo: {iaRestantes}/{TRIAL_DAILY_LIMIT} IA gratis hoy · Cálculos sin límite
                        </span>
                        <a
                          href={`${PORTAL_URL}/mis-apps?buy=${APP_SLUG}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-semibold text-primary underline"
                        >
                          <Crown className="h-3 w-3" /> Premium
                        </a>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {historial.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-9 px-2 text-xs text-muted-foreground"
                      onClick={() => setHistorial([])}
                      title="Limpiar historial"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span className="hidden sm:inline">Limpiar</span>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 rounded-full"
                    onClick={() => setOpen(false)}
                    aria-label="Cerrar asistente"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>
              </div>

              {/* Cuerpo central 100% táctil y desplazable en móvil PWA */}
              <div
                ref={scrollAreaRef}
                className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-y-contain px-3.5 py-3 sm:px-5"
                style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
              >
                {/* Barra compacta de ejemplos y obra destino */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/30 px-3 py-2 text-xs">
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <span className="shrink-0 text-muted-foreground">Cargar en:</span>
                    <select
                      value={obraDestino}
                      onChange={(ev) => setObraDestino(ev.target.value)}
                      className="h-8 min-w-0 flex-1 truncate rounded-md border bg-background px-2 text-xs font-medium text-foreground sm:max-w-[230px]"
                    >
                      <option value="__nueva__">Crear cómputo / obra nueva</option>
                      {obras.map((o) => (
                        <option key={o.id} value={o.id}>
                          Sumar a: {o.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  {historial.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setMostrarSugerencias((v) => !v)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border bg-background px-2.5 py-1.5 text-[11px] font-semibold text-primary"
                    >
                      <Lightbulb className="h-3.5 w-3.5" />
                      Ejemplos
                      {mostrarSugerencias ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {/* Modo multi-audio incremental para armar presupuestos por ítems */}
                <div className="space-y-2 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setModoMultiAudio((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        modoMultiAudio
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-background text-foreground hover:border-primary/50"
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {modoMultiAudio
                        ? "Modo Varios Audios ACTIVO (cada audio suma un ítem)"
                        : "Armar presupuesto por ítems (varios audios)"}
                    </button>
                    {borradorItems.length > 0 && (
                      <span className="font-bold text-primary tabular">
                        {borradorItems.length} ítem{borradorItems.length > 1 ? "s" : ""} ·{" "}
                        {fmtMoney(totalBorrador)}
                      </span>
                    )}
                  </div>

                  {modoMultiAudio && borradorItems.length === 0 && (
                    <p className="text-[11px] leading-snug text-muted-foreground">
                      Grabá o escribí un ítem por vez (ej. Audio 1: <i>“pared de 8 x 2,60”</i>,
                      Audio 2: <i>“revoque exterior 20 m²”</i>, Audio 3: <i>“limpieza de obra”</i>).
                      Cada uno se agrega acá abajo con costo estimado UOCRA editable.
                    </p>
                  )}

                  {borradorItems.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
                        {borradorItems.map((it) => (
                          <div
                            key={it.id}
                            className="space-y-1.5 rounded-lg border bg-background p-2"
                          >
                            <div className="flex items-center gap-1.5">
                              <Input
                                value={it.descripcion}
                                onChange={(e) =>
                                  patchBorradorItem(it.id, { descripcion: e.target.value })
                                }
                                className="h-8 flex-1 text-xs"
                                placeholder="Descripción del ítem"
                              />
                              <button
                                type="button"
                                onClick={() => delBorradorItem(it.id)}
                                className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                aria-label="Quitar ítem"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              <div className="text-[10px] text-muted-foreground">
                                <span className="block">Cant. ({it.unidad})</span>
                                <span className="font-semibold text-foreground tabular">
                                  {fmtNum(it.cantidad, 2)} {it.unidad}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-muted-foreground">
                                  Mat. ($)
                                </span>
                                <Input
                                  type="number"
                                  min="0"
                                  inputMode="decimal"
                                  value={it.costoMateriales || ""}
                                  placeholder="0"
                                  onChange={(e) =>
                                    patchBorradorItem(it.id, {
                                      costoMateriales: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="h-7 text-right text-xs tabular"
                                />
                              </div>
                              <div>
                                <span className="block text-[10px] text-muted-foreground">
                                  M.O. ($)
                                </span>
                                <Input
                                  type="number"
                                  min="0"
                                  inputMode="decimal"
                                  value={it.costoManoObra || ""}
                                  placeholder="0"
                                  onChange={(e) =>
                                    patchBorradorItem(it.id, {
                                      costoManoObra: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="h-7 text-right text-xs tabular"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs text-muted-foreground"
                          onClick={() => setBorradorItems([])}
                        >
                          Vaciar lista
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          className="h-9 text-xs font-bold"
                          onClick={pasarBorradorAPresupuesto}
                        >
                          <DollarSign className="h-3.5 w-3.5" /> Pasar {borradorItems.length} ítem
                          {borradorItems.length > 1 ? "s" : ""} a Presupuesto
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {sugerenciasVisibles && (
                  <div className="space-y-2.5 rounded-xl border bg-card p-3">
                    <p className="text-xs text-muted-foreground">
                      Tocá un ejemplo o hablá con el botón <b>Audio</b> de abajo (cálculos,
                      presupuestos, vencimientos, pagos o consultas libres con IA):
                    </p>
                    {EJEMPLOS_CATEGORIAS.map((cat) => (
                      <div key={cat.grupo} className="space-y-1.5">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-primary">
                          {cat.grupo}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {cat.items.map((ej) => (
                            <button
                              key={ej}
                              type="button"
                              disabled={consultandoIa}
                              onClick={() => void procesarConsulta(ej)}
                              className="rounded-xl border bg-muted/40 px-3 py-1.5 text-left text-xs text-foreground transition-colors active:bg-primary/15 hover:border-primary/50"
                            >
                              {ej}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {consultandoIa && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-primary/35 bg-primary/5 p-4 text-xs font-medium text-primary">
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                    <span>Consultando a la Inteligencia Artificial Google Gemini…</span>
                  </div>
                )}

                {historial.map((r, idx) => (
                  <div
                    key={`${r.pregunta}-${idx}`}
                    className="space-y-3 rounded-xl border bg-card p-3.5 shadow-sm sm:p-4"
                  >
                    <div className="space-y-2">
                      <div>
                        <p className="text-[11px] italic text-muted-foreground">“{r.pregunta}”</p>
                        <h3 className="mt-0.5 text-sm font-bold leading-snug">{r.titulo}</h3>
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
                            className="h-8 text-xs"
                            disabled={consultandoIa}
                            onClick={() => void ampliarTarjetaConIa(idx, r)}
                          >
                            <Sparkles className="h-3.5 w-3.5 text-primary" /> Ampliar con IA
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => sumarTextoABorrador(r.pregunta)}
                        >
                          <Plus className="h-3.5 w-3.5 text-primary" /> Sumar ítem
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => compartirWhatsapp(r)}
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-xs"
                          onClick={() => void consultarEnGeminiExterno(r)}
                          title="Abrir en app externa de Gemini"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </div>

                      {Object.keys(r.patch).length > 0 && (
                        <div className="space-y-2 rounded-lg border border-primary/25 bg-primary/5 p-2.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">
                              ¿Querés crear el listado o presupuesto en la app?
                            </span>
                            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground">
                              <Checkbox
                                checked={r.pdfSolicitado ?? incluirPdfAlCrear}
                                onCheckedChange={(v) => setIncluirPdfAlCrear(v === true)}
                              />
                              <FileDown className="h-3.5 w-3.5 text-primary" />
                              <span>¿Generar PDF también?</span>
                            </label>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              size="sm"
                              variant={r.intencion === "presupuesto" ? "outline" : "default"}
                              className="h-8 flex-1 text-xs"
                              disabled={creandoModulo}
                              onClick={() => void ejecutarEnModulo(r, "computo")}
                            >
                              <FileSpreadsheet className="h-3.5 w-3.5" /> Listado de materiales
                            </Button>
                            <Button
                              size="sm"
                              variant={r.intencion === "presupuesto" || r.intencion === "ambos" ? "default" : "outline"}
                              className="h-8 flex-1 text-xs"
                              disabled={creandoModulo}
                              onClick={() => void ejecutarEnModulo(r, r.intencion === "ambos" ? "ambos" : "presupuesto")}
                            >
                              <DollarSign className="h-3.5 w-3.5" /> Presupuesto detallado
                            </Button>
                          </div>
                        </div>
                      )}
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
                          <DollarSign className="h-3.5 w-3.5" /> Presupuesto estimado (con margen)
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
                                ? "Precios de referencia + UOCRA"
                                : "Tus precios configurados"}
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
                            <span className="truncate font-medium">
                              {MATERIALES[it.key].nombre}
                            </span>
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
                ))}
              </div>

              {/* Barra inferior fija al alcance del pulgar en PWA móvil */}
              <div className="shrink-0 border-t bg-card/95 px-3 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3">
                {escuchando && (
                  <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-xs text-destructive">
                    <span>
                      🎙️ <b>Escuchando sin cortes:</b> hablá tranquilo y tocá <b>Enviar audio</b>{" "}
                      al terminar.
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

                <form
                  className="flex flex-col gap-2"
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
                  <div className="flex items-center gap-2">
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
                          ? "Escuchando tu voz…"
                          : "Escribí tu consulta, cálculo o pregunta para la IA…"
                      }
                      className={`h-11 flex-1 text-sm ${
                        escuchando ? "border-destructive ring-1 ring-destructive/40" : ""
                      }`}
                    />
                    <Button
                      type="submit"
                      disabled={consultandoIa || (!consulta.trim() && !escuchando)}
                      className="h-11 shrink-0 px-3.5"
                    >
                      {consultandoIa ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span className="hidden sm:inline">Consultar</span>
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
                    {soportaVoz && (
                      <Button
                        type="button"
                        variant={escuchando ? "destructive" : "outline"}
                        onClick={toggleAudio}
                        disabled={consultandoIa}
                        className={`h-10 flex-1 text-xs ${escuchando ? "animate-pulse" : ""}`}
                      >
                        {escuchando ? (
                          <MicOff className="h-4 w-4" />
                        ) : (
                          <Mic className="h-4 w-4 text-primary" />
                        )}
                        <span>{escuchando ? "Enviar audio grabado" : "Dictar por audio"}</span>
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      disabled={consultandoIa || !consulta.trim()}
                      onClick={() => {
                        sumarTextoABorrador(consulta);
                        setConsulta("");
                      }}
                      className="h-10 flex-1 text-xs"
                      title="Sumar el texto actual como ítem editable de presupuesto"
                    >
                      <Plus className="h-3.5 w-3.5 text-primary" />
                      <span>Sumar al presupuesto</span>
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
