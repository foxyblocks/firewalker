/** Group a compound inspector control and its help under one accessible name. */
import { useId, type ReactNode } from "react";
import { Field, FieldDescription, FieldTitle } from "@/ui/components/primitives/field";

export function FieldShell({ label, help, aside, children }: {
  label: string;
  help?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const title = useId();
  return (
    <Field aria-labelledby={title} aria-describedby={help ? `${title}-help` : undefined}>
      <div className="field-head">
        <FieldTitle id={title}>{label}</FieldTitle>
        {aside}
      </div>
      {children}
      {help && <FieldDescription id={`${title}-help`}>{help}</FieldDescription>}
    </Field>
  );
}
