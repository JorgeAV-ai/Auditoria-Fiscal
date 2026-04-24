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
