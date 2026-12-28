/**
 * Ordered color stops for one layer. Presets replace the entire list, while
 * the native color picker edits a single stop. Keep at least one color and
 * cap additions at the recipe format limit.
 */
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { Button } from "@/ui/components/primitives/button";
import { NativeSelect, NativeSelectOption } from "@/ui/components/primitives/native-select";
import { PALETTE_PRESETS, type PaletteField } from "../../recipe/spec";
import { MAX_PALETTE_STOPS, type Color } from "../../recipe/types";
import { FieldShell } from "./FieldShell";

export function PaletteControl({ field, value, onChange }: { field: PaletteField; value: Color[]; onChange: (v: Color[]) => void }) {
  const set = (i: number, color: Color) => onChange(value.map((c, k) => (k === i ? color.toLowerCase() : c)));
  const remove = (i: number) => onChange(value.filter((_, k) => k !== i));
  const move = (i: number, by: number) => {
    const next = [...value];
    const [color] = next.splice(i, 1);
    next.splice(i + by, 0, color!);
    onChange(next);
  };

  return (
    <FieldShell
      label={field.label}
      aside={
        <NativeSelect
          size="sm"
          aria-label="Load a palette preset"
          value=""
          onChange={(event) => {
            const preset = PALETTE_PRESETS.find((p) => p.name === event.target.value);
            if (preset) onChange([...preset.colors]);
          }}
        >
          <NativeSelectOption value="">Presets…</NativeSelectOption>
          {PALETTE_PRESETS.map((preset) => (
            <NativeSelectOption key={preset.name} value={preset.name}>
              {preset.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      }
    >
      <div className="palette-strip" style={{ background: gradient(value) }} aria-hidden="true" />
      <ol className="palette">
        {value.map((color, i) => (
          <li key={i} className="stop">
            <label className="swatch" style={{ background: color }}>
              <input type="color" aria-label={`Color ${i + 1}`} value={color} onChange={(event) => set(i, event.target.value)} />
            </label>
            <div className="stop-actions">
              <Button variant="ghost" size="swatch" aria-label={`Move color ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, -1)}>
                <ChevronLeft />
              </Button>
              <Button variant="ghost" size="swatch" aria-label={`Remove color ${i + 1}`} disabled={value.length <= 1} onClick={() => remove(i)}>
                <X />
              </Button>
              <Button variant="ghost" size="swatch" aria-label={`Move color ${i + 1} later`} disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                <ChevronRight />
              </Button>
            </div>
          </li>
        ))}
        {value.length < MAX_PALETTE_STOPS && (
          <li>
            <Button variant="outline" size="icon-xs" aria-label="Add a color" onClick={() => onChange([...value, value[value.length - 1] ?? "#ffffff"])}>
              <Plus />
            </Button>
          </li>
        )}
      </ol>
    </FieldShell>
  );
}

function gradient(colors: Color[]): string {
  if (colors.length === 1) return colors[0]!;
  return `linear-gradient(90deg, ${colors.join(", ")})`;
}
