import { describe, expect, it } from "vitest";

import { extractFirstName, saludoCompleto, saludoParaHora } from "@/lib/saludo";

describe("Saludo por franja horaria", () => {
  it.each([
    [0, "Buenas noches"],
    [5, "Buenas noches"],
    [6, "Buen día"],
    [9, "Buen día"],
    [11, "Buen día"],
    [12, "Buenas tardes"],
    [19, "Buenas tardes"],
    [20, "Buenas noches"],
    [23, "Buenas noches"],
  ])("a las %i horas corresponde %s", (hora, esperado) => {
    expect(saludoParaHora(hora)).toBe(esperado);
  });

  it("incluye el primer nombre cuando está disponible", () => {
    expect(saludoCompleto(15, "Maxi Ruiz")).toBe("Buenas tardes, Maxi");
    expect(saludoCompleto(9)).toBe("Buen día");
    expect(extractFirstName("usuario@correo.com")).toBe("");
  });
});
