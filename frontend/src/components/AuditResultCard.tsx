import { formatEuro } from "../lib/money";
import type { AuditRow } from "../lib/types";

type AuditResultCardProps = {
  row: AuditRow;
};

export function AuditResultCard({ row }: AuditResultCardProps) {
  const metrics = [
    { label: "Neto anual", value: row.salarioNeto, emphasis: true },
    { label: "Salario bruto anual", value: row.salary },
    { label: "Coste empresa", value: row.costeLaboral },
    { label: "IRPF final", value: row.irpfFinal },
    { label: "Cotizaciones trabajador", value: row.cotizacionTrabajador },
  ];

  return (
    <section className="audit-result-card" aria-label="Resultado de auditoría salarial">
      {metrics.map((metric) => (
        <article className={metric.emphasis ? "metric-card metric-card--primary" : "metric-card"} key={metric.label}>
          <span>{metric.label}</span>
          <strong>{formatEuro(metric.value)}</strong>
        </article>
      ))}
    </section>
  );
}
