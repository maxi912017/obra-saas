import { useState, type ReactNode } from "react";
import { BookOpen, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MATERIALES, type MaterialKey } from "@/lib/computo/data";
import { updateSettings, useAppState } from "@/lib/obras-store";
import { precioComercial, referenciaDe } from "@/lib/referencias";
import { fmtMoney } from "@/lib/format";

const KEYS = Object.keys(MATERIALES) as MaterialKey[];

export function CatalogoModal({ trigger }: { trigger?: ReactNode }) {
  const { settings } = useAppState();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const filtrados = KEYS.filter((k) => {
    const def = MATERIALES[k];
    return `${def.nombre} ${def.marca ?? ""}`.toLowerCase().includes(q.toLowerCase());
  });

  const unidadComercial = (k: MaterialKey) => {
    const c = MATERIALES[k].comercial;
    if (c.kind === "bolsa") return `bolsa ${k === "cemento" ? settings.bolsaCemento : c.kg} kg`;
    if (c.kind === "tonelada") return "t";
    if (c.kind === "barra") return `barra ${settings.barraHierro} m`;
    return MATERIALES[k].unidad;
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="sm">
            <BookOpen className="h-4 w-4" /> Catálogo de materiales
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Catálogo de materiales</DialogTitle>
          <DialogDescription>
            Buscador rápido de los {KEYS.length} insumos con precio propio y referencia CERP.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar cemento, arena, hierro, ladrillo…"
            className="pl-9"
          />
        </div>

        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Material</th>
                <th className="px-3 py-2">Unidad</th>
                <th className="px-3 py-2 text-right">Referencia</th>
                <th className="px-3 py-2 text-right">Precio propio ($)</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((k) => {
                const def = MATERIALES[k];
                const ref = referenciaDe(k);
                const refCom = ref ? precioComercial(k, ref.precioUnidadBase, settings) : 0;
                const propio = settings.precios[k] ?? 0;
                return (
                  <tr key={k} className="border-t">
                    <td className="px-3 py-2">
                      <p className="font-medium">{def.nombre}</p>
                      {def.marca && <p className="text-[11px] text-muted-foreground">{def.marca}</p>}
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {unidadComercial(k)}
                    </td>
                    <td className="px-3 py-2 text-right text-xs text-muted-foreground tabular">
                      {ref && refCom ? fmtMoney(refCom) : "—"}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Input
                        type="number"
                        min="0"
                        className="ml-auto h-8 w-28 text-right tabular"
                        value={propio || ""}
                        placeholder="0"
                        onChange={(e) => {
                          const n = parseFloat(e.target.value) || 0;
                          updateSettings({ precios: { ...settings.precios, [k]: n } });
                        }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
