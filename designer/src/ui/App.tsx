/**
 * Browser entry for standalone and desktop use. Owns hash routing and
 * refreshing the library on focus. DesignerWorkspace renders the same screens
 * with either shared desktop boots or standalone connections.
 */
import { useEffect, useMemo, useState } from "react";

import { DesignerWorkspace, type Route } from "./DesignerWorkspace";
import { BootConnections, type BootTransport, type DesignerBoots } from "../boot/connections";
import { FakeBootPorts, FakeBootTransport } from "../boot/fakeBoot";
import { devServerPorts } from "../boot/portHolders";
import { PatternLibrary } from "../store/patterns";

// Real boots load only when the panel opens, because they pull in the iPhone app's Bluetooth plugin.
async function loadRealTransport(): Promise<BootTransport> {
  const { createRealTransport } = await import("../boot/realTransport");
  return createRealTransport();
}

// Real boots, or pretend ones with ?boot=fake, for trying the panel with no boot around. Adding &busy=tool,
// &busy=browser, or &busy=other makes something pretend to hold the USB port.
function createBootConnections(): BootConnections {
  const params = new URLSearchParams(window.location.search);
  if (params.get("boot") !== "fake") return new BootConnections(loadRealTransport, devServerPorts);
  const ports = new FakeBootPorts(params.get("busy"));
  return new BootConnections(async () => new FakeBootTransport(undefined, ports), ports);
}

function navigate(route: Route): void {
  window.location.hash = route.screen === "design" ? `#/design/${encodeURIComponent(route.name)}` : "#/patterns";
}

function readRoute(): Route {
  const match = /^#\/design\/(.+)$/.exec(window.location.hash);
  return match?.[1] ? { screen: "design", name: decodeURIComponent(match[1]) } : { screen: "patterns" };
}

export function App({ connections, library: providedLibrary }: {
  connections?: DesignerBoots;
  library?: PatternLibrary;
} = {}) {
  const library = useMemo(() => providedLibrary ?? new PatternLibrary(), [providedLibrary]);
  const boots = useMemo(() => connections ?? createBootConnections(), [connections]);
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    void library.load();
    const onHash = () => setRoute(readRoute());
    // Coming back to this window is the likely moment for a git pull to have changed the files.
    const onFocus = () => void library.refresh();
    window.addEventListener("hashchange", onHash);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("focus", onFocus);
    };
  }, [library]);

  return <DesignerWorkspace route={route} navigate={navigate} library={library} boots={boots} />;
}
