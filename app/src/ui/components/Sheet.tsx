/**
 * The remote mounts one shadcn sheet per active task. Callers own its lifetime
 * so closing also stops scans and strip previews. Route every dismissal through
 * the same guard to keep the user in the sheet until a pose capture finishes.
 */
import { useRef, type ReactNode } from "react";
import { Button, ClearIcon, IconButton } from "./Button";
import {
  Sheet as Root, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetFooter,
} from "./primitives/sheet";

export function Sheet({ title, children, onClose, closeDisabled = false, closeLabel = "Close" }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  closeDisabled?: boolean;
  closeLabel?: string;
}) {
  // The opener lives on the previous screen outside this Radix root. Remember
  // it before the portal mounts, including when Rename autofocuses its input.
  const opener = useRef(document.activeElement);

  return (
    <Root open onOpenChange={(open) => { if (!open && !closeDisabled) onClose(); }}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus();
        }}
      >
        <SheetHeader className="flex-row items-center justify-between gap-3 pt-3 pr-3 pb-2">
          <SheetTitle>{title}</SheetTitle>
          <SheetClose asChild>
            <IconButton icon={<ClearIcon />} label={`Close ${title.toLowerCase()}`} disabled={closeDisabled} />
          </SheetClose>
        </SheetHeader>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-2 pb-4">{children}</div>
        <SheetFooter>
          <SheetClose asChild>
            <Button variant="outline" wide disabled={closeDisabled}>{closeLabel}</Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Root>
  );
}
