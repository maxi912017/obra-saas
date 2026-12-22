export type SeccionAyudaKey =
  | "inicio"
  | "calculadora"
  | "presupuesto"
  | "obras"
  | "documentos"
  | "finanzas"
  | "clientes"
  | "configuracion";

export interface GuiaSeccion {
  titulo: string;
  paraQueSirve: string;
  pasos: [string, string, string];
  tip: string;
}

export const GUIAS_SECCION: Record<SeccionAyudaKey, GuiaSeccion> = {
  inicio: {
    titulo: "Inicio y Agenda",
    paraQueSirve: "Ves en un vistazo tus obras activas, plata pendiente y vencimientos del día.",
    pasos: [
      "Revisá tus recordatorios y pagos pendientes arriba.",
      "Tocá el botón Asistente para dictar un cálculo, presupuesto o preguntar vencimientos.",
      "Entrá a Obras y Cómputos o Calculadora para avanzar con un proyecto.",
    ],
    tip: "Activá las notificaciones del navegador para recibir alertas de vencimientos en tu celular.",
  },
  calculadora: {
    titulo: "Calculadora de Materiales y Presupuestos",
    paraQueSirve: "Separa el cálculo físico de materiales (corralón) del presupuesto en pesos para tu cliente.",
    pasos: [
      "Usá Cálculo rápido para obtener cantidades redondeadas de un muro, platea o revoque.",
      "Pasá a Cómputo completo si necesitás planilla por locales y descuento de aberturas.",
      "Andá a Presupuesto en pesos para editar ítems, cargar mano de obra y compartir PDF o WhatsApp.",
    ],
    tip: "Antes de descargar o compartir, la app revisa si te faltó poner el nombre de la obra o precios de mano de obra.",
  },
  presupuesto: {
    titulo: "Presupuesto Comercial",
    paraQueSirve: "Cotizá en pesos por ítems (Trabajo completo o Solo Mano de Obra) sin alterar el pedido de materiales.",
    pasos: [
      "Copiá datos desde la calculadora o tocá Dictar ítem por voz para sumar tareas hablando.",
      "Editá textos, cantidades, materiales y mano de obra directamente en cada fila o tarjeta.",
      "Ajustá los porcentajes de gastos/beneficio y enviá por WhatsApp o PDF con tu logo.",
    ],
    tip: "Usá el botón “Completar con UOCRA” si querés una base orientativa de mano de obra y después ajustarla a tu criterio.",
  },
  obras: {
    titulo: "Obras y Cómputos",
    paraQueSirve: "Organizá cada obra con su estado, cómputo guardado, compras y documentación.",
    pasos: [
      "Creá una nueva obra o filtrá por estado (Presupuesto, En obra, Entregado).",
      "Abrí una obra para ver su tablero, movimientos de caja y notas de avance.",
      "Desde la pestaña Cómputos podés retomar cualquier cálculo guardado.",
    ],
    tip: "Asignar un nombre claro (ej. “Casa Familia Gómez”) mejora los encabezados de tus PDFs y mensajes.",
  },
  documentos: {
    titulo: "Archivos en la nube",
    paraQueSirve: "Guardá planos PDF, comprobantes, recibos y fotos organizados por obra desde PC o celular.",
    pasos: [
      "Elegí la obra correspondiente o filtrá las tarjetas para encontrar un archivo rápido.",
      "Subí planos, tickets o fotos directo desde tu galería o cámara del celu.",
      "Descargá o compartí el archivo cuando estés en obra sin depender de tenerlo en papel.",
    ],
    tip: "Subí también los comprobantes de corralón para tener respaldo ante cualquier reclamo o liquidación.",
  },
  finanzas: {
    titulo: "Pagos y Caja",
    paraQueSirve: "Controlá lo cobrado, lo pagado, deudas con proveedores y jornales de empleados.",
    pasos: [
      "Registrá ingresos de clientes y pagos a corralón, subcontratos o personal.",
      "Usá los filtros (Pendientes, Proveedores, Empleados) para ver qué vence primero.",
      "Consultá la pestaña Personal para llevar días trabajados y escala UOCRA.",
    ],
    tip: "Preguntale al Asistente “¿cuál es mi saldo de caja?” o “¿qué pagos vencen hoy?” para una lectura rápida.",
  },
  clientes: {
    titulo: "Contactos",
    paraQueSirve: "Tené a mano los teléfonos y datos de tus clientes, proveedores y cuadrillas.",
    pasos: [
      "Cargá clientes, arquitectos o corralones con su WhatsApp y correo.",
      "Buscá por nombre o rubro desde el celular en segundos.",
      "Vinculalos al crear presupuestos o registrar pagos.",
    ],
    tip: "También podés importar contactos desde Google si activás la integración en Configuración.",
  },
  configuracion: {
    titulo: "Configuración",
    paraQueSirve: "Personalizá los datos de tu empresa, tu logo para PDFs, precios y copias de seguridad.",
    pasos: [
      "Completá nombre, matrícula y teléfono para que aparezcan en todos los PDFs.",
      "Subí y recortá tu logo con vista previa real del encabezado.",
      "Ajustá precios de referencia, tema claro/oscuro y respaldos.",
    ],
    tip: "Si actualizás tus precios propios de materiales, la calculadora los prioriza siempre sobre las referencias.",
  },
};

export const DESCRIPCIONES_SIDEBAR: Record<string, string> = {
  "/": "Resumen del día, obras activas y recordatorios.",
  "/obras": "Listado de obras, cómputos guardados y compras.",
  "/documentos": "Planos, comprobantes y fotos en la nube por obra.",
  "/finanzas": "Cobros, pagos, proveedores y control de empleados.",
  "/clientes": "Agenda de clientes, corralones y subcontratos.",
  "/configuracion": "Logo para PDFs, datos de empresa, precios y backups.",
};
