import { describe, expect, it } from "vitest";
import {
  calcLicenseDaysLeft,
  hasActiveLicense,
  isAllowedProfile,
  parseLicenseRow,
  type UserProfile,
} from "@/lib/cloud-sync";

const NOW = Date.UTC(2026, 11, 13, 12, 0, 0);
const DAY_MS = 86_400_000;

describe("SaaS multiusuario y contador de 30 días", () => {
  it("acepta cualquier usuario registrado con rol editor o admin y rechaza bloqueados", () => {
    const base: UserProfile = {
      id: "u1",
      email: "cliente.nuevo@empresa.com",
      nombre: "Cliente",
      rol: "editor",
      vaultSalt: null,
      vaultCheck: null,
      createdAt: "2026-12-13T00:00:00Z",
    };
    expect(isAllowedProfile(base)).toBe(true);
    expect(isAllowedProfile({ ...base, rol: "admin" })).toBe(true);
    expect(isAllowedProfile({ ...base, rol: "bloqueado" })).toBe(false);
    expect(isAllowedProfile(null)).toBe(false);
  });

  it("calcula días restantes de licencia de 30 días y prueba de 7 días", () => {
    const in30Days = new Date(NOW + 30 * DAY_MS).toISOString();
    expect(calcLicenseDaysLeft(in30Days, NOW)).toBe(30);

    const lic30 = parseLicenseRow(
      { app_slug: "calculadora_obras", status: "active", plan_type: "mensual", expires_at: in30Days },
      NOW,
    );
    expect(lic30?.isActive).toBe(true);
    expect(lic30?.daysLeft).toBe(30);

    const in7Days = new Date(NOW + 7 * DAY_MS).toISOString();
    const trial = parseLicenseRow(
      { app_slug: "calculadora_obras", status: "trialing", plan_type: "trial", expires_at: in7Days },
      NOW,
    );
    expect(trial?.isActive).toBe(true);
    expect(trial?.daysLeft).toBe(7);
  });

  it("bloquea licencias vencidas y habilita pago único vitalicio", () => {
    const expiredAt = new Date(NOW - 1000).toISOString();
    const vencida = parseLicenseRow(
      { app_slug: "calculadora_obras", status: "active", plan_type: "mensual", expires_at: expiredAt },
      NOW,
    );
    expect(vencida?.daysLeft).toBe(0);
    expect(vencida?.isActive).toBe(false);
    expect(hasActiveLicense(vencida, NOW)).toBe(false);

    const vitalicia = parseLicenseRow(
      { app_slug: "calculadora_obras", status: "active", plan_type: "pago_unico", expires_at: null },
      NOW,
    );
    expect(vitalicia?.daysLeft).toBeNull();
    expect(vitalicia?.isActive).toBe(true);
  });
});
