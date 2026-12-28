/**
 * Renders the selected layer from recipe/spec.ts. Each control receives
 * the field's own limits and sends a complete layer back to DesignScreen
 * for undo and draft storage. Hidden fields keep their saved values.
 */

import { useId } from "react";
import { Segmented } from "@/ui/components/Segmented";
import { Field as FormField, FieldGroup, FieldLabel } from "@/ui/components/primitives/field";
import { Input } from "@/ui/components/primitives/input";
import { Separator } from "@/ui/components/primitives/separator";
import { FieldShell } from "./FieldShell";
import { KnobControl } from "./KnobControl";
import { NumberSlider } from "./NumberSlider";
import { PaletteControl } from "./PaletteControl";
import { COMMON_FIELDS, getField, LAYER_SPECS, withField, type Field } from "../../recipe/spec";
import { MAX_LABEL_LENGTH, type Color, type Knob, type Layer } from "../../recipe/types";

export function Inspector({ layer, onChange }: { layer: Layer; onChange: (layer: Layer) => void }) {
  const labelId = useId();
  const spec = LAYER_SPECS[layer.type];
  const set = (key: string, value: unknown) => onChange(withField(layer, key, value));

  return (
    <FieldGroup className="gap-4">
      <div className="inspector-title">
        <h3>{spec.title}</h3>
        <p className="quiet small">{spec.summary}</p>
      </div>
      <FormField>
        <FieldLabel htmlFor={labelId}>Label</FieldLabel>
        <Input
          id={labelId}
          density="compact"
          value={layer.label ?? ""}
          placeholder={spec.title}
          maxLength={MAX_LABEL_LENGTH}
          onChange={(event) => {
            const label = event.target.value;
            if (label) {
              onChange({ ...layer, label });
            } else {
              const { label: _dropped, ...rest } = layer;
              onChange(rest as Layer);
            }
          }}
        />
      </FormField>
      {spec.fields.filter((field) => !field.shownWhen || getField(layer, field.shownWhen.key) === field.shownWhen.value).map((field) => (
        <FieldControl key={field.key} field={field} value={getField(layer, field.key)} onChange={(v) => set(field.key, v)} />
      ))}
      <Separator />
      {COMMON_FIELDS.map((field) => (
        <FieldControl key={field.key} field={field} value={getField(layer, field.key)} onChange={(v) => set(field.key, v)} />
      ))}
    </FieldGroup>
  );
}

function FieldControl({ field, value, onChange }: { field: Field; value: unknown; onChange: (value: unknown) => void }) {
  switch (field.kind) {
    case "knob":
      return <KnobControl field={field} value={value as Knob} onChange={onChange} />;
    case "number":
      return (
        <FieldShell label={field.label} help={field.help}>
          <NumberSlider
            label={field.label} min={field.min} max={field.max} step={field.step}
            integer={field.integer} unit={field.unit} value={value as number} onChange={onChange}
          />
        </FieldShell>
      );
    case "enum":
      return (
        <FieldShell label={field.label} help={field.help}>
          <Segmented kind="choice" appearance="joined" size="dense" label={field.label}
            value={value as string} options={field.options} onChange={onChange} />
        </FieldShell>
      );
    case "palette":
      return <PaletteControl field={field} value={value as Color[]} onChange={onChange} />;
  }
}
