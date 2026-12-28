/**
 * Preview sends use the phone's labeled pretend boots and the same command
 * queue as Remote. A live session pins device IDs, so relabeling
 * a boot stops the session. Leaving the editor ends it.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Radio } from "lucide-react";
import { Button } from "@/ui/components/primitives/button";
import { Segmented } from "@/ui/components/Segmented";
import type { Side, Target } from "../../core/boots";
import type { PatternSync } from "../../core/patternSync";
import { patternDisplay } from "../../core/patternNames";
import type { SharedBootConnections } from "../bootConnections";
import { compileRecipe, MAX_COMPILED_BYTES } from "../../../../designer/src/recipe/compile";
import type { Recipe } from "../../../../designer/src/recipe/types";

interface Destination {
  side: Side;
  id: string;
  name: string;
}

/** Track the last successfully sent draft. A recipe edit invalidates the
 * success message and schedules another upload only during a live session. */
export function useDemoBoot(connections: SharedBootConnections, sync: PatternSync, recipe: Recipe, upload: string) {
  const { store } = connections;
  useSyncExternalStore(connections.subscribe, connections.getSnapshot);
  const [live, setLive] = useState<Destination[]>([]);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<Recipe>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const sendingNow = useRef(false);

  const available = store.sides().flatMap((side) => {
    const known = store.known(side);
    if (!known || store.client(side)?.getState().link !== "online") return [];
    return [{ side, id: known.deviceId, name: store.displayName(side) }];
  });

  // Pause catalog transfers only on the boots being edited. The upload
  // already in the queue may finish, but a tab change cancels queued edits.
  useEffect(() => {
    for (const item of live) sync.pause(item.side);
    return () => {
      for (const item of live) sync.resume(item.side);
    };
  }, [live, sync]);

  const disconnected = live.some((item) => !available.some((online) => online.id === item.id && online.side === item.side));
  useEffect(() => {
    if (disconnected) {
      setLive([]);
      setError("A selected boot disconnected. Live edits stopped.");
    }
  }, [disconnected]);

  async function send(targets: Destination[], draft: Recipe) {
    if (sendingNow.current || !targets.length || !store.transport.simulated) return;
    sendingNow.current = true;
    setSending(true);
    setError("");
    setMessage("");
    try {
      const reports = await Promise.all(
        targets.map(async (item) => {
          const before = connections.getSnapshot().boots.find((boot) => boot.deviceId === item.id);
          if (!before || before.paused || before.sending) return item.name + " is unavailable.";
          await connections.send(item.id, { ...draft, name: upload });
          const after = connections.getSnapshot().boots.find((boot) => boot.deviceId === item.id);
          if (!after || after.failed || after.paused) return item.name + " · " + (after?.activity || "Disconnected");
          return null;
        })
      );
      const problems = reports.filter(Boolean);
      if (problems.length) throw new Error(problems.join(" "));
      setSent(draft);
      setMessage("Sent " + patternDisplay(upload).name + " to " + targets.map((t) => t.name).join(" and ") + ".");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Send failed.");
      setLive([]);
    } finally {
      sendingNow.current = false;
      setSending(false);
    }
  }

  // Coalesce slider edits and always send the latest completed draft once
  // the previous exchange finishes. Changing a preview input sends nothing.
  useEffect(() => {
    if (!live.length || disconnected || sending || sent === recipe) return;
    const timer = window.setTimeout(() => void send(live, recipe), 300);
    return () => window.clearTimeout(timer);
  }, [live, disconnected, sending, sent, recipe]);

  function start(targets: Destination[], continuous: boolean) {
    setSent(undefined);
    setMessage("");
    setError("");
    if (continuous) setLive(targets);
    else void send(targets, recipe);
  }

  return {
    live,
    stop: () => setLive([]),
    sending,
    error,
    message: sent === recipe ? message : "",
    available,
    start,
    defaultTarget: store.target,
    upload,
  };
}

export type Output = ReturnType<typeof useDemoBoot>;

export function LiveStatus({ boot }: { boot: Output }) {
  if (boot.error) return <p role="alert">{boot.error}</p>;
  if (!boot.live.length) return null;
  return (
    <div className="mp-live-status">
      <Radio size={18} />
      <div>
        <strong>Live · {boot.live.map((item) => item.name).join(" + ")}</strong>
        <span role="status">{boot.sending ? "Sending…" : boot.message ? "Up to date" : "Changes pending"}</span>
      </div>
      <Button variant="outline" size="toolbar" onClick={boot.stop}>
        Stop
      </Button>
    </div>
  );
}

export function SendOptions({
  recipe,
  boot,
  close,
  continuous,
}: {
  recipe: Recipe;
  boot: Output;
  close: () => void;
  continuous: boolean;
}) {
  const [target, choose] = useState<Target>(boot.defaultTarget);
  const result = compileRecipe({ ...recipe, name: boot.upload });
  const selected = boot.available.filter((item) => target === "both" || target === item.side);
  const validTarget = selected.length === (target === "both" ? 2 : 1);
  const disabled = !result.ok || boot.sending || !validTarget;
  return (
    <div className="mp-send">
      <Segmented
        kind="choice"
        label="Send to"
        value={target}
        onChange={choose}
        disabled={boot.sending}
        options={[
          { value: "both", label: "Both", disabled: boot.available.length < 2 },
          ...boot.available.map((item) => ({ value: item.side, label: item.name })),
        ]}
      />
      {!validTarget && <p>Choose a connected boot or connect one in Boots.</p>}
      <p>
        Remote will show <strong>{patternDisplay(boot.upload).name}</strong> as a separate pattern.
      </p>
      <p>
        {continuous
          ? "Each edit updates the selected boots. Ending Live or leaving this pattern stops updates."
          : "Send this version once. You’ll stay in Simulation."}
      </p>
      {!result.ok && <p role="alert">{result.errors[0]}</p>}
      {result.ok && (
        <p>
          {result.size} / {MAX_COMPILED_BYTES} bytes
        </p>
      )}
      {boot.error && <p role="alert">{boot.error}</p>}
      <Button
        disabled={disabled}
        onClick={() => {
          boot.start(selected, continuous);
          if (continuous) close();
        }}
      >
        {boot.sending ? "Sending…" : continuous ? "Start live edits" : "Send once"}
      </Button>
      {!continuous && boot.message && <p role="status">{boot.message}</p>}
    </div>
  );
}
