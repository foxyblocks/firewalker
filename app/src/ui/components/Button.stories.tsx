import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Button, ClearIcon, IconButton } from "./Button";

const meta = {
  title: "Components/Button",
  component: Button,
  args: { children: "Calibrate quiet", onClick: fn(), variant: "outline", wide: false, busy: false, disabled: false },
  argTypes: {
    variant: { control: "inline-radio", options: ["default", "outline", "secondary", "selected", "destructive", "ghost", "link"] },
    children: { control: "text" },
  },
  decorators: [(Story) => <div className="story-column"><Story /></div>],
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Primary: Story = { args: { variant: "default", wide: true, children: "Capture neutral" } };

export const Chosen: Story = { args: { variant: "selected", children: "Left" } };

export const Disabled: Story = { args: { disabled: true, children: "Blink" } };

export const Busy: Story = { args: { busy: true, children: "Blinking" } };

/** A capture fills the button over the firmware's two-second window. */
export const Capturing: Story = {
  args: { variant: "default", wide: true, disabled: true, className: "button-capturing", children: "Stay there" },
};

/** Forget sits at the very bottom of a boot's screen as a red outline. */
export const Danger: Story = { args: { variant: "destructive", wide: true, children: "Forget this boot" } };

export const DangerConfirming: Story = { args: { variant: "destructive", wide: true, children: "Tap again to forget" } };

export const Icon: StoryObj<typeof IconButton> = {
  render: (args) => <IconButton {...args} />,
  args: { label: "Clear heel down", icon: <ClearIcon />, onClick: fn() },
};

export const IconBusy: StoryObj<typeof IconButton> = {
  render: (args) => <IconButton {...args} />,
  args: { label: "Clearing heel down", icon: <ClearIcon />, busy: true },
};
