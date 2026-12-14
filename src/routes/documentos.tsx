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
  MessageSquarePlus,
  RefreshCw,
  Search,
  StickyNote,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
      { title: "Documentos y fotos — AR Constructora" },
      {
        name: "description",
        content: "Archivo cifrado de PDFs, fotos de obra y notas agrupadas por obra.",
      },
    ],
  }),
  component: DocumentosPage,
});

function DocumentosPage() {
  const { obras } = useAppState();
  const cloud = useCloudStatus();
  const [pdfs, setPdfs] = useState<ArchivoNube[]>([]);
  const [fotos, setFotos] = useState<{ archivo: ArchivoNube; url: string }[]>([]);
  const [cargando, setCargando] = useState(false);
  const [filtroObra, setFiltroObra] = useState("todas");
  const [busqueda, setBusqueda] = useState("");
  const [notaDraft, setNotaDraft] = useState<Record<string, string>>({});
  const fotoInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetObraId, setUploadTargetObraId] = useState<string>("");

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

  const totalNotas = useMemo(
    () => obras.reduce((s, o) => s + o.notasObra.length, 0),
    [obras],
  );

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
          (!q || d.nombre.toLowerCase().includes(q)),
      ),
    [pdfs, obras, q],
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <ModuloHeader
        kicker="Archivo de obra"
        title="Documentos, fotos y notas"
        desc="PDFs y fotos cifradas en Supabase Storage junto con las notas de cada obra."
      >
        {cloud.configured && cloud.session && (
          <Button variant="outline" onClick={() => void recargar()} disabled={cargando}>
            <RefreshCw className={`h-4 w-4 ${cargando ? "animate-spin" : ""}`} /> Actualizar
          </Button>
        )}
      </ModuloHeader>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Obras" value={String(obras.length)} accent />
        <Metric label="PDFs en la nube" value={String(pdfs.length)} />
        <Metric label="Fotos cifradas" value={String(fotos.length)} />
        <Metric label="Notas de obra" value={String(totalNotas)} />
      </section>

      <section className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-card sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por obra, archivo o texto de nota…"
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
      </section>

      <input
        ref={fotoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f || !uploadTargetObraId) return;
          try {
            await subirFotoNube({ blob: f, nombreArchivo: f.name, obraId: uploadTargetObraId });
            toast.success("Foto cifrada y guardada.");
            await recargar();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "No se pudo subir la foto.");
          }
        }}
      />
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            await subirPdfNube({
              blob: f,
              nombreArchivo: f.name,
              ...(uploadTargetObraId ? { obraId: uploadTargetObraId } : {}),
            });
            toast.success("PDF cifrado y guardado.");
            await recargar();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "No se pudo subir el PDF.");
          }
        }}
      />

      {filtroObra !== "__generales__" &&
        (obrasFiltradas.length === 0 ? (
          <Panel title="Obras" desc="Documentación y notas agrupadas por proyecto.">
            <Vacio>No hay obras que coincidan con el filtro.</Vacio>
          </Panel>
        ) : (
          obrasFiltradas.map((obra) => {
            const pdfsObra = pdfs.filter((d) => d.obraId === obra.id);
            const fotosObra = fotos.filter((f) => f.archivo.obraId === obra.id);

            return (
              <Panel
                key={obra.id}
                title={obra.nombre}
                desc={`${obra.cliente || "Sin cliente"} · ${fotosObra.length} fotos · ${pdfsObra.length} PDFs · ${obra.notasObra.length} notas`}
                actions={
                  <div className="flex flex-wrap gap-2">
                    {cloud.configured && cloud.session && canEditCloud(cloud.profile) && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setUploadTargetObraId(obra.id);
                            fotoInputRef.current?.click();
                          }}
                        >
                          <Camera className="h-4 w-4" /> Subir foto
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setUploadTargetObraId(obra.id);
                            pdfInputRef.current?.click();
                          }}
                        >
                          <CloudUpload className="h-4 w-4" /> Subir PDF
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
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      <Camera className="h-3.5 w-3.5" /> Fotos ({fotosObra.length})
                    </h3>
                    {fotosObra.length === 0 ? (
                      <p className="text-xs text-muted-foreground">Sin fotos cargadas en esta obra.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                        {fotosObra.map(({ archivo, url }) => (
                          <div key={archivo.id} className="overflow-hidden rounded-lg border bg-background">
                            <button
                              type="button"
                              onClick={() => void abrirArchivoNube(archivo)}
                              className="block aspect-square w-full bg-muted"
                              title="Abrir foto"
                            >
                              <img
                                src={url}
                                alt={archivo.nombre}
                                className="h-full w-full object-cover"
                              />
                            </button>
                            <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-[11px]">
                              <span className="truncate">{archivo.nombre}</span>
                              <div className="flex shrink-0">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => void descargarArchivoNube(archivo)}
                                  title="Descargar"
                                >
                                  <Download className="h-3 w-3" />
                                </Button>
                                {canEditCloud(cloud.profile) && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-destructive"
                                    onClick={async () => {
                                      try {
                                        await eliminarArchivoNube(archivo);
                                        toast.success("Foto eliminada.");
                                        await recargar();
                                      } catch (err) {
                                        toast.error(err instanceof Error ? err.message : "Error");
                                      }
                                    }}
                                    title="Eliminar"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      <FileText className="h-3.5 w-3.5" /> Documentos PDF ({pdfsObra.length})
                    </h3>
                    {pdfsObra.length === 0 ? (
                      <p className="text-xs text-muted-foreground">Sin PDFs archivados en esta obra.</p>
                    ) : (
                      <ul className="divide-y rounded-lg border">
                        {pdfsObra.map((doc) => (
                          <li key={doc.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                            <FileText className="h-4 w-4 shrink-0 text-primary" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">{doc.nombre}</p>
                              <p className="text-xs text-muted-foreground">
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
                                    await recargar();
                                  } catch (err) {
                                    toast.error(err instanceof Error ? err.message : "Error");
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
                  </div>

                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      <StickyNote className="h-3.5 w-3.5" /> Notas de la obra ({obra.notasObra.length})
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
                      <p className="text-xs text-muted-foreground">Sin notas cargadas en esta obra.</p>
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
                </div>
              </Panel>
            );
          })
        ))}

      {(filtroObra === "todas" || filtroObra === "__generales__") && (
        <Panel
          title="Documentos generales (sin obra asignada)"
          desc="PDFs guardados desde la calculadora sin seleccionar una obra."
          actions={
            cloud.configured && cloud.session && canEditCloud(cloud.profile) ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setUploadTargetObraId("");
                  pdfInputRef.current?.click();
                }}
              >
                <FolderOpen className="h-4 w-4" /> Subir PDF general
              </Button>
            ) : undefined
          }
        >
          {pdfsGenerales.length === 0 ? (
            <Vacio>No hay PDFs generales guardados sin obra.</Vacio>
          ) : (
            <ul className="divide-y">
              {pdfsGenerales.map((doc) => (
                <li key={doc.id} className="flex items-center gap-2 py-2.5 text-sm">
                  <FileText className="h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{doc.nombre}</p>
                    <p className="text-xs text-muted-foreground">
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
                    onClick={() => void abrirArchivoNube(doc)}
                    title="Abrir PDF"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => void descargarArchivoNube(doc)}
                    title="Descargar"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                  {canEditCloud(cloud.profile) && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={async () => {
                        try {
                          await eliminarArchivoNube(doc);
                          toast.success("PDF eliminado.");
                          await recargar();
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Error");
                        }
                      }}
                      title="Eliminar"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}
