import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { buildIrpfStepSeries, type IrpfRow, type IrpfStepSeries } from "./dataTabModel";

const KEY_IRPF_YEARS = new Set([2012, 2018, 2026]);
const SERIES_COLORS: Record<number, string> = {
  2012: "#8d2525",
  2018: "#744f12",
  2026: "#285c2b",
};
const SERIES_PALETTE = ["#365b7a", "#6a4c93", "#2d6a4f", "#a45a2a", "#4a5759", "#99582a", "#386641"];

function getSeriesColor(year: number, index: number) {
  return SERIES_COLORS[year] ?? SERIES_PALETTE[index % SERIES_PALETTE.length];
}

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
  const series = useMemo(() => buildIrpfStepSeries(rows), [rows]);
  const allYears = useMemo(() => series.map((entry) => entry.year), [series]);
  const [activeYears, setActiveYears] = useState(() => new Set(allYears));
  const visibleSeries = series.filter((entry) => activeYears.has(entry.year));
  const chartRows = buildChartRows(visibleSeries);

  useEffect(() => {
    setActiveYears((currentYears) => {
      const availableYears = new Set(allYears);
      const nextYears = new Set([...currentYears].filter((year) => availableYears.has(year)));

      if (!nextYears.size) {
        allYears.forEach((year) => nextYears.add(year));
      }

      return nextYears;
    });
  }, [allYears]);

  const toggleYear = (year: number) => {
    setActiveYears((currentYears) => {
      const nextYears = new Set(currentYears);

      if (nextYears.has(year)) {
        if (nextYears.size === 1) {
          return currentYears;
        }
        nextYears.delete(year);
      } else {
        nextYears.add(year);
      }

      return nextYears;
    });
  };

  if (!series.length) {
    return <p role="status">No hay tramos IRPF suficientes para construir la gráfica.</p>;
  }

  return (
    <section className="irpf-chart-section" aria-labelledby="irpf-chart-heading">
      <h3 id="irpf-chart-heading">Mapa de tramos IRPF</h3>
      <p>
        Comparativa escalonada de tipos marginales para todos los años disponibles. Usa la leyenda para activar
        o desactivar ejercicios y aislar comparaciones; la tabla completa sigue debajo para auditoría.
      </p>

      <div className="irpf-year-legend" role="group" aria-label="Leyenda de años IRPF">
        <span className="irpf-year-legend__label">Años en gráfico</span>
        {series.map((entry, index) => {
          const active = activeYears.has(entry.year);
          const keyYear = KEY_IRPF_YEARS.has(entry.year);
          return (
            <button
              aria-pressed={active}
              className={`irpf-year-chip${active ? "" : " irpf-year-chip--muted"}${
                keyYear ? " irpf-year-chip--key" : ""
              }`}
              key={entry.year}
              onClick={() => toggleYear(entry.year)}
              style={{ "--series-color": getSeriesColor(entry.year, index) } as CSSProperties}
              type="button"
            >
              <span className="irpf-year-chip__mark" aria-hidden="true" />
              <span>{entry.year}</span>
              {keyYear ? (
                <span className="irpf-year-chip__key" aria-hidden="true">
                  clave
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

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
            {visibleSeries.map((entry) => {
              const index = series.findIndex((candidate) => candidate.year === entry.year);
              const keyYear = KEY_IRPF_YEARS.has(entry.year);
              return (
                <Line
                  key={entry.year}
                  dataKey={String(entry.year)}
                  name={String(entry.year)}
                  type="stepAfter"
                  stroke={getSeriesColor(entry.year, index)}
                  strokeWidth={keyYear ? 3.2 : 1.8}
                  strokeOpacity={keyYear ? 1 : 0.48}
                  dot={false}
                  connectNulls
                />
              );
            })}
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
          {visibleSeries.map((entry) => (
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
