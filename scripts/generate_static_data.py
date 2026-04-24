import argparse
import json
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from Calculo_Salario_IRPF import (
    INFLACION_A_2026,
    calcular_fila_nomina,
    generar_comparativa_inflacion,
    generar_hojas_control,
)


DEFAULT_GENERATED_AT = "2026-04-24T00:00:00Z"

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
        "rows": [
            {
                "year": row["Año a Comparar"],
                "gross2026": row["Salario Equivalente (2026)"],
                "inflationMultiplier": row["Multiplicador IPC Acum."],
                "accumulatedInflationPct": row["IPC Acumulado (%)"],
                "nominalGross": row["Salario Bruto Nominal"],
                "laborCost2026": row["Coste Lab. (Euros 2026)"],
                "employerSocial2026": row["SS Emp. (Euros 2026)"],
                "workerSocial2026": row["SS Tra. (Euros 2026)"],
                "irpf2026": row["IRPF (Euros 2026)"],
                "netRealHistorical": row["Neto Real en su Año"],
                "netReal2026": row["Neto Real en 2026"],
                "monthlyPurchasingPowerDelta": row[
                    "Variación Poder Adquisitivo Mensual vs 2026 (12 pagas)"
                ],
                "annualPurchasingPowerDelta": row["Pérdida/Ganancia Anual Poder Adq."],
            }
            for row in rows
        ],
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
    generated_at = generated_at or DEFAULT_GENERATED_AT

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
    parser.add_argument("--generated-at", default=DEFAULT_GENERATED_AT)
    return parser.parse_args()


def main():
    args = parse_args()
    generate_static_data(
        output_dir=Path(args.output),
        years=args.years,
        salary_min=args.salary_min,
        salary_max=args.salary_max,
        generated_at=args.generated_at,
    )


if __name__ == "__main__":
    main()
