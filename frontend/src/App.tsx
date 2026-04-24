import { type ReactNode, lazy, Suspense } from "react";
import { AppShell } from "./components/AppShell";
import { AuditTabs, type AuditTab } from "./components/AuditTabs";
import { LoadingBlock } from "./components/LoadingBlock";
import { SalaryAuditPanel } from "./components/SalaryAuditPanel";
import { loadChartData, loadControlData, loadManifest } from "./lib/dataClient";

const EvolutionTab = lazy(() => import("./tabs/EvolutionTab"));
const DataTab = lazy(() => import("./tabs/DataTab"));

type RowsPayload = {
  rows: unknown[];
};

function LazyPanel({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <LoadingBlock
          title="Preparando carpeta"
          message="Estamos cargando esta sección del expediente."
        />
      }
    >
      {children}
    </Suspense>
  );
}

async function preloadEvolutionTab() {
  const [manifest] = await Promise.all([loadManifest(), import("./tabs/EvolutionTab")]);
  await loadChartData<RowsPayload>(manifest.files.charts.inflationPower);
}

async function preloadDataTab() {
  const [manifest] = await Promise.all([loadManifest(), import("./tabs/DataTab")]);
  await loadControlData<RowsPayload>(manifest.files.control.general);
}

const tabs: AuditTab[] = [
  {
    id: "auditoria",
    label: "Auditoría",
    content: <SalaryAuditPanel />,
  },
  {
    id: "evolucion",
    label: "Evolución",
    content: (
      <LazyPanel>
        <EvolutionTab />
      </LazyPanel>
    ),
    preload: preloadEvolutionTab,
  },
  {
    id: "datos",
    label: "Datos",
    content: (
      <LazyPanel>
        <DataTab />
      </LazyPanel>
    ),
    preload: preloadDataTab,
  },
  {
    id: "metodologia",
    label: "Metodología",
    content: <p>Criterios de cálculo y supuestos metodológicos pendientes de detalle.</p>,
  },
  {
    id: "fuentes",
    label: "Fuentes",
    content: <p>Listado de fuentes oficiales y referencias documentales pendiente de carga.</p>,
  },
];

export function App() {
  return (
    <AppShell>
      <AuditTabs tabs={tabs} />
    </AppShell>
  );
}
