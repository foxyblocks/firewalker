/** The inspector and its compound controls use the production field specs. */
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";
import { LAYER_SPECS, LAYER_TYPES, newLayer } from "../../../../designer/src/recipe/spec";
import { MAX_PALETTE_STOPS, type Knob, type Layer, type LayerType } from "../../../../designer/src/recipe/types";
import { Inspector } from "../../../../designer/src/ui/components/Inspector";
import { KnobControl } from "../../../../designer/src/ui/components/KnobControl";
import { NumberSlider } from "../../../../designer/src/ui/components/NumberSlider";
import { PaletteControl } from "../../../../designer/src/ui/components/PaletteControl";
import { DesignerStory } from "./fixtures";

const meta = {
  title: "Designer/Inspector",
  decorators: [(Story) => <DesignerStory><Story /></DesignerStory>],
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function LiveInspector({ type }: { type: LayerType }) {
  const [layer, setLayer] = useState<Layer>(() => newLayer(type));
  return <Inspector layer={layer} onChange={setLayer} />;
}

export const LayerSettings: StoryObj<{ type: LayerType }> = {
  args: { type: "fill" },
  argTypes: { type: { control: "select", options: LAYER_TYPES } },
  render: ({ type }) => <LiveInspector key={type} type={type} />,
};

export const ExactValue: Story = {
  render: function Render() {
    const [value, setValue] = useState(0.5);
    return <NumberSlider label="Scroll" min={-4} max={4} step={0.01} unit="loops/s" value={value} onChange={setValue} />;
  },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("textbox", { name: "Scroll value" });
    await userEvent.clear(input);
    await userEvent.type(input, "-10{Enter}");
    await expect(input).toHaveValue("-4");
    await userEvent.clear(input);
    await userEvent.tab();
    await expect(input).toHaveValue("-4");
    await expect(canvas.getByRole("slider", { name: "Scroll" })).toHaveAttribute("aria-valuenow", "-4");
  },
};

const fill = LAYER_SPECS.fill.fields;
export const SourceBinding: Story = {
  render: function Render() {
    const field = fill.find((candidate) => candidate.kind === "knob")!;
    const [value, setValue] = useState<Knob>(field.default);
    return <KnobControl field={field} value={value} onChange={setValue} />;
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Follows" }));
    const source = canvas.getByRole("combobox");
    await userEvent.selectOptions(source, "stompFade");
    await expect(canvas.getByRole("slider", { name: /fade$/ })).toBeInTheDocument();
    await userEvent.selectOptions(source, "wave");
    await expect(canvas.queryByRole("slider", { name: /fade$/ })).toBeNull();
    await expect(canvas.getByRole("slider", { name: /period$/ })).toBeInTheDocument();
  },
};

function Palette({ full = false }: { full?: boolean }) {
  const field = fill.find((candidate) => candidate.kind === "palette")!;
  const [colors, setColors] = useState(() => full
    ? Array.from({ length: MAX_PALETTE_STOPS }, (_, i) => field.default[i % field.default.length]!)
    : field.default);
  return <PaletteControl field={field} value={colors} onChange={setColors} />;
}

export const PaletteStops: Story = {
  render: () => <Palette />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.selectOptions(canvas.getByRole("combobox"), "White");
    await expect(canvas.getByRole("button", { name: "Remove color 1" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Add a color" }));
    await expect(canvas.getByRole("button", { name: "Move color 2 later" })).toBeDisabled();
    await userEvent.selectOptions(canvas.getByRole("combobox"), "Rainbow");
  },
};

export const FullPalette: Story = {
  render: () => <Palette full />,
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Add a color" })).toBeNull();
  },
};
