// Coeficientes extraídos de "HOJA DE CALCULOS MATERIAL.xls" (hoja "cantidad de materiales")
// y ampliados/corregidos con el compendio de referencia "Cómputos y Presupuestos — Mario E. Chandías".
// Cada tarea indica el consumo por unidad (m², m³, ml, u, kg, boca) de cada insumo y las horas de mano de obra.
// `modelo` = cantidad cargada en la hoja "presupuesto" del proyecto modelo de 83,48 m².

export type MaterialKey =
  | "cal_hidraulica"
  | "cal_aerea"
  | "cemento"
  | "arena_gruesa"
  | "arena_fina"
  | "piedra"
  | "puzolana"
  | "hidrofugo"
  | "ladrillo_comun"
  | "ladrillo_comun_02"
  | "ladrillo_hueco_18"
  | "ladrillo_hueco_12"
  | "ladrillo_hueco_8"
  | "hierro_16"
  | "hierro_12"
  | "hierro_10"
  | "hierro_8"
  | "hierro_6"
  | "acero_adn420"
  | "tablas"
  | "tirantes"
  | "madera_p2"
  | "alambre"
  | "alambre_recocido"
  | "clavos"
  | "separadores"
  | "viguetas"
  | "plastes"
  | "malla_sima_m2"
  | "malla_sima_panel"
  | "tornillos_techo"
  | "chapa_sinusoidal"
  | "cabios"
  | "machimbre"
  | "alfajias"
  | "bulines"
  | "membrana"
  | "pintura_asfaltica"
  | "cascote"
  | "ceramico_piso"
  | "ceramico_revest"
  | "pegamento_ceramico"
  | "pastina"
  | "mosaico_granitico"
  | "baldosa_calcarea"
  | "hormigon_h21"
  | "hormigon_h17"
  | "servicio_bomba"
  | "agua"
  | "nylon"
  | "metal_desplegado"
  | "yeso"
  | "tierra_esponjada"
  | "suelo_seleccionado"
  | "estacas_gl"
  | "puerta_placa"
  | "ventana_aluminio"
  | "sellador_ml"
  | "reja_hierro_kg"
  | "fijador"
  | "enduido"
  | "latex_interior"
  | "latex_exterior"
  | "fondo_antioxido"
  | "esmalte_sintetico"
  | "cano_pvc_20"
  | "cable_25"
  | "caja_electrica"
  | "tablero_gabinete"
  | "termica_diferencial"
  | "kit_jabalina"
  | "cano_pvc_110"
  | "accesorio_pvc_110"
  | "adhesivo_pvc"
  | "cano_termofusion_25"
  | "accesorio_termofusion"
  | "aislante_termico_ml"
  | "cano_gas_epoxi"
  | "accesorio_gas"
  | "venda_anticorrosiva"
  | "artefacto_sanitario"
  | "kit_conexion_sanitaria"
  | "insumos_limpieza"
  | "zocalo_granitico_ml"
  | "zocalo_ceramico_ml"
  | "zocalo_madera_ml"
  | "zocalo_pvc_ml"
  | "gas_envasado"
  | "pintura_aluminizada"
  | "revoque_texturado"
  | "microcemento"
  | "aislante_techo"
  | "cumbrera_chapa"
  | "perfil_c"
  | "placa_yeso"
  | "perfil_durlock"
  | "masilla_durlock"
  | "cinta_durlock"
  | "tornillos_durlock"
  | "ventana_aluminio_u"
  | "baranda_hierro_ml";

export type Commercial =
  | { kind: "bolsa"; kg: number; label: string }
  | { kind: "tonelada" }
  | { kind: "barra"; metros: number }
  | { kind: "pieza"; largo: number; label: string }
  | { kind: "rollo"; ancho: number; label: string }
  | { kind: "medio_m3" }
  | { kind: "pie2" }
  | { kind: "panel" }
  | { kind: "latas" }
  | { kind: "unidad" };

export interface MaterialDef {
  nombre: string;
  unidad: string; // unidad base de la planilla
  comercial: Commercial;
  marca?: string;
  /** Peso específico aparente en kg/m³ para conversión automática kg ↔ m³ en áridos. */
  densidadKgM3?: number;
  /** Porcentaje de desperdicio sugerido por tipo de material (modo diferenciado Chandías). */
  desperdicioDefault?: number;
}

export const MATERIALES: Record<MaterialKey, MaterialDef> = {
  cal_hidraulica: { nombre: "Cal hidráulica", unidad: "kg", comercial: { kind: "bolsa", kg: 25, label: "bolsas 25 kg" }, marca: "Cacique / Hidrat", desperdicioDefault: 4 },
  cal_aerea: { nombre: "Cal aérea", unidad: "kg", comercial: { kind: "bolsa", kg: 25, label: "bolsas 25 kg" }, marca: "Huerpe / Sublime", desperdicioDefault: 4 },
  cemento: { nombre: "Cemento", unidad: "kg", comercial: { kind: "bolsa", kg: 50, label: "bolsas 50 kg" }, marca: "Holcim / Loma Negra", desperdicioDefault: 3 },
  arena_gruesa: { nombre: "Arena gruesa", unidad: "kg", comercial: { kind: "tonelada" }, marca: "A granel", densidadKgM3: 1600, desperdicioDefault: 5 },
  arena_fina: { nombre: "Arena fina", unidad: "kg", comercial: { kind: "tonelada" }, marca: "A granel", densidadKgM3: 1550, desperdicioDefault: 6 },
  piedra: { nombre: "Piedra partida", unidad: "kg", comercial: { kind: "tonelada" }, marca: "A granel", densidadKgM3: 1600, desperdicioDefault: 5 },
  puzolana: { nombre: "Puzolana", unidad: "kg", comercial: { kind: "tonelada" }, marca: "A granel", densidadKgM3: 1400, desperdicioDefault: 5 },
  hidrofugo: { nombre: "Hidrófugo", unidad: "kg", comercial: { kind: "unidad" }, marca: "Ceresita", desperdicioDefault: 5 },
  ladrillo_comun: { nombre: "Ladrillo común 5,1x12,1x25", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  ladrillo_comun_02: { nombre: "Ladrillos 0,20", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  ladrillo_hueco_18: { nombre: "Ladrillo hueco 18x18x33", unidad: "u", comercial: { kind: "unidad" }, marca: "Chirino", desperdicioDefault: 6 },
  ladrillo_hueco_12: { nombre: "Ladrillo hueco 12x18x33", unidad: "u", comercial: { kind: "unidad" }, marca: "Chirino", desperdicioDefault: 6 },
  ladrillo_hueco_8: { nombre: "Ladrillo hueco 8x18x33", unidad: "u", comercial: { kind: "unidad" }, marca: "Chirino", desperdicioDefault: 6 },
  hierro_16: { nombre: "Hierro Ø16", unidad: "ml", comercial: { kind: "barra", metros: 12 }, marca: "Acindar", desperdicioDefault: 7 },
  hierro_12: { nombre: "Hierro Ø12", unidad: "ml", comercial: { kind: "barra", metros: 12 }, marca: "Acindar", desperdicioDefault: 7 },
  hierro_10: { nombre: "Hierro Ø10", unidad: "ml", comercial: { kind: "barra", metros: 12 }, marca: "Acindar", desperdicioDefault: 6 },
  hierro_8: { nombre: "Hierro Ø8", unidad: "ml", comercial: { kind: "barra", metros: 12 }, marca: "Acindar", desperdicioDefault: 6 },
  hierro_6: { nombre: "Hierro Ø6", unidad: "ml", comercial: { kind: "barra", metros: 12 }, marca: "Acindar", desperdicioDefault: 6 },
  acero_adn420: { nombre: "Acero nervado ADN 420", unidad: "kg", comercial: { kind: "unidad" }, marca: "Acindar", desperdicioDefault: 6 },
  tablas: { nombre: "Tablas (encofrado)", unidad: "m²", comercial: { kind: "pie2" }, desperdicioDefault: 12 },
  tirantes: { nombre: "Tirantes", unidad: "ml", comercial: { kind: "pieza", largo: 3, label: "tirantes 3 m" }, desperdicioDefault: 10 },
  madera_p2: { nombre: "Madera (pino / álamo)", unidad: "p²", comercial: { kind: "unidad" }, desperdicioDefault: 12 },
  alambre: { nombre: "Alambre", unidad: "kg", comercial: { kind: "unidad" }, marca: "Acindar", desperdicioDefault: 8 },
  alambre_recocido: { nombre: "Alambre recocido", unidad: "kg", comercial: { kind: "unidad" }, marca: "Acindar", desperdicioDefault: 5 },
  clavos: { nombre: "Clavos Punta París", unidad: "kg", comercial: { kind: "unidad" }, desperdicioDefault: 10 },
  separadores: { nombre: "Separadores plásticos (ravioles)", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  viguetas: { nombre: "Viguetas", unidad: "u", comercial: { kind: "unidad" }, marca: "Tensolite", desperdicioDefault: 2 },
  plastes: { nombre: "Plastes 12x25x50", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 6 },
  malla_sima_m2: { nombre: "Malla sima", unidad: "m²", comercial: { kind: "unidad" }, marca: "Acindar", desperdicioDefault: 8 },
  malla_sima_panel: { nombre: "Malla sima 15x15 (panel 3x2,4)", unidad: "u", comercial: { kind: "panel" }, marca: "Acindar", desperdicioDefault: 10 },
  tornillos_techo: { nombre: "Clavos o tornillos autoperforantes", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 8 },
  chapa_sinusoidal: { nombre: "Chapa sinusoidal", unidad: "m²", comercial: { kind: "unidad" }, desperdicioDefault: 6 },
  cabios: { nombre: "Cabios 2x6", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 10 },
  machimbre: { nombre: "Machimbre 1\"", unidad: "m²", comercial: { kind: "unidad" }, desperdicioDefault: 12 },
  alfajias: { nombre: "Alfajías 1x2", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 8 },
  bulines: { nombre: "Bulines 1/2x1/2", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 8 },
  membrana: { nombre: "Membrana 4 mm", unidad: "m²", comercial: { kind: "pieza", largo: 9, label: "rollos (9 m² útiles)" }, desperdicioDefault: 5 },
  pintura_asfaltica: { nombre: "Pintura / imprimación asfáltica", unidad: "l", comercial: { kind: "latas" }, desperdicioDefault: 5 },
  cascote: { nombre: "Cascote", unidad: "m³", comercial: { kind: "medio_m3" }, densidadKgM3: 1250, desperdicioDefault: 8 },
  ceramico_piso: { nombre: "Cerámicos de piso", unidad: "m²", comercial: { kind: "unidad" }, desperdicioDefault: 7 },
  ceramico_revest: { nombre: "Cerámico de revestimiento", unidad: "m²", comercial: { kind: "unidad" }, desperdicioDefault: 8 },
  pegamento_ceramico: { nombre: "Pegamento cerámico (Klaukol)", unidad: "kg", comercial: { kind: "bolsa", kg: 30, label: "bolsas 30 kg" }, marca: "Klaukol / Weber", desperdicioDefault: 5 },
  pastina: { nombre: "Pastina", unidad: "kg", comercial: { kind: "unidad" }, marca: "Weber", desperdicioDefault: 10 },
  mosaico_granitico: { nombre: "Mosaicos graníticos", unidad: "m²", comercial: { kind: "unidad" }, desperdicioDefault: 7 },
  baldosa_calcarea: { nombre: "Baldosa calcárea antideslizante", unidad: "m²", comercial: { kind: "unidad" }, desperdicioDefault: 6 },
  hormigon_h21: { nombre: "Hormigón elaborado H21", unidad: "m³", comercial: { kind: "medio_m3" }, marca: "A granel", desperdicioDefault: 4 },
  hormigon_h17: { nombre: "Hormigón elaborado H17", unidad: "m³", comercial: { kind: "medio_m3" }, marca: "A granel", desperdicioDefault: 5 },
  servicio_bomba: { nombre: "Servicio de bomba pluma", unidad: "gl", comercial: { kind: "unidad" }, desperdicioDefault: 0 },
  agua: { nombre: "Agua de amasado", unidad: "l", comercial: { kind: "unidad" }, desperdicioDefault: 0 },
  nylon: { nombre: "Nylon 200 µ", unidad: "m²", comercial: { kind: "rollo", ancho: 4, label: "ml rollo 4 m" }, desperdicioDefault: 10 },
  metal_desplegado: { nombre: "Metal desplegado liviano", unidad: "m²", comercial: { kind: "unidad" }, desperdicioDefault: 8 },
  yeso: { nombre: "Yeso blanco de obra", unidad: "kg", comercial: { kind: "bolsa", kg: 25, label: "bolsas 25 kg" }, desperdicioDefault: 10 },
  tierra_esponjada: { nombre: "Tierra esponjada a retirar", unidad: "m³", comercial: { kind: "pieza", largo: 5, label: "volquetes 5 m³" }, desperdicioDefault: 0 },
  suelo_seleccionado: { nombre: "Suelo seleccionado para relleno", unidad: "m³", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  estacas_gl: { nombre: "Estacas, reglas y nivel", unidad: "gl", comercial: { kind: "unidad" }, desperdicioDefault: 10 },
  puerta_placa: { nombre: "Puerta placa 0,80×2,00 c/marco", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 0 },
  ventana_aluminio: { nombre: "Ventana aluminio corrediza", unidad: "m²", comercial: { kind: "unidad" }, desperdicioDefault: 0 },
  sellador_ml: { nombre: "Sellador poliuretánico / espuma", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 8 },
  reja_hierro_kg: { nombre: "Hierro / caño estructural para reja", unidad: "kg", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  fijador: { nombre: "Fijador sellador al agua", unidad: "l", comercial: { kind: "latas" }, desperdicioDefault: 5 },
  enduido: { nombre: "Enduido plástico interior", unidad: "kg", comercial: { kind: "unidad" }, desperdicioDefault: 8 },
  latex_interior: { nombre: "Pintura látex acrílico interior", unidad: "l", comercial: { kind: "latas" }, desperdicioDefault: 5 },
  latex_exterior: { nombre: "Pintura látex impermeable frentes", unidad: "l", comercial: { kind: "latas" }, desperdicioDefault: 6 },
  fondo_antioxido: { nombre: "Fondo antióxido / imprimación", unidad: "l", comercial: { kind: "latas" }, desperdicioDefault: 5 },
  esmalte_sintetico: { nombre: "Esmalte sintético", unidad: "l", comercial: { kind: "latas" }, desperdicioDefault: 5 },
  cano_pvc_20: { nombre: "Caño corrugado / PVC Ø20 mm", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 8 },
  cable_25: { nombre: "Conductor unipolar 2,5 mm²", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 10 },
  caja_electrica: { nombre: "Caja rectangular/octogonal + módulo", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 3 },
  tablero_gabinete: { nombre: "Gabinete DIN IP40/IP54 completo", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 0 },
  termica_diferencial: { nombre: "Disyuntor / llave termomagnética", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 0 },
  kit_jabalina: { nombre: "Kit jabalina puesta a tierra", unidad: "kit", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  cano_pvc_110: { nombre: "Caño PVC reforzado Ø110 mm", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 6 },
  accesorio_pvc_110: { nombre: "Accesorios PVC Ø110 (codo/ramal)", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  adhesivo_pvc: { nombre: "Adhesivo / lubricante PVC", unidad: "gl", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  cano_termofusion_25: { nombre: "Caño termofusión PN 20 Ø25 mm", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 8 },
  accesorio_termofusion: { nombre: "Accesorios termofusión", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  aislante_termico_ml: { nombre: "Coquilla aislante térmica", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  cano_gas_epoxi: { nombre: "Caño gas epoxi Ø3/4\"", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 7 },
  accesorio_gas: { nombre: "Accesorios roscados gas epoxi", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  venda_anticorrosiva: { nombre: "Venda / cinta anticorrosiva", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 10 },
  artefacto_sanitario: { nombre: "Artefacto sanitario completo", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 0 },
  kit_conexion_sanitaria: { nombre: "Kit conexión (flexibles/brida/silicona)", unidad: "kit", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  insumos_limpieza: { nombre: "Insumos de limpieza de obra", unidad: "gl", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
  zocalo_granitico_ml: { nombre: "Zócalo granítico (10×40 cm)", unidad: "ml", comercial: { kind: "pieza", largo: 0.4, label: "piezas 40 cm" }, desperdicioDefault: 8 },
  zocalo_ceramico_ml: { nombre: "Zócalo cerámico / porcelanato", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 8 },
  zocalo_madera_ml: { nombre: "Zócalo madera / MDF (tira 2,40 m)", unidad: "ml", comercial: { kind: "pieza", largo: 2.4, label: "tiras 2,40 m" }, desperdicioDefault: 10 },
  zocalo_pvc_ml: { nombre: "Zócalo PVC (tira 2,40 m)", unidad: "ml", comercial: { kind: "pieza", largo: 2.4, label: "tiras 2,40 m" }, desperdicioDefault: 8 },
  gas_envasado: { nombre: "Gas envasado (soldadura membrana)", unidad: "kg", comercial: { kind: "bolsa", kg: 10, label: "garrafas 10 kg" }, desperdicioDefault: 0 },
  pintura_aluminizada: { nombre: "Pintura aluminizada p/membrana", unidad: "l", comercial: { kind: "latas" }, desperdicioDefault: 5 },
  revoque_texturado: { nombre: "Revoque texturado plástico (Revear/Tarquini)", unidad: "kg", comercial: { kind: "bolsa", kg: 30, label: "baldes 30 kg" }, marca: "Revear / Tarquini", desperdicioDefault: 5 },
  microcemento: { nombre: "Microcemento / base niveladora", unidad: "kg", comercial: { kind: "bolsa", kg: 20, label: "baldes 20 kg" }, desperdicioDefault: 5 },
  aislante_techo: { nombre: "Aislante térmico/hidrófugo c/foil", unidad: "m²", comercial: { kind: "pieza", largo: 20, label: "rollos 20 m²" }, desperdicioDefault: 10 },
  cumbrera_chapa: { nombre: "Cumbrera / babeta de chapa", unidad: "ml", comercial: { kind: "pieza", largo: 2.44, label: "piezas 2,44 m" }, desperdicioDefault: 5 },
  perfil_c: { nombre: "Perfil C galvanizado (correas)", unidad: "ml", comercial: { kind: "pieza", largo: 6, label: "perfiles 6 m" }, desperdicioDefault: 5 },
  placa_yeso: { nombre: "Placa de yeso Durlock/Knauf 9,5 mm", unidad: "m²", comercial: { kind: "pieza", largo: 2.88, label: "placas 2,88 m²" }, marca: "Durlock / Knauf", desperdicioDefault: 8 },
  perfil_durlock: { nombre: "Perfilería solera/montante (tira 2,60 m)", unidad: "ml", comercial: { kind: "pieza", largo: 2.6, label: "perfiles 2,60 m" }, desperdicioDefault: 8 },
  masilla_durlock: { nombre: "Masilla p/placas de yeso", unidad: "kg", comercial: { kind: "bolsa", kg: 32, label: "baldes 32 kg" }, desperdicioDefault: 5 },
  cinta_durlock: { nombre: "Cinta tramada / papel p/juntas", unidad: "ml", comercial: { kind: "pieza", largo: 90, label: "rollos 90 m" }, desperdicioDefault: 5 },
  tornillos_durlock: { nombre: "Tornillos T1/T2 p/durlock", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 10 },
  ventana_aluminio_u: { nombre: "Ventana aluminio corrediza c/premarco", unidad: "u", comercial: { kind: "unidad" }, desperdicioDefault: 0 },
  baranda_hierro_ml: { nombre: "Baranda metálica (h=0,95 m)", unidad: "ml", comercial: { kind: "unidad" }, desperdicioDefault: 5 },
};

/** Dosajes por m³ de hormigón elaborado en obra (ref. Chandías Cap. 06 / Ap. IV.a). */
export type DosajeHormigonKey = "h21" | "1:3:3" | "h17";

export const DOSAJES_HORMIGON: Record<
  DosajeHormigonKey,
  { label: string; cemento: number; arena_gruesa: number; piedra: number; agua: number }
> = {
  h21: { label: "H-21 en obra (350 kg cem/m³)", cemento: 350, arena_gruesa: 840, piedra: 1250, agua: 175 },
  "1:3:3": { label: "1:3:3 estructural (300 kg cem/m³)", cemento: 300, arena_gruesa: 1040, piedra: 1040, agua: 180 },
  h17: { label: "H-17 en obra (300 kg cem/m³)", cemento: 300, arena_gruesa: 1040, piedra: 1040, agua: 180 },
};

export type RubroKey =
  | "preliminares"
  | "mamposteria"
  | "revoques"
  | "carpetas"
  | "estructuras"
  | "techos"
  | "cubiertas"
  | "cimientos"
  | "pisos"
  | "zocalos"
  | "capa_aisladora"
  | "revestimientos"
  | "cielorrasos"
  | "platea"
  | "carpinteria"
  | "pintura"
  | "instalaciones"
  | "varios";

export const RUBROS: Record<RubroKey, string> = {
  preliminares: "Replanteo y movimiento de tierra",
  mamposteria: "Mampostería",
  revoques: "Revoques",
  carpetas: "Carpetas",
  estructuras: "Estructuras de Hº Aº",
  techos: "Techos",
  cubiertas: "Cubiertas",
  cimientos: "Cimientos",
  pisos: "Pisos y contrapisos",
  zocalos: "Zócalos",
  capa_aisladora: "Capa aisladora",
  revestimientos: "Revestimientos",
  cielorrasos: "Cielorrasos",
  platea: "Platea de Hº Aº H21",
  carpinteria: "Aberturas y herrería",
  pintura: "Pintura",
  instalaciones: "Instalaciones",
  varios: "Obras varias y fletes",
};

export interface TaskDef {
  id: string;
  rubro: RubroKey;
  nombre: string;
  unidad: "m²" | "m³" | "ml" | "u" | "kg" | "boca";
  modelo: number;
  materiales: Partial<Record<MaterialKey, number>>;
  oficial: number; // hs por unidad
  ayudante: number; // hs por unidad
  nota?: string;
}

export const TAREAS: TaskDef[] = [
  // Preliminares y movimiento de tierra (Chandías Cap. 01 y 02)
  { id: "replanteo_obra", rubro: "preliminares", nombre: "Limpieza, nivelación y replanteo de obra", unidad: "m²", modelo: 0, materiales: { madera_p2: 0.35, alambre_recocido: 0.03, cal_aerea: 0.15 }, oficial: 0.08, ayudante: 0.14, nota: "Ref. Chandías Cap. 01.a. Caballetes retirados 0,80–1,20 m de zanjas." },
  { id: "excavacion_zanjas", rubro: "preliminares", nombre: "Excavación de zanjas p/cimientos (esponj. 1,25)", unidad: "m³", modelo: 0, materiales: { tierra_esponjada: 1.25, estacas_gl: 0.02 }, oficial: 0.25, ayudante: 2.6, nota: "Ref. Chandías Cap. 02.a (suelo 2ª categoría). Volumen en banco; retiro esponjado 1,25×." },
  { id: "excavacion_masiva", rubro: "preliminares", nombre: "Excavación masiva c/talud y entibación (esponj. 1,30)", unidad: "m³", modelo: 0, materiales: { tierra_esponjada: 1.3, madera_p2: 1.4 }, oficial: 0.4, ayudante: 3.8, nota: "Ref. Chandías Cap. 02.b (tosca/suelo duro, madera amortizada 5 usos)." },
  { id: "relleno_compactacion", rubro: "preliminares", nombre: "Relleno y compactación por capas de 15 cm", unidad: "m³", modelo: 0, materiales: { suelo_seleccionado: 1.14, agua: 85 }, oficial: 0.15, ayudante: 1.85, nota: "Ref. Chandías Cap. 02.c (coef. remanente 1,10)." },
  // Mampostería
  { id: "mamp_comun_020", rubro: "mamposteria", nombre: "Mamp. elevación ladrillo común 0,20", unidad: "m²", modelo: 0, materiales: { cal_hidraulica: 8, cemento: 3.5, arena_gruesa: 25, arena_fina: 30, ladrillo_comun_02: 60 }, oficial: 0.8, ayudante: 0.8 },
  { id: "mamp_comun_015", rubro: "mamposteria", nombre: "Mamp. elevación ladrillo común 0,15", unidad: "m²", modelo: 0, materiales: { cal_hidraulica: 7.05, cemento: 4.2, arena_gruesa: 67, arena_fina: 57, ladrillo_comun: 60 }, oficial: 1.1, ayudante: 0.5 },
  { id: "mamp_cim_015", rubro: "mamposteria", nombre: "Mamp. cimiento ladrillo común p/muro 0,15", unidad: "m²", modelo: 0, materiales: { cal_hidraulica: 7.05, cemento: 6, arena_gruesa: 60, arena_fina: 35, ladrillo_comun: 60 }, oficial: 0.6, ayudante: 0.6 },
  { id: "mamp_cim_030", rubro: "mamposteria", nombre: "Mamp. cimiento ladrillo común p/muro 0,30", unidad: "m²", modelo: 0, materiales: { cal_hidraulica: 10, cemento: 7, arena_gruesa: 120, arena_fina: 130, ladrillo_comun: 120 }, oficial: 1.5, ayudante: 1.5 },
  { id: "mamp_cer_18_port", rubro: "mamposteria", nombre: "Mamp. ladrillo cerámico 18x19x33 portante", unidad: "m²", modelo: 65.28, materiales: { cal_hidraulica: 6, cemento: 5.6, arena_gruesa: 25, arena_fina: 30, ladrillo_hueco_18: 15 }, oficial: 0.8, ayudante: 0.7 },
  { id: "mamp_cer_18_noport", rubro: "mamposteria", nombre: "Mamp. ladrillo cerámico 18x18x33 no portante", unidad: "m²", modelo: 78.05, materiales: { cal_hidraulica: 8, cemento: 3.5, arena_gruesa: 25, arena_fina: 30, ladrillo_hueco_18: 17 }, oficial: 0.8, ayudante: 0.7 },
  { id: "mamp_cer_12_port", rubro: "mamposteria", nombre: "Mamp. ladrillo cerámico 12x18x33 portante", unidad: "m²", modelo: 0, materiales: { cal_hidraulica: 5.3, cemento: 2.4, arena_gruesa: 16.6, arena_fina: 20, ladrillo_hueco_12: 16 }, oficial: 0.7, ayudante: 0.6 },
  { id: "mamp_cer_12_noport", rubro: "mamposteria", nombre: "Mamp. ladrillo cerámico 12x18x33 no portante", unidad: "m²", modelo: 25.75, materiales: { cal_hidraulica: 5.3, cemento: 2.4, arena_gruesa: 16.6, arena_fina: 20, ladrillo_hueco_12: 16 }, oficial: 0.7, ayudante: 0.6 },
  { id: "mamp_cer_8_noport", rubro: "mamposteria", nombre: "Mamp. ladrillo cerámico 8x18x33 no portante", unidad: "m²", modelo: 0, materiales: { cal_hidraulica: 1.16, cemento: 1.33, arena_gruesa: 12.5, arena_fina: 15, ladrillo_hueco_8: 16 }, oficial: 0.65, ayudante: 0.5 },
  { id: "mamp_visto", rubro: "mamposteria", nombre: "Mamp. ladrillo visto c/junta tomada x 30 cm", unidad: "m²", modelo: 0, materiales: { cal_hidraulica: 16.5, cemento: 7.4, arena_gruesa: 98, arena_fina: 43, ladrillo_comun: 112 }, oficial: 1.85, ayudante: 1.55, nota: "Corregido según Chandías Cap. 03.b (la planilla tenía 41 kg cemento por error)." },
  { id: "mamp_cim_020", rubro: "mamposteria", nombre: "Mamp. cimiento ladrillo común p/muro 0,20", unidad: "m²", modelo: 6.57, materiales: { cal_hidraulica: 8, cemento: 3.5, arena_gruesa: 25, arena_fina: 30, ladrillo_comun_02: 37 }, oficial: 1, ayudante: 1 },
  // Revoques
  { id: "azotado_int", rubro: "revoques", nombre: "Azotado hidrófugo interior", unidad: "m²", modelo: 0, materiales: { cemento: 5.2, arena_gruesa: 10.5, arena_fina: 5, hidrofugo: 0.2 }, oficial: 0.15, ayudante: 0.1 },
  { id: "azotado_ext", rubro: "revoques", nombre: "Azotado hidrófugo exterior", unidad: "m²", modelo: 127, materiales: { cemento: 5.2, arena_gruesa: 10.5, arena_fina: 5, hidrofugo: 0.2 }, oficial: 0.15, ayudante: 0.1 },
  { id: "grueso_int", rubro: "revoques", nombre: "Revoque grueso interior", unidad: "m²", modelo: 205.71, materiales: { cal_aerea: 4.35, cemento: 1.95, arena_gruesa: 14.4, arena_fina: 14.4 }, oficial: 0.52, ayudante: 0.38, nota: "Corregido según Chandías Cap. 11.a (0,018 m³/m² arena ≈ 28,8 kg; 0,52 h oficial / 0,38 h ayudante)." },
  { id: "grueso_ext", rubro: "revoques", nombre: "Revoque grueso exterior", unidad: "m²", modelo: 127, materiales: { cal_aerea: 4.35, cemento: 1.95, arena_gruesa: 14.4, arena_fina: 14.4 }, oficial: 0.52, ayudante: 0.38, nota: "Corregido según Chandías Cap. 11.a (0,018 m³/m² arena ≈ 28,8 kg; 0,52 h oficial / 0,38 h ayudante)." },
  { id: "fino_int", rubro: "revoques", nombre: "Revoque fino interior", unidad: "m²", modelo: 170.71, materiales: { cal_aerea: 0.74, cemento: 0.3, arena_fina: 10 }, oficial: 0.45, ayudante: 0.45 },
  { id: "fino_ext", rubro: "revoques", nombre: "Revoque fino exterior", unidad: "m²", modelo: 0, materiales: { cal_aerea: 0.74, cemento: 0.3, arena_fina: 10 }, oficial: 0.45, ayudante: 0.45 },
  { id: "bolseado", rubro: "revoques", nombre: "Bolseado", unidad: "m²", modelo: 0, materiales: { cal_aerea: 0.7, cemento: 3.2, arena_fina: 7 }, oficial: 0.4, ayudante: 0.2 },
  { id: "revoque_texturado", rubro: "revoques", nombre: "Revoque monocapa / texturado plástico (Revear / Tarquini)", unidad: "m²", modelo: 0, materiales: { revoque_texturado: 2.4, fijador: 0.1 }, oficial: 0.35, ayudante: 0.2, nota: "Aplicado sobre grueso fratasado; rinde aprox. 2,4 kg/m²." },
  // Carpetas
  { id: "carpeta_hidrofuga", rubro: "carpetas", nombre: "Carpeta hidrófuga", unidad: "m²", modelo: 83.48, materiales: { cemento: 8, arena_gruesa: 24, arena_fina: 11, hidrofugo: 0.2 }, oficial: 0.55, ayudante: 0.55 },
  { id: "carpeta_nivelacion", rubro: "carpetas", nombre: "Carpeta de nivelación / común (interior)", unidad: "m²", modelo: 0, materiales: { cemento: 7.5, arena_gruesa: 24, arena_fina: 11 }, oficial: 0.5, ayudante: 0.5 },
  { id: "carpeta_microcemento", rubro: "carpetas", nombre: "Carpeta niveladora / microcemento", unidad: "m²", modelo: 0, materiales: { microcemento: 2.2, fijador: 0.12 }, oficial: 0.7, ayudante: 0.35 },
  // Estructuras (Chandías Cap. 04 y 07)
  { id: "encadenado", rubro: "estructuras", nombre: "Viga de encadenado 0,20 x 0,20", unidad: "ml", modelo: 131.31, materiales: { cemento: 12, arena_gruesa: 41.6, piedra: 41.6, hierro_8: 4, hierro_6: 4.28, tablas: 0.27, alambre: 0.02, clavos: 0.01 }, oficial: 0.41, ayudante: 0.54, nota: "Encadenado inferior y superior. Cemento ajustado a 12 kg/ml (300 kg/m³) según 1:3:3." },
  { id: "encadenado_columna", rubro: "estructuras", nombre: "Columna de encadenado vertical 0,15 x 0,20", unidad: "ml", modelo: 0, materiales: { hormigon_h17: 0.03, acero_adn420: 4.35, madera_p2: 2 }, oficial: 0.65, ayudante: 0.75, nota: "Ref. Chandías Cap. 04.b (4 Ø10 + estribos Ø6 c/15 cm + chicotes)." },
  { id: "bases_hoao", rubro: "estructuras", nombre: "Bases de Hº Aº", unidad: "m³", modelo: 0.3, materiales: { cemento: 300, arena_gruesa: 1040, piedra: 1040, alambre_recocido: 0.25 }, oficial: 6.15, ayudante: 11.3 },
  { id: "columnas_hoao", rubro: "estructuras", nombre: "Columnas / vigas de Hº Aº", unidad: "m³", modelo: 0.2, materiales: { cemento: 300, arena_gruesa: 1040, piedra: 1040, tablas: 17, tirantes: 24, clavos: 1.5, alambre: 0.84 }, oficial: 32.5, ayudante: 18.5 },
  { id: "hormigon_armado_133", rubro: "estructuras", nombre: "Hormigón armado estructural 1:3:3 (integral)", unidad: "m³", modelo: 0, materiales: { cemento: 300, arena_gruesa: 1040, piedra: 1040, acero_adn420: 85, alambre_recocido: 1.2 }, oficial: 5.5, ayudante: 8.5, nota: "Ref. Chandías Cap. 07.a (cuantía media 85 kg acero/m³)." },
  { id: "encofrado_madera", rubro: "estructuras", nombre: "Encofrado de madera p/Hº Aº (4 usos)", unidad: "m²", modelo: 0, materiales: { madera_p2: 4.5, clavos: 0.28, alambre: 0.15 }, oficial: 1.4, ayudante: 1.1, nota: "Ref. Chandías Cap. 07.b (superficie mojada amortizada a 4 usos)." },
  { id: "acero_adn420_kg", rubro: "estructuras", nombre: "Acero ADN 420 (corte, doblado y colocado)", unidad: "kg", modelo: 0, materiales: { acero_adn420: 1, alambre_recocido: 0.015, separadores: 0.25 }, oficial: 0.05, ayudante: 0.04, nota: "Ref. Chandías Cap. 07.c (barras de 12 m Ø6 a Ø20)." },
  // Techos
  { id: "losa_ceramica", rubro: "techos", nombre: "Losa cerámica c/capa de compresión y pendiente", unidad: "m²", modelo: 19.58, materiales: { viguetas: 2.2, plastes: 8, cemento: 27, arena_gruesa: 53, piedra: 76, malla_sima_m2: 1, puzolana: 110 }, oficial: 1.5, ayudante: 1.8 },
  { id: "chapa_sinusoidal", rubro: "techos", nombre: "Techo de chapa sinusoidal", unidad: "m²", modelo: 64.43, materiales: { tornillos_techo: 9, chapa_sinusoidal: 1.1, aislante_techo: 1.05, perfil_c: 1.2, cumbrera_chapa: 0.15 }, oficial: 1.35, ayudante: 2.2 },
  { id: "chapa_madera", rubro: "techos", nombre: "Techo de chapa s/estructura de madera", unidad: "m²", modelo: 0, materiales: { cabios: 1.7, machimbre: 1.1, alfajias: 2.4, bulines: 1.7, membrana: 1.1, clavos: 0.2, chapa_sinusoidal: 1.1, aislante_techo: 1.05, tornillos_techo: 9, cumbrera_chapa: 0.15 }, oficial: 1.75, ayudante: 2.5 },
  // Cubiertas
  { id: "membrana_4mm", rubro: "cubiertas", nombre: "Membrana 4 mm", unidad: "m²", modelo: 0, materiales: { membrana: 1, pintura_asfaltica: 0.45, gas_envasado: 0.25, pintura_aluminizada: 0.2 }, oficial: 0.1, ayudante: 0.15, nota: "1 rollo de 1×10 m rinde ~9 m² útiles descontando solapes." },
  // Cimientos
  { id: "cimiento_hs", rubro: "cimientos", nombre: "Cimientos de Hº simple", unidad: "m³", modelo: 0, materiales: { cal_hidraulica: 85, cemento: 40, arena_gruesa: 640, cascote: 0.8 }, oficial: 1.6, ayudante: 3, nota: "Corregido según Chandías Cap. 06.c (1/4:1:4:8; la planilla original tenía 68 kg de arena)." },
  { id: "zapata_corrida_hoao", rubro: "cimientos", nombre: "Zapata corrida de Hº Aº", unidad: "m³", modelo: 0, materiales: { cemento: 300, arena_gruesa: 1040, piedra: 1040, hierro_10: 28, hierro_6: 35, alambre_recocido: 0.8 }, oficial: 4.5, ayudante: 7.5, nota: "Dosaje 1:3:3 con armadura de Ø10 y estribos Ø6." },
  { id: "bases_aisladas_u", rubro: "cimientos", nombre: "Bases aisladas de Hº Aº (1,00×1,00×0,45 m)", unidad: "u", modelo: 0, materiales: { cemento: 135, arena_gruesa: 468, piedra: 468, hierro_10: 14, alambre_recocido: 0.4 }, oficial: 3.2, ayudante: 5.5, nota: "Volumen estimado 0,45 m³ por base tipo." },
  // Pisos
  { id: "piso_cer_int", rubro: "pisos", nombre: "Piso cerámico interior", unidad: "m²", modelo: 83.48, materiales: { ceramico_piso: 1.1, pegamento_ceramico: 4, pastina: 0.2 }, oficial: 0.7, ayudante: 0.7 },
  { id: "piso_cer_ext", rubro: "pisos", nombre: "Piso cerámico exterior", unidad: "m²", modelo: 0, materiales: { ceramico_piso: 1.1, pegamento_ceramico: 4, pastina: 0.2 }, oficial: 0.7, ayudante: 0.7 },
  { id: "piso_granitico", rubro: "pisos", nombre: "Piso granítico", unidad: "m²", modelo: 0, materiales: { cemento: 5, cal_hidraulica: 4, arena_gruesa: 35, arena_fina: 11, mosaico_granitico: 1.1 }, oficial: 0.5, ayudante: 0.5 },
  { id: "contrapiso", rubro: "pisos", nombre: "Contrapiso de Hº pobre", unidad: "m²", modelo: 0, materiales: { cal_hidraulica: 5.7, cemento: 3.3, arena_gruesa: 67, cascote: 0.08 }, oficial: 0.35, ayudante: 0.55, nota: "Horas de mano de obra agregadas según Chandías Cap. 12.a." },
  // Zócalos
  { id: "zocalo_granitico", rubro: "zocalos", nombre: "Zócalos graníticos", unidad: "ml", modelo: 0, materiales: { cemento: 1, arena_gruesa: 3.5, arena_fina: 1.5, zocalo_granitico_ml: 1.05 }, oficial: 0.15, ayudante: 0.1 },
  { id: "zocalo_ceramico", rubro: "zocalos", nombre: "Zócalos cerámicos / porcelanato", unidad: "ml", modelo: 0, materiales: { zocalo_ceramico_ml: 1.05, pegamento_ceramico: 0.8, pastina: 0.05 }, oficial: 0.15, ayudante: 0.1 },
  { id: "zocalo_madera_mdf", rubro: "zocalos", nombre: "Zócalos de madera / MDF", unidad: "ml", modelo: 0, materiales: { zocalo_madera_ml: 1.05, clavos: 0.02, sellador_ml: 0.1 }, oficial: 0.12, ayudante: 0.06 },
  { id: "zocalo_pvc", rubro: "zocalos", nombre: "Zócalos de PVC", unidad: "ml", modelo: 0, materiales: { zocalo_pvc_ml: 1.05, sellador_ml: 0.15 }, oficial: 0.1, ayudante: 0.05 },
  // Capa aisladora
  { id: "capa_aisladora", rubro: "capa_aisladora", nombre: "Capa aisladora horizontal tipo cajón (muro 0,15–0,20 m)", unidad: "ml", modelo: 7, materiales: { cemento: 6.6, arena_fina: 30, hidrofugo: 0.15 }, oficial: 0.36, ayudante: 0.18, nota: "Computada por metro lineal de muro (desarrollo de cajón horizontal + 2 verticales ≈ 0,60 m²/ml)." },
  { id: "capa_aisladora_030", rubro: "capa_aisladora", nombre: "Capa aisladora horizontal tipo cajón (muro 0,30 m)", unidad: "ml", modelo: 0, materiales: { cemento: 9.9, arena_fina: 45, hidrofugo: 0.22 }, oficial: 0.5, ayudante: 0.25, nota: "Computada por metro lineal de muro de 0,30 m (desarrollo ≈ 0,90 m²/ml)." },
  { id: "capa_aisladora_vertical", rubro: "capa_aisladora", nombre: "Capa aisladora vertical (azotado muros bajo nivel / medianeras)", unidad: "m²", modelo: 0, materiales: { cemento: 5.5, arena_fina: 16, hidrofugo: 0.25 }, oficial: 0.2, ayudante: 0.15 },
  // Revestimientos
  { id: "revest_int", rubro: "revestimientos", nombre: "Revestimiento cerámico interior", unidad: "m²", modelo: 24, materiales: { ceramico_revest: 1.1, pegamento_ceramico: 2.5, pastina: 0.2 }, oficial: 0.85, ayudante: 0.85 },
  { id: "revest_ext", rubro: "revestimientos", nombre: "Revestimiento cerámico exterior", unidad: "m²", modelo: 0, materiales: { ceramico_revest: 1.1, pegamento_ceramico: 2.5, pastina: 0.2 }, oficial: 0.85, ayudante: 0.85 },
  // Cielorrasos
  { id: "cielorraso_cal", rubro: "cielorrasos", nombre: "Cielorraso a la cal", unidad: "m²", modelo: 0, materiales: { cal_hidraulica: 4.35, cemento: 1.95, arena_gruesa: 19.2, arena_fina: 9.6 }, oficial: 0.65, ayudante: 0.45, nota: "Corregido: la planilla repetía el contrapiso. Basado en mortero 1/4:1:3 (esp. 15 mm)." },
  { id: "cielorraso_armado", rubro: "cielorrasos", nombre: "Cielorraso armado de metal desplegado", unidad: "m²", modelo: 0, materiales: { metal_desplegado: 1, acero_adn420: 2.2, cal_hidraulica: 3.74, cemento: 2.09, arena_fina: 34.8 }, oficial: 1.75, ayudante: 1.25, nota: "Ref. Chandías Cap. 11.d (0,022 m³/m² de mortero 1/4:1:4 desglosado)." },
  { id: "enlucido_yeso", rubro: "cielorrasos", nombre: "Enlucido interior de yeso blanco", unidad: "m²", modelo: 0, materiales: { yeso: 6, agua: 4 }, oficial: 0.59, ayudante: 0.35, nota: "Ref. Chandías Cap. 11.e (sobre grueso o losa)." },
  { id: "cielorraso_durlock", rubro: "cielorrasos", nombre: "Cielorraso suspendido placa de yeso (Durlock / Knauf)", unidad: "m²", modelo: 0, materiales: { placa_yeso: 1, perfil_durlock: 3.2, masilla_durlock: 0.9, cinta_durlock: 1.4, tornillos_durlock: 18 }, oficial: 0.55, ayudante: 0.4 },
  // Platea
  { id: "platea_h21", rubro: "platea", nombre: "Platea de Hº Aº H21", unidad: "m²", modelo: 83.48, materiales: { hormigon_h21: 0.1, malla_sima_panel: 1 / 7.2, nylon: 1.1, separadores: 4 }, oficial: 0.45, ayudante: 0.65, nota: "Cálculo modular: losa (superficie × espesor) + encadenado inferior opcional (ml × sección) + solape de malla + desperdicio. MO estimada para platea completa (replanteo, film, armado, colado y curado)." },
  // Aberturas y herrería (Chandías Cap. 14)
  { id: "puerta_placa", rubro: "carpinteria", nombre: "Puerta placa 0,80×2,00 c/amure de marco", unidad: "u", modelo: 0, materiales: { puerta_placa: 1, cemento: 12.75, arena_gruesa: 43.6 }, oficial: 2.2, ayudante: 1.4, nota: "Ref. Chandías Cap. 14.a (incluye 0,025 m³ mortero 1:3 desglosado para amure)." },
  { id: "ventana_aluminio", rubro: "carpinteria", nombre: "Ventana corrediza de aluminio c/premarco", unidad: "u", modelo: 0, materiales: { ventana_aluminio_u: 1, sellador_ml: 5.2, cemento: 8, arena_gruesa: 28 }, oficial: 1.65, ayudante: 0.95, nota: "Computada por unidad estándar (incluye sellador y mortero de amure por perímetro)." },
  { id: "reja_herreria", rubro: "carpinteria", nombre: "Rejas de protección / barandas metálicas", unidad: "m²", modelo: 0, materiales: { reja_hierro_kg: 18, fondo_antioxido: 0.12, cemento: 5.1, arena_gruesa: 17.4 }, oficial: 1.55, ayudante: 1.1, nota: "Ref. Chandías Cap. 14.c (18 kg/m² + mortero 1:3 de amure)." },
  { id: "baranda_metalica", rubro: "carpinteria", nombre: "Baranda metálica (h=0,95 m)", unidad: "ml", modelo: 0, materiales: { baranda_hierro_ml: 1, fondo_antioxido: 0.15, cemento: 4, arena_gruesa: 14 }, oficial: 1.1, ayudante: 0.7 },
  // Pintura (Chandías Cap. 15)
  { id: "pintura_latex_int", rubro: "pintura", nombre: "Látex interior (fijador + enduido + 2 manos)", unidad: "m²", modelo: 0, materiales: { fijador: 0.1, enduido: 0.45, latex_interior: 0.22 }, oficial: 0.28, ayudante: 0.14, nota: "Ref. Chandías Cap. 15.a." },
  { id: "pintura_esmalte", rubro: "pintura", nombre: "Esmalte sintético en carpinterías (fondo + 2 manos)", unidad: "m²", modelo: 0, materiales: { fondo_antioxido: 0.11, esmalte_sintetico: 0.2 }, oficial: 0.52, ayudante: 0.22, nota: "Ref. Chandías Cap. 15.b (usar superficie equivalente)." },
  { id: "pintura_latex_ext", rubro: "pintura", nombre: "Látex impermeable frentes (fijador + 3 manos)", unidad: "m²", modelo: 0, materiales: { fijador: 0.12, latex_exterior: 0.32 }, oficial: 0.36, ayudante: 0.18, nota: "Ref. Chandías Cap. 15.c." },
  // Instalaciones básicas (Chandías Cap. 18)
  { id: "boca_electrica", rubro: "instalaciones", nombre: "Boca eléctrica embutida (caño + cable)", unidad: "boca", modelo: 0, materiales: { cano_pvc_20: 6.5, cable_25: 19.5, caja_electrica: 1 }, oficial: 1.5, ayudante: 1.1, nota: "Ref. Chandías Cap. 18.a (6,5 ml caño + 19,5 ml cable 2,5 mm²)." },
  { id: "tablero_electrico", rubro: "instalaciones", nombre: "Tablero eléctrico seccional + PAT", unidad: "u", modelo: 0, materiales: { tablero_gabinete: 1, termica_diferencial: 5, kit_jabalina: 1 }, oficial: 4, ayudante: 2, nota: "Ref. Chandías Cap. 18.f." },
  { id: "desague_pvc_110", rubro: "instalaciones", nombre: "Desagüe cloacal/pluvial PVC Ø110 mm", unidad: "ml", modelo: 0, materiales: { cano_pvc_110: 1, accesorio_pvc_110: 0.35, adhesivo_pvc: 0.08 }, oficial: 0.45, ayudante: 0.45, nota: "Ref. Chandías Cap. 18.b (pendiente mín. 1:60)." },
  { id: "agua_termofusion_25", rubro: "instalaciones", nombre: "Agua fría/caliente termofusión PN 20 Ø25 mm", unidad: "ml", modelo: 0, materiales: { cano_termofusion_25: 1, accesorio_termofusion: 0.65, aislante_termico_ml: 0.5 }, oficial: 0.4, ayudante: 0.3, nota: "Ref. Chandías Cap. 18.c." },
  { id: "gas_epoxi_34", rubro: "instalaciones", nombre: "Cañería de gas epoxi Ø3/4\"", unidad: "ml", modelo: 0, materiales: { cano_gas_epoxi: 1, accesorio_gas: 0.5, venda_anticorrosiva: 0.35 }, oficial: 0.55, ayudante: 0.4, nota: "Ref. Chandías Cap. 18.d." },
  { id: "artefacto_sanitario", rubro: "instalaciones", nombre: "Colocación de artefacto sanitario completo", unidad: "u", modelo: 0, materiales: { artefacto_sanitario: 1, kit_conexion_sanitaria: 1 }, oficial: 3, ayudante: 1.5, nota: "Ref. Chandías Cap. 18.e." },
  // Obras varias y fletes (Chandías Cap. 17 y 23)
  { id: "limpieza_obra", rubro: "varios", nombre: "Limpieza periódica y final de obra", unidad: "m²", modelo: 0, materiales: { insumos_limpieza: 0.05 }, oficial: 0, ayudante: 0.25, nota: "Ref. Chandías Cap. 17.a." },
  { id: "vereda_municipal", rubro: "varios", nombre: "Vereda municipal mosaico calcáreo", unidad: "m²", modelo: 0, materiales: { baldosa_calcarea: 1, cemento: 6.66, cal_hidraulica: 13.26, arena_gruesa: 109.7, cascote: 0.08 }, oficial: 0.94, ayudante: 0.85, nota: "Ref. Chandías Cap. 17.c (incluye contrapiso 10 cm + asiento desglosados)." },
  { id: "ayuda_gremios", rubro: "varios", nombre: "Ayuda de gremios (canaletas, pases y tapados)", unidad: "m²", modelo: 0, materiales: { cemento: 2.04, cal_hidraulica: 0.68, arena_gruesa: 13.9 }, oficial: 0.12, ayudante: 0.28, nota: "Ref. Chandías Cap. 17.d (0,008 m³/m² de mezcla)." },
  { id: "flete_aridos", rubro: "varios", nombre: "Descarga y estibaje de áridos (por m³)", unidad: "m³", modelo: 0, materiales: {}, oficial: 0, ayudante: 0.35, nota: "Ref. Chandías Cap. 23.b (γ promedio 1,65 t/m³)." },
];

/** Superficie cubierta del proyecto modelo de la planilla. */
export const SUPERFICIE_MODELO = 83.48;
