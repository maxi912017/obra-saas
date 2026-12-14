const VAULT_PREFIX = "enc:v1:";
const BINARY_MAGIC = [0x41, 0x52, 0x43, 0x31] as const; // "ARC1"
const VAULT_CHECK_TOKEN = "ar-constructora-vault-v1";
const PBKDF2_ITERATIONS = 250_000;

function bytesToBase64(bytes: Uint8Array): string {
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  }
  return btoa(chunks.join(""));
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function generateSalt(): string {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return bytesToBase64(salt);
}

export async function deriveVaultKey(passphrase: string, saltBase64: string): Promise<CryptoKey> {
  const clean = passphrase.trim();
  if (clean.length < 6) {
    throw new Error("La clave privada debe tener al menos 6 caracteres.");
  }
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey("raw", enc.encode(clean), "PBKDF2", false, [
    "deriveKey",
  ]);
  const salt = base64ToBytes(saltBase64);
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
}

export async function exportVaultKeyJwk(key: CryptoKey): Promise<string> {
  const jwk = await crypto.subtle.exportKey("jwk", key);
  return JSON.stringify(jwk);
}

export async function importVaultKeyJwk(raw: string): Promise<CryptoKey> {
  const jwk = JSON.parse(raw) as JsonWebKey;
  return crypto.subtle.importKey("jwk", jwk, { name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
}

export async function encryptBytes(
  key: CryptoKey,
  plain: ArrayBuffer | Uint8Array,
): Promise<Uint8Array> {
  const bytes = plain instanceof Uint8Array ? plain : new Uint8Array(plain);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, toArrayBuffer(bytes)),
  );
  const out = new Uint8Array(BINARY_MAGIC.length + iv.length + cipher.length);
  out.set(BINARY_MAGIC, 0);
  out.set(iv, BINARY_MAGIC.length);
  out.set(cipher, BINARY_MAGIC.length + iv.length);
  return out;
}

export async function decryptBytes(
  key: CryptoKey,
  payload: ArrayBuffer | Uint8Array,
): Promise<Uint8Array> {
  const bytes = payload instanceof Uint8Array ? payload : new Uint8Array(payload);
  if (
    bytes.length < BINARY_MAGIC.length + 12 + 1 ||
    bytes[0] !== BINARY_MAGIC[0] ||
    bytes[1] !== BINARY_MAGIC[1] ||
    bytes[2] !== BINARY_MAGIC[2] ||
    bytes[3] !== BINARY_MAGIC[3]
  ) {
    throw new Error("El archivo cifrado no tiene un formato válido o la clave no corresponde.");
  }
  const iv = bytes.subarray(BINARY_MAGIC.length, BINARY_MAGIC.length + 12);
  const cipher = bytes.subarray(BINARY_MAGIC.length + 12);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(cipher),
  );
  return new Uint8Array(plain);
}

export async function encryptJson(key: CryptoKey, value: unknown): Promise<string> {
  const plain = new TextEncoder().encode(JSON.stringify(value));
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, toArrayBuffer(plain)),
  );
  const combined = new Uint8Array(iv.length + cipher.length);
  combined.set(iv, 0);
  combined.set(cipher, iv.length);
  return `${VAULT_PREFIX}${bytesToBase64(combined)}`;
}

export async function decryptJson<T>(key: CryptoKey, encoded: string): Promise<T> {
  if (!encoded.startsWith(VAULT_PREFIX)) {
    throw new Error("El registro no está cifrado en formato v1.");
  }
  const combined = base64ToBytes(encoded.slice(VAULT_PREFIX.length));
  if (combined.length < 13) {
    throw new Error("Payload cifrado incompleto.");
  }
  const iv = combined.subarray(0, 12);
  const cipher = combined.subarray(12);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(cipher),
  );
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

export async function createVaultCheck(key: CryptoKey): Promise<string> {
  return encryptJson(key, { token: VAULT_CHECK_TOKEN });
}

export async function verifyVaultCheck(key: CryptoKey, check: string): Promise<boolean> {
  try {
    const parsed = await decryptJson<{ token?: string }>(key, check);
    return parsed?.token === VAULT_CHECK_TOKEN;
  } catch {
    return false;
  }
}
