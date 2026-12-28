/** End-to-end screen stories exercise the actual editor with isolated data. */
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { comet, designerSession, WorkspaceStory } from "./fixtures";

const meta = {
  title: "Designer/Screens",
  parameters: { layout: "fullscreen" },
  loaders: [designerSession],
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Library: Story = {
  render: (_, { loaded }) => (
    <WorkspaceStory session={loaded as Awaited<ReturnType<typeof designerSession>>} initial={{ screen: "patterns" }} />
  ),
};

export const Editor: Story = {
  render: (_, { loaded }) => (
    <WorkspaceStory session={loaded as Awaited<ReturnType<typeof designerSession>>} initial={{ screen: "design", name: comet.name }} />
  ),
};

export const NewPattern: Story = {
  ...Library,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "New pattern" }));
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(await body.findByRole("dialog", { name: "New pattern" }));
    const name = dialog.getByRole("textbox", { name: "Name" });
    await userEvent.clear(name);
    await userEvent.type(name, "Comet");
    await expect(dialog.getByRole("button", { name: "Create" })).toBeDisabled();
    await userEvent.type(name, " Copy");
    await expect(name).toHaveValue("comet-copy");
    await userEvent.selectOptions(dialog.getByRole("combobox", { name: "Start from" }), "comet");
    await expect(dialog.getByRole("button", { name: "Create" })).toBeEnabled();
  },
};

export const DeleteConfirmation: Story = {
  ...Library,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getAllByRole("button", { name: "Delete" })[0]!);
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(await body.findByRole("alertdialog"));
    await expect(dialog.getByRole("button", { name: "Cancel" })).toHaveFocus();
  },
};

export const EditAndUndo: Story = {
  ...Editor,
  play: async ({ canvas, userEvent }) => {
    const label = canvas.getByRole("textbox", { name: "Label" });
    await userEvent.clear(label);
    await userEvent.type(label, "Halo");
    await expect(canvas.getByRole("button", { name: "Save" })).toBeEnabled();
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await expect(label).toHaveValue("Glow");
    await userEvent.click(canvas.getByRole("button", { name: "Redo" }));
    await expect(label).toHaveValue("Halo");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(await canvas.findByText("Saved in this browser")).toBeInTheDocument();
  },
};

export const Json: Story = {
  ...Editor,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("tab", { name: "JSON" }));
    await expect(await canvas.findByRole("tabpanel", { name: "JSON" })).toHaveTextContent("firewalker-recipe");
  },
};

export const SendToBoot: Story = {
  ...Editor,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Send to boot" }));
    await userEvent.click(await canvas.findByRole("button", { name: "Connect over USB" }));
    await userEvent.click(await canvas.findByRole("button", { name: "Send comet" }));
    await expect(await canvas.findByText(/1 of .* recipe slots used/)).toBeInTheDocument();
  },
};
