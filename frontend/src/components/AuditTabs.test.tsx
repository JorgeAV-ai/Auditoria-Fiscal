import { readFileSync } from "node:fs";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { AuditTabs } from "./AuditTabs";

const styles = readFileSync("src/styles.css", "utf8");

const tabs = [
  {
    id: "audit",
    label: "Auditoría",
    content: <p>Panel de auditoría</p>,
  },
  {
    id: "evolution",
    label: "Evolución",
    content: <p>Panel de evolución</p>,
    preload: () => Promise.resolve(),
  },
];

function DataBackedPanel({ readData }: { readData: () => Promise<string> }) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    readData()
      .then((value) => {
        if (!cancelled) {
          setMessage(value);
          setStatus("loaded");
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setMessage(error instanceof Error ? error.message : "Error local");
          setStatus("error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [readData]);

  if (status === "error") {
    return <p>{message}</p>;
  }

  if (status === "loaded") {
    return <p>{message}</p>;
  }

  return <p>Cargando panel de datos</p>;
}

describe("AuditTabs", () => {
  it("wraps the top-level tablist in a scroll affordance container", () => {
    render(<AuditTabs tabs={tabs} />);

    const scrollContainer = screen.getByLabelText("Desplazamiento de secciones del expediente");
    const tablist = screen.getByRole("tablist", { name: "Secciones del expediente fiscal" });

    expect(scrollContainer).toHaveClass("folder-tabs__scroll");
    expect(scrollContainer).toContainElement(tablist);
  });

  it("applies folder tab scroll snapping to the scroll container", () => {
    const scrollRule = styles.match(/\.folder-tabs__scroll\s*{[^}]*}/)?.[0] ?? "";
    const topLevelTablistRule = styles.match(/\.folder-tabs__scroll > \[role="tablist"\]\s*{[^}]*}/)?.[0] ?? "";

    expect(scrollRule).toContain("scroll-snap-type: x proximity;");
    expect(topLevelTablistRule).toContain("min-width: max-content;");
    expect(styles).not.toMatch(/\.folder-tabs \[role="tablist"\]/);
  });

  it("shows visible load states from unloaded to loading to loaded", async () => {
    let resolvePreload: () => void;
    const preload = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolvePreload = resolve;
        }),
    );
    const user = userEvent.setup();

    render(
      <AuditTabs
        tabs={[
          tabs[0],
          {
            ...tabs[1],
            preload,
          },
        ]}
      />,
    );

    expect(screen.getByRole("tab", { name: /auditoría cargado/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /evolución sin cargar/i })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /evolución/i }));

    expect(preload).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("tab", { name: /evolución cargando/i })).toBeInTheDocument();
    expect(screen.getByText("Estamos precargando esta sección del expediente.")).toBeInTheDocument();
    expect(screen.queryByText("Panel de evolución")).not.toBeInTheDocument();

    resolvePreload!();

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /evolución cargado/i })).toBeInTheDocument();
    });
    expect(screen.getByText("Panel de evolución")).toBeInTheDocument();
  });

  it("marks failed preload as retryable and retries on click", async () => {
    const preload = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("No disponible"))
      .mockResolvedValueOnce(undefined);
    const user = userEvent.setup();

    render(
      <AuditTabs
        tabs={[
          tabs[0],
          {
            ...tabs[1],
            preload,
          },
        ]}
      />,
    );

    await user.click(screen.getByRole("tab", { name: /evolución/i }));

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /evolución error \/ reintentar/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("tab", { name: /evolución/i }));

    expect(preload).toHaveBeenCalledTimes(2);

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /evolución cargado/i })).toBeInTheDocument();
    });
  });

  it("remounts preload-controlled content after parent retry succeeds", async () => {
    let dataReady = false;
    const preload = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("No disponible"))
      .mockImplementationOnce(async () => {
        dataReady = true;
      });
    const readData = vi.fn(async () => {
      if (!dataReady) {
        throw new Error("Error local obsoleto");
      }

      return "Panel de datos cargado";
    });
    const user = userEvent.setup();

    render(
      <AuditTabs
        tabs={[
          tabs[0],
          {
            id: "data",
            label: "Datos",
            content: <DataBackedPanel readData={readData} />,
            preload,
          },
        ]}
      />,
    );

    await user.click(screen.getByRole("tab", { name: /datos/i }));

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /datos error \/ reintentar/i })).toBeInTheDocument();
    });
    expect(readData).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /reintentar/i }));

    expect(await screen.findByText("Panel de datos cargado")).toBeInTheDocument();
    expect(screen.queryByText("Error local obsoleto")).not.toBeInTheDocument();
    expect(preload).toHaveBeenCalledTimes(2);
    expect(readData).toHaveBeenCalledTimes(1);
  });

  it("updates selected tab and labelled panel after click", async () => {
    const user = userEvent.setup();

    render(<AuditTabs tabs={tabs} />);

    const auditTab = screen.getByRole("tab", { name: /auditoría/i });
    const evolutionTab = screen.getByRole("tab", { name: /evolución/i });

    expect(auditTab).toHaveAttribute("aria-selected", "true");
    expect(evolutionTab).toHaveAttribute("aria-selected", "false");

    await user.click(evolutionTab);

    expect(auditTab).toHaveAttribute("aria-selected", "false");
    expect(evolutionTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", evolutionTab.id);
  });

  it("moves selection with ArrowRight and wraps with ArrowLeft", async () => {
    const user = userEvent.setup();

    render(<AuditTabs tabs={tabs} />);

    const auditTab = screen.getByRole("tab", { name: /auditoría/i });
    const evolutionTab = screen.getByRole("tab", { name: /evolución/i });

    auditTab.focus();
    await user.keyboard("{ArrowRight}");

    expect(evolutionTab).toHaveFocus();
    expect(evolutionTab).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{ArrowRight}");

    expect(auditTab).toHaveFocus();
    expect(auditTab).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{ArrowLeft}");

    expect(evolutionTab).toHaveFocus();
    expect(evolutionTab).toHaveAttribute("aria-selected", "true");
  });

  it("moves selection to first and last tabs with Home and End", async () => {
    const user = userEvent.setup();

    render(<AuditTabs tabs={tabs} />);

    const auditTab = screen.getByRole("tab", { name: /auditoría/i });
    const evolutionTab = screen.getByRole("tab", { name: /evolución/i });

    auditTab.focus();
    await user.keyboard("{End}");

    expect(evolutionTab).toHaveFocus();
    expect(evolutionTab).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{Home}");

    expect(auditTab).toHaveFocus();
    expect(auditTab).toHaveAttribute("aria-selected", "true");
  });
});
