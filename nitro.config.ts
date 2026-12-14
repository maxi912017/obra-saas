import { defineNitroConfig } from "nitro/config";

// Vercel no sabe servir el dist/ de Vite: necesita el Build Output API
// (.vercel/output), y eso lo produce Nitro. El srcDir apunta a dist/client para
// que el handler tome el index.html y los assets que ya compiló Vite.
export default defineNitroConfig({
  preset: "vercel",
  compatibilityDate: "2026-11-28",
  entry: "dist/server/server.js",
  publicAssets: [{ dir: "dist/client", baseURL: "/" }],
  // Los assets de Vite llevan hash en el nombre: se pueden cachear un año. El HTML no:
  // si queda cacheado, el navegador sirve los chunks del deploy anterior y los arreglos
  // no se ven (en el móvil, sobre todo). maxAge en publicAssets no emite regla para
  // Vercel; hay que declarar el header acá.
  routeRules: {
    "/assets/**": { headers: { "cache-control": "public, max-age=31536000, immutable" } },
    "/**": { headers: { "cache-control": "no-cache" } },
  },
});
