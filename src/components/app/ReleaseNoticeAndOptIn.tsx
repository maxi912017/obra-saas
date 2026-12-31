import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BellRing, CheckCircle2, Mail, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PORTAL_URL, useCloudStatus } from "@/lib/cloud-sync";

export const APP_RELEASE_VERSION = "2026.12.31";
const APP_DISPLAY_NAME = "ObraPro";
const APP_SLUG_ID = "calculadora_obras";
export const RELEASE_SEEN_PREFIX = `obrapro:release_seen:${APP_RELEASE_VERSION}:`;
const NEWSLETTER_DONE_PREFIX = "obrapro:newsletter_prompt_done:v1:";

const RELEASE_HIGHLIGHTS = [
  {
    titulo: "Selector rápido “¿Qué querés hacer ahora?”",
    detalle:
      "En Inicio y en la barra superior (celular, PWA y PC) elegís en 1 toque si querés anotar algo en obra, calcular rápido, hacer un cómputo completo o armar un presupuesto.",
  },
  {
    titulo: "Nuevo módulo separado de Presupuestos ($)",
    detalle:
      "Con plantillas editables (Vivienda 80/120 m², Baño, Cocina, Quincho), referencia orientativa por m² y escalas UOCRA por zona.",
  },
  {
    titulo: "Cómputo automático de materiales",
    detalle:
      "Al armar un presupuesto se calculan los materiales en segundo plano y te avisamos para descargarlos solo si querés (WhatsApp rápido o PDF completo).",
  },
  {
    titulo: "Tutoriales ampliados en todos los módulos",
    detalle:
      "El botón de guía paso a paso con flechas de colores ahora explica Presupuestos, Calculadora, Obras, Documentos, Pagos, Contactos y Configuración.",
  },
];

export function ReleaseNoticeAndOptIn() {
  const cloud = useCloudStatus();
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [optInOpen, setOptInOpen] = useState(false);
  const [wantsUpdates, setWantsUpdates] = useState(true);
  const [wantsPromos, setWantsPromos] = useState(true);
  const [savingOptIn, setSavingOptIn] = useState(false);

  const authReady =
    !cloud.configured ||
    (!cloud.loadingAuth &&
      Boolean(cloud.session) &&
      cloud.vaultStatus !== "needs_setup" &&
      cloud.vaultStatus !== "locked");

  const userId = cloud.user?.id ?? "local";
  const releaseKey = `${RELEASE_SEEN_PREFIX}${userId}`;
  const newsletterKey = `${NEWSLETTER_DONE_PREFIX}${userId}`;

  useEffect(() => {
    if (typeof window === "undefined" || !authReady) return;

    const timer = window.setTimeout(() => {
      try {
        const seenRelease = Boolean(window.localStorage.getItem(releaseKey));
        if (!seenRelease) {
          setReleaseOpen(true);
          return;
        }
      } catch {
        /* ignorar */
      }

      if (cloud.session?.access_token) {
        try {
          if (window.localStorage.getItem(newsletterKey)) return;
        } catch {
          /* ignorar */
        }
        const portalBase = PORTAL_URL.replace(/\/$/, "");
        void fetch(`${portalBase}/api/newsletter/subscribe`, {
          headers: { Authorization: `Bearer ${cloud.session.access_token}` },
        })
          .then((r) => r.json())
          .then((data: { ok?: boolean; answered?: boolean }) => {
            if (data?.ok && data.answered) {
              try {
                window.localStorage.setItem(newsletterKey, "1");
              } catch {
                /* ignorar */
              }
            } else {
              setOptInOpen(true);
            }
          })
          .catch(() => {});
      }
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [authReady, releaseKey, newsletterKey, cloud.session?.access_token]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOpenUpdates = () => setReleaseOpen(true);
    window.addEventListener("app:open-release-notes", onOpenUpdates);
    return () => window.removeEventListener("app:open-release-notes", onOpenUpdates);
  }, []);

  const cerrarAvisoActualizacion = () => {
    setReleaseOpen(false);
    try {
      window.localStorage.setItem(releaseKey, "1");
    } catch {
      /* ignorar */
    }
    if (cloud.session?.access_token) {
      try {
        if (!window.localStorage.getItem(newsletterKey)) {
          window.setTimeout(() => setOptInOpen(true), 350);
        }
      } catch {
        /* ignorar */
      }
    }
  };

  const guardarOptIn = async (accept: boolean) => {
    if (!cloud.session?.access_token) {
      setOptInOpen(false);
      return;
    }
    setSavingOptIn(true);
    try {
      const portalBase = PORTAL_URL.replace(/\/$/, "");
      const res = await fetch(`${portalBase}/api/newsletter/subscribe`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cloud.session.access_token}`,
        },
        body: JSON.stringify({
          appSlug: APP_SLUG_ID,
          wantsUpdates: accept ? wantsUpdates : false,
          wantsPromos: accept ? wantsPromos : false,
          source: "in_app_prompt",
        }),
      });
      if (res.ok) {
        try {
          window.localStorage.setItem(newsletterKey, "1");
        } catch {
          /* ignorar */
        }
        setOptInOpen(false);
        if (accept && (wantsUpdates || wantsPromos)) {
          toast.success("¡Suscripto! Te avisaremos por mail cuando haya nuevas funciones o descuentos.");
        }
      }
    } catch {
      setOptInOpen(false);
    } finally {
      setSavingOptIn(false);
    }
  };

  return (
    <>
      <Dialog
        open={releaseOpen}
        onOpenChange={(open) => {
          if (!open) cerrarAvisoActualizacion();
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <div className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-bold text-primary">
              <Sparkles className="h-3.5 w-3.5" /> Actualización {APP_RELEASE_VERSION}
            </div>
            <DialogTitle className="text-lg sm:text-xl">
              ¡Novedades en {APP_DISPLAY_NAME}!
            </DialogTitle>
            <DialogDescription className="text-xs">
              Sumamos mejoras para trabajar más rápido desde la obra, en celular, PWA o PC:
            </DialogDescription>
          </DialogHeader>

          <ul className="space-y-2.5 py-1">
            {RELEASE_HIGHLIGHTS.map((item) => (
              <li
                key={item.titulo}
                className="flex items-start gap-2.5 rounded-xl border bg-muted/35 p-3 text-xs"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div>
                  <p className="font-bold text-foreground">{item.titulo}</p>
                  <p className="mt-0.5 leading-relaxed text-muted-foreground">{item.detalle}</p>
                </div>
              </li>
            ))}
          </ul>

          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                cerrarAvisoActualizacion();
                window.setTimeout(() => {
                  window.dispatchEvent(new CustomEvent("app:open-tour"));
                }, 260);
              }}
            >
              Ver tutorial de esta pantalla
            </Button>
            <Button type="button" size="sm" onClick={cerrarAvisoActualizacion}>
              Entendido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={optInOpen}
        onOpenChange={(open) => {
          if (!open) void guardarOptIn(false);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              <BellRing className="h-3.5 w-3.5" /> Avisos por correo
            </div>
            <DialogTitle className="text-lg">
              ¿Querés enterarte por mail de nuevas versiones y descuentos?
            </DialogTitle>
            <DialogDescription className="text-xs">
              Elegí qué querés recibir en <b>{cloud.user?.email}</b>. Podés cambiarlo cuando quieras.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-1 text-sm">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border bg-muted/30 p-3">
              <Checkbox
                checked={wantsUpdates}
                onCheckedChange={(v) => setWantsUpdates(v === true)}
                className="mt-0.5"
              />
              <span className="text-xs">
                <strong className="block text-foreground">
                  Avisos de nuevas versiones y funciones
                </strong>
                <span className="text-muted-foreground">
                  Te mandamos un resumen corto cada vez que agregamos mejoras en {APP_DISPLAY_NAME}.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border bg-muted/30 p-3">
              <Checkbox
                checked={wantsPromos}
                onCheckedChange={(v) => setWantsPromos(v === true)}
                className="mt-0.5"
              />
              <span className="text-xs">
                <strong className="block text-foreground">
                  Promociones y descuentos exclusivos
                </strong>
                <span className="text-muted-foreground">
                  Packs con ahorro y lanzamientos de nuevas apps de Impulsa Tu Negocio.
                </span>
              </span>
            </label>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={savingOptIn}
              onClick={() => void guardarOptIn(false)}
            >
              Ahora no
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={savingOptIn || (!wantsUpdates && !wantsPromos)}
              onClick={() => void guardarOptIn(true)}
            >
              <Mail className="h-4 w-4" />
              {savingOptIn ? "Guardando…" : "Sí, avisarme por mail"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
