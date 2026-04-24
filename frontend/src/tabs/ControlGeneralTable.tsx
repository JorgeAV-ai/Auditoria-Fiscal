import { buildControlGeneralRows, getControlGeneralColumns, type ControlRow, type DeltaImpact } from "./dataTabModel";

function formatValue(value: string | number | undefined) {
  if (typeof value === "number") {
    return value.toLocaleString("es-ES", { maximumFractionDigits: 2 });
  }
  return value ?? "";
}

function formatDelta(amount: number) {
  if (amount === 0) {
    return "sin cambio";
  }
  const sign = amount > 0 ? "+" : "";
  return `${sign}${amount.toLocaleString("es-ES", { maximumFractionDigits: 2 })}`;
}

function impactText(impact: DeltaImpact) {
  const labels: Record<DeltaImpact, string> = {
    positive: "mejora",
    negative: "carga",
    conditional: "condicional",
    neutral: "no evaluable",
  };
  return labels[impact];
}

function impactLabel(impact: DeltaImpact) {
  const labels: Record<DeltaImpact, string> = {
    positive: "mejora para trabajador",
    negative: "mayor carga para trabajador",
    conditional: "impacto condicionado",
    neutral: "sin cambio o no evaluable",
  };
  return labels[impact];
}

function formatDeltaBadge(delta: { amount: number; impact: DeltaImpact } | null) {
  if (!delta) {
    return "año base";
  }
  if (delta.amount === 0) {
    return "sin cambio";
  }
  return `${formatDelta(delta.amount)} ${impactText(delta.impact)}`;
}

export function ControlGeneralTable({ rows }: { rows: ControlRow[] }) {
  if (!rows.length) {
    return <p role="status">No hay filas publicadas para control general.</p>;
  }

  const columns = getControlGeneralColumns(rows);
  const displayRows = buildControlGeneralRows(rows);

  return (
    <>
      <ul className="impact-legend" aria-label="Leyenda de impacto del trabajador">
        <li>
          <span className="impact-dot impact-dot--positive" /> Verde: mejora directa
        </li>
        <li>
          <span className="impact-dot impact-dot--negative" /> Rojo: mayor carga directa
        </li>
        <li>
          <span className="impact-dot impact-dot--conditional" /> Ámbar: impacto condicionado
        </li>
        <li>
          <span className="impact-dot impact-dot--neutral" /> Gris: sin cambio o no evaluable
        </li>
      </ul>

      <div className="data-table-wrap">
        <table className="data-table data-table--delta" aria-label="Control general">
          <thead>
            <tr>
              {columns.map((column) => (
                <th scope="col" key={column}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayRows.map((row) => (
              <tr key={row.year}>
                <th scope="row">{row.year}</th>
                {columns
                  .filter((column) => column !== "Año")
                  .map((column) => {
                    const cell = row.cells[column];
                    const delta = cell.delta;
                    const impact = delta?.impact ?? "neutral";
                    const badgeText = formatDeltaBadge(delta);
                    return (
                      <td key={column}>
                        <span className="cell-value">{formatValue(cell.value)}</span>
                        <span
                          className={`delta-badge delta-badge--${impact}`}
                          aria-label={`${badgeText}: ${impactLabel(impact)}`}
                        >
                          {badgeText}
                        </span>
                      </td>
                    );
                  })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
