import "@fontsource-variable/big-shoulders-display";
import "@fontsource-variable/spline-sans-mono";
import "../src/ui/base.css";
import "../src/ui/styles.css";
import "../../designer/src/ui/styles.css";
import "./preview.css";

import { useLayoutEffect } from "react";
import type { Preview } from "@storybook/react-vite";

/** The phones the remote is laid out for. The small one is the tightest dock. */
const PHONES = {
  phoneSmall: { name: "Small phone (375 × 667)", styles: { width: "375px", height: "667px" }, type: "mobile" },
  phone: { name: "Phone (393 × 852)", styles: { width: "393px", height: "852px" }, type: "mobile" },
  phoneLarge: { name: "Large phone (430 × 932)", styles: { width: "430px", height: "932px" }, type: "mobile" },
} as const;

const preview: Preview = {
  globalTypes: {
    theme: {
      description: "Firewalker theme",
      toolbar: {
        icon: "paintbrush",
        dynamicTitle: true,
        items: [
          { value: "dark", title: "Night" },
          { value: "light", title: "Daylight" },
        ],
      },
    },
  },
  decorators: [
    function Theme(Story, { globals, title }) {
      // Match index.html, including sheets rendered outside the story root.
      useLayoutEffect(() => {
        document.documentElement.classList.toggle("dark", globals.theme === "dark");
      }, [globals.theme]);
      // Each tool owns its layout. Keep shared controls in the same theme
      // without applying the phone's screen selectors to designer examples.
      return title.startsWith("Designer/") ? <Story /> : <div className="remote-story"><Story /></div>;
    },
  ],
  parameters: {
    layout: "padded",
    backgrounds: {
      options: { theme: { name: "Theme", value: "var(--background)" }, surface: { name: "Surface", value: "var(--card)" } },
    },
    viewport: { options: PHONES },
    controls: { matchers: { color: /(background|color)$/i } },
  },
  initialGlobals: {
    theme: "dark",
  },
};

export default preview;
