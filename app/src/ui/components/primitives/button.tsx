/**
 * Firewalker's shadcn button. Sizes include the full tap target, even when
 * the glyph is tiny. ../Button adds the busy state for requests to a boot.
 */
import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Slot } from "radix-ui";

const buttonVariants = cva(
  "group/button inline-flex items-center justify-center gap-1.5 rounded-md border border-transparent select-none transition-colors disabled:aria-busy:cursor-progress disabled:aria-busy:opacity-75 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground active:bg-primary-pressed",
        outline: "border-border bg-card text-card-foreground enabled:hover:border-faint active:bg-muted",
        secondary: "border-border bg-secondary text-secondary-foreground active:border-primary",
        selected: "border-primary bg-accent text-accent-foreground",
        subtle: "text-muted-foreground enabled:hover:bg-destructive/10 enabled:hover:text-destructive",
        ghost: "text-muted-foreground enabled:hover:bg-foreground/5 enabled:hover:text-foreground",
        destructive: "border-destructive text-destructive active:bg-destructive/10",
        link: "text-muted-foreground enabled:hover:underline",
      },
      size: {
        default: "min-h-12 px-3 text-lg",
        xs: "min-h-9 px-2 text-sm",
        sm: "min-h-10 shrink-0 px-3.5 text-base",
        lg: "min-h-13 px-4 text-xl",
        icon: "size-11 rounded-full [&_svg]:size-[18px]",
        "icon-xs": "size-8",
        "icon-sm": "size-10",
        "icon-lg": "size-12",
        // Desktop toolbars and palette rows need tighter spacing than phone actions.
        toolbar: "min-h-9 rounded-sm px-3 text-[13px] font-medium whitespace-nowrap [&_svg]:size-4",
        compact: "min-h-7 rounded-xs px-2 text-xs whitespace-nowrap [&_svg]:size-3.5",
        tool: "size-7 shrink-0 rounded-xs [&_svg]:size-3.5",
        swatch: "size-5 shrink-0 rounded-xs [&_svg]:size-3",
        step: "h-9 w-11 rounded-sm text-xl leading-none",
        link: "min-h-11 px-2.5",
        back: "min-h-[30px] px-0.5 text-xs",
        row: "w-full justify-start gap-3 rounded-lg px-3 pt-3.5 pb-3 text-left",
        option: "min-h-[78px] w-full justify-start gap-3.5 p-3.5 text-left [&_svg]:size-6 [&_svg]:text-primary",
        setup: "min-h-18 flex-col items-start justify-start gap-1 p-3 text-left text-lg",
      },
    },
    compoundVariants: [
      {
        size: ["default", "xs", "sm", "lg", "setup"],
        className: "font-heading font-bold tracking-wider uppercase [&_svg]:size-4",
      },
    ],
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  type,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      type={type ?? (asChild ? undefined : "button")}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
