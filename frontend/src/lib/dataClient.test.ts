import { afterEach, describe, expect, it, vi } from "vitest";
import { clearDataCacheForTests, getYearAuditRow, loadManifest, loadYearData } from "./dataClient";
import type { YearData } from "./types";

const yearPayload: YearData = {
  schema: "auditoria-fiscal-year-v1",
  year: 2026,
  salaryMin: 0,
  salaryMax: 10,
  scale: 100,
  currency: "EUR",
  fields: {
    cotizacionEmpresa: [0, 31, 62],
    costeLaboral: [0, 131, 262],
    cotizacionTrabajador: [0, 6, 12],
    cotizacionEmpresaBase: [0, 30, 60],
    cotizacionTrabajadorBase: [0, 6, 12],
    meiEmpresa: [0, 1, 2],
    meiTrabajador: [0, 0, 0],
    solidaridadEmpresa: [0, 0, 0],
    solidaridadTrabajador: [0, 0, 0],
    rendimientoPrevio: [0, 94, 188],
    reduccionTrabajo: [730200, 730200, 730200],
    baseImponible: [0, 0, 0],
    cuotaIntegra: [0, 0, 0],
    cuotaMinimoPersonal: [105450, 105450, 105450],
    cuotaTeorica: [0, 0, 0],
    deduccionSmi: [59089, 59089, 59089],
    cuotaTrasSmi: [0, 0, 0],
    limiteRetencion43: [0, 0, 0],
    irpfFinal: [0, 0, 0],
    salarioNeto: [0, 94, 188],
  },
};

afterEach(() => {
  vi.restoreAllMocks();
  clearDataCacheForTests();
});

describe("dataClient", () => {
  it("loads manifest from public data path", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({
        schema: "auditoria-fiscal-manifest-v1",
        version: "1",
        generatedAt: "2026-04-24T00:00:00Z",
        years: [2026],
        salaryRange: { min: 0, max: 10, step: 1 },
        files: { summary: "summary.json", years: { "2026": "years/2026.json" }, charts: {}, control: {} },
      }))),
    );

    const manifest = await loadManifest();

    expect(manifest.years).toEqual([2026]);
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/data/manifest.json"));
  });

  it("caches year data requests", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(yearPayload))));

    await loadYearData("years/2026.json");
    await loadYearData("years/2026.json");

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("evicts failed requests from the cache so the next load can retry", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce(new Response("{}", { status: 500 }))
        .mockResolvedValueOnce(new Response(JSON.stringify({
          schema: "auditoria-fiscal-manifest-v1",
          version: "1",
          generatedAt: "2026-04-24T00:00:00Z",
          years: [2026],
          salaryRange: { min: 0, max: 10, step: 1 },
          files: { summary: "summary.json", years: { "2026": "years/2026.json" }, charts: {}, control: {} },
        }))),
    );

    await expect(loadManifest()).rejects.toThrow("No se pudo cargar manifest.json");

    const manifest = await loadManifest();

    expect(manifest.years).toEqual([2026]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("decodes exact salary row from cents", () => {
    const row = getYearAuditRow(yearPayload, 2);

    expect(row.salary).toBe(2);
    expect(row.salarioNeto).toBe(1.88);
    expect(row.costeLaboral).toBe(2.62);
  });

  it("rejects decimal salaries before decoding annual rows", () => {
    expect(() => getYearAuditRow(yearPayload, 2.5)).toThrow(/entero/);
  });
});
