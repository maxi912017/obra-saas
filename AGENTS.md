## Project rules
- Calculator coefficients live only in src/lib/computo/data.ts, copied from the client's spreadsheet; logic in src/lib/computo/calc.ts with tests in src/test/computo.test.ts. Why: single source of truth for the spreadsheet.
- Obras, settings, empleados, pagos de personal, contactos, órdenes de compra y movimientos se persisten en caché local (`localStorage` en `src/lib/obras-store.ts`) y se sincronizan en tiempo real con Supabase (`src/lib/cloud-sync.ts`, Auth + RLS + Storage para `pdfs` y `backups`). No agregar Firebase.
- README.md is the master checklist other AIs must update ([x] done, [~] partial). Why: user requirement.
- The project is plain Vite + TanStack Start. It no longer uses Lovable: no `@lovable.dev/*` dependency, no `/__l5e/` asset URLs, no Lovable telemetry. Brand files are served from `public/`. Why: the app is maintained directly on GitHub.
