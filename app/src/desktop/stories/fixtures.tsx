/**
 * Shared designer fixtures. Each screen story gets a fresh browser-mode
 * library whose catalog is a data URL and whose drafts stay in memory.
 * Hash navigation, real ports, microphones and repo writes stay out of
 * Storybook, even when you create, save, delete or upload a recipe.
 */
import { useState, type ReactNode } from "react";
import { BootConnections } from "../../../../designer/src/boot/connections";
import { FakeBootPorts, FakeBootTransport } from "../../../../designer/src/boot/fakeBoot";
import { withDefaults } from "../../../../designer/src/recipe/spec";
import { validateRecipe } from "../../../../designer/src/recipe/validate";
import { PatternLibrary } from "../../../../designer/src/store/patterns";
import { DesignerWorkspace, type Route } from "../../../../designer/src/ui/DesignerWorkspace";
import { AudioCaptureContext } from "../../../../designer/src/ui/components/AudioMonitor";
import cometJson from "../../../../patterns/comet.json?raw";
import fireJson from "../../../../patterns/fire-stomp.json?raw";
import rainbowJson from "../../../../patterns/rainbow-pool.json?raw";
import bassJson from "../../../../patterns/bass-ripple.json?raw";

function recipeFrom(json: string) {
  const result = validateRecipe(withDefaults(JSON.parse(json)));
  if (!result.ok) throw new Error(result.errors.join(" "));
  return result.recipe;
}

export const comet = recipeFrom(cometJson);
export const fire = recipeFrom(fireJson);
export const rainbow = recipeFrom(rainbowJson);
export const bass = recipeFrom(bassJson);

export function pretendBoots(busy = false) {
  const ports = new FakeBootPorts(busy ? "tool" : null);
  return new BootConnections(async () => new FakeBootTransport(undefined, ports), ports);
}

export async function designerSession() {
  const data = new Map<string, string>();
  const storage: Storage = {
    get length() { return data.size; },
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value); },
    removeItem: (key) => { data.delete(key); },
    key: (index) => [...data.keys()][index] ?? null,
    clear: () => data.clear(),
  };
  const patterns = [comet, fire, rainbow, bass].map((recipe) => ({ recipe, name: recipe.name, builtIn: true }));
  const catalogUrl = `data:application/json,${encodeURIComponent(JSON.stringify({ patterns }))}`;
  const library = new PatternLibrary(storage, { browserStorage: true, catalogUrl });
  await library.load();
  return { library, boots: pretendBoots() };
}

// The monitor polls these readings just as it polls the Web Audio analyser.
export function simulatedCapture() {
  let frame = 0;
  return {
    ready: Promise.resolve(),
    read() {
      const level = 0.5 + 0.35 * Math.sin(++frame / 6);
      return { level, bands: Array.from({ length: 8 }, (_, i) => level * (0.6 + 0.4 * Math.cos(i + frame / 4))) };
    },
    stop() {},
  };
}

export function WorkspaceStory({ session, initial }: {
  session: Awaited<ReturnType<typeof designerSession>>;
  initial: Route;
}) {
  const [route, navigate] = useState(initial);
  return (
    <AudioCaptureContext.Provider value={simulatedCapture}>
      <div style={{ height: "100vh" }}>
        <DesignerWorkspace {...session} route={route} navigate={navigate} />
      </div>
    </AudioCaptureContext.Provider>
  );
}

/** A single isolated control, with the same theme and width as its panel. */
export function DesignerStory({ children, width = 340 }: { children: ReactNode; width?: number }) {
  return (
    <AudioCaptureContext.Provider value={simulatedCapture}>
      <div className="designer-surface" style={{ maxWidth: width, height: "auto", padding: 12 }}>
        {children}
      </div>
    </AudioCaptureContext.Provider>
  );
}
