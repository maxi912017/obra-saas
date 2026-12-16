import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Droplets,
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
import { MATERIALES } from "@/lib/computo/data";
import { fmtNum } from "@/lib/format";
import {
  abrirEnGemini,
  buildGeminiPrompt,
  formatCompraCorralon,
  responderConsultaObra,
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

const EJEMPLOS_RAPIDOS = [
  "Pared de 8 x 2,60 con ladrillo hueco del 12 y encadenado",
  "Revoque exterior de 12 x 3 con 1 puerta",
  "Platea de 6 x 10",
  "Carpeta hidrófuga de 4 x 5",
  "Techo de chapa de 6 x 8",
  "Piso cerámico interior de 4 x 5",
  "Cimiento de 15 metros",
  "Pintura exterior de 10 x 3",
];

export function AsistenteObraModal({ trigger }: { trigger?: ReactNode }) {
  const { obras, settings } = useAppState();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [consulta, setConsulta] = useState("");
  const [historial, setHistorial] = useState<RespuestaAsistente[]>([]);
  const [obraDestino, setObraDestino] = useState<string>("__nueva__");
  const [escuchando, setEscuchando] = useState(false);
  const [soportaVoz, setSoportaVoz] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const ultimoTextoVozRef = useRef<string>("");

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

  useEffect(() => {
    if (!open && escuchando) {
      try {
        recRef.current?.stop();
      } catch {
        /* ignorar */
      }
      setEscuchando(false);
    }
  }, [open, escuchando]);

  const procesarConsulta = (texto: string) => {
    const limpio = texto.trim();
    if (!limpio) return;
    const res = responderConsultaObra(limpio, settings);
    if (!res) {
      toast.error(
        "No reconocí la tarea. Probá decir o escribir ej. “pared de 8 por 2,60”, “platea de 6 por 10” o “revoque exterior”.",
      );
      return;
    }
    setHistorial((prev) => [res, ...prev.slice(0, 9)]);
    setConsulta("");
  };

  const toggleAudio = () => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      toast.error("Tu navegador no soporta dictado por voz. Probá en Chrome, Edge o Safari.");
      return;
    }
    if (escuchando) {
      try {
        recRef.current?.stop();
      } catch {
        /* ignorar */
      }
      setEscuchando(false);
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = "es-AR";
      rec.interimResults = true;
      rec.continuous = false;
      ultimoTextoVozRef.current = "";

      rec.onresult = (ev) => {
        const parts: string[] = [];
        for (let i = 0; i < ev.results.length; i++) {
          const item = ev.results[i]?.[0];
          if (item?.transcript) parts.push(item.transcript);
        }
        const txt = parts.join(" ").trim();
        ultimoTextoVozRef.current = txt;
        setConsulta(txt);
      };

      rec.onerror = (ev) => {
        setEscuchando(false);
        if (ev.error === "not-allowed") {
          toast.error("Habilitá el permiso del micrófono en el navegador para hablar.");
        } else if (ev.error && ev.error !== "aborted" && ev.error !== "no-speech") {
          toast.error("No se pudo escuchar el audio. Intentá de nuevo.");
        }
      };

      rec.onend = () => {
        setEscuchando(false);
        const finalTxt = ultimoTextoVozRef.current.trim();
        if (finalTxt) {
          procesarConsulta(finalTxt);
        }
      };

      recRef.current = rec;
      rec.start();
      setEscuchando(true);
      toast.info("Escuchando… decí qué querés calcular (ej. “pared de 8 por 2,60”).");
    } catch {
      setEscuchando(false);
      toast.error("No se pudo iniciar el micrófono.");
    }
  };

  const compartirWhatsapp = (r: RespuestaAsistente) => {
    const lineas = [
      `*Asistente de obra — ${r.titulo}*`,
      `Medidas: ${r.resumenMedidas}`,
      "",
      "*Materiales estimados para comprar:*",
      ...r.pedido.map((it) => `• ${MATERIALES[it.key].nombre}: ${formatCompraCorralon(it)}`),
      ...(r.recetas.length > 0
        ? [
            "",
            "*Cómo preparar la mezcla:*",
            ...r.recetas.map((m) => `• ${m.titulo}: ${m.proporcion}`),
          ]
        : []),
      "",
      `Mano de obra estimada: ${fmtNum(r.horasOficial, 1)} h oficial · ${fmtNum(r.horasAyudante, 1)} h ayudante`,
    ];
    window.open(
      `https://wa.me/?text=${encodeURIComponent(lineas.join("\n"))}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const consultarEnGemini = async (r: RespuestaAsistente) => {
    const prompt = buildGeminiPrompt({
      titulo: r.titulo,
      resumenMedidas: r.resumenMedidas,
      pedido: r.pedido,
      recetas: r.recetas,
      horasOficial: r.horasOficial,
      horasAyudante: r.horasAyudante,
    });
    await abrirEnGemini(prompt);
    toast.success("Consulta copiada. Pegala en Gemini para ampliar la respuesta.");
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
      cantidades: { ...r.patch },
    });
    upsertObra(nueva);
    toast.success("Obra creada con el cálculo cargado.");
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

      <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col overflow-hidden p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" /> Asistente de Obra (Texto y Audio)
          </DialogTitle>
          <DialogDescription>
            Hablá por micrófono o escribí qué vas a construir. Obtené al instante materiales para
            el corralón, cómo preparar la mezcla en baldes y mano de obra estimada.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(ev) => {
              ev.preventDefault();
              procesarConsulta(consulta);
            }}
          >
            <div className="relative flex-1">
              <Input
                value={consulta}
                onChange={(ev) => setConsulta(ev.target.value)}
                placeholder={
                  escuchando
                    ? "Escuchando tu voz…"
                    : "Ej: Pared de 8 x 2,60 con ladrillo hueco del 12 y encadenado"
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
                  className={escuchando ? "animate-pulse" : ""}
                  title={escuchando ? "Detener micrófono" : "Hablar por micrófono"}
                >
                  {escuchando ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  <span>{escuchando ? "Escuchando…" : "Audio"}</span>
                </Button>
              )}
              <Button type="submit" className="flex-1 sm:flex-initial">
                <Send className="h-4 w-4" /> Calcular
              </Button>
            </div>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {EJEMPLOS_RAPIDOS.map((ej) => (
              <button
                key={ej}
                type="button"
                onClick={() => procesarConsulta(ej)}
                className="rounded-full border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
              >
                {ej}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Destino al cargar:</span>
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
            <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
              Tocá <b>Audio</b> para dictar con tu voz o elegí uno de los ejemplos de arriba para
              calcular al instante.
            </div>
          ) : (
            historial.map((r, idx) => (
              <div key={`${r.pregunta}-${idx}`} className="space-y-3 rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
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
                    <Button size="sm" variant="outline" onClick={() => void consultarEnGemini(r)}>
                      <Sparkles className="h-3.5 w-3.5" /> Gemini
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => compartirWhatsapp(r)}>
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                    </Button>
                    <Button size="sm" onClick={() => cargarEnCalculadora(r)}>
                      <PlusCircle className="h-3.5 w-3.5" /> Cargar
                    </Button>
                  </div>
                </div>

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

                <p className="text-[11px] text-muted-foreground">
                  Mano de obra estimada: <b>{fmtNum(r.horasOficial, 1)} h</b> oficial ·{" "}
                  <b>{fmtNum(r.horasAyudante, 1)} h</b> ayudante (aprox.{" "}
                  <b>{fmtNum((r.horasOficial + r.horasAyudante) / 8, 1)} jornales</b> de 8 h).
                </p>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
