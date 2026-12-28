/** Individual library and editor components, independent of the screen router. */
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn } from "storybook/test";
import { JsonView } from "../../../../designer/src/ui/components/JsonView";
import { LayerList } from "../../../../designer/src/ui/components/LayerList";
import { PatternCard } from "../../../../designer/src/ui/components/PatternCard";
import { comet, designerSession, DesignerStory } from "./fixtures";

const meta = { title: "Designer/Recipe" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Card: Story = {
  loaders: [designerSession],
  render: (_, { loaded }) => {
    const { library } = loaded as Awaited<ReturnType<typeof designerSession>>;
    return (
      <DesignerStory width={610}>
        <PatternCard entry={library.entry(comet.name)!} onOpen={fn()} onDuplicate={fn()}
          onRename={fn()} onDownload={fn()} onDelete={fn()} onDiscard={fn()} />
      </DesignerStory>
    );
  },
};

export const Layers: Story = {
  render: function Render() {
    const [layers, setLayers] = useState(comet.layers);
    const [selected, setSelected] = useState(0);
    return (
      <DesignerStory width={306}>
        <LayerList layers={layers} selected={selected} onSelect={setSelected}
          onChange={(next, index) => { setLayers(next); setSelected(index); }} />
      </DesignerStory>
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Move layer 1 up" }));
    await expect(canvas.getAllByRole("listitem")[1]).toHaveTextContent("Glow");
    await expect(canvas.getByRole("button", { name: /Glow/ })).toHaveAttribute("aria-current", "true");
    await userEvent.click(canvas.getByRole("button", { name: "Hide layer 2" }));
    await expect(canvas.getByRole("button", { name: "Show layer 2" })).toBeInTheDocument();
  },
};

export const SerializedRecipe: Story = {
  render: () => <DesignerStory width={420}><JsonView recipe={comet} /></DesignerStory>,
};
