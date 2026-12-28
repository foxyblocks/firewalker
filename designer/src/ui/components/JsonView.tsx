/** Read-only preview of the exact recipe bytes used by Download. */
import { useState } from "react";
import { Button } from "@/ui/components/primitives/button";
import { recipeToJson } from "../../recipe/serialize";
import type { Recipe } from "../../recipe/types";

export function JsonView({ recipe }: { recipe: Recipe }) {
  const json = recipeToJson(recipe);
  const [copied, setCopied] = useState(false);
  return (
    <div className="json">
      <div className="section-head">
        <span className="quiet small">{new TextEncoder().encode(json).length} bytes as JSON</span>
        <Button size="compact" variant="outline"
          onClick={() => {
            void navigator.clipboard?.writeText(json).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1200);
            });
          }}
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre>{json}</pre>
    </div>
  );
}
