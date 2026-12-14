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
import { getEmpresaProfile } from "./empresa-profile";
import type { Obra } from "./obras-store";

/** jsPDF escribe en WinAnsi: los espacios finos que mete Intl salen como caracteres raros. */
const FINOS = new RegExp("[\u2007\u2009\u202f\u2011]", "g");
const txt = (s: string) => s.replace(FINOS, " ");

const MARGEN = 12;
const ANCHO = 210 - MARGEN * 2;
const ROJO: [number, number, number] = [165, 26, 40];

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
}

async function logo() {
  try {
    const r = await fetch("/logo4.jpeg");
    if (!r.ok) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    // De 8k en 8k: String.fromCharCode con todos los bytes de golpe revienta con logos grandes.
    const partes: string[] = [];
    for (let i = 0; i < bytes.length; i += 8192) {
      partes.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
    }
    const crudo = `data:image/jpeg;base64,${btoa(partes.join(""))}`;
    // El tamaño se lee de los marcadores SOF, sin decodificar: así el PDF siempre sale
    // con una matriz de escala explícita aunque el visor no sepa leer el JPEG.
    const dims = jpegDimensiones(bytes) ?? (await medir(crudo));
    if (!dims) return null;
    return { data: (await baseline(crudo)) ?? crudo, ...dims };
  } catch {
    return null;
  }
}

/** SOF0..SOF15 de un JPEG (salvo C4/C8/CC, que no describen el marco). */
function jpegDimensiones(b: Uint8Array) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length; ) {
    if (b[i] !== 0xff) {
      i++;
      continue;
    }
    const marcador = b[i + 1] ?? 0;
    const largo = ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0);
    if (marcador >= 0xc0 && marcador <= 0xcf && marcador !== 0xc4 && marcador !== 0xc8 && marcador !== 0xcc) {
      return { h: ((b[i + 5] ?? 0) << 8) | (b[i + 6] ?? 0), w: ((b[i + 7] ?? 0) << 8) | (b[i + 8] ?? 0) };
    }
    // Sin payload (EOI, RSTn, TEM): avanzar de a dos para no perder el siguiente marcador.
    i += marcador === 0xd8 || marcador === 0x01 || (marcador >= 0xd0 && marcador <= 0xd7) ? 2 : 2 + largo;
  }
  return null;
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
export async function pdfComputo({ obra, results, pedido, labor, tot, secciones, duracion, presupuesto }: DatosPdf): Promise<Blob> {
  const sec: PdfSecciones = { ...DEFAULT_PDF_SECCIONES, ...secciones };
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setFont("helvetica", "normal");
  let y = MARGEN;

  const img = await logo();
  if (img) {
    const ancho = Math.min(46, 12 * (img.w / img.h));
    doc.addImage(img.data, "JPEG", MARGEN, y, ancho, ancho * (img.h / img.w));
  }

  const empresa = getEmpresaProfile();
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
  doc.setDrawColor(...ROJO);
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
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(txt(titulo.toUpperCase()), MARGEN, y);
    doc.setDrawColor(...ROJO);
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
      margin: { left: MARGEN, right: MARGEN },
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
    doc.setDrawColor(...ROJO);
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
      "Cierre de presupuesto (Chandías Cap. 20.1)",
      ["Concepto", "Importe"],
      filasPresupuesto.map(([c, v]) => [txt(c), txt(v)]),
    );
  }

  const paginas = doc.getNumberOfPages();
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.text(txt(`Página ${p} de ${paginas}`), MARGEN, 290);
    const pie = [empresa.nombreEmpresa || "ObraPro", empresa.direccion].filter(Boolean).join(" — ");
    doc.text(txt(pie), MARGEN + ANCHO, 290, { align: "right" });
  }

  return doc.output("blob");
}
