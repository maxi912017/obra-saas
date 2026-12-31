import { Link, useRouterState } from "@tanstack/react-router";
import {
  Calculator,
  FileSpreadsheet,
  FolderOpen,
  HardHat,
  LayoutDashboard,
  Mail,
  MessageCircle,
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
import { DESCRIPCIONES_SIDEBAR } from "@/lib/ayuda-contenido";
import { useEmpresaProfile } from "@/lib/empresa-profile";
import { ErrorLogButton } from "./ErrorLogButton";

const secciones = [
  { title: "Inicio y Agenda", url: "/", icon: LayoutDashboard },
  { title: "Obras y Cómputos", url: "/obras", icon: HardHat },
  { title: "Calculadora de materiales", url: "/calculadora", icon: Calculator, tour: "nav-calculadora" },
  { title: "Presupuestos ($)", url: "/presupuestos", icon: FileSpreadsheet },
  { title: "Archivos en la nube", url: "/documentos", icon: FolderOpen },
  { title: "Pagos y Caja", url: "/finanzas", icon: Wallet },
  { title: "Contactos", url: "/clientes", icon: Users },
  { title: "Configuración", url: "/configuracion", icon: Settings },
] as const;

const SOPORTE_WA_URL =
  "https://wa.me/5492664484918?text=Hola%2C%20te%20escribo%20desde%20ObraPro%20para%20sugerir%20una%20funci%C3%B3n%20o%20reportar%20una%20correcci%C3%B3n.";
const SOPORTE_MAIL_URL =
  "mailto:contacto@impulsatunegocio.digital?subject=Soporte%20o%20sugerencia%20%E2%80%94%20ObraPro";

function isSectionActive(currentPath: string, itemUrl: string): boolean {
  if (itemUrl === "/") {
    return currentPath === "/" || currentPath === "/gerencia";
  }
  if (itemUrl === "/obras") {
    return (
      currentPath.startsWith("/obras") ||
      currentPath.startsWith("/compras") ||
      currentPath.startsWith("/catalogo")
    );
  }
  if (itemUrl === "/calculadora") {
    return currentPath.startsWith("/calculadora");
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
          <img
            src="/obrapro-icon.svg?v=3"
            alt="ObraPro"
            className="mx-auto h-9 w-9 rounded-lg object-contain shadow-sm"
          />
        ) : (
          <img
            src="/obrapro-logo.svg?v=3"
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
                    tooltip={
                      collapsed
                        ? `${item.title} — ${DESCRIPCIONES_SIDEBAR[item.url] ?? ""}`
                        : (DESCRIPCIONES_SIDEBAR[item.url] ?? item.title)
                    }
                  >
                    <Link
                      to={item.url}
                      data-tour={"tour" in item ? item.tour : undefined}
                      onClick={() => setOpenMobile(false)}
                    >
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
        {!collapsed ? (
          <div className="space-y-2 px-2 py-1.5 text-[11px] leading-tight text-sidebar-foreground/65">
            <p className="text-[10px] leading-snug text-sidebar-foreground/60">
              Para sugerencias de funciones, mejoras y soporte técnico directo:
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href={SOPORTE_WA_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-sidebar-border bg-sidebar-accent/40 px-2 py-1.5 text-[10px] font-semibold text-sidebar-foreground/90 transition-colors hover:border-sidebar-primary/50 hover:text-sidebar-primary"
                title="Solicitar funciones o soporte por WhatsApp"
              >
                <MessageCircle className="h-3 w-3" /> WhatsApp
              </a>
              <a
                href={SOPORTE_MAIL_URL}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-sidebar-border bg-sidebar-accent/40 px-2 py-1.5 text-[10px] font-semibold text-sidebar-foreground/90 transition-colors hover:border-sidebar-primary/50 hover:text-sidebar-primary"
                title="Solicitar funciones o soporte por Mail"
              >
                <Mail className="h-3 w-3" /> Mail
              </a>
            </div>
            <ErrorLogButton sidebar />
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
        ) : (
          <div className="flex flex-col items-center gap-1 py-1">
            <a
              href={SOPORTE_WA_URL}
              target="_blank"
              rel="noreferrer"
              title="Soporte / sugerencias por WhatsApp"
              className="grid h-7 w-7 place-items-center rounded-md text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-primary"
            >
              <MessageCircle className="h-3.5 w-3.5" />
            </a>
            <a
              href={SOPORTE_MAIL_URL}
              title="Soporte / sugerencias por Mail"
              className="grid h-7 w-7 place-items-center rounded-md text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-primary"
            >
              <Mail className="h-3.5 w-3.5" />
            </a>
            <ErrorLogButton sidebar compact />
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
