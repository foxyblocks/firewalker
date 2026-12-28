/**
 * Audio has two independent jobs here. The preview source feeds a 0–1
 * level into Simulation, never a recipe upload. Audio bindings are saved
 * in the draft and use the boot's own level when that pattern is sent.
 */
import { useContext, useEffect, useRef, useState } from "react";
import { AudioLines, ChevronRight, Mic, Square } from "lucide-react";
import { Button } from "@/ui/components/primitives/button";
import { Segmented } from "@/ui/components/Segmented";
import { Switch } from "@/ui/components/primitives/switch";
import { fieldsFor, getField, SOURCE_LABELS, type KnobField } from "../../../../designer/src/recipe/spec";
import { isBinding, type Binding, type Knob, type Layer } from "../../../../designer/src/recipe/types";
import { AudioCaptureContext } from "../../../../designer/src/ui/components/AudioMonitor";
import type { Simulation } from "../../../../designer/src/sim/simulation";
import { TickSlider } from "./TickSlider";

type Source = "off" | "manual" | "pulse" | "mic";
type Capture = ReturnType<React.ContextType<typeof AudioCaptureContext>>;

/** Keep the sound source alive across layer changes, but release any tracks
 * when leaving the editor, hiding the page or switching to live boots. */
export function usePreviewAudio(sim: Simulation, simulating: boolean) {
  const startAudioCapture = useContext(AudioCaptureContext);
  const [source, setSource] = useState<Source>("off");
  const [manual, setManual] = useState(0.65);
  const [level, setLevel] = useState(0);
  const [mic, setMic] = useState<"idle" | "waiting" | "listening">("idle");
  const [error, setError] = useState("");
  const capture = useRef<Capture | null>(null);

  function stopMic() {
    capture.current?.stop();
    capture.current = null;
    setMic("idle");
  }

  function choose(next: Source) {
    stopMic();
    setError("");
    setSource(next);
  }

  // Only this explicit button action can request the microphone. No audio
  // is recorded, played back or sent to the boot.
  async function listen() {
    setError("");
    setMic("waiting");
    let active: Capture | undefined;
    try {
      active = startAudioCapture("microphone", () => {
        if (capture.current === active) stopMic();
      });
      capture.current = active;
      await active.ready;
      if (active === capture.current) setMic("listening");
    } catch (reason) {
      if (active && capture.current !== active) return;
      stopMic();
      setError(reason instanceof Error ? reason.message : "Microphone unavailable.");
    }
  }

  useEffect(() => {
    if (!simulating) choose("off");
    const hidden = () => {
      if (document.hidden) stopMic();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      capture.current?.stop();
      capture.current = null;
      sim.setAudioLevel(0);
    };
  }, [sim, simulating]);

  useEffect(() => {
    const apply = (value: number) => {
      sim.setAudioLevel(value);
      setLevel(value);
    };
    if (!simulating || source === "off" || (source === "mic" && mic !== "listening")) return apply(0);
    if (source === "manual") return apply(manual);
    const timer = window.setInterval(() => {
      // A one-second pulse makes both ends of the mapping easy to see.
      if (source === "pulse") apply((1 - Math.cos((performance.now() * Math.PI) / 500)) / 2);
      else apply(capture.current?.read().level ?? 0);
    }, 50);
    return () => window.clearInterval(timer);
  }, [sim, simulating, source, manual, mic]);

  const label =
    source === "off"
      ? "Off"
      : source === "mic"
      ? mic === "listening"
        ? "Mic"
        : "Off"
      : source === "pulse"
      ? "Pulse"
      : Math.round(manual * 100) + "%";
  return { source, choose, manual, setManual, mic, listen, stopMic, error, level, label };
}

type Audio = ReturnType<typeof usePreviewAudio>;

function knobs(layer: Layer) {
  return fieldsFor(layer.type).filter(
    (field): field is KnobField =>
      field.kind === "knob" && (!field.shownWhen || getField(layer, field.shownWhen.key) === field.shownWhen.value)
  );
}

export function AudioLink({ layer, onClick }: { layer: Layer; onClick: () => void }) {
  const linked = knobs(layer).filter((f) => {
    const knob = getField(layer, f.key) as Knob;
    return isBinding(knob) && knob.source === "audioLevel";
  });
  return (
    <button className="mp-audio-link" data-linked={linked.length > 0} onClick={onClick}>
      <AudioLines size={16} />
      Audio response
      <span>{linked.length > 1 ? linked.length + " settings" : linked[0]?.label ?? "None"}</span>
      <ChevronRight size={15} />
    </button>
  );
}

function Meter({ level }: { level: number }) {
  const percent = Math.round(level * 100);
  return (
    <div
      className="mp-meter"
      role="meter"
      aria-label="Audio input level"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      {Array.from({ length: 24 }, (_, i) => (
        <i key={i} data-lit={i < Math.round(level * 24)} />
      ))}
      <strong>{percent}%</strong>
    </div>
  );
}

function InputPanel({ audio }: { audio: Audio }) {
  return (
    <div className="mp-audio-input">
      <div className="mp-line">
        <span>Preview input</span>
        <Meter level={audio.level} />
      </div>
      <Segmented
        label="Preview audio source"
        kind="choice"
        size="dense"
        appearance="joined"
        value={audio.source}
        onChange={audio.choose}
        options={[
          { value: "off", label: "Off" },
          { value: "manual", label: "Level" },
          { value: "pulse", label: "Pulse" },
          { value: "mic", label: "Mic" },
        ]}
      />
      {audio.source === "manual" && (
        <TickSlider label="Audio level" value={audio.manual} min={0} max={1} step={0.01} onChange={audio.setManual} />
      )}
      {audio.source === "pulse" && <small>Simulates a beat each second. No microphone needed.</small>}
      {audio.source === "off" && <small>Preview is silent. Try Level or Pulse to test a response.</small>}
      {audio.source === "mic" && (
        <>
          <Button size="toolbar" variant="outline" onClick={audio.mic === "idle" ? audio.listen : audio.stopMic}>
            {audio.mic === "idle" ? (
              <>
                <Mic data-icon="inline-start" />
                Start microphone
              </>
            ) : (
              <>
                <Square data-icon="inline-start" />
                Stop microphone
              </>
            )}
          </Button>
          <small>Uses this device’s microphone for local preview only.</small>
          {audio.error && <p role="alert">{audio.error}</p>}
        </>
      )}
    </div>
  );
}

/** Remember the input a binding replaced so switching it off restores,
 * for example, Comet's original tilt-driven speed. Binding objects survive
 * reorders and undo. The map keeps this metadata out of compiled recipes. */
const previous = new WeakMap<Binding, Knob>();

export function reviseBinding(binding: Binding, patch: Partial<Binding>): Binding {
  const next = { ...binding, ...patch };
  const prior = previous.get(binding);
  if (prior !== undefined) previous.set(next, prior);
  return next;
}

export function AudioControls({
  audio,
  layer,
  update,
  simulating,
}: {
  audio: Audio;
  layer: Layer;
  update: (field: KnobField, value: Knob, action?: string) => void;
  simulating: boolean;
}) {
  return (
    <div className="mp-audio">
      {simulating ? (
        <InputPanel audio={audio} />
      ) : (
        <p>Live patterns use each boot’s microphone. The simulated boots test transfers only.</p>
      )}
      <div className="mp-line">
        <strong>Audio response</strong>
        <small>{layer.enabled ? "Layer on" : "Layer hidden"}</small>
      </div>
      {knobs(layer).map((field) => {
        const value = getField(layer, field.key) as Knob;
        const linked = isBinding(value) && value.source === "audioLevel" ? value : undefined;
        const prior = isBinding(value) ? SOURCE_LABELS[value.source] : "Fixed";
        // The engine samples these fields when the stomp creates a trail
        // or flash. Opacity still tracks the level on every frame.
        const onStomp = (layer.type === "trail" && field.key === "speed") ||
          ((layer.type === "trail" || layer.type === "flash") && field.key === "brightness");
        const show = (n: number) =>
          field.key === "brightness" || field.key === "opacity"
            ? Math.round(n * 100) + "%"
            : Number(n.toFixed(2)) + (field.unit ? " " + field.unit : "");
        return (
          <section key={field.key} className="mp-audio-field">
            <div className="mp-line">
              <label htmlFor={"audio-" + field.key}>{field.label}</label>
              <small>{linked ? "Audio level" : prior}</small>
              <Switch
                id={"audio-" + field.key}
                size="sm"
                checked={Boolean(linked)}
                onCheckedChange={() => {
                  if (linked) return update(field, previous.get(linked) ?? linked.max);
                  const max = isBinding(value) ? value.max : value;
                  const min = Math.max(0, field.min);
                  const next: Binding = { source: "audioLevel", min, max: max === min ? field.max : max };
                  previous.set(next, value);
                  update(field, next);
                }}
              />
            </div>
            {linked && (
              <>
                {(["min", "max"] as const).map((key) => {
                  const label = key === "min" ? "Quiet" : "Loud";
                  return (
                    <div className="mp-range" key={key}>
                      <small>{label}</small>
                      <TickSlider
                        label={field.label + " " + label}
                        value={linked[key]}
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        onChange={(next) => update(field, reviseBinding(linked, { [key]: next }), key)}
                      />
                      <b>{show(linked[key])}</b>
                    </div>
                  );
                })}
                {simulating && <small>{onStomp ? "At next stomp" : "At this level"} · {show(linked.min + audio.level * (linked.max - linked.min))}</small>}
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
