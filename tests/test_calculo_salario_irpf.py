import ast
import sys
from pathlib import Path


MODULE = Path(__file__).resolve().parents[1] / "Calculo_Salario_IRPF.py"
sys.path.insert(0, str(MODULE.parent))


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
