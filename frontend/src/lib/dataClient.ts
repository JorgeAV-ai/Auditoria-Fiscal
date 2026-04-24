import type { AuditRow, Manifest, Summary, YearData } from "./types";
import { centsToEuros } from "./money";

const cache = new Map<string, Promise<unknown>>();

function dataUrl(path: string) {
  const env = (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env;
  const baseUrl = env?.BASE_URL ?? "/";
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return `${base}data/${path}`;
}

function fetchJson<T>(path: string): Promise<T> {
  const url = dataUrl(path);
  if (!cache.has(url)) {
    const request = fetch(url)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`No se pudo cargar ${path}`);
        }
        return response.json() as Promise<T>;
      })
      .catch((error) => {
        cache.delete(url);
        throw error;
      });
    cache.set(url, request);
  }
  return cache.get(url) as Promise<T>;
}

function readMoney(data: YearData, field: string, index: number) {
  const values = data.fields[field];
  if (!values) {
    throw new Error(`Campo ausente en dataset anual: ${field}`);
  }
  return centsToEuros(values[index], data.scale);
}

export function loadManifest() {
  return fetchJson<Manifest>("manifest.json");
}

export function loadSummary(path = "summary.json") {
  return fetchJson<Summary>(path);
}

export function loadYearData(path: string) {
  return fetchJson<YearData>(path);
}

export function loadChartData<T>(path: string) {
  return fetchJson<T>(path);
}

export function loadControlData<T>(path: string) {
  return fetchJson<T>(path);
}

export function getYearAuditRow(data: YearData, salary: number): AuditRow {
  if (!Number.isInteger(salary)) {
    throw new Error(`El salario debe ser un número entero de euros: ${salary}`);
  }
  if (salary < data.salaryMin || salary > data.salaryMax) {
    throw new Error(`Salario fuera de rango: ${salary}`);
  }
  const index = salary - data.salaryMin;
  return {
    salary,
    cotizacionEmpresa: readMoney(data, "cotizacionEmpresa", index),
    costeLaboral: readMoney(data, "costeLaboral", index),
    cotizacionTrabajador: readMoney(data, "cotizacionTrabajador", index),
    cotizacionEmpresaBase: readMoney(data, "cotizacionEmpresaBase", index),
    cotizacionTrabajadorBase: readMoney(data, "cotizacionTrabajadorBase", index),
    meiEmpresa: readMoney(data, "meiEmpresa", index),
    meiTrabajador: readMoney(data, "meiTrabajador", index),
    solidaridadEmpresa: readMoney(data, "solidaridadEmpresa", index),
    solidaridadTrabajador: readMoney(data, "solidaridadTrabajador", index),
    rendimientoPrevio: readMoney(data, "rendimientoPrevio", index),
    reduccionTrabajo: readMoney(data, "reduccionTrabajo", index),
    baseImponible: readMoney(data, "baseImponible", index),
    cuotaIntegra: readMoney(data, "cuotaIntegra", index),
    cuotaMinimoPersonal: readMoney(data, "cuotaMinimoPersonal", index),
    cuotaTeorica: readMoney(data, "cuotaTeorica", index),
    deduccionSmi: readMoney(data, "deduccionSmi", index),
    cuotaTrasSmi: readMoney(data, "cuotaTrasSmi", index),
    limiteRetencion43: readMoney(data, "limiteRetencion43", index),
    irpfFinal: readMoney(data, "irpfFinal", index),
    salarioNeto: readMoney(data, "salarioNeto", index),
  };
}

export function clearDataCacheForTests() {
  cache.clear();
}
