import { type ReactNode, lazy, Suspense } from "react";
import { AppShell } from "./components/AppShell";
import { AuditTabs, type AuditTab } from "./components/AuditTabs";
import { LoadingBlock } from "./components/LoadingBlock";
import { SalaryAuditPanel } from "./components/SalaryAuditPanel";
import { loadChartData, loadControlData, loadManifest } from "./lib/dataClient";

const EvolutionTab = lazy(() => import("./tabs/EvolutionTab"));
const DataTab = lazy(() => import("./tabs/DataTab"));
const loadMethodologyModule = () => import("./tabs/MethodologyTab");
const loadSourcesModule = () => import("./tabs/SourcesTab");
const MethodologyTab = lazy(() => loadMethodologyModule().then((module) => ({ default: module.MethodologyTab })));
const SourcesTab = lazy(() => loadSourcesModule().then((module) => ({ default: module.SourcesTab })));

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
  await Promise.all([
    loadChartData<RowsPayload>(manifest.files.charts.inflationPower),
    loadChartData<RowsPayload>(manifest.files.charts.netVsGross),
    loadChartData<RowsPayload>(manifest.files.charts.burdenBreakdown),
  ]);
}

async function preloadDataTab() {
  const [manifest] = await Promise.all([loadManifest(), import("./tabs/DataTab")]);
  await Promise.all([
    loadControlData<RowsPayload>(manifest.files.control.general),
    loadControlData<RowsPayload>(manifest.files.control.irpfTramos),
  ]);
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
    preload: () => loadMethodologyModule().then(() => undefined),
    content: (
      <LazyPanel>
        <MethodologyTab />
      </LazyPanel>
    ),
  },
  {
    id: "fuentes",
    label: "Fuentes",
    preload: () => loadSourcesModule().then(() => undefined),
    content: (
      <LazyPanel>
        <SourcesTab />
      </LazyPanel>
    ),
  },
];

export function App() {
  return (
    <AppShell>
      <AuditTabs tabs={tabs} />
    </AppShell>
  );
}
