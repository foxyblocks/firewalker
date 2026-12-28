/**
 * The mobile preview shares a simulated pair across all three tabs. Compile
 * the story's Comet locally so static Storybook runs without a catalog server.
 * The audio provider also keeps the Mic action off the user's hardware.
 */
import { useEffect } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { compileRecipe } from "../../../../designer/src/recipe/compile";
import { AudioCaptureContext } from "../../../../designer/src/ui/components/AudioMonitor";
import { CATALOG_FORMAT, CATALOG_VERSION, type CatalogJson } from "../../../../shared/patternCatalog";
import { compiledCrc, toHex } from "../../../../shared/recipeBinary";
import { fakeStore } from "../../ui/stories/fakeStore";
import { SharedBootConnections } from "../bootConnections";
import { configureFakeRecipes } from "../fakeRecipes";
import { phonePreview } from "../mobile/PhonePreview";
import { comet, simulatedCapture } from "./fixtures";

async function mobileSession() {
  const compiled = compileRecipe(comet);
  if (!compiled.ok) throw new Error(compiled.errors.join(" "));
  const { bytes } = compiled;
  const catalog: CatalogJson = {
    format: CATALOG_FORMAT, version: CATALOG_VERSION, commit: "storybook",
    patterns: [{
      name: comet.name, description: comet.description, recipe: comet,
      recipeVersion: bytes[0]!, bytes: bytes.length, data: toHex(bytes), crc: compiledCrc(bytes),
    }],
  };
  const { store, storage, left, right, stranger } = await fakeStore();
  for (const boot of [left, right, stranger]) configureFakeRecipes(boot);
  const screen = await phonePreview(new SharedBootConnections(store), storage, async () => JSON.stringify(catalog));
  return { screen, store };
}

function MobileStory({ screen, store }: Awaited<ReturnType<typeof mobileSession>>) {
  useEffect(() => () => {
    for (const side of store.sides()) void store.client(side)?.disconnect();
  }, [store]);
  return <AudioCaptureContext.Provider value={simulatedCapture}>{screen}</AudioCaptureContext.Provider>;
}

const meta = {
  title: "Designer/Mobile",
  parameters: { layout: "fullscreen" },
  loaders: [mobileSession],
  render: (_, { loaded }) => <MobileStory {...loaded as Awaited<ReturnType<typeof mobileSession>>} />,
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Library: Story = {};
export const SideControls: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Comet 3 layers/i }));
    await expect(canvas.getByRole("radio", { name: "Simulation" })).toBeChecked();
    await expect(canvas.getByRole("button", { name: "Expand boot preview" })).toBeVisible();
  },
};
