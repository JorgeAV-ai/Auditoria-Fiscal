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
