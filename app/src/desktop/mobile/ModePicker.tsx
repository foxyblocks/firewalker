/**
 * Editing mode follows the confirmed targets in useDemoBoot. Opening
 * the Live dialog leaves Simulation selected until the user confirms.
 * Returning to Simulation immediately cancels pending edits.
 */
import { MonitorPlay, Radio } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/ui/components/primitives/radio-group";
import type { Output } from "./DemoBoot";

interface ModeControls {
  boot: Output;
  requestLive: () => void;
}

export function ModeTabs({ boot, requestLive }: ModeControls) {
  const live = boot.live.length > 0;
  return (
    <RadioGroup
      className="mp-choice mp-mode-tabs"
      aria-label="Editing mode"
      value={live ? "live" : "simulation"}
      onValueChange={(mode) => (mode === "live" ? requestLive() : boot.stop())}
    >
      <RadioGroupItem variant="joined" size="dense" value="simulation">
        <MonitorPlay size={16} /> Simulation
      </RadioGroupItem>
      <RadioGroupItem variant="joined" size="dense" value="live" disabled={boot.sending && !live}>
        <Radio size={16} /> Live
      </RadioGroupItem>
    </RadioGroup>
  );
}
