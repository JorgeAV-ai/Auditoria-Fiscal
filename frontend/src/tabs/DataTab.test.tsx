import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import DataTab from "./DataTab";
import { DataSubTabs } from "./DataSubTabs";
import { loadControlData, loadManifest } from "../lib/dataClient";

vi.mock("recharts", () => ({
  CartesianGrid: () => null,
  Legend: () => null,
  Line: ({ name }: { name: string }) => <span data-testid={`irpf-line-${name}`} />,
  LineChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

vi.mock("../lib/dataClient", () => ({
  loadControlData: vi.fn(),
  loadManifest: vi.fn(),
}));

const mockedLoadManifest = vi.mocked(loadManifest);
const mockedLoadControlData = vi.mocked(loadControlData);

describe("DataTab", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("recovers from a failed data load when retried from the tab content", async () => {
    const user = userEvent.setup();
    mockedLoadManifest.mockResolvedValue({
      schema: "auditoria-fiscal-manifest-v1",
      version: "1",
      generatedAt: "2026-04-24T00:00:00Z",
      years: [2026],
      salaryRange: { min: 0, max: 100000, step: 1 },
      files: {
        summary: "summary.json",
        years: {},
        charts: {},
        control: { general: "control/general.json", irpfTramos: "control/irpf-tramos.json" },
      },
    });
    let firstGeneralRequest = true;
    mockedLoadControlData.mockImplementation(async (path) => {
      if (path === "control/general.json" && firstGeneralRequest) {
        firstGeneralRequest = false;
        throw new Error("Control no disponible");
      }

      if (path === "control/general.json") {
        return { rows: [{ Año: 2026, "SS Empleado %": 6.48 }] };
      }

      return { rows: [] };
    });

    render(<DataTab />);

    expect(await screen.findByText("Control no disponible")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /reintentar/i }));

    expect(await screen.findByRole("heading", { name: /datos normativos/i })).toBeInTheDocument();
    await user.click(await screen.findByRole("tab", { name: "Control general" }));
    expect(screen.getByRole("rowheader", { name: "2026" })).toBeInTheDocument();
    await waitFor(() => {
      expect(mockedLoadControlData).toHaveBeenCalledWith("control/general.json");
      expect(mockedLoadControlData).toHaveBeenCalledWith("control/irpf-tramos.json");
    });
  });

  it("loads and renders general controls and IRPF bracket rows", async () => {
    const user = userEvent.setup();
    mockedLoadManifest.mockResolvedValue({
      schema: "auditoria-fiscal-manifest-v1",
      version: "1",
      generatedAt: "2026-04-24T00:00:00Z",
      years: [2026],
      salaryRange: { min: 0, max: 100000, step: 1 },
      files: {
        summary: "summary.json",
        years: {},
        charts: {},
        control: { general: "control/general.json", irpfTramos: "control/irpf-tramos.json" },
      },
    });
    mockedLoadControlData.mockImplementation(async (path) => {
      if (path === "control/general.json") {
        return { rows: [{ Año: 2026, "Base Máx. Anual": 58728, "SS Empleado %": 6.48 }] };
      }

      return { rows: [{ Año: 2026, "Nº Tramo": 2, "Hasta Base": 35200, "Tipo %": 30 }] };
    });

    render(<DataTab />);

    const controlGeneralTab = await screen.findByRole("tab", { name: "Control general" });
    await user.click(controlGeneralTab);
    expect(screen.getByRole("heading", { name: /control general/i })).toBeInTheDocument();

    const controlTable = screen.getByRole("table", { name: /control general/i });
    expect(screen.getByRole("columnheader", { name: "Base Máx. Anual" })).toBeInTheDocument();
    expect(controlTable).toHaveTextContent("58.728");

    await user.click(screen.getByRole("tab", { name: "Tramos IRPF" }));
    expect(screen.getByRole("heading", { name: "Tramos IRPF" })).toBeInTheDocument();

    const irpfTable = screen.getByRole("table", { name: "Tramos IRPF" });
    expect(irpfTable).toHaveTextContent("35.200");
    expect(irpfTable).toHaveTextContent("30");

    expect(mockedLoadControlData).toHaveBeenCalledWith("control/general.json");
    expect(mockedLoadControlData).toHaveBeenCalledWith("control/irpf-tramos.json");
  });

  it("renders Control General with Año first and worker-impact deltas", async () => {
    const user = userEvent.setup();
    mockedLoadManifest.mockResolvedValue({
      schema: "auditoria-fiscal-manifest-v1",
      version: "1",
      generatedAt: "2026-04-24T00:00:00Z",
      years: [2026],
      salaryRange: { min: 0, max: 100000, step: 1 },
      files: {
        summary: "summary.json",
        years: {},
        charts: {},
        control: { general: "control/general.json", irpfTramos: "control/irpf-tramos.json" },
      },
    });
    mockedLoadControlData
      .mockResolvedValueOnce({
        rows: [
          { "Año": 2025, "Mín. Exento Retención": 14000, "MEI Empleado %": 0.13, "Base Máx. Anual": 58914 },
          { "Año": 2026, "Mín. Exento Retención": 15876, "MEI Empleado %": 0.15, "Base Máx. Anual": 61214.4 },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ "Año": 2026, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 19 }] });

    render(<DataTab />);

    await user.click(await screen.findByRole("tab", { name: "Control general" }));
    const table = await screen.findByRole("table", { name: "Control general" });
    const headers = within(table).getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers[0]).toBe("Año");
    expect(screen.getByText("+1876 mejora")).toHaveClass("delta-badge--positive");
    expect(screen.getByText("+0,02 carga")).toHaveClass("delta-badge--negative");
    expect(screen.getByText("+2300,4 condicional")).toHaveClass("delta-badge--conditional");
    expect(screen.getByLabelText("+1876 mejora: mejora para trabajador")).toBeInTheDocument();
  });

  it("opens Datos on the Resumen subtab and switches to internal sections", async () => {
    const user = userEvent.setup();
    mockedLoadManifest.mockResolvedValue({
      schema: "auditoria-fiscal-manifest-v1",
      version: "1",
      generatedAt: "2026-04-24T00:00:00Z",
      years: [2026],
      salaryRange: { min: 0, max: 100000, step: 1 },
      files: {
        summary: "summary.json",
        years: {},
        charts: {},
        control: { general: "control/general.json", irpfTramos: "control/irpf-tramos.json" },
      },
    });
    mockedLoadControlData
      .mockResolvedValueOnce({
        rows: [
          { "Año": 2025, "MEI Empleado %": 0.13, "Base Máx. Anual": 58914, "Mín. Exento Retención": 15876, "Art.20 Red. Máxima": 7302 },
          { "Año": 2026, "MEI Empleado %": 0.15, "Base Máx. Anual": 61214.4, "Mín. Exento Retención": 15876, "Art.20 Red. Máxima": 7302 },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ "Año": 2026, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 19 }] });

    render(<DataTab />);

    expect(await screen.findByRole("tab", { name: "Resumen" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { name: "Hallazgos normativos" })).toBeInTheDocument();
    expect(screen.getByText("+0,02 carga")).toHaveClass("delta-badge--negative");
    expect(screen.getByText("+2300,4 condicional")).toHaveClass("delta-badge--conditional");
    expect(screen.queryByRole("tab", { name: /cargado/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Control general" }));
    expect(screen.getByRole("table", { name: "Control general" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Tramos IRPF" }));
    expect(screen.getByRole("img", { name: "Gráfica escalonada de tramos IRPF" })).toBeInTheDocument();
  });

  it("renders an IRPF step chart with an accessible year summary", async () => {
    const user = userEvent.setup();
    mockedLoadManifest.mockResolvedValue({
      schema: "auditoria-fiscal-manifest-v1",
      version: "1",
      generatedAt: "2026-04-24T00:00:00Z",
      years: [2026],
      salaryRange: { min: 0, max: 100000, step: 1 },
      files: {
        summary: "summary.json",
        years: {},
        charts: {},
        control: { general: "control/general.json", irpfTramos: "control/irpf-tramos.json" },
      },
    });
    mockedLoadControlData
      .mockResolvedValueOnce({ rows: [{ "Año": 2026, "SS Empleado %": 6.35 }] })
      .mockResolvedValueOnce({
        rows: [
          { "Año": 2012, "Nº Tramo": 1, "Hasta Base": 17707, "Tipo %": 24.75 },
          { "Año": 2012, "Nº Tramo": 2, "Hasta Base": "En adelante", "Tipo %": 30 },
          { "Año": 2015, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 20 },
          { "Año": 2015, "Nº Tramo": 2, "Hasta Base": "En adelante", "Tipo %": 25 },
          { "Año": 2018, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 19 },
          { "Año": 2018, "Nº Tramo": 2, "Hasta Base": "En adelante", "Tipo %": 24 },
          { "Año": 2026, "Nº Tramo": 1, "Hasta Base": 12450, "Tipo %": 19 },
          { "Año": 2026, "Nº Tramo": 2, "Hasta Base": 20200, "Tipo %": 24 },
          { "Año": 2026, "Nº Tramo": 3, "Hasta Base": "En adelante", "Tipo %": 30 },
        ],
      });

    render(<DataTab />);

    await user.click(await screen.findByRole("tab", { name: "Tramos IRPF" }));
    expect(await screen.findByRole("heading", { name: "Mapa de tramos IRPF" })).toBeInTheDocument();
    const chart = screen.getByRole("img", { name: "Gráfica escalonada de tramos IRPF" });
    expect(chart).toBeInTheDocument();

    const summary = screen.getByRole("table", { name: "Resumen accesible de tramos IRPF" });
    expect(within(summary).getByRole("cell", { name: "2012" })).toBeInTheDocument();
    expect(within(summary).getByRole("cell", { name: "2015" })).toBeInTheDocument();
    expect(within(summary).getByRole("cell", { name: "2018" })).toBeInTheDocument();
    expect(within(summary).getByRole("cell", { name: "2026" })).toBeInTheDocument();

    const year2015 = screen.getByRole("button", { name: "2015" });
    expect(year2015).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("irpf-line-2015")).toBeInTheDocument();

    await user.click(year2015);

    expect(year2015).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByTestId("irpf-line-2015")).not.toBeInTheDocument();
    expect(within(summary).queryByRole("cell", { name: "2015" })).not.toBeInTheDocument();

    const irpfTable = screen.getByRole("table", { name: "Tramos IRPF" });
    expect(chart.compareDocumentPosition(irpfTable) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("DataSubTabs", () => {
  const baseTabs = [
    { id: "summary", label: "Resumen", content: <p>Panel resumen</p> },
    { id: "control-general", label: "Control general", content: <p>Panel control general</p> },
    { id: "irpf-brackets", label: "Tramos IRPF", content: <p>Panel IRPF</p> },
  ];

  it("moves through internal tabs with arrow, Home, and End keys", async () => {
    const user = userEvent.setup();

    render(<DataSubTabs tabs={baseTabs} />);

    const summaryTab = screen.getByRole("tab", { name: "Resumen" });
    const controlTab = screen.getByRole("tab", { name: "Control general" });
    const irpfTab = screen.getByRole("tab", { name: "Tramos IRPF" });

    summaryTab.focus();
    await user.keyboard("{ArrowRight}");
    expect(controlTab).toHaveAttribute("aria-selected", "true");
    expect(controlTab).toHaveFocus();

    await user.keyboard("{ArrowRight}");
    expect(irpfTab).toHaveAttribute("aria-selected", "true");
    expect(irpfTab).toHaveFocus();

    await user.keyboard("{ArrowLeft}");
    expect(controlTab).toHaveAttribute("aria-selected", "true");
    expect(controlTab).toHaveFocus();

    await user.keyboard("{End}");
    expect(irpfTab).toHaveAttribute("aria-selected", "true");
    expect(irpfTab).toHaveFocus();

    await user.keyboard("{Home}");
    expect(summaryTab).toHaveAttribute("aria-selected", "true");
    expect(summaryTab).toHaveFocus();
  });

  it("resets the active internal tab when the current tab id disappears", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DataSubTabs tabs={baseTabs} />);

    await user.click(screen.getByRole("tab", { name: "Tramos IRPF" }));
    expect(screen.getByRole("tab", { name: "Tramos IRPF" })).toHaveAttribute("aria-selected", "true");

    rerender(<DataSubTabs tabs={baseTabs.slice(0, 2)} />);
    expect(screen.getByRole("tab", { name: "Resumen" })).toHaveAttribute("aria-selected", "true");

    rerender(<DataSubTabs tabs={baseTabs} />);
    expect(screen.getByRole("tab", { name: "Resumen" })).toHaveAttribute("aria-selected", "true");
  });
});
