import { buildNormativeFindings, type ControlRow, type DeltaImpact } from "./dataTabModel";

function impactLabel(impact: DeltaImpact) {
  const labels: Record<DeltaImpact, string> = {
    positive: "mejora para trabajador",
    negative: "mayor carga para trabajador",
    conditional: "impacto condicionado",
    neutral: "sin cambio o no evaluable",
  };
  return labels[impact];
}

export function NormativeFindings({ rows }: { rows: ControlRow[] }) {
  const findings = buildNormativeFindings(rows);

  if (!findings.length) {
    return <p role="status">No hay años suficientes para generar hallazgos normativos.</p>;
  }

  return (
    <section className="normative-summary" aria-labelledby="normative-summary-heading">
      <p className="section-kicker">Lectura rápida</p>
      <h3 id="normative-summary-heading">Hallazgos normativos</h3>
      <p>
        Comparación automática entre {findings[0].previousYear} y {findings[0].currentYear} para detectar cargas,
        mejoras y cambios condicionados para el trabajador.
      </p>

      <div className="finding-grid">
        {findings.map((finding) => (
          <article className={`finding-card finding-card--${finding.impact}`} key={finding.id}>
            <span className="finding-card__eyebrow">
              {finding.previousYear} -&gt; {finding.currentYear}
            </span>
            <h4>{finding.title}</h4>
            <p className="finding-card__value">{finding.currentValue}</p>
            <span
              className={`delta-badge delta-badge--${finding.impact}`}
              aria-label={`${finding.deltaLabel}: ${impactLabel(finding.impact)}`}
            >
              {finding.deltaLabel}
            </span>
            <p>{finding.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
