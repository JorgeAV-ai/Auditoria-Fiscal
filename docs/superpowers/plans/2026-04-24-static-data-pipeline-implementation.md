# Static Data Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor the Python payroll auditor so it can generate deterministic static JSON datasets for a backend-free frontend.

**Architecture:** `Calculo_Salario_IRPF.py` remains the fiscal source of truth, but it becomes import-safe and exposes row-level calculation helpers. A new script, `scripts/generate_static_data.py`, writes compact columnar JSON under `frontend/public/data/` for the future static React app.

**Tech Stack:** Python 3.8+, pandas, numpy, openpyxl, pytest, standard-library `json`, `argparse`, `pathlib`, and `datetime`.

---

## Scope

This plan covers only the Python/static-data layer. It does not create the React frontend. The frontend plan consumes the files generated here.

## File Structure

- Modify `requirements.txt`: add `pytest`.
- Modify `Calculo_Salario_IRPF.py`: make imports safe, expose `calcular_fila_nomina()`, keep Excel generation behind `main()`.
- Create `scripts/generate_static_data.py`: deterministic JSON generator and CLI.
- Create `tests/test_calculo_salario_irpf.py`: import-safety and row-helper tests.
- Create `tests/test_static_data_generation.py`: manifest, year, chart, and control JSON tests.
- Create `frontend/public/data/.gitkeep`: keeps the output root available before generated data exists.

The compact yearly file schema is:

```json
{
  "schema": "auditoria-fiscal-year-v1",
  "year": 2026,
  "salaryMin": 0,
  "salaryMax": 100000,
  "scale": 100,
  "currency": "EUR",
  "fields": {
    "cotizacionEmpresa": [0, 31],
    "costeLaboral": [0, 131],
    "cotizacionTrabajador": [0, 6],
    "meiEmpresa": [0, 1],
    "meiTrabajador": [0, 0],
    "solidaridadEmpresa": [0, 0],
    "solidaridadTrabajador": [0, 0],
    "rendimientoPrevio": [0, 94],
    "reduccionTrabajo": [730200, 730200],
    "baseImponible": [0, 0],
    "cuotaIntegra": [0, 0],
    "cuotaMinimoPersonal": [105450, 105450],
    "cuotaTeorica": [0, 0],
    "deduccionSmi": [59089, 59089],
    "cuotaTrasSmi": [0, 0],
    "limiteRetencion43": [0, 0],
    "irpfFinal": [0, 0],
    "salarioNeto": [0, 94]
  }
}
```

Money arrays store integer cents. Salary is implicit by index: index `0` is salary `salaryMin`, index `35000` is gross salary `35000 EUR` when `salaryMin` is `0`.

---

### Task 1: Add Test Harness And Import-Safety Guard

**Files:**
- Modify: `requirements.txt`
- Create: `tests/test_calculo_salario_irpf.py`
- Modify: `Calculo_Salario_IRPF.py`

- [ ] **Step 1: Add pytest dependency**

Edit `requirements.txt` so it contains exactly:

```text
pandas
numpy
openpyxl
pytest
```

- [ ] **Step 2: Write the failing import-safety test**

Create `tests/test_calculo_salario_irpf.py` with:

```python
import ast
from pathlib import Path


MODULE = Path(__file__).resolve().parents[1] / "Calculo_Salario_IRPF.py"


def test_module_has_main_guard_and_no_top_level_excel_writer():
    source = MODULE.read_text(encoding="utf-8")
    tree = ast.parse(source)

    has_main_guard = any(
        isinstance(node, ast.If)
        and "__name__" in ast.unparse(node.test)
        and "__main__" in ast.unparse(node.test)
        for node in tree.body
    )
    top_level_excel_writer = any(
        "ExcelWriter" in ast.unparse(node)
        for node in tree.body
        if not isinstance(node, (ast.Import, ast.ImportFrom, ast.Assign, ast.FunctionDef, ast.If))
    )

    assert has_main_guard
    assert not top_level_excel_writer
```

- [ ] **Step 3: Run the test to verify it fails**

Run:

```bash
pytest tests/test_calculo_salario_irpf.py::test_module_has_main_guard_and_no_top_level_excel_writer -v
```

Expected: `FAIL` because `Calculo_Salario_IRPF.py` currently writes the Excel workbook at module import time.

- [ ] **Step 4: Move Excel execution behind callable functions**

In `Calculo_Salario_IRPF.py`, replace the top-level execution block that starts at `nombre_fichero = 'Auditoria_Integral_Nominas_e_Inflacion_2012_2026.xlsx'` with:

```python
def generar_excel_completo(nombre_fichero='Auditoria_Integral_Nominas_e_Inflacion_2012_2026.xlsx'):
    print("Iniciando la creación del mega-archivo Excel. ¡Paciencia, puede tardar un par de minutos!...")

    with pd.ExcelWriter(nombre_fichero, engine='openpyxl') as writer:
        print("Generando hojas de control normativo...")
        df_gen, df_tra = generar_hojas_control()
        df_gen.to_excel(writer, sheet_name='CONTROL_GENERAL', index=False)
        df_tra.to_excel(writer, sheet_name='CONTROL_TRAMOS_IRPF', index=False)

        print("Calculando y generando comparativa ajustada por IPC...")
        df_comparativa = generar_comparativa_inflacion()
        df_comparativa.to_excel(writer, sheet_name='COMPARATIVA_INFLACION', index=False)

        for anio in range(2012, 2027):
            print(f"Calculando nóminas detalladas para el año {anio} (100.001 registros)...")
            df_ano = procesar_ano(anio)
            df_ano.to_excel(writer, sheet_name=f'DAT_{anio}', index=False)

    print(f"\n¡Éxito total! Archivo '{nombre_fichero}' creado correctamente con todas las auditorías solicitadas.")


def main():
    generar_excel_completo()


if __name__ == "__main__":
    main()
```

- [ ] **Step 5: Run the test to verify it passes**

Run:

```bash
pytest tests/test_calculo_salario_irpf.py::test_module_has_main_guard_and_no_top_level_excel_writer -v
```

Expected: `PASS`.

- [ ] **Step 6: Commit**

```bash
git add requirements.txt tests/test_calculo_salario_irpf.py Calculo_Salario_IRPF.py
git commit -m "refactor: make payroll auditor import safe"
```

---

### Task 2: Extract Row-Level Payroll Calculation

**Files:**
- Modify: `Calculo_Salario_IRPF.py`
- Modify: `tests/test_calculo_salario_irpf.py`

- [ ] **Step 1: Add a failing row-helper test**

Append to `tests/test_calculo_salario_irpf.py`:

```python
def test_calcular_fila_nomina_matches_aggregate_engine_for_2026_salary_35000():
    from Calculo_Salario_IRPF import calcular_fila_nomina, calcular_nomina_agregada, obtener_parametros

    p = obtener_parametros(2026)
    coste_laboral, cot_empresa, cot_trabajador, irpf_final, salario_neto = calcular_nomina_agregada(35000, 2026, p)
    fila = calcular_fila_nomina(35000, 2026)

    assert fila["salario_bruto"] == 35000
    assert fila["coste_laboral"] == round(coste_laboral, 2)
    assert fila["cotizacion_empresa"] == round(cot_empresa, 2)
    assert fila["cotizacion_trabajador"] == round(cot_trabajador, 2)
    assert fila["irpf_final"] == round(irpf_final, 2)
    assert fila["salario_neto"] == round(salario_neto, 2)
    assert fila["mei_empresa"] > 0
    assert fila["mei_trabajador"] > 0
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
pytest tests/test_calculo_salario_irpf.py::test_calcular_fila_nomina_matches_aggregate_engine_for_2026_salary_35000 -v
```

Expected: `FAIL` with `ImportError` or `AttributeError` because `calcular_fila_nomina` does not exist.

- [ ] **Step 3: Add `calcular_fila_nomina()`**

In `Calculo_Salario_IRPF.py`, add this function immediately before `procesar_ano`:

```python
def calcular_fila_nomina(bruto, anio):
    p = obtener_parametros(anio)
    base_cotizacion = min(bruto, p['base_max'])
    exceso_base = max(0, bruto - p['base_max'])

    tipo_empresa_ss = sum(x[0] for x in p['ss_tipos'].values())
    tipo_trabajador_ss = sum(x[1] for x in p['ss_tipos'].values())

    cot_empresa_base = base_cotizacion * tipo_empresa_ss
    cot_trabajador_base = base_cotizacion * tipo_trabajador_ss
    mei_empresa = base_cotizacion * p['mei'][0]
    mei_trabajador = base_cotizacion * p['mei'][1]
    solidaridad_empresa = 0.0
    solidaridad_trabajador = 0.0

    if p['solidaridad'] and exceso_base > 0:
        tramo1_limite = p['base_max'] * 0.10
        tramo2_limite = p['base_max'] * 0.50
        exceso1 = min(exceso_base, tramo1_limite)
        exceso2 = min(max(0, exceso_base - tramo1_limite), tramo2_limite - tramo1_limite)
        exceso3 = max(0, exceso_base - tramo2_limite)
        cuota_sol_total = (
            (exceso1 * p['solidaridad'][0][1])
            + (exceso2 * p['solidaridad'][1][1])
            + (exceso3 * p['solidaridad'][2][1])
        )
        solidaridad_empresa = cuota_sol_total * (5 / 6)
        solidaridad_trabajador = cuota_sol_total * (1 / 6)

    cot_empresa = cot_empresa_base + mei_empresa + solidaridad_empresa
    cot_trabajador = cot_trabajador_base + mei_trabajador + solidaridad_trabajador

    coste_laboral = bruto + cot_empresa
    rendimiento_previo_sin_fijos = bruto - cot_trabajador
    red_trabajo = p['reduccion_trabajo'](rendimiento_previo_sin_fijos)
    rendimiento_neto = max(0, rendimiento_previo_sin_fijos - p['gastos_fijos'])
    base_imponible = max(0, rendimiento_neto - red_trabajo)

    cuotas_tramos, cuota_integra = calcular_cuotas_por_tramo(base_imponible, p['tramos_irpf'])
    cuota_minimo = p['irpf_minimo'] * p['tramos_irpf'][0][1]
    cuota_teorica = max(0, cuota_integra - cuota_minimo)
    deduccion = p['deduccion_smi'](bruto)
    cuota_con_deduccion = max(0, cuota_teorica - deduccion)
    limite_retencion = max(0, (bruto - p['minimo_exento']) * 0.43)
    irpf_final = min(cuota_con_deduccion, limite_retencion)
    salario_neto = bruto - cot_trabajador - irpf_final

    fila = {
        "salario_bruto": bruto,
        "cotizacion_empresa": round(cot_empresa, 2),
        "coste_laboral": round(coste_laboral, 2),
        "cotizacion_trabajador": round(cot_trabajador, 2),
        "cotizacion_empresa_base": round(cot_empresa_base, 2),
        "cotizacion_trabajador_base": round(cot_trabajador_base, 2),
        "mei_empresa": round(mei_empresa, 2),
        "mei_trabajador": round(mei_trabajador, 2),
        "solidaridad_empresa": round(solidaridad_empresa, 2),
        "solidaridad_trabajador": round(solidaridad_trabajador, 2),
        "rendimiento_previo": round(rendimiento_previo_sin_fijos, 2),
        "gastos_fijos": p['gastos_fijos'],
        "reduccion_trabajo": round(red_trabajo, 2),
        "base_imponible": round(base_imponible, 2),
        "cuota_integra": round(cuota_integra, 2),
        "cuota_minimo_personal": round(cuota_minimo, 2),
        "cuota_teorica": round(cuota_teorica, 2),
        "deduccion_smi": round(deduccion, 2),
        "cuota_tras_smi": round(cuota_con_deduccion, 2),
        "limite_retencion_43": round(limite_retencion, 2),
        "irpf_final": round(irpf_final, 2),
        "salario_neto": round(salario_neto, 2),
    }
    fila["cuotas_tramos"] = {k: round(v, 2) for k, v in cuotas_tramos.items()}
    return fila
```

- [ ] **Step 4: Make `procesar_ano()` use the helper**

Replace the loop body in `procesar_ano()` with a conversion from normalized helper keys to the existing Excel column names:

```python
    for bruto in salarios_brutos:
        calculo = calcular_fila_nomina(bruto, anio)
        fila = {
            "Salario Bruto": calculo["salario_bruto"],
            "Cot. Soc. Empresa": calculo["cotizacion_empresa"],
            "Coste Laboral": calculo["coste_laboral"],
            "Cot. Soc. Trab.": calculo["cotizacion_trabajador"],
            "Ren. Previo": calculo["rendimiento_previo"],
            "Gastos Fijos": calculo["gastos_fijos"],
            "Red. Ren. Trab.": calculo["reduccion_trabajo"],
            "Base Imponible": calculo["base_imponible"],
        }
        for k, v in calculo["cuotas_tramos"].items():
            fila[k] = v
        fila.update({
            "Cuota Íntegra": calculo["cuota_integra"],
            "Cuota Mínimo Personal": calculo["cuota_minimo_personal"],
            "Cuota Teórica": calculo["cuota_teorica"],
            "Deducción SMI": calculo["deduccion_smi"],
            "Cuota tras SMI": calculo["cuota_tras_smi"],
            "Límite 43% (Art 85.3)": calculo["limite_retencion_43"],
            "IRPF Final": calculo["irpf_final"],
            "Salario Neto": calculo["salario_neto"],
        })
        resultados.append(fila)
```

- [ ] **Step 5: Run the row-helper tests**

Run:

```bash
pytest tests/test_calculo_salario_irpf.py -v
```

Expected: `2 passed`.

- [ ] **Step 6: Commit**

```bash
git add Calculo_Salario_IRPF.py tests/test_calculo_salario_irpf.py
git commit -m "feat: expose row payroll calculation"
```

---

### Task 3: Add Static Data Generator CLI

**Files:**
- Create: `scripts/generate_static_data.py`
- Create: `tests/test_static_data_generation.py`
- Create: `frontend/public/data/.gitkeep`

- [ ] **Step 1: Write failing generator test**

Create `tests/test_static_data_generation.py` with:

```python
import json

from scripts.generate_static_data import generate_static_data


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def test_generate_static_data_writes_manifest_and_year_file(tmp_path):
    generate_static_data(
        output_dir=tmp_path,
        years=[2026],
        salary_min=0,
        salary_max=10,
        generated_at="2026-04-24T00:00:00Z",
    )

    manifest = read_json(tmp_path / "manifest.json")
    year = read_json(tmp_path / "years" / "2026.json")

    assert manifest["schema"] == "auditoria-fiscal-manifest-v1"
    assert manifest["years"] == [2026]
    assert manifest["salaryRange"] == {"min": 0, "max": 10, "step": 1}
    assert manifest["files"]["years"]["2026"] == "years/2026.json"
    assert year["schema"] == "auditoria-fiscal-year-v1"
    assert year["year"] == 2026
    assert year["salaryMin"] == 0
    assert year["salaryMax"] == 10
    assert len(year["fields"]["salarioNeto"]) == 11
    assert year["fields"]["salarioNeto"][10] > 0
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
pytest tests/test_static_data_generation.py::test_generate_static_data_writes_manifest_and_year_file -v
```

Expected: `FAIL` because `scripts.generate_static_data` does not exist.

- [ ] **Step 3: Create generator implementation**

Create `scripts/generate_static_data.py`:

```python
import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

from Calculo_Salario_IRPF import (
    INFLACION_A_2026,
    calcular_fila_nomina,
    generar_comparativa_inflacion,
    generar_hojas_control,
)


YEAR_FIELDS = {
    "cotizacionEmpresa": "cotizacion_empresa",
    "costeLaboral": "coste_laboral",
    "cotizacionTrabajador": "cotizacion_trabajador",
    "cotizacionEmpresaBase": "cotizacion_empresa_base",
    "cotizacionTrabajadorBase": "cotizacion_trabajador_base",
    "meiEmpresa": "mei_empresa",
    "meiTrabajador": "mei_trabajador",
    "solidaridadEmpresa": "solidaridad_empresa",
    "solidaridadTrabajador": "solidaridad_trabajador",
    "rendimientoPrevio": "rendimiento_previo",
    "reduccionTrabajo": "reduccion_trabajo",
    "baseImponible": "base_imponible",
    "cuotaIntegra": "cuota_integra",
    "cuotaMinimoPersonal": "cuota_minimo_personal",
    "cuotaTeorica": "cuota_teorica",
    "deduccionSmi": "deduccion_smi",
    "cuotaTrasSmi": "cuota_tras_smi",
    "limiteRetencion43": "limite_retencion_43",
    "irpfFinal": "irpf_final",
    "salarioNeto": "salario_neto",
}


def cents(value):
    return int(round(float(value) * 100))


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True),
        encoding="utf-8",
    )


def build_year_payload(year, salary_min, salary_max):
    fields = {public_key: [] for public_key in YEAR_FIELDS}
    for salary in range(salary_min, salary_max + 1):
        row = calcular_fila_nomina(salary, year)
        for public_key, source_key in YEAR_FIELDS.items():
            fields[public_key].append(cents(row[source_key]))

    return {
        "schema": "auditoria-fiscal-year-v1",
        "year": year,
        "salaryMin": salary_min,
        "salaryMax": salary_max,
        "scale": 100,
        "currency": "EUR",
        "fields": fields,
    }


def build_summary(years, generated_at):
    return {
        "schema": "auditoria-fiscal-summary-v1",
        "generatedAt": generated_at,
        "targetYear": 2026,
        "years": years,
        "inflationTo2026": {str(year): round(INFLACION_A_2026[year], 6) for year in years},
    }


def build_manifest(years, salary_min, salary_max, generated_at):
    return {
        "schema": "auditoria-fiscal-manifest-v1",
        "version": "1",
        "generatedAt": generated_at,
        "years": years,
        "salaryRange": {"min": salary_min, "max": salary_max, "step": 1},
        "files": {
            "summary": "summary.json",
            "years": {str(year): f"years/{year}.json" for year in years},
            "charts": {
                "inflationPower": "charts/inflation-power.json",
                "netVsGross": "charts/net-vs-gross.json",
                "burdenBreakdown": "charts/burden-breakdown.json",
            },
            "control": {
                "general": "control/general.json",
                "irpfTramos": "control/irpf-tramos.json",
            },
        },
    }


def generate_control_files(output_dir):
    general, tramos = generar_hojas_control()
    write_json(output_dir / "control" / "general.json", {
        "schema": "auditoria-fiscal-control-general-v1",
        "rows": general.to_dict(orient="records"),
    })
    write_json(output_dir / "control" / "irpf-tramos.json", {
        "schema": "auditoria-fiscal-control-irpf-tramos-v1",
        "rows": tramos.to_dict(orient="records"),
    })


def generate_chart_files(output_dir):
    comparativa = generar_comparativa_inflacion()
    rows = comparativa.to_dict(orient="records")
    write_json(output_dir / "charts" / "inflation-power.json", {
        "schema": "auditoria-fiscal-chart-inflation-power-v1",
        "rows": rows,
    })
    write_json(output_dir / "charts" / "net-vs-gross.json", {
        "schema": "auditoria-fiscal-chart-net-vs-gross-v1",
        "rows": [
            {
                "year": row["Año a Comparar"],
                "gross2026": row["Salario Equivalente (2026)"],
                "netReal": row["Neto Real en su Año"],
                "net2026": row["Neto Real en 2026"],
            }
            for row in rows
        ],
    })
    write_json(output_dir / "charts" / "burden-breakdown.json", {
        "schema": "auditoria-fiscal-chart-burden-breakdown-v1",
        "rows": [
            {
                "year": row["Año a Comparar"],
                "gross2026": row["Salario Equivalente (2026)"],
                "workerSocial": row["SS Tra. (Euros 2026)"],
                "irpf": row["IRPF (Euros 2026)"],
            }
            for row in rows
        ],
    })


def generate_static_data(output_dir, years, salary_min, salary_max, generated_at=None):
    output_dir = Path(output_dir)
    years = [int(year) for year in years]
    generated_at = generated_at or datetime.now(timezone.utc).replace(microsecond=0).isoformat()

    write_json(output_dir / "manifest.json", build_manifest(years, salary_min, salary_max, generated_at))
    write_json(output_dir / "summary.json", build_summary(years, generated_at))

    for year in years:
        write_json(output_dir / "years" / f"{year}.json", build_year_payload(year, salary_min, salary_max))

    generate_control_files(output_dir)
    generate_chart_files(output_dir)


def parse_args():
    parser = argparse.ArgumentParser(description="Generate static JSON data for the Auditor Fiscal frontend.")
    parser.add_argument("--output", default="frontend/public/data")
    parser.add_argument("--salary-min", type=int, default=0)
    parser.add_argument("--salary-max", type=int, default=100000)
    parser.add_argument("--years", nargs="+", type=int, default=list(range(2012, 2027)))
    return parser.parse_args()


def main():
    args = parse_args()
    generate_static_data(
        output_dir=Path(args.output),
        years=args.years,
        salary_min=args.salary_min,
        salary_max=args.salary_max,
    )


if __name__ == "__main__":
    main()
```

- [ ] **Step 4: Create output root marker**

Run:

```bash
mkdir -p frontend/public/data
touch frontend/public/data/.gitkeep
```

- [ ] **Step 5: Run generator test**

Run:

```bash
pytest tests/test_static_data_generation.py::test_generate_static_data_writes_manifest_and_year_file -v
```

Expected: `PASS`.

- [ ] **Step 6: Commit**

```bash
git add scripts/generate_static_data.py tests/test_static_data_generation.py frontend/public/data/.gitkeep
git commit -m "feat: add static data generator"
```

---

### Task 4: Verify Control And Chart Outputs

**Files:**
- Modify: `tests/test_static_data_generation.py`
- Modify: `scripts/generate_static_data.py`

- [ ] **Step 1: Add failing tests for control and chart files**

Append to `tests/test_static_data_generation.py`:

```python
def test_generate_static_data_writes_control_and_chart_files(tmp_path):
    generate_static_data(
        output_dir=tmp_path,
        years=[2025, 2026],
        salary_min=0,
        salary_max=5,
        generated_at="2026-04-24T00:00:00Z",
    )

    general = read_json(tmp_path / "control" / "general.json")
    tramos = read_json(tmp_path / "control" / "irpf-tramos.json")
    inflation = read_json(tmp_path / "charts" / "inflation-power.json")
    net_vs_gross = read_json(tmp_path / "charts" / "net-vs-gross.json")
    burden = read_json(tmp_path / "charts" / "burden-breakdown.json")

    assert general["schema"] == "auditoria-fiscal-control-general-v1"
    assert tramos["schema"] == "auditoria-fiscal-control-irpf-tramos-v1"
    assert any(row["Año"] == 2026 for row in general["rows"])
    assert any(row["Año"] == 2026 for row in tramos["rows"])
    assert inflation["schema"] == "auditoria-fiscal-chart-inflation-power-v1"
    assert net_vs_gross["schema"] == "auditoria-fiscal-chart-net-vs-gross-v1"
    assert burden["schema"] == "auditoria-fiscal-chart-burden-breakdown-v1"
    assert len(inflation["rows"]) > 0
    assert len(net_vs_gross["rows"]) > 0
    assert len(burden["rows"]) > 0
```

- [ ] **Step 2: Run the new test**

Run:

```bash
pytest tests/test_static_data_generation.py::test_generate_static_data_writes_control_and_chart_files -v
```

Expected: `PASS` if Task 3 already wrote all files. If it fails due to non-JSON numeric values, continue with Step 3.

- [ ] **Step 3: Normalize non-finite values before JSON write**

If `json.dumps` fails on infinity or non-serializable values, add this helper above `write_json()` in `scripts/generate_static_data.py`:

```python
def normalize_json_value(value):
    if isinstance(value, float) and value == float("inf"):
        return "En adelante"
    if hasattr(value, "item"):
        return value.item()
    if isinstance(value, dict):
        return {key: normalize_json_value(inner) for key, inner in value.items()}
    if isinstance(value, list):
        return [normalize_json_value(inner) for inner in value]
    return value
```

Then update `write_json()`:

```python
def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(normalize_json_value(data), ensure_ascii=False, separators=(",", ":"), sort_keys=True),
        encoding="utf-8",
    )
```

- [ ] **Step 4: Run all Python tests**

Run:

```bash
pytest -v
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add scripts/generate_static_data.py tests/test_static_data_generation.py
git commit -m "test: verify static control and chart data"
```

---

### Task 5: Add Full-Range Dataset Shape Verification

**Files:**
- Modify: `tests/test_static_data_generation.py`

- [ ] **Step 1: Add full-range shape test for one year**

Append:

```python
def test_one_full_year_contains_100001_salary_positions(tmp_path):
    generate_static_data(
        output_dir=tmp_path,
        years=[2026],
        salary_min=0,
        salary_max=100000,
        generated_at="2026-04-24T00:00:00Z",
    )

    year = read_json(tmp_path / "years" / "2026.json")

    assert year["salaryMin"] == 0
    assert year["salaryMax"] == 100000
    for field_name, values in year["fields"].items():
        assert len(values) == 100001, field_name
```

- [ ] **Step 2: Run the shape test**

Run:

```bash
pytest tests/test_static_data_generation.py::test_one_full_year_contains_100001_salary_positions -v
```

Expected: `PASS`. Runtime can be several seconds because it calculates 100001 rows for one year.

- [ ] **Step 3: Commit**

```bash
git add tests/test_static_data_generation.py
git commit -m "test: verify full year static data shape"
```

---

### Task 6: Generate Production Static Data

**Files:**
- Generated: `frontend/public/data/manifest.json`
- Generated: `frontend/public/data/summary.json`
- Generated: `frontend/public/data/years/2012.json` through `frontend/public/data/years/2026.json`
- Generated: `frontend/public/data/charts/inflation-power.json`
- Generated: `frontend/public/data/charts/net-vs-gross.json`
- Generated: `frontend/public/data/charts/burden-breakdown.json`
- Generated: `frontend/public/data/control/general.json`
- Generated: `frontend/public/data/control/irpf-tramos.json`

- [ ] **Step 1: Generate all static data**

Run:

```bash
python scripts/generate_static_data.py --output frontend/public/data --salary-min 0 --salary-max 100000
```

Expected: command exits with status `0`.

- [ ] **Step 2: Validate generated file set**

Run:

```bash
python - <<'PY'
import json
from pathlib import Path

root = Path("frontend/public/data")
manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
assert manifest["years"] == list(range(2012, 2027))
for year in manifest["years"]:
    path = root / "years" / f"{year}.json"
    payload = json.loads(path.read_text(encoding="utf-8"))
    assert payload["salaryMin"] == 0
    assert payload["salaryMax"] == 100000
    assert len(payload["fields"]["salarioNeto"]) == 100001
print("static data ok")
PY
```

Expected output:

```text
static data ok
```

- [ ] **Step 3: Check data size**

Run:

```bash
du -sh frontend/public/data
```

Expected: prints a size. If the output is larger than `250M`, stop and review field selection before committing generated files.

- [ ] **Step 4: Run full test suite**

Run:

```bash
pytest -v
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add frontend/public/data
git commit -m "data: generate static payroll datasets"
```

---

### Task 7: Document Data Generation Workflow

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Add data-generation section**

In `README.md`, add this section after the dependency installation instructions:

```markdown
## Generación de datos estáticos para el frontend

El frontend no usa backend. Los cálculos se generan previamente desde Python y se publican como JSON estático:

```bash
python scripts/generate_static_data.py --output frontend/public/data --salary-min 0 --salary-max 100000
```

Los ficheros generados incluyen:

- `manifest.json`: años disponibles, rango salarial y rutas.
- `summary.json`: resumen ligero para la carga inicial.
- `years/YYYY.json`: datos exactos por año con salarios implícitos por índice.
- `charts/*.json`: datasets agregados para gráficos.
- `control/*.json`: tablas normativas para auditoría y metodología.
```

- [ ] **Step 2: Run documentation grep**

Run:

```bash
rg -n "generate_static_data|frontend/public/data|manifest.json" README.md
```

Expected: shows the new section lines.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: document static data generation"
```

---

## Self-Review Checklist

- Spec coverage: this plan covers import-safe Python, row-level calculation, static JSON files, manifest, summary, yearly exact data, charts, control data, and tests for generated data.
- Placeholder scan: no unresolved markers, incomplete file names, or undefined command paths are present.
- Type consistency: frontend-facing yearly schema uses `salaryMin`, `salaryMax`, `scale`, `currency`, and `fields`; the frontend plan must consume those exact names.
