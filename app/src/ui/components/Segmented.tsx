/**
 * A single choice for boot side, target or microphone, or a tab list for
 * switching panels. Radix owns focus and ARIA state. Callers supply a
 * TabsContent per section as children when the selection switches screens.
 */
import type { ReactNode } from "react";
import { cn } from "cn";
import { Tabs, TabsList, TabsTrigger } from "./primitives/tabs";
import { RadioGroup, RadioGroupItem } from "./primitives/radio-group";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  lead?: ReactNode;
  disabled?: boolean;
  /** An offline boot can still be selected. Only its name dims. */
  dimmed?: boolean;
}

export interface SegmentedProps<T extends string> {
  label: string;
  options: readonly SegmentOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  kind?: "tabs" | "choice";
  size?: "large" | "small" | "compact" | "dense";
  appearance?: "joined" | "separate";
  disabled?: boolean;
  children?: ReactNode;
}

export function Segmented<T extends string>({
  label, options, value, onChange, kind = "tabs", size = "small", appearance = "separate", disabled, children,
}: SegmentedProps<T>) {
  const joined = appearance === "joined";
  const select = (next: string) => {
    const option = options.find((item) => item.value === next);
    if (option && !option.disabled && !disabled) onChange(option.value);
  };
  const content = (option: SegmentOption<T>) => (
    <>
      {option.lead}
      <span className={cn("truncate", option.dimmed && "opacity-50")}>{option.label}</span>
    </>
  );

  if (kind === "choice") {
    return (
      <RadioGroup
        aria-label={label}
        value={value ?? ""}
        onValueChange={select}
        disabled={disabled}
        className={cn(
          "flex",
          joined ? "gap-0 rounded-lg border bg-background p-1" : "gap-1.5",
          size === "dense" && "w-auto min-w-0 rounded-sm p-0.5",
        )}
      >
        {options.map((option) => (
          <RadioGroupItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            size={size}
            variant={joined ? "joined" : "segment"}
          >
            {content(option)}
          </RadioGroupItem>
        ))}
      </RadioGroup>
    );
  }

  return (
    <Tabs value={value ?? ""} onValueChange={select} className={cn(children && "flex-1")}>
      <TabsList aria-label={label} variant={joined ? "default" : "separate"} className={cn(children && "mx-4")}>
        {options.map((option) => (
          <TabsTrigger
            key={option.value}
            value={option.value}
            disabled={disabled || option.disabled}
            className={cn(!joined && size === "large" && "min-h-13")}
          >
            {content(option)}
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </Tabs>
  );
}
