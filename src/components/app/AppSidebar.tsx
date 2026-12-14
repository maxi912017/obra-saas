import { Link, useRouterState } from "@tanstack/react-router";
import {
  HardHat,
  LayoutDashboard,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useEmpresaProfile } from "@/lib/empresa-profile";

const secciones = [
  { title: "Inicio y Agenda", url: "/", icon: LayoutDashboard },
  { title: "Obras y Cómputos", url: "/obras", icon: HardHat },
  { title: "Pagos y Caja", url: "/finanzas", icon: Wallet },
  { title: "Contactos", url: "/clientes", icon: Users },
  { title: "Configuración", url: "/configuracion", icon: Settings },
] as const;

function isSectionActive(currentPath: string, itemUrl: string): boolean {
  if (itemUrl === "/") {
    return currentPath === "/" || currentPath === "/gerencia";
  }
  if (itemUrl === "/obras") {
    return (
      currentPath.startsWith("/obras") ||
      currentPath.startsWith("/calculadora") ||
      currentPath.startsWith("/compras") ||
      currentPath.startsWith("/documentos") ||
      currentPath.startsWith("/catalogo")
    );
  }
  if (itemUrl === "/finanzas") {
    return (
      currentPath.startsWith("/finanzas") ||
      currentPath.startsWith("/personal") ||
      currentPath.startsWith("/subcontratos")
    );
  }
  return currentPath.startsWith(itemUrl);
}

export function AppSidebar() {
  const { state, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed";
  const path = useRouterState({ select: (r) => r.location.pathname });
  const empresa = useEmpresaProfile();

  const linea1 = [empresa.titular || empresa.nombreEmpresa, empresa.matricula]
    .filter(Boolean)
    .join(" · ");
  const linea2 = empresa.direccion || "ObraPro · App Web & PWA";

  return (
    <Sidebar collapsible="icon" className="print:hidden">
      <SidebarHeader className="border-b border-sidebar-border px-3 py-3">
        {collapsed ? (
          <div className="mx-auto grid h-9 w-9 place-items-center rounded-lg border border-sidebar-primary/30 bg-sidebar-accent font-sans text-xs font-extrabold text-sidebar-primary">
            OP
          </div>
        ) : (
          <img
            src="/obrapro-logo.svg?v=2"
            alt="ObraPro"
            className="h-auto w-full max-w-[220px] object-contain"
          />
        )}
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {secciones.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    asChild
                    isActive={isSectionActive(path, item.url)}
                    tooltip={item.title}
                  >
                    <Link to={item.url} onClick={() => setOpenMobile(false)}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        {!collapsed && (
          <div className="space-y-1.5 px-2 py-1.5 text-[11px] leading-tight text-sidebar-foreground/65">
            <div>
              <div className="truncate font-semibold text-sidebar-foreground/90">
                {linea1 || "ObraPro"}
              </div>
              <div className="truncate opacity-80">{linea2}</div>
            </div>
            <a
              href="https://www.impulsatunegocio.digital"
              target="_blank"
              rel="noreferrer"
              className="block truncate border-t border-sidebar-border/60 pt-1.5 text-[10px] font-medium tracking-wide text-sidebar-foreground/50 transition-colors hover:text-sidebar-primary"
            >
              by <span className="font-bold text-sidebar-primary">impulsa tu negocio.dev</span>
            </a>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
