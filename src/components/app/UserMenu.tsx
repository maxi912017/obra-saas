import { Compass, LogOut, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOutCloud, useCloudStatus } from "@/lib/cloud-sync";

function getAvatarUrl(user: { user_metadata?: Record<string, unknown> } | null): string | null {
  const meta = user?.user_metadata;
  if (!meta) return null;
  const candidate = meta["avatar_url"] ?? meta["picture"];
  return typeof candidate === "string" && candidate.startsWith("http") ? candidate : null;
}

function getDisplayName(
  user: { email?: string; user_metadata?: Record<string, unknown> } | null,
  fallback?: string | null,
): string {
  const meta = user?.user_metadata;
  const fromMeta = meta?.["full_name"] ?? meta?.["name"];
  if (typeof fromMeta === "string" && fromMeta.trim()) return fromMeta.trim();
  if (fallback && fallback.trim()) return fallback.trim();
  return user?.email?.split("@")[0] ?? "Usuario";
}

export function UserMenu() {
  const cloud = useCloudStatus();
  if (!cloud.session || !cloud.user) return null;

  const avatarUrl = getAvatarUrl(cloud.user);
  const name = getDisplayName(cloud.user, cloud.profile?.nombre);
  const email = cloud.user.email ?? "";
  const initial = (name[0] ?? email[0] ?? "U").toUpperCase();

  const handleSignOut = async () => {
    try {
      await signOutCloud();
      toast.success("Sesión cerrada.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo cerrar la sesión.");
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 overflow-hidden rounded-full border border-border p-0"
          title={`${name}${email ? ` (${email})` : ""} — Cerrar sesión`}
          aria-label="Cuenta y cerrar sesión"
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="grid h-full w-full place-items-center bg-primary/15 text-xs font-bold text-primary">
              {initial || <User className="h-3.5 w-3.5" />}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full border bg-muted">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="grid h-full w-full place-items-center text-xs font-bold text-primary">
                  {initial}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{name}</p>
              {email && <p className="truncate text-xs text-muted-foreground">{email}</p>}
            </div>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            if (typeof window !== "undefined") {
              window.dispatchEvent(new CustomEvent("app:open-tour"));
            }
          }}
          className="cursor-pointer"
        >
          <Compass className="mr-2 h-4 w-4 text-primary" /> Ver tutorial paso a paso
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => void handleSignOut()}
          className="cursor-pointer text-destructive focus:text-destructive"
        >
          <LogOut className="mr-2 h-4 w-4" /> Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
