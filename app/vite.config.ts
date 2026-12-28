import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { previewCatalog } from "./build/catalog.ts";
import { desktopPlugins } from "./build/desktop.ts";

// Keep the mobile preview and its branch catalog out of production and Capacitor.
const branchPreview = process.env.VERCEL_ENV === "preview";

// Relative asset paths, because Capacitor serves the built app from inside the iOS
// bundle rather than from a web root. Chrome's Web Bluetooth and Web Serial need a secure
// context, and localhost counts as one, so the dev server stays on plain http.
export default defineConfig(({ mode }) => ({
  base: "./",
  define: { "import.meta.env.MOBILE_PREVIEW": branchPreview && mode !== "native" },
  plugins: [react(), tailwindcss(), previewCatalog(branchPreview && mode !== "native"), ...(mode === "native" ? [{
    name: "firewalker-native-entry",
    transformIndexHtml: {
      order: "pre" as const,
      handler(html: string) { return html.replace('/src/main.tsx', '/src/native.tsx'); },
    },
  }] : desktopPlugins())],
  build: { outDir: mode === "native" ? "dist-native" : "dist" },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    dedupe: ["react", "react-dom"],
  },
  // The desktop app imports the designer and shared/ from outside app/.
  server: { host: "localhost", port: 5173, strictPort: true, fs: { allow: [".."] } },
  test: {
    environment: "node",
    globals: true,
    coverage: {
      // Count untouched screens too, so adding an untested feature shows up in the report.
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["**/*.test.ts", "**/*.stories.tsx", "**/stories/**", "**/*.d.ts"],
      provider: "istanbul",
      // e2e/report.ts combines this with the WebKit journeys after both suites pass.
      reporter: [["json", { file: "vitest.json" }]],
    },
  },
}));
