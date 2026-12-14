import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  Banknote,
  Calculator,
  HardHat,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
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
import { Metric, ModuloHeader, Panel, Vacio } from "@/components/app/Modulo";
import {
  ROLES_EMPLEADO,
  addPagoEmpleado,
  deleteEmpleado,
  deletePagoEmpleado,
  upsertEmpleado,
  useAppState,
  type Empleado,
  type RolEmpleado,
} from "@/lib/obras-store";
import { calcAll, totals } from "@/lib/computo/calc";
import { JORNADA_HORAS } from "@/lib/referencias";
import { hoyFecha } from "@/lib/finanzas";
import { fmtMoney, fmtNum } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/personal")({
  head: () => ({
    meta: [
      { title: "Personal y equipos — AR Constructora" },
      {
        name: "description",
        content: "Legajo de empleados, liquidaciones de pago y horas de mano de obra.",
      },
    ],
  }),
  component: Personal,
});

function EmpleadoDialog({
  empleado,
  trigger,
}: {
  empleado?: Empleado;
  trigger: ReactNode;
}) {
  const { obras } = useAppState();
  const [open, setOpen] = useState(false);
  const [nombre, setNombre] = useState(empleado?.nombre ?? "");
  const [rol, setRol] = useState<RolEmpleado>(empleado?.rol ?? "oficial");
  const [cuilDni, setCuilDni] = useState(empleado?.cuilDni ?? "");
  const [telefono, setTelefono] = useState(empleado?.telefono ?? "");
  const [valorJornal, setValorJornal] = useState(
    empleado?.valorJornal ? String(empleado.valorJornal) : "",
  );
  const [valorHora, setValorHora] = useState(
    empleado?.valorHora ? String(empleado.valorHora) : "",
  );
  const [obraAsignadaId, setObraAsignadaId] = useState(empleado?.obraAsignadaId || "__ninguna__");
  const [activo, setActivo] = useState(empleado?.activo !== false);
  const [notas, setNotas] = useState(empleado?.notas ?? "");

  const resetFromProp = () => {
    setNombre(empleado?.nombre ?? "");
    setRol(empleado?.rol ?? "oficial");
    setCuilDni(empleado?.cuilDni ?? "");
    setTelefono(empleado?.telefono ?? "");
    setValorJornal(empleado?.valorJornal ? String(empleado.valorJornal) : "");
    setValorHora(empleado?.valorHora ? String(empleado.valorHora) : "");
    setObraAsignadaId(empleado?.obraAsignadaId || "__ninguna__");
    setActivo(empleado?.activo !== false);
    setNotas(empleado?.notas ?? "");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) resetFromProp();
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {empleado ? "Editar empleado" : "Nuevo empleado"}
          </DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!nombre.trim()) {
              toast.error("Poné el nombre del empleado.");
              return;
            }
            const jornal = parseFloat(valorJornal.replace(",", ".")) || 0;
            const hora =
              parseFloat(valorHora.replace(",", ".")) ||
              (jornal > 0 ? Math.round(jornal / (JORNADA_HORAS || 8)) : 0);
            upsertEmpleado({
              ...(empleado?.id ? { id: empleado.id } : {}),
              nombre: nombre.trim(),
              rol,
              cuilDni: cuilDni.trim(),
              telefono: telefono.trim(),
              valorJornal: jornal,
              valorHora: hora,
              obraAsignadaId: obraAsignadaId === "__ninguna__" ? "" : obraAsignadaId,
              activo,
              notas: notas.trim(),
            });
            toast.success(empleado ? "Empleado actualizado." : "Empleado guardado en la nube.");
            setOpen(false);
          }}
        >
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="emp-nombre">Nombre y apellido</Label>
            <Input
              id="emp-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Carlos Gómez"
              required
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Categoría / Rol</Label>
            <Select value={rol} onValueChange={(v) => setRol(v as RolEmpleado)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES_EMPLEADO.map((r) => (
                  <SelectItem key={r.key} value={r.key}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="emp-dni">DNI / CUIL</Label>
            <Input
              id="emp-dni"
              value={cuilDni}
              onChange={(e) => setCuilDni(e.target.value)}
              placeholder="20-12345678-9"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="emp-tel">Teléfono / WhatsApp</Label>
            <Input
              id="emp-tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="+54 9 2302 ..."
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Obra asignada</Label>
            <Select value={obraAsignadaId} onValueChange={setObraAsignadaId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__ninguna__">Sin obra fija</SelectItem>
                {obras.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="emp-jornal">Jornal por día (ARS)</Label>
            <Input
              id="emp-jornal"
              type="number"
              min="0"
              value={valorJornal}
              onChange={(e) => setValorJornal(e.target.value)}
              placeholder="0"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="emp-hora">Valor hora (opcional)</Label>
            <Input
              id="emp-hora"
              type="number"
              min="0"
              value={valorHora}
              onChange={(e) => setValorHora(e.target.value)}
              placeholder="Se calcula / 8h"
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Estado</Label>
            <Select
              value={activo ? "activo" : "inactivo"}
              onValueChange={(v) => setActivo(v === "activo")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="activo">Activo</SelectItem>
                <SelectItem value="inactivo">Inactivo / baja</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="emp-notas">Notas</Label>
            <Input
              id="emp-notas"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Observaciones, CBU, especialidad…"
            />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit">Guardar empleado</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PagoEmpleadoDialog({
  empleadoInicial,
  trigger,
}: {
  empleadoInicial?: Empleado;
  trigger: ReactNode;
}) {
  const { empleados, obras } = useAppState();
  const [open, setOpen] = useState(false);
  const [empleadoId, setEmpleadoId] = useState(empleadoInicial?.id ?? empleados[0]?.id ?? "");
  const [obraId, setObraId] = useState(
    empleadoInicial?.obraAsignadaId || obras[0]?.id || "__general__",
  );
  const [fecha, setFecha] = useState(hoyFecha());
  const [dias, setDias] = useState("5");
  const [horasExtra, setHorasExtra] = useState("0");
  const [monto, setMonto] = useState("");
  const [concepto, setConcepto] = useState("Jornales semana");
  const [pagado, setPagado] = useState(true);

  const empSeleccionado = empleados.find((e) => e.id === empleadoId);

  const recalcularMonto = (nextDias: string, nextExtra: string, emp?: Empleado) => {
    const target = emp ?? empSeleccionado;
    if (!target || (target.valorJornal <= 0 && target.valorHora <= 0)) return;
    const d = parseFloat(nextDias.replace(",", ".")) || 0;
    const h = parseFloat(nextExtra.replace(",", ".")) || 0;
    const total = Math.round(d * target.valorJornal + h * target.valorHora);
    setMonto(total > 0 ? String(total) : "");
  };

  const dNum = parseFloat(dias.replace(",", ".")) || 0;
  const hNum = parseFloat(horasExtra.replace(",", ".")) || 0;
  const totalAuto = empSeleccionado
    ? Math.round(dNum * empSeleccionado.valorJornal + hNum * empSeleccionado.valorHora)
    : 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          const emp = empleadoInicial ?? empleados[0];
          setEmpleadoId(emp?.id ?? "");
          setObraId(emp?.obraAsignadaId || "__general__");
          setFecha(hoyFecha());
          setDias("5");
          setHorasExtra("0");
          setConcepto("Liquidación / jornales");
          setPagado(true);
          if (emp && emp.valorJornal > 0) {
            setMonto(String(Math.round(5 * emp.valorJornal)));
          } else {
            setMonto("");
          }
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Registrar pago a personal</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!empleadoId) {
              toast.error("Primero cargá un empleado.");
              return;
            }
            const valor = parseFloat(monto.replace(",", "."));
            if (!Number.isFinite(valor) || valor <= 0) {
              toast.error("Poné un monto mayor que cero.");
              return;
            }
            addPagoEmpleado({
              empleadoId,
              obraId: obraId === "__general__" ? "" : obraId,
              fecha,
              diasTrabajados: parseFloat(dias.replace(",", ".")) || 0,
              horasExtra: parseFloat(horasExtra.replace(",", ".")) || 0,
              monto: valor,
              concepto: concepto.trim() || "Pago de mano de obra",
              pagado,
              registrarEnCajaObra: obraId !== "__general__",
            });
            toast.success("Pago a empleado guardado en la nube.");
            setOpen(false);
          }}
        >
          <div className="grid gap-1.5">
            <Label>Empleado</Label>
            <Select
              value={empleadoId}
              onValueChange={(id) => {
                setEmpleadoId(id);
                const emp = empleados.find((x) => x.id === id);
                if (emp?.obraAsignadaId) setObraId(emp.obraAsignadaId);
                recalcularMonto(dias, horasExtra, emp);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Elegí un empleado" />
              </SelectTrigger>
              <SelectContent>
                {empleados.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.nombre} ({ROLES_EMPLEADO.find((r) => r.key === e.rol)?.label ?? e.rol})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>Imputar a obra (crea el egreso en caja)</Label>
            <Select value={obraId} onValueChange={setObraId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__general__">Gasto general (sin obra asignada)</SelectItem>
                {obras.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="pago-fecha">Fecha</Label>
              <Input
                id="pago-fecha"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pago-dias">Días trabajados</Label>
              <Input
                id="pago-dias"
                type="number"
                step="0.5"
                min="0"
                value={dias}
                onChange={(e) => {
                  setDias(e.target.value);
                  recalcularMonto(e.target.value, horasExtra);
                }}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pago-extra">Hs extra</Label>
              <Input
                id="pago-extra"
                type="number"
                step="0.5"
                min="0"
                value={horasExtra}
                onChange={(e) => {
                  setHorasExtra(e.target.value);
                  recalcularMonto(dias, e.target.value);
                }}
              />
            </div>
          </div>
          {empSeleccionado && (
            <div className="rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              {empSeleccionado.valorJornal > 0 || empSeleccionado.valorHora > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span>
                    Cálculo: {dNum} d × {fmtMoney(empSeleccionado.valorJornal)}
                    {hNum > 0 ? ` + ${hNum} h × ${fmtMoney(empSeleccionado.valorHora)}` : ""}
                  </span>
                  <span className="font-semibold text-foreground tabular">
                    = {fmtMoney(totalAuto)}
                  </span>
                </div>
              ) : (
                <span>
                  Este empleado no tiene jornal cargado: editá su ficha para calcular el pago por
                  días automáticamente.
                </span>
              )}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="pago-monto">Monto (ARS)</Label>
                {totalAuto > 0 && Number(monto) !== totalAuto && (
                  <button
                    type="button"
                    onClick={() => setMonto(String(totalAuto))}
                    className="text-[11px] font-medium text-primary hover:underline"
                  >
                    Usar {fmtMoney(totalAuto)}
                  </button>
                )}
              </div>
              <Input
                id="pago-monto"
                type="number"
                min="0"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Estado</Label>
              <Select
                value={pagado ? "pagado" : "pendiente"}
                onValueChange={(v) => setPagado(v === "pagado")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pagado">Pagado</SelectItem>
                  <SelectItem value="pendiente">Pendiente de pago</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pago-concepto">Concepto</Label>
            <Input
              id="pago-concepto"
              value={concepto}
              onChange={(e) => setConcepto(e.target.value)}
              placeholder="Quincena, adelanto, semana 1…"
            />
          </div>
          <DialogFooter>
            <Button type="submit">Guardar pago</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Personal() {
  const { obras, settings, empleados, pagosEmpleados } = useAppState();

  const filas = useMemo(
    () =>
      obras
        .filter((o) => Object.keys(o.cantidades).length > 0)
        .map((o) => {
          const t = totals(calcAll(o.cantidades, settings), settings, o.lineasSueltas);
          const pagado = o.movimientos
            .filter((m) => m.tipo === "egreso" && m.categoria === "mano_obra")
            .reduce((s, m) => s + m.monto, 0);
          return {
            obra: o,
            horasOficial: t.horasOficial,
            horasAyudante: t.horasAyudante,
            dias: (t.horasOficial + t.horasAyudante) / (JORNADA_HORAS || 1),
            costo: t.costoManoObra,
            pagado,
          };
        }),
    [obras, settings],
  );

  const totales = filas.reduce(
    (a, f) => ({
      horasOficial: a.horasOficial + f.horasOficial,
      horasAyudante: a.horasAyudante + f.horasAyudante,
      costo: a.costo + f.costo,
      pagado: a.pagado + f.pagado,
    }),
    { horasOficial: 0, horasAyudante: 0, costo: 0, pagado: 0 },
  );

  const totalPagosLegajo = pagosEmpleados
    .filter((p) => p.pagado)
    .reduce((s, p) => s + p.monto, 0);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      <ModuloHeader
        kicker="ERP"
        title="Personal y equipos"
        desc="Legajo de empleados, liquidaciones de pago sincronizadas con la nube y horas calculadas por obra."
      >
        <div className="flex flex-wrap gap-2">
          <EmpleadoDialog
            trigger={
              <Button>
                <UserPlus className="h-4 w-4" /> Nuevo empleado
              </Button>
            }
          />
          {empleados.length > 0 && (
            <PagoEmpleadoDialog
              trigger={
                <Button variant="secondary">
                  <Banknote className="h-4 w-4" /> Registrar pago
                </Button>
              }
            />
          )}
          <Button asChild variant="outline">
            <Link to="/calculadora">
              <Calculator className="h-4 w-4" /> Ajustar valores hora
            </Link>
          </Button>
        </div>
      </ModuloHeader>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          label="Empleados activos"
          value={String(empleados.filter((e) => e.activo).length)}
          hint={`${empleados.length} en legajo`}
          accent
        />
        <Metric
          label="Liquidado en legajo"
          value={totalPagosLegajo > 0 ? fmtMoney(totalPagosLegajo) : "—"}
          hint={`${pagosEmpleados.length} pagos registrados`}
        />
        <Metric
          label="Costo calculado"
          value={totales.costo > 0 ? fmtMoney(totales.costo) : "—"}
          hint={`${fmtNum(totales.horasOficial + totales.horasAyudante, 1)} hs de cómputo`}
        />
        <Metric
          label="Egresos mano de obra"
          value={totales.pagado > 0 ? fmtMoney(totales.pagado) : "—"}
          hint="Registrados en caja de obras"
        />
      </section>

      <Panel
        title="Legajo de empleados"
        desc="Se guarda en Supabase y queda disponible en todos tus dispositivos."
        actions={
          <EmpleadoDialog
            trigger={
              <Button variant="outline" size="sm">
                <Plus className="h-4 w-4" /> Agregar
              </Button>
            }
          />
        }
      >
        {empleados.length === 0 ? (
          <Vacio>
            Todavía no cargaste empleados. Tocá <b>Nuevo empleado</b> para dar de alta tu cuadrilla
            (oficiales, ayudantes, capataces) y registrarles sus pagos.
          </Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="p-2 font-semibold">Nombre</th>
                  <th className="p-2 font-semibold">Categoría</th>
                  <th className="p-2 font-semibold">Obra asignada</th>
                  <th className="p-2 text-right font-semibold">Jornal</th>
                  <th className="p-2 text-right font-semibold">Días reg.</th>
                  <th className="p-2 text-right font-semibold">Total pagado</th>
                  <th className="p-2 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {empleados.map((e) => {
                  const obraAsig = obras.find((o) => o.id === e.obraAsignadaId);
                  const pagosEmp = pagosEmpleados.filter((p) => p.empleadoId === e.id);
                  const diasEmp = pagosEmp.reduce((s, p) => s + p.diasTrabajados, 0);
                  const pagadoEmp = pagosEmp
                    .filter((p) => p.pagado)
                    .reduce((s, p) => s + p.monto, 0);
                  const wa = e.telefono.replace(/\D/g, "");
                  return (
                    <tr key={e.id} className={cn("border-b last:border-0", !e.activo && "opacity-60")}>
                      <td className="p-2">
                        <p className="font-semibold">{e.nombre}</p>
                        <p className="text-xs text-muted-foreground">
                          {e.cuilDni || "sin DNI"}
                          {e.telefono ? ` · ${e.telefono}` : ""}
                        </p>
                      </td>
                      <td className="p-2">
                        {ROLES_EMPLEADO.find((r) => r.key === e.rol)?.label ?? e.rol}
                        {!e.activo && (
                          <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px]">
                            Inactivo
                          </span>
                        )}
                      </td>
                      <td className="p-2 text-muted-foreground">
                        {obraAsig ? obraAsig.nombre : "Sin obra fija"}
                      </td>
                      <td className="p-2 text-right tabular">
                        {e.valorJornal > 0 ? fmtMoney(e.valorJornal) : "—"}
                      </td>
                      <td className="p-2 text-right tabular">
                        {diasEmp > 0 ? `${fmtNum(diasEmp, 1)} d` : "—"}
                      </td>
                      <td className="p-2 text-right font-semibold tabular">
                        {pagadoEmp > 0 ? fmtMoney(pagadoEmp) : "—"}
                      </td>
                      <td className="p-2">
                        <div className="flex justify-end gap-1">
                          <PagoEmpleadoDialog
                            empleadoInicial={e}
                            trigger={
                              <Button variant="outline" size="sm" className="h-8 px-2 text-xs">
                                <Banknote className="h-3.5 w-3.5" /> Pagar
                              </Button>
                            }
                          />
                          {wa && (
                            <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                              <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            </Button>
                          )}
                          <EmpleadoDialog
                            empleado={e}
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
                              deleteEmpleado(e.id);
                              toast.success("Empleado eliminado.");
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
        title="Historial de pagos a personal"
        desc="Cuando imputás un pago a una obra, también se refleja automáticamente en Finanzas y en la ficha de la obra."
      >
        {pagosEmpleados.length === 0 ? (
          <Vacio>Todavía no hay pagos cargados desde Personal.</Vacio>
        ) : (
          <ul className="divide-y">
            {pagosEmpleados.map((p) => {
              const emp = empleados.find((e) => e.id === p.empleadoId);
              const obra = obras.find((o) => o.id === p.obraId);
              return (
                <li key={p.id} className="flex items-center gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {emp?.nombre ?? "Empleado"} · {p.concepto || "Pago"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {p.fecha}
                      {obra ? ` · ${obra.nombre}` : " · Gasto general"}
                      {p.diasTrabajados > 0 ? ` · ${p.diasTrabajados} d` : ""}
                      {p.horasExtra > 0 ? ` + ${p.horasExtra} h extra` : ""}
                      {!p.pagado ? " · Pendiente" : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold tabular">{fmtMoney(p.monto)}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      deletePagoEmpleado(p.id);
                      toast.success("Pago eliminado.");
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel
        title="Horas estimadas por obra"
        desc={`Jornada de ${JORNADA_HORAS} h. Los días son día-hombre según el cómputo métrico.`}
        actions={<HardHat className="h-4 w-4 text-muted-foreground" />}
      >
        {filas.length === 0 ? (
          <Vacio>Ninguna obra tiene cómputo cargado, así que no hay horas que estimar.</Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="p-2 font-semibold">Obra</th>
                  <th className="p-2 text-right font-semibold">Hs oficial</th>
                  <th className="p-2 text-right font-semibold">Hs ayudante</th>
                  <th className="p-2 text-right font-semibold">Días</th>
                  <th className="p-2 text-right font-semibold">Calculado</th>
                  <th className="p-2 text-right font-semibold">Pagado en obra</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.obra.id} className="border-b last:border-0">
                    <td className="p-2">
                      <Link
                        to="/obras/$id"
                        params={{ id: f.obra.id }}
                        className="font-semibold hover:underline"
                      >
                        {f.obra.nombre}
                      </Link>
                      <span className="block truncate text-xs text-muted-foreground">
                        {f.obra.capataz || "sin capataz"}
                      </span>
                    </td>
                    <td className="p-2 text-right tabular">{fmtNum(f.horasOficial, 1)}</td>
                    <td className="p-2 text-right tabular">{fmtNum(f.horasAyudante, 1)}</td>
                    <td className="p-2 text-right tabular">{fmtNum(f.dias, 1)}</td>
                    <td className="p-2 text-right tabular">
                      {f.costo > 0 ? fmtMoney(f.costo) : "—"}
                    </td>
                    <td
                      className={cn(
                        "p-2 text-right tabular",
                        f.costo > 0 && f.pagado > f.costo && "font-semibold text-primary",
                      )}
                    >
                      {f.pagado > 0 ? fmtMoney(f.pagado) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
