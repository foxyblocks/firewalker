/** Real canvases and playback, driven by in-memory recipes and simulated audio. */
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";
import { AudioMonitor } from "../../../../designer/src/ui/components/AudioMonitor";
import { BootPanel } from "../../../../designer/src/ui/components/BootPanel";
import { SimulatorPanel } from "../../../../designer/src/ui/components/SimulatorPanel";
import { Button } from "@/ui/components/primitives/button";
import { comet, DesignerStory, fire, pretendBoots, rainbow } from "./fixtures";

const meta = {
  title: "Designer/Simulator",
  decorators: [(Story) => <DesignerStory width={850}><Story /></DesignerStory>],
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Preview: Story = { render: () => <SimulatorPanel recipe={rainbow} /> };

export const Beat: Story = {
  render: () => <SimulatorPanel recipe={fire} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Walk" }));
    await expect(canvas.getByRole("slider", { name: "Tilt" })).toHaveAttribute("data-disabled");
    await userEvent.click(canvas.getByRole("button", { name: "Beat" }));
    await expect(canvas.getByRole("button", { name: "Walk" })).toHaveAttribute("aria-pressed", "false");
    await expect(canvas.getByRole("button", { name: "Beat" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("tab", { name: "Motion Beat" })).toBeInTheDocument();
  },
};

/** A tab change keeps the preview, playback and current gait intact. */
export const FocusTabs: Story = {
  render: () => <SimulatorPanel recipe={comet} />,
  play: async ({ canvas, userEvent }) => {
    const motion = canvas.getByRole("tab", { name: "Motion" });
    await expect(motion).toHaveAttribute("aria-selected", "true");
    await expect(canvas.queryByRole("button", { name: "Listen" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Walk" }));
    await userEvent.click(canvas.getByRole("button", { name: "Pause" }));
    await userEvent.click(motion);
    await userEvent.keyboard("{ArrowRight}");
    await canvas.findByRole("tabpanel", { name: /^Brightness/ });
    await expect(canvas.getByRole("button", { name: "Play" })).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("tab", { name: /^Audio/ }));
    await userEvent.click(canvas.getByRole("button", { name: "Listen" }));
    await canvas.findByRole("tab", { name: "Audio Live" });
    await userEvent.click(motion);
    await expect(canvas.getByRole("button", { name: "Walk" })).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.queryByRole("button", { name: "Stop" })).toBeNull();
    await userEvent.click(canvas.getByRole("tab", { name: "Audio Live" }));
    await userEvent.click(canvas.getByRole("button", { name: "Stop" }));
    await expect(await canvas.findByRole("tab", { name: "Audio Off" })).toBeInTheDocument();
  },
};

export const Brightness: Story = {
  render: () => <SimulatorPanel recipe={comet} />,
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole("tab", { name: /^Brightness/ });
    await userEvent.click(tab);
    const input = canvas.getByRole("textbox", { name: "Boot brightness value" });
    const original = (input as HTMLInputElement).value;
    // The real simulator remembers brightness. Leave the viewer's setting alone.
    try {
      await userEvent.clear(input);
      await userEvent.type(input, "73{Enter}");
      await expect(tab).toHaveTextContent("76%");
      await expect(canvas.getByText(/74 steps per color/)).toBeInTheDocument();
      await userEvent.clear(input);
      await userEvent.type(input, "255{Enter}");
      await expect(tab).toHaveTextContent("100%");
      await expect(canvas.getByText(/Off · 255 max/)).toBeInTheDocument();
    } finally {
      await userEvent.clear(input);
      await userEvent.type(input, `${original}{Enter}`);
    }
  },
};

const onLevel = () => {};
export const AudioInput: Story = {
  render: () => <AudioMonitor onLevel={onLevel} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Listen" }));
    await expect(await canvas.findByText("Live")).toBeInTheDocument();
  },
};

function Connection({ busy = false }: { busy?: boolean }) {
  const [boots] = useState(() => pretendBoots(busy));
  const [open, setOpen] = useState(true);
  return open
    ? <BootPanel boots={boots} recipe={comet} canSend onClose={() => setOpen(false)} />
    : <Button size="toolbar" onClick={() => setOpen(true)}>Send to boot</Button>;
}

export const ConnectionPanel: Story = { render: () => <Connection /> };
export const BusyPort: Story = {
  render: () => <Connection busy />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Connect over USB" }));
    await expect(await canvas.findByRole("button", { name: "Free it" })).toBeEnabled();
  },
};
