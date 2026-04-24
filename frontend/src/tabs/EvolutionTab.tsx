import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

type NetVsGrossRow = {
  year: number;
  gross2026: number;
  net2026: number;
  netReal: number;
};

type BurdenBreakdownRow = {
  year: number;
  gross2026: number;
  irpf: number;
  workerSocial: number;
};

type RowsPayload<T> = {
  rows: T[];
};

type LoadStatus = "loading" | "success" | "error";

const REPRESENTATIVE_GROSS = 35000;

function getRepresentativeRows<T extends { year: number; gross2026?: number }>(rows: T[]) {
  const rowsByYear = new Map<number, T[]>();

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
  const [inflationRows, setInflationRows] = useState<InflationPowerRow[]>([]);
  const [netVsGrossRows, setNetVsGrossRows] = useState<NetVsGrossRow[]>([]);
  const [burdenRows, setBurdenRows] = useState<BurdenBreakdownRow[]>([]);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [error, setError] = useState("");
  const mountedRef = useRef(false);
  const requestIdRef = useRef(0);

  const loadRows = useCallback(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const isCurrent = () => mountedRef.current && requestIdRef.current === requestId;

    setStatus("loading");
    setError("");
    setInflationRows([]);
    setNetVsGrossRows([]);
    setBurdenRows([]);

    loadManifest()
      .then((manifest) =>
        Promise.all([
          loadChartData<InflationPowerPayload>(manifest.files.charts.inflationPower),
          loadChartData<RowsPayload<NetVsGrossRow>>(manifest.files.charts.netVsGross),
          loadChartData<RowsPayload<BurdenBreakdownRow>>(manifest.files.charts.burdenBreakdown),
        ]),
      )
      .then(([inflationPayload, netVsGrossPayload, burdenPayload]) => {
        if (isCurrent()) {
          setInflationRows(inflationPayload.rows);
          setNetVsGrossRows(netVsGrossPayload.rows);
          setBurdenRows(burdenPayload.rows);
          setStatus("success");
        }
      })
      .catch((loadError) => {
        if (isCurrent()) {
          setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la evolución.");
          setStatus("error");
        }
      });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    loadRows();

    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, [loadRows]);

  const chartRows = useMemo(() => getRepresentativeRows(inflationRows), [inflationRows]);
  const netVsGrossSummaryRows = useMemo(() => getRepresentativeRows(netVsGrossRows), [netVsGrossRows]);
  const burdenSummaryRows = useMemo(() => getRepresentativeRows(burdenRows), [burdenRows]);
  const retryLoad = () => loadRows();

  if (status === "loading") {
    return <LoadingBlock title="Cargando evolución" message="Estamos recuperando la serie de inflación real." />;
  }

  if (status === "error") {
    return <LoadingBlock title="No se pudo cargar la evolución" message={error} onRetry={retryLoad} />;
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

      {chartRows.length ? (
        <>
          <div
            className="chart-frame"
            role="img"
            aria-label="Gráfico de barras de variación anual de poder adquisitivo"
            aria-describedby="inflation-power-summary"
          >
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

          <table
            id="inflation-power-summary"
            className="visually-hidden"
            aria-label="Resumen accesible de inflación real"
          >
            <thead>
              <tr>
                <th scope="col">Año</th>
                <th scope="col">Delta anual</th>
              </tr>
            </thead>
            <tbody>
              {chartRows.map((row) => (
                <tr key={row.year}>
                  <td>{row.year}</td>
                  <td>{`${row.annualPurchasingPowerDelta.toLocaleString("es-ES")} €`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p role="status">No hay serie de inflación publicada.</p>
      )}

      <section className="dataset-section" aria-labelledby="net-vs-gross-heading">
        <h3 id="net-vs-gross-heading">Neto vs bruto</h3>
        {netVsGrossSummaryRows.length ? (
          <div className="data-table-wrap">
            <table className="data-table data-table--compact" aria-label="Resumen de neto vs bruto">
              <thead>
                <tr>
                  <th scope="col">Año</th>
                  <th scope="col">Bruto 2026</th>
                  <th scope="col">Neto 2026</th>
                  <th scope="col">Neto real</th>
                </tr>
              </thead>
              <tbody>
                {netVsGrossSummaryRows.map((row) => (
                  <tr key={row.year}>
                    <td>{row.year}</td>
                    <td>{`${row.gross2026.toLocaleString("es-ES")} €`}</td>
                    <td>{`${row.net2026.toLocaleString("es-ES")} €`}</td>
                    <td>{`${row.netReal.toLocaleString("es-ES")} €`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p role="status">No hay serie de neto vs bruto publicada.</p>
        )}
      </section>

      <section className="dataset-section" aria-labelledby="burden-breakdown-heading">
        <h3 id="burden-breakdown-heading">Carga fiscal por salario</h3>
        {burdenSummaryRows.length ? (
          <div className="data-table-wrap">
            <table className="data-table data-table--compact" aria-label="Resumen de carga fiscal">
              <thead>
                <tr>
                  <th scope="col">Año</th>
                  <th scope="col">Bruto 2026</th>
                  <th scope="col">IRPF</th>
                  <th scope="col">SS trabajador</th>
                </tr>
              </thead>
              <tbody>
                {burdenSummaryRows.map((row) => (
                  <tr key={row.year}>
                    <td>{row.year}</td>
                    <td>{`${row.gross2026.toLocaleString("es-ES")} €`}</td>
                    <td>{`${row.irpf.toLocaleString("es-ES")} €`}</td>
                    <td>{`${row.workerSocial.toLocaleString("es-ES")} €`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p role="status">No hay desglose de carga fiscal publicado.</p>
        )}
      </section>
    </section>
  );
}
