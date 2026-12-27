/**
 * Only the coverage command builds this copy of the native web bundle. Keep it outside
 * dist-native so Capacitor can never pick up the counters or embedded source maps.
 */
import { resolve } from "node:path";
import { createInstrumenter } from "@vitest/istanbul-lib-instrument";
import { defineConfig, mergeConfig, normalizePath } from "vite";
import appConfig from "../vite.config.ts";

const source = normalizePath(resolve("src")) + "/";
const instrumenter = createInstrumenter({
  esModules: true,
  coverageGlobalScope: "globalThis",
  coverageGlobalScopeFunc: false,
});

const coverage = defineConfig({
  build: {
    outDir: "output/coverage-phone",
    sourcemap: "hidden",
    // Counters enlarge this throwaway bundle and separate pure annotations from JSX calls.
    chunkSizeWarningLimit: 2000,
    rolldownOptions: { checks: { invalidAnnotation: false } },
  },
  plugins: [{
    name: "remote-coverage",
    apply: "build",
    enforce: "post",
    transform(code, id) {
      if (!id.startsWith(source) || !/\.tsx?$/.test(id)) return;
      // Vite has compiled the JSX at this point. Keep its map so the report points
      // back to the original TypeScript even though WebKit runs a minified bundle.
      const map = this.getCombinedSourcemap();
      return { code: instrumenter.instrumentSync(code, id, { ...map, version: 3 }), map: null };
    },
  }],
});

export default defineConfig((env) => mergeConfig(appConfig(env), coverage));
