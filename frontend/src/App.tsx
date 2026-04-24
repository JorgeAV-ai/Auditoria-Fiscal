import { AppShell } from "./components/AppShell";
import { AuditTabs, type AuditTab } from "./components/AuditTabs";
import { SalaryAuditPanel } from "./components/SalaryAuditPanel";

const tabs: AuditTab[] = [
  {
    id: "auditoria",
    label: "Auditoría",
    content: <SalaryAuditPanel />,
  },
  {
    id: "evolucion",
    label: "Evolución",
    content: <p>Serie temporal pendiente de conectar con los cálculos consolidados.</p>,
  },
  {
    id: "datos",
    label: "Datos",
    content: <p>Tabla de datos base pendiente de integración.</p>,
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
