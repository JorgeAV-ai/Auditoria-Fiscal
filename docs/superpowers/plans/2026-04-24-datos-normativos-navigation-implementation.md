# Datos Normativos Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `Datos` easier to navigate by adding internal subtabs, a default findings summary, a more prominent IRPF chart section, and clearer mobile affordance for the top-level folder tabs.

**Architecture:** Keep the existing static-data flow and main lazy-loaded `Datos` tab. Extend `dataTabModel.ts` with pure finding-generation helpers, then add focused React components for local subnavigation and summary cards. CSS changes preserve the fiscal case-file aesthetic while improving narrow viewport tab affordance.

**Tech Stack:** Vite, React, TypeScript, Vitest, Testing Library, Recharts, static JSON from `frontend/public/data`.

---

## Scope

This plan only changes frontend presentation and local UI state. It does not change generated JSON, data loading URLs, GitHub Pages configuration, backend architecture, or the salary audit calculator.

## File Structure

- Modify `frontend/src/tabs/dataTabModel.ts`: add `NormativeFinding`, `buildNormativeFindings`, and formatting metadata used by `Resumen`.
- Modify `frontend/src/tabs/dataTabModel.test.ts`: unit tests for latest-vs-previous findings, non-numeric `no evaluable`, and conditional base-cap explanation.
- Create `frontend/src/tabs/DataSubTabs.tsx`: small local tab component without lazy-load status badges.
- Create `frontend/src/tabs/NormativeFindings.tsx`: summary card grid for generated findings.
- Modify `frontend/src/tabs/DataTab.tsx`: render internal subtabs with `Resumen` default, move current sections into their subtab panels, keep all data loaded once.
- Modify `frontend/src/tabs/DataTab.test.tsx`: UI tests for default `Resumen`, subtab switching, findings labels, and IRPF chart/table order.
- Modify `frontend/src/styles.css`: top-level tab scroll affordance on narrow viewports, internal subtab styling, findings cards, and stronger IRPF chart presentation.

---

### Task 1: Add Normative Finding Model Helpers

**Files:**
- Modify: `frontend/src/tabs/dataTabModel.ts`
- Modify: `frontend/src/tabs/dataTabModel.test.ts`

- [ ] **Step 1: Write failing unit tests for findings**

Append these tests to `frontend/src/tabs/dataTabModel.test.ts`:

```ts
import type { DeltaImpact } from "./dataTabModel";
```

Add `buildNormativeFindings` to the existing import list:

```ts
import {
  buildControlGeneralRows,
  buildIrpfStepSeries,
  buildNormativeFindings,
  getControlGeneralColumns,
  getDeltaImpact,
} from "./dataTabModel";
```

Append these test cases inside `describe("dataTabModel", () => { ... })`:

```ts
  it("builds latest-vs-previous normative findings", () => {
    const findings = buildNormativeFindings([
      {
        "Año": 2025,
        "MEI Empleado %": 0.13,
        "Base Máx. Anual": 58914,
        "Mín. Exento Retención": 15876,
        "Art.20 Red. Máxima": 7302,
      },
      {
        "Año": 2026,
        "MEI Empleado %": 0.15,
        "Base Máx. Anual": 61214.4,
        "Mín. Exento Retención": 15876,
        "Art.20 Red. Máxima": 7302,
      },
    ]);

    expect(findings.map((finding) => finding.title)).toEqual([
      "MEI trabajador",
      "Base máxima anual",
      "Mínimo exento retención",
      "Art.20 Red. Máxima",
    ]);
    expect(findings[0]).toMatchObject({
      currentYear: 2026,
      previousYear: 2025,
      currentValue: "0,15",
      deltaLabel: "+0,02 carga",
      impact: "negative" satisfies DeltaImpact,
    });
    expect(findings[1].impact).toBe("conditional");
    expect(findings[1].description).toContain("por encima de la base anterior");
    expect(findings[2].deltaLabel).toBe("sin cambio");
  });

  it("marks non-numeric latest or previous finding values as no evaluable", () => {
    const findings = buildNormativeFindings([
      { "Año": 2017, "Art.20 Red. Máxima": 3700, "MEI Empleado %": 0, "Base Máx. Anual": 45014.4, "Mín. Exento Retención": 12000 },
      { "Año": 2018, "Art.20 Red. Máxima": "Transitorio", "MEI Empleado %": 0, "Base Máx. Anual": 45014.4, "Mín. Exento Retención": 12643 },
    ]);

    expect(findings.find((finding) => finding.title === "Art.20 Red. Máxima")).toMatchObject({
      currentValue: "Transitorio",
      deltaLabel: "no evaluable",
      impact: "neutral" satisfies DeltaImpact,
    });
  });
```

- [ ] **Step 2: Run the model test and verify it fails**

Run:

```bash
cd frontend
npm test -- --run src/tabs/dataTabModel.test.ts
```

Expected: FAIL because `buildNormativeFindings` is not exported.

- [ ] **Step 3: Implement finding types and helpers**

Append this implementation to `frontend/src/tabs/dataTabModel.ts` after `buildControlGeneralRows` and before `buildIrpfStepSeries`:

```ts
export type NormativeFinding = {
  id: string;
  title: string;
  field: string;
  currentYear: number;
  previousYear: number;
  currentValue: string;
  deltaLabel: string;
  impact: DeltaImpact;
  description: string;
};

type FindingDefinition = {
  id: string;
  title: string;
  field: string;
  description: (context: {
    amount: number | null;
    impact: DeltaImpact;
    currentYear: number;
    previousYear: number;
  }) => string;
};

const FINDING_DEFINITIONS: FindingDefinition[] = [
  {
    id: "mei-worker",
    title: "MEI trabajador",
    field: "MEI Empleado %",
    description: ({ amount, currentYear, previousYear }) =>
      amount === null
        ? `No hay comparación numérica fiable entre ${previousYear} y ${currentYear}.`
        : amount === 0
          ? `La cotización MEI del trabajador no cambia frente a ${previousYear}.`
          : `La cotización MEI del trabajador ${amount > 0 ? "sube" : "baja"} frente a ${previousYear}.`,
  },
  {
    id: "max-base",
    title: "Base máxima anual",
    field: "Base Máx. Anual",
    description: ({ amount, currentYear, previousYear }) =>
      amount === null
        ? `No hay comparación numérica fiable entre ${previousYear} y ${currentYear}.`
        : amount === 0
          ? `La base máxima anual no cambia frente a ${previousYear}.`
          : `Impacto condicionado para salarios por encima de la base anterior de ${previousYear}.`,
  },
  {
    id: "withholding-minimum",
    title: "Mínimo exento retención",
    field: "Mín. Exento Retención",
    description: ({ amount, currentYear, previousYear }) =>
      amount === null
        ? `No hay comparación numérica fiable entre ${previousYear} y ${currentYear}.`
        : amount === 0
          ? `El mínimo exento de retención se mantiene frente a ${previousYear}.`
          : `El mínimo exento de retención ${amount > 0 ? "sube" : "baja"} frente a ${previousYear}.`,
  },
  {
    id: "article-20-max",
    title: "Art.20 Red. Máxima",
    field: "Art.20 Red. Máxima",
    description: ({ amount, currentYear, previousYear }) =>
      amount === null
        ? `No hay comparación numérica fiable entre ${previousYear} y ${currentYear}.`
        : amount === 0
          ? `La reducción máxima del artículo 20 se mantiene frente a ${previousYear}.`
          : `La reducción máxima del artículo 20 ${amount > 0 ? "sube" : "baja"} frente a ${previousYear}.`,
  },
];

function formatNumber(value: number) {
  return value.toLocaleString("es-ES", { maximumFractionDigits: 2 });
}

function formatAnyValue(value: string | number | undefined) {
  return typeof value === "number" ? formatNumber(value) : (value ?? "");
}

function formatFindingDelta(delta: number | null, impact: DeltaImpact) {
  if (delta === null) {
    return "no evaluable";
  }
  if (delta === 0) {
    return "sin cambio";
  }
  const sign = delta > 0 ? "+" : "";
  const impactText: Record<DeltaImpact, string> = {
    positive: "mejora",
    negative: "carga",
    conditional: "condicional",
    neutral: "no evaluable",
  };
  return `${sign}${formatNumber(delta)} ${impactText[impact]}`;
}

export function buildNormativeFindings(rows: ControlRow[]): NormativeFinding[] {
  const orderedRows = [...rows].sort((left, right) => getYear(left) - getYear(right));
  const previousRow = orderedRows.at(-2);
  const currentRow = orderedRows.at(-1);

  if (!previousRow || !currentRow) {
    return [];
  }

  const currentYear = getYear(currentRow);
  const previousYear = getYear(previousRow);

  return FINDING_DEFINITIONS.map((definition) => {
    const currentValue = currentRow[definition.field];
    const previousValue = previousRow[definition.field];
    const delta = isNumber(currentValue) && isNumber(previousValue) ? currentValue - previousValue : null;
    const impact = delta === null ? "neutral" : getDeltaImpact(definition.field, delta);

    return {
      id: definition.id,
      title: definition.title,
      field: definition.field,
      currentYear,
      previousYear,
      currentValue: formatAnyValue(currentValue),
      deltaLabel: formatFindingDelta(delta, impact),
      impact,
      description: definition.description({ amount: delta, impact, currentYear, previousYear }),
    };
  });
}
```

- [ ] **Step 4: Run model tests and verify they pass**

Run:

```bash
cd frontend
npm test -- --run src/tabs/dataTabModel.test.ts
```

Expected: PASS for all model tests.

- [ ] **Step 5: Commit model helpers**

```bash
git add frontend/src/tabs/dataTabModel.ts frontend/src/tabs/dataTabModel.test.ts
git commit -m "feat: add datos normative findings model"
```

---

### Task 2: Add Internal Data Subtabs and Findings UI

**Files:**
- Create: `frontend/src/tabs/DataSubTabs.tsx`
- Create: `frontend/src/tabs/NormativeFindings.tsx`
- Modify: `frontend/src/tabs/DataTab.tsx`
- Modify: `frontend/src/tabs/DataTab.test.tsx`
- Modify: `frontend/src/styles.css`

- [ ] **Step 1: Write failing UI test for default Resumen and internal tab switching**

Add this test to `frontend/src/tabs/DataTab.test.tsx`:

```tsx
  it("opens Datos on the Resumen subtab and switches to internal sections", async () => {
    const user = userEvent.setup();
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
          { "Año": 2025, "MEI Empleado %": 0.13, "Base Máx. Anual": 58914, "Mín. Exento Retención": 15876, "Art.20 Red. Máxima": 7302 },
          { "Año": 2026, "MEI Empleado %": 0.15, "Base Máx. Anual": 61214.4, "Mín. Exento Retención": 15876, "Art.20 Red. Máxima": 7302 },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ "Año": 2026, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 19 }] });

    render(<DataTab />);

    expect(await screen.findByRole("tab", { name: "Resumen" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { name: "Hallazgos normativos" })).toBeInTheDocument();
    expect(screen.getByText("+0,02 carga")).toHaveClass("delta-badge--negative");
    expect(screen.getByText("+2300,4 condicional")).toHaveClass("delta-badge--conditional");
    expect(screen.queryByRole("tab", { name: /cargado/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Control general" }));
    expect(screen.getByRole("table", { name: "Control general" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Tramos IRPF" }));
    expect(screen.getByRole("img", { name: "Gráfica escalonada de tramos IRPF" })).toBeInTheDocument();
  });
```

- [ ] **Step 2: Run DataTab tests and verify failure**

Run:

```bash
cd frontend
npm test -- --run src/tabs/DataTab.test.tsx
```

Expected: FAIL because `Resumen` internal tabs and findings do not exist.

- [ ] **Step 3: Create `DataSubTabs.tsx`**

Create `frontend/src/tabs/DataSubTabs.tsx`:

```tsx
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";

export type DataSubTab = {
  id: string;
  label: string;
  content: ReactNode;
};

export function DataSubTabs({ tabs }: { tabs: DataSubTab[] }) {
  const [activeTabId, setActiveTabId] = useState(() => tabs[0]?.id ?? "");
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

  const activateAndFocusTab = (tab: DataSubTab) => {
    setActiveTabId(tab.id);
    tabRefs.current[tab.id]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const lastIndex = tabs.length - 1;
    const keyTargets: Record<string, number> = {
      ArrowRight: currentIndex === lastIndex ? 0 : currentIndex + 1,
      ArrowLeft: currentIndex === 0 ? lastIndex : currentIndex - 1,
      Home: 0,
      End: lastIndex,
    };
    const targetIndex = keyTargets[event.key];

    if (targetIndex === undefined) {
      return;
    }

    event.preventDefault();
    activateAndFocusTab(tabs[targetIndex]);
  };

  if (!activeTab) {
    return null;
  }

  return (
    <section className="data-subtabs" aria-label="Secciones internas de datos normativos">
      <div className="data-subtabs__list" role="tablist" aria-label="Vistas de datos normativos">
        {tabs.map((tab, index) => {
          const selected = tab.id === activeTab.id;
          return (
            <button
              aria-controls={`data-${tab.id}-panel`}
              aria-selected={selected}
              className="data-subtab"
              id={`data-${tab.id}-tab`}
              key={tab.id}
              onClick={() => setActiveTabId(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              ref={(element) => {
                tabRefs.current[tab.id] = element;
              }}
              role="tab"
              tabIndex={selected ? 0 : -1}
              type="button"
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        aria-labelledby={`data-${activeTab.id}-tab`}
        className="data-subtabs__panel"
        id={`data-${activeTab.id}-panel`}
        role="tabpanel"
        tabIndex={0}
      >
        {activeTab.content}
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Create `NormativeFindings.tsx`**

Create `frontend/src/tabs/NormativeFindings.tsx`:

```tsx
import { buildNormativeFindings, type ControlRow, type DeltaImpact } from "./dataTabModel";

function impactLabel(impact: DeltaImpact) {
  const labels: Record<DeltaImpact, string> = {
    positive: "mejora para trabajador",
    negative: "mayor carga para trabajador",
    conditional: "impacto condicionado",
    neutral: "sin cambio o no evaluable",
  };
  return labels[impact];
}

export function NormativeFindings({ rows }: { rows: ControlRow[] }) {
  const findings = buildNormativeFindings(rows);

  if (!findings.length) {
    return <p role="status">No hay años suficientes para generar hallazgos normativos.</p>;
  }

  return (
    <section className="normative-summary" aria-labelledby="normative-summary-heading">
      <p className="section-kicker">Lectura rápida</p>
      <h3 id="normative-summary-heading">Hallazgos normativos</h3>
      <p>
        Comparación automática entre {findings[0].previousYear} y {findings[0].currentYear} para detectar cargas,
        mejoras y cambios condicionados para el trabajador.
      </p>

      <div className="finding-grid">
        {findings.map((finding) => (
          <article className={`finding-card finding-card--${finding.impact}`} key={finding.id}>
            <span className="finding-card__eyebrow">{finding.previousYear} → {finding.currentYear}</span>
            <h4>{finding.title}</h4>
            <p className="finding-card__value">{finding.currentValue}</p>
            <span
              className={`delta-badge delta-badge--${finding.impact}`}
              aria-label={`${finding.deltaLabel}: ${impactLabel(finding.impact)}`}
            >
              {finding.deltaLabel}
            </span>
            <p>{finding.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Wire subtabs into `DataTab.tsx`**

Modify imports in `frontend/src/tabs/DataTab.tsx`:

```tsx
import { DataSubTabs, type DataSubTab } from "./DataSubTabs";
import { NormativeFindings } from "./NormativeFindings";
```

Inside `DataTab`, after `irpfColumns`:

```tsx
  const dataSubTabs = useMemo<DataSubTab[]>(
    () => [
      {
        id: "summary",
        label: "Resumen",
        content: <NormativeFindings rows={generalRows} />,
      },
      {
        id: "control-general",
        label: "Control general",
        content: (
          <section className="dataset-section" aria-labelledby="control-general-heading">
            <h3 id="control-general-heading">Control general</h3>
            <ControlGeneralTable rows={generalRows} />
          </section>
        ),
      },
      {
        id: "irpf-brackets",
        label: "Tramos IRPF",
        content: (
          <section className="dataset-section dataset-section--irpf" aria-labelledby="irpf-tramos-heading">
            <h3 id="irpf-tramos-heading">Tramos IRPF</h3>
            <IrpfBracketChart rows={irpfRows} />
            <ControlTable ariaLabel="Tramos IRPF" columns={irpfColumns} rows={irpfRows} />
          </section>
        ),
      },
    ],
    [generalRows, irpfColumns, irpfRows],
  );
```

Replace the current two `dataset-section` blocks inside the success branch with:

```tsx
          <DataSubTabs tabs={dataSubTabs} />
```

- [ ] **Step 6: Add subtab and findings CSS**

Append to `frontend/src/styles.css` near existing `.data-tab` and `.dataset-section` styles:

```css
.data-subtabs {
  display: grid;
  gap: 18px;
}

.data-subtabs__list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  border: 1px solid rgba(42, 23, 22, 0.14);
  border-radius: 18px;
  padding: 8px;
  background: rgba(255, 250, 240, 0.72);
}

.data-subtab {
  border: 1px solid transparent;
  border-radius: 999px;
  padding: 10px 14px;
  color: #51432b;
  background: transparent;
  font-family: "Source Serif 4", Georgia, serif;
  font-size: 0.95rem;
  font-weight: 800;
  cursor: pointer;
}

.data-subtab[aria-selected="true"] {
  border-color: rgba(184, 49, 47, 0.34);
  color: #6f1d1b;
  background: #fffaf0;
  box-shadow: 0 8px 18px rgba(42, 23, 22, 0.12);
}

.data-subtabs__panel {
  outline: none;
}

.normative-summary {
  display: grid;
  gap: 14px;
}

.section-kicker {
  margin: 0;
  color: var(--gold);
  font-size: 0.78rem;
  font-weight: 900;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.normative-summary h3 {
  margin: 0;
  color: #2f2a1e;
  font-family: "Fraunces", Georgia, serif;
  font-size: clamp(1.45rem, 3vw, 2rem);
  letter-spacing: -0.03em;
}

.normative-summary > p:not(.section-kicker) {
  max-width: 820px;
  margin: 0;
  color: #5a4e37;
  line-height: 1.65;
}

.finding-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.finding-card {
  display: grid;
  gap: 10px;
  border: 1px solid rgba(42, 23, 22, 0.13);
  border-top: 5px solid var(--delta-fg, #675f4e);
  border-radius: 18px;
  padding: 16px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.58), rgba(255, 248, 232, 0.72));
  box-shadow: 0 16px 34px rgba(42, 23, 22, 0.12);
}

.finding-card--positive {
  --delta-fg: #285c2b;
}

.finding-card--negative {
  --delta-fg: #8d2525;
}

.finding-card--conditional {
  --delta-fg: #744f12;
}

.finding-card--neutral {
  --delta-fg: #675f4e;
}

.finding-card__eyebrow {
  color: #7a6b4c;
  font-size: 0.78rem;
  font-weight: 900;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.finding-card h4,
.finding-card p {
  margin: 0;
}

.finding-card h4 {
  color: #2f2a1e;
  font-family: "Fraunces", Georgia, serif;
  font-size: 1.05rem;
  letter-spacing: -0.02em;
}

.finding-card__value {
  font-size: 1.5rem;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.finding-card p:last-child {
  color: #5a4e37;
  line-height: 1.5;
}

.dataset-section--irpf .irpf-chart-section {
  border: 1px solid rgba(116, 79, 18, 0.2);
  border-radius: 22px;
  padding: clamp(16px, 3vw, 24px);
  background: rgba(255, 250, 240, 0.72);
}

.dataset-section--irpf .irpf-step-chart {
  min-height: 390px;
}

@media (max-width: 900px) {
  .finding-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .data-subtabs__list {
    flex-wrap: nowrap;
    overflow-x: auto;
    scroll-snap-type: x proximity;
  }

  .data-subtab {
    flex: 0 0 auto;
    scroll-snap-align: start;
  }

  .finding-grid {
    grid-template-columns: 1fr;
  }
}
```

- [ ] **Step 7: Run DataTab tests and verify they pass**

Run:

```bash
cd frontend
npm test -- --run src/tabs/DataTab.test.tsx
```

Expected: PASS.

- [ ] **Step 8: Commit internal Datos navigation**

```bash
git add frontend/src/tabs/DataSubTabs.tsx frontend/src/tabs/NormativeFindings.tsx frontend/src/tabs/DataTab.tsx frontend/src/tabs/DataTab.test.tsx frontend/src/styles.css
git commit -m "feat: add datos internal navigation summary"
```

---

### Task 3: Improve Top-Level Mobile Tab Affordance

**Files:**
- Modify: `frontend/src/components/AuditTabs.tsx`
- Modify: `frontend/src/components/AuditTabs.test.tsx`
- Modify: `frontend/src/styles.css`

- [ ] **Step 1: Write failing test for scroll affordance wrapper**

Add this test to `frontend/src/components/AuditTabs.test.tsx`:

```tsx
  it("wraps the top-level tablist in a scroll affordance container", () => {
    render(<AuditTabs tabs={tabs} />);

    expect(screen.getByLabelText("Desplazamiento de secciones del expediente")).toHaveClass("folder-tabs__scroll");
    expect(screen.getByRole("tablist", { name: "Secciones del expediente fiscal" })).toBeInTheDocument();
  });
```

- [ ] **Step 2: Run AuditTabs tests and verify failure**

Run:

```bash
cd frontend
npm test -- --run src/components/AuditTabs.test.tsx
```

Expected: FAIL because `.folder-tabs__scroll` wrapper does not exist.

- [ ] **Step 3: Add scroll wrapper markup**

In `frontend/src/components/AuditTabs.tsx`, replace the direct tablist block:

```tsx
      <div role="tablist" aria-label="Secciones del expediente fiscal">
        {tabs.map((tab, index) => {
```

with:

```tsx
      <div className="folder-tabs__scroll" aria-label="Desplazamiento de secciones del expediente">
        <div role="tablist" aria-label="Secciones del expediente fiscal">
          {tabs.map((tab, index) => {
```

Close the extra wrapper after the tab map. The resulting structure should be:

```tsx
        </div>
      </div>
```

before the `<div aria-labelledby=... className="tab-panel" ...>`.

- [ ] **Step 4: Add mobile scroll affordance CSS**

Modify `frontend/src/styles.css` around the existing `.folder-tabs [role="tablist"]` rules:

```css
.folder-tabs__scroll {
  position: relative;
  display: flex;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-color: rgba(212, 172, 94, 0.72) rgba(255, 250, 240, 0.1);
}

.folder-tabs__scroll::before,
.folder-tabs__scroll::after {
  position: sticky;
  z-index: 3;
  display: none;
  width: 28px;
  flex: 0 0 28px;
  content: "";
  pointer-events: none;
}

.folder-tabs__scroll::before {
  left: 0;
  margin-right: -28px;
  background: linear-gradient(90deg, rgba(7, 12, 8, 0.94), rgba(7, 12, 8, 0));
}

.folder-tabs__scroll::after {
  right: 0;
  margin-left: -28px;
  background: linear-gradient(270deg, rgba(7, 12, 8, 0.94), rgba(7, 12, 8, 0));
}
```

Update the existing tablist rule to keep one strip and snap:

```css
.folder-tabs [role="tablist"] {
  display: flex;
  align-items: flex-end;
  flex: 0 0 auto;
  gap: 6px;
  min-width: max-content;
  padding: 0 2px;
  scroll-snap-type: x proximity;
}
```

Inside the existing mobile media query, add:

```css
  .folder-tabs__scroll {
    margin-inline: -8px;
    padding-inline: 8px;
  }

  .folder-tabs__scroll::before,
  .folder-tabs__scroll::after {
    display: block;
  }

  .folder-tab {
    scroll-snap-align: start;
  }
```

- [ ] **Step 5: Run AuditTabs tests and verify pass**

Run:

```bash
cd frontend
npm test -- --run src/components/AuditTabs.test.tsx
```

Expected: PASS.

- [ ] **Step 6: Commit mobile tab affordance**

```bash
git add frontend/src/components/AuditTabs.tsx frontend/src/components/AuditTabs.test.tsx frontend/src/styles.css
git commit -m "feat: improve mobile folder tab scrolling"
```

---

### Task 4: Full Verification and Browser Review

**Files:**
- No planned source changes unless verification reveals a defect.

- [ ] **Step 1: Run full test suite**

Run:

```bash
cd frontend
npm test -- --run
```

Expected: all test files pass with zero failures.

- [ ] **Step 2: Run production build**

Run:

```bash
cd frontend
npm run build
```

Expected: TypeScript and Vite build complete with exit code 0.

- [ ] **Step 3: Run GitHub Pages build**

Run:

```bash
cd frontend
npm run build:pages
```

Expected: TypeScript and Vite build complete with exit code 0 and `/Auditoria-Fiscal/` base.

- [ ] **Step 4: Review in local browser**

Run:

```bash
cd frontend
npm run dev -- --host 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173/` and verify:

- Top-level folder tabs have a visible horizontal scroll affordance on narrow viewport.
- `Datos` opens with `Resumen` selected.
- `Resumen` shows four finding cards.
- Finding cards include `MEI trabajador`, `Base máxima anual`, `Mínimo exento retención`, and `Art.20 Red. Máxima`.
- `Base máxima anual` explanation mentions salaries above the previous base.
- `Control general` internal subtab shows the delta table.
- `Tramos IRPF` internal subtab shows the chart before the traceability table.
- Browser console has no errors.

- [ ] **Step 5: Clean build artifacts**

Run:

```bash
rm -rf frontend/dist
find frontend -name '*.tsbuildinfo' -type f -delete
```

Do not remove `frontend/node_modules` if the local dev server is still running.

- [ ] **Step 6: Commit verification fixes only if needed**

If verification required source fixes, commit those fixes:

```bash
git add <changed-files>
git commit -m "fix: stabilize datos navigation improvements"
```

If no source fixes were needed, do not create an empty commit.

---

## Self-Review Checklist

- Spec coverage: top-level mobile scroll affordance, default `Resumen`, internal subtabs without load status, normative findings, `no evaluable`, base-cap conditional explanation, IRPF chart prominence, and unchanged data/backend are covered.
- Placeholder scan: no pending placeholders or vague implementation steps are present.
- Type consistency: `NormativeFinding`, `DeltaImpact`, `DataSubTab`, and existing `ControlRow`/`IrpfRow` types are defined before use and referenced consistently.
- Testing coverage: model tests, `DataTab` integration tests, `AuditTabs` structure tests, full suite, normal build, Pages build, and browser review are included.
