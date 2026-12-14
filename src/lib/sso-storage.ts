/**
 * Adaptador de almacenamiento SSO para Supabase Auth entre subdominios
 * de `*.impulsatunegocio.digital`.
 *
 * - En `impulsatunegocio.digital` y cualquier subdominio (`www.`, `obras.`, etc.),
 *   guarda la sesión en cookies compartidas (divididas en chunks de ≤ 3000 chars
 *   para respetar el límite de 4 KB por cookie).
 * - En `localhost` o previews `*.vercel.app`, usa `localStorage` normalmente.
 */
const ROOT_DOMAIN = "impulsatunegocio.digital";
const CHUNK_SIZE = 3000;
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export const SSO_STORAGE_KEY = "impulsa_hub_auth";

function getCookieDomain(): string | null {
  if (typeof window === "undefined") return null;
  const host = window.location.hostname.toLowerCase();
  if (host === ROOT_DOMAIN || host.endsWith(`.${ROOT_DOMAIN}`)) {
    return `.${ROOT_DOMAIN}`;
  }
  return null;
}

function readCookieMap(): Map<string, string> {
  const map = new Map<string, string>();
  if (typeof document === "undefined" || !document.cookie) return map;
  for (const part of document.cookie.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (name) map.set(name, val);
  }
  return map;
}

function writeCookie(name: string, value: string, domain: string, maxAge: number) {
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${value}; Domain=${domain}; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function clearChunks(baseKey: string, domain: string, fromIndex = 0) {
  const cookies = readCookieMap();
  for (const name of cookies.keys()) {
    if (name === baseKey) {
      writeCookie(name, "", domain, 0);
      continue;
    }
    if (name.startsWith(`${baseKey}.`)) {
      const suffix = Number(name.slice(baseKey.length + 1));
      if (Number.isInteger(suffix) && suffix >= fromIndex) {
        writeCookie(name, "", domain, 0);
      }
    }
  }
}

export const ssoCookieStorage = {
  getItem(key: string): string | null {
    const domain = getCookieDomain();
    if (!domain) {
      try {
        return typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
      } catch {
        return null;
      }
    }
    const cookies = readCookieMap();
    const direct = cookies.get(key);
    if (direct !== undefined) {
      try {
        return decodeURIComponent(direct);
      } catch {
        return direct;
      }
    }
    const parts: string[] = [];
    for (let i = 0; ; i++) {
      const chunk = cookies.get(`${key}.${i}`);
      if (chunk === undefined) break;
      parts.push(chunk);
    }
    if (parts.length === 0) return null;
    try {
      return decodeURIComponent(parts.join(""));
    } catch {
      return null;
    }
  },

  setItem(key: string, value: string): void {
    const domain = getCookieDomain();
    if (!domain) {
      try {
        if (typeof window !== "undefined") window.localStorage.setItem(key, value);
      } catch {
        /* ignorar */
      }
      return;
    }
    const encoded = encodeURIComponent(value);
    const chunks: string[] = [];
    for (let i = 0; i < encoded.length; i += CHUNK_SIZE) {
      chunks.push(encoded.slice(i, i + CHUNK_SIZE));
    }
    if (chunks.length === 0) {
      clearChunks(key, domain, 0);
      return;
    }
    clearChunks(key, domain, chunks.length);
    writeCookie(key, "", domain, 0);
    chunks.forEach((chunk, index) => {
      writeCookie(`${key}.${index}`, chunk, domain, MAX_AGE_SECONDS);
    });
  },

  removeItem(key: string): void {
    const domain = getCookieDomain();
    if (!domain) {
      try {
        if (typeof window !== "undefined") window.localStorage.removeItem(key);
      } catch {
        /* ignorar */
      }
      return;
    }
    clearChunks(key, domain, 0);
  },
};
