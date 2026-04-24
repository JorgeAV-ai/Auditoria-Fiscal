import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "./App";

describe("App", () => {
  it("renders the auditor title", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: /auditor fiscal/i })).toBeInTheDocument();
  });

  it("renders methodology and sources tabs with static audit notes", async () => {
    const user = userEvent.setup();

    render(<App />);

    await user.click(screen.getByRole("tab", { name: /metodología/i }));
    expect(await screen.findByRole("heading", { name: /cómo se construye la auditoría/i })).toBeInTheDocument();
    expect(screen.getByText(/la comparativa de poder adquisitivo usa el multiplicador ipc/i)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /fuentes/i }));
    expect(await screen.findByRole("heading", { name: /notas de uso/i })).toBeInTheDocument();
    expect(screen.getByText(/no sustituyen asesoramiento fiscal/i)).toBeInTheDocument();
  });
});
