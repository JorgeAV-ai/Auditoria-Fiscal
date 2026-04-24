import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoadingBlock } from "../components/LoadingBlock";
import { loadControlData, loadManifest } from "../lib/dataClient";

type ControlRow = Record<string, string | number>;
type LoadStatus = "loading" | "success" | "error";

type ControlPayload = {
  rows: ControlRow[];
};

function formatCell(value: string | number) {
  if (typeof value === "number") {
    return Number.isInteger(value) ? value.toLocaleString("es-ES") : value.toLocaleString("es-ES");
  }

  return value;
}

export default function DataTab() {
  const [generalRows, setGeneralRows] = useState<ControlRow[]>([]);
  const [irpfRows, setIrpfRows] = useState<ControlRow[]>([]);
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
    setGeneralRows([]);
    setIrpfRows([]);

    loadManifest()
      .then((manifest) =>
        Promise.all([
          loadControlData<ControlPayload>(manifest.files.control.general),
          loadControlData<ControlPayload>(manifest.files.control.irpfTramos),
        ]),
      )
      .then(([generalPayload, irpfPayload]) => {
        if (isCurrent()) {
          setGeneralRows(generalPayload.rows);
          setIrpfRows(irpfPayload.rows);
          setStatus("success");
        }
      })
      .catch((loadError) => {
        if (isCurrent()) {
          setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los datos normativos.");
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

  const generalColumns = useMemo(() => Object.keys(generalRows[0] ?? {}), [generalRows]);
  const irpfColumns = useMemo(() => Object.keys(irpfRows[0] ?? {}), [irpfRows]);

  const retryLoad = () => loadRows();

  if (status === "loading") {
    return <LoadingBlock title="Cargando datos normativos" message="Estamos recuperando las tablas de control." />;
  }

  if (status === "error") {
    return <LoadingBlock title="No se pudieron cargar los datos" message={error} onRetry={retryLoad} />;
  }

  return (
    <section className="data-tab">
      <header>
        <p>Parámetros oficiales</p>
        <h2>Datos normativos</h2>
        <p>Tabla de control usada para contrastar mínimos, bases y porcentajes por ejercicio.</p>
      </header>

      {generalRows.length || irpfRows.length ? (
        <>
          <section className="dataset-section" aria-labelledby="control-general-heading">
            <h3 id="control-general-heading">Control general</h3>
            <ControlTable ariaLabel="Control general" columns={generalColumns} rows={generalRows} />
          </section>

          <section className="dataset-section" aria-labelledby="irpf-tramos-heading">
            <h3 id="irpf-tramos-heading">Tramos IRPF</h3>
            <ControlTable ariaLabel="Tramos IRPF" columns={irpfColumns} rows={irpfRows} />
          </section>
        </>
      ) : (
        <p role="status">No hay datos normativos publicados.</p>
      )}
    </section>
  );
}

function ControlTable({
  ariaLabel,
  columns,
  rows,
}: {
  ariaLabel: string;
  columns: string[];
  rows: ControlRow[];
}) {
  if (!rows.length) {
    return <p role="status">No hay filas publicadas para {ariaLabel.toLocaleLowerCase("es-ES")}.</p>;
  }

  return (
    <div className="data-table-wrap">
      <table className="data-table" aria-label={ariaLabel}>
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
          {rows.map((row, index) => (
            <tr key={`${row["Año"] ?? index}-${row["Nº Tramo"] ?? "general"}`}>
              {columns.map((column) => (
                <td key={column}>{formatCell(row[column])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
