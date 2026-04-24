import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { loadChartData, loadControlData, loadManifest } from "./lib/dataClient";

vi.mock("./components/SalaryAuditPanel", () => ({
  SalaryAuditPanel: () => <section>Panel de auditoría salarial</section>,
}));

vi.mock("./tabs/EvolutionTab", () => ({
  default: () => (
    <section>
      <h2>Evolución e inflación real</h2>
    </section>
  ),
}));

vi.mock("./tabs/DataTab", () => ({
  default: () => (
    <section>
      <h2>Datos normativos</h2>
    </section>
  ),
}));

vi.mock("recharts", () => ({
  Bar: () => null,
  BarChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CartesianGrid: () => null,
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

vi.mock("./lib/dataClient", () => ({
  loadChartData: vi.fn(),
  loadControlData: vi.fn(),
  loadManifest: vi.fn(),
}));

const mockedLoadManifest = vi.mocked(loadManifest);
const mockedLoadChartData = vi.mocked(loadChartData);
const mockedLoadControlData = vi.mocked(loadControlData);

function mockManifest() {
  mockedLoadManifest.mockResolvedValue({
    schema: "auditoria-fiscal-manifest-v1",
    version: "1",
    generatedAt: "2026-04-24T00:00:00Z",
    years: [2026],
    salaryRange: { min: 0, max: 100000, step: 1 },
    files: {
      summary: "summary.json",
      years: {},
      charts: {
        inflationPower: "charts/inflation-power.json",
        netVsGross: "charts/net-vs-gross.json",
        burdenBreakdown: "charts/burden-breakdown.json",
      },
      control: {
        general: "control/general.json",
        irpfTramos: "control/irpf-tramos.json",
      },
    },
  });
  mockedLoadChartData.mockResolvedValue({ rows: [] });
  mockedLoadControlData.mockResolvedValue({ rows: [] });
}

describe("App", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders the auditor title", () => {
    mockManifest();

    render(<App />);
    expect(screen.getByRole("heading", { name: /auditor fiscal/i })).toBeInTheDocument();
  });

  it("renders methodology and sources tabs with static audit notes", async () => {
    mockManifest();
    const user = userEvent.setup();

    render(<App />);

    await user.click(screen.getByRole("tab", { name: /metodología/i }));
    expect(await screen.findByRole("heading", { name: /cómo se construye la auditoría/i })).toBeInTheDocument();
    expect(screen.getByText(/la comparativa de poder adquisitivo usa el multiplicador ipc/i)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /fuentes/i }));
    expect(await screen.findByRole("heading", { name: /notas de uso/i })).toBeInTheDocument();
    expect(screen.getByText(/no sustituyen asesoramiento fiscal/i)).toBeInTheDocument();
  });

  it("preloads every evolution chart dataset when opening Evolución", async () => {
    mockManifest();
    const user = userEvent.setup();

    render(<App />);

    await user.click(screen.getByRole("tab", { name: /evolución/i }));

    expect(await screen.findByRole("heading", { name: /evolución e inflación real/i })).toBeInTheDocument();
    expect(mockedLoadChartData).toHaveBeenCalledWith("charts/inflation-power.json");
    expect(mockedLoadChartData).toHaveBeenCalledWith("charts/net-vs-gross.json");
    expect(mockedLoadChartData).toHaveBeenCalledWith("charts/burden-breakdown.json");
  });

  it("preloads every control dataset when opening Datos", async () => {
    mockManifest();
    const user = userEvent.setup();

    render(<App />);

    await user.click(screen.getByRole("tab", { name: /datos/i }));

    expect(await screen.findByRole("heading", { name: /datos normativos/i })).toBeInTheDocument();
    expect(mockedLoadControlData).toHaveBeenCalledWith("control/general.json");
    expect(mockedLoadControlData).toHaveBeenCalledWith("control/irpf-tramos.json");
  });
});
