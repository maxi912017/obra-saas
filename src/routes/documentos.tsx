import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Camera,
  CloudUpload,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Search,
  StickyNote,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ensureObraParaCaptura,
  parseCategoriaArchivo,
} from "@/components/app/AccionesCampoObra";
import { AyudaSeccion } from "@/components/app/AyudaSeccion";
import { Metric, ModuloHeader, Panel, Vacio } from "@/components/app/Modulo";
import { addNota, deleteNota, useAppState } from "@/lib/obras-store";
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

export const Route = createFileRoute("/documentos")({
  head: () => ({
    meta: [
      { title: "Archivos en la nube — ObraPro" },
      {
        name: "description",
        content: "Planos, comprobantes, recibos, fotos y notas cifradas agrupadas por obra.",
      },
    ],
  }),
  component: DocumentosPage,
});

const CATEGORIAS = ["Plano", "Comprobante", "Recibo", "Foto de avance", "Otro"] as const;
type CategoriaArchivo = (typeof CATEGORIAS)[number];

const FILTROS_TIPO = [
  { id: "todos", label: "Todos" },
  { id: "planos", label: "Planos" },
  { id: "comprobantes", label: "Comprobantes" },
  { id: "recibos", label: "Recibos" },
  { id: "fotos", label: "Fotos" },
  { id: "notas", label: "Notas" },
] as const;
type FiltroTipo = (typeof FILTROS_TIPO)[number]["id"];

function formatNombreConCategoria(nombreArchivo: string, categoria: CategoriaArchivo): string {
  const limpio = nombreArchivo.trim() || "archivo";
  if (categoria === "Otro" || /^\[.+\]\s+/.test(limpio)) return limpio;
  return `[${categoria}] ${limpio}`;
}

function matchFiltroTipoPdf(doc: ArchivoNube, filtro: FiltroTipo): boolean {
  if (filtro === "todos") return true;
  if (filtro === "fotos" || filtro === "notas") return false;
  const low = doc.nombre.toLowerCase();
  if (filtro === "planos") return low.includes("plano");
  if (filtro === "comprobantes") return low.includes("comprobante");
  if (filtro === "recibos") return low.includes("recibo");
  return true;
}

function DocumentosPage() {
  const { obras } = useAppState();
  const cloud = useCloudStatus();
  const [pdfs, setPdfs] = useState<ArchivoNube[]>([]);
  const [fotos, setFotos] = useState<{ archivo: ArchivoNube; url: string }[]>([]);
  const [cargando, setCargando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [filtroObra, setFiltroObra] = useState("todas");
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>("todos");
  const [busqueda, setBusqueda] = useState("");
  const [notaDraft, setNotaDraft] = useState<Record<string, string>>({});
  const fotoInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const modalPdfInputRef = useRef<HTMLInputElement>(null);
  const modalFotoInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetObraId, setUploadTargetObraId] = useState<string>("");
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [modalObraId, setModalObraId] = useState<string>("__general__");
  const [modalCategoria, setModalCategoria] = useState<CategoriaArchivo>("Plano");
  const [arrastrando, setArrastrando] = useState(false);
  const [busyArchivo, setBusyArchivo] = useState<{
    id: string;
    accion: "abrir" | "descargar" | "borrar";
  } | null>(null);
  const [previewFoto, setPreviewFoto] = useState<{ archivo: ArchivoNube; url: string } | null>(
    null,
  );

  const manejarArchivo = async (
    doc: ArchivoNube,
    accion: "abrir" | "descargar" | "borrar",
  ) => {
    setBusyArchivo({ id: doc.id, accion });
    try {
      if (accion === "abrir") {
        await abrirArchivoNube(doc);
      } else if (accion === "descargar") {
        await descargarArchivoNube(doc);
        toast.success(`Descarga lista: ${doc.nombre}`);
      } else {
        await eliminarArchivoNube(doc);
        toast.success("Archivo eliminado.");
        if (previewFoto?.archivo.id === doc.id) setPreviewFoto(null);
        await recargar();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo completar la acción.");
    } finally {
      setBusyArchivo(null);
    }
  };

  const puedeEditar = Boolean(cloud.configured && cloud.session && canEditCloud(cloud.profile));

  const recargar = async () => {
    if (!cloud.configured || !cloud.session || cloud.vaultStatus !== "unlocked") return;
    setCargando(true);
    try {
      const [docs, imgs] = await Promise.all([
        listarArchivosNube("pdfs"),
        listarArchivosNube("fotos"),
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
      /* silencioso si la sesión está cambiando */
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    void recargar();
    return () => {
      setFotos((prev) => {
        for (const p of prev) URL.revokeObjectURL(p.url);
        return [];
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloud.session?.user?.id, cloud.vaultStatus]);

  const abrirModalSubida = (obraId?: string, categoria: CategoriaArchivo = "Plano") => {
    setModalObraId(obraId || (filtroObra !== "todas" && filtroObra !== "__generales__" ? filtroObra : "__general__"));
    setModalCategoria(categoria);
    setUploadModalOpen(true);
  };

  const subirPdfsSeleccionados = async (
    files: FileList | null,
    obraId: string,
    categoria: CategoriaArchivo,
  ) => {
    if (!files || files.length === 0) return;
    setSubiendo(true);
    let ok = 0;
    try {
      for (const f of Array.from(files)) {
        const nombreFinal = formatNombreConCategoria(f.name, categoria);
        await subirPdfNube({
          blob: f,
          nombreArchivo: nombreFinal,
          ...(obraId && obraId !== "__general__" ? { obraId } : {}),
        });
        ok += 1;
      }
      toast.success(ok === 1 ? "PDF cifrado y guardado." : `${ok} PDFs cifrados y guardados.`);
      setUploadModalOpen(false);
      await recargar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir el PDF.");
    } finally {
      setSubiendo(false);
    }
  };

  const subirFotosSeleccionadas = async (
    files: FileList | null,
    obraId: string,
    categoria: CategoriaArchivo,
  ) => {
    if (!files || files.length === 0) return;
    setSubiendo(true);
    let ok = 0;
    try {
      const targetObra = ensureObraParaCaptura(obraId, obras, true);
      for (const f of Array.from(files)) {
        const nombreFinal = formatNombreConCategoria(f.name, categoria);
        await subirFotoNube({ blob: f, nombreArchivo: nombreFinal, obraId: targetObra.id });
        ok += 1;
      }
      toast.success(
        ok === 1
          ? `Foto guardada en "${targetObra.nombre}".`
          : `${ok} fotos guardadas en "${targetObra.nombre}".`,
      );
      setUploadModalOpen(false);
      await recargar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir la foto.");
    } finally {
      setSubiendo(false);
    }
  };

  const manejarDropArchivos = async (files: FileList | null) => {
    if (!files || files.length === 0 || !puedeEditar) return;
    const arr = Array.from(files);
    const imgs = arr.filter((f) => f.type.startsWith("image/"));
    const docs = arr.filter((f) => !f.type.startsWith("image/"));
    const targetObra =
      filtroObra !== "todas" && filtroObra !== "__generales__"
        ? ensureObraParaCaptura(filtroObra, obras, true)
        : ensureObraParaCaptura("__general__", obras, true);
    setSubiendo(true);
    try {
      for (const f of docs) {
        await subirPdfNube({
          blob: f,
          nombreArchivo: formatNombreConCategoria(f.name, "Plano"),
          obraId: targetObra.id,
        });
      }
      for (const f of imgs) {
        await subirFotoNube({
          blob: f,
          nombreArchivo: formatNombreConCategoria(f.name, "Foto de avance"),
          obraId: targetObra.id,
        });
      }
      toast.success(
        arr.length === 1
          ? `Archivo guardado en "${targetObra.nombre}".`
          : `${arr.length} archivos guardados en "${targetObra.nombre}".`,
      );
      await recargar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir el archivo.");
    } finally {
      setSubiendo(false);
    }
  };

  const totalNotas = useMemo(() => obras.reduce((s, o) => s + o.notasObra.length, 0), [obras]);

  const q = busqueda.trim().toLowerCase();

  const obrasFiltradas = useMemo(() => {
    return obras.filter((o) => {
      if (filtroObra !== "todas" && o.id !== filtroObra) return false;
      if (!q) return true;
      const pdfsObra = pdfs.filter((d) => d.obraId === o.id);
      const fotosObra = fotos.filter((f) => f.archivo.obraId === o.id);
      return (
        o.nombre.toLowerCase().includes(q) ||
        o.cliente.toLowerCase().includes(q) ||
        o.notasObra.some((n) => n.texto.toLowerCase().includes(q)) ||
        pdfsObra.some((d) => d.nombre.toLowerCase().includes(q)) ||
        fotosObra.some((f) => f.archivo.nombre.toLowerCase().includes(q))
      );
    });
  }, [obras, filtroObra, q, pdfs, fotos]);

  const pdfsGenerales = useMemo(
    () =>
      pdfs.filter(
        (d) =>
          (!d.obraId || !obras.some((o) => o.id === d.obraId)) &&
          matchFiltroTipoPdf(d, filtroTipo) &&
          (!q || d.nombre.toLowerCase().includes(q)),
      ),
    [pdfs, obras, q, filtroTipo],
  );

  const countGenerales = useMemo(
    () => pdfs.filter((d) => !d.obraId || !obras.some((o) => o.id === d.obraId)).length,
    [pdfs, obras],
  );

  const mostrarFotos = filtroTipo === "todos" || filtroTipo === "fotos";
  const mostrarPdfs = filtroTipo !== "fotos" && filtroTipo !== "notas";
  const mostrarNotas = filtroTipo === "todos" || filtroTipo === "notas";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <ModuloHeader
        kicker="Almacenamiento en la nube"
        title="Archivos de obra"
        desc="Centralizá planos en PDF, comprobantes, recibos, fotos de avance y notas en tu nube privada cifrada."
      >
        <AyudaSeccion seccion="documentos" />
        {puedeEditar && (
          <Button onClick={() => abrirModalSubida()}>
            <Upload className="h-4 w-4" /> Subir archivo
          </Button>
        )}
        {cloud.configured && cloud.session && (
          <Button variant="outline" onClick={() => void recargar()} disabled={cargando}>
            <RefreshCw className={`h-4 w-4 ${cargando ? "animate-spin" : ""}`} /> Actualizar
          </Button>
        )}
      </ModuloHeader>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Obras" value={String(obras.length)} accent />
        <Metric label="PDFs y docs" value={String(pdfs.length)} />
        <Metric label="Fotos cifradas" value={String(fotos.length)} />
        <Metric label="Notas de obra" value={String(totalNotas)} />
      </section>

      {puedeEditar && (
        <section
          onDragOver={(e) => {
            e.preventDefault();
            setArrastrando(true);
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastrando(false);
            void manejarDropArchivos(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-between gap-3 rounded-2xl border-2 border-dashed p-4 text-center transition-colors sm:flex-row sm:text-left ${
            arrastrando
              ? "border-primary bg-primary/10"
              : "border-border bg-card/70 hover:border-primary/45"
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
              {subiendo ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <CloudUpload className="h-5 w-5" />
              )}
            </span>
            <div>
              <p className="text-sm font-bold text-foreground">
                {subiendo ? "Cifrando y subiendo archivos…" : "Subida rápida (arrastrá PDFs o fotos acá)"}
              </p>
              <p className="text-xs text-muted-foreground">
                Se cifran automáticamente y se guardan en la obra seleccionada (o en Obra general).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={subiendo}
              onClick={() => abrirModalSubida(undefined, "Plano")}
            >
              <Upload className="h-4 w-4" /> Subir Plano / PDF
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={subiendo}
              onClick={() => abrirModalSubida(undefined, "Foto de avance")}
            >
              <ImagePlus className="h-4 w-4 text-primary" /> Subir / Sacar Foto
            </Button>
          </div>
        </section>
      )}

      <section className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Filtrar por obra
        </p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => setFiltroObra("todas")}
            className={`rounded-xl border p-3 text-left transition-colors ${
              filtroObra === "todas"
                ? "border-primary bg-primary/10"
                : "bg-card hover:border-primary/40"
            }`}
          >
            <div className="truncate text-sm font-semibold">Todas las obras</div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              {pdfs.length} docs · {fotos.length} fotos · {totalNotas} notas
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFiltroObra("__generales__")}
            className={`rounded-xl border p-3 text-left transition-colors ${
              filtroObra === "__generales__"
                ? "border-primary bg-primary/10"
                : "bg-card hover:border-primary/40"
            }`}
          >
            <div className="truncate text-sm font-semibold">Generales</div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              {countGenerales} sin obra asignada
            </div>
          </button>

          {obras.map((o) => {
            const cPdfs = pdfs.filter((d) => d.obraId === o.id).length;
            const cFotos = fotos.filter((f) => f.archivo.obraId === o.id).length;
            const active = filtroObra === o.id;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => setFiltroObra(o.id)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  active ? "border-primary bg-primary/10" : "bg-card hover:border-primary/40"
                }`}
              >
                <div className="truncate text-sm font-semibold">{o.nombre}</div>
                <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {o.cliente || "Sin cliente"}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-medium text-muted-foreground">
                  <span className="rounded bg-muted px-1.5 py-0.5">{cPdfs} PDF</span>
                  <span className="rounded bg-muted px-1.5 py-0.5">{cFotos} fotos</span>
                  <span className="rounded bg-muted px-1.5 py-0.5">{o.notasObra.length} notas</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por obra, plano, recibo, comprobante o nota…"
              className="pl-9"
            />
          </div>
          <Select value={filtroObra} onValueChange={setFiltroObra}>
            <SelectTrigger className="w-full sm:w-64">
              <SelectValue placeholder="Filtrar por obra" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas las obras</SelectItem>
              <SelectItem value="__generales__">Solo documentos generales</SelectItem>
              {obras.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTROS_TIPO.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFiltroTipo(t.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                filtroTipo === t.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <input
        ref={fotoInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={async (e) => {
          const files = e.target.files;
          e.target.value = "";
          if (!files || !uploadTargetObraId) return;
          await subirFotosSeleccionadas(files, uploadTargetObraId, "Foto de avance");
        }}
      />
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={async (e) => {
          const files = e.target.files;
          e.target.value = "";
          if (!files) return;
          await subirPdfsSeleccionados(files, uploadTargetObraId, "Otro");
        }}
      />

      <Dialog open={uploadModalOpen} onOpenChange={setUploadModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Subir archivo a la nube</DialogTitle>
            <DialogDescription>
              Cargá planos en PDF, recibos, comprobantes o fotos desde tu PC o celular. Todo se
              guarda cifrado y organizado por obra.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="upload-obra-select">Obra destino</Label>
              <Select value={modalObraId} onValueChange={setModalObraId}>
                <SelectTrigger id="upload-obra-select">
                  <SelectValue placeholder="Elegí una obra" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__general__">General (sin obra asignada)</SelectItem>
                  {obras.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Tipo de material</Label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIAS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setModalCategoria(cat)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      modalCategoria === cat
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <input
              ref={modalPdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = e.target.files;
                e.target.value = "";
                void subirPdfsSeleccionados(files, modalObraId, modalCategoria);
              }}
            />
            <input
              ref={modalFotoInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = e.target.files;
                e.target.value = "";
                void subirFotosSeleccionadas(files, modalObraId, modalCategoria);
              }}
            />

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button
                type="button"
                className="h-20 flex-col gap-1.5"
                disabled={subiendo}
                onClick={() => modalPdfInputRef.current?.click()}
              >
                <FileText className="h-5 w-5" />
                <span className="text-xs font-semibold">
                  {subiendo ? "Subiendo…" : "Elegir PDF / Plano"}
                </span>
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-20 flex-col gap-1.5"
                disabled={subiendo}
                onClick={() => modalFotoInputRef.current?.click()}
              >
                <Camera className="h-5 w-5" />
                <span className="text-xs font-semibold">
                  {subiendo ? "Subiendo…" : "Elegir / sacar foto"}
                </span>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {filtroObra !== "__generales__" &&
        (obrasFiltradas.length === 0 ? (
          <Panel title="Obras" desc="Documentación y notas agrupadas por proyecto.">
            <Vacio>No hay obras que coincidan con el filtro.</Vacio>
          </Panel>
        ) : (
          obrasFiltradas.map((obra) => {
            const pdfsObra = pdfs.filter(
              (d) =>
                d.obraId === obra.id &&
                matchFiltroTipoPdf(d, filtroTipo) &&
                (!q ||
                  d.nombre.toLowerCase().includes(q) ||
                  obra.nombre.toLowerCase().includes(q) ||
                  obra.cliente.toLowerCase().includes(q)),
            );
            const fotosObra = fotos.filter(
              (f) =>
                f.archivo.obraId === obra.id &&
                (!q ||
                  f.archivo.nombre.toLowerCase().includes(q) ||
                  obra.nombre.toLowerCase().includes(q) ||
                  obra.cliente.toLowerCase().includes(q)),
            );

            return (
              <Panel
                key={obra.id}
                title={obra.nombre}
                desc={`${obra.cliente || "Sin cliente"} · ${fotosObra.length} fotos · ${pdfsObra.length} PDFs · ${obra.notasObra.length} notas`}
                actions={
                  <div className="flex flex-wrap gap-2">
                    {puedeEditar && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setUploadTargetObraId(obra.id);
                            fotoInputRef.current?.click();
                          }}
                        >
                          <Camera className="h-4 w-4" /> Foto
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => abrirModalSubida(obra.id, "Plano")}
                        >
                          <CloudUpload className="h-4 w-4" /> Subir doc.
                        </Button>
                      </>
                    )}
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/obras/$id" params={{ id: obra.id }}>
                        Abrir ficha
                      </Link>
                    </Button>
                  </div>
                }
              >
                <div className="space-y-5">
                  {mostrarFotos && (
                    <div>
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <Camera className="h-3.5 w-3.5" /> Fotos ({fotosObra.length})
                      </h3>
                      {fotosObra.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Sin fotos cargadas en esta obra.
                        </p>
                      ) : (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                          {fotosObra.map(({ archivo, url }) => (
                            <div
                              key={archivo.id}
                              className="overflow-hidden rounded-lg border bg-background"
                            >
                              <button
                                type="button"
                                onClick={() => setPreviewFoto({ archivo, url })}
                                className="block aspect-square w-full bg-muted"
                                title="Ampliar foto"
                              >
                                <img
                                  src={url}
                                  alt={archivo.nombre}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                              <div className="space-y-1.5 p-2 text-[11px]">
                                <span className="block truncate font-medium">
                                  {parseCategoriaArchivo(archivo.nombre).limpio}
                                </span>
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 flex-1 gap-1 px-1.5 text-[11px]"
                                    disabled={Boolean(busyArchivo)}
                                    onClick={() => void manejarArchivo(archivo, "descargar")}
                                    title="Descargar"
                                  >
                                    {busyArchivo?.id === archivo.id &&
                                    busyArchivo.accion === "descargar" ? (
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
                                      className="h-7 w-7 shrink-0 text-destructive"
                                      disabled={Boolean(busyArchivo)}
                                      onClick={() => void manejarArchivo(archivo, "borrar")}
                                      title="Eliminar"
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
                  )}

                  {mostrarPdfs && (
                    <div>
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <FileText className="h-3.5 w-3.5" /> Documentos PDF ({pdfsObra.length})
                      </h3>
                      {pdfsObra.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Sin PDFs que coincidan con el filtro en esta obra.
                        </p>
                      ) : (
                        <ul className="divide-y rounded-lg border">
                          {pdfsObra.map((doc) => {
                            const parsed = parseCategoriaArchivo(doc.nombre);
                            const busyVer =
                              busyArchivo?.id === doc.id && busyArchivo.accion === "abrir";
                            const busyDesc =
                              busyArchivo?.id === doc.id && busyArchivo.accion === "descargar";
                            return (
                              <li
                                key={doc.id}
                                className="flex flex-wrap items-center gap-2.5 px-3 py-2.5 text-sm"
                              >
                                <FileText className="h-4 w-4 shrink-0 text-primary" />
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {parsed.categoria && (
                                      <span
                                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${parsed.badgeCls}`}
                                      >
                                        {parsed.categoria}
                                      </span>
                                    )}
                                    <p className="truncate font-medium">{parsed.limpio}</p>
                                  </div>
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
                                    onClick={() => void manejarArchivo(doc, "abrir")}
                                  >
                                    {busyVer ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <ExternalLink className="h-3.5 w-3.5" />
                                    )}
                                    <span className="hidden sm:inline">
                                      {busyVer ? "Abriendo…" : "Ver"}
                                    </span>
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="h-8 gap-1 px-2.5 text-xs font-semibold"
                                    disabled={Boolean(busyArchivo)}
                                    title="Descargar"
                                    onClick={() => void manejarArchivo(doc, "descargar")}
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
                                      className="h-8 w-8 text-destructive"
                                      disabled={Boolean(busyArchivo)}
                                      title="Eliminar"
                                      onClick={() => void manejarArchivo(doc, "borrar")}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}

                  {mostrarNotas && (
                    <div>
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <StickyNote className="h-3.5 w-3.5" /> Notas de la obra (
                        {obra.notasObra.length})
                      </h3>
                      <div className="mb-2 flex gap-2">
                        <Input
                          value={notaDraft[obra.id] ?? ""}
                          onChange={(e) =>
                            setNotaDraft((prev) => ({ ...prev, [obra.id]: e.target.value }))
                          }
                          placeholder="Agregar nota rápida de obra…"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              const txt = (notaDraft[obra.id] ?? "").trim();
                              if (!txt) return;
                              addNota(obra.id, txt);
                              setNotaDraft((prev) => ({ ...prev, [obra.id]: "" }));
                              toast.success("Nota guardada.");
                            }
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const txt = (notaDraft[obra.id] ?? "").trim();
                            if (!txt) return;
                            addNota(obra.id, txt);
                            setNotaDraft((prev) => ({ ...prev, [obra.id]: "" }));
                            toast.success("Nota guardada.");
                          }}
                        >
                          <MessageSquarePlus className="h-4 w-4" /> Guardar nota
                        </Button>
                      </div>
                      {obra.notasObra.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Sin notas cargadas en esta obra.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {obra.notasObra.map((n) => (
                            <li
                              key={n.id}
                              className="flex items-start justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-muted-foreground">
                                  {new Date(n.fecha).toLocaleString("es-AR", {
                                    dateStyle: "short",
                                    timeStyle: "short",
                                  })}
                                </span>
                                <p className="mt-0.5 whitespace-pre-wrap text-sm text-foreground">
                                  {n.texto}
                                </p>
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                                onClick={() => deleteNota(obra.id, n.id)}
                                title="Borrar nota"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </Panel>
            );
          })
        ))}

      {(filtroObra === "todas" || filtroObra === "__generales__") && mostrarPdfs && (
        <Panel
          title="Documentos generales (sin obra asignada)"
          desc="PDFs, recibos o planos guardados sin vincular a una obra."
          actions={
            puedeEditar ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => abrirModalSubida("__general__", "Plano")}
              >
                <FolderOpen className="h-4 w-4" /> Subir PDF general
              </Button>
            ) : undefined
          }
        >
          {pdfsGenerales.length === 0 ? (
            <Vacio>No hay documentos generales guardados sin obra.</Vacio>
          ) : (
            <ul className="divide-y">
              {pdfsGenerales.map((doc) => {
                const parsed = parseCategoriaArchivo(doc.nombre);
                const busyVer = busyArchivo?.id === doc.id && busyArchivo.accion === "abrir";
                const busyDesc = busyArchivo?.id === doc.id && busyArchivo.accion === "descargar";
                return (
                  <li key={doc.id} className="flex flex-wrap items-center gap-2.5 py-2.5 text-sm">
                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {parsed.categoria && (
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${parsed.badgeCls}`}
                          >
                            {parsed.categoria}
                          </span>
                        )}
                        <p className="truncate font-medium">{parsed.limpio}</p>
                      </div>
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
                        onClick={() => void manejarArchivo(doc, "abrir")}
                        title="Abrir PDF"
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
                        onClick={() => void manejarArchivo(doc, "descargar")}
                        title="Descargar"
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
                          className="h-8 w-8 text-destructive"
                          disabled={Boolean(busyArchivo)}
                          onClick={() => void manejarArchivo(doc, "borrar")}
                          title="Eliminar"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      )}

      {/* Visor rápido de fotos */}
      <Dialog open={Boolean(previewFoto)} onOpenChange={(next) => !next && setPreviewFoto(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="truncate text-base">
              {previewFoto ? parseCategoriaArchivo(previewFoto.archivo.nombre).limpio : "Foto"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Foto cifrada en tu nube privada. Podés descargarla o abrirla en tamaño completo.
            </DialogDescription>
          </DialogHeader>
          {previewFoto && (
            <div className="space-y-3">
              <div className="max-h-[65vh] overflow-hidden rounded-xl border bg-black/40">
                <img
                  src={previewFoto.url}
                  alt={previewFoto.archivo.nombre}
                  className="mx-auto max-h-[65vh] w-auto object-contain"
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={Boolean(busyArchivo)}
                  onClick={() => void manejarArchivo(previewFoto.archivo, "abrir")}
                >
                  <ExternalLink className="h-4 w-4" /> Abrir en pestaña
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={Boolean(busyArchivo)}
                  onClick={() => void manejarArchivo(previewFoto.archivo, "descargar")}
                >
                  {busyArchivo?.id === previewFoto.archivo.id &&
                  busyArchivo.accion === "descargar" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  Descargar foto
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
