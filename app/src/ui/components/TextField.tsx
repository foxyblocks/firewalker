/**
 * A labeled text input with an optional hint or error under it. The label is visible, since a
 * placeholder disappears as soon as you type.
 */

import { useId } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "./primitives/field";
import { Input } from "./primitives/input";

export interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  hint?: string;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}

export function TextField({ label, value, onChange, placeholder, maxLength, hint, error, disabled, autoFocus }: TextFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <Field data-invalid={Boolean(error)} data-disabled={disabled}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? noteId : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <FieldError id={noteId}>{error}</FieldError> : hint && <FieldDescription id={noteId}>{hint}</FieldDescription>}
    </Field>
  );
}
