/** Desktop entry. The native Vite build uses native.tsx and never imports the designer. */
import "@fontsource-variable/big-shoulders-display";
import "@fontsource-variable/spline-sans-mono";
import "./ui/base.css";
import "./ui/styles.css";
import "./desktop/styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BootsStore } from "./core/boots";
import { setUpBoots } from "./transport/setup";
import { DesktopApp } from "./desktop/App";
import { SharedBootConnections } from "./desktop/bootConnections";
import { configureFakeRecipes } from "./desktop/fakeRecipes";

const { transport, storage } = await setUpBoots(configureFakeRecipes);
const store = new BootsStore(transport, storage);
await store.load();
// The hosted site talks directly to boots, but only localhost can inspect which
// program owns a USB port. Don't call local process endpoints on a static host.
const connections = new SharedBootConnections(store, import.meta.env.PROD ? {
  list: async () => [],
  free: async () => ({ freed: false, error: "USB process tools are available in the local app." }),
} : undefined);

// Only dev and PR preview builds can open the mobile editor. Keep the
// import behind the build flag so the production bundle omits its code.
const mobilePreview = (import.meta.env.DEV || import.meta.env.MOBILE_PREVIEW) &&
  store.transport.simulated && new URLSearchParams(location.search).get("mobile") === "designer";
const app = mobilePreview
  ? await (await import("./desktop/mobile/PhonePreview")).phonePreview(connections, storage)
  : <DesktopApp store={store} connections={connections} />;
createRoot(document.getElementById("root")!).render(<StrictMode>{app}</StrictMode>);
