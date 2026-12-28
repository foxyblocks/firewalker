/**
 * Library screen for saved patterns and local drafts. PatternCard reports
 * actions here, where the dialogs can check names against the whole library.
 * DesignerWorkspace supplies the destination for opening a recipe.
 */

import { useRef, useState } from "react";

import { Button } from "@/ui/components/primitives/button";
import { Empty, EmptyDescription } from "@/ui/components/primitives/empty";
import { Field, FieldLabel } from "@/ui/components/primitives/field";
import { NativeSelect, NativeSelectOption } from "@/ui/components/primitives/native-select";
import { Notice } from "@/ui/components/Notice";
import { Import, Plus } from "lucide-react";
import type { ScreenProps } from "./DesignerWorkspace";
import { ConfirmDialog, NameDialog } from "./components/PatternDialogs";
import { PatternCard } from "./components/PatternCard";
import { download } from "./download";
import { newLayer, withDefaults } from "../recipe/spec";
import { RECIPE_FORMAT, RECIPE_VERSION, type Recipe } from "../recipe/types";
import { nameProblem, validateRecipe } from "../recipe/validate";
import type { PatternEntry } from "../store/patterns";

type Dialog =
  | { kind: "new" }
  | { kind: "rename"; entry: PatternEntry }
  | { kind: "delete"; entry: PatternEntry }
  | null;

const BLANK = "";

export function PatternsScreen({ library, state, navigate }: ScreenProps) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [startFrom, setStartFrom] = useState(BLANK);
  const [notice, setNotice] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  // A rename may return to the file the pattern came from.
  const freeName = (name: string, entry?: PatternEntry) =>
    nameProblem(name) ??
    (name !== entry?.name && name !== entry?.savedAs && library.isTaken(name) ? `"${name}" is taken.` : null);

  const create = (name: string) => {
    const source = startFrom === BLANK ? null : library.entry(startFrom);
    const recipe: Recipe = source
      ? { ...structuredClone(source.recipe), name }
      : { format: RECIPE_FORMAT, version: RECIPE_VERSION, name, description: "", layers: [newLayer("fill")] };
    const created = library.create(recipe);
    setDialog(null);
    navigate({ screen: "design", name: created });
  };

  const importFiles = async (files: FileList | null) => {
    if (!files) return;
    const messages: string[] = [];
    for (const file of Array.from(files)) {
      try {
        const result = validateRecipe(withDefaults(JSON.parse(await file.text())));
        if (!result.ok) {
          messages.push(`${file.name}: ${result.errors[0]}`);
          continue;
        }
        const name = library.create(result.recipe);
        messages.push(name === result.recipe.name ? `Imported ${name}.` : `Imported ${file.name} as ${name}.`);
      } catch {
        messages.push(`${file.name}: not valid JSON.`);
      }
    }
    setNotice(messages.join(" "));
    if (importRef.current) importRef.current.value = "";
  };

  return (
    <main className="page">
      <header className="topbar">
        <div className="topbar-title">
          <h1>Patterns</h1>
          <span className="quiet">
            {state.loading
              ? "Loading the repo's patterns…"
              : state.storageMode === "browser"
                ? "Saved in this browser"
              : state.repoAvailable
                ? `Saved to ${state.repoDir ?? "patterns/"}`
                : "Drafts only: the repo isn't reachable"}
          </span>
        </div>
        <div className="topbar-actions">
          <Button size="toolbar" variant="outline" onClick={() => importRef.current?.click()}>
            <Import data-icon="inline-start" /> Import
          </Button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            multiple
            hidden
            onChange={(event) => void importFiles(event.target.files)}
          />
          <Button size="toolbar" onClick={() => setDialog({ kind: "new" })}>
            <Plus data-icon="inline-start" /> New pattern
          </Button>
        </div>
      </header>

      {!state.loading && state.storageMode === "browser" && (
        <Notice tone="warn">
          Your library stays in this browser on this device. Download recipes to back them up or move them to another computer.
        </Notice>
      )}
      {!state.loading && state.storageMode === "unavailable" && (
        <Notice tone="warn">
          The designer couldn't reach its dev server, so Save and Delete are off. Edits still keep as drafts in this
          browser. Run <code>bun run dev</code> in <code>designer/</code> to save to the repo.
        </Notice>
      )}
      {state.broken.map((file) => (
        <Notice key={file.name} tone="bad">
          <strong>patterns/{file.name}.json</strong> can't be opened: {file.errors.join(" ")}
        </Notice>
      ))}
      {notice && (
        <Notice action={<Button size="compact" variant="link" onClick={() => setNotice(null)}>Dismiss</Button>}>
          {notice}
        </Notice>
      )}

      {state.entries.length === 0 && !state.loading ? (
        <Empty className="items-center">
          <EmptyDescription>No patterns yet.</EmptyDescription>
          <Button size="toolbar" onClick={() => setDialog({ kind: "new" })}>
            <Plus data-icon="inline-start" /> New pattern
          </Button>
        </Empty>
      ) : (
        <ul className="cards">
          {state.entries.map((entry) => (
            <li key={entry.name}>
              <PatternCard
                entry={entry}
                onOpen={() => navigate({ screen: "design", name: entry.name })}
                onDuplicate={() => navigate({ screen: "design", name: library.duplicate(entry.name) ?? entry.name })}
                onRename={() => setDialog({ kind: "rename", entry })}
                onDownload={() => download(entry.recipe)}
                onDiscard={() => library.discard(entry.name)}
                onDelete={() => setDialog({ kind: "delete", entry })}
              />
            </li>
          ))}
        </ul>
      )}

      {dialog?.kind === "new" && (
        <NameDialog
          title="New pattern"
          initial={library.uniqueName("pattern")}
          confirmLabel="Create"
          problem={(name) => freeName(name)}
          onConfirm={create}
          onCancel={() => setDialog(null)}
        >
          <Field>
            <FieldLabel htmlFor="start-from">Start from</FieldLabel>
            <NativeSelect className="w-full" id="start-from" value={startFrom} onChange={(event) => setStartFrom(event.target.value)}>
              <NativeSelectOption value={BLANK}>Blank: one fill layer</NativeSelectOption>
              {state.entries.map((entry) => (
                <NativeSelectOption key={entry.name} value={entry.name}>
                  A copy of {entry.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        </NameDialog>
      )}

      {dialog?.kind === "rename" && (
        <NameDialog
          title={`Rename ${dialog.entry.name}`}
          initial={dialog.entry.name}
          confirmLabel="Rename"
          problem={(name) => freeName(name, dialog.entry)}
          onConfirm={(name) => {
            const problem = library.rename(dialog.entry.name, name);
            setDialog(null);
            if (problem) setNotice(problem);
          }}
          onCancel={() => setDialog(null)}
        >
          {dialog.entry.savedAs && (
            <p className="field-help">The file is renamed when you save.</p>
          )}
        </NameDialog>
      )}

      {dialog?.kind === "delete" && (
        <ConfirmDialog
          title={`Delete ${dialog.entry.name}?`}
          confirmLabel="Delete"
          danger
          onConfirm={async () => {
            const problem = await library.remove(dialog.entry.name);
            setDialog(null);
            if (problem) setNotice(problem);
          }}
          onCancel={() => setDialog(null)}
        >
          {state.storageMode === "browser" ? (
            <p>This removes the pattern and its draft from this browser's library. Download a copy first if you want to keep it.</p>
          ) : dialog.entry.savedAs ? (
            <p>
              This deletes <code>patterns/{dialog.entry.savedAs}.json</code> from the repo, and any unsaved changes. If the file
              was committed, git still has it.
              {dialog.entry.builtIn && " It also takes this recipe off the built-ins list, so boots stop shipping with it at their next firmware update."}
            </p>
          ) : (
            <p>This pattern was never saved, so it's gone for good.</p>
          )}
        </ConfirmDialog>
      )}
    </main>
  );
}
