import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import DataTab from "./DataTab";
import { loadControlData, loadManifest } from "../lib/dataClient";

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
        control: { general: "control/general.json" },
      },
    });
    mockedLoadControlData
      .mockRejectedValueOnce(new Error("Control no disponible"))
      .mockResolvedValueOnce({ rows: [{ Año: 2026, "SS Empleado %": 6.48 }] });

    render(<DataTab />);

    expect(await screen.findByText("Control no disponible")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /reintentar/i }));

    expect(await screen.findByRole("heading", { name: /datos normativos/i })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "2026" })).toBeInTheDocument();
    await waitFor(() => {
      expect(mockedLoadControlData).toHaveBeenCalledTimes(2);
    });
  });
});
