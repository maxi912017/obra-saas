import { describe, expect, it } from "vitest";

import {
  createVaultCheck,
  decryptBytes,
  decryptJson,
  deriveVaultKey,
  encryptBytes,
  encryptJson,
  generateSalt,
  verifyVaultCheck,
} from "@/lib/crypto-vault";
import { buildWhatsAppErrorUrl, clearErrorLog, getErrorLog, logAppError } from "@/lib/error-log";
import { blankObra, setStoreOwner, snapshot, upsertObra } from "@/lib/obras-store";

describe("bóveda criptográfica AES-256-GCM", () => {
  it("cifra y descifra objetos sensibles y rechaza una clave distinta", async () => {
    const salt = generateSalt();
    const keyCorrecta = await deriveVaultKey("clave-alexis-2026", salt);
    const keyAjena = await deriveVaultKey("clave-maxi-otro", salt);

    const secreto = { monto: 1_500_000, contra: "Corralón Pico", pagado: true };
    const cifrado = await encryptJson(keyCorrecta, secreto);

    expect(cifrado.startsWith("enc:v1:")).toBe(true);
    expect(cifrado).not.toContain("Corralón Pico");
    expect(cifrado).not.toContain("1500000");

    expect(await decryptJson<typeof secreto>(keyCorrecta, cifrado)).toEqual(secreto);
    await expect(decryptJson(keyAjena, cifrado)).rejects.toThrow();

    const check = await createVaultCheck(keyCorrecta);
    expect(await verifyVaultCheck(keyCorrecta, check)).toBe(true);
    expect(await verifyVaultCheck(keyAjena, check)).toBe(false);
  });

  it("cifra y descifra archivos binarios (fotos y PDFs)", async () => {
    const key = await deriveVaultKey("clave-archivos-123", generateSalt());
    const original = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const cifrado = await encryptBytes(key, original);

    expect(String.fromCharCode(...cifrado.subarray(0, 4))).toBe("ARC1");
    expect(Array.from(cifrado)).not.toEqual(Array.from(original));
    expect(Array.from(await decryptBytes(key, cifrado))).toEqual(Array.from(original));
  });
});

describe("aislamiento de datos locales por usuario", () => {
  it("separa completamente los datos entre aruiz y maxi", () => {
    setStoreOwner("uid-aruiz");
    upsertObra(blankObra({ id: "obra-alexis", nombre: "Casa Alexis" }));
    expect(snapshot().obras.map((o) => o.nombre)).toEqual(["Casa Alexis"]);

    setStoreOwner("uid-maxi");
    expect(snapshot().obras).toEqual([]);
    upsertObra(blankObra({ id: "obra-maxi", nombre: "Prueba Maxi" }));
    expect(snapshot().obras.map((o) => o.nombre)).toEqual(["Prueba Maxi"]);

    setStoreOwner("uid-aruiz");
    expect(snapshot().obras.map((o) => o.nombre)).toEqual(["Casa Alexis"]);

    setStoreOwner(null);
    expect(snapshot().obras).toEqual([]);
  });
});

describe("registro automático de errores y WhatsApp", () => {
  it("registra errores y arma el enlace a +54 9 2664 404901", () => {
    clearErrorLog();
    logAppError("nube", new Error("Falló la subida de foto"));
    expect(getErrorLog()).toHaveLength(1);

    const url = buildWhatsAppErrorUrl({
      userEmail: "aruiz.estudioarl@gmail.com",
      notaUsuario: "Probando carga de obra",
    });

    expect(url.startsWith("https://wa.me/5492664404901?text=")).toBe(true);
    const decoded = decodeURIComponent(url.split("?text=")[1] ?? "");
    expect(decoded).toContain("aruiz.estudioarl@gmail.com");
    expect(decoded).toContain("Falló la subida de foto");
    expect(decoded).toContain("Probando carga de obra");
  });
});
