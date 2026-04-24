import { type ReactNode } from "react";

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  return (
    <main>
      <header>
        <p>Expediente comparativo 2012-2026</p>
        <h1>Auditor Fiscal España 2012-2026</h1>
        <p>
          Una carpeta de trabajo para revisar presión fiscal, salarios, datos y fuentes con una
          lectura trazable.
        </p>
      </header>
      {children}
    </main>
  );
}
