import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { LoadingBlock } from "../components/LoadingBlock";
import { loadChartData, loadManifest } from "../lib/dataClient";

type InflationPowerRow = {
  year: number;
  annualPurchasingPowerDelta: number;
  gross2026?: number;
};

type InflationPowerPayload = {
  rows: InflationPowerRow[];
};

const REPRESENTATIVE_GROSS = 35000;

function getRepresentativeRows(rows: InflationPowerRow[]) {
  const rowsByYear = new Map<number, InflationPowerRow[]>();

  rows.forEach((row) => {
    const yearRows = rowsByYear.get(row.year) ?? [];
    yearRows.push(row);
    rowsByYear.set(row.year, yearRows);
  });

  return Array.from(rowsByYear.entries())
    .sort(([leftYear], [rightYear]) => leftYear - rightYear)
    .map(([, yearRows]) =>
      yearRows.reduce((closest, row) => {
        const closestDistance = Math.abs((closest.gross2026 ?? REPRESENTATIVE_GROSS) - REPRESENTATIVE_GROSS);
        const rowDistance = Math.abs((row.gross2026 ?? REPRESENTATIVE_GROSS) - REPRESENTATIVE_GROSS);
        return rowDistance < closestDistance ? row : closest;
      }),
    );
}

export default function EvolutionTab() {
  const [rows, setRows] = useState<InflationPowerRow[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    setError("");

    loadManifest()
      .then((manifest) => loadChartData<InflationPowerPayload>(manifest.files.charts.inflationPower))
      .then((payload) => {
        if (!cancelled) {
          setRows(payload.rows);
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la evolución.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const chartRows = useMemo(() => getRepresentativeRows(rows), [rows]);

  if (!rows.length && !error) {
    return <LoadingBlock title="Cargando evolución" message="Estamos recuperando la serie de inflación real." />;
  }

  if (error) {
    return <LoadingBlock title="No se pudo cargar la evolución" message={error} />;
  }

  return (
    <section className="evolution-tab">
      <header>
        <p>Serie comparada</p>
        <h2>Evolución e inflación real</h2>
        <p>
          Variación anual de poder adquisitivo para una muestra salarial comparable en euros de 2026.
        </p>
      </header>

      <div className="chart-frame" aria-label="Variación anual de poder adquisitivo">
        <ResponsiveContainer width="100%" height={360}>
          <BarChart data={chartRows} margin={{ top: 12, right: 20, bottom: 8, left: 8 }}>
            <CartesianGrid strokeDasharray="4 4" vertical={false} />
            <XAxis dataKey="year" />
            <YAxis tickFormatter={(value) => `${value} €`} width={84} />
            <Tooltip
              formatter={(value) => [`${Number(value).toLocaleString("es-ES")} €`, "Delta anual"]}
              labelFormatter={(label) => `Año ${label}`}
            />
            <Bar dataKey="annualPurchasingPowerDelta" fill="#8b4d18" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
