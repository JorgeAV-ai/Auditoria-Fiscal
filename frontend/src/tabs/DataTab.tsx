import { useEffect, useMemo, useState } from "react";
import { LoadingBlock } from "../components/LoadingBlock";
import { loadControlData, loadManifest } from "../lib/dataClient";

type ControlRow = Record<string, string | number>;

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
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    setError("");

    loadManifest()
      .then((manifest) => loadControlData<ControlPayload>(manifest.files.control.general))
      .then((payload) => {
        if (!cancelled) {
          setRows(payload.rows);
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los datos normativos.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const columns = useMemo(() => Object.keys(rows[0] ?? {}), [rows]);

  if (!rows.length && !error) {
    return <LoadingBlock title="Cargando datos normativos" message="Estamos recuperando las tablas de control." />;
  }

  if (error) {
    return <LoadingBlock title="No se pudieron cargar los datos" message={error} />;
  }

  return (
    <section className="data-tab">
      <header>
        <p>Parámetros oficiales</p>
        <h2>Datos normativos</h2>
        <p>Tabla de control usada para contrastar mínimos, bases y porcentajes por ejercicio.</p>
      </header>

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
    </section>
  );
}
