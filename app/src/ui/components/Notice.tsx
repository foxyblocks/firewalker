/** Shared announcement for boot messages, with an optional reconnect action. */
import type { ReactNode } from "react";
import { Alert, AlertAction, AlertDescription } from "./primitives/alert";

const variants = { info: "default", warn: "warning", bad: "destructive" } as const;

export function Notice({ tone = "info", children, action, role = tone === "bad" ? "alert" : "status" }: {
  tone?: keyof typeof variants;
  children: ReactNode;
  action?: ReactNode;
  role?: "alert" | "status";
}) {
  return (
    <Alert variant={variants[tone]} role={role}>
      <AlertDescription>{children}</AlertDescription>
      {action && <AlertAction>{action}</AlertAction>}
    </Alert>
  );
}
