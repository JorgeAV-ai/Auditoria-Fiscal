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

function getAvailableIrpfYears(rows: IrpfRow[]) {
  return Array.from(new Set(rows.map((row) => row["Año"]))).sort((left, right) => left - right);
}

export function buildIrpfStepSeries(rows: IrpfRow[], years = getAvailableIrpfYears(rows)): IrpfStepSeries[] {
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
