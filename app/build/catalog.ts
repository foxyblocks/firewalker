/**
 * Browser previews use a same-origin catalog for pretend boots because
 * the phone's CDN blocks browser requests. Local servers read patterns/
 * on demand. A hosted PR preview needs a static copy from that branch.
 * The packaged phone always fetches main's catalog (transport/catalogFetch.ts).
 */
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { buildCatalog, catalogJson } from "../../designer/server/catalog.ts";

export function previewCatalog(emitForBranch: boolean): Plugin {
  const patternsDir = process.env.PATTERNS_DIR ?? fileURLToPath(new URL("../../patterns", import.meta.url));
  return {
    name: "firewalker-preview-catalog",
    async generateBundle() {
      if (!emitForBranch) return;
      const catalog = await buildCatalog(patternsDir, "preview");
      this.emitFile({ type: "asset", fileName: "catalog.json", source: catalogJson(catalog) });
    },
    configureServer(server) {
      server.middlewares.use("/catalog.json", (_request, response) => {
        buildCatalog(patternsDir, "dev").then(
          (catalog) => {
            response.setHeader("content-type", "application/json");
            response.end(catalogJson(catalog));
          },
          (error: Error) => {
            response.statusCode = 500;
            response.end(error.message);
          },
        );
      });
    },
  };
}
