import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const githubPagesBase = "/Auditoria-Fiscal/";

export default defineConfig({
  base: process.env.GITHUB_PAGES === "true" ? githubPagesBase : "/",
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: "./src/setupTests.ts",
    globals: true,
  },
});
