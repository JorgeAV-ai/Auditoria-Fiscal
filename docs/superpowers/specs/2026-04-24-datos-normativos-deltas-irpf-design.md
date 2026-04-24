# Datos Normativos Deltas e IRPF Design

## Context

The `Datos` tab currently renders two static tables loaded from `frontend/public/data/control/general.json` and `frontend/public/data/control/irpf-tramos.json`. The data is correct, but the presentation is not analytical enough: `Año` appears in the middle of `Control general`, yearly changes are not highlighted, and `Tramos IRPF` is only a table.

## Approved Design

### Control General

`Control general` becomes a temporal audit matrix.

- `Año` is always the first column and remains sticky on horizontal scroll.
- Numeric cells show the base value plus an interannual delta against the previous available year.
- Delta colors express worker impact:
  - Green: direct improvement for the worker.
  - Red: direct increase in worker burden.
  - Amber: conditional or indirect impact.
  - Neutral gray: no change, first year, unknown field, or non-numeric value.
- `Base Máx. Anual` is amber when it changes because it only affects workers above prior contribution caps.
- Employer-side rates such as `MEI Empleador %` and `SS Empleador %` are amber because they affect labor cost indirectly, not immediate net salary.

### Impact Classification

Direct worker improvement when the value increases:

- `Mín. Exento Retención`
- `Mín. Contribuyente`
- `Gastos Fijos Art.19`
- `Art.20 Red. Máxima`
- `Art.20 Red. Mínima`
- `Art.20 Umbral Inf`
- `Art.20 Umbral Sup`

Direct worker burden when the value increases:

- `SS Empleado %`
- `MEI Empleado %`

Conditional or indirect impact when the value changes:

- `Base Máx. Anual`
- `SS Empleador %`
- `MEI Empleador %`

For decreases, direct improvement and burden invert. Conditional fields stay amber for both increases and decreases.

### Tramos IRPF

`Tramos IRPF` keeps the full table for traceability and gains an explanatory chart above it.

- The chart is an IRPF step chart, not a simple table visualization.
- Default comparison years: `2012`, `2018`, and `2026`, if present.
- X axis: taxable base threshold.
- Y axis: marginal IRPF rate.
- It uses the existing `control/irpf-tramos.json` dataset; no backend and no new data generation.
- The chart must have accessible text/table fallback so the information is not only visual.

## UX Details

- Add a compact legend above `Control general` explaining green, red, amber, and neutral.
- Delta badges must not rely on color alone. They combine the numeric change with a short visible semantic label:
  - `+1.958,4 mejora` for direct worker improvement.
  - `+0,15 carga` for direct worker burden.
  - `+2.300,4 condicional` for conditional or indirect effects.
  - `sin cambio` for zero deltas.
  - `año base` for the first available year.
  - `+10 no evaluable` for changed fields without an impact classification.
- Non-numeric values such as `Transitorio` render without delta.
- The existing fiscal case-file visual language remains: ivory paper, ledger tables, red/green/amber audit marks, no generic dashboard styling.

## Technical Constraints

- No backend.
- Preserve lazy loading for the `Datos` tab.
- Use existing Recharts dependency.
- Keep generated JSON unchanged.
- Keep tests stable; `App.test.tsx` should not depend on real lazy tab implementations.

## Testing Requirements

- Unit tests for column ordering and delta impact classification.
- UI tests verifying `Año` is first in `Control general`.
- UI tests verifying green/red/amber/neutral delta markers and visible semantic labels appear for representative rows.
- UI tests verifying the IRPF step chart section renders with default comparison years and a table fallback.
- Existing frontend tests and build must continue to pass.
- `build:pages` must continue to pass because this app deploys to GitHub Pages.
