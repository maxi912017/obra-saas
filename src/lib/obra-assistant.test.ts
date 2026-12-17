import { describe, expect, it } from "vitest";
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
});
