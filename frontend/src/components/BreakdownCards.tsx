import { formatEuro } from "../lib/money";
import type { AuditRow } from "../lib/types";

type BreakdownCardsProps = {
  row: AuditRow;
};

export function BreakdownCards({ row }: BreakdownCardsProps) {
  const items = [
    { label: "MEI empresa", value: row.meiEmpresa },
    { label: "MEI trabajador", value: row.meiTrabajador },
    { label: "Solidaridad empresa", value: row.solidaridadEmpresa },
    { label: "Solidaridad trabajador", value: row.solidaridadTrabajador },
    { label: "Base imponible", value: row.baseImponible },
    { label: "Reducción Art. 20", value: row.reduccionTrabajo },
    { label: "Deducción SMI", value: row.deduccionSmi },
    { label: "Límite retención 43%", value: row.limiteRetencion43 },
  ];

  return (
    <section className="breakdown-grid" aria-label="Desglose fiscal y de cotizaciones">
      {items.map((item) => (
        <article className="breakdown-card" key={item.label}>
          <span>{item.label}</span>
          <strong>{formatEuro(item.value)}</strong>
        </article>
      ))}
    </section>
  );
}
