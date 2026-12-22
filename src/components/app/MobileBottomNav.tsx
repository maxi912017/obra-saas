import { Link, useRouterState } from "@tanstack/react-router";
import { Calculator, HardHat, LayoutDashboard, Menu, Sparkles } from "lucide-react";
import { AsistenteObraModal } from "@/components/app/AsistenteObraModal";
import { useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

/**
 * Barra de navegación inferior fija para uso con una mano en PWA móvil.
 */
export function MobileBottomNav() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { setOpenMobile } = useSidebar();

  const itemCls = (active: boolean) =>
    cn(
      "flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold transition-colors",
      active ? "text-primary" : "text-muted-foreground active:text-foreground",
    );

  return (
    <nav
      aria-label="Navegación principal móvil"
      className="fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden"
    >
      <Link to="/" className={itemCls(path === "/" || path === "/gerencia")}>
        <LayoutDashboard className="h-5 w-5" />
        <span>Inicio</span>
      </Link>

      <Link
        to="/obras"
        className={itemCls(
          path.startsWith("/obras") || path.startsWith("/compras") || path.startsWith("/catalogo"),
        )}
      >
        <HardHat className="h-5 w-5" />
        <span>Obras</span>
      </Link>

      <AsistenteObraModal
        trigger={
          <button
            type="button"
            className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-bold text-primary"
            aria-label="Abrir Asistente de Obra por voz"
          >
            <span className="-mt-4 grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-background">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="leading-none">Asistente</span>
          </button>
        }
      />

      <Link to="/calculadora" className={itemCls(path.startsWith("/calculadora"))}>
        <Calculator className="h-5 w-5" />
        <span>Calcular</span>
      </Link>

      <button
        type="button"
        onClick={() => setOpenMobile(true)}
        className={itemCls(
          path.startsWith("/documentos") ||
            path.startsWith("/finanzas") ||
            path.startsWith("/personal") ||
            path.startsWith("/clientes") ||
            path.startsWith("/configuracion"),
        )}
        aria-label="Abrir menú completo"
      >
        <Menu className="h-5 w-5" />
        <span>Más</span>
      </button>
    </nav>
  );
}
