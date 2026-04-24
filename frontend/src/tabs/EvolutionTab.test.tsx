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
        charts: { inflationPower: "charts/inflation-power.json" },
        control: {},
      },
    });
    mockedLoadChartData
      .mockRejectedValueOnce(new Error("Serie no disponible"))
      .mockResolvedValueOnce({
        rows: [
          { year: 2025, gross2026: 35000, annualPurchasingPowerDelta: -125.5 },
          { year: 2026, gross2026: 35000, annualPurchasingPowerDelta: 0 },
        ],
      });

    render(<EvolutionTab />);

    expect(await screen.findByText("Serie no disponible")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /reintentar/i }));

    expect(await screen.findByRole("heading", { name: /evolución e inflación real/i })).toBeInTheDocument();
    const summary = screen.getByRole("table", { name: /resumen accesible/i });
    expect(within(summary).getByRole("cell", { name: "-125,5 €" })).toBeInTheDocument();
    await waitFor(() => {
      expect(mockedLoadChartData).toHaveBeenCalledTimes(2);
    });
  });
});
