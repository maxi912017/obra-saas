import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  ESTADOS,
  TIPOS_CONTACTO,
  blankObra,
  upsertContacto,
  upsertObra,
  useAppState,
  type Contacto,
  type Estado,
  type Obra,
  type TipoContacto,
} from "@/lib/obras-store";

export function ObraDialog({
  obra,
  trigger,
  onSaved,
  open: controlledOpen,
  onOpenChange,
}: {
  obra?: Obra;
  trigger: ReactNode;
  onSaved?: (o: Obra) => void;
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
}) {
  const { contactos } = useAppState();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };
  const [f, setF] = useState<Obra>(() => obra ?? blankObra());
  const [contactoMatch, setContactoMatch] = useState<Contacto | null>(null);
  const [etiquetaContacto, setEtiquetaContacto] = useState<TipoContacto>("cliente");

  useEffect(() => {
    if (open) {
      const base = obra ?? blankObra();
      setF(base);
      const found = contactos.find(
        (c) => c.nombre.trim().toLowerCase() === base.cliente.trim().toLowerCase(),
      );
      setContactoMatch(found ?? null);
      setEtiquetaContacto(found?.tipo ?? "cliente");
    }
  }, [open, obra, contactos]);

  const up = <K extends keyof Obra>(k: K, v: Obra[K]) => setF((p) => ({ ...p, [k]: v }));
  const num = (v: string) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0);

  const sugerencias = useMemo(() => {
    const q = f.cliente.trim().toLowerCase();
    if (!q || contactoMatch?.nombre.toLowerCase() === q) return [];
    return contactos
      .filter((c) => `${c.nombre} ${c.empresa}`.toLowerCase().includes(q))
      .slice(0, 5);
  }, [contactos, f.cliente, contactoMatch]);

  const necesitaEtiqueta =
    f.cliente.trim().length > 0 && (!contactoMatch || contactoMatch.tipo !== "cliente");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-xl">{obra ? "Editar obra" : "Nueva obra"}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const saved = { ...f, nombre: f.nombre.trim() || "Obra sin nombre" };
            const clienteNombre = saved.cliente.trim();
            if (clienteNombre) {
              if (contactoMatch) {
                if (contactoMatch.tipo !== etiquetaContacto || (!contactoMatch.telefono && saved.telefono)) {
                  upsertContacto({
                    ...contactoMatch,
                    tipo: etiquetaContacto,
                    telefono: contactoMatch.telefono || saved.telefono,
                  });
                }
              } else {
                upsertContacto({
                  tipo: etiquetaContacto,
                  nombre: clienteNombre,
                  empresa: "",
                  rubro: "",
                  telefono: saved.telefono,
                  email: "",
                  cuit: "",
                  direccion: saved.ubicacion,
                  notas: `Asociado desde obra ${saved.nombre}`,
                  activo: true,
                });
              }
            }
            upsertObra(saved);
            onSaved?.(saved);
            setOpen(false);
          }}
        >
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="o-nombre">Nombre de la obra</Label>
            <Input
              id="o-nombre"
              value={f.nombre}
              onChange={(e) => up("nombre", e.target.value)}
              required
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="o-cliente">Cliente</Label>
            <Input
              id="o-cliente"
              value={f.cliente}
              onChange={(e) => {
                const val = e.target.value;
                up("cliente", val);
                const exact = contactos.find(
                  (c) => c.nombre.trim().toLowerCase() === val.trim().toLowerCase(),
                );
                setContactoMatch(exact ?? null);
                setEtiquetaContacto(exact?.tipo ?? "cliente");
              }}
              placeholder="Buscar o escribir cliente…"
            />
            {sugerencias.length > 0 && (
              <div className="max-h-32 divide-y overflow-y-auto rounded-md border bg-muted/30">
                {sugerencias.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      up("cliente", c.nombre);
                      if (c.telefono && !f.telefono) up("telefono", c.telefono);
                      if (c.direccion && !f.ubicacion) up("ubicacion", c.direccion);
                      setContactoMatch(c);
                      setEtiquetaContacto(c.tipo);
                    }}
                    className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs hover:bg-accent"
                  >
                    <span className="truncate font-medium">{c.nombre}</span>
                    <span className="ml-2 shrink-0 rounded bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {TIPOS_CONTACTO.find((t) => t.key === c.tipo)?.label ?? c.tipo}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="o-tel">Teléfono / WhatsApp</Label>
            <Input
              id="o-tel"
              value={f.telefono}
              onChange={(e) => up("telefono", e.target.value)}
            />
          </div>

          {necesitaEtiqueta && (
            <div className="grid gap-1.5 rounded-lg border bg-muted/30 p-3 sm:col-span-2">
              <Label className="text-xs">
                {contactoMatch
                  ? `Este contacto figura como "${TIPOS_CONTACTO.find((t) => t.key === contactoMatch.tipo)?.label}". ¿Qué etiqueta asignarle?`
                  : "Contacto nuevo: ¿con qué etiqueta guardarlo en Contactos?"}
              </Label>
              <Select
                value={etiquetaContacto}
                onValueChange={(v) => setEtiquetaContacto(v as TipoContacto)}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_CONTACTO.map((t) => (
                    <SelectItem key={t.key} value={t.key}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="o-ubic">Ubicación</Label>
            <Input
              id="o-ubic"
              value={f.ubicacion}
              onChange={(e) => up("ubicacion", e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="o-capataz">Capataz</Label>
            <Input
              id="o-capataz"
              value={f.capataz}
              onChange={(e) => up("capataz", e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="o-sup">Superficie cubierta (m²)</Label>
            <Input
              id="o-sup"
              type="number"
              step="0.01"
              min="0"
              value={f.superficie || ""}
              onChange={(e) => up("superficie", num(e.target.value))}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="o-pres">Presupuesto (ARS)</Label>
            <Input
              id="o-pres"
              type="number"
              min="0"
              value={f.presupuesto || ""}
              onChange={(e) => up("presupuesto", num(e.target.value))}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Estado</Label>
            <Select value={f.estado} onValueChange={(v) => up("estado", v as Estado)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ESTADOS.map((e) => (
                  <SelectItem key={e.key} value={e.key}>
                    {e.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="o-ini">Inicio</Label>
            <Input
              id="o-ini"
              type="date"
              value={f.fechaInicio}
              onChange={(e) => up("fechaInicio", e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="o-fin">Fin estimado</Label>
            <Input
              id="o-fin"
              type="date"
              value={f.fechaFin}
              onChange={(e) => up("fechaFin", e.target.value)}
            />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label>Avance: {f.progreso}%</Label>
            <Slider
              value={[f.progreso]}
              max={100}
              step={5}
              onValueChange={(v) => up("progreso", v[0] ?? 0)}
            />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit">Guardar obra</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
