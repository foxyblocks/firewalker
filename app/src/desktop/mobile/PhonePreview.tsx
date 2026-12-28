/**
 * Test-only phone entry. The real Remote, Boots and sync queue use the same
 * simulated clients as Designer. The compiler stays in the preview build.
 * Both the dev server and the pull request preview serve the branch catalog.
 */
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { KeyValueStore } from "../../core/boots";
import { patternDisplay } from "../../core/patternNames";
import { PatternLibrary } from "../../core/patternLibrary";
import { PatternSync } from "../../core/patternSync";
import { fetchCatalogText } from "../../transport/catalogFetch";
import { App } from "../../ui/App";
import { Badge } from "../../ui/components/primitives/badge";
import { Button } from "../../ui/components/primitives/button";
import { Notice } from "../../ui/components/Notice";
import { withDefaults } from "../../../../designer/src/recipe/spec";
import { validateRecipe } from "../../../../designer/src/recipe/validate";
import { MAX_NAME_LENGTH } from "../../../../designer/src/recipe/types";
import { Thumbnail } from "../../../../designer/src/ui/components/Thumbnail";
import type { SharedBootConnections } from "../bootConnections";
import { LayerEditor, type PatternDraft } from "./LayerEditor";
import "./mobile.css";

/** Load the same catalog that sync sends to the pretend boots. A failed
 * download leaves the pattern library empty, with the other tabs usable. */
export async function phonePreview(connections: SharedBootConnections, storage: KeyValueStore, fetchText = fetchCatalogText) {
  if (!connections.store.transport.simulated) throw new Error("The mobile preview requires simulated boots.");
  const library = new PatternLibrary(storage, fetchText, { url: "./catalog.json" });
  await library.refresh();
  const sync = new PatternSync(connections.store, library, storage);
  return <PhonePreview connections={connections} sync={sync} />;
}

interface Props {
  connections: SharedBootConnections;
  sync: PatternSync;
}

/** Give each draft a unique upload name. Sync can restore a catalog name
 * when a boot reconnects. Designer copies use their own slots. */
function previewDocuments(library: PatternLibrary): PatternDraft[] {
  const entries = library.canonical();
  const taken = new Set(entries.map((item) => item.name));
  return entries.flatMap((entry) => {
    const result = validateRecipe(withDefaults(entry.recipe));
    if (!result.ok || result.recipe.name !== entry.name) return [];
    const stem = ("my-" + entry.name).slice(0, MAX_NAME_LENGTH).replace(/-$/, "");
    let upload = stem;
    for (let index = 2; taken.has(upload); index++) {
      const suffix = String(index);
      upload = stem.slice(0, MAX_NAME_LENGTH - suffix.length) + suffix;
    }
    taken.add(upload);
    const recipe = result.recipe;
    const chase = recipe.layers.findIndex((layer) => layer.type === "chase");
    return [
      {
        name: entry.name,
        upload,
        original: recipe,
        state: { recipe, selected: chase < 0 ? recipe.layers.length - 1 : chase },
        past: [],
        future: [],
        lastAction: "",
        lastTime: 0,
      },
    ];
  });
}

function PhonePreview({ connections, sync }: Props) {
  const [docs, replace] = useState(() => previewDocuments(sync.library));
  const [active, open] = useState<string>();
  const doc = docs.find((item) => item.name === active);
  useEffect(() => sync.start(), [sync]);

  // Drafts and undo history outlive the tab. The canvases, pending sends
  // and live session belong to the mounted editor and stop when you leave.
  function update(next: PatternDraft) {
    replace((current) => current.map((item) => (item.name === next.name ? next : item)));
  }

  const designer = doc ? (
    <LayerEditor
      key={doc.name}
      doc={doc}
      update={update}
      back={() => open(undefined)}
      connections={connections}
      sync={sync}
    />
  ) : (
    <Library docs={docs} open={open} />
  );

  return (
    <div className="mp-integration remote-surface">
      <App
        store={connections.store}
        sync={sync}
        initialTab="designer"
        designer={{ screen: designer, copies: docs.map((item) => item.upload) }}
      />
    </div>
  );
}

function Library({ docs, open }: { docs: PatternDraft[]; open: (name: string) => void }) {
  return (
    <section className="mp-library scroll" aria-label="Pattern library">
      <h2 className="screen-title">Patterns</h2>
      <p>Edit a copy. Your drafts stay here until you reload this preview.</p>
      {!docs.length && <Notice tone="warn">No recipes loaded. Reload the preview to try again.</Notice>}
      {docs.map(({ name, original, state }) => (
        <Button key={name} size="row" variant="outline" onClick={() => open(name)}>
          <span className="mp-thumb">
            <Thumbnail recipe={state.recipe} />
          </span>
          <span className="mp-card-copy">
            <strong>{patternDisplay(name).name}</strong>
            <span>
              {state.recipe.layers.length} {state.recipe.layers.length === 1 ? "layer" : "layers"}
            </span>
          </span>
          {original !== state.recipe && <Badge variant="warning">Draft</Badge>}
          <ChevronRight data-icon="inline-end" />
        </Button>
      ))}
    </section>
  );
}
