import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AuditTabs } from "./AuditTabs";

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

describe("AuditTabs", () => {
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
    expect(screen.getByText("Panel de evolución")).toBeInTheDocument();

    resolvePreload!();

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /evolución cargado/i })).toBeInTheDocument();
    });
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
