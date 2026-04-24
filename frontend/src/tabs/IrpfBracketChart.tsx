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

type IrpfSeriesGroup = {
  id: string;
  label: string;
  years: number[];
  points: IrpfStepSeries["points"];
};

function getGroupLabel(years: number[]) {
  const firstYear = years[0];
  const lastYear = years.at(-1);
  return firstYear === lastYear ? String(firstYear) : `${firstYear}-${lastYear}`;
}

function getPointsSignature(points: IrpfStepSeries["points"]) {
  return points.map((point) => `${point.base}:${point.rate}`).join("|");
}

function groupIrpfSeries(series: IrpfStepSeries[]): IrpfSeriesGroup[] {
  return series.reduce<IrpfSeriesGroup[]>((groups, entry) => {
    const previousGroup = groups.at(-1);
    const signature = getPointsSignature(entry.points);

    if (previousGroup && getPointsSignature(previousGroup.points) === signature) {
      previousGroup.years.push(entry.year);
      previousGroup.id = previousGroup.years.join("-");
      previousGroup.label = getGroupLabel(previousGroup.years);
      return groups;
    }

    return [
      ...groups,
      {
        id: String(entry.year),
        label: String(entry.year),
        years: [entry.year],
        points: entry.points,
      },
    ];
  }, []);
}

function isKeyGroup(group: IrpfSeriesGroup) {
  return group.years.some((year) => KEY_IRPF_YEARS.has(year));
}

function getGroupColor(group: IrpfSeriesGroup, index: number) {
  const keyYear = group.years.find((year) => SERIES_COLORS[year]);
  return keyYear ? SERIES_COLORS[keyYear] : getSeriesColor(group.years[0], index);
}

function getRateAtBase(series: Pick<IrpfStepSeries, "points">, base: number) {
  return [...series.points]
    .sort((left, right) => left.base - right.base)
    .reduce<number | undefined>((currentRate, point) => (point.base <= base ? point.rate : currentRate), undefined);
}

function buildChartRows(series: IrpfSeriesGroup[]) {
  const bases = Array.from(new Set(series.flatMap((entry) => entry.points.map((point) => point.base)))).sort(
    (left, right) => left - right,
  );

  return bases.map((base) => {
    const row: Record<string, number | string> = { base };
    series.forEach((entry) => {
      const rate = getRateAtBase(entry, base);
      if (rate !== undefined) {
        row[entry.id] = rate;
      }
    });
    return row;
  });
}

export function IrpfBracketChart({ rows }: { rows: IrpfRow[] }) {
  const series = useMemo(() => buildIrpfStepSeries(rows), [rows]);
  const groups = useMemo(() => groupIrpfSeries(series), [series]);
  const allGroupIds = useMemo(() => groups.map((group) => group.id), [groups]);
  const [activeGroupIds, setActiveGroupIds] = useState(() => new Set(allGroupIds));
  const visibleGroups = groups.filter((group) => activeGroupIds.has(group.id));
  const chartRows = buildChartRows(visibleGroups);

  useEffect(() => {
    setActiveGroupIds((currentIds) => {
      const availableIds = new Set(allGroupIds);
      const nextIds = new Set([...currentIds].filter((id) => availableIds.has(id)));

      if (!nextIds.size) {
        allGroupIds.forEach((id) => nextIds.add(id));
      }

      return nextIds;
    });
  }, [allGroupIds]);

  const toggleGroup = (groupId: string) => {
    setActiveGroupIds((currentIds) => {
      const nextIds = new Set(currentIds);

      if (nextIds.has(groupId)) {
        if (nextIds.size === 1) {
          return currentIds;
        }
        nextIds.delete(groupId);
      } else {
        nextIds.add(groupId);
      }

      return nextIds;
    });
  };

  if (!series.length) {
    return <p role="status">No hay tramos IRPF suficientes para construir la gráfica.</p>;
  }

  return (
    <section className="irpf-chart-section" aria-labelledby="irpf-chart-heading">
      <h3 id="irpf-chart-heading">Mapa de tramos IRPF</h3>
      <p>
        Comparativa escalonada de tipos marginales agrupando años con la misma tabla IRPF. Usa la leyenda para
        activar o desactivar grupos y aislar comparaciones; la tabla completa sigue debajo para auditoría.
      </p>

      <div className="irpf-year-legend" role="group" aria-label="Leyenda de años IRPF">
        <span className="irpf-year-legend__label">Grupos en gráfico</span>
        {groups.map((group, index) => {
          const active = activeGroupIds.has(group.id);
          const keyYear = isKeyGroup(group);
          return (
            <button
              aria-pressed={active}
              className={`irpf-year-chip${active ? "" : " irpf-year-chip--muted"}${
                keyYear ? " irpf-year-chip--key" : ""
              }`}
              key={group.id}
              onClick={() => toggleGroup(group.id)}
              style={{ "--series-color": getGroupColor(group, index) } as CSSProperties}
              type="button"
            >
              <span className="irpf-year-chip__mark" aria-hidden="true" />
              <span>{group.label}</span>
              {group.years.length > 1 ? <span className="irpf-year-chip__same">misma tabla</span> : null}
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
            {visibleGroups.map((group) => {
              const index = groups.findIndex((candidate) => candidate.id === group.id);
              const keyYear = isKeyGroup(group);
              return (
                <Line
                  key={group.id}
                  dataKey={group.id}
                  name={group.label}
                  type="stepAfter"
                  stroke={getGroupColor(group, index)}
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
          {visibleGroups.map((entry) => (
            <tr key={entry.id}>
              <td>{entry.label}</td>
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
