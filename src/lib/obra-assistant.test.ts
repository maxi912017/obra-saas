import { describe, expect, it } from "vitest";
import { auditarDatosPreEnvio } from "@/components/app/PreExportCheckDialog";
import { construirItemsPresupuestoDesdeTexto } from "@/lib/assistant-actions";
import { DEFAULT_PRESUPUESTO_CONFIG } from "@/lib/computo/calc";
import { hoyFecha } from "@/lib/finanzas";
import { responderConsultaCompleta, responderConsultaObra } from "@/lib/obra-assistant";
import { blankObra, snapshot } from "@/lib/obras-store";

describe("Asistente Inteligente de Obra", () => {
  it("no confunde 'vencimiento' con 'Cimientos' y devuelve agenda operativa", () => {
    const base = snapshot();
    const hoy = hoyFecha();
    const obra = blankObra({
      nombre: "Casa Centro",
      recordatorios: [
        {
          id: "rec-1",
          fecha: hoy,
          hora: "10:30",
          titulo: "Pagar corralón",
          tipo: "pago",
          hecho: false,
          creadoEn: hoy,
        },
      ],
    });
    const state = { ...base, obras: [obra] };

    expect(responderConsultaObra("tengo algún vencimiento para hoy", state.settings)).toBeNull();

    const res = responderConsultaCompleta("tengo algún vencimiento para hoy", state);
    expect(res).not.toBeNull();
    expect(res?.kind).toBe("operativo");
    expect(res?.titulo).toContain("Agenda y vencimientos");
    expect(res?.bullets?.some((b) => b.includes("Pagar corralón"))).toBe(true);
  });

  it("calcula materiales y presupuesto estimado para pared de 8 x 2,60", () => {
    const state = snapshot();
    const res = responderConsultaCompleta(
      "presupuestame una pared de 8 x 2,60 con ladrillo hueco del 12 y encadenado",
      state,
    );
    expect(res).not.toBeNull();
    expect(res?.pedido.length).toBeGreaterThan(0);
    expect(res?.presupuesto).toBeDefined();
    expect(res?.presupuesto?.precioClienteCompletoArs).toBeGreaterThan(0);
    expect(res?.presupuesto?.precioClienteSoloMoArs).toBeGreaterThan(0);
  });

  it("responde estado de pagos a empleados y referencia UOCRA", () => {
    const state = snapshot();
    const res = responderConsultaCompleta("cuánto debo de pagos a empleados", state);
    expect(res).not.toBeNull();
    expect(res?.kind).toBe("operativo");
    expect(res?.titulo).toContain("UOCRA");
  });

  it("responde guía técnica de mezclas y proporciones", () => {
    const state = snapshot();
    const res = responderConsultaCompleta("cómo preparar mezcla para carpeta hidrófuga", state);
    expect(res).not.toBeNull();
    expect(res?.kind).toBe("tecnico");
    expect(res?.bullets?.length).toBeGreaterThan(3);
  });

  it("delega preguntas técnicas abiertas (como cuidados al hormigonar losa con calor) a IA Gemini en vez de pedir medidas", () => {
    const state = snapshot();
    expect(
      responderConsultaCompleta(
        "¿Qué cuidados debo tener al hormigonar una losa un día de mucho calor?",
        state,
      ),
    ).toBeNull();
    expect(
      responderConsultaCompleta("¿Cómo evitar fisuras en un revoque exterior?", state),
    ).toBeNull();
    expect(
      responderConsultaCompleta("¿Conviene usar ladrillo hueco o portante en planta baja?", state),
    ).toBeNull();
  });

  it("interpreta '20 m de largo por 2 m y medio de alto' como 50 m² y responde kilos de arena", () => {
    const state = snapshot();
    const res = responderConsultaCompleta(
      "Cuántos kilos de arena necesito para levantar una pared de 20 m de largo por 2 m y medio de alto",
      state,
    );
    expect(res).not.toBeNull();
    expect(res?.resumenMedidas).toContain("50");
    expect(res?.textoRespuesta).toContain("arena");
  });

  it("detecta intención de crear listado, presupuesto solo mano de obra y PDF", () => {
    const state = snapshot();
    const res = responderConsultaCompleta(
      "Haceme el listado de materiales y el presupuesto solo mano de obra con pdf para una platea de 6 por 10",
      state,
    );
    expect(res).not.toBeNull();
    expect(res?.resumenMedidas).toContain("60");
    expect(res?.intencion).toBe("ambos");
    expect(res?.alcancePresupuesto).toBe("solo_mano_obra");
    expect(res?.pdfSolicitado).toBe(true);
  });

  it("construye ítems de presupuesto desde voz/texto (catálogo con UOCRA y libres en gl)", () => {
    const state = snapshot();
    const conocidos = construirItemsPresupuestoDesdeTexto("pared de 8 x 2,60 con ladrillo hueco del 12", state);
    expect(conocidos.length).toBeGreaterThan(0);
    expect(conocidos[0]?.costoManoObra).toBeGreaterThan(0);
    expect(conocidos[0]?.costoMateriales).toBeGreaterThan(0);

    const libres = construirItemsPresupuestoDesdeTexto("limpieza de terreno y retiro de escombros", state);
    expect(libres.length).toBe(1);
    expect(libres[0]?.unidad).toBe("gl");
    expect(libres[0]?.descripcion).toContain("Limpieza de terreno");
  });

  it("audita datos faltantes antes de exportar PDF o presupuesto por WhatsApp", () => {
    const config = {
      ...DEFAULT_PRESUPUESTO_CONFIG,
      items: [
        {
          id: "it-1",
          descripcion: "Pared exterior",
          unidad: "m²",
          cantidad: 20,
          horasOficial: 10,
          horasAyudante: 10,
          costoMateriales: 100000,
          costoManoObra: 0,
          incluido: true,
        },
      ],
    };
    const auditWa = auditarDatosPreEnvio({
      modo: "whatsapp_presupuesto",
      obraNombre: "Cómputo sin guardar",
      presupuestoConfig: config,
    });
    expect(auditWa.nombreGenerico).toBe(true);
    expect(auditWa.itemsSinMo.length).toBe(1);
    expect(auditWa.tieneProblemas).toBe(true);

    const auditCorralon = auditarDatosPreEnvio({
      modo: "whatsapp_corralon",
      obraNombre: "Casa Gómez",
      presupuestoConfig: config,
    });
    expect(auditCorralon.nombreGenerico).toBe(false);
    expect(auditCorralon.itemsSinMo.length).toBe(0);
    expect(auditCorralon.tieneProblemas).toBe(false);
  });
});
