import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const requestSchema = z.object({
  question: z.string().trim().min(2).max(900),
  appSnapshot: z.string().max(3500).optional(),
  localContext: z.string().max(2500).optional(),
  clientUsedToday: z.number().int().min(0).max(500).optional(),
});

const TRIAL_DAILY_LIMIT = 3;
const PREMIUM_DAILY_LIMIT = 40;
const SUPERUSER_EMAILS = new Set(["maxi.91.2017@gmail.com", "estudiodigital.dev@gmail.com"]);

const dailyUsageMemory = new Map<string, number>();

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

const SYSTEM_INSTRUCTION = `Sos el Asistente Técnico y Operativo integrado en ObraPro para constructores, maestros mayores de obra, arquitectos y albañiles en Argentina.
Reglas obligatorias:
1) Respondé SIEMPRE en español rioplatense claro, directo y práctico para leer desde el celular en obra (máximo 180 palabras, usando viñetas cortas cuando convenga).
2) Usá unidades comerciales reales de corralón argentino: cemento en bolsas de 50 kg, cal en bolsas de 25 o 30 kg, arena/piedra en bolsones de 500 kg o 1.000 kg (o m³), hierro en barras de 12 m, tablas de encofrado en m², clavos Punta París en bolsas de 1 kg y proporciones prácticas en baldes de albañil de 10 litros.
3) Dosajes de referencia verificados:
   - Asiento de ladrillos: 1 cemento : 1 cal : 3 arena (muro portante: 1 : 1/2 : 3).
   - Azotado o carpeta hidrófuga: 1 cemento : 3 arena + hidrófugo al 10% en el agua de amasado (1 L cada 10 L de agua).
   - Revoque grueso: 1/4 cemento : 1 cal : 3 arena gruesa.
   - Revoque fino: 1/4 cemento : 1 cal aérea : 3 arena fina zarandeada.
   - Hormigón estructural H17/H21 (vigas, columnas, encadenados, losas): 1 cemento : 3 arena gruesa : 3 piedra partida (~300 a 350 kg de cemento por m³).
   - Contrapiso sobre terreno: 1/4 cemento : 1 cal : 4 arena gruesa : 8 cascote.
4) Si el usuario consulta sobre sus vencimientos de hoy, recordatorios, pagos pendientes, empleados, jornales UOCRA o caja, respondé usando EXCLUSIVAMENTE los datos del "Resumen operativo actual del usuario". No inventes montos ni fechas.
5) Nunca menciones nombres de libros, autores ni términos técnicos internos de programación.`;

export const Route = createFileRoute("/api/ia/assistant")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authHeader = request.headers.get("authorization") ?? "";
        const token = authHeader.toLowerCase().startsWith("bearer ")
          ? authHeader.slice(7).trim()
          : "";
        if (!token) {
          return Response.json(
            { ok: false, code: "unauthorized", error: "Iniciá sesión para consultar con IA." },
            { status: 401 },
          );
        }

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return Response.json(
            { ok: false, code: "bad_request", error: "Solicitud inválida." },
            { status: 400 },
          );
        }

        const parsed = requestSchema.safeParse(rawBody);
        if (!parsed.success) {
          return Response.json(
            { ok: false, code: "bad_request", error: "Escribí o dictá una consulta válida." },
            { status: 400 },
          );
        }

        const supabaseUrl = (
          process.env["VITE_SUPABASE_URL"] ??
          process.env["SUPABASE_URL"] ??
          ""
        ).trim();
        const supabaseAnonKey = (
          process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
          process.env["SUPABASE_ANON_KEY"] ??
          ""
        ).trim();

        if (!supabaseUrl || !supabaseAnonKey) {
          return Response.json(
            { ok: false, code: "server_config", error: "Servidor de autenticación no configurado." },
            { status: 500 },
          );
        }

        const sb = createClient(supabaseUrl, supabaseAnonKey, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });

        const { data: userData, error: userErr } = await sb.auth.getUser(token);
        if (userErr || !userData?.user) {
          return Response.json(
            { ok: false, code: "unauthorized", error: "Sesión expirada. Volvé a iniciar sesión." },
            { status: 401 },
          );
        }

        const user = userData.user;
        const emailLower = (user.email ?? "").toLowerCase();
        const isSuperuser = SUPERUSER_EMAILS.has(emailLower);

        const appSlug = (process.env["VITE_APP_SLUG"] ?? "calculadora_obras").trim();
        let isPremium = isSuperuser;
        let isTrial = false;

        if (!isSuperuser) {
          const { data: lic } = await sb
            .from("user_licenses")
            .select("status, plan_type, expires_at")
            .eq("user_id", user.id)
            .eq("app_slug", appSlug)
            .maybeSingle();

          if (lic) {
            const notExpired =
              !lic.expires_at || new Date(lic.expires_at as string).getTime() > Date.now();
            const statusOk = lic.status === "active" || lic.status === "trialing";
            if (notExpired && statusOk) {
              if (lic.plan_type === "mensual" || lic.plan_type === "pago_unico") {
                isPremium = true;
              } else {
                isTrial = true;
              }
            }
          }
        }

        if (!isPremium && !isTrial) {
          return Response.json(
            {
              ok: false,
              code: "license_expired",
              error:
                "Tu período de prueba finalizó. Activá tu suscripción Premium para usar consultas con IA Gemini.",
            },
            { status: 403 },
          );
        }

        const limitToday = isPremium ? PREMIUM_DAILY_LIMIT : TRIAL_DAILY_LIMIT;
        const memKey = `${user.id}:${todayKey()}`;
        const usedInMem = dailyUsageMemory.get(memKey) ?? 0;
        const usedSoFar = Math.max(usedInMem, parsed.data.clientUsedToday ?? 0);

        if (!isSuperuser && usedSoFar >= limitToday) {
          return Response.json(
            {
              ok: false,
              code: isPremium ? "daily_limit_reached" : "trial_limit_reached",
              isPremium,
              limitToday,
              remainingToday: 0,
              error: isPremium
                ? `Alcanzaste el límite diario de ${PREMIUM_DAILY_LIMIT} consultas IA por hoy. Los cálculos, presupuestos y consultas operativas locales siguen ilimitados.`
                : `Usaste tus ${TRIAL_DAILY_LIMIT} consultas gratuitas de hoy con IA Gemini en la demo. Pasate al Plan Premium para desbloquear el cupo completo (${PREMIUM_DAILY_LIMIT}/día).`,
            },
            { status: 429 },
          );
        }

        const apiKey = (process.env["GEMINI_API_KEY"] ?? "").trim();
        if (!apiKey) {
          return Response.json(
            {
              ok: false,
              code: "missing_api_key",
              error:
                "La IA integrada está lista pero falta cargar la variable GEMINI_API_KEY en el servidor.",
            },
            { status: 503 },
          );
        }

        const promptParts = [`Consulta del usuario: "${parsed.data.question}"`];
        if (parsed.data.localContext) {
          promptParts.push(`\nCálculo/respuesta base ya calculada por la app:\n${parsed.data.localContext}`);
        }
        if (parsed.data.appSnapshot) {
          promptParts.push(`\nResumen operativo actual del usuario:\n${parsed.data.appSnapshot}`);
        }

        try {
          const ai = new GoogleGenAI({ apiKey });
          const interaction = await ai.interactions.create({
            model: "gemini-3.5-flash-lite",
            system_instruction: SYSTEM_INSTRUCTION,
            input: promptParts.join("\n"),
            store: false,
          });

          const answer = (interaction.output_text ?? "").trim();
          if (!answer) {
            return Response.json(
              {
                ok: false,
                code: "empty_response",
                error: "La IA no devolvió texto para esa consulta. Intentá reformularla.",
              },
              { status: 502 },
            );
          }

          const newUsed = usedSoFar + 1;
          dailyUsageMemory.set(memKey, newUsed);

          return Response.json({
            ok: true,
            answer,
            isPremium,
            limitToday,
            usedToday: newUsed,
            remainingToday: Math.max(0, limitToday - newUsed),
          });
        } catch (err) {
          const rawMsg = err instanceof Error ? err.message : String(err ?? "");
          const isQuota = /429|quota|resource_exhausted|rate.?limit|too many requests|exceeded/i.test(
            rawMsg,
          );
          const isOverloaded = /503|unavailable|overloaded|busy/i.test(rawMsg);

          if (isQuota) {
            return Response.json(
              {
                ok: false,
                code: "gemini_quota_exceeded",
                error:
                  "Se alcanzó momentáneamente el límite de consultas seguidas del servicio gratuito de Inteligencia Artificial (cupo por minuto o diario). Esperá un minuto y volvé a intentar. Los cálculos de materiales, presupuestos, agenda y mezclas siguen funcionando sin límite.",
              },
              { status: 429 },
            );
          }

          if (isOverloaded) {
            return Response.json(
              {
                ok: false,
                code: "gemini_busy",
                error:
                  "El servicio de Inteligencia Artificial de Google tiene mucha demanda en este instante. Probá nuevamente en unos segundos.",
              },
              { status: 503 },
            );
          }

          return Response.json(
            {
              ok: false,
              code: "ai_error",
              error:
                "No se pudo conectar con la Inteligencia Artificial en este momento. Verificá tu conexión o intentá en unos segundos.",
            },
            { status: 502 },
          );
        }
      },
    },
  },
});
