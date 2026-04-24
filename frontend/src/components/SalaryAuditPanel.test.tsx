import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearDataCacheForTests } from "../lib/dataClient";
import type { Manifest, YearData } from "../lib/types";
import { SalaryAuditPanel } from "./SalaryAuditPanel";

const manifest: Manifest = {
  schema: "auditoria-fiscal-manifest-v1",
  version: "1",
  generatedAt: "2026-04-24T00:00:00Z",
  years: [2026],
  salaryRange: { min: 0, max: 10, step: 1 },
  files: {
    summary: "summary.json",
    years: { "2026": "years/2026.json" },
    charts: {},
    control: {},
  },
};

const row = (lastValue: number) => Array.from({ length: 11 }, (_, index) => (index === 10 ? lastValue : 0));

const yearData: YearData = {
  schema: "auditoria-fiscal-year-v1",
  year: 2026,
  salaryMin: 0,
  salaryMax: 10,
  scale: 100,
  currency: "EUR",
  fields: {
    cotizacionEmpresa: row(31),
    costeLaboral: row(1031),
    cotizacionTrabajador: row(60),
    cotizacionEmpresaBase: row(30),
    cotizacionTrabajadorBase: row(60),
    meiEmpresa: row(1),
    meiTrabajador: row(0),
    solidaridadEmpresa: row(0),
    solidaridadTrabajador: row(0),
    rendimientoPrevio: row(940),
    reduccionTrabajo: row(730200),
    baseImponible: row(0),
    cuotaIntegra: row(0),
    cuotaMinimoPersonal: row(105450),
    cuotaTeorica: row(0),
    deduccionSmi: row(59089),
    cuotaTrasSmi: row(0),
    limiteRetencion43: row(0),
    irpfFinal: row(0),
    salarioNeto: row(940),
  },
};

function createFetchMock(yearResponse: () => Promise<Response> | Response = () => new Response(JSON.stringify(yearData))) {
  return vi.fn(async (url: string | URL | Request) => {
    const requestUrl = String(url);

    if (requestUrl.endsWith("/data/manifest.json")) {
      return new Response(JSON.stringify(manifest));
    }

    if (requestUrl.endsWith("/data/years/2026.json")) {
      return yearResponse();
    }

    return new Response("{}", { status: 404 });
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  clearDataCacheForTests();
});

describe("SalaryAuditPanel", () => {
  it("loads exact year data and audits a salary", async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(<SalaryAuditPanel />);

    await waitFor(() => {
      expect(screen.getByLabelText("Año fiscal")).toBeInTheDocument();
      expect(screen.getByLabelText("Salario bruto anual")).toBeInTheDocument();
    });

    const salaryInput = screen.getByLabelText("Salario bruto anual");
    await user.clear(salaryInput);
    await user.type(salaryInput, "10");
    await user.click(screen.getByRole("button", { name: "Auditar salario" }));

    expect(await screen.findByText("Neto anual")).toBeInTheDocument();
    expect(screen.getByText("9,40 €")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/data/years/2026.json"));
  });

  it("shows dataset traceability after an audit result", async () => {
    vi.stubGlobal("fetch", createFetchMock());
    const user = userEvent.setup();

    render(<SalaryAuditPanel />);

    const salaryInput = await screen.findByLabelText("Salario bruto anual");
    await user.clear(salaryInput);
    await user.type(salaryInput, "10");
    await user.click(screen.getByRole("button", { name: "Auditar salario" }));

    expect(await screen.findByText("Neto anual")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /trazabilidad del dataset/i })).toBeInTheDocument();
    expect(screen.getByText("Versión dataset")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("Generado")).toBeInTheDocument();
    expect(screen.getByText("2026-04-24T00:00:00Z")).toBeInTheDocument();
    expect(screen.getByText("Año fiscal seleccionado")).toBeInTheDocument();
    expect(screen.getByText("Ruta dataset anual")).toBeInTheDocument();
    expect(screen.getByText("years/2026.json")).toBeInTheDocument();
  });

  it("warns when the manifest has no dataset version", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        const requestUrl = String(url);

        if (requestUrl.endsWith("/data/manifest.json")) {
          return new Response(JSON.stringify({ ...manifest, version: "" }));
        }

        if (requestUrl.endsWith("/data/years/2026.json")) {
          return new Response(JSON.stringify(yearData));
        }

        return new Response("{}", { status: 404 });
      }),
    );
    const user = userEvent.setup();

    render(<SalaryAuditPanel />);

    const salaryInput = await screen.findByLabelText("Salario bruto anual");
    await user.clear(salaryInput);
    await user.type(salaryInput, "10");
    await user.click(screen.getByRole("button", { name: "Auditar salario" }));

    expect(await screen.findByText("Neto anual")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Falta la versión del dataset.");
  });

  it("warns when the manifest omits the dataset version", async () => {
    const manifestWithoutVersion: Omit<Manifest, "version"> = {
      schema: manifest.schema,
      generatedAt: manifest.generatedAt,
      years: manifest.years,
      salaryRange: manifest.salaryRange,
      files: manifest.files,
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        const requestUrl = String(url);

        if (requestUrl.endsWith("/data/manifest.json")) {
          return new Response(JSON.stringify(manifestWithoutVersion));
        }

        if (requestUrl.endsWith("/data/years/2026.json")) {
          return new Response(JSON.stringify(yearData));
        }

        return new Response("{}", { status: 404 });
      }),
    );
    const user = userEvent.setup();

    render(<SalaryAuditPanel />);

    const salaryInput = await screen.findByLabelText("Salario bruto anual");
    await user.clear(salaryInput);
    await user.type(salaryInput, "10");
    await user.click(screen.getByRole("button", { name: "Auditar salario" }));

    expect(await screen.findByText("Neto anual")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Falta la versión del dataset.");
  });

  it("rejects blank salary input instead of auditing zero", async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(<SalaryAuditPanel />);

    const salaryInput = await screen.findByLabelText("Salario bruto anual");
    await user.clear(salaryInput);
    await user.click(screen.getByRole("button", { name: "Auditar salario" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Introduce un salario anual en euros enteros.");
    expect(screen.queryByText("Neto anual")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining("/data/years/2026.json"));
  });

  it("removes the previous audit result when validation fails", async () => {
    vi.stubGlobal("fetch", createFetchMock());
    const user = userEvent.setup();

    render(<SalaryAuditPanel />);

    const salaryInput = await screen.findByLabelText("Salario bruto anual");
    await user.clear(salaryInput);
    await user.type(salaryInput, "10");
    await user.click(screen.getByRole("button", { name: "Auditar salario" }));

    expect(await screen.findByText("Neto anual")).toBeInTheDocument();

    await user.clear(salaryInput);
    await user.type(salaryInput, "11");
    await user.click(screen.getByRole("button", { name: "Auditar salario" }));

    expect(screen.getByRole("alert")).toHaveTextContent("El salario debe estar entre 0 y 10 euros.");
    expect(screen.queryByText("Neto anual")).not.toBeInTheDocument();
  });

  it("disables the year, salary, and submit controls during an in-flight year fetch", async () => {
    let resolveYear!: (response: Response) => void;
    const yearRequest = new Promise<Response>((resolve) => {
      resolveYear = resolve;
    });
    vi.stubGlobal("fetch", createFetchMock(() => yearRequest));
    const user = userEvent.setup();

    render(<SalaryAuditPanel />);

    const yearSelect = await screen.findByLabelText("Año fiscal");
    const salaryInput = screen.getByLabelText("Salario bruto anual");
    const submitButton = screen.getByRole("button", { name: "Auditar salario" });

    await user.clear(salaryInput);
    await user.type(salaryInput, "10");
    await user.click(submitButton);

    expect(yearSelect).toBeDisabled();
    expect(salaryInput).toBeDisabled();
    expect(submitButton).toBeDisabled();

    resolveYear(new Response(JSON.stringify(yearData)));

    expect(await screen.findByText("Neto anual")).toBeInTheDocument();
  });

  it("does not fetch year JSON before submit", async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);

    render(<SalaryAuditPanel />);

    await screen.findByLabelText("Salario bruto anual");

    expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining("/data/years/2026.json"));
  });
});
