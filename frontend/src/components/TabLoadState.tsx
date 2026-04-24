export type TabStatus = "Sin cargar" | "Cargando" | "Cargado" | "Error / reintentar";

type TabLoadStateProps = {
  status: TabStatus;
};

export function TabLoadState({ status }: TabLoadStateProps) {
  return <span className="tab-load-state">{status}</span>;
}
