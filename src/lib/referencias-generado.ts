// GENERATED por scripts/actualizar-referencias.mjs — no editar a mano.
// Fuente: cerptech/cerp-items-data v0.12.0 (bundle ar/), edición 2026-11.

export const CERP_AR_LICENCIA =
  "Datos de referencia de cerptech/cerp-items-data (v0.12.0). Escala salarial CCT 76/75 (UOCRA — CAMARCO/FAEC) homologada por la Secretaría de Trabajo; precios de materiales de Revista CIFRAS. Estructura y curación: CERP Tech. Uso con atribución.";

export const EDICION_REFERENCIAS = "2026-11";

/** Horas de la jornada legal: sirve para pasar jornal/hora <-> costo/día. */
export const JORNADA_HORAS = 8;

/** Incidencia de cargas sociales sobre el jornal (CAMARCO), derivada de la fuente. */
export const COEFICIENTE_CARGAS_SOCIALES = 2.135;

export type ZonaSalarial = "A" | "B" | "C" | "C-AUSTRAL";

export const ZONAS_SALARIALES: { clave: ZonaSalarial; etiqueta: string }[] = [
  { clave: "A", etiqueta: "Zona A" },
  { clave: "B", etiqueta: "Zona B" },
  { clave: "C", etiqueta: "Zona C" },
  { clave: "C-AUSTRAL", etiqueta: "Zona C Austral" },
];

export interface CategoriaUocra {
  clave: string;
  nombre: string;
  /** "h" = valor por hora; "mes" = monto mensual (sereno). */
  unidad: "h" | "mes";
  edicion: string;
  porZona: Partial<Record<ZonaSalarial, { jornal: number; costoEmpresa: number }>>;
}

export const CATEGORIAS_UOCRA: CategoriaUocra[] = [
  {"clave":"ayudante","nombre":"Ayudante","unidad":"h","edicion":"2026-11","porZona":{"A":{"jornal":5696,"costoEmpresa":12161},"B":{"jornal":6351,"costoEmpresa":13559},"C":{"jornal":10557,"costoEmpresa":22539},"C-AUSTRAL":{"jornal":11392,"costoEmpresa":24322}}},
  {"clave":"medio_oficial","nombre":"Medio oficial","unidad":"h","edicion":"2026-11","porZona":{"A":{"jornal":6188,"costoEmpresa":13211},"B":{"jornal":6860,"costoEmpresa":14646},"C":{"jornal":10873,"costoEmpresa":23214},"C-AUSTRAL":{"jornal":12377,"costoEmpresa":26425}}},
  {"clave":"oficial","nombre":"Oficial","unidad":"h","edicion":"2026-11","porZona":{"A":{"jornal":6697,"costoEmpresa":14298},"B":{"jornal":7437,"costoEmpresa":15878},"C":{"jornal":11267,"costoEmpresa":24055},"C-AUSTRAL":{"jornal":13393,"costoEmpresa":28594}}},
  {"clave":"oficial_especializado","nombre":"Oficial especializado","unidad":"h","edicion":"2026-11","porZona":{"A":{"jornal":7828,"costoEmpresa":16713},"B":{"jornal":8689,"costoEmpresa":18551},"C":{"jornal":12018,"costoEmpresa":25658},"C-AUSTRAL":{"jornal":15657,"costoEmpresa":33428}}},
  {"clave":"sereno","nombre":"Sereno","unidad":"mes","edicion":"2026-11","porZona":{"A":{"jornal":1034783,"costoEmpresa":2209262},"B":{"jornal":1152793,"costoEmpresa":2461213},"C":{"jornal":1729932,"costoEmpresa":3693405},"C-AUSTRAL":{"jornal":2069565,"costoEmpresa":4418521}}},
];

export interface PrecioReferencia {
  /** Clave de MaterialKey de la planilla. */
  clave: string;
  nombre: string;
  fuenteUnidad: string;
  valorFuente: number;
  factor: number;
  /** ARS por la unidad base de la planilla (kg, u, ml, m², m³). */
  precioUnidadBase: number;
  edicion: string;
  nota?: string;
}

export const PRECIOS_REFERENCIA: PrecioReferencia[] = [
  {"clave":"cemento","nombre":"Cemento portland compuesto CPC40 en bolsa de 50 kg","fuenteUnidad":"u","valorFuente":13247.94,"factor":0.02,"precioUnidadBase":264.96,"edicion":"2026-11","nota":"la fuente precio la bolsa de 50 kg"},
  {"clave":"cal_hidraulica","nombre":"Cal hidráulica en polvo (por kg)","fuenteUnidad":"kg","valorFuente":261.8,"factor":1,"precioUnidadBase":261.8,"edicion":"2026-10"},
  {"clave":"cal_aerea","nombre":"Cal hidratada en bolsa de 25 kg","fuenteUnidad":"u","valorFuente":5652.9,"factor":0.04,"precioUnidadBase":226.12,"edicion":"2026-11","nota":"la fuente precio la bolsa de 25 kg"},
  {"clave":"arena_gruesa","nombre":"Arena gruesa a granel","fuenteUnidad":"m3","valorFuente":42249.59,"factor":0.0006666666666666666,"precioUnidadBase":28.17,"edicion":"2026-08","nota":"densidad asumida 1,50 t/m³"},
  {"clave":"arena_fina","nombre":"Arena fina a granel","fuenteUnidad":"m3","valorFuente":27289.5,"factor":0.0006666666666666666,"precioUnidadBase":18.19,"edicion":"2026-11","nota":"densidad asumida 1,50 t/m³"},
  {"clave":"piedra","nombre":"Piedra partida 6 a 20 mm a granel","fuenteUnidad":"m3","valorFuente":70240.5,"factor":0.000625,"precioUnidadBase":43.9,"edicion":"2026-10","nota":"densidad asumida 1,60 t/m³"},
  {"clave":"cascote","nombre":"Cascote de ladrillo triturado a granel","fuenteUnidad":"m3","valorFuente":32081.82,"factor":1,"precioUnidadBase":32081.82,"edicion":"2026-10"},
  {"clave":"ladrillo_comun","nombre":"Ladrillo común de tierra cocida 25x12x5 cm","fuenteUnidad":"u","valorFuente":264.09,"factor":1,"precioUnidadBase":264.09,"edicion":"2026-11"},
  {"clave":"ladrillo_comun_02","nombre":"Ladrillo común de tierra cocida 25x12x5 cm","fuenteUnidad":"u","valorFuente":264.09,"factor":1,"precioUnidadBase":264.09,"edicion":"2026-11"},
  {"clave":"ladrillo_hueco_18","nombre":"Ladrillo cerámico portante 18x19x33 cm","fuenteUnidad":"u","valorFuente":1305.79,"factor":1,"precioUnidadBase":1305.79,"edicion":"2026-08"},
  {"clave":"hierro_8","nombre":"Hierro nervurado ADN 420 diámetro 8 mm en barra de 12 m","fuenteUnidad":"u","valorFuente":8664.75,"factor":0.08333333333333333,"precioUnidadBase":722.06,"edicion":"2026-11","nota":"la fuente precio la barra de 12 m"},
  {"clave":"hierro_6","nombre":"Hierro nervurado ADN 420 diámetro 6 mm en barra de 12 m","fuenteUnidad":"u","valorFuente":5106.03,"factor":0.08333333333333333,"precioUnidadBase":425.5,"edicion":"2026-11","nota":"la fuente precio la barra de 12 m"},
  {"clave":"clavos","nombre":"Clavos de punta París de 2 pulgadas","fuenteUnidad":"kg","valorFuente":4954.55,"factor":1,"precioUnidadBase":4954.55,"edicion":"2026-10"},
  {"clave":"tablas","nombre":"Amortización de madera de encofrado","fuenteUnidad":"m2","valorFuente":2708.02,"factor":1,"precioUnidadBase":2708.02,"edicion":"2026-10","nota":"amortización de encofrado, no compra de madera"},
  {"clave":"tirantes","nombre":"Tirante de 1x1 pulgada con chanfle","fuenteUnidad":"m","valorFuente":572.42,"factor":1,"precioUnidadBase":572.42,"edicion":"2026-10"},
  {"clave":"viguetas","nombre":"Vigueta pretensada de hormigón para losa en pieza de 4 m","fuenteUnidad":"u","valorFuente":15803.47,"factor":1,"precioUnidadBase":15803.47,"edicion":"2026-11","nota":"pieza de 4 m"},
  {"clave":"plastes","nombre":"Ladrillo cerámico para losa alivianada de 16,5 cm","fuenteUnidad":"u","valorFuente":2207.44,"factor":1,"precioUnidadBase":2207.44,"edicion":"2026-08","nota":"cerámico de losa; verificá el formato"},
  {"clave":"malla_sima_m2","nombre":"Malla de acero soldada ø 4,2 mm 15x15 cm","fuenteUnidad":"m2","valorFuente":3564.65,"factor":1,"precioUnidadBase":3564.65,"edicion":"2026-10","nota":"malla soldada ø4,2 mm 15x15"},
  {"clave":"malla_sima_panel","nombre":"Malla de acero soldada ø 4,2 mm 15x15 cm","fuenteUnidad":"m2","valorFuente":3564.65,"factor":7.2,"precioUnidadBase":25665.48,"edicion":"2026-10","nota":"panel de 3 x 2,4 m = 7,2 m²"},
  {"clave":"tornillos_techo","nombre":"Tornillo autoperforante 14x1 pulgada","fuenteUnidad":"u","valorFuente":289.55,"factor":1,"precioUnidadBase":289.55,"edicion":"2026-10"},
  {"clave":"machimbre","nombre":"Machimbre de 1x4 pulgadas","fuenteUnidad":"m2","valorFuente":10867.77,"factor":1,"precioUnidadBase":10867.77,"edicion":"2026-10"},
  {"clave":"alfajias","nombre":"Alfajía de pino de 1x3 pulgadas","fuenteUnidad":"m","valorFuente":2345.89,"factor":1,"precioUnidadBase":2345.89,"edicion":"2026-10","nota":"la fuente usa 1x3 pulgadas"},
  {"clave":"membrana","nombre":"Membrana asfáltica de 4 mm con terminación de aluminio","fuenteUnidad":"m2","valorFuente":7404.96,"factor":1,"precioUnidadBase":7404.96,"edicion":"2026-11"},
  {"clave":"ceramico_piso","nombre":"Cerámico esmaltado para piso 51x51 cm","fuenteUnidad":"m2","valorFuente":9075,"factor":1,"precioUnidadBase":9075,"edicion":"2026-10","nota":"formato 51x51 de referencia"},
  {"clave":"ceramico_revest","nombre":"Revestimiento cerámico esmaltado blanco 20x30 cm","fuenteUnidad":"m2","valorFuente":19159.5,"factor":1,"precioUnidadBase":19159.5,"edicion":"2026-08"},
  {"clave":"pegamento_ceramico","nombre":"Adhesivo cementicio impermeable para cerámicos (por kg)","fuenteUnidad":"kg","valorFuente":628.2,"factor":1,"precioUnidadBase":628.2,"edicion":"2026-10"},
  {"clave":"pastina","nombre":"Pastina para juntas","fuenteUnidad":"kg","valorFuente":4040,"factor":1,"precioUnidadBase":4040,"edicion":"2026-10"},
  {"clave":"mosaico_granitico","nombre":"Mosaico granítico 30x30 cm","fuenteUnidad":"m2","valorFuente":24297.52,"factor":1,"precioUnidadBase":24297.52,"edicion":"2026-08"},
  {"clave":"hormigon_h21","nombre":"Hormigón elaborado H-21 puesto en obra","fuenteUnidad":"m3","valorFuente":164958.68,"factor":1,"precioUnidadBase":164958.68,"edicion":"2026-11","nota":"puesto en obra"},
  {"clave":"nylon","nombre":"Film de polietileno de 200 micrones","fuenteUnidad":"m2","valorFuente":444.63,"factor":1,"precioUnidadBase":444.63,"edicion":"2026-08"},
];
