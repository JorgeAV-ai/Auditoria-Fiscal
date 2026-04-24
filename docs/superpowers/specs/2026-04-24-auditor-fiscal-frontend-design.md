# Auditor Fiscal Frontend Design

## Context

The repository currently contains a Python script, `Calculo_Salario_IRPF.py`, that calculates Spanish payroll tax outcomes for 2012-2026 and exports a large Excel workbook. The frontend will turn this calculation output into a static, browser-only auditor interface.

The product goal is not just a salary calculator. It should feel like a traceable fiscal audit: for a selected year and gross salary, the user can inspect net salary, IRPF, Seguridad Social, MEI, solidarity surcharge where applicable, and purchasing-power loss adjusted for inflation.

## Decisions Approved

- No backend.
- Use a static frontend.
- Use Vite + React.
- Keep calculations in Python and export static datasets.
- Support exact salary lookup from `0 EUR` to `100000 EUR`, euro by euro.
- Use internal tabs with real lazy loading so inactive sections do not load heavy data.
- Make lazy-loading visible to the user through explicit per-tab states.
- Use an "expediente fiscal forense" visual direction: dark institutional base, ivory paper surfaces, red audit accents, gold fiscal highlights, and traceable evidence-style panels.

## Architecture

The system will have two layers:

- `Calculo_Salario_IRPF.py` calculation layer, refactored so payroll calculations can be imported without immediately generating Excel.
- `frontend/` static React app, deployed as build artifacts and served without a backend.

Python remains the source of truth for fiscal calculations. React only reads static data and renders the audit experience.

## Static Data Model

The data generator will write files under `frontend/public/data/`.

Expected structure:

```text
frontend/public/data/
  manifest.json
  summary.json
  years/
    2012.json
    2013.json
    ...
    2026.json
  charts/
    inflation-power.json
    net-vs-gross.json
    burden-breakdown.json
  control/
    general.json
    irpf-tramos.json
```

`manifest.json` contains available years, salary range, version, generated timestamp, and file references.

`summary.json` contains only lightweight global values needed for initial render.

`years/YYYY.json` contains exact lookup data for one year. Salary is implicit by array index from `0` to `100000` to avoid repeating the gross salary value in every row. Rows should use compact keys or column arrays where practical to reduce payload size.

`charts/*.json` contains aggregated datasets for charts. These are separate from exact lookup files so the charts tab can load only what it needs.

`control/*.json` contains methodology/audit tables such as annual bases, IRPF brackets, Art. 20 parameters, minimum exemptions, MEI rates, and solidarity surcharge rates.

## Lazy-Loaded Tabs

Tabs are both UX sections and loading boundaries.

- `Auditoría`: initial operational tab. Loads `manifest.json`, minimal `summary.json`, and the selected `years/YYYY.json` only when needed.
- `Evolución`: loads chart datasets on first tab activation.
- `Datos`: loads control tables and enables inspection of fiscal parameters by year.
- `Metodología`: static explanatory content with no heavy datasets.
- `Fuentes`: static references, assumptions, limitations, and legal disclaimer.

Inactive tabs must not import heavy components or fetch their datasets. React code splitting should be used for heavier tab modules.

Each tab should expose its load state:

- `Sin cargar`: the tab has not imported its heavy component or requested its dataset.
- `Cargando`: the tab has been activated and its component/data request is in progress.
- `Cargado`: the tab data is available and cached for the current session.
- `Error / reintentar`: loading failed and the user can trigger the request again.

These states should be visible in the tab treatment or nearby status area. Lazy loading should not be an invisible implementation detail.

## User Experience

The main flow:

1. User selects a year from 2012 to 2026.
2. User enters a gross annual salary from `0` to `100000`.
3. The app loads the selected year dataset if it is not already cached.
4. The app reads the row matching the exact salary index.
5. The app renders a fiscal audit card with net salary, employer cost, worker social contributions, IRPF final, MEI impact, deductions, limits, and purchasing-power comparison.

The interface should present each result as an auditable record, not just a number:

- What rule was applied.
- Which base or bracket was used.
- Which deduction or limit changed the final amount.
- Which dataset/version generated the result.

## Main Components

- `AppShell`: layout, global header, tab navigation, and data status.
- `AuditTabs`: accessible tab system and lazy-load boundaries.
- `TabLoadState`: visible per-tab load state labels and retry affordances.
- `SalaryAuditPanel`: year/salary controls and exact lookup orchestration.
- `AuditResultCard`: headline net salary, fiscal burden, employer cost, and purchasing-power impact.
- `BreakdownCards`: IRPF, Seguridad Social, MEI, solidarity surcharge, deductions, and limits.
- `EvolutionCharts`: charts for inflation-adjusted net salary, tax burden, and net-vs-gross curves.
- `DataExplorer`: fiscal parameters and IRPF brackets by year.
- `MethodologySection`: plain-language explanation of the calculation model.
- `SourcesNotice`: references, assumptions, limitations, and non-advisory disclaimer.

## Error Handling

- If a dataset fails to load, show a recoverable error with a retry action.
- If a lazy-loaded tab fails, keep the user on that tab and show which dataset failed.
- If the salary is outside `0..100000`, prevent lookup and explain the supported range.
- If a year dataset is missing from the manifest, disable that year in the UI.
- If generated data version is absent, show a warning that the dataset cannot be audited.

## Performance Constraints

- Initial render must not load all yearly datasets.
- A year file should load only on first use and then be cached in memory for the session.
- Chart datasets should load only when `Evolución` is opened.
- Control tables should load only when `Datos` is opened.
- Methodology and sources should stay static and lightweight.

## Visual Direction

The UI should avoid generic SaaS dashboard patterns. The target look is a fiscal case file:

- Dark institutional background.
- Ivory panels that resemble official paperwork.
- Red audit marks for warnings and fiscal pressure.
- Gold highlights for official parameters and years.
- Ledger-like tables and precise numeric alignment.
- Tabs styled as folders or expediente dividers rather than generic pill buttons.
- Tab states styled as expediente marks: unopened, loading stamp, verified, or retry required.
- Purposeful motion: page-load reveal, tab transitions, and chart entrance only.

Typography should avoid generic system stacks. A distinctive serif/display face should pair with a readable text face for long methodology sections.

The dark, red, and gold palette must not become generic premium fintech styling. It should be balanced with ivory paperwork surfaces, ledger tables, audit stamps, source labels, and restrained chart colors so the product reads as a fiscal evidence file.

## Testing

Data generation tests:

- Verify selected sample salaries across several years match the Python calculation functions.
- Verify each `years/YYYY.json` contains exactly `100001` salary positions.
- Verify manifest years match generated files.

Frontend tests:

- Verify the app can render with only `manifest.json` and `summary.json`.
- Verify selecting a year triggers only that year file load.
- Verify opening `Evolución` triggers chart data load.
- Verify tab state labels move through `Sin cargar`, `Cargando`, `Cargado`, and `Error / reintentar`.
- Verify out-of-range salary input is rejected.
- Verify dataset-load failure shows retry UI.

Manual verification:

- Run a production build.
- Serve the built static app locally.
- Confirm no backend process is required.
- Inspect browser network activity to confirm lazy loading by tab.

## Out Of Scope For First Implementation

- Backend API.
- Authentication.
- User accounts.
- Editable tax assumptions in the browser.
- Autonomous recalculation in JavaScript.
- Regional IRPF variants unless added later as an explicit feature.

## Open Implementation Notes

- The existing script should be refactored carefully so importing calculation functions does not generate the Excel file.
- Excel export can remain available behind a `main()` entry point.
- Static data generation should be deterministic so generated files can be compared between runs.
