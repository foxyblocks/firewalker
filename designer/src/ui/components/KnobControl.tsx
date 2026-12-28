/**
 * Edits a recipe knob as a single value or a range driven by a signal.
 * recipe/spec defines the ranges and help text. The inspector owns the edit.
 */
import { Segmented } from "@/ui/components/Segmented";
import { NativeSelect, NativeSelectOption } from "@/ui/components/primitives/native-select";
import { SOURCE_HELP, SOURCE_LABELS, STOMP_FADE, WAVE_PERIOD, type KnobField } from "../../recipe/spec";
import { isBinding, SOURCES, type Binding, type Knob, type Source } from "../../recipe/types";
import { FieldShell } from "./FieldShell";
import { NumberSlider } from "./NumberSlider";

export function KnobControl({ field, value, onChange }: { field: KnobField; value: Knob; onChange: (v: Knob) => void }) {
  const bound = isBinding(value);

  // Returning to Fixed keeps the upper endpoint. A new binding uses the
  // current value as its upper endpoint unless it equals the field minimum.
  const toggle = (mode: "fixed" | "follows") => {
    if (mode === "fixed" && bound) onChange(value.max);
    if (mode === "follows" && !bound) {
      onChange({ source: "tilt", min: field.min < 0 ? 0 : field.min, max: value === field.min ? field.max : value });
    }
  };

  return (
    <FieldShell
      label={field.label}
      help={bound ? SOURCE_HELP[value.source] : field.help}
      aside={
        <Segmented kind="choice" appearance="joined" size="dense"
          label={`${field.label} mode`}
          value={bound ? "follows" : "fixed"}
          options={[
            { value: "fixed", label: "Fixed" },
            { value: "follows", label: "Follows" },
          ]}
          onChange={toggle}
        />
      }
    >
      {bound ? (
        <BindingEditor field={field} binding={value} onChange={onChange} />
      ) : (
        <NumberSlider label={field.label} value={value} min={field.min} max={field.max} step={field.step} unit={field.unit} onChange={onChange} />
      )}
    </FieldShell>
  );
}

function BindingEditor({ field, binding, onChange }: { field: KnobField; binding: Binding; onChange: (v: Binding) => void }) {
  const setSource = (source: Source) => {
    // Period and fade belong only to their respective sources.
    const next: Binding = { source, min: binding.min, max: binding.max };
    if (source === "wave") next.periodMs = WAVE_PERIOD.default;
    if (source === "stompFade") next.fadeMs = STOMP_FADE.default;
    onChange(next);
  };

  return (
    <div className="binding">
      <NativeSelect className="w-full" aria-label={`${field.label} source`} value={binding.source} onChange={(event) => setSource(event.target.value as Source)}>
        {SOURCES.map((source) => (
          <NativeSelectOption key={source} value={source}>
            {SOURCE_LABELS[source]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <div className="binding-row">
        <span className="binding-end">Min</span>
        <NumberSlider label={`${field.label} min`} value={binding.min} min={field.min} max={field.max} step={field.step} unit={field.unit} onChange={(min) => onChange({ ...binding, min })} />
      </div>
      <div className="binding-row">
        <span className="binding-end">Max</span>
        <NumberSlider label={`${field.label} max`} value={binding.max} min={field.min} max={field.max} step={field.step} unit={field.unit} onChange={(max) => onChange({ ...binding, max })} />
      </div>
      {binding.source === "wave" && (
        <div className="binding-row">
          <span className="binding-end">Period</span>
          <NumberSlider
            label={`${field.label} period`}
            value={binding.periodMs ?? WAVE_PERIOD.default}
            min={WAVE_PERIOD.min}
            max={WAVE_PERIOD.max}
            step={50}
            unit="ms"
            integer
            onChange={(periodMs) => onChange({ ...binding, periodMs })}
          />
        </div>
      )}
      {binding.source === "stompFade" && (
        <div className="binding-row">
          <span className="binding-end">Fade</span>
          <NumberSlider
            label={`${field.label} fade`}
            value={binding.fadeMs ?? STOMP_FADE.default}
            min={STOMP_FADE.min}
            max={STOMP_FADE.max}
            step={10}
            unit="ms"
            integer
            onChange={(fadeMs) => onChange({ ...binding, fadeMs })}
          />
        </div>
      )}
    </div>
  );
}
