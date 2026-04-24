import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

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


def test_generate_static_data_defaults_are_deterministic(tmp_path):
    first = tmp_path / "first"
    second = tmp_path / "second"
    kwargs = {
        "years": [2026],
        "salary_min": 0,
        "salary_max": 10,
    }

    generate_static_data(output_dir=first, **kwargs)
    generate_static_data(output_dir=second, **kwargs)

    assert read_json(first / "manifest.json") == read_json(second / "manifest.json")
    assert read_json(first / "summary.json") == read_json(second / "summary.json")


def test_generate_static_data_script_invocation_writes_manifest(tmp_path):
    script = Path(__file__).resolve().parents[1] / "scripts" / "generate_static_data.py"

    subprocess.run(
        [
            sys.executable,
            str(script),
            "--output",
            str(tmp_path),
            "--salary-min",
            "0",
            "--salary-max",
            "1",
            "--years",
            "2026",
        ],
        check=True,
    )

    assert (tmp_path / "manifest.json").exists()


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
    assert set(inflation["rows"][0]) == {
        "year",
        "gross2026",
        "inflationMultiplier",
        "accumulatedInflationPct",
        "nominalGross",
        "laborCost2026",
        "employerSocial2026",
        "workerSocial2026",
        "irpf2026",
        "netRealHistorical",
        "netReal2026",
        "monthlyPurchasingPowerDelta",
        "annualPurchasingPowerDelta",
    }
    assert set(net_vs_gross["rows"][0]) == {
        "year",
        "gross2026",
        "netReal",
        "net2026",
    }
    assert set(burden["rows"][0]) == {
        "year",
        "gross2026",
        "workerSocial",
        "irpf",
    }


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
