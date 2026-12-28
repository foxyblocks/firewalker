import type { ComponentProps } from "react";
import { cn } from "cn";

/** Keep the text at 16px so focusing Rename on an iPhone doesn't zoom the sheet. */
function Input({ className, density = "default", ...props }: ComponentProps<"input"> & {
  density?: "default" | "compact" | "number" | "readout";
}) {
  return (
    <input
      data-slot="input"
      className={cn(
        "w-full min-w-0 border select-text placeholder:text-muted-foreground disabled:opacity-50 aria-invalid:border-destructive",
        density === "default"
          ? "min-h-12 rounded-md border-primary bg-card px-3 text-base text-card-foreground"
          : "min-h-8 rounded-xs border-input bg-muted px-2 text-[13px] text-foreground",
        density === "number" && "text-right tabular-nums",
        density === "readout" && "min-h-5 rounded-[4px] border-transparent bg-transparent px-0 text-right font-medium tabular-nums hover:border-input focus:bg-muted",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
