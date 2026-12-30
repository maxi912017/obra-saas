import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  Cloud,
  CloudAlert,
  CloudCheck,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  APP_SLUG,
  isAllowedProfile,
  isDeveloperSuperuser,
  lockVault,
  PORTAL_URL,
  refreshProfile,
  resetPasswordCloud,
  setupVaultPassphrase,
  signInWithEmailCloud,
  signInWithGoogleCloud,
  signOutCloud,
  signUpWithEmailCloud,
  syncFromCloud,
  unlockVaultPassphrase,
  useCloudStatus,
} from "@/lib/cloud-sync";
import { cn } from "@/lib/utils";
import { formatArsPrice, useLiveAppPricing } from "@/lib/live-pricing";
import { getSupabaseClient } from "@/lib/supabase";
import { ErrorLogButton } from "./ErrorLogButton";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.5l3.2 2.3C7.7 7.7 9.7 6.3 12 6.3c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 5z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.6 0 4.8-.9 6.4-2.3l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.5 3.1 4.9 5.4 8.8 5.4z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.3c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.3-1 2.4-2.1 3.1l3 2.5c1.8-1.6 2.8-4.1 2.8-7.9z"
      />
    </svg>
  );
}

function MercadoPagoHandshakeIcon({ className = "h-4 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 26"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <ellipse cx="20" cy="13" rx="18.2" ry="11.2" stroke="currentColor" strokeWidth="2.1" />
      <path
        d="M4.2 10.6L11.6 13.8L16.4 9.8C18.2 8.3 20.8 8.3 22.6 9.8L27.4 13.8L35.8 10.6"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.6 13.8L17.4 18.4C18.3 19.1 19.6 19 20.4 18.2L21.3 17.3M16.5 15.2L19.6 17.6M20.2 13.4L23.7 16.3C24.5 17 25.7 16.9 26.4 16.1L27.4 13.8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const portalRenewUrl = `${PORTAL_URL.replace(/\/$/, "")}/mis-apps?app=${encodeURIComponent(APP_SLUG)}&renew=1`;

export function AuthGate({ children }: { children: ReactNode }) {
  const cloud = useCloudStatus();
  const pricing = useLiveAppPricing();
  const [enviando, setEnviando] = useState(false);
  const [modoAuth, setModoAuth] = useState<"login" | "registro">("login");
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [clave, setClave] = useState("");
  const [confirmarClave, setConfirmarClave] = useState("");
  const [recordar, setRecordar] = useState(true);

  if (!cloud.configured) {
    return <>{children}</>;
  }

  if (cloud.loadingAuth) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#0b1320] p-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <img
            src="/obrapro-icon.svg?v=3"
            alt="ObraPro"
            className="h-24 w-24 rounded-3xl shadow-[0_18px_44px_rgba(37,99,235,0.35)]"
          />
          <span className="font-display text-3xl font-extrabold tracking-tight text-white">
            ObraPro
          </span>
          <div className="flex items-center gap-2 text-sm text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin text-sky-400" /> Conectando con la nube…
          </div>
        </div>
      </div>
    );
  }

  if (!cloud.session) {
    const ingresarConGoogle = async () => {
      setEnviando(true);
      try {
        await signInWithGoogleCloud();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "No se pudo iniciar sesión con Google.");
        setEnviando(false);
      }
    };

    const onEmailSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!email.trim() || password.length < 6) {
        toast.error("Ingresá un correo válido y contraseña de al menos 6 caracteres.");
        return;
      }
      setEnviando(true);
      try {
        if (modoAuth === "registro") {
          const data = await signUpWithEmailCloud(email, password, nombre || email.split("@")[0] || "Usuario");
          if (!data.session) {
            toast.success(
              `Cuenta creada. Revisá tu correo para confirmar el acceso y entrar con ${pricing.trialDays} días de prueba.`,
            );
          } else {
            toast.success(`Cuenta creada con ${pricing.trialDays} días de prueba gratis.`);
          }
        } else {
          await signInWithEmailCloud(email, password);
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "No se pudo iniciar sesión.");
      } finally {
        setEnviando(false);
      }
    };

    const onOlvido = async () => {
      if (!email.trim()) {
        toast.error("Escribí tu correo arriba para enviarte el enlace de recuperación.");
        return;
      }
      setEnviando(true);
      try {
        await resetPasswordCloud(email);
        toast.success("Te enviamos un correo para restablecer tu contraseña.");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "No se pudo enviar el correo de recuperación.");
      } finally {
        setEnviando(false);
      }
    };

    return (
      <div className="relative grid min-h-screen place-items-center bg-background p-4">
        <div className="absolute right-4 top-4">
          <ErrorLogButton />
        </div>
        <div className="w-full max-w-md space-y-5 rounded-2xl border bg-card p-6 shadow-card sm:p-8">
          <div className="space-y-2 text-center">
            <img
              src="/obrapro-icon.svg?v=3"
              alt="ObraPro"
              className="mx-auto h-16 w-16 rounded-2xl shadow-[0_12px_30px_rgba(37,99,235,0.32)]"
            />
            <h1 className="font-display text-2xl font-extrabold tracking-tight">ObraPro</h1>
            <p className="text-xs text-muted-foreground">
              Creá tu cuenta gratis con {pricing.trialDays} días de prueba o ingresá con tu
              suscripción activa. Tus obras y finanzas quedan cifradas y aisladas por cuenta.
            </p>
          </div>

          {cloud.lastError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              {cloud.lastError}
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            className="h-11 w-full gap-2.5 text-sm font-semibold"
            disabled={enviando}
            onClick={() => void ingresarConGoogle()}
          >
            {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
            Continuar con Google
          </Button>

          <div className="relative flex items-center py-1 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" />
            <span className="px-3">o con tu correo</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <div className="grid grid-cols-2 rounded-lg border bg-muted/50 p-1 text-xs">
            <button
              type="button"
              onClick={() => setModoAuth("login")}
              className={cn(
                "rounded-md py-1.5 font-medium transition-colors",
                modoAuth === "login" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => setModoAuth("registro")}
              className={cn(
                "rounded-md py-1.5 font-medium transition-colors",
                modoAuth === "registro" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              Crear cuenta
            </button>
          </div>

          <form onSubmit={onEmailSubmit} className="space-y-3">
            {modoAuth === "registro" && (
              <div className="grid gap-1.5">
                <Label htmlFor="auth-nombre">Nombre o empresa</Label>
                <Input
                  id="auth-nombre"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Constructora Sur"
                  required
                />
              </div>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor="auth-email">Correo electrónico</Label>
              <Input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="auth-pass">Contraseña (mín. 6 caracteres)</Label>
              <Input
                id="auth-pass"
                type="password"
                autoComplete={modoAuth === "registro" ? "new-password" : "current-password"}
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="h-11 w-full" disabled={enviando}>
              {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
              {modoAuth === "registro" ? "Crear cuenta y activar 7 días gratis" : "Ingresar"}
            </Button>
          </form>

          {modoAuth === "login" && (
            <div className="text-center">
              <button
                type="button"
                className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                disabled={enviando}
                onClick={() => void onOlvido()}
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const isDevSuper =
    isDeveloperSuperuser(cloud.profile) || isDeveloperSuperuser(cloud.user?.email ?? null);

  if (!isAllowedProfile(cloud.profile) && !isDevSuper) {
    return (
      <div className="relative grid min-h-screen place-items-center bg-background p-4">
        <div className="absolute right-4 top-4">
          <ErrorLogButton />
        </div>
        <div className="w-full max-w-md space-y-4 rounded-2xl border bg-card p-6 text-center shadow-card">
          <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
          <h1 className="font-display text-xl font-bold">Cuenta suspendida</h1>
          <p className="text-sm text-muted-foreground">
            La cuenta <b>{cloud.user?.email}</b> se encuentra bloqueada temporalmente. Contactá a
            soporte o verificá tu perfil.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Button variant="outline" onClick={() => void refreshProfile()}>
              <RefreshCw className="h-4 w-4" /> Reintentar
            </Button>
            <Button variant="default" onClick={() => void signOutCloud()}>
              <LogOut className="h-4 w-4" /> Cambiar cuenta
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!cloud.license?.isActive && !isDevSuper) {
    const vencio = Boolean(cloud.license && (cloud.license.status === "expired" || cloud.license.daysLeft === 0));
    const puedeActivarTrial = !cloud.license && pricing.trialDays > 0;

    const onActivarTrial = async () => {
      const sb = getSupabaseClient();
      if (!sb) return;
      setEnviando(true);
      try {
        const { data, error } = await sb.rpc("activate_app_trial", { p_app_slug: APP_SLUG });
        if (error) throw error;
        const res = data as { ok?: boolean; trial_days?: number; reason?: string };
        if (!res.ok) {
          toast.error(
            res.reason === "already_used"
              ? "Ya utilizaste tu prueba gratuita de ObraPro."
              : "No se pudo activar la prueba gratuita.",
          );
          return;
        }
        toast.success(`¡Prueba gratis activada por ${res.trial_days ?? pricing.trialDays} días!`);
        await refreshProfile();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al activar la prueba.");
      } finally {
        setEnviando(false);
      }
    };

    return (
      <div className="relative grid min-h-screen place-items-center bg-background p-4">
        <div className="absolute right-4 top-4">
          <ErrorLogButton />
        </div>
        <div className="w-full max-w-md space-y-4 rounded-2xl border bg-card p-6 text-center shadow-card sm:p-8">
          <CalendarClock className="mx-auto h-10 w-10 text-primary" />
          <h1 className="font-display text-xl font-bold">
            {vencio
              ? "Tu suscripción venció"
              : puedeActivarTrial
                ? `Probá ObraPro ${pricing.trialDays} días gratis`
                : "Activá tu suscripción mensual"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Cuenta: <b>{cloud.profile?.email}</b>.{" "}
            {vencio
              ? "Tus datos y obras siguen guardados y cifrados en la nube. Renová desde el portal para seguir trabajando."
              : puedeActivarTrial
                ? "Tu reloj de prueba todavía no empezó. Activalo recién ahora si querés probar ObraPro sin tarjeta."
                : "No encontramos una licencia activa para esta app. Adquirí tu pase en el portal para habilitar el acceso."}
          </p>
          <div className="flex flex-col gap-2 pt-2">
            {puedeActivarTrial && (
              <Button className="h-11 w-full" disabled={enviando} onClick={() => void onActivarTrial()}>
                {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
                Activar prueba gratis ({pricing.trialDays} días)
              </Button>
            )}
            <a
              href={portalRenewUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#7dd3fc]/45 bg-gradient-to-r from-[#00B1EA] via-[#009EE3] to-[#007EB5] px-4 text-sm font-extrabold text-white shadow-[0_8px_24px_rgba(0,158,227,0.32)] transition hover:-translate-y-0.5 hover:brightness-110"
            >
              <span className="inline-flex h-7 items-center justify-center rounded-md bg-[#003857]/40 px-1.5 ring-1 ring-white/25">
                <MercadoPagoHandshakeIcon className="h-4 w-6 text-white" />
              </span>
              <span>Ver planes y pagar con Mercado Pago</span>
            </a>
            <Button variant="outline" className="h-10 w-full" onClick={() => void refreshProfile()}>
              <RefreshCw className="h-4 w-4" /> Ya pagué · Verificar licencia
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void signOutCloud()}>
              <LogOut className="h-4 w-4" /> Cerrar sesión
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (cloud.vaultStatus === "needs_setup" || cloud.vaultStatus === "locked") {
    const esNuevo = cloud.vaultStatus === "needs_setup";

    const onVaultSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (clave.trim().length < 6) {
        toast.error("La clave privada debe tener al menos 6 caracteres.");
        return;
      }
      if (esNuevo && clave !== confirmarClave) {
        toast.error("Las claves no coinciden.");
        return;
      }
      setEnviando(true);
      try {
        if (esNuevo) {
          await setupVaultPassphrase(clave, recordar);
          toast.success("Bóveda cifrada creada y activada.");
        } else {
          await unlockVaultPassphrase(clave, recordar);
          toast.success("Datos descifrados correctamente.");
        }
        setClave("");
        setConfirmarClave("");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "No se pudo abrir la bóveda.");
      } finally {
        setEnviando(false);
      }
    };

    return (
      <div className="relative grid min-h-screen place-items-center bg-background p-4">
        <div className="absolute right-4 top-4">
          <ErrorLogButton />
        </div>
        <div className="w-full max-w-md space-y-5 rounded-2xl border bg-card p-6 shadow-card sm:p-8">
          <div className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              {esNuevo ? <ShieldCheck className="h-6 w-6" /> : <KeyRound className="h-6 w-6" />}
            </div>
            <h1 className="font-display text-xl font-bold">
              {esNuevo ? "Creá tu clave privada de cifrado" : "Desbloquear bóveda privada"}
            </h1>
            <p className="text-xs text-muted-foreground">
              Sesión: <b>{cloud.profile?.email}</b>
            </p>
            <p className="text-xs text-muted-foreground">
              {esNuevo
                ? "Tus obras, pagos, proveedores, fotos, notas y finanzas se cifran en este dispositivo antes de subirse a la nube."
                : "Ingresá tu clave privada para descifrar tus datos y archivos en este dispositivo."}
            </p>
          </div>

          <form onSubmit={onVaultSubmit} className="space-y-4">
            <div className="grid gap-1.5">
              <Label htmlFor="vault-pass">Clave privada (mínimo 6 caracteres)</Label>
              <Input
                id="vault-pass"
                type="password"
                autoComplete={esNuevo ? "new-password" : "current-password"}
                minLength={6}
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                required
              />
            </div>

            {esNuevo && (
              <div className="grid gap-1.5">
                <Label htmlFor="vault-pass-confirm">Repetir clave privada</Label>
                <Input
                  id="vault-pass-confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  value={confirmarClave}
                  onChange={(e) => setConfirmarClave(e.target.value)}
                  required
                />
              </div>
            )}

            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <Checkbox checked={recordar} onCheckedChange={(v) => setRecordar(v === true)} />
              Recordar clave cifrada en este dispositivo
            </label>

            <Button type="submit" className="w-full" disabled={enviando}>
              {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
              {esNuevo ? "Activar cifrado y entrar" : "Desbloquear y entrar"}
            </Button>
          </form>

          <div className="flex justify-center pt-1">
            <Button variant="ghost" size="sm" onClick={() => void signOutCloud()}>
              <LogOut className="h-4 w-4" /> Cerrar sesión
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function LicenseBadge() {
  const cloud = useCloudStatus();
  const isDevSuper =
    isDeveloperSuperuser(cloud.profile) || isDeveloperSuperuser(cloud.user?.email ?? null);
  const lic = cloud.license;
  if (!cloud.configured || !cloud.session) return null;

  if (isDevSuper) {
    return (
      <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-sky-500/35 bg-sky-500/10 px-2.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden sm:inline">Desarrollador · Superusuario</span>
        <span className="sm:hidden">Dev</span>
      </span>
    );
  }

  if (!lic) return null;

  if (lic.planType === "pago_unico" && lic.expiresAt === null) {
    return (
      <span className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-emerald-500/10 px-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
        Acceso vitalicio
      </span>
    );
  }

  const days = lic.daysLeft ?? 0;
  const esTrial = lic.planType === "trial";
  const alerta = esTrial || days <= 5;
  const texto = esTrial
    ? `Prueba · ${days} ${days === 1 ? "día" : "días"}`
    : `Suscripción · ${days} ${days === 1 ? "día" : "días"}`;

  return (
    <div
      className={cn(
        alerta ? "hidden md:inline-flex" : "inline-flex",
        "h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-medium sm:gap-2 sm:px-2.5",
        alerta
          ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
          : "bg-card text-muted-foreground",
      )}
    >
      <CalendarClock className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden whitespace-nowrap sm:inline">{texto}</span>
      {!alerta && <span className="whitespace-nowrap sm:hidden">{days}d</span>}
      {alerta && (
        <a
          href={portalRenewUrl}
          target="_blank"
          rel="noreferrer"
          className="font-semibold underline underline-offset-2 hover:opacity-80"
        >
          {esTrial ? "Planes" : "Renovar"}
        </a>
      )}
    </div>
  );
}

export function TrialBanner() {
  const cloud = useCloudStatus();
  const pricing = useLiveAppPricing();
  const isDevSuper =
    isDeveloperSuperuser(cloud.profile) || isDeveloperSuperuser(cloud.user?.email ?? null);
  const lic = cloud.license;
  if (!cloud.configured || !cloud.session || !lic || isDevSuper) return null;
  if (lic.planType === "pago_unico" && lic.expiresAt === null) return null;

  const days = lic.daysLeft ?? 0;
  const esTrial = lic.planType === "trial";
  if (!esTrial && days > 5) return null;

  const p0 = pricing.plans[0];
  const p1 = pricing.plans[1];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-950 dark:text-amber-100 print:hidden">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <CalendarClock className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300" />
        <span className="font-semibold">
          {esTrial
            ? `Estás en tu demo gratuita: te ${days === 1 ? "queda 1 día" : `quedan ${days} días`}.`
            : `Tu suscripción vence en ${days} ${days === 1 ? "día" : "días"}.`}
        </span>
        {p0 && (
          <span className="text-amber-900/80 dark:text-amber-200/80">
            {p0.label} <b>{formatArsPrice(p0.priceArs)}</b> ({p0.days} días)
            {p1 ? (
              <>
                {" "}
                · {p1.label} <b>{formatArsPrice(p1.priceArs)}</b> ({p1.days} días)
              </>
            ) : null}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <a
          href={portalRenewUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#7dd3fc]/45 bg-gradient-to-r from-[#00B1EA] via-[#009EE3] to-[#007EB5] px-3 text-xs font-extrabold text-white shadow-[0_6px_18px_rgba(0,158,227,0.32)] transition hover:brightness-110"
        >
          <MercadoPagoHandshakeIcon className="h-3.5 w-5 text-white" />
          <span>Pagar con Mercado Pago</span>
        </a>
      </div>
    </div>
  );
}

export function CloudStatusBar({ hideLicense = false }: { hideLicense?: boolean }) {
  const cloud = useCloudStatus();
  if (!cloud.configured || !cloud.session) return null;

  const icon =
    cloud.syncStatus === "syncing" ? (
      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
    ) : cloud.syncStatus === "error" ? (
      <CloudAlert className="h-3.5 w-3.5 text-destructive" />
    ) : cloud.syncStatus === "synced" ? (
      <CloudCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
    ) : (
      <Cloud className="h-3.5 w-3.5 text-muted-foreground" />
    );

  const label =
    cloud.syncStatus === "syncing"
      ? "Cifrando…"
      : cloud.syncStatus === "error"
        ? "Error nube"
        : cloud.syncStatus === "synced"
          ? "Cifrado al día"
          : "Conectado";

  return (
    <div className="flex items-center gap-1">
      {!hideLicense && <LicenseBadge />}
      <button
        type="button"
        onClick={() => void syncFromCloud()}
        title={
          cloud.lastError
            ? `Error: ${cloud.lastError}. Clic para reintentar.`
            : "Sincronizar ahora con Supabase (cifrado E2E)"
        }
        className="inline-flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        {icon}
        <span className="hidden sm:inline">{label}</span>
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        title="Bloquear bóveda privada"
        onClick={() => {
          lockVault();
          toast.success("Bóveda bloqueada.");
        }}
      >
        <Lock className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        title={`Cerrar sesión (${cloud.user?.email ?? ""})`}
        onClick={() => void signOutCloud()}
      >
        <LogOut className="h-4 w-4" />
      </Button>
    </div>
  );
}
