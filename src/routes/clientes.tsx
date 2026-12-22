import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  Download,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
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
import { AyudaSeccion } from "@/components/app/AyudaSeccion";
import { Metric, ModuloHeader, Panel, Vacio } from "@/components/app/Modulo";
import { ObraDialog } from "@/components/app/ObraDialog";
import {
  ESTADOS,
  TIPOS_CONTACTO,
  deleteContacto,
  upsertContacto,
  useAppState,
  type Contacto,
  type TipoContacto,
} from "@/lib/obras-store";
import { cajaObra } from "@/lib/finanzas";
import { fetchGoogleContacts } from "@/lib/google-api";
import { fmtMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/clientes")({
  head: () => ({
    meta: [
      { title: "Clientes y proveedores — ObraPro" },
      {
        name: "description",
        content: "Directorio en la nube de clientes, proveedores y subcontratistas, más cartera por obra.",
      },
    ],
  }),
  component: Clientes,
});

interface Ficha {
  clave: string;
  nombre: string;
  telefono: string;
  ubicacion: string;
  obras: ReturnType<typeof useAppState>["obras"];
  presupuesto: number;
  cobrado: number;
  porCobrar: number;
}

function agrupar(obras: ReturnType<typeof useAppState>["obras"]): Ficha[] {
  const map = new Map<string, Ficha>();
  for (const obra of obras) {
    const nombre = obra.cliente.trim();
    if (!nombre) continue;
    const clave = nombre.toLowerCase();
    const cur =
      map.get(clave) ??
      ({
        clave,
        nombre,
        telefono: obra.telefono,
        ubicacion: obra.ubicacion,
        obras: [],
        presupuesto: 0,
        cobrado: 0,
        porCobrar: 0,
      } as Ficha);
    const f = cajaObra(obra);
    cur.obras.push(obra);
    cur.presupuesto += obra.presupuesto;
    cur.cobrado += f.cobrado;
    cur.porCobrar += f.porCobrar;
    if (!cur.telefono && obra.telefono) cur.telefono = obra.telefono;
    if (!cur.ubicacion && obra.ubicacion) cur.ubicacion = obra.ubicacion;
    map.set(clave, cur);
  }
  return [...map.values()].sort(
    (a, b) => b.presupuesto - a.presupuesto || a.nombre.localeCompare(b.nombre),
  );
}

function ContactoDialog({
  contacto,
  trigger,
}: {
  contacto?: Contacto;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [tipo, setTipo] = useState<TipoContacto>(contacto?.tipo ?? "proveedor");
  const [nombre, setNombre] = useState(contacto?.nombre ?? "");
  const [empresa, setEmpresa] = useState(contacto?.empresa ?? "");
  const [rubro, setRubro] = useState(contacto?.rubro ?? "");
  const [telefono, setTelefono] = useState(contacto?.telefono ?? "");
  const [email, setEmail] = useState(contacto?.email ?? "");
  const [cuit, setCuit] = useState(contacto?.cuit ?? "");
  const [direccion, setDireccion] = useState(contacto?.direccion ?? "");
  const [notas, setNotas] = useState(contacto?.notas ?? "");

  const cargar = () => {
    setTipo(contacto?.tipo ?? "proveedor");
    setNombre(contacto?.nombre ?? "");
    setEmpresa(contacto?.empresa ?? "");
    setRubro(contacto?.rubro ?? "");
    setTelefono(contacto?.telefono ?? "");
    setEmail(contacto?.email ?? "");
    setCuit(contacto?.cuit ?? "");
    setDireccion(contacto?.direccion ?? "");
    setNotas(contacto?.notas ?? "");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) cargar();
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {contacto ? "Editar contacto" : "Nuevo contacto"}
          </DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!nombre.trim()) {
              toast.error("Poné un nombre.");
              return;
            }
            upsertContacto({
              ...(contacto?.id ? { id: contacto.id } : {}),
              tipo,
              nombre: nombre.trim(),
              empresa: empresa.trim(),
              rubro: rubro.trim(),
              telefono: telefono.trim(),
              email: email.trim(),
              cuit: cuit.trim(),
              direccion: direccion.trim(),
              notas: notas.trim(),
              activo: true,
            });
            toast.success(contacto ? "Contacto actualizado." : "Contacto guardado en la nube.");
            setOpen(false);
          }}
        >
          <div className="grid gap-1.5">
            <Label>Tipo</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as TipoContacto)}>
              <SelectTrigger>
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
          <div className="grid gap-1.5">
            <Label htmlFor="ct-nombre">Nombre / Razón social</Label>
            <Input
              id="ct-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-empresa">Empresa / Fantasía</Label>
            <Input
              id="ct-empresa"
              value={empresa}
              onChange={(e) => setEmpresa(e.target.value)}
              placeholder="Corralón, Estudio…"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-rubro">Rubro</Label>
            <Input
              id="ct-rubro"
              value={rubro}
              onChange={(e) => setRubro(e.target.value)}
              placeholder="Materiales, electricidad, plomería…"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-tel">Teléfono / WhatsApp</Label>
            <Input
              id="ct-tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-email">Email</Label>
            <Input
              id="ct-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-cuit">CUIT / DNI</Label>
            <Input id="ct-cuit" value={cuit} onChange={(e) => setCuit(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ct-dir">Dirección</Label>
            <Input
              id="ct-dir"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="ct-notas">Notas</Label>
            <Input
              id="ct-notas"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Condiciones de pago, cuenta corriente…"
            />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit">Guardar contacto</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Clientes() {
  const { obras, contactos } = useAppState();
  const [q, setQ] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState<TipoContacto | "todos">("todos");
  const [importandoGoogle, setImportandoGoogle] = useState(false);

  const importarDeGoogle = async () => {
    if (
      !confirm(
        "¿Importar contactos nuevos desde Google Contactos? Los contactos existentes conservarán sus etiquetas (Cliente, Empleado, Proveedor, etc.).",
      )
    ) {
      return;
    }
    setImportandoGoogle(true);
    try {
      const lista = await fetchGoogleContacts();
      const normTel = (t: string) => t.replace(/\D/g, "");
      const emailsExist = new Set(contactos.map((c) => c.email.trim().toLowerCase()).filter(Boolean));
      const paresNombreTel = new Set(
        contactos.map((c) => `${c.nombre.trim().toLowerCase()}|${normTel(c.telefono)}`),
      );
      const nombresSinDatos = new Set(
        contactos
          .filter((c) => !normTel(c.telefono) && !c.email.trim())
          .map((c) => c.nombre.trim().toLowerCase()),
      );

      let agregados = 0;
      let conservados = 0;
      for (const item of lista) {
        const nom = item.nombre.trim().toLowerCase();
        const em = item.email.trim().toLowerCase();
        const tel = normTel(item.telefono);
        const par = `${nom}|${tel}`;
        const yaExiste =
          (em && emailsExist.has(em)) ||
          (tel && paresNombreTel.has(par)) ||
          (!em && !tel && nombresSinDatos.has(nom));

        if (yaExiste) {
          conservados++;
          continue;
        }
        upsertContacto({
          tipo: item.tipo,
          nombre: item.nombre,
          empresa: item.empresa,
          rubro: "",
          telefono: item.telefono,
          email: item.email,
          cuit: "",
          direccion: "",
          notas: "Importado desde Google Contactos",
          activo: true,
        });
        if (em) emailsExist.add(em);
        if (tel) paresNombreTel.add(par);
        if (!em && !tel) nombresSinDatos.add(nom);
        agregados++;
      }
      toast.success(
        agregados > 0
          ? `${agregados} contacto(s) nuevo(s) importado(s). ${conservados} existente(s) conservados sin cambios.`
          : `Sin contactos nuevos (${conservados} ya existentes conservados con sus etiquetas).`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo importar desde Google.");
    } finally {
      setImportandoGoogle(false);
    }
  };
  const fichas = useMemo(() => agrupar(obras), [obras]);
  const visibles = fichas.filter((c) => c.nombre.toLowerCase().includes(q.toLowerCase()));
  const contactosFiltrados = contactos.filter(
    (c) =>
      (tipoFiltro === "todos" || c.tipo === tipoFiltro) &&
      `${c.nombre} ${c.empresa} ${c.rubro} ${c.telefono}`.toLowerCase().includes(q.toLowerCase()),
  );
  const sinCliente = obras.filter((o) => !o.cliente.trim()).length;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6">
      <ModuloHeader kicker="Directorio" title="Contactos">
        <div className="flex flex-wrap gap-2">
          <AyudaSeccion seccion="clientes" />
          <Button
            variant="outline"
            size="sm"
            onClick={() => void importarDeGoogle()}
            disabled={importandoGoogle}
          >
            <Download className="h-4 w-4" />{" "}
            {importandoGoogle ? "Importando…" : "Importar de Google"}
          </Button>
          <ContactoDialog
            trigger={
              <Button size="sm">
                <UserPlus className="h-4 w-4" /> Nuevo contacto
              </Button>
            }
          />
          <ObraDialog
            trigger={
              <Button variant="outline" size="sm">
                <Plus className="h-4 w-4" /> Nueva obra
              </Button>
            }
          />
        </div>
      </ModuloHeader>

      <section className="flex flex-wrap items-center gap-4 rounded-xl border bg-card px-4 py-2.5 text-xs shadow-card">
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">Contactos:</span>
          <span className="font-bold tabular">{contactos.length}</span>
        </div>
        <div className="h-3.5 w-px bg-border" />
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">Clientes en obras:</span>
          <span className="font-bold tabular">{fichas.length}</span>
        </div>
        <div className="h-3.5 w-px bg-border" />
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">Presupuestado:</span>
          <span className="font-bold tabular">
            {fichas.some((c) => c.presupuesto > 0)
              ? fmtMoney(fichas.reduce((s, c) => s + c.presupuesto, 0))
              : "—"}
          </span>
        </div>
        <div className="h-3.5 w-px bg-border" />
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground">Cobrado:</span>
          <span className="font-bold tabular">
            {fichas.some((c) => c.cobrado > 0)
              ? fmtMoney(fichas.reduce((s, c) => s + c.cobrado, 0))
              : "—"}
          </span>
        </div>
        {sinCliente > 0 && (
          <>
            <div className="h-3.5 w-px bg-border" />
            <span className="text-muted-foreground">{sinCliente} obras sin cliente</span>
          </>
        )}
      </section>

      <Panel
        title="Directorio guardado"
        actions={
          <div className="flex flex-wrap gap-2">
            <Select
              value={tipoFiltro}
              onValueChange={(v) => setTipoFiltro(v as TipoContacto | "todos")}
            >
              <SelectTrigger className="h-9 w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los tipos</SelectItem>
                {TIPOS_CONTACTO.map((t) => (
                  <SelectItem key={t.key} value={t.key}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      >
        <div className="relative mb-3 sm:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar contacto, empresa o rubro"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
        </div>

        {contactosFiltrados.length === 0 ? (
          <Vacio>
            No hay contactos guardados con ese filtro. Usá <b>Nuevo contacto</b> para agendar
            clientes, corralones o subcontratistas en la nube.
          </Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="p-2 font-semibold">Nombre</th>
                  <th className="p-2 font-semibold">Tipo</th>
                  <th className="p-2 font-semibold">Rubro / Empresa</th>
                  <th className="p-2 font-semibold">Teléfono / Email</th>
                  <th className="p-2 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {contactosFiltrados.map((c) => {
                  const wa = c.telefono.replace(/\D/g, "");
                  return (
                    <tr key={c.id} className="border-b last:border-0">
                      <td className="p-2">
                        <p className="font-semibold">{c.nombre}</p>
                        {c.cuit && <p className="text-xs text-muted-foreground">CUIT: {c.cuit}</p>}
                      </td>
                      <td className="p-2">
                        {TIPOS_CONTACTO.find((t) => t.key === c.tipo)?.label ?? c.tipo}
                      </td>
                      <td className="p-2 text-muted-foreground">
                        {[c.empresa, c.rubro].filter(Boolean).join(" · ") || "—"}
                      </td>
                      <td className="p-2 text-xs text-muted-foreground">
                        <div>{c.telefono || "—"}</div>
                        {c.email && <div>{c.email}</div>}
                      </td>
                      <td className="p-2">
                        <div className="flex justify-end gap-1">
                          {wa && (
                            <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                              <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            </Button>
                          )}
                          <ContactoDialog
                            contacto={c}
                            trigger={
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            }
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => {
                              deleteContacto(c.id);
                              toast.success("Contacto eliminado.");
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        title="Cartera por obra"
        desc="Un cliente puede tener varias obras; el total suma todas."
        actions={<Users className="h-4 w-4 text-muted-foreground" />}
      >
        {visibles.length === 0 ? (
          <div className="mt-3">
            <Vacio>
              {obras.length === 0
                ? "Cargá una obra con el nombre del cliente y la ficha comercial aparece acá."
                : "Ningún cliente coincide con esa búsqueda."}
            </Vacio>
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {visibles.map((c) => {
              const wa = c.telefono.replace(/\D/g, "");
              return (
                <li key={c.clave} className="rounded-lg border p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{c.nombre}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.ubicacion || "sin ubicación"} · {c.obras.length}{" "}
                        {c.obras.length === 1 ? "obra" : "obras"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-right">
                      {c.presupuesto > 0 && (
                        <span className="text-sm tabular">{fmtMoney(c.presupuesto)}</span>
                      )}
                      {wa && (
                        <Button asChild variant="ghost" size="sm" className="h-11 px-2 md:h-8">
                          <a
                            href={`https://wa.me/${wa}`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`WhatsApp a ${c.nombre}`}
                          >
                            <MessageCircle className="h-4 w-4" />
                          </a>
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-muted px-2 py-1 tabular">
                      cobrado {fmtMoney(c.cobrado)}
                    </span>
                    {c.porCobrar > 0 && (
                      <span
                        className={cn(
                          "rounded-full bg-muted px-2 py-1 tabular",
                          "font-semibold text-primary",
                        )}
                      >
                        por cobrar {fmtMoney(c.porCobrar)}
                      </span>
                    )}
                  </div>
                  <ul className="mt-2 space-y-1 border-t pt-2">
                    {c.obras.map((o) => (
                      <li key={o.id} className="flex items-center justify-between gap-2 text-sm">
                        <Link
                          to="/obras/$id"
                          params={{ id: o.id }}
                          className="truncate hover:underline"
                        >
                          {o.nombre}
                        </Link>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {ESTADOS.find((e) => e.key === o.estado)?.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
