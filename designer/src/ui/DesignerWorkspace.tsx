/**
 * The shared view of the pattern library and editor. App supplies browser
 * navigation, storage and boot connections. Storybook supplies an in-memory
 * library and pretend boots, so both flows use the same editing code.
 */
import { useSyncExternalStore } from "react";
import type { DesignerBoots } from "../boot/connections";
import type { LibraryState, PatternLibrary } from "../store/patterns";
import { DesignScreen } from "./DesignScreen";
import { PatternsScreen } from "./PatternsScreen";

export type Route = { screen: "patterns" } | { screen: "design"; name: string };

export interface ScreenProps {
  library: PatternLibrary;
  state: LibraryState;
  navigate: (route: Route) => void;
}

export function DesignerWorkspace({ library, navigate, route, boots }: Omit<ScreenProps, "state"> & {
  route: Route;
  boots: DesignerBoots;
}) {
  const state = useSyncExternalStore(library.subscribe, library.getSnapshot);
  const screen = { library, state, navigate };
  return (
    <div className="designer-surface">
      {route.screen === "design" ? (
        // Switching recipes clears the selection and undo history for the old one.
        <DesignScreen key={route.name} name={route.name} boots={boots} {...screen} />
      ) : <PatternsScreen {...screen} />}
    </div>
  );
}
