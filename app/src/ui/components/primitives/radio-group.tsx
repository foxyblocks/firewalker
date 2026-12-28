/**
 * A single choice with no deselection. The remote uses labeled segments so
 * arrow keys select a boot as they move focus. A standalone item without
 * children keeps the conventional round shadcn indicator for labeled forms.
 */
import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";

function RadioGroup({ className, ...props }: ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return <RadioGroupPrimitive.Root data-slot="radio-group" className={cn("grid w-full gap-2", className)} {...props} />;
}

const itemVariants = cva("inline-flex items-center justify-center", {
  variants: {
    variant: {
      default: "size-4 rounded-full border border-input data-checked:border-primary data-checked:bg-primary",
      segment: "segment",
      joined: "rounded-[9px] text-muted-foreground data-checked:bg-muted data-checked:text-foreground data-checked:shadow-sm",
    },
    size: {
      dense: "min-h-7 flex-auto rounded-xs px-2 font-mono text-xs font-normal tracking-normal normal-case",
      compact: "min-h-9 text-base",
      small: "min-h-10 text-[17px]",
      large: "min-h-13 text-xl",
    },
  },
  compoundVariants: [{
    variant: ["segment", "joined"],
    className: "min-w-0 gap-2 px-2",
  }, {
    size: ["compact", "small", "large"],
    className: "flex-1 font-heading font-bold tracking-[0.04em] uppercase",
  }],
  defaultVariants: { variant: "default" },
});

function RadioGroupItem({ className, variant, size, children, ...props }: ComponentProps<typeof RadioGroupPrimitive.Item> &
  VariantProps<typeof itemVariants>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(itemVariants({ variant, size }), className)}
      {...props}
    >
      {children ?? (
        <RadioGroupPrimitive.Indicator data-slot="radio-group-indicator" className="size-2 rounded-full bg-primary-foreground" />
      )}
    </RadioGroupPrimitive.Item>
  );
}

export { RadioGroup, RadioGroupItem };
