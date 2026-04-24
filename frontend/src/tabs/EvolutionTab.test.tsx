import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import EvolutionTab from "./EvolutionTab";
import { loadChartData, loadManifest } from "../lib/dataClient";

vi.mock("recharts", () => ({
  Bar: () => null,
  BarChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CartesianGrid: () => null,
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

vi.mock("../lib/dataClient", () => ({
  loadChartData: vi.fn(),
  loadManifest: vi.fn(),
}));

const mockedLoadManifest = vi.mocked(loadManifest);
const mockedLoadChartData = vi.mocked(loadChartData);

describe("EvolutionTab", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("recovers from a failed chart load and exposes an accessible chart summary", async () => {
    const user = userEvent.setup();
    mockedLoadManifest.mockResolvedValue({
      schema: "auditoria-fiscal-manifest-v1",
      version: "1",
      generatedAt: "2026-04-24T00:00:00Z",
      years: [2025, 2026],
      salaryRange: { min: 0, max: 100000, step: 1 },
      files: {
        summary: "summary.json",
        years: {},
        charts: {
          inflationPower: "charts/inflation-power.json",
          netVsGross: "charts/net-vs-gross.json",
          burdenBreakdown: "charts/burden-breakdown.json",
        },
        control: {},
      },
    });
    let firstInflationRequest = true;
    mockedLoadChartData.mockImplementation(async (path) => {
      if (path === "charts/inflation-power.json" && firstInflationRequest) {
        firstInflationRequest = false;
        throw new Error("Serie no disponible");
      }

      if (path === "charts/inflation-power.json") {
        return {
          rows: [
            { year: 2025, gross2026: 35000, annualPurchasingPowerDelta: -125.5 },
            { year: 2026, gross2026: 35000, annualPurchasingPowerDelta: 0 },
          ],
        };
      }

      return {
        rows: [
          { year: 2025, gross2026: 35000, net2026: 27000, netReal: 26200, irpf: 4300, workerSocial: 2268 },
        ],
      };
    });

    render(<EvolutionTab />);

    expect(await screen.findByText("Serie no disponible")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /reintentar/i }));

    expect(await screen.findByRole("heading", { name: /evolución e inflación real/i })).toBeInTheDocument();
    const summary = screen.getByRole("table", { name: /resumen accesible/i });
    expect(within(summary).getByRole("cell", { name: "-125,5 €" })).toBeInTheDocument();
    await waitFor(() => {
      expect(mockedLoadChartData).toHaveBeenCalledWith("charts/inflation-power.json");
      expect(mockedLoadChartData).toHaveBeenCalledWith("charts/net-vs-gross.json");
      expect(mockedLoadChartData).toHaveBeenCalledWith("charts/burden-breakdown.json");
    });
  });

  it("loads and renders every published evolution chart dataset", async () => {
    mockedLoadManifest.mockResolvedValue({
      schema: "auditoria-fiscal-manifest-v1",
      version: "1",
      generatedAt: "2026-04-24T00:00:00Z",
      years: [2025, 2026],
      salaryRange: { min: 0, max: 100000, step: 1 },
      files: {
        summary: "summary.json",
        years: {},
        charts: {
          inflationPower: "charts/inflation-power.json",
          netVsGross: "charts/net-vs-gross.json",
          burdenBreakdown: "charts/burden-breakdown.json",
        },
        control: {},
      },
    });
    mockedLoadChartData.mockImplementation(async (path) => {
      if (path === "charts/inflation-power.json") {
        return {
          rows: [
            { year: 2025, gross2026: 35000, annualPurchasingPowerDelta: -125.5 },
            { year: 2026, gross2026: 35000, annualPurchasingPowerDelta: 0 },
          ],
        };
      }

      if (path === "charts/net-vs-gross.json") {
        return {
          rows: [
            { year: 2025, gross2026: 35000, net2026: 27000, netReal: 26200 },
            { year: 2026, gross2026: 35000, net2026: 27250, netReal: 27250 },
          ],
        };
      }

      return {
        rows: [
          { year: 2025, gross2026: 35000, irpf: 4300, workerSocial: 2268 },
          { year: 2026, gross2026: 35000, irpf: 4500, workerSocial: 2268 },
        ],
      };
    });

    render(<EvolutionTab />);

    expect(await screen.findByRole("heading", { name: /evolución e inflación real/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /neto vs bruto/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /carga fiscal por salario/i })).toBeInTheDocument();

    const netVsGrossTable = screen.getByRole("table", { name: /resumen de neto vs bruto/i });
    expect(within(netVsGrossTable).getByRole("cell", { name: "27.000 €" })).toBeInTheDocument();

    const burdenTable = screen.getByRole("table", { name: /resumen de carga fiscal/i });
    expect(within(burdenTable).getByRole("cell", { name: "4500 €" })).toBeInTheDocument();
    expect(within(burdenTable).getAllByRole("cell", { name: "2268 €" })).toHaveLength(2);

    expect(mockedLoadChartData).toHaveBeenCalledWith("charts/inflation-power.json");
    expect(mockedLoadChartData).toHaveBeenCalledWith("charts/net-vs-gross.json");
    expect(mockedLoadChartData).toHaveBeenCalledWith("charts/burden-breakdown.json");
  });
});
