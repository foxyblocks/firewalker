import type { StorybookConfig } from "@storybook/react-vite";

// Remote stories sit beside their controls. Desktop stories import the designer
// through the app's Vite config so one Storybook can exercise both tools.
const config: StorybookConfig = {
  framework: "@storybook/react-vite",
  stories: ["../src/**/*.stories.@(ts|tsx)"],
  core: { disableTelemetry: true },
};

export default config;
