/**
 * All screens use shadcn button variants. The remote adds a full-width
 * shortcut and a busy state for pending commands, shared with IconButton.
 */
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { Button as Primitive } from "./primitives/button";

export type ButtonVariant = NonNullable<ComponentProps<typeof Primitive>["variant"]>;

export interface ButtonProps extends ComponentProps<typeof Primitive> {
  wide?: boolean;
  /** Keep an in-flight action readable but prevent another tap. */
  busy?: boolean;
}

export function Button({ wide, busy, disabled, className, ...rest }: ButtonProps) {
  return (
    <Primitive
      className={cn(wide && "w-full", className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    />
  );
}

export interface IconButtonProps extends Omit<ComponentProps<"button">, "type" | "children"> {
  label: string;
  icon: ReactNode;
  busy?: boolean;
}

export function IconButton({ label, icon, ...rest }: IconButtonProps) {
  return (
    <Button variant="ghost" size="icon" aria-label={label} title={label} {...rest}>
      {icon}
    </Button>
  );
}

export { CircleX as ClearIcon, ChevronDown as ChevronIcon } from "lucide-react";
