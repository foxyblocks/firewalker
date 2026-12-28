/** Shared tick-only track for layer parameters, simulated sensors and audio ranges. */
import { Slider } from "@/ui/components/primitives/slider";

/** Tick marks follow the real steps for short ranges, such as 1–8 comets.
 * Longer ranges get fewer guide marks without changing the actual step. */
function Guides({ fraction, steps }: { fraction: number; steps: number }) {
  const count = Math.min(30, Math.round(steps));
  return (
    <span className="mp-ticks" aria-hidden="true">
      {Array.from({ length: count + 1 }, (_, index) => (
        <i key={index} data-major={count < 10 || index % 5 === 0 || index === count} data-lit={index / count <= fraction} />
      ))}
    </span>
  );
}

export function TickSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  disabled,
  reset,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  reset?: () => void;
}) {
  return (
    <div className="mp-track">
      <Guides fraction={(value - min) / (max - min)} steps={(max - min) / step} />
      <Slider
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={[value]}
        disabled={disabled}
        onDoubleClick={disabled ? undefined : reset}
        onValueChange={([v]) => {
          if (v !== undefined) onChange(v);
        }}
      />
    </div>
  );
}
