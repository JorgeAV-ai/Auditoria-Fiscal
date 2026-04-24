# Datos Normativos Deltas e IRPF Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve the `Datos` tab so `Control general` reads as a year-first delta audit matrix and `Tramos IRPF` includes an explanatory step chart.

**Architecture:** Keep the `Datos` tab lazy-loaded and data-backed by the existing static control JSON files. Add a small model module for column ordering, delta computation, impact classification, and IRPF chart transformation, then keep rendering responsibilities in focused React components.

**Tech Stack:** Vite, React, TypeScript, Vitest, Testing Library, Recharts, static JSON from `frontend/public/data`.

---

## Scope

This plan only changes the frontend `Datos` tab presentation. It does not modify the Python generator, generated JSON files, salary audit flow, GitHub Pages workflow, or backend architecture.

## File Structure

- Create `frontend/src/tabs/dataTabModel.ts`: pure functions and types for control table column ordering, deltas, worker-impact classification, and IRPF step-series transformation.
- Create `frontend/src/tabs/dataTabModel.test.ts`: unit tests for those pure functions.
- Create `frontend/src/tabs/ControlGeneralTable.tsx`: renders the year-first control table with value and delta badges.
- Create `frontend/src/tabs/IrpfBracketChart.tsx`: renders the IRPF step chart plus accessible summary table.
- Modify `frontend/src/tabs/DataTab.tsx`: wires model/components into loaded data flow while preserving loading/error/retry behavior.
- Modify `frontend/src/tabs/DataTab.test.tsx`: integration tests for deltas, year-first column, and IRPF chart section.
- Modify `frontend/src/styles.css`: styles for delta badges, impact legend, and IRPF chart frame.

---

### Task 1: Add Data Tab Model Helpers

**Files:**
- Create: `frontend/src/tabs/dataTabModel.ts`
- Create: `frontend/src/tabs/dataTabModel.test.ts`

- [ ] **Step 1: Write failing tests for column ordering, deltas, and impact classification**

Create `frontend/src/tabs/dataTabModel.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  buildControlGeneralRows,
  buildIrpfStepSeries,
  getControlGeneralColumns,
  getDeltaImpact,
} from "./dataTabModel";

const controlRows = [
  {
    "Art.20 Red. Máxima": 4080,
    "Año": 2012,
    "Base Máx. Anual": 39150,
    "MEI Empleado %": 0,
    "Mín. Exento Retención": 11162,
    "SS Empleado %": 6.35,
  },
  {
    "Art.20 Red. Máxima": 3700,
    "Año": 2015,
    "Base Máx. Anual": 43272,
    "MEI Empleado %": 0,
    "Mín. Exento Retención": 12000,
    "SS Empleado %": 6.35,
  },
  {
    "Art.20 Red. Máxima": 7302,
    "Año": 2026,
    "Base Máx. Anual": 61214.4,
    "MEI Empleado %": 0.15,
    "Mín. Exento Retención": 15876,
    "SS Empleado %": 6.35,
  },
];

const irpfRows = [
  { "Año": 2012, "Nº Tramo": 1, "Hasta Base": 17707, "Tipo %": 24.75 },
  { "Año": 2012, "Nº Tramo": 2, "Hasta Base": "En adelante", "Tipo %": 30 },
  { "Año": 2018, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 19 },
  { "Año": 2018, "Nº Tramo": 2, "Hasta Base": "En adelante", "Tipo %": 24 },
  { "Año": 2026, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 19 },
  { "Año": 2026, "Nº Tramo": 2, "Hasta Base": 20200, "Tipo %": 24 },
  { "Año": 2026, "Nº Tramo": 3, "Hasta Base": "En adelante", "Tipo %": 30 },
];

describe("dataTabModel", () => {
  it("moves Año to the first control-general column", () => {
    expect(getControlGeneralColumns(controlRows)[0]).toBe("Año");
  });

  it("classifies worker impact deltas", () => {
    expect(getDeltaImpact("Mín. Exento Retención", 838)).toBe("positive");
    expect(getDeltaImpact("MEI Empleado %", 0.15)).toBe("negative");
    expect(getDeltaImpact("Base Máx. Anual", 4122)).toBe("conditional");
    expect(getDeltaImpact("SS Empleado %", 0)).toBe("neutral");
    expect(getDeltaImpact("Campo desconocido", 10)).toBe("neutral");
  });

  it("builds control rows with previous-year deltas", () => {
    const rows = buildControlGeneralRows(controlRows);
    expect(rows[0].cells["Mín. Exento Retención"].delta).toBeNull();
    expect(rows[1].cells["Mín. Exento Retención"].delta?.amount).toBe(838);
    expect(rows[1].cells["Mín. Exento Retención"].delta?.impact).toBe("positive");
    expect(rows[2].cells["MEI Empleado %"].delta?.impact).toBe("negative");
    expect(rows[2].cells["Base Máx. Anual"].delta?.impact).toBe("conditional");
  });

  it("builds default IRPF step series for 2012, 2018, and 2026", () => {
    const series = buildIrpfStepSeries(irpfRows);
    expect(series.map((entry) => entry.year)).toEqual([2012, 2018, 2026]);
    expect(series[0].points[0]).toEqual({ base: 0, rate: 24.75 });
    expect(series[2].points.at(-1)).toEqual({ base: 300000, rate: 30 });
  });
});
```

- [ ] **Step 2: Run model tests and verify they fail**

Run:

```bash
cd frontend
npm test -- --run src/tabs/dataTabModel.test.ts
```

Expected: fail because `dataTabModel.ts` does not exist.

- [ ] **Step 3: Implement model helpers**

Create `frontend/src/tabs/dataTabModel.ts`:

```ts
export type ControlRow = Record<string, string | number>;
export type DeltaImpact = "positive" | "negative" | "conditional" | "neutral";

export type ControlCell = {
  value: string | number;
  delta: null | {
    amount: number;
    impact: DeltaImpact;
  };
};

export type ControlGeneralDisplayRow = {
  year: number;
  cells: Record<string, ControlCell>;
};

export type IrpfRow = {
  "Año": number;
  "Nº Tramo": number;
  "Hasta Base": string | number;
  "Tipo %": number;
};

export type IrpfStepSeries = {
  year: number;
  points: Array<{ base: number; rate: number }>;
};

const DIRECT_IMPROVEMENT_FIELDS = new Set([
  "Mín. Exento Retención",
  "Mín. Contribuyente",
  "Gastos Fijos Art.19",
  "Art.20 Red. Máxima",
  "Art.20 Red. Mínima",
  "Art.20 Umbral Inf",
  "Art.20 Umbral Sup",
]);

const DIRECT_BURDEN_FIELDS = new Set(["SS Empleado %", "MEI Empleado %"]);
const CONDITIONAL_FIELDS = new Set(["Base Máx. Anual", "SS Empleador %", "MEI Empleador %"]);

const DEFAULT_IRPF_YEARS = [2012, 2018, 2026];
const OPEN_ENDED_BASE = 300000;

function isNumber(value: string | number | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function getYear(row: ControlRow) {
  const year = row["Año"];
  return typeof year === "number" ? year : Number(year);
}

export function getControlGeneralColumns(rows: ControlRow[]) {
  const columns = Object.keys(rows[0] ?? {});
  return ["Año", ...columns.filter((column) => column !== "Año")];
}

export function getDeltaImpact(field: string, delta: number): DeltaImpact {
  if (delta === 0) {
    return "neutral";
  }

  if (CONDITIONAL_FIELDS.has(field)) {
    return "conditional";
  }

  if (DIRECT_IMPROVEMENT_FIELDS.has(field)) {
    return delta > 0 ? "positive" : "negative";
  }

  if (DIRECT_BURDEN_FIELDS.has(field)) {
    return delta > 0 ? "negative" : "positive";
  }

  return "neutral";
}

export function buildControlGeneralRows(rows: ControlRow[]): ControlGeneralDisplayRow[] {
  const orderedRows = [...rows].sort((left, right) => getYear(left) - getYear(right));
  const columns = getControlGeneralColumns(orderedRows).filter((column) => column !== "Año");

  return orderedRows.map((row, rowIndex) => {
    const previousRow = orderedRows[rowIndex - 1];
    const cells = columns.reduce<Record<string, ControlCell>>((currentCells, column) => {
      const value = row[column];
      const previousValue = previousRow?.[column];
      const deltaAmount = isNumber(value) && isNumber(previousValue) ? value - previousValue : null;

      currentCells[column] = {
        value,
        delta: deltaAmount === null ? null : { amount: deltaAmount, impact: getDeltaImpact(column, deltaAmount) },
      };
      return currentCells;
    }, {});

    return { year: getYear(row), cells };
  });
}

export function buildIrpfStepSeries(rows: IrpfRow[], years = DEFAULT_IRPF_YEARS): IrpfStepSeries[] {
  const availableYears = new Set(rows.map((row) => row["Año"]));
  return years
    .filter((year) => availableYears.has(year))
    .map((year) => {
      const yearRows = rows
        .filter((row) => row["Año"] === year)
        .sort((left, right) => left["Nº Tramo"] - right["Nº Tramo"]);

      const points = yearRows.flatMap((row, index) => {
        const base = row["Hasta Base"] === "En adelante" ? OPEN_ENDED_BASE : Number(row["Hasta Base"]);
        const previousBase = index === 0 ? 0 : Number(yearRows[index - 1]["Hasta Base"]);
        const safePreviousBase = Number.isFinite(previousBase) ? previousBase : 0;
        return [
          { base: safePreviousBase, rate: row["Tipo %"] },
          { base, rate: row["Tipo %"] },
        ];
      });

      return { year, points };
    });
}
```

- [ ] **Step 4: Run model tests and verify they pass**

Run:

```bash
cd frontend
npm test -- --run src/tabs/dataTabModel.test.ts
```

Expected: pass.

- [ ] **Step 5: Commit model helpers**

```bash
git add frontend/src/tabs/dataTabModel.ts frontend/src/tabs/dataTabModel.test.ts
git commit -m "feat: add datos normativos model helpers"
```

---

### Task 2: Render Control General With Year-First Delta Audit Table

**Files:**
- Create: `frontend/src/tabs/ControlGeneralTable.tsx`
- Modify: `frontend/src/tabs/DataTab.tsx`
- Modify: `frontend/src/tabs/DataTab.test.tsx`
- Modify: `frontend/src/styles.css`

- [ ] **Step 1: Add failing DataTab UI test for year-first columns and delta badges**

Append this test to `frontend/src/tabs/DataTab.test.tsx`:

```tsx
it("renders Control General with Año first and worker-impact deltas", async () => {
  mockedLoadManifest.mockResolvedValue({
    schema: "auditoria-fiscal-manifest-v1",
    version: "1",
    generatedAt: "2026-04-24T00:00:00Z",
    years: [2026],
    salaryRange: { min: 0, max: 100000, step: 1 },
    files: {
      summary: "summary.json",
      years: {},
      charts: {},
      control: { general: "control/general.json", irpfTramos: "control/irpf-tramos.json" },
    },
  });
  mockedLoadControlData
    .mockResolvedValueOnce({
      rows: [
        { "Año": 2025, "Mín. Exento Retención": 14000, "MEI Empleado %": 0.13, "Base Máx. Anual": 58914 },
        { "Año": 2026, "Mín. Exento Retención": 15876, "MEI Empleado %": 0.15, "Base Máx. Anual": 61214.4 },
      ],
    })
    .mockResolvedValueOnce({ rows: [{ "Año": 2026, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 19 }] });

  render(<DataTab />);

  const table = await screen.findByRole("table", { name: "Control general" });
  const headers = within(table).getAllByRole("columnheader").map((header) => header.textContent);
  expect(headers[0]).toBe("Año");
  expect(screen.getByText("+1876 mejora")).toHaveClass("delta-badge--positive");
  expect(screen.getByText("+0,02 carga")).toHaveClass("delta-badge--negative");
  expect(screen.getByText("+2300,4 condicional")).toHaveClass("delta-badge--conditional");
});
```

Also import `within` at the top if missing:

```tsx
import { render, screen, waitFor, within } from "@testing-library/react";
```

- [ ] **Step 2: Run DataTab test and verify it fails**

Run:

```bash
cd frontend
npm test -- --run src/tabs/DataTab.test.tsx
```

Expected: fail because no delta badges or year-first table exist.

- [ ] **Step 3: Add ControlGeneralTable component**

Create `frontend/src/tabs/ControlGeneralTable.tsx`:

```tsx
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
        <li><span className="impact-dot impact-dot--positive" /> Verde: mejora directa</li>
        <li><span className="impact-dot impact-dot--negative" /> Rojo: mayor carga directa</li>
        <li><span className="impact-dot impact-dot--conditional" /> Ámbar: impacto condicionado</li>
        <li><span className="impact-dot impact-dot--neutral" /> Gris: sin cambio o no evaluable</li>
      </ul>

      <div className="data-table-wrap">
        <table className="data-table data-table--delta" aria-label="Control general">
          <thead>
            <tr>
              {columns.map((column) => (
                <th scope="col" key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayRows.map((row) => (
              <tr key={row.year}>
                <th scope="row">{row.year}</th>
                {columns.filter((column) => column !== "Año").map((column) => {
                  const cell = row.cells[column];
                  const delta = cell.delta;
                  const impact = delta?.impact ?? "neutral";
                  return (
                    <td key={column}>
                      <span className="cell-value">{formatValue(cell.value)}</span>
                      <span className={`delta-badge delta-badge--${impact}`} aria-label={impactLabel(impact)}>
                        {formatDeltaBadge(delta)}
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
```

- [ ] **Step 4: Wire ControlGeneralTable into DataTab**

Modify `frontend/src/tabs/DataTab.tsx`:

```tsx
import { ControlGeneralTable } from "./ControlGeneralTable";
```

Replace the `Control general` section body:

```tsx
<section className="dataset-section" aria-labelledby="control-general-heading">
  <h3 id="control-general-heading">Control general</h3>
  <ControlGeneralTable rows={generalRows} />
</section>
```

Keep `ControlTable` for `Tramos IRPF`.

- [ ] **Step 5: Add delta and legend CSS**

Append to `frontend/src/styles.css`:

```css
.impact-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
  color: #51432b;
  font-size: 0.88rem;
}

.impact-legend li {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  border: 1px solid rgba(22, 23, 15, 0.12);
  border-radius: 999px;
  padding: 6px 10px;
  background: rgba(255, 250, 240, 0.78);
}

.impact-dot {
  width: 9px;
  height: 9px;
  border-radius: 999px;
}

.impact-dot--positive,
.delta-badge--positive {
  --delta-bg: #dcefdc;
  --delta-fg: #285c2b;
}

.impact-dot--negative,
.delta-badge--negative {
  --delta-bg: #f3dddd;
  --delta-fg: #8d2525;
}

.impact-dot--conditional,
.delta-badge--conditional {
  --delta-bg: #f2dfb7;
  --delta-fg: #744f12;
}

.impact-dot--neutral,
.delta-badge--neutral {
  --delta-bg: #e7e1d4;
  --delta-fg: #675f4e;
}

.impact-dot,
.delta-badge {
  background: var(--delta-bg);
  color: var(--delta-fg);
}

.data-table--delta th:first-child,
.data-table--delta td:first-child {
  min-width: 86px;
}

.data-table--delta tbody th {
  position: sticky;
  left: 0;
  z-index: 1;
  border-bottom: 1px solid rgba(22, 23, 15, 0.12);
  padding: 12px 14px;
  color: var(--ink);
  background: #fffaf0;
  text-align: left;
  white-space: nowrap;
}

.cell-value {
  display: block;
  font-variant-numeric: tabular-nums;
}

.delta-badge {
  display: inline-block;
  margin-top: 6px;
  border-radius: 999px;
  padding: 3px 8px;
  font-size: 0.74rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  white-space: nowrap;
}
```

- [ ] **Step 6: Run DataTab tests and verify they pass**

Run:

```bash
cd frontend
npm test -- --run src/tabs/DataTab.test.tsx
```

Expected: pass.

- [ ] **Step 7: Commit Control General delta table**

```bash
git add frontend/src/tabs/ControlGeneralTable.tsx frontend/src/tabs/DataTab.tsx frontend/src/tabs/DataTab.test.tsx frontend/src/styles.css
git commit -m "feat: add control general delta audit table"
```

---

### Task 3: Add IRPF Step Chart Above Tramos Table

**Files:**
- Create: `frontend/src/tabs/IrpfBracketChart.tsx`
- Modify: `frontend/src/tabs/DataTab.tsx`
- Modify: `frontend/src/tabs/DataTab.test.tsx`
- Modify: `frontend/src/styles.css`

- [ ] **Step 1: Add failing DataTab UI test for IRPF step chart**

Append this test to `frontend/src/tabs/DataTab.test.tsx`:

```tsx
it("renders an IRPF step chart summary for representative years", async () => {
  mockedLoadManifest.mockResolvedValue({
    schema: "auditoria-fiscal-manifest-v1",
    version: "1",
    generatedAt: "2026-04-24T00:00:00Z",
    years: [2026],
    salaryRange: { min: 0, max: 100000, step: 1 },
    files: {
      summary: "summary.json",
      years: {},
      charts: {},
      control: { general: "control/general.json", irpfTramos: "control/irpf-tramos.json" },
    },
  });
  mockedLoadControlData
    .mockResolvedValueOnce({ rows: [{ "Año": 2026, "Mín. Exento Retención": 15876 }] })
    .mockResolvedValueOnce({
      rows: [
        { "Año": 2012, "Nº Tramo": 1, "Hasta Base": 17707, "Tipo %": 24.75 },
        { "Año": 2012, "Nº Tramo": 2, "Hasta Base": "En adelante", "Tipo %": 30 },
        { "Año": 2018, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 19 },
        { "Año": 2018, "Nº Tramo": 2, "Hasta Base": "En adelante", "Tipo %": 24 },
        { "Año": 2026, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 19 },
        { "Año": 2026, "Nº Tramo": 2, "Hasta Base": "En adelante", "Tipo %": 24 },
      ],
    });

  render(<DataTab />);

  expect(await screen.findByRole("heading", { name: "Mapa de tramos IRPF" })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Gráfica escalonada de tramos IRPF" })).toBeInTheDocument();
  expect(screen.getByRole("table", { name: "Resumen accesible de tramos IRPF" })).toBeInTheDocument();
  expect(screen.getByText("2012")).toBeInTheDocument();
  expect(screen.getByText("2018")).toBeInTheDocument();
  expect(screen.getByText("2026")).toBeInTheDocument();
});
```

Ensure `DataTab.test.tsx` mocks Recharts if it does not already. Add near the top:

```tsx
vi.mock("recharts", () => ({
  CartesianGrid: () => null,
  Legend: () => null,
  Line: () => null,
  LineChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));
```

- [ ] **Step 2: Run DataTab test and verify it fails**

Run:

```bash
cd frontend
npm test -- --run src/tabs/DataTab.test.tsx
```

Expected: fail because `Mapa de tramos IRPF` does not exist.

- [ ] **Step 3: Add IrpfBracketChart component**

Create `frontend/src/tabs/IrpfBracketChart.tsx`:

```tsx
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
import { buildIrpfStepSeries, type IrpfRow } from "./dataTabModel";

const SERIES_COLORS: Record<number, string> = {
  2012: "#8d2525",
  2018: "#744f12",
  2026: "#285c2b",
};

function buildChartRows(series: ReturnType<typeof buildIrpfStepSeries>) {
  const bases = Array.from(new Set(series.flatMap((entry) => entry.points.map((point) => point.base)))).sort(
    (left, right) => left - right,
  );

  return bases.map((base) => {
    const row: Record<string, number> = { base };
    series.forEach((entry) => {
      const matchingPoint = entry.points.find((point) => point.base === base);
      if (matchingPoint) {
        row[String(entry.year)] = matchingPoint.rate;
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
```

- [ ] **Step 4: Wire IrpfBracketChart into DataTab**

Modify `frontend/src/tabs/DataTab.tsx`:

```tsx
import { IrpfBracketChart } from "./IrpfBracketChart";
import type { IrpfRow } from "./dataTabModel";
```

Inside the `Tramos IRPF` section, before the table:

```tsx
<IrpfBracketChart rows={irpfRows as IrpfRow[]} />
<ControlTable ariaLabel="Tramos IRPF" columns={irpfColumns} rows={irpfRows} />
```

- [ ] **Step 5: Add IRPF chart CSS**

Append to `frontend/src/styles.css`:

```css
.irpf-chart-section {
  display: grid;
  gap: 14px;
  margin-bottom: 20px;
}

.irpf-chart-section > p {
  margin: 0;
  max-width: 760px;
  color: #5a533f;
}

.irpf-step-chart {
  background:
    linear-gradient(180deg, rgba(116, 79, 18, 0.08), transparent 42%),
    #fffaf0;
}
```

- [ ] **Step 6: Run DataTab tests and verify they pass**

Run:

```bash
cd frontend
npm test -- --run src/tabs/DataTab.test.tsx
```

Expected: pass.

- [ ] **Step 7: Commit IRPF chart**

```bash
git add frontend/src/tabs/IrpfBracketChart.tsx frontend/src/tabs/DataTab.tsx frontend/src/tabs/DataTab.test.tsx frontend/src/styles.css
git commit -m "feat: add irpf bracket step chart"
```

---

### Task 4: Full Verification, Browser Check, And GitHub Pages Build

**Files:**
- Modify only if verification exposes issues.

- [ ] **Step 1: Run full frontend tests**

Run:

```bash
cd frontend
npm test -- --run
```

Expected: all tests pass.

- [ ] **Step 2: Run normal build**

Run:

```bash
cd frontend
npm run build
```

Expected: Vite build passes.

- [ ] **Step 3: Run GitHub Pages build**

Run:

```bash
cd frontend
npm run build:pages
```

Expected: Vite build passes and `dist/index.html` contains `/Auditoria-Fiscal/assets/`.

- [ ] **Step 4: Verify in browser locally**

Run if the dev server is not already active:

```bash
cd frontend
npm run dev -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173/`, click `Datos`, and verify:

- `Control general` shows `Año` as first column.
- Delta badges render green, red, amber, and neutral where applicable, with visible labels such as `mejora`, `carga`, `condicional`, `sin cambio`, and `año base`.
- `Tramos IRPF` includes `Mapa de tramos IRPF` above the table.
- Existing table remains available below the chart.

- [ ] **Step 5: Clean build artifacts**

```bash
rm -rf frontend/dist
find frontend -name '*.tsbuildinfo' -type f -delete
```

Do not remove `frontend/node_modules` if the local dev server is still being used.

- [ ] **Step 6: Commit verification fixes only if any were needed**

If Task 4 required fixes:

```bash
git add <changed-files>
git commit -m "fix: stabilize datos normativos enhancements"
```

If no fixes were needed, do not create an empty commit.

---

## Self-Review Checklist

- Spec coverage: Control General year-first table, deltas, worker-impact colors, visible semantic delta labels, amber `Base Máx. Anual`, IRPF chart, preserved table, tests, builds, and GitHub Pages build are all covered.
- Placeholder scan: no `TBD`, `TODO`, or underspecified implementation steps are present.
- Type consistency: `ControlRow`, `IrpfRow`, `DeltaImpact`, `ControlGeneralDisplayRow`, and `IrpfStepSeries` are defined before use and reused consistently.
- Scope check: no backend, no generated JSON changes, no salary audit changes.
