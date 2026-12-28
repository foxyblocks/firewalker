import { recipeToJson } from "../recipe/serialize";
import type { Recipe } from "../recipe/types";

/** Export the current recipe, including edits that have not been saved. */
export function download(recipe: Recipe): void {
  const url = URL.createObjectURL(new Blob([recipeToJson(recipe)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${recipe.name}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
