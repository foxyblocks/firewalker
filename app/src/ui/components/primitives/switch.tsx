/** The compact cap switch and full Lights switch share the same thumb travel rule. */
import type { ComponentProps } from "react";
import { cn } from "cn";
import { Switch as SwitchPrimitive } from "radix-ui";

function Switch({ className, size = "default", ...props }: ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: "sm" | "default";
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "relative inline-flex shrink-0 items-center rounded-full border bg-muted p-[3px] transition-colors",
        "data-checked:border-primary data-checked:bg-accent after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2",
        size === "sm" ? "h-6 w-10" : "h-8 w-14",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none aspect-square h-full rounded-full bg-faint transition-transform duration-150 data-checked:translate-x-full data-checked:bg-primary data-checked:shadow-[0_0_10px] data-checked:shadow-primary/70"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
