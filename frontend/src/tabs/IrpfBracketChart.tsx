import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { buildIrpfStepSeries, type IrpfRow, type IrpfStepSeries } from "./dataTabModel";

const SERIES_COLORS: Record<number, string> = {
  2012: "#8d2525",
  2018: "#744f12",
  2026: "#285c2b",
};

function getRateAtBase(series: IrpfStepSeries, base: number) {
  return [...series.points]
    .sort((left, right) => left.base - right.base)
    .reduce<number | undefined>((currentRate, point) => (point.base <= base ? point.rate : currentRate), undefined);
}

function buildChartRows(series: IrpfStepSeries[]) {
  const bases = Array.from(new Set(series.flatMap((entry) => entry.points.map((point) => point.base)))).sort(
    (left, right) => left - right,
  );

  return bases.map((base) => {
    const row: Record<string, number | string> = { base };
    series.forEach((entry) => {
      const rate = getRateAtBase(entry, base);
      if (rate !== undefined) {
        row[String(entry.year)] = rate;
      }
    });
    return row;
  });
}

export function IrpfBracketChart({ rows }: { rows: IrpfRow[] }) {
  const series = buildIrpfStepSeries(rows);
  const chartRows = buildChartRows(series);

  if (!series.length) {
    return <p role="status">No hay tramos IRPF suficientes para construir la gráfica.</p>;
  }

  return (
    <section className="irpf-chart-section" aria-labelledby="irpf-chart-heading">
      <h3 id="irpf-chart-heading">Mapa de tramos IRPF</h3>
      <p>
        Comparativa escalonada de tipos marginales para 2012, 2018 y 2026. La tabla completa sigue debajo para auditoría.
      </p>

      <div
        className="chart-frame irpf-step-chart"
        role="img"
        aria-label="Gráfica escalonada de tramos IRPF"
        aria-describedby="irpf-step-summary"
      >
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={chartRows} margin={{ top: 12, right: 24, bottom: 8, left: 8 }}>
            <CartesianGrid strokeDasharray="4 4" vertical={false} />
            <XAxis dataKey="base" tickFormatter={(value) => `${Number(value).toLocaleString("es-ES")} €`} />
            <YAxis tickFormatter={(value) => `${value}%`} width={56} />
            <Tooltip
              formatter={(value) => [`${Number(value).toLocaleString("es-ES")} %`, "Tipo marginal"]}
              labelFormatter={(label) => `Base ${Number(label).toLocaleString("es-ES")} €`}
            />
            <Legend />
            {series.map((entry) => (
              <Line
                key={entry.year}
                dataKey={String(entry.year)}
                name={String(entry.year)}
                type="stepAfter"
                stroke={SERIES_COLORS[entry.year] ?? "#4d4737"}
                strokeWidth={3}
                dot={false}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <table id="irpf-step-summary" className="visually-hidden" aria-label="Resumen accesible de tramos IRPF">
        <thead>
          <tr>
            <th scope="col">Año</th>
            <th scope="col">Puntos de escala</th>
          </tr>
        </thead>
        <tbody>
          {series.map((entry) => (
            <tr key={entry.year}>
              <td>{entry.year}</td>
              <td>
                {entry.points
                  .map((point) => `${point.base.toLocaleString("es-ES")} euros al ${point.rate}%`)
                  .join("; ")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
