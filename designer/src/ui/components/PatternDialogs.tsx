/**
 * Pattern library dialogs. The screen supplies validation and persistence.
 * Radix owns trapping focus and Escape. Because the screen mounts dialogs
 * on demand without a DialogTrigger, remember the invoking control ourselves.
 */
import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/ui/components/primitives/button";
import {
  Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/ui/components/primitives/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/ui/components/primitives/alert-dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/ui/components/primitives/field";
import { Input } from "@/ui/components/primitives/input";
import { MAX_NAME_LENGTH } from "../../recipe/types";

function useRestoreFocus() {
  const opener = useRef(document.activeElement);
  return (event: Event) => {
    event.preventDefault();
    if (opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus();
  };
}

interface NameDialogProps {
  title: string;
  initial: string;
  confirmLabel: string;
  problem: (name: string) => string | null;
  children?: ReactNode;
  onConfirm: (name: string) => void;
  onCancel: () => void;
}

/** New and Rename share the boot's short name format. A failed check keeps the draft editable. */
export function NameDialog({ title, initial, confirmLabel, problem, children, onConfirm, onCancel }: NameDialogProps) {
  const restore = useRestoreFocus();
  const id = useId();
  const [name, setName] = useState(initial);
  const issue = problem(name);

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <DialogContent onCloseAutoFocus={restore} aria-describedby={undefined} showCloseButton={false}>
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <form className="grid gap-4" onSubmit={(event) => {
          event.preventDefault();
          if (!issue) onConfirm(name);
        }}>
          <FieldGroup>
            <Field data-invalid={Boolean(issue)}>
              <FieldLabel htmlFor={id}>Name</FieldLabel>
              <Input
                density="compact"
                id={id}
                value={name}
                maxLength={MAX_NAME_LENGTH}
                spellCheck={false}
                aria-invalid={Boolean(issue)}
                aria-describedby={`${id}-help`}
                onChange={(event) => setName(event.target.value.toLowerCase().replace(/\s+/g, "-"))}
              />
              {issue ? <FieldError id={`${id}-help`}>{issue}</FieldError> : (
                <FieldDescription id={`${id}-help`}>
                  Use up to {MAX_NAME_LENGTH} lowercase letters, digits and hyphens. The boot lists patterns by this name.
                </FieldDescription>
              )}
            </Field>
            {children}
          </FieldGroup>
          <DialogFooter>
            <DialogClose asChild><Button size="toolbar" variant="outline">Cancel</Button></DialogClose>
            <Button size="toolbar" type="submit" disabled={Boolean(issue)}>{confirmLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface ConfirmDialogProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ title, children, confirmLabel, danger, onConfirm, onCancel }: ConfirmDialogProps) {
  const restore = useRestoreFocus();
  return (
    <AlertDialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <AlertDialogContent onCloseAutoFocus={restore}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild><div>{children}</div></AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="toolbar">Cancel</AlertDialogCancel>
          <AlertDialogAction
            size="toolbar"
            variant={danger ? "destructive" : "default"}
            onClick={(event) => {
              // The screen closes after the action finishes. Don't also run Cancel.
              event.preventDefault();
              onConfirm();
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
