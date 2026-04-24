import { describe, expect, it } from "vitest";
import {
  buildControlGeneralRows,
  buildIrpfStepSeries,
  getControlGeneralColumns,
  getDeltaImpact,
} from "./dataTabModel";

const controlRows = [
  {
    "Art.20 Red. Máxima": 4080,
    "Año": 2012,
    "Base Máx. Anual": 39150,
    "MEI Empleado %": 0,
    "Mín. Exento Retención": 11162,
    "SS Empleado %": 6.35,
  },
  {
    "Art.20 Red. Máxima": 3700,
    "Año": 2015,
    "Base Máx. Anual": 43272,
    "MEI Empleado %": 0,
    "Mín. Exento Retención": 12000,
    "SS Empleado %": 6.35,
  },
  {
    "Art.20 Red. Máxima": 7302,
    "Año": 2026,
    "Base Máx. Anual": 61214.4,
    "MEI Empleado %": 0.15,
    "Mín. Exento Retención": 15876,
    "SS Empleado %": 6.35,
  },
];

const irpfRows = [
  { "Año": 2012, "Nº Tramo": 1, "Hasta Base": 17707, "Tipo %": 24.75 },
  { "Año": 2012, "Nº Tramo": 2, "Hasta Base": "En adelante", "Tipo %": 30 },
  { "Año": 2018, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 19 },
  { "Año": 2018, "Nº Tramo": 2, "Hasta Base": "En adelante", "Tipo %": 24 },
  { "Año": 2026, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 19 },
  { "Año": 2026, "Nº Tramo": 2, "Hasta Base": 20200, "Tipo %": 24 },
  { "Año": 2026, "Nº Tramo": 3, "Hasta Base": "En adelante", "Tipo %": 30 },
];

describe("dataTabModel", () => {
  it("moves Año to the first control-general column", () => {
    expect(getControlGeneralColumns(controlRows)[0]).toBe("Año");
  });

  it("classifies worker impact deltas", () => {
    expect(getDeltaImpact("Mín. Exento Retención", 838)).toBe("positive");
    expect(getDeltaImpact("MEI Empleado %", 0.15)).toBe("negative");
    expect(getDeltaImpact("Base Máx. Anual", 4122)).toBe("conditional");
    expect(getDeltaImpact("SS Empleado %", 0)).toBe("neutral");
    expect(getDeltaImpact("Campo desconocido", 10)).toBe("neutral");
  });

  it("builds control rows with previous-year deltas", () => {
    const rows = buildControlGeneralRows(controlRows);
    expect(rows[0].cells["Mín. Exento Retención"].delta).toBeNull();
    expect(rows[1].cells["Mín. Exento Retención"].delta?.amount).toBe(838);
    expect(rows[1].cells["Mín. Exento Retención"].delta?.impact).toBe("positive");
    expect(rows[2].cells["MEI Empleado %"].delta?.impact).toBe("negative");
    expect(rows[2].cells["Base Máx. Anual"].delta?.impact).toBe("conditional");
  });

  it("builds default IRPF step series for 2012, 2018, and 2026", () => {
    const series = buildIrpfStepSeries(irpfRows);
    expect(series.map((entry) => entry.year)).toEqual([2012, 2018, 2026]);
    expect(series[0].points[0]).toEqual({ base: 0, rate: 24.75 });
    expect(series[2].points.at(-1)).toEqual({ base: 300000, rate: 30 });
  });
});
