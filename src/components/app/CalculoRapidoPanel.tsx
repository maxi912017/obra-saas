import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  BrickWall,
  Columns3,
  DollarSign,
  Droplets,
  Grid2x2,
  Home,
  Layers,
  MessageCircle,
  Mic,
  PaintBucket,
  PlusCircle,
  Send,
  Sparkles,
  Square,
  Wrench,
} from "lucide-react";
import { AsistenteObraModal } from "@/components/app/AsistenteObraModal";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { calcAll, consolidate, type CalcSettings, type Cantidades } from "@/lib/computo/calc";
import { MATERIALES } from "@/lib/computo/data";
import { fmtMoney, fmtNum } from "@/lib/format";
import {
  abrirEnGemini,
  buildGeminiPrompt,
  estimarPresupuestoRapido,
  formatCompraCorralon,
  responderConsultaCompleta,
  type PresupuestoEstimado,
  type RecetaMezcla,
  type RespuestaAsistente,
} from "@/lib/obra-assistant";
import { useAppState } from "@/lib/obras-store";

type TipoRapido =
  | "pared"
  | "platea"
  | "revoque"
  | "carpeta"
  | "encadenado"
  | "techo"
  | "piso"
  | "pintura";

interface CardMeta {
  id: TipoRapido;
  titulo: string;
  desc: string;
  icon: typeof BrickWall;
}

const CARDS: CardMeta[] = [
  { id: "pared", titulo: "Pared / Muro", desc: "Ladrillo hueco o común", icon: BrickWall },
  { id: "platea", titulo: "Platea / Contrapiso", desc: "Base de hormigón", icon: Layers },
  { id: "revoque", titulo: "Revoque", desc: "Azotado, grueso y fino", icon: Wrench },
  { id: "carpeta", titulo: "Carpeta", desc: "Hidrófuga o común", icon: Square },
  { id: "encadenado", titulo: "Viga / Columna", desc: "Encadenado y hierro", icon: Columns3 },
  { id: "techo", titulo: "Techo de chapa", desc: "Chapa y estructura", icon: Home },
  { id: "piso", titulo: "Piso cerámico", desc: "Cerámica, pegamento y pastina", icon: Grid2x2 },
  { id: "pintura", titulo: "Pintura", desc: "Látex interior / exterior", icon: PaintBucket },
];

const EJEMPLOS_CONSULTA = [
  "Pared de 8 x 2,60 con ladrillo hueco del 12 y encadenado",
  "Revoque exterior de 12 x 3 con 1 puerta",
  "Platea de 6 x 10",
  "Carpeta hidrófuga de 4 x 5",
];

function getRecetas(
  tipo: TipoRapido,
  variante: string,
  extraHidrofugo: boolean,
  extraEncadenado: boolean,
): RecetaMezcla[] {
  const recetas: RecetaMezcla[] = [];
  if (tipo === "pared") {
    recetas.push({
      titulo: "Mortero para asentar ladrillos",
      proporcion: "1 cemento : 1 cal : 3 arena (o 1 : 1/2 : 3 en muros portantes)",
      indicacion:
        "Mezclá en seco primero, sumá agua de a poco hasta lograr pasta cremosa que no chorree.",
    });
    if (extraHidrofugo) {
      recetas.push({
        titulo: "Azotado hidrófugo",
        proporcion: "1 cemento : 3 arena + hidrófugo en el agua (1:10)",
        indicacion:
          "Prepará una mezcla fluida y azotá con cuchara formando una capa pareja de ~5 mm.",
      });
    }
    if (extraEncadenado) {
      recetas.push({
        titulo: "Hormigón para viga de encadenado (H17/H21)",
        proporcion: "1 cemento : 3 arena gruesa : 3 piedra partida",
        indicacion:
          "Usá agua limpia sin exceso; vibrá o chuceá el hormigón para evitar huecos en los hierros.",
      });
    }
  } else if (tipo === "platea") {
    recetas.push(
      variante === "contrapiso"
        ? {
            titulo: "Hormigón pobre para contrapiso",
            proporcion: "1/4 cemento : 1 cal : 4 arena gruesa : 8 cascote",
            indicacion:
              "Regleá bien el nivel y compactá el terreno húmedo antes de volcar el contrapiso.",
          }
        : {
            titulo: "Hormigón armado para platea (H21)",
            proporcion: "Elaborado H21 (o en obra: 1 cemento : 2 arena gruesa : 3 piedra)",
            indicacion:
              "Colocá film de polietileno debajo y levantá la malla con separadores para cubrirla de hormigón.",
          },
    );
  } else if (tipo === "revoque") {
    if (variante === "ext_completo") {
      recetas.push({
        titulo: "Azotado hidrófugo (1ª capa)",
        proporcion: "1 cemento : 3 arena + hidrófugo en el agua (1:10)",
        indicacion:
          "Mojá la pared antes de aplicar y dejá textura áspera para que agarre el grueso.",
      });
    }
    if (variante !== "fino_int") {
      recetas.push({
        titulo: "Revoque grueso",
        proporcion: "1/4 cemento : 1 cal : 3 arena (o premezcla)",
        indicacion: "Aplicá sobre fajas a plomo, emparejá con regla y fratasá suave.",
      });
    }
    if (variante !== "grueso_int") {
      recetas.push({
        titulo: "Revoque fino",
        proporcion: "1/4 cemento : 1 cal aérea : 3 arena fina zarandeada",
        indicacion: "Terminá con fratás de fieltro húmedo para dejar la superficie lista para pintar.",
      });
    }
  } else if (tipo === "carpeta") {
    recetas.push({
      titulo: variante === "carpeta_hidrofuga" ? "Carpeta hidrófuga" : "Carpeta común de nivelación",
      proporcion:
        variante === "carpeta_hidrofuga"
          ? "1 cemento : 3 arena + hidrófugo en el agua (1:10)"
          : "1 cemento : 3 a 4 arena gruesa",
      indicacion:
        "Dejá espesor mínimo de 2–3 cm, regleá parejo y mantené húmeda 48 h para que no fisure.",
    });
  } else if (tipo === "encadenado") {
    recetas.push({
      titulo: "Hormigón estructural (1:3:3)",
      proporcion: "1 cemento : 3 arena gruesa : 3 piedra partida",
      indicacion:
        "Armá estribos bien atados con alambre recocido y respetá el recubrimiento de separadores.",
    });
  } else if (tipo === "piso") {
    recetas.push({
      titulo: "Adhesivo y pastina",
      proporcion: "Seguir litros de agua indicados en la bolsa (pegamento impermeable en exteriores)",
      indicacion: "Peiná con llana dentada de 8–10 mm y dejá junta uniforme con separadores.",
    });
  }
  return recetas;
}

function parsePos(val: string): number {
  const n = Number(val.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function CalculoRapidoPanel({
  settings,
  onApplyPatch,
}: {
  settings: CalcSettings;
  onApplyPatch: (patch: Cantidades) => void;
}) {
  const appState = useAppState();
  const [consulta, setConsulta] = useState("");
  const [respuesta, setRespuesta] = useState<RespuestaAsistente | null>(null);

  const [tipo, setTipo] = useState<TipoRapido>("pared");
  const [variante, setVariante] = useState<string>("mamp_cer_12_noport");
  const [largo, setLargo] = useState<string>("8");
  const [alto, setAlto] = useState<string>("2.6");
  const [descuentoM2, setDescuentoM2] = useState<string>("0");
  const [incluirHidrofugo, setIncluirHidrofugo] = useState(false);
  const [incluirEncadenado, setIncluirEncadenado] = useState(false);

  const enviarConsulta = (texto: string) => {
    const res = responderConsultaCompleta(texto, appState);
    if (!res) {
      toast.error(
        "No reconocí la tarea. Tocá “Voz e IA completa” para hacer consultas abiertas o dictar por micrófono.",
      );
      return;
    }
    setRespuesta(res);
  };

  const seleccionarTipo = (next: TipoRapido) => {
    setTipo(next);
    setDescuentoM2("0");
    if (next === "pared") {
      setVariante("mamp_cer_12_noport");
      setLargo("8");
      setAlto("2.6");
    } else if (next === "platea") {
      setVariante("platea_h21");
      setLargo("6");
      setAlto("10");
    } else if (next === "revoque") {
      setVariante("ext_completo");
      setLargo("8");
      setAlto("2.6");
    } else if (next === "carpeta") {
      setVariante("carpeta_hidrofuga");
      setLargo("4");
      setAlto("5");
    } else if (next === "encadenado") {
      setVariante("encadenado");
      setLargo("12");
      setAlto("1");
    } else if (next === "techo") {
      setVariante("chapa_sinusoidal");
      setLargo("6");
      setAlto("8");
    } else if (next === "piso") {
      setVariante("piso_cer_int");
      setLargo("4");
      setAlto("5");
    } else if (next === "pintura") {
      setVariante("pintura_latex_int");
      setLargo("10");
      setAlto("2.6");
    }
  };

  const l = parsePos(largo);
  const h = parsePos(alto);
  const desc = parsePos(descuentoM2);
  const medidaBase = tipo === "encadenado" ? l : Math.max(0, l * h - desc);

  const patch = useMemo<Cantidades>(() => {
    if (medidaBase <= 0) return {};
    if (tipo === "pared") {
      const p: Cantidades = { [variante]: medidaBase };
      if (incluirHidrofugo) p["azotado_ext"] = medidaBase;
      if (incluirEncadenado && l > 0) p["encadenado"] = l;
      return p;
    }
    if (tipo === "revoque") {
      if (variante === "ext_completo") {
        return { azotado_ext: medidaBase, grueso_ext: medidaBase, fino_ext: medidaBase };
      }
      if (variante === "int_completo") {
        return { grueso_int: medidaBase, fino_int: medidaBase };
      }
      return { [variante]: medidaBase };
    }
    return { [variante]: medidaBase };
  }, [tipo, variante, medidaBase, incluirHidrofugo, incluirEncadenado, l]);

  const resultados = useMemo(() => calcAll(patch, settings), [patch, settings]);
  const pedido = useMemo(() => consolidate(resultados, settings), [resultados, settings]);
  const horasOf = resultados.reduce((s, r) => s + r.horasOficial, 0);
  const horasAy = resultados.reduce((s, r) => s + r.horasAyudante, 0);
  const presupuestoActual = useMemo(
    () =>
      pedido.length > 0 ? estimarPresupuestoRapido(pedido, horasOf, horasAy, settings) : null,
    [pedido, horasOf, horasAy, settings],
  );
  const recetas = getRecetas(tipo, variante, incluirHidrofugo, incluirEncadenado);

  const compartirWhatsapp = (data: {
    titulo: string;
    resumen: string;
    items: typeof pedido;
    mezclas: RecetaMezcla[];
    hOf: number;
    hAy: number;
    presup?: PresupuestoEstimado | null | undefined;
  }) => {
    if (data.items.length === 0) return;
    const lineas = [
      `*Cálculo rápido — ${data.titulo}*`,
      `Medidas: ${data.resumen}`,
      "",
      "*Materiales estimados para comprar:*",
      ...data.items.map((it) => `• ${MATERIALES[it.key].nombre}: ${formatCompraCorralon(it)}`),
      ...(data.presup
        ? [
            "",
            "*Presupuesto orientativo:*",
            `• Trabajo completo (Mat. + M.O.): ${fmtMoney(data.presup.precioClienteCompletoArs)}`,
            `• Solo Mano de Obra: ${fmtMoney(data.presup.precioClienteSoloMoArs)}`,
          ]
        : []),
      ...(data.mezclas.length > 0
        ? [
            "",
            "*Cómo preparar la mezcla:*",
            ...data.mezclas.map((r) => `• ${r.titulo}: ${r.proporcion}`),
          ]
        : []),
      "",
      `Mano de obra estimada: ${fmtNum(data.hOf, 1)} h oficial · ${fmtNum(data.hAy, 1)} h ayudante`,
    ];
    window.open(
      `https://wa.me/?text=${encodeURIComponent(lineas.join("\n"))}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const consultarEnGemini = async (data: {
    titulo: string;
    resumen: string;
    items: typeof pedido;
    mezclas: RecetaMezcla[];
    hOf: number;
    hAy: number;
  }) => {
    const prompt = buildGeminiPrompt({
      titulo: data.titulo,
      resumenMedidas: data.resumen,
      pedido: data.items,
      recetas: data.mezclas,
      horasOficial: data.hOf,
      horasAyudante: data.hAy,
    });
    await abrirEnGemini(prompt);
    toast.success("Consulta copiada. Pegala en Gemini para ampliar la respuesta.");
  };

  const cardActual = CARDS.find((c) => c.id === tipo);
  const resumenActual =
    tipo === "encadenado"
      ? `${fmtNum(l, 2)} metros lineales`
      : `${fmtNum(l, 2)} × ${fmtNum(h, 2)} m${desc > 0 ? ` (−${fmtNum(desc, 2)} m²)` : ""} = ${fmtNum(medidaBase, 2)} m²`;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h2 className="text-base font-bold">Asistente de obra (Cálculos, Presupuestos y Voz)</h2>
          </div>
          <AsistenteObraModal
            trigger={
              <Button type="button" variant="outline" size="sm" className="bg-background">
                <Mic className="h-3.5 w-3.5 text-primary" /> Voz e IA completa
              </Button>
            }
          />
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Escribí o dictá por micrófono qué necesitás calcular o presupuestar (materiales, mezclas
          en baldes, mano de obra, vencimientos o pagos).
        </p>

        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          onSubmit={(ev) => {
            ev.preventDefault();
            enviarConsulta(consulta);
          }}
        >
          <Input
            value={consulta}
            onChange={(ev) => setConsulta(ev.target.value)}
            placeholder="Ej: Quiero levantar una pared de 8 x 2,60 con ladrillo hueco del 12 y encadenado"
            className="bg-background"
          />
          <Button type="submit" className="shrink-0">
            <Send className="h-4 w-4" /> Calcular
          </Button>
        </form>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {EJEMPLOS_CONSULTA.map((ej) => (
            <button
              key={ej}
              type="button"
              onClick={() => {
                setConsulta(ej);
                enviarConsulta(ej);
              }}
              className="rounded-full border bg-background px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
            >
              {ej}
            </button>
          ))}
        </div>

        {respuesta && (
          <div className="mt-3 space-y-3 rounded-xl border bg-background p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">{respuesta.titulo}</h3>
                <p className="text-xs text-muted-foreground">{respuesta.resumenMedidas}</p>
                {respuesta.aviso && (
                  <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                    {respuesta.aviso}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void consultarEnGemini({
                      titulo: respuesta.titulo,
                      resumen: respuesta.resumenMedidas,
                      items: respuesta.pedido,
                      mezclas: respuesta.recetas,
                      hOf: respuesta.horasOficial,
                      hAy: respuesta.horasAyudante,
                    })
                  }
                >
                  <Sparkles className="h-3.5 w-3.5" /> Consultar en Gemini
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    compartirWhatsapp({
                      titulo: respuesta.titulo,
                      resumen: respuesta.resumenMedidas,
                      items: respuesta.pedido,
                      mezclas: respuesta.recetas,
                      hOf: respuesta.horasOficial,
                      hAy: respuesta.horasAyudante,
                      presup: respuesta.presupuesto,
                    })
                  }
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </Button>
                {Object.keys(respuesta.patch).length > 0 && (
                  <Button
                    size="sm"
                    onClick={() => {
                      onApplyPatch(respuesta.patch);
                      toast.success("Cargado en el cómputo completo.");
                    }}
                  >
                    <PlusCircle className="h-3.5 w-3.5" /> Cargar
                  </Button>
                )}
              </div>
            </div>

            {respuesta.textoRespuesta && (
              <p className="rounded-lg border bg-muted/20 p-2.5 text-xs">{respuesta.textoRespuesta}</p>
            )}
            {respuesta.bullets && respuesta.bullets.length > 0 && (
              <ul className="space-y-1 rounded-lg border bg-muted/20 p-2.5 text-xs">
                {respuesta.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}

            {respuesta.presupuesto && (
              <div className="grid grid-cols-1 gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs sm:grid-cols-2">
                <div>
                  <span className="block text-[11px] text-muted-foreground">
                    Presupuesto trabajo completo
                  </span>
                  <b className="text-sm text-primary">
                    {fmtMoney(respuesta.presupuesto.precioClienteCompletoArs)}
                  </b>
                </div>
                <div>
                  <span className="block text-[11px] text-muted-foreground">
                    Presupuesto solo Mano de Obra
                  </span>
                  <b className="text-sm">
                    {fmtMoney(respuesta.presupuesto.precioClienteSoloMoArs)}
                  </b>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {respuesta.pedido.map((it) => (
                <div
                  key={it.key}
                  className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs"
                >
                  <span className="truncate font-medium">{MATERIALES[it.key].nombre}</span>
                  <span className="shrink-0 font-bold tabular text-primary">
                    {formatCompraCorralon(it)}
                  </span>
                </div>
              ))}
            </div>

            {respuesta.recetas.length > 0 && (
              <div className="space-y-1.5 rounded-lg border bg-muted/30 p-2.5 text-xs">
                <p className="flex items-center gap-1 font-bold text-primary">
                  <Droplets className="h-3.5 w-3.5" /> Mezcla en baldes
                </p>
                {respuesta.recetas.map((r) => (
                  <p key={r.titulo}>
                    <b>{r.titulo}:</b> {r.proporcion}
                  </p>
                ))}
              </div>
            )}

            <p className="text-[11px] text-muted-foreground">
              Mano de obra estimada: <b>{fmtNum(respuesta.horasOficial, 1)} h</b> oficial ·{" "}
              <b>{fmtNum(respuesta.horasAyudante, 1)} h</b> ayudante.
            </p>
          </div>
        )}
      </div>

      <div className="rounded-xl border bg-card p-4 shadow-card">
        <h2 className="text-base font-bold">¿Qué vas a hacer?</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Elegí una tarea, cargá 2 medidas y obtené al instante la lista para el corralón y la receta
          de la mezcla en baldes.
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {CARDS.map((card) => {
            const Icon = card.icon;
            const active = tipo === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => seleccionarTipo(card.id)}
                className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors ${
                  active
                    ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                    : "bg-background hover:border-primary/40"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "text-primary" : "text-muted-foreground"}`} />
                <span className="text-sm font-semibold leading-tight">{card.titulo}</span>
                <span className="text-[11px] text-muted-foreground">{card.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_1fr]">
        <div className="space-y-3 rounded-xl border bg-card p-4 shadow-card">
          <h3 className="text-sm font-bold">Medidas simples</h3>

          <div className="grid gap-1.5">
            <Label>Tipo / variante</Label>
            <Select value={variante} onValueChange={setVariante}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tipo === "pared" && (
                  <>
                    <SelectItem value="mamp_cer_12_noport">Ladrillo hueco 12×18×33</SelectItem>
                    <SelectItem value="mamp_cer_12_port">Ladrillo portante 12×18×33</SelectItem>
                    <SelectItem value="mamp_cer_18_noport">Ladrillo hueco 18×18×33</SelectItem>
                    <SelectItem value="mamp_cer_18_port">Ladrillo portante 18×19×33</SelectItem>
                    <SelectItem value="mamp_comun_015">Ladrillo común (muro 0,15 m)</SelectItem>
                    <SelectItem value="mamp_comun_020">Ladrillo común (muro 0,20 m)</SelectItem>
                  </>
                )}
                {tipo === "platea" && (
                  <>
                    <SelectItem value="platea_h21">Platea H° A° H21 (10 cm)</SelectItem>
                    <SelectItem value="contrapiso">Contrapiso de H° pobre</SelectItem>
                  </>
                )}
                {tipo === "revoque" && (
                  <>
                    <SelectItem value="ext_completo">Exterior (Azotado + Grueso + Fino)</SelectItem>
                    <SelectItem value="int_completo">Interior (Grueso + Fino)</SelectItem>
                    <SelectItem value="grueso_int">Solo revoque grueso</SelectItem>
                    <SelectItem value="fino_int">Solo revoque fino</SelectItem>
                  </>
                )}
                {tipo === "carpeta" && (
                  <>
                    <SelectItem value="carpeta_hidrofuga">Carpeta hidrófuga</SelectItem>
                    <SelectItem value="carpeta_nivelacion">Carpeta común / nivelación</SelectItem>
                  </>
                )}
                {tipo === "encadenado" && (
                  <>
                    <SelectItem value="encadenado">Viga de encadenado 20×20 cm</SelectItem>
                    <SelectItem value="encadenado_columna">Columna encadenado 15×20 cm</SelectItem>
                  </>
                )}
                {tipo === "techo" && (
                  <>
                    <SelectItem value="chapa_sinusoidal">Chapa sinusoidal (perfiles C)</SelectItem>
                    <SelectItem value="chapa_madera">Chapa sobre madera</SelectItem>
                  </>
                )}
                {tipo === "piso" && (
                  <>
                    <SelectItem value="piso_cer_int">Piso cerámico interior</SelectItem>
                    <SelectItem value="piso_cer_ext">Piso cerámico exterior</SelectItem>
                  </>
                )}
                {tipo === "pintura" && (
                  <>
                    <SelectItem value="pintura_latex_int">Látex interior</SelectItem>
                    <SelectItem value="pintura_latex_ext">Látex impermeable exterior</SelectItem>
                    <SelectItem value="pintura_esmalte">Esmalte sintético</SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="qr-largo">
                {tipo === "encadenado" ? "Metros lineales" : "Largo / Ancho (m)"}
              </Label>
              <Input
                id="qr-largo"
                type="number"
                min="0"
                step="0.1"
                value={largo}
                onChange={(e) => setLargo(e.target.value)}
                className="text-right tabular"
              />
            </div>
            {tipo !== "encadenado" && (
              <div className="grid gap-1.5">
                <Label htmlFor="qr-alto">
                  {tipo === "pared" || tipo === "revoque" || tipo === "pintura"
                    ? "Alto (m)"
                    : "Largo / Prof. (m)"}
                </Label>
                <Input
                  id="qr-alto"
                  type="number"
                  min="0"
                  step="0.1"
                  value={alto}
                  onChange={(e) => setAlto(e.target.value)}
                  className="text-right tabular"
                />
              </div>
            )}
          </div>

          {(tipo === "pared" || tipo === "revoque" || tipo === "pintura") && (
            <div className="grid gap-1.5">
              <Label htmlFor="qr-desc">Descontar puertas/ventanas (m², opcional)</Label>
              <Input
                id="qr-desc"
                type="number"
                min="0"
                step="0.1"
                value={descuentoM2}
                onChange={(e) => setDescuentoM2(e.target.value)}
                className="text-right tabular"
              />
            </div>
          )}

          {tipo === "pared" && (
            <div className="space-y-2 border-t pt-2.5 text-xs">
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox
                  checked={incluirHidrofugo}
                  onCheckedChange={(v) => setIncluirHidrofugo(v === true)}
                />
                <span>Incluir azotado hidrófugo (impermeabilización)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox
                  checked={incluirEncadenado}
                  onCheckedChange={(v) => setIncluirEncadenado(v === true)}
                />
                <span>Sumar viga de encadenado superior ({fmtNum(l, 1)} m lineales)</span>
              </label>
            </div>
          )}

          <div className="rounded-lg border bg-muted/40 p-3 text-center">
            <span className="text-xs text-muted-foreground">Total a calcular</span>
            <p className="text-2xl font-extrabold tabular text-primary">
              {fmtNum(medidaBase, 2)} {tipo === "encadenado" ? "m lineales" : "m²"}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border bg-card p-4 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Materiales listos para pedir</h3>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pedido.length === 0}
                  onClick={() =>
                    void consultarEnGemini({
                      titulo: cardActual?.titulo ?? tipo,
                      resumen: resumenActual,
                      items: pedido,
                      mezclas: recetas,
                      hOf: horasOf,
                      hAy: horasAy,
                    })
                  }
                >
                  <Sparkles className="h-3.5 w-3.5" /> Consultar en Gemini
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pedido.length === 0}
                  onClick={() =>
                    compartirWhatsapp({
                      titulo: cardActual?.titulo ?? tipo,
                      resumen: resumenActual,
                      items: pedido,
                      mezclas: recetas,
                      hOf: horasOf,
                      hAy: horasAy,
                      presup: presupuestoActual,
                    })
                  }
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Compartir por WhatsApp
                </Button>
                <Button
                  size="sm"
                  disabled={Object.keys(patch).length === 0}
                  onClick={() => {
                    onApplyPatch(patch);
                    toast.success("Cargado en el cómputo completo.");
                  }}
                >
                  <PlusCircle className="h-3.5 w-3.5" /> Cargar en el cómputo
                </Button>
              </div>
            </div>

            {pedido.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Ingresá medidas mayores a 0 para ver los materiales.
              </p>
            ) : (
              <>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {pedido.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-sm"
                    >
                      <span className="truncate font-medium">{MATERIALES[item.key].nombre}</span>
                      <span className="shrink-0 font-bold tabular text-primary">
                        {formatCompraCorralon(item)}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  Mano de obra estimada: <b>{fmtNum(horasOf, 1)} h</b> oficial ·{" "}
                  <b>{fmtNum(horasAy, 1)} h</b> ayudante (referencia aprox.{" "}
                  <b>{fmtNum((horasOf + horasAy) / 8, 1)} jornales</b> de 8 h).
                </p>

                {presupuestoActual && (
                  <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
                    <p className="mb-1.5 flex items-center gap-1 font-bold text-emerald-800 dark:text-emerald-300">
                      <DollarSign className="h-3.5 w-3.5" /> Presupuesto orientativo al cliente
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-md border bg-background/90 px-2.5 py-1.5">
                        <span className="block text-[11px] text-muted-foreground">
                          Trabajo completo (Materiales + M.O.)
                        </span>
                        <b className="text-sm text-primary">
                          {fmtMoney(presupuestoActual.precioClienteCompletoArs)}
                        </b>
                      </div>
                      <div className="rounded-md border bg-background/90 px-2.5 py-1.5">
                        <span className="block text-[11px] text-muted-foreground">
                          Solo Mano de Obra
                        </span>
                        <b className="text-sm">
                          {fmtMoney(presupuestoActual.precioClienteSoloMoArs)}
                        </b>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {recetas.length > 0 && (
            <div className="rounded-xl border border-primary/25 bg-primary/5 p-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-primary">
                <Droplets className="h-4 w-4" /> Cómo preparar la mezcla (en baldes)
              </h3>
              <div className="space-y-2.5">
                {recetas.map((r) => (
                  <div key={r.titulo} className="rounded-lg border bg-background/80 p-2.5 text-xs">
                    <div className="font-bold text-foreground">{r.titulo}</div>
                    <div className="mt-0.5 font-semibold text-primary">{r.proporcion}</div>
                    <p className="mt-1 text-muted-foreground">{r.indicacion}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
