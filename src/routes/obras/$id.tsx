import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
  BarChart,
} from "recharts";
import {
  ArrowLeft,
  Calculator,
  Camera,
  CheckCircle2,
  CloudUpload,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ObraDialog } from "@/components/app/ObraDialog";
import { MovimientoDialog } from "@/components/app/MovimientoDialog";
import { NotaDialog } from "@/components/app/NotaDialog";
import { RecordatorioDialog } from "@/components/app/RecordatorioDialog";
import { estadoBg } from "@/components/app/ObraCard";
import {
  ESTADOS,
  TIPOS_RECORDATORIO,
  deleteMovimiento,
  deleteNota,
  deleteRecordatorio,
  etiquetaCategoria,
  toggleMovimientoPagado,
  toggleRecordatorio,
  useAppState,
} from "@/lib/obras-store";
import {
  abrirArchivoNube,
  canEditCloud,
  descargarArchivoNube,
  eliminarArchivoNube,
  listarArchivosNube,
  obtenerUrlArchivoNube,
  subirFotoNube,
  subirPdfNube,
  useCloudStatus,
  type ArchivoNube,
} from "@/lib/cloud-sync";
import { calcAll, consolidate } from "@/lib/computo/calc";
import { MATERIALES } from "@/lib/computo/data";
import { flujoPorMes, hoyFecha, resumenObra } from "@/lib/finanzas";
import { fmtMoney, fmtNum } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/obras/$id")({
  head: () => ({
    meta: [
      { title: "Ficha de obra — AR Constructora" },
      {
        name: "description",
        content: "Avance, movimientos de caja, materiales y recordatorios de la obra.",
      },
    ],
  }),
  component: FichaObra,
});

const CLAVE_MATERIALES = [
  "cemento",
  "cal_hidraulica",
  "cal_aerea",
  "arena_gruesa",
  "arena_fina",
  "piedra",
];

const tipoRecordatorio = (key: string) =>
  TIPOS_RECORDATORIO.find((t) => t.key === key)?.label ?? key;

function FichaObra() {
  const { id } = Route.useParams();
  const { obras, settings } = useAppState();
  const cloud = useCloudStatus();
  // Las obras viven en el almacenamiento del dispositivo: hasta montar, el servidor no las conoce.
  const [montado, setMontado] = useState(false);
  const [pdfs, setPdfs] = useState<ArchivoNube[]>([]);
  const [fotos, setFotos] = useState<{ archivo: ArchivoNube; url: string }[]>([]);
  const [cargandoPdfs, setCargandoPdfs] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [subiendoPdf, setSubiendoPdf] = useState(false);
  const [busyArchivo, setBusyArchivo] = useState<{
    id: string;
    accion: "abrir" | "descargar";
  } | null>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const fotoInputRef = useRef<HTMLInputElement>(null);

  const accionarArchivo = async (doc: ArchivoNube, accion: "abrir" | "descargar") => {
    setBusyArchivo({ id: doc.id, accion });
    try {
      if (accion === "abrir") await abrirArchivoNube(doc);
      else {
        await descargarArchivoNube(doc);
        toast.success(`Descarga lista: ${doc.nombre}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo abrir el archivo.");
    } finally {
      setBusyArchivo(null);
    }
  };
  useEffect(() => setMontado(true), []);

  const recargarArchivos = async () => {
    if (!cloud.configured || !cloud.session || cloud.vaultStatus !== "unlocked") return;
    setCargandoPdfs(true);
    try {
      const [docs, imgs] = await Promise.all([
        listarArchivosNube("pdfs", id),
        listarArchivosNube("fotos", id),
      ]);
      setPdfs(docs);
      const urls = await Promise.all(
        imgs.map(async (archivo) => ({
          archivo,
          url: await obtenerUrlArchivoNube(archivo),
        })),
      );
      setFotos((prev) => {
        for (const p of prev) URL.revokeObjectURL(p.url);
        return urls;
      });
    } catch {
      /* ignorar si aún no hay sesión */
    } finally {
      setCargandoPdfs(false);
    }
  };

  useEffect(() => {
    void recargarArchivos();
    return () => {
      setFotos((prev) => {
        for (const p of prev) URL.revokeObjectURL(p.url);
        return [];
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, cloud.session?.user?.id, cloud.vaultStatus]);

  const obra = obras.find((o) => o.id === id);

  const datos = useMemo(() => {
    if (!obra) return null;
    const lineas = consolidate(calcAll(obra.cantidades, settings), settings);
    const cemento = lineas.find((l) => l.key === "cemento");
    const materiales = lineas
      .filter((l) => CLAVE_MATERIALES.includes(l.key))
      .map((l) => ({
        name: MATERIALES[l.key]?.nombre ?? l.key,
        value: l.comercial.cantidad,
        unidad: l.comercial.unidad,
      }));
    return { finanzas: resumenObra(obra), flujo: flujoPorMes(obra), cemento, materiales };
  }, [obra, settings]);

  if (!montado || !obra || !datos) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 p-4 sm:p-6">
        <p className="text-sm text-muted-foreground">
          {montado
            ? "Esta obra no está guardada en este dispositivo: puede estar en otra computadora o haberse borrado."
            : "Cargando la obra…"}
        </p>
        <Button asChild variant="outline" size="sm">
          <Link to="/">Volver al panel</Link>
        </Button>
      </div>
    );
  }

  const estado = ESTADOS.find((e) => e.key === obra.estado);
  const recordatorios = [...obra.recordatorios].sort(
    (a, b) => Number(a.hecho) - Number(b.hecho) || a.fecha.localeCompare(b.fecha),
  );
  const wa = obra.telefono.replace(/\D/g, "");

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Volver al panel
      </Link>

      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">
            Ficha de obra
          </p>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">{obra.nombre}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {obra.cliente || "Sin cliente"}
            {obra.ubicacion ? ` · ${obra.ubicacion}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ObraDialog
            obra={obra}
            trigger={
              <Button variant="outline">
                <Pencil className="h-4 w-4" /> Editar datos
              </Button>
            }
          />
          <Button asChild variant="secondary">
            <Link to="/calculadora" search={{ obra: obra.id }}>
              <Calculator className="h-4 w-4" /> Cómputo
            </Link>
          </Button>
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "rounded-full px-3 py-1 text-xs font-semibold text-primary-foreground",
            estadoBg[obra.estado],
          )}
        >
          {estado?.label}
        </span>
        {obra.capataz && (
          <span className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
            Capataz: {obra.capataz}
          </span>
        )}
        {wa && (
          <Button asChild variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs">
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp al cliente
            </a>
          </Button>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica label="Ingresos cobrados" value={fmtMoney(datos.finanzas.ingresos)} />
        <Metrica label="Egresos pagados" value={fmtMoney(datos.finanzas.egresos)} />
        <Metrica
          label="Saldo de la obra"
          value={fmtMoney(datos.finanzas.saldo)}
          tono={datos.finanzas.saldo < 0 ? "malo" : "bueno"}
        />
        <Metrica
          label="Falta cobrar"
          value={obra.presupuesto > 0 ? fmtMoney(datos.finanzas.porCobrar) : "Sin presupuesto"}
          hint={
            obra.presupuesto > 0
              ? `Sobre ${fmtMoney(obra.presupuesto)}`
              : "Cargá el presupuesto al editar"
          }
        />
      </section>

      <section className="rounded-xl border bg-card p-4 shadow-card">
        <div className="mb-1.5 flex justify-between text-xs">
          <span className="text-muted-foreground">Avance de obra</span>
          <span className="font-semibold tabular">{obra.progreso}%</span>
        </div>
        <Progress value={obra.progreso} className="h-2" />
        <p className="mt-2 text-xs text-muted-foreground">
          {fmtNum(obra.superficie)} m² · {obra.fechaInicio || "sin fecha de inicio"}
          {obra.fechaFin ? ` → ${obra.fechaFin}` : ""}
        </p>
        {datos.cemento && datos.cemento.comercial.cantidad > 0 && (
          <p className="mt-3 rounded-lg bg-secondary px-3 py-2 text-xs font-semibold text-secondary-foreground">
            Cemento a pedir: {fmtNum(datos.cemento.comercial.cantidad, 0)}{" "}
            {datos.cemento.comercial.unidad}
          </p>
        )}
      </section>

      <Tabs defaultValue="movimientos" className="gap-4">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="movimientos">Movimientos</TabsTrigger>
          <TabsTrigger value="materiales">Materiales</TabsTrigger>
          <TabsTrigger value="notas">Notas y recordatorios</TabsTrigger>
          <TabsTrigger value="documentos">Fotos y documentos</TabsTrigger>
        </TabsList>

        <TabsContent value="movimientos" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold">Flujo de caja</h2>
            <MovimientoDialog
              obraId={obra.id}
              trigger={
                <Button size="sm">
                  <Plus className="h-4 w-4" /> Registrar movimiento
                </Button>
              }
            />
          </div>
          <div className="h-64 rounded-xl border bg-card p-3 shadow-card">
            {datos.flujo.length === 0 ? (
              <p className="grid h-full place-items-center text-sm text-muted-foreground">
                Todavía no hay movimientos. Registrá el primer cobro o pago para ver acá si la obra
                va en negro.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={datos.flujo} margin={{ left: -12, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickFormatter={(v) => `${Math.round(Number(v) / 1_000_000)}M`}
                    width={44}
                  />
                  <Tooltip
                    formatter={(v, nombre) => [fmtMoney(Number(v)), String(nombre)]}
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      color: "var(--popover-foreground)",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="ingresos"
                    name="Ingresos del mes"
                    stroke="var(--status-entregado)"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="egresos"
                    name="Egresos del mes"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="acumulado"
                    name="Saldo acumulado"
                    stroke="var(--status-terminaciones)"
                    strokeWidth={2.5}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          <ul className="divide-y rounded-xl border bg-card shadow-card">
            {obra.movimientos.length === 0 && (
              <li className="p-4 text-sm text-muted-foreground">Sin movimientos cargados.</li>
            )}
            {[...obra.movimientos]
              .sort((a, b) => b.fecha.localeCompare(a.fecha))
              .map((m) => (
                <li key={m.id} className="flex items-center gap-3 p-3 text-sm">
                  <span className="w-20 shrink-0 text-xs tabular text-muted-foreground">
                    {m.fecha}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {m.contra || (m.tipo === "ingreso" ? "Cobro" : "Pago")}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {etiquetaCategoria(m.categoria)} · {m.concepto || "—"}
                      {!m.pagado && (
                        <span className="ml-1 font-semibold text-primary">
                          · pendiente{m.vencimiento ? ` vence ${m.vencimiento}` : ""}
                        </span>
                      )}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-semibold tabular",
                      m.tipo === "ingreso" ? "text-foreground" : "text-primary",
                    )}
                  >
                    {m.tipo === "ingreso" ? "+" : "−"}
                    {fmtMoney(m.monto)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                    title={m.pagado ? "Marcar como pendiente" : "Marcar como realizado/pagado"}
                    aria-label="Cambiar estado de pago"
                    onClick={() => toggleMovimientoPagado(obra.id, m.id)}
                  >
                    <CheckCircle2 className={cn("h-4 w-4", m.pagado && "text-emerald-600")} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label="Borrar movimiento"
                    onClick={() => {
                      if (confirm("¿Borrar este movimiento?")) deleteMovimiento(obra.id, m.id);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
          </ul>
        </TabsContent>

        <TabsContent value="materiales" className="space-y-4">
          <h2 className="font-display text-lg font-bold">Materiales a pedir por esta obra</h2>
          <div className="h-64 rounded-xl border bg-card p-3 shadow-card">
            {datos.materiales.length === 0 ? (
              <p className="grid h-full place-items-center text-sm text-muted-foreground">
                Cargá cantidades en la calculadora para ver acá los materiales de esta obra.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={datos.materiales} margin={{ left: -10, right: 8 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    interval={0}
                    angle={-15}
                    dy={8}
                    height={50}
                  />
                  <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    formatter={(v, _n, p) => [
                      `${fmtNum(Number(v))} ${(p.payload as { unidad: string }).unidad}`,
                      "Cantidad",
                    ]}
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      color: "var(--popover-foreground)",
                    }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {datos.materiales.map((m) => (
                      <Cell key={m.name} fill="var(--primary)" />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/calculadora" search={{ obra: obra.id }}>
              Abrir el cómputo completo
            </Link>
          </Button>
        </TabsContent>

        <TabsContent value="notas" className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">Recordatorios</h2>
              <RecordatorioDialog
                obraId={obra.id}
                trigger={
                  <Button size="sm" variant="outline">
                    <Plus className="h-4 w-4" /> Nuevo
                  </Button>
                }
              />
            </div>
            <ul className="divide-y rounded-xl border bg-card shadow-card">
              {recordatorios.length === 0 && (
                <li className="p-4 text-sm text-muted-foreground">Sin vencimientos pendientes.</li>
              )}
              {recordatorios.map((r) => {
                const vencido = r.fecha < hoyFecha();
                return (
                  <li key={r.id} className="flex items-center gap-3 p-3 text-sm">
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 accent-[var(--primary)]"
                      checked={r.hecho}
                      onChange={() => toggleRecordatorio(obra.id, r.id)}
                      aria-label={`Marcar como hecho: ${r.titulo}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate font-semibold",
                          r.hecho && "text-muted-foreground line-through",
                        )}
                      >
                        {r.titulo}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {tipoRecordatorio(r.tipo)} · {r.fecha}
                        {r.hora ? ` · ${r.hora} hs` : ""}
                        {r.hecho ? " · hecho" : vencido ? " · vencido" : ""}
                      </span>
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label="Borrar recordatorio"
                      onClick={() => deleteRecordatorio(obra.id, r.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">Línea de tiempo</h2>
              <NotaDialog
                obraId={obra.id}
                trigger={
                  <Button size="sm" variant="outline">
                    <Plus className="h-4 w-4" /> Nueva nota
                  </Button>
                }
              />
            </div>
            <ol className="space-y-3">
              {obra.notasObra.length === 0 && (
                <li className="text-sm text-muted-foreground">Sin notas todavía.</li>
              )}
              {obra.notasObra.map((n) => (
                <li key={n.id} className="rounded-xl border bg-card p-3 shadow-card">
                  <div className="flex items-start justify-between gap-2">
                    <time className="text-xs text-muted-foreground">
                      {new Date(n.fecha).toLocaleString("es-AR", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </time>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      aria-label="Borrar nota"
                      onClick={() => deleteNota(obra.id, n.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{n.texto}</p>
                </li>
              ))}
            </ol>
          </section>
        </TabsContent>

        <TabsContent value="documentos" className="space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold">Fotos de obra (cifradas)</h2>
                <p className="text-xs text-muted-foreground">
                  Avances y relevamientos cifrados en Supabase Storage (solo visibles en tu cuenta).
                </p>
              </div>
              {cloud.configured && cloud.session && canEditCloud(cloud.profile) && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={subiendoFoto}
                    onClick={() => fotoInputRef.current?.click()}
                  >
                    <Camera className="h-4 w-4" /> {subiendoFoto ? "Cifrando…" : "Subir foto"}
                  </Button>
                  <input
                    ref={fotoInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={async (e) => {
                      const files = e.target.files ? Array.from(e.target.files) : [];
                      e.target.value = "";
                      if (files.length === 0) return;
                      setSubiendoFoto(true);
                      try {
                        for (const f of files) {
                          await subirFotoNube({ blob: f, nombreArchivo: f.name, obraId: obra.id });
                        }
                        toast.success(
                          files.length === 1
                            ? "Foto cifrada y guardada en la nube."
                            : `${files.length} fotos cifradas y guardadas en la nube.`,
                        );
                        await recargarArchivos();
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : "Error al subir la foto.");
                      } finally {
                        setSubiendoFoto(false);
                      }
                    }}
                  />
                </>
              )}
            </div>

            {fotos.length === 0 ? (
              <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground shadow-card">
                {cargandoPdfs
                  ? "Descifrando fotos…"
                  : "Todavía no hay fotos cargadas para esta obra."}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {fotos.map(({ archivo, url }) => (
                  <div
                    key={archivo.id}
                    className="group overflow-hidden rounded-xl border bg-card shadow-card"
                  >
                    <button
                      type="button"
                      onClick={() => void abrirArchivoNube(archivo)}
                      className="block aspect-square w-full overflow-hidden bg-muted"
                      title="Abrir foto en tamaño completo"
                    >
                      <img
                        src={url}
                        alt={archivo.nombre}
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                    </button>
                    <div className="space-y-1.5 p-2 text-xs">
                      <span className="block truncate font-medium">{archivo.nombre}</span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 flex-1 gap-1 px-2 text-[11px]"
                          disabled={Boolean(busyArchivo)}
                          title="Descargar"
                          onClick={() => void accionarArchivo(archivo, "descargar")}
                        >
                          {busyArchivo?.id === archivo.id && busyArchivo.accion === "descargar" ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Download className="h-3 w-3" />
                          )}
                          <span>Descargar</span>
                        </Button>
                        {canEditCloud(cloud.profile) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                            title="Borrar"
                            onClick={async () => {
                              try {
                                await eliminarArchivoNube(archivo);
                                toast.success("Foto eliminada.");
                                await recargarArchivos();
                              } catch (err) {
                                toast.error(
                                  err instanceof Error ? err.message : "No se pudo borrar.",
                                );
                              }
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold">PDFs y documentos en la nube</h2>
                <p className="text-xs text-muted-foreground">
                  Presupuestos, planos o comprobantes PDF cifrados en Supabase Storage para esta
                  obra.
                </p>
              </div>
              {cloud.configured && cloud.session && canEditCloud(cloud.profile) && (
                <>
                  <Button size="sm" disabled={subiendoPdf} onClick={() => pdfInputRef.current?.click()}>
                    {subiendoPdf ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CloudUpload className="h-4 w-4" />
                    )}{" "}
                    {subiendoPdf ? "Subiendo…" : "Subir PDF"}
                  </Button>
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    multiple
                    className="hidden"
                    onChange={async (e) => {
                      const files = e.target.files ? Array.from(e.target.files) : [];
                      e.target.value = "";
                      if (files.length === 0) return;
                      setSubiendoPdf(true);
                      try {
                        for (const f of files) {
                          await subirPdfNube({ blob: f, nombreArchivo: f.name, obraId: obra.id });
                        }
                        toast.success(
                          files.length === 1
                            ? "PDF cifrado guardado en Storage."
                            : `${files.length} PDFs cifrados guardados.`,
                        );
                        await recargarArchivos();
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : "Error al subir el PDF.");
                      } finally {
                        setSubiendoPdf(false);
                      }
                    }}
                  />
                </>
              )}
            </div>

            <ul className="divide-y rounded-xl border bg-card shadow-card">
              {cargandoPdfs && (
                <li className="p-4 text-sm text-muted-foreground">Descifrando archivos…</li>
              )}
              {!cargandoPdfs && pdfs.length === 0 && (
                <li className="p-4 text-sm text-muted-foreground">
                  No hay PDFs guardados para esta obra todavía. Podés subir uno acá o guardar el
                  presupuesto desde la calculadora.
                </li>
              )}
              {pdfs.map((doc) => {
                const busyVer = busyArchivo?.id === doc.id && busyArchivo.accion === "abrir";
                const busyDesc = busyArchivo?.id === doc.id && busyArchivo.accion === "descargar";
                return (
                  <li key={doc.id} className="flex flex-wrap items-center gap-2.5 p-3 text-sm">
                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{doc.nombre}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(doc.createdAt).toLocaleString("es-AR", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}{" "}
                        · {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1 px-2.5 text-xs"
                        disabled={Boolean(busyArchivo)}
                        title="Abrir PDF"
                        onClick={() => void accionarArchivo(doc, "abrir")}
                      >
                        {busyVer ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ExternalLink className="h-3.5 w-3.5" />
                        )}
                        <span className="hidden sm:inline">{busyVer ? "Abriendo…" : "Ver"}</span>
                      </Button>
                      <Button
                        size="sm"
                        className="h-8 gap-1 px-2.5 text-xs font-semibold"
                        disabled={Boolean(busyArchivo)}
                        title="Descargar"
                        onClick={() => void accionarArchivo(doc, "descargar")}
                      >
                        {busyDesc ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        <span>{busyDesc ? "Bajando…" : "Descargar"}</span>
                      </Button>
                      {canEditCloud(cloud.profile) && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                          title="Borrar"
                          onClick={async () => {
                            try {
                              await eliminarArchivoNube(doc);
                              toast.success("PDF eliminado.");
                              await recargarArchivos();
                            } catch (err) {
                              toast.error(err instanceof Error ? err.message : "No se pudo borrar.");
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Metrica({
  label,
  value,
  hint,
  tono,
}: {
  label: string;
  value: string;
  hint?: string;
  tono?: "bueno" | "malo";
}) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-card">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-2 truncate font-display text-xl font-bold tabular sm:text-2xl",
          tono === "malo" && "text-primary",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
