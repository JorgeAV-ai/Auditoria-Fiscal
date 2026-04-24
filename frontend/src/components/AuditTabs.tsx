import { type ReactNode, useState } from "react";
import { LoadingBlock } from "./LoadingBlock";
import { TabLoadState, type TabStatus } from "./TabLoadState";

export type AuditTab = {
  id: string;
  label: string;
  content: ReactNode;
  preload?: () => Promise<void>;
};

type AuditTabsProps = {
  tabs: AuditTab[];
};

type StatusMap = Record<string, TabStatus>;

function getInitialStatuses(tabs: AuditTab[]): StatusMap {
  return tabs.reduce<StatusMap>((statuses, tab, index) => {
    statuses[tab.id] = index === 0 || !tab.preload ? "Cargado" : "Sin cargar";
    return statuses;
  }, {});
}

export function AuditTabs({ tabs }: AuditTabsProps) {
  const [activeTabId, setActiveTabId] = useState(() => tabs[0]?.id ?? "");
  const [statuses, setStatuses] = useState<StatusMap>(() => getInitialStatuses(tabs));
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];
  const activeStatus = activeTab ? statuses[activeTab.id] : undefined;

  const activateTab = (tab: AuditTab) => {
    setActiveTabId(tab.id);

    if (!tab.preload || statuses[tab.id] === "Cargando" || statuses[tab.id] === "Cargado") {
      return;
    }

    setStatuses((current) => ({ ...current, [tab.id]: "Cargando" }));

    tab
      .preload()
      .then(() => {
        setStatuses((current) => ({ ...current, [tab.id]: "Cargado" }));
      })
      .catch(() => {
        setStatuses((current) => ({ ...current, [tab.id]: "Error / reintentar" }));
      });
  };

  if (!activeTab) {
    return null;
  }

  return (
    <section aria-label="Expediente fiscal">
      <div role="tablist" aria-label="Secciones del expediente fiscal">
        {tabs.map((tab) => {
          const selected = tab.id === activeTab.id;
          const panelId = `${tab.id}-panel`;
          const tabId = `${tab.id}-tab`;

          return (
            <button
              aria-controls={panelId}
              aria-selected={selected}
              id={tabId}
              key={tab.id}
              onClick={() => activateTab(tab)}
              role="tab"
              type="button"
            >
              <span>{tab.label}</span>
              <TabLoadState status={statuses[tab.id]} />
            </button>
          );
        })}
      </div>

      <div
        aria-labelledby={`${activeTab.id}-tab`}
        id={`${activeTab.id}-panel`}
        role="tabpanel"
        tabIndex={0}
      >
        {activeStatus === "Cargando" ? (
          <LoadingBlock
            title="Preparando carpeta"
            message="Estamos precargando esta sección del expediente."
          />
        ) : null}
        {activeStatus === "Error / reintentar" ? (
          <LoadingBlock
            title="No se pudo cargar la sección"
            message="Puedes reintentar desde la pestaña o con este botón."
            onRetry={() => activateTab(activeTab)}
          />
        ) : null}
        {activeTab.content}
      </div>
    </section>
  );
}
