import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor, within } from "storybook/test";
import { Sheet } from "./Sheet";
import { Button } from "./Button";

function Example({ busy = false }: { busy?: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>Open sheet</Button>
      {open && (
        <Sheet title="Poses · Right" onClose={() => setOpen(false)} closeDisabled={busy}>
          <p>{busy ? "Capturing a pose. Keep holding it." : "Sheet content scrolls while the close button stays reachable."}</p>
        </Sheet>
      )}
    </>
  );
}

const meta = {
  title: "Components/Sheet",
  component: Example,
  args: { busy: false },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Example>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};

export const CaptureInProgress: Story = {
  args: { busy: true },
  play: async ({ canvasElement, userEvent }) => {
    // The dialog is portaled outside the canvas. Check both buttons and the
    // keyboard dismissal path against the same lock as the capture screen.
    const body = within(canvasElement.ownerDocument.body);
    const dialog = await body.findByRole("dialog", { name: "Poses · Right" });
    await expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();
    await expect(within(dialog).getByRole("button", { name: "Close poses · right" })).toBeDisabled();
    // The sheet starts its entrance animation at zero opacity.
    await waitFor(() => expect(dialog).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await expect(dialog).toBeVisible();
  },
};
