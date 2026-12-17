import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

import {
  PLATEA_MODO_KEY,
  plateaOptionsFromCantidades,
  type ConsolidatedLine,
  type DuracionEstimada,
  type PresupuestoConfig,
  type PresupuestoResumen,
  type ResumenRubro,
  type TaskResult,
  type Totales,
} from "./computo/calc";
import { MATERIALES, RUBROS } from "./computo/data";
import { fmtMoney, fmtNum } from "./format";
import { getCloudStatus } from "./cloud-sync";
import { getEmpresaProfile } from "./empresa-profile";
import { getCachedWatermarkOnTrial } from "./live-pricing";
import type { Obra } from "./obras-store";

/** jsPDF escribe en WinAnsi: los espacios finos que mete Intl salen como caracteres raros. */
const FINOS = new RegExp("[\u2007\u2009\u202f\u2011]", "g");
const txt = (s: string) => s.replace(FINOS, " ");

const MARGEN = 12;
const ANCHO = 210 - MARGEN * 2;
const DEFAULT_ACCENT: [number, number, number] = [77, 124, 15];

function hexToRgb(hex?: string): [number, number, number] {
  if (!hex) return DEFAULT_ACCENT;
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/i.test(clean)) return DEFAULT_ACCENT;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export interface PdfSecciones {
  tareas: boolean;
  materiales: boolean;
  sueltas: boolean;
  manoObra: boolean;
  totales: boolean;
  presupuesto: boolean;
}

export const DEFAULT_PDF_SECCIONES: PdfSecciones = {
  tareas: true,
  materiales: true,
  sueltas: true,
  manoObra: true,
  totales: true,
  presupuesto: false,
};

export interface DatosPdf {
  obra: Obra;
  results: TaskResult[];
  pedido: ConsolidatedLine[];
  labor: ResumenRubro[];
  tot: Totales;
  secciones?: Partial<PdfSecciones>;
  duracion?: DuracionEstimada;
  presupuesto?: {
    config: PresupuestoConfig;
    resumen: PresupuestoResumen;
  };
  /** Fuerza o desactiva la marca de agua de prueba. Por defecto se lee de la licencia activa. */
  esTrial?: boolean;
}

async function loadCustomLogo(dataUrl?: string) {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) return null;
  try {
    const dims = await medir(dataUrl);
    if (!dims || dims.w <= 0 || dims.h <= 0) return null;
    const normalized = (await baseline(dataUrl)) ?? dataUrl;
    return { data: normalized, ...dims };
  } catch {
    return null;
  }
}

function cargar(data: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("no se pudo decodificar el logo"));
    el.src = data;
  });
}

async function medir(data: string) {
  try {
    const img = await cargar(data);
    return { w: img.naturalWidth, h: img.naturalHeight };
  } catch {
    return null;
  }
}

/** logo4.jpeg es progressive (SOF2). jsPDF lo incrusta tal cual como DCTDecode, y el PDF
 *  pide JPEG baseline: el visor de Android no interpreta el progressive y lo dibuja
 *  estirado. Pasar por un canvas lo re-codifica baseline, que leen todos. */
async function baseline(data: string) {
  try {
    const img = await cargar(data);
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext("2d")?.drawImage(img, 0, 0);
    return c.toDataURL("image/jpeg", 0.92);
  } catch {
    return null;
  }
}

/** El mismo informe de PrintReport, pero descargado como archivo, sin pasar por el diálogo de impresión. */
export async function pdfComputo({ obra, results, pedido, labor, tot, secciones, duracion, presupuesto, esTrial }: DatosPdf): Promise<Blob> {
  const sec: PdfSecciones = { ...DEFAULT_PDF_SECCIONES, ...secciones };
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setFont("helvetica", "normal");
  let y = MARGEN;

  const lic = getCloudStatus().license;
  const demoVencida = Boolean(lic && (!lic.isActive || lic.status === "expired"));
  const isTrialMode =
    typeof esTrial === "boolean"
      ? esTrial
      : demoVencida || (lic?.planType === "trial" && getCachedWatermarkOnTrial());

  const empresa = getEmpresaProfile();
  const acentoRgb: [number, number, number] = !isTrialMode
    ? hexToRgb(empresa.pdfColorHex)
    : DEFAULT_ACCENT;
  const img = !isTrialMode ? await loadCustomLogo(empresa.logoDataUrl) : null;
  const maxLogoH = Math.min(22, Math.max(8, Number(empresa.pdfLogoHeightMm ?? 12)));
  if (img) {
    const ancho = Math.min(60, maxLogoH * (img.w / img.h));
    const alto = ancho * (img.h / img.w);
    doc.addImage(img.data, "JPEG", MARGEN, y, ancho, alto);
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(25, 25, 25);
    doc.text(txt(empresa.nombreEmpresa || "ObraPro"), MARGEN, y + 6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(110, 110, 110);
    doc.text(
      txt(isTrialMode ? "Versión de prueba · ObraPro" : "Gestión de obras y cómputo"),
      MARGEN,
      y + 10.5,
    );
    doc.setTextColor(0, 0, 0);
  }
  doc.setFontSize(9);
  const titularLinea = [empresa.nombreEmpresa || "ObraPro", empresa.titular, empresa.matricula]
    .filter(Boolean)
    .join(" · ");
  const contactoLinea = [empresa.telefono, empresa.email].filter(Boolean).join(" · ");
  const derecha = [titularLinea, empresa.direccion, contactoLinea].filter(Boolean);
  for (const [i, linea] of derecha.entries()) {
    const t = txt(linea);
    doc.text(t, MARGEN + ANCHO - doc.getTextWidth(t), y + 3 + i * 4.2);
  }
  doc.setDrawColor(...acentoRgb);
  doc.setLineWidth(0.8);
  doc.line(MARGEN, y + 19, MARGEN + ANCHO, y + 19);
  y += 24;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(txt(`Cómputo de materiales — ${obra.nombre}`), MARGEN, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const datos: [string, string][] = [
    [`Obra: ${obra.nombre}`, `Fecha: ${new Date().toLocaleDateString("es-AR")}`],
    [`Cliente: ${obra.cliente || "—"}`, `Superficie lote / proyecto: ${fmtNum(obra.superficie)} m²`],
    [`Ubicación: ${obra.ubicacion || "—"}`, ""],
  ];
  for (const fila of datos) {
    doc.text(txt(fila[0]), MARGEN, y);
    if (fila[1]) doc.text(txt(fila[1]), MARGEN + ANCHO / 2, y);
    y += 4.4;
  }
  y += 3;

  const tabla = (titulo: string, head: string[], body: string[][]) => {
    if (y > 246) {
      doc.addPage();
      y = MARGEN;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(txt(titulo.toUpperCase()), MARGEN, y);
    doc.setDrawColor(...acentoRgb);
    doc.setLineWidth(0.3);
    doc.line(MARGEN, y + 1.2, MARGEN + ANCHO, y + 1.2);
    autoTable(doc, {
      head: [head],
      body,
      startY: y + 3,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 8.5,
        cellPadding: 1.2,
        lineColor: [205, 205, 205],
        lineWidth: 0.1,
      },
      headStyles: { fontStyle: "bold", fillColor: [244, 244, 245], textColor: 30 },
      columnStyles:
        head.length === 2
          ? { 1: { cellWidth: 40, halign: "right" } }
          : { 1: { cellWidth: 38, halign: "right" }, 2: { cellWidth: 45 }, 3: { cellWidth: 32, halign: "right" } },
      margin: { left: MARGEN, right: MARGEN, bottom: 22 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  };

  if (sec.tareas && results.length) {
    const etiquetaTarea = (r: TaskResult) => {
      if (r.task.id === "platea_h21") {
        const opts = plateaOptionsFromCantidades(obra.cantidades);
        const modo = obra.cantidades[PLATEA_MODO_KEY] ?? 0;
        const tipo = modo === 1 ? "H-21 en obra" : modo === 2 ? "1:3:3 en obra" : "H21 elaborado";
        const enc =
          (opts.encMl ?? 0) > 0
            ? `, encad. ${fmtNum(opts.encMl ?? 0, 1)} ml (${fmtNum(opts.encAnchoCm ?? 15, 0)}x${fmtNum(opts.encAltoCm ?? 20, 0)} cm)`
            : ", sin encadenado";
        return `Platea ${tipo} (esp. ${fmtNum(opts.espesorCm ?? 10, 1)} cm${enc})`;
      }
      const rubro = RUBROS[r.task.rubro];
      const baseNombre = rubro.trim().toLowerCase() === r.task.nombre.trim().toLowerCase()
        ? r.task.nombre
        : `${rubro} — ${r.task.nombre}`;
      return r.pendientePct && r.pendientePct > 0
        ? `${baseNombre} (pend. ${fmtNum(r.pendientePct, 0)}%)`
        : baseNombre;
    };
    tabla(
      "Tareas computadas",
      ["Tarea", "Cantidad"],
      results.map((r) => [
        txt(etiquetaTarea(r)),
        txt(`${fmtNum(r.cantidad)} ${r.task.unidad}`),
      ]),
    );
  }

  if (sec.materiales && pedido.length) {
    tabla(
      "Pedido de materiales",
      ["Material", "Cantidad", "Marca sugerida", "Subtotal"],
      pedido.map((l) => [
        txt(MATERIALES[l.key].nombre),
        txt(`${fmtNum(l.comercial.cantidad)} ${l.comercial.unidad}`),
        txt(MATERIALES[l.key].marca ?? ""),
        txt(l.costo > 0 ? fmtMoney(l.costo) : ""),
      ]),
    );
  }

  const sueltas = obra.lineasSueltas ?? [];
  if (sec.sueltas && sueltas.length) {
    tabla(
      "Líneas sueltas",
      ["Ítem", "Cantidad", "Precio unit.", "Subtotal"],
      sueltas.map((l) => [
        txt(l.nombre || "—"),
        txt(`${fmtNum(l.cantidad)} ${l.unidad}`),
        txt(l.precioUnitario > 0 ? fmtMoney(l.precioUnitario) : ""),
        txt(l.cantidad * l.precioUnitario > 0 ? fmtMoney(l.cantidad * l.precioUnitario) : ""),
      ]),
    );
  }

  if (sec.manoObra && labor.length) {
    tabla(
      "Mano de obra",
      ["Rubro", "Oficial", "Ayudante", "Costo"],
      labor.map((l) => [
        txt(RUBROS[l.rubro]),
        txt(`${fmtNum(l.horasOficial, 1)} h`),
        txt(`${fmtNum(l.horasAyudante, 1)} h`),
        txt(l.costoManoObra > 0 ? fmtMoney(l.costoManoObra) : ""),
      ]),
    );
    if (duracion && duracion.diasHabiles > 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text(
        txt(
          `Duración estimada: ${duracion.diasHabiles} días hábiles (~${fmtNum(duracion.semanas, 1)} sem.) con ${duracion.cuadrillas} cuadrilla${duracion.cuadrillas > 1 ? "s" : ""} de ${duracion.jornadaHs} h.`,
        ),
        MARGEN,
        y - 2,
      );
      y += 5;
    }
  }

  const totalMostrado =
    (sec.materiales ? tot.costoMateriales : 0) +
    (sec.sueltas ? tot.costoSueltas : 0) +
    (sec.manoObra ? tot.costoManoObra : 0);

  if (sec.totales && totalMostrado > 0) {
    if (y > 255) {
      doc.addPage();
      y = MARGEN;
    }
    const lineas = [
      ...(sec.materiales ? [`Materiales: ${fmtMoney(tot.costoMateriales)}`] : []),
      ...(sec.sueltas && tot.costoSueltas > 0 ? [`Líneas sueltas: ${fmtMoney(tot.costoSueltas)}`] : []),
      ...(sec.manoObra ? [`Mano de obra: ${fmtMoney(tot.costoManoObra)}`] : []),
      `Total: ${fmtMoney(totalMostrado)}`,
    ];
    doc.setDrawColor(...acentoRgb);
    doc.setLineWidth(0.8);
    doc.line(MARGEN + ANCHO - 80, y, MARGEN + ANCHO, y);
    y += 5;
    lineas.forEach((linea, i) => {
      const ultimo = i === lineas.length - 1;
      doc.setFont("helvetica", ultimo ? "bold" : "normal");
      doc.setFontSize(ultimo ? 12 : 9);
      const t = txt(linea);
      doc.text(t, MARGEN + ANCHO - doc.getTextWidth(t), y);
      y += ultimo ? 6.5 : 4.6;
    });
  }

  if (sec.presupuesto && presupuesto && presupuesto.resumen.precioFinal > 0) {
    if (y > 220) {
      doc.addPage();
      y = MARGEN;
    }
    const { config, resumen } = presupuesto;
    const filasPresupuesto: [string, string][] = [
      ["Alcance del presupuesto", config.alcance === "completo" ? "Trabajo completo (Materiales + MO)" : "Solo mano de obra"],
      ...(config.alcance === "completo" ? [["Materiales (A)", fmtMoney(resumen.materialesBase)] as [string, string]] : []),
      [
        config.cargasSocialesPct > 0
          ? `Mano de obra (B) (+${fmtNum(config.cargasSocialesPct, 1)}% cargas soc.)`
          : "Mano de obra (B)",
        fmtMoney(resumen.manoObraConCargas),
      ],
      ["Costo directo (A + B)", fmtMoney(resumen.costoDirecto)],
      [`Gastos generales (C · ${fmtNum(config.gastosGeneralesPct, 1)}%)`, fmtMoney(resumen.gastosGenerales)],
      [`Beneficio (D · ${fmtNum(config.beneficioPct, 1)}%)`, fmtMoney(resumen.beneficio)],
      ...(resumen.eventualidad > 0 ? [[`Eventualidad (G · ${fmtNum(config.eventualidadPct, 1)}%)`, fmtMoney(resumen.eventualidad)] as [string, string]] : []),
      ...(resumen.imprevistos > 0 ? [[`Imprevistos (H · ${fmtNum(config.imprevistosPct, 1)}%)`, fmtMoney(resumen.imprevistos)] as [string, string]] : []),
      ...(resumen.seguridadHigiene > 0 ? [[`Seguridad e Higiene (I · ${fmtNum(config.seguridadHigienePct, 1)}%)`, fmtMoney(resumen.seguridadHigiene)] as [string, string]] : []),
      ...(resumen.iibb > 0 ? [[`Ingresos Brutos (${fmtNum(config.iibbPct, 1)}%)`, fmtMoney(resumen.iibb)] as [string, string]] : []),
      ...(resumen.iva > 0 ? [[`IVA (${fmtNum(config.ivaPct, 1)}%)`, fmtMoney(resumen.iva)] as [string, string]] : []),
      ["Coeficiente de pase (K)", `× ${fmtNum(resumen.coeficienteK, 3)}`],
      ["PRECIO FINAL PRESUPUESTADO", fmtMoney(resumen.precioFinal)],
      ...(resumen.precioPorM2 > 0 ? [["Precio estimado por m²", `${fmtMoney(resumen.precioPorM2)} / m²`] as [string, string]] : []),
    ];
    tabla(
      "Cierre de presupuesto",
      ["Concepto", "Importe"],
      filasPresupuesto.map(([c, v]) => [txt(c), txt(v)]),
    );
  }

  const paginas = doc.getNumberOfPages();
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    if (isTrialMode) {
      doc.saveGraphicsState();
      doc.setFont("helvetica", "bold");
      doc.setFontSize(26);
      doc.setTextColor(215, 215, 215);
      doc.text(txt("OBRAPRO · VERSION DE PRUEBA"), 105, 165, {
        align: "center",
        angle: 35,
      });
      doc.restoreGraphicsState();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(140, 140, 140);
      doc.text(
        txt("Generado con ObraPro (Demo gratuita) · Pasate a Premium para quitar esta marca y usar tu logo"),
        105,
        285,
        { align: "center" },
      );
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(8);
    }
    doc.text(txt(`Página ${p} de ${paginas}`), MARGEN, 290);
    const pie = [empresa.nombreEmpresa || "ObraPro", empresa.direccion].filter(Boolean).join(" — ");
    doc.text(txt(pie), MARGEN + ANCHO, 290, { align: "right" });
  }

  return doc.output("blob");
}
