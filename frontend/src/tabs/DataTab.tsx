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
  const [rows, setRows] = useState<ControlRow[]>([]);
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
    setRows([]);

    loadManifest()
      .then((manifest) => loadControlData<ControlPayload>(manifest.files.control.general))
      .then((payload) => {
        if (isCurrent()) {
          setRows(payload.rows);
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

  const columns = useMemo(() => Object.keys(rows[0] ?? {}), [rows]);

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

      {rows.length ? (
        <div className="data-table-wrap">
          <table className="data-table">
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
                <tr key={`${row["Año"] ?? index}`}>
                  {columns.map((column) => (
                    <td key={column}>{formatCell(row[column])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p role="status">No hay datos normativos publicados.</p>
      )}
    </section>
  );
}
