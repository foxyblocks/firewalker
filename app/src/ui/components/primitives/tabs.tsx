/**
 * Both navigation levels share Radix tab focus, keyboard and panel wiring.
 * The top bar uses compact pills with a larger tap area. Boot sections sit
 * on a joined track. The toolbar variant gives the simulator room for icons
 * and live status alongside each tab name.
 */
import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Tabs as TabsPrimitive } from "radix-ui";

function Tabs({ className, ...props }: ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex min-h-0 data-horizontal:flex-col", className)} {...props} />;
}

const tabsListVariants = cva("group/tabs-list flex shrink-0 items-center data-vertical:flex-col", {
  variants: {
    variant: {
      default: "rounded-lg border bg-background p-1",
      pills: "gap-1",
      separate: "gap-1.5",
      toolbar: "gap-1.5 border-b bg-card p-1.5",
      line: "border-b",
    },
  },
  defaultVariants: { variant: "default" },
});

function TabsList({ className, variant = "default", ...props }: ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex min-h-10 min-w-0 flex-1 items-center justify-center gap-2 px-2 font-heading text-lg font-bold tracking-[0.04em] whitespace-nowrap text-muted-foreground uppercase data-active:text-foreground",
        "group-data-[variant=default]/tabs-list:rounded-[9px] group-data-[variant=default]/tabs-list:data-active:bg-muted group-data-[variant=default]/tabs-list:data-active:shadow-sm",
        "group-data-[variant=line]/tabs-list:data-active:border-b-2 group-data-[variant=line]/tabs-list:data-active:border-primary",
        "group-data-[variant=pills]/tabs-list:main-pill",
        "group-data-[variant=separate]/tabs-list:segment",
        "group-data-[variant=toolbar]/tabs-list:simulator-tab",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn("min-h-0 flex-1", className)} {...props} />;
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
