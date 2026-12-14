import { MATERIALES, type MaterialKey } from "./computo/data";
import type { CalcSettings } from "./computo/calc";
import {
  CATEGORIAS_UOCRA,
  COEFICIENTE_CARGAS_SOCIALES,
  JORNADA_HORAS,
  PRECIOS_REFERENCIA,
  type CategoriaUocra,
  type PrecioReferencia,
  type ZonaSalarial,
} from "./referencias-generado";

export {
  CATEGORIAS_UOCRA,
  COEFICIENTE_CARGAS_SOCIALES,
  CERP_AR_LICENCIA,
  EDICION_REFERENCIAS,
  JORNADA_HORAS,
  PRECIOS_REFERENCIA,
  ZONAS_SALARIALES,
} from "./referencias-generado";
export type { CategoriaUocra, PrecioReferencia, ZonaSalarial } from "./referencias-generado";

/** Lo que la categoría cuesta por hora; `null` si la fuente lo publica por mes. */
export function valorHora(
  categoria: CategoriaUocra,
  zona: ZonaSalarial,
  conCargas = false,
): number | null {
  const v = categoria.porZona[zona];
  if (!v) return null;
  if (categoria.unidad === "mes") return null;
  return conCargas ? v.costoEmpresa : v.jornal;
}

/** Lo que la categoría cuesta por jornada de trabajo. */
export function valorDia(
  categoria: CategoriaUocra,
  zona: ZonaSalarial,
  conCargas = false,
): number | null {
  const v = categoria.porZona[zona];
  if (!v) return null;
  if (categoria.unidad === "mes") return v.jornal;
  return (conCargas ? v.costoEmpresa : v.jornal) * JORNADA_HORAS;
}

/** Valor hora de la app a partir de un jornal diario elegido por la empresa. */
export function horaDesdeDia(montoPorDia: number): number {
  return JORNADA_HORAS > 0 ? montoPorDia / JORNADA_HORAS : 0;
}

export function referenciaDe(clave: MaterialKey): PrecioReferencia | undefined {
  return PRECIOS_REFERENCIA.find((p) => p.clave === clave);
}

/** Pasa el precio por unidad base de la planilla al precio por unidad comercial. */
export function precioComercial(
  clave: MaterialKey,
  precioUnidadBase: number,
  settings: CalcSettings,
): number {
  const c = MATERIALES[clave].comercial;
  switch (c.kind) {
    case "bolsa":
      return precioUnidadBase * (clave === "cemento" ? settings.bolsaCemento : c.kg);
    case "tonelada":
      return precioUnidadBase * 1000;
    case "barra":
      return precioUnidadBase * (settings.barraHierro > 0 ? settings.barraHierro : c.metros);
    case "pieza":
      return precioUnidadBase * c.largo;
    case "rollo":
      return precioUnidadBase * c.ancho;
    case "pie2":
      return precioUnidadBase / 10.764;
    case "medio_m3":
    case "panel":
    case "latas":
    case "unidad":
      return precioUnidadBase;
  }
}

/**
 * Precios de referencia listos para `settings.precios`, en unidad comercial.
 * `soloVacios` no toca lo que ya está cargado: el precio propio manda siempre.
 */
export function preciosSugeridos(
  settings: CalcSettings,
  { soloVacios = true }: { soloVacios?: boolean } = {},
): Partial<Record<MaterialKey, number>> {
  const out: Partial<Record<MaterialKey, number>> = {};
  for (const ref of PRECIOS_REFERENCIA) {
    const clave = ref.clave as MaterialKey;
    if (!MATERIALES[clave]) continue;
    const actual = settings.precios[clave];
    if (soloVacios && typeof actual === "number" && actual > 0) continue;
    out[clave] = Math.round(precioComercial(clave, ref.precioUnidadBase, settings) * 100) / 100;
  }
  return out;
}
