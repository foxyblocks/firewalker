/**
 * Edits one recipe. LayerList and Inspector send their changes here for undo
 * and redo. The PatternLibrary keeps a draft and owns the final save location.
 * SimulatorPanel and BootPanel both receive the same live recipe, including
 * unsaved edits. DesignerWorkspace keys this screen by recipe name.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/ui/components/primitives/button";
import { Empty, EmptyDescription } from "@/ui/components/primitives/empty";
import { Field, FieldLabel } from "@/ui/components/primitives/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/primitives/tabs";
import { Textarea } from "@/ui/components/primitives/textarea";
import { Notice } from "@/ui/components/Notice";
import { ArrowLeft, Download, Redo2, Save, Undo2 } from "lucide-react";
import type { DesignerBoots } from "../boot/connections";
import type { ScreenProps } from "./DesignerWorkspace";
import { PatternBadges } from "./components/PatternCard";
import { JsonView } from "./components/JsonView";
import { BootPanel } from "./components/BootPanel";
import { NameDialog } from "./components/PatternDialogs";
import { Inspector } from "./components/Inspector";
import { LayerList } from "./components/LayerList";
import { download } from "./download";
import { SimulatorPanel } from "./components/SimulatorPanel";
import { MAX_COMPILED_BYTES } from "../recipe/compile";
import { MAX_DESCRIPTION_LENGTH, type Layer, type Recipe } from "../recipe/types";
import { nameProblem } from "../recipe/validate";

// Edits closer together than this undo as one step, so a slider drag is one undo.
const UNDO_MERGE_MS = 600;
const UNDO_LIMIT = 200;

export function DesignScreen({ name, library, state, boots, navigate }: ScreenProps & {
  name: string;
  boots: DesignerBoots;
}) {
  const entry = state.entries.find((e) => e.name === name);
  const [selected, setSelected] = useState(0);
  const [tab, setTab] = useState<"layer" | "json">("layer");
  const [renaming, setRenaming] = useState(false);
  const [saveErrors, setSaveErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [bootPanelOpen, setBootPanelOpen] = useState(false);
  const history = useRef({ past: [] as Recipe[], future: [] as Recipe[], lastEdit: 0 });
  const [, setHistoryVersion] = useState(0);

  const recipe = entry?.recipe;

  const change = useCallback(
    (next: Recipe) => {
      if (!recipe) return;
      const h = history.current;
      const now = Date.now();
      if (now - h.lastEdit > UNDO_MERGE_MS) {
        h.past.push(recipe);
        if (h.past.length > UNDO_LIMIT) h.past.shift();
      }
      h.lastEdit = now;
      h.future = [];
      setHistoryVersion((v) => v + 1);
      setSaveErrors([]);
      library.update(name, next);
    },
    [library, name, recipe],
  );

  const undo = useCallback(() => {
    const h = history.current;
    const previous = h.past.pop();
    if (!previous || !recipe) return;
    h.future.push(recipe);
    h.lastEdit = 0;
    setHistoryVersion((v) => v + 1);
    library.update(name, previous);
  }, [library, name, recipe]);

  const redo = useCallback(() => {
    const h = history.current;
    const next = h.future.pop();
    if (!next || !recipe) return;
    h.past.push(recipe);
    h.lastEdit = 0;
    setHistoryVersion((v) => v + 1);
    library.update(name, next);
  }, [library, name, recipe]);

  const save = useCallback(async () => {
    setSaving(true);
    setSaveErrors(await library.save(name));
    setSaving(false);
  }, [library, name]);

  const overwrite = useCallback(async () => {
    setSaving(true);
    setSaveErrors(await library.save(name, { overwrite: true }));
    setSaving(false);
  }, [library, name]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      // Naming and deletion dialogs own the keyboard until dismissed.
      if ((event.target as HTMLElement).closest('[role="dialog"], [role="alertdialog"]')) return;
      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        void save();
        return;
      }
      if (key !== "z" && key !== "y") return;
      // Text boxes keep their own undo.
      if ((event.target as HTMLElement).closest("input, textarea")) return;
      event.preventDefault();
      if (key === "y" || event.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save, undo, redo]);

  if (!entry || !recipe) {
    return (
      <div className="page">
        <header className="topbar">
          <Button size="toolbar" variant="outline" onClick={() => navigate({ screen: "patterns" })}>
            <ArrowLeft data-icon="inline-start" /> Patterns
          </Button>
        </header>
        <Empty><EmptyDescription>{state.loading ? "Loading…" : `There's no pattern named "${name}".`}</EmptyDescription></Empty>
      </div>
    );
  }

  const layers = recipe.layers;
  const current = Math.min(selected, layers.length - 1);
  const setLayers = (next: Layer[]) => change({ ...recipe, layers: next });
  const statusText =
    entry.status === "saved"
      ? state.storageMode === "browser" ? "Saved in this browser" : `Saved to patterns/${name}.json`
      : entry.status === "changed"
        ? "Unsaved changes, kept in this browser"
        : "Not saved yet, kept in this browser";
  // The conflict banner explains a save that a conflict stopped, so it isn't listed twice.
  const problems = [...new Set([...entry.problems, ...(entry.conflict ? [] : saveErrors)])];
  const conflictFile = `${entry.savedAs ?? name}.json`;

  return (
    <div className="design">
      <header className="topbar">
        <div className="topbar-title">
          <Button size="toolbar" variant="outline" onClick={() => navigate({ screen: "patterns" })}>
            <ArrowLeft data-icon="inline-start" /> Patterns
          </Button>
          <h1>{name}</h1>
          <Button size="compact" variant="link" onClick={() => setRenaming(true)}>
            Rename
          </Button>
          <PatternBadges entry={entry} label={statusText} />
          {entry.compiledSize !== null && (
            <span
              className={entry.compiledSize > MAX_COMPILED_BYTES ? "size-meter over" : "size-meter"}
              title="What this recipe takes on a boot, which stores each one in a single flash entry"
            >
              {entry.compiledSize} / {MAX_COMPILED_BYTES} bytes
            </span>
          )}
        </div>
        <div className="topbar-actions">
          <Button size="toolbar" variant="outline" onClick={undo} disabled={history.current.past.length === 0} title="Undo (⌘Z)">
            <Undo2 data-icon="inline-start" /> Undo
          </Button>
          <Button size="toolbar" variant="outline" onClick={redo} disabled={history.current.future.length === 0} title="Redo (⇧⌘Z)">
            <Redo2 data-icon="inline-start" /> Redo
          </Button>
          <Button size="toolbar" variant="outline" onClick={() => download(recipe)}>
            <Download data-icon="inline-start" /> Download
          </Button>
          <Button size="toolbar" variant={bootPanelOpen ? "selected" : "outline"} aria-expanded={bootPanelOpen} onClick={() => setBootPanelOpen(!bootPanelOpen)}>
            Send to boot
          </Button>
          {entry.status === "changed" && (
            <Button size="toolbar" variant="outline"
              onClick={() => {
                library.discard(name);
                if (entry.savedAs && entry.savedAs !== name) navigate({ screen: "design", name: entry.savedAs });
              }}
            >
              Discard changes
            </Button>
          )}
          <Button size="toolbar"
            onClick={() => void save()}
            disabled={saving || entry.status === "saved" || entry.problems.length > 0 || state.storageMode === "unavailable" || entry.conflict !== null}
            title={
              state.storageMode === "browser"
                ? "Save in this browser (⌘S)"
              : !state.repoAvailable
                ? "Needs the designer's dev server"
                : entry.conflict
                  ? "The file changed on disk. Choose what to do in the message below."
                  : "Save to the repo (⌘S)"
            }
          >
            <Save data-icon="inline-start" /> {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </header>

      {bootPanelOpen && <BootPanel boots={boots} recipe={recipe} canSend={entry.problems.length === 0} onClose={() => setBootPanelOpen(false)} />}

      {problems.length > 0 && (
        <Notice tone="bad">
          <strong>Can't save yet:</strong>
          <ul>
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </Notice>
      )}

      {entry.conflict && (
        <Notice tone="bad">
          {entry.conflict === "changed" ? (
            <p>
              <strong>{conflictFile} changed on disk</strong> after this draft started, maybe from a git pull. Saving would
              overwrite that change.
            </p>
          ) : (
            <p>
              <strong>{conflictFile} was deleted on disk</strong> after this draft started, maybe by a git pull. Saving would
              bring it back.
            </p>
          )}
          <div className="banner-actions">
            <Button size="compact" variant="outline" disabled={saving} onClick={() => void overwrite()}>
              {entry.conflict === "changed" ? "Overwrite with my draft" : "Save my draft anyway"}
            </Button>
            <Button size="compact" variant="outline"
              onClick={() => {
                library.discard(name);
                if (entry.conflict === "deleted") navigate({ screen: "patterns" });
                else if (entry.savedAs && entry.savedAs !== name) navigate({ screen: "design", name: entry.savedAs });
              }}
            >
              {entry.conflict === "changed" ? "Use the file, drop my draft" : "Drop my draft"}
            </Button>
            <Button size="compact" variant="outline" onClick={() => download(recipe)}>
              Download my draft
            </Button>
          </div>
        </Notice>
      )}

      <div className="design-grid">
        <aside className="panel">
          <Field>
            <FieldLabel htmlFor="pattern-description">Description</FieldLabel>
            <Textarea
              id="pattern-description"
              rows={3}
              maxLength={MAX_DESCRIPTION_LENGTH}
              placeholder="What this pattern does, for people. The boot never sees it."
              value={recipe.description}
              onChange={(event) => change({ ...recipe, description: event.target.value })}
            />
          </Field>
          <LayerList
            layers={layers}
            selected={current}
            onSelect={(i) => {
              setSelected(i);
              setTab("layer");
            }}
            onChange={(next, index) => {
              setLayers(next);
              setSelected(index);
            }}
          />
        </aside>

        <main className="panel center">
          <SimulatorPanel recipe={recipe} />
        </main>

        <aside className="panel">
          <Tabs value={tab} onValueChange={(next) => setTab(next === "json" ? "json" : "layer")} className="gap-4">
            <TabsList aria-label="Inspector">
              <TabsTrigger value="layer">Layer</TabsTrigger>
              <TabsTrigger value="json">JSON</TabsTrigger>
            </TabsList>
            <TabsContent value="layer">
              {layers[current] && (
                <Inspector layer={layers[current]} onChange={(layer) => setLayers(layers.map((l, k) => (k === current ? layer : l)))} />
              )}
            </TabsContent>
            <TabsContent value="json"><JsonView recipe={recipe} /></TabsContent>
          </Tabs>
        </aside>
      </div>

      {renaming && (
        <NameDialog
          title={`Rename ${name}`}
          initial={name}
          confirmLabel="Rename"
          problem={(next) =>
            nameProblem(next) ?? (next !== name && next !== entry.savedAs && library.isTaken(next) ? `"${next}" is taken.` : null)
          }
          onConfirm={(next) => {
            setRenaming(false);
            const problem = library.rename(name, next);
            if (problem) setSaveErrors([problem]);
            else navigate({ screen: "design", name: next });
          }}
          onCancel={() => setRenaming(false)}
        >
          {entry.savedAs && <p className="field-help">The file is renamed when you save.</p>}
        </NameDialog>
      )}
    </div>
  );
}
