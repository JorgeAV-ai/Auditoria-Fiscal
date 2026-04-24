import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { getYearAuditRow, loadManifest, loadYearData } from "../lib/dataClient";
import type { AuditRow, Manifest, YearData } from "../lib/types";
import { AuditResultCard } from "./AuditResultCard";
import { BreakdownCards } from "./BreakdownCards";
import { LoadingBlock } from "./LoadingBlock";

type LoadStatus = "idle" | "loading" | "loaded" | "error";

function getDefaultYear(manifest: Manifest) {
  if (manifest.years.includes(2026)) {
    return 2026;
  }
  return Math.max(...manifest.years);
}

function parseSalary(value: string) {
  const normalized = value.replace(",", ".");
  return Number(normalized);
}

export function SalaryAuditPanel() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [manifestStatus, setManifestStatus] = useState<LoadStatus>("loading");
  const [manifestError, setManifestError] = useState("");
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [salaryInput, setSalaryInput] = useState("35000");
  const [validationError, setValidationError] = useState("");
  const [yearStatus, setYearStatus] = useState<LoadStatus>("idle");
  const [yearError, setYearError] = useState("");
  const [result, setResult] = useState<AuditRow | null>(null);
  const yearCache = useRef(new Map<number, YearData>());

  const sortedYears = useMemo(() => [...(manifest?.years ?? [])].sort((a, b) => b - a), [manifest]);
  const loadingYear = yearStatus === "loading";

  const fetchManifest = () => {
    setManifestStatus("loading");
    setManifestError("");

    loadManifest()
      .then((payload) => {
        const defaultYear = getDefaultYear(payload);
        setManifest(payload);
        setSelectedYear(defaultYear);
        setResult(null);
        setManifestStatus("loaded");
      })
      .catch((error) => {
        setManifestError(error instanceof Error ? error.message : "No se pudo cargar el manifiesto.");
        setManifestStatus("error");
      });
  };

  useEffect(() => {
    fetchManifest();
  }, []);

  const validateSalary = () => {
    if (!manifest) {
      return null;
    }

    if (salaryInput.trim() === "") {
      setValidationError("Introduce un salario anual en euros enteros.");
      return null;
    }

    const salary = parseSalary(salaryInput);

    if (!Number.isInteger(salary)) {
      setValidationError("Introduce un salario anual en euros enteros.");
      return null;
    }

    if (salary < manifest.salaryRange.min || salary > manifest.salaryRange.max) {
      setValidationError(
        `El salario debe estar entre ${manifest.salaryRange.min} y ${manifest.salaryRange.max} euros.`,
      );
      return null;
    }

    setValidationError("");
    return salary;
  };

  const auditSalary = async () => {
    if (!manifest || selectedYear === null) {
      return;
    }

    setResult(null);

    const salary = validateSalary();
    if (salary === null) {
      return;
    }

    const yearPath = manifest.files.years[String(selectedYear)];
    if (!yearPath) {
      setYearError(`No hay dataset publicado para ${selectedYear}.`);
      setYearStatus("error");
      return;
    }

    setYearStatus("loading");
    setYearError("");

    try {
      const yearData = yearCache.current.get(selectedYear) ?? (await loadYearData(yearPath));
      yearCache.current.set(selectedYear, yearData);
      setResult(getYearAuditRow(yearData, salary));
      setYearStatus("loaded");
    } catch (error) {
      setResult(null);
      setYearError(error instanceof Error ? error.message : "No se pudo cargar el año seleccionado.");
      setYearStatus("error");
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void auditSalary();
  };

  if (manifestStatus === "loading") {
    return <LoadingBlock title="Cargando auditoría" message="Estamos preparando el manifiesto de datos." />;
  }

  if (manifestStatus === "error") {
    return (
      <LoadingBlock
        title="No se pudo cargar la auditoría"
        message={manifestError}
        onRetry={fetchManifest}
      />
    );
  }

  if (!manifest || selectedYear === null) {
    return null;
  }

  return (
    <section className="salary-audit-panel">
      <header>
        <p>Consulta exacta</p>
        <h2>Auditoría salarial</h2>
        <p>
          Selecciona un ejercicio y un salario bruto anual para recuperar la fila exacta del
          dataset fiscal consolidado.
        </p>
      </header>

      <form className="salary-audit-form" noValidate onSubmit={handleSubmit}>
        <label>
          Año fiscal
          <select
            disabled={loadingYear}
            value={selectedYear}
            onChange={(event) => {
              setSelectedYear(Number(event.target.value));
              setResult(null);
              setYearStatus("idle");
              setYearError("");
            }}
          >
            {sortedYears.map((year) => (
              <option value={year} key={year}>
                {year}
              </option>
            ))}
          </select>
        </label>

        <label>
          Salario bruto anual
          <input
            inputMode="numeric"
            min={manifest.salaryRange.min}
            max={manifest.salaryRange.max}
            step={manifest.salaryRange.step}
            type="number"
            disabled={loadingYear}
            value={salaryInput}
            onChange={(event) => setSalaryInput(event.target.value)}
          />
        </label>

        <button type="submit" disabled={loadingYear}>
          Auditar salario
        </button>
      </form>

      {validationError ? <p role="alert">{validationError}</p> : null}

      {loadingYear ? (
        <LoadingBlock title="Cargando año fiscal" message={`Recuperando datos exactos de ${selectedYear}.`} />
      ) : null}

      {yearStatus === "error" ? (
        <LoadingBlock title="No se pudo cargar el año" message={yearError} onRetry={() => void auditSalary()} />
      ) : null}

      {result ? (
        <>
          <AuditResultCard row={result} />
          <BreakdownCards row={result} />
          <DatasetTraceability manifest={manifest} selectedYear={selectedYear} />
        </>
      ) : null}
    </section>
  );
}

function DatasetTraceability({
  manifest,
  selectedYear,
}: {
  manifest: Manifest;
  selectedYear: number;
}) {
  const yearPath = manifest.files.years[String(selectedYear)] ?? "No publicado";
  const version = typeof manifest.version === "string" ? manifest.version.trim() : "";

  return (
    <section className="dataset-provenance" aria-labelledby="dataset-provenance-heading">
      <h3 id="dataset-provenance-heading">Trazabilidad del dataset</h3>
      {!version ? <p role="alert">Falta la versión del dataset.</p> : null}
      <dl>
        <div>
          <dt>Versión dataset</dt>
          <dd>{version || "Sin versión"}</dd>
        </div>
        <div>
          <dt>Generado</dt>
          <dd>{manifest.generatedAt}</dd>
        </div>
        <div>
          <dt>Año fiscal seleccionado</dt>
          <dd>{selectedYear}</dd>
        </div>
        <div>
          <dt>Ruta dataset anual</dt>
          <dd>{yearPath}</dd>
        </div>
      </dl>
    </section>
  );
}
