export type TabLoadStatus = "Sin cargar" | "Cargando" | "Cargado" | "Error / reintentar";

export type Manifest = {
  schema: "auditoria-fiscal-manifest-v1";
  version: string;
  generatedAt: string;
  years: number[];
  salaryRange: { min: number; max: number; step: number };
  files: {
    summary: string;
    years: Record<string, string>;
    charts: Record<string, string>;
    control: Record<string, string>;
  };
};

export type Summary = {
  schema: "auditoria-fiscal-summary-v1";
  generatedAt: string;
  targetYear: number;
  years: number[];
  inflationTo2026: Record<string, number>;
};

export type YearData = {
  schema: "auditoria-fiscal-year-v1";
  year: number;
  salaryMin: number;
  salaryMax: number;
  scale: number;
  currency: "EUR";
  fields: Record<string, number[]>;
};

export type AuditRow = {
  salary: number;
  cotizacionEmpresa: number;
  costeLaboral: number;
  cotizacionTrabajador: number;
  cotizacionEmpresaBase: number;
  cotizacionTrabajadorBase: number;
  meiEmpresa: number;
  meiTrabajador: number;
  solidaridadEmpresa: number;
  solidaridadTrabajador: number;
  rendimientoPrevio: number;
  reduccionTrabajo: number;
  baseImponible: number;
  cuotaIntegra: number;
  cuotaMinimoPersonal: number;
  cuotaTeorica: number;
  deduccionSmi: number;
  cuotaTrasSmi: number;
  limiteRetencion43: number;
  irpfFinal: number;
  salarioNeto: number;
};
