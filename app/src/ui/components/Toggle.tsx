/** The boot owns the current power and cap state. Keep the switch controlled. */
import { Switch } from "./primitives/switch";

export function Toggle({ on, label, small, disabled, onChange }: {
  on: boolean;
  label: string;
  small?: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Switch
      checked={on}
      aria-label={label}
      size={small ? "sm" : "default"}
      disabled={disabled}
      onCheckedChange={onChange}
    />
  );
}
