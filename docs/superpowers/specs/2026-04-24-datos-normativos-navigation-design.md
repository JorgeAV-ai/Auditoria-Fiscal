# Datos Normativos Navigation Design

## Context

The `Datos` tab now exposes worker-impact deltas and an IRPF step chart, but the page remains dense. On narrow viewports, the top-level folder tabs can look clipped, and inside `Datos` the long control table appears before the IRPF chart, making the chart feel secondary.

## Approved Design

### Top-Level Folder Tabs

Keep the current folder-tab aesthetic. On narrow viewports, improve horizontal scrolling instead of replacing the tabs with a dropdown or wrapping them into two rows.

- The tablist remains one horizontal strip.
- Mobile/tablet viewports get clear scroll affordance through edge fades and snap behavior.
- Desktop behavior and visual hierarchy stay unchanged.
- Keyboard navigation remains unchanged.

### Internal Datos Tabs

`Datos` gains internal subnavigation so the section reads as an audit file with focused folders.

Subtabs:

- `Resumen`: compact findings and interpretation.
- `Control general`: current year-first delta table.
- `Tramos IRPF`: IRPF step chart first, then full traceability table.

The internal tabs are local to `Datos`; they do not trigger new network requests and do not affect the main lazy-loaded app tabs.
`Resumen` is the default active subtab. Internal tabs do not show `Cargado` or `Sin cargar` status because all data is already loaded by the parent `Datos` tab.

### Resumen Findings

The `Resumen` subtab shows 3-4 findings generated from the latest available year against the previous available year.

Initial findings:

- `MEI trabajador`: red/carga if `MEI Empleado %` increases, green/mejora if it decreases, neutral if unchanged.
- `Base máxima anual`: amber/condicional when `Base Máx. Anual` changes, neutral if unchanged. Its explanation must say that the impact is conditioned to salaries above the previous contribution cap.
- `Mínimo exento retención`: green/mejora if `Mín. Exento Retención` increases, red/carga if it decreases, neutral if unchanged.
- `Art.20 Red. Máxima`: green/mejora if it increases, red/carga if it decreases, neutral if unchanged.

Each finding includes:

- Field name.
- Latest year and previous year.
- Latest value.
- Delta badge with semantic label.
- One short explanatory sentence.

If the latest or previous value is not numeric, the finding renders as `no evaluable` instead of `año base`.

### Tramos IRPF

The IRPF chart becomes the protagonist inside its own subtab.

- `Mapa de tramos IRPF` appears before the traceability table.
- The chart gets more breathing room and a short explanatory note.
- The existing full `Tramos IRPF` table remains below the chart.
- The accessible summary table remains present.

## Technical Constraints

- No backend.
- No generated JSON changes.
- Preserve current lazy loading for main app tabs.
- Reuse existing model helpers where possible.
- Keep the fiscal case-file aesthetic: paper, ledger, audit marks, no generic dashboard visuals.

## Testing Requirements

- Unit tests for generated findings from latest vs previous year.
- UI tests for internal `Datos` subtabs.
- UI tests that `Resumen` shows findings and semantic impact labels.
- UI tests that `Tramos IRPF` subtab shows chart before the traceability table.
- Existing tests, `npm run build`, and `npm run build:pages` must pass.

## Out of Scope

- Changing datasets.
- Adding filters for arbitrary IRPF comparison years.
- Reworking the main audit calculator.
- Replacing the current visual identity.
