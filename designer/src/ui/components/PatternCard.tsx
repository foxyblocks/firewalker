/**
 * A library entry with its rendered boot and layer stack. PatternsScreen
 * handles navigation, confirmation and storage. Keep every action a sibling
 * of the open button so keyboard users can reach them independently.
 */
import { Badge } from "@/ui/components/primitives/badge";
import { Button } from "@/ui/components/primitives/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/components/primitives/card";
import { LAYER_SPECS } from "../../recipe/spec";
import type { PatternEntry } from "../../store/patterns";
import { Thumbnail } from "./Thumbnail";

const status = {
  saved: { variant: "success", label: "Saved" },
  changed: { variant: "warning", label: "Unsaved changes" },
  new: { variant: "side", label: "Not saved yet" },
} as const;

/** The editor gives the same badge a longer label with the save destination. */
export function PatternBadges({ entry, label }: { entry: PatternEntry; label?: string }) {
  const { variant, label: short } = status[entry.status];
  return (
    <>
      <Badge variant={variant}>{label ?? short}</Badge>
      {entry.builtIn && <Badge variant="side" title="Listed in patterns/built-ins.txt, so every boot ships with it">Built in</Badge>}
    </>
  );
}

interface PatternCardProps {
  entry: PatternEntry;
  onOpen: () => void;
  onDuplicate: () => void;
  onRename: () => void;
  onDownload: () => void;
  onDiscard: () => void;
  onDelete: () => void;
}

export function PatternCard({ entry, onOpen, onDuplicate, onRename, onDownload, onDiscard, onDelete }: PatternCardProps) {
  const { name, recipe, problems, conflict, savedAs } = entry;
  return (
    <Card className="pattern-card">
      <button className="pattern-open" type="button" onClick={onOpen} aria-label={`Open ${name}`}>
        <Thumbnail recipe={recipe} />
      </button>
      <div className="flex min-w-0 flex-col gap-2">
        <CardHeader className="flex flex-wrap items-center gap-2 px-0">
          <CardTitle role="heading" aria-level={2} className="mr-auto">{name}</CardTitle>
          <PatternBadges entry={entry} />
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-2 px-0">
          {savedAs && savedAs !== name && <CardDescription>Renamed from {savedAs}</CardDescription>}
          <CardDescription className="wrap-anywhere">{recipe.description || "No description"}</CardDescription>
          <div className="flex flex-wrap gap-1">
            {recipe.layers.map((layer, i) => (
              <Badge key={i} variant="layer" data-disabled={!layer.enabled}>
                {layer.label || LAYER_SPECS[layer.type]?.title || layer.type}
              </Badge>
            ))}
          </div>
          {problems.length > 0 && <p className="small bad">{problems[0]}</p>}
          {conflict && <p className="small bad">
            {conflict === "changed" ? "The file changed on disk after this draft started." : "The file was deleted on disk after this draft started."}
          </p>}
          <div className="pattern-actions">
            <Button size="compact" variant="outline" onClick={onDuplicate}>Duplicate</Button>
            <Button size="compact" variant="outline" onClick={onRename}>Rename</Button>
            <Button size="compact" variant="outline" onClick={onDownload}>Download</Button>
            {entry.status === "changed" && <Button size="compact" variant="outline" onClick={onDiscard}>Discard changes</Button>}
            <Button size="compact" variant="subtle" onClick={onDelete}>Delete</Button>
          </div>
        </CardContent>
      </div>
    </Card>
  );
}
