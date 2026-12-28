import { useEffect, useState } from "react";
import { Input } from "@/ui/components/primitives/input";
import { Slider } from "@/ui/components/primitives/slider";

/**
 * Inspector and simulator number control. A drag updates the preview live.
 * The text input keeps partial numbers such as "-" local until Enter or blur.
 * Out-of-range values clamp and an empty or invalid edit restores the last value.
 */
export function NumberSlider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  integer?: boolean;
  /** Put the exact value next to the label above the simulator's full-width track. */
  showHeading?: boolean;
  onChange: (value: number) => void;
}) {
  const { label, value, min, max, step, unit, integer, onChange } = props;
  const { showHeading } = props;
  const [text, setText] = useState(format(value, step, showHeading));
  useEffect(() => setText(format(value, step, showHeading)), [value, step, showHeading]);

  const commit = (raw: string) => {
    const parsed = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(parsed)) {
      setText(format(value, step, showHeading));
      return;
    }
    const clamped = Math.min(max, Math.max(min, integer ? Math.round(parsed) : parsed));
    onChange(clamped);
    setText(format(clamped, step, showHeading));
  };

  return (
    <div className="number-slider" data-heading={showHeading}>
      {showHeading && <span className="field-label">{label}</span>}
      <Slider
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([next]) => { if (next !== undefined) onChange(next); }}
      />
      <Input
        density={showHeading ? "readout" : "number"}
        type="text"
        inputMode="decimal"
        aria-label={`${label} value`}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit(event.currentTarget.value);
        }}
      />
      {unit && <span className="unit">{unit}</span>}
    </div>
  );
}

function format(value: number, step: number, fixedPrecision = false): string {
  const decimals = step >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(step)));
  const rounded = value.toFixed(decimals);
  return fixedPrecision ? rounded : String(Number(rounded));
}
