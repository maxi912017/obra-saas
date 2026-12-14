import { useEffect, useRef, useState } from "react";
import { Crop, Move, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { EmpresaProfile } from "@/lib/empresa-profile";

type CropAspect = "rect" | "wide" | "square";

const ASPECT_CONFIG: Record<CropAspect, { label: string; w: number; h: number }> = {
  rect: { label: "Rectangular (2:1)", w: 480, h: 240 },
  wide: { label: "Horizontal (3:1)", w: 540, h: 180 },
  square: { label: "Cuadrado (1:1)", w: 320, h: 320 },
};

interface LogoEditorDialogProps {
  open: boolean;
  sourceDataUrl: string | null;
  empresa: EmpresaProfile;
  onClose: () => void;
  onSave: (result: { logoDataUrl: string; pdfLogoHeightMm: number }) => void;
}

export function LogoEditorDialog({
  open,
  sourceDataUrl,
  empresa,
  onClose,
  onSave,
}: LogoEditorDialogProps) {
  const [aspect, setAspect] = useState<CropAspect>("rect");
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0); // -100..100
  const [offsetY, setOffsetY] = useState(0); // -100..100
  const [pdfHeightMm, setPdfHeightMm] = useState(empresa.pdfLogoHeightMm ?? 12);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!open || !sourceDataUrl) {
      imgRef.current = null;
      return;
    }
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setPdfHeightMm(empresa.pdfLogoHeightMm ?? 12);

    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      renderPreview(img, aspect, 1, 0, 0);
    };
    img.src = sourceDataUrl;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sourceDataUrl]);

  const renderPreview = (
    img: HTMLImageElement,
    asp: CropAspect,
    z: number,
    ox: number,
    oy: number,
  ) => {
    const cfg = ASPECT_CONFIG[asp];
    const canvas = document.createElement("canvas");
    canvas.width = cfg.w;
    canvas.height = cfg.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cfg.w, cfg.h);

    // Escala "contain" base para que el logo completo sea visible al zoom=1
    const baseScale = Math.min(cfg.w / img.naturalWidth, cfg.h / img.naturalHeight);
    const drawW = img.naturalWidth * baseScale * z;
    const drawH = img.naturalHeight * baseScale * z;
    const shiftX = (ox / 100) * (cfg.w * 0.6);
    const shiftY = (oy / 100) * (cfg.h * 0.6);
    const dx = (cfg.w - drawW) / 2 + shiftX;
    const dy = (cfg.h - drawH) / 2 + shiftY;

    ctx.drawImage(img, dx, dy, drawW, drawH);
    setPreviewUrl(canvas.toDataURL("image/jpeg", 0.92));
  };

  useEffect(() => {
    if (imgRef.current && open) {
      renderPreview(imgRef.current, aspect, zoom, offsetX, offsetY);
    }
  }, [aspect, zoom, offsetX, offsetY, open]);

  const acento = empresa.pdfColorHex || "#4d7c0f";
  const titularLinea = [empresa.nombreEmpresa || "Mi Constructora", empresa.titular, empresa.matricula]
    .filter(Boolean)
    .join(" · ");
  const contactoLinea = [empresa.telefono, empresa.email].filter(Boolean).join(" · ");

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Crop className="h-4 w-4 text-primary" /> Ajustar logo para tus PDFs
          </DialogTitle>
          <DialogDescription>
            Recortá, acercá o achicá tu logo y mirá abajo cómo queda en la cabecera real del PDF.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(ASPECT_CONFIG) as CropAspect[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setAspect(k)}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                  aspect === k
                    ? "border-primary bg-primary/10 text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {ASPECT_CONFIG[k].label}
              </button>
            ))}
          </div>

          <div className="grid place-items-center rounded-xl border bg-muted/40 p-4">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Vista previa del recorte"
                className="max-h-40 w-auto rounded-md border bg-white object-contain shadow-sm"
              />
            ) : (
              <p className="text-xs text-muted-foreground">Cargando imagen…</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1">
                  <ZoomIn className="h-3.5 w-3.5" /> Zoom / Recorte
                </span>
                <span className="tabular text-muted-foreground">{Math.round(zoom * 100)}%</span>
              </Label>
              <input
                type="range"
                min={0.6}
                max={2.6}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>

            <div className="space-y-1">
              <Label className="flex items-center justify-between text-xs">
                <span>Tamaño en PDF</span>
                <span className="tabular text-muted-foreground">{pdfHeightMm} mm</span>
              </Label>
              <input
                type="range"
                min={8}
                max={20}
                step={1}
                value={pdfHeightMm}
                onChange={(e) => setPdfHeightMm(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>

            <div className="space-y-1">
              <Label className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1">
                  <Move className="h-3.5 w-3.5" /> Mover horizontal
                </span>
                <span className="tabular text-muted-foreground">{offsetX}%</span>
              </Label>
              <input
                type="range"
                min={-60}
                max={60}
                step={1}
                value={offsetX}
                onChange={(e) => setOffsetX(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>

            <div className="space-y-1">
              <Label className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1">
                  <Move className="h-3.5 w-3.5" /> Mover vertical
                </span>
                <span className="tabular text-muted-foreground">{offsetY}%</span>
              </Label>
              <input
                type="range"
                min={-60}
                max={60}
                step={1}
                value={offsetY}
                onChange={(e) => setOffsetY(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Vista previa del encabezado del PDF
            </p>
            <div className="rounded-lg border bg-white p-4 text-[#111827] shadow-sm">
              <div className="flex items-center justify-between gap-3">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Logo en PDF"
                    style={{ height: `${Math.round(pdfHeightMm * 2.8)}px` }}
                    className="w-auto max-w-[160px] object-contain"
                  />
                ) : (
                  <div className="h-8 w-24 rounded bg-zinc-100" />
                )}
                <div className="text-right text-[10px] leading-snug text-zinc-700">
                  <div className="font-semibold text-zinc-900">{titularLinea}</div>
                  {empresa.direccion && <div>{empresa.direccion}</div>}
                  {contactoLinea && <div>{contactoLinea}</div>}
                </div>
              </div>
              <div className="mt-3 h-[3px] w-full rounded-full" style={{ backgroundColor: acento }} />
              <div className="mt-2 text-xs font-bold text-zinc-900">
                Cómputo de materiales — Ejemplo de obra
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setZoom(1);
              setOffsetX(0);
              setOffsetY(0);
              setPdfHeightMm(12);
            }}
          >
            Centrar
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!previewUrl}
              onClick={() => {
                onSave({ logoDataUrl: previewUrl, pdfLogoHeightMm: pdfHeightMm });
                onClose();
              }}
            >
              Aplicar y guardar logo
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
