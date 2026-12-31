import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Bell, Compass, LayoutGrid, Sparkles, X } from "lucide-react";

import appCss from "../styles.css?url";
import { hydrateStore, useAppState } from "../lib/obras-store";
import { initCloudAuth, PORTAL_URL } from "../lib/cloud-sync";
import { initErrorLog, logAppError } from "../lib/error-log";
import {
  dispararNotificacionesDelDia,
  getNotificationPermission,
  initAutoNotifications,
  requestNotificationPermission,
} from "../lib/notifications";
import { isSupabaseConfigured } from "../lib/supabase";
import { AsistenteObraModal } from "@/components/app/AsistenteObraModal";
import { AuthGate, LicenseBadge, TrialBanner } from "@/components/app/AuthGate";
import { InstallAppButton } from "@/components/app/InstallAppButton";
import { MobileBottomNav } from "@/components/app/MobileBottomNav";
import { PrivacyToggle } from "@/components/app/PrivacyToggle";
import { QuickHubHeaderButton } from "@/components/app/QuickHubWidget";
import { QuickTourDialog } from "@/components/app/QuickTourDialog";
import { ReleaseNoticeAndOptIn } from "@/components/app/ReleaseNoticeAndOptIn";
import { UserMenu } from "@/components/app/UserMenu";
import { Button } from "@/components/ui/button";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app/AppSidebar";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  logAppError("render", error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "ObraPro — Gestión de obras y cómputo de materiales" },
      { name: "description", content: "Plataforma multiusuario de gestión de obras, cómputo métrico y presupuestos." },
      { name: "author", content: "ObraPro" },
      { name: "theme-color", content: "#0b1320" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "ObraPro" },
      { property: "og:title", content: "ObraPro" },
      { property: "og:description", content: "Plataforma multiusuario de gestión de obras, cómputo métrico y presupuestos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/obrapro-icon.svg?v=3", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon.png?v=3", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png?v=3" },
      { rel: "manifest", href: "/manifest.webmanifest?v=3" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { obras } = useAppState();
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">("granted");
  const [bannerCerrado, setBannerCerrado] = useState(false);

  useEffect(() => {
    initErrorLog();
    void initAutoNotifications().then((perm) => setNotifPerm(perm));
    if (!isSupabaseConfigured) {
      hydrateStore();
    }
    initCloudAuth();
  }, []);

  useEffect(() => {
    dispararNotificacionesDelDia(obras);
  }, [obras]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthGate>
        <SidebarProvider>
          <div className="flex min-h-dvh w-full max-w-full">
            <AppSidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <header className="sticky top-0 z-20 flex h-14 w-full max-w-full items-center gap-1.5 border-b bg-background/85 px-2.5 backdrop-blur sm:gap-2 sm:px-3 print:hidden">
                <SidebarTrigger className="shrink-0" />
                <div className="hidden h-5 w-px shrink-0 bg-border sm:block" />
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                  <img
                    src="/obrapro-icon.svg?v=3"
                    alt=""
                    className="h-7 w-7 shrink-0 rounded-lg shadow-sm"
                  />
                  <span className="truncate font-display text-sm font-extrabold tracking-tight sm:text-base">
                    ObraPro
                  </span>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
                  <QuickHubHeaderButton />
                  <AsistenteObraModal
                    listenGlobalEvent
                    trigger={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        data-tour="header-asistente"
                        className="h-8 gap-1 px-2 text-xs"
                        title="Abrir Asistente de Obra (Voz e IA)"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-primary" />
                        <span className="sm:hidden">IA</span>
                        <span className="hidden sm:inline">Voz e IA</span>
                      </Button>
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="hidden h-8 w-8 shrink-0 sm:inline-flex"
                    title="Ver tutorial paso a paso"
                    aria-label="Ver tutorial paso a paso"
                    onClick={() => window.dispatchEvent(new CustomEvent("app:open-tour"))}
                  >
                    <Compass className="h-4 w-4 text-primary" />
                  </Button>
                  <InstallAppButton appName="ObraPro" />
                  <Button asChild variant="ghost" size="sm" className="hidden h-8 gap-1.5 px-2 text-xs lg:inline-flex">
                    <a
                      href={`${PORTAL_URL.replace(/\/$/, "")}/mis-apps`}
                      target="_blank"
                      rel="noreferrer"
                      title="Ir a Mis Apps y Suscripciones"
                    >
                      <LayoutGrid className="h-3.5 w-3.5" /> Mis Apps
                    </a>
                  </Button>
                  <LicenseBadge />
                  <PrivacyToggle />
                  <ThemeToggle />
                  <UserMenu />
                </div>
              </header>
              <TrialBanner />
              {notifPerm === "default" && !bannerCerrado && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-accent/60 px-4 py-2 text-xs print:hidden">
                  <span className="flex items-center gap-2 font-medium">
                    <Bell className="h-3.5 w-3.5 text-primary" /> Activá las notificaciones para
                    recibir alertas de citas, vencimientos y pagos en este dispositivo.
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={async () => {
                        await requestNotificationPermission();
                        setNotifPerm(getNotificationPermission());
                      }}
                    >
                      Permitir notificaciones
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label="Cerrar aviso"
                      onClick={() => setBannerCerrado(true)}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
              <main className="min-w-0 flex-1 pb-20 md:pb-0">
                {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
                <Outlet />
              </main>
            </div>
          </div>
          <MobileBottomNav />
          <QuickTourDialog />
          <ReleaseNoticeAndOptIn />
        </SidebarProvider>
      </AuthGate>
      <Toaster richColors position="top-center" />
    </QueryClientProvider>
  );
}
