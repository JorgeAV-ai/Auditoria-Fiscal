import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";

export type DataSubTab = {
  id: string;
  label: string;
  content: ReactNode;
};

export function DataSubTabs({ tabs }: { tabs: DataSubTab[] }) {
  const [activeTabId, setActiveTabId] = useState(() => tabs[0]?.id ?? "");
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

  useEffect(() => {
    if (!tabs.some((tab) => tab.id === activeTabId)) {
      setActiveTabId(tabs[0]?.id ?? "");
    }
  }, [activeTabId, tabs]);

  const activateAndFocusTab = (tab: DataSubTab) => {
    setActiveTabId(tab.id);
    tabRefs.current[tab.id]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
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
    <section className="data-subtabs" aria-label="Secciones internas de datos normativos">
      <div className="data-subtabs__list" role="tablist" aria-label="Vistas de datos normativos">
        {tabs.map((tab, index) => {
          const selected = tab.id === activeTab.id;
          return (
            <button
              aria-controls={`data-${tab.id}-panel`}
              aria-selected={selected}
              className="data-subtab"
              id={`data-${tab.id}-tab`}
              key={tab.id}
              onClick={() => setActiveTabId(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              ref={(element) => {
                tabRefs.current[tab.id] = element;
              }}
              role="tab"
              tabIndex={selected ? 0 : -1}
              type="button"
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        aria-labelledby={`data-${activeTab.id}-tab`}
        className="data-subtabs__panel"
        id={`data-${activeTab.id}-panel`}
        role="tabpanel"
        tabIndex={0}
      >
        {activeTab.content}
      </div>
    </section>
  );
}
