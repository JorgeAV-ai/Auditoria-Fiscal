import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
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
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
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

  const activateAndFocusTab = (tab: AuditTab) => {
    activateTab(tab);
    tabRefs.current[tab.id]?.focus();
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const lastIndex = tabs.length - 1;
    const keyTargets: Record<string, number> = {
      ArrowRight: currentIndex === lastIndex ? 0 : currentIndex + 1,
      ArrowLeft: currentIndex === 0 ? lastIndex : currentIndex - 1,
      Home: 0,
      End: lastIndex,
    };
    const targetIndex = keyTargets[event.key];

    if (targetIndex === undefined) {
      return;
    }

    event.preventDefault();
    activateAndFocusTab(tabs[targetIndex]);
  };

  if (!activeTab) {
    return null;
  }

  return (
    <section aria-label="Expediente fiscal" className="folder-tabs">
      <div className="folder-tabs__scroll" aria-label="Desplazamiento de secciones del expediente">
        <div role="tablist" aria-label="Secciones del expediente fiscal">
          {tabs.map((tab, index) => {
            const selected = tab.id === activeTab.id;
            const panelId = `${tab.id}-panel`;
            const tabId = `${tab.id}-tab`;

            return (
              <button
                aria-controls={panelId}
                aria-selected={selected}
                className="folder-tab"
                id={tabId}
                key={tab.id}
                onClick={() => activateTab(tab)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                ref={(element) => {
                  tabRefs.current[tab.id] = element;
                }}
                role="tab"
                tabIndex={selected ? 0 : -1}
                type="button"
              >
                <span>{tab.label}</span>
                <TabLoadState status={statuses[tab.id]} />
              </button>
            );
          })}
        </div>
      </div>

      <div
        aria-labelledby={`${activeTab.id}-tab`}
        className="tab-panel"
        id={`${activeTab.id}-panel`}
        role="tabpanel"
        tabIndex={0}
      >
        {activeStatus === "Cargando" ? (
          <LoadingBlock
            title="Preparando carpeta"
            message="Estamos precargando esta sección del expediente."
          />
        ) : activeStatus === "Error / reintentar" ? (
          <LoadingBlock
            title="No se pudo cargar la sección"
            message="Puedes reintentar desde la pestaña o con este botón."
            onRetry={() => activateTab(activeTab)}
          />
        ) : (
          activeTab.content
        )}
      </div>
    </section>
  );
}
