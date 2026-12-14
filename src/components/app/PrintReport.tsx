import type { ConsolidatedLine, ResumenRubro, TaskResult, Totales } from "@/lib/computo/calc";
import { MATERIALES, RUBROS } from "@/lib/computo/data";
import { fmtMoney, fmtNum } from "@/lib/format";
import { useEmpresaProfile } from "@/lib/empresa-profile";
import type { Obra } from "@/lib/obras-store";

/** Informe que solo aparece al imprimir / guardar como PDF. */
export function PrintReport({ obra, pedido, labor, tot, results }: { obra: Obra; pedido: ConsolidatedLine[]; labor: ResumenRubro[]; tot: Totales; results: TaskResult[] }) {
  const hoy = new Date().toLocaleDateString("es-AR");
  const empresa = useEmpresaProfile();
  const titularLinea = [empresa.nombreEmpresa || "ObraPro", empresa.titular, empresa.matricula]
    .filter(Boolean)
    .join(" · ");
  const contactoLinea = [empresa.telefono, empresa.email].filter(Boolean).join(" · ");
  return (
    <div className="hidden bg-white p-2 text-[11px] text-black print:block">
      <header className="flex items-center justify-between border-b-4 border-primary pb-3">
        <img src="/logo4.jpeg" alt={empresa.nombreEmpresa || "ObraPro"} className="h-14 w-auto shrink-0 object-contain" />
        <div className="text-right leading-tight">
          <div className="font-bold">{titularLinea}</div>
          {empresa.direccion && <div>{empresa.direccion}</div>}
          {contactoLinea && <div>{contactoLinea}</div>}
        </div>
      </header>
      <h1 className="mt-4 font-display text-2xl font-bold">Cómputo de materiales</h1>
      <div className="mt-1 grid grid-cols-2 gap-x-6">
        <div><b>Obra:</b> {obra.nombre}</div>
        <div><b>Fecha:</b> {hoy}</div>
        <div><b>Cliente:</b> {obra.cliente || "—"}</div>
        <div><b>Superficie:</b> {fmtNum(obra.superficie)} m²</div>
        <div><b>Ubicación:</b> {obra.ubicacion || "—"}</div>
      </div>

      <h2 className="mt-4 border-b font-bold uppercase tracking-wider">Tareas computadas</h2>
      <table className="mt-1 w-full">
        <tbody>
          {results.map((r) => (
            <tr key={r.task.id} className="border-b border-black/10" style={{ breakInside: "avoid" }}>
              <td className="py-0.5">{RUBROS[r.task.rubro]} — {r.task.nombre}</td>
              <td className="py-0.5 text-right">{fmtNum(r.cantidad)} {r.task.unidad}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-4 border-b font-bold uppercase tracking-wider">Pedido de materiales</h2>
      <table className="mt-1 w-full">
        <thead>
          <tr className="text-left">
            <th>Material</th>
            <th className="text-right">Cantidad</th>
            <th>Marca sugerida</th>
            <th className="text-right">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {pedido.map((l) => (
            <tr key={l.key} className="border-b border-black/10" style={{ breakInside: "avoid" }}>
              <td className="py-0.5">{MATERIALES[l.key].nombre}</td>
              <td className="py-0.5 text-right font-bold">{fmtNum(l.comercial.cantidad)} {l.comercial.unidad}</td>
              <td className="py-0.5 pl-3">{MATERIALES[l.key].marca ?? ""}</td>
              <td className="py-0.5 text-right">{l.costo > 0 ? fmtMoney(l.costo) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {obra.lineasSueltas?.length > 0 && (
        <>
          <h2 className="mt-4 border-b font-bold uppercase tracking-wider">Líneas sueltas</h2>
          <table className="mt-1 w-full">
            <tbody>
              {obra.lineasSueltas.map((l) => (
                <tr key={l.id} className="border-b border-black/10" style={{ breakInside: "avoid" }}>
                  <td className="py-0.5">{l.nombre || "—"}</td>
                  <td className="py-0.5 text-right">{fmtNum(l.cantidad)} {l.unidad}</td>
                  <td className="py-0.5 text-right">{l.precioUnitario > 0 ? fmtMoney(l.precioUnitario) : ""}</td>
                  <td className="py-0.5 text-right font-bold">{l.cantidad * l.precioUnitario > 0 ? fmtMoney(l.cantidad * l.precioUnitario) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2 className="mt-4 border-b font-bold uppercase tracking-wider">Mano de obra</h2>
      <table className="mt-1 w-full">
        <tbody>
          {labor.map((l) => (
            <tr key={l.rubro} className="border-b border-black/10">
              <td className="py-0.5">{RUBROS[l.rubro]}</td>
              <td className="py-0.5 text-right">{fmtNum(l.horasOficial, 1)} h oficial</td>
              <td className="py-0.5 text-right">{fmtNum(l.horasAyudante, 1)} h ayudante</td>
              <td className="py-0.5 text-right">{l.costoManoObra > 0 ? fmtMoney(l.costoManoObra) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {tot.total > 0 && (
        <div className="mt-4 ml-auto w-64 border-t-4 border-primary pt-2 text-right">
          <div>Materiales: {fmtMoney(tot.costoMateriales)}</div>
          {tot.costoSueltas > 0 && <div>Líneas sueltas: {fmtMoney(tot.costoSueltas)}</div>}
          <div>Mano de obra: {fmtMoney(tot.costoManoObra)}</div>
          <div className="text-base font-bold">Total: {fmtMoney(tot.total)}</div>
        </div>
      )}
    </div>
  );
}
