// The simulator's Audio tab. Source selection is separate from Listen so
// browsing the dropdown never opens a permission prompt. Leaving the designer
// ends the capture, even if the browser is still waiting for a source. The stable
// onLevel callback feeds Simulation directly, so metering doesn't rerender the editor.

import { Button } from "@/ui/components/primitives/button";
import { FieldLabel } from "@/ui/components/primitives/field";
import { NativeSelect, NativeSelectOption } from "@/ui/components/primitives/native-select";
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";

import { SILENCE, startAudioCapture, type AudioSource } from "../../sim/audioCapture";

/** Storybook supplies simulated levels without opening the microphone or share picker. */
export const AudioCaptureContext = createContext(startAudioCapture);

const statusLabels = { off: "Off", connecting: "Connecting", live: "Live" } as const;
type Status = keyof typeof statusLabels;
export type AudioStatus = typeof statusLabels[Status];

export function AudioMonitor({ onLevel, onStatus }: {
  onLevel: (level: number) => void;
  onStatus?: (status: AudioStatus) => void;
}) {
  const startCapture = useContext(AudioCaptureContext);
  const sourceId = useId();
  const [source, setSource] = useState<AudioSource>("microphone");
  const [status, setStatus] = useState<Status>("off");
  const [reading, setReading] = useState(SILENCE);
  const [message, setMessage] = useState("");
  const capture = useRef<ReturnType<typeof startAudioCapture> | null>(null);

  // The tab label only needs lifecycle changes, not every spectrum sample.
  useEffect(() => onStatus?.(statusLabels[status]), [status, onStatus]);
  useEffect(() => () => {
    capture.current?.stop();
    capture.current = null;
    onLevel(0);
  }, [onLevel]);
  useEffect(() => {
    if (status !== "live") return;
    const timer = window.setInterval(() => {
      if (!capture.current) return;
      const next = capture.current.read();
      setReading(next);
      onLevel(next.level);
    }, 50);
    return () => window.clearInterval(timer);
  }, [status, onLevel]);

  function stop() {
    capture.current?.stop();
    capture.current = null;
    setStatus("off");
    setReading(SILENCE);
    onLevel(0);
    setMessage("");
  }

  async function listen() {
    setStatus("connecting");
    setMessage(source === "computer" ? "Choose a tab or screen and enable Share audio." : "");
    let session: ReturnType<typeof startAudioCapture> | undefined;
    try {
      session = startCapture(source, () => {
        if (capture.current !== session) return;
        stop();
        setMessage("Audio sharing ended.");
      });
      capture.current = session;
      await session.ready;
      if (capture.current !== session) return;
      setStatus("live");
      setMessage("");
    } catch (error) {
      if (session && capture.current !== session) return;
      stop();
      setMessage(error instanceof Error ? error.message : "Couldn't start audio capture.");
    }
  }

  const percent = Math.round(reading.level * 100);

  return (
    <div
      className="audio-monitor"
      onKeyDown={(event) => {
        // Keep Space on a focused audio control from also stomping the boot.
        if (event.code === "Space") event.stopPropagation();
      }}
    >
      <div className="audio-monitor-controls">
        <FieldLabel htmlFor={sourceId}>Audio source</FieldLabel>
        <NativeSelect
          id={sourceId}
          value={source}
          onChange={(event) => {
            stop();
            setSource(event.target.value === "computer" ? "computer" : "microphone");
          }}
        >
          <NativeSelectOption value="microphone">Microphone</NativeSelectOption>
          <NativeSelectOption value="computer">Computer audio</NativeSelectOption>
        </NativeSelect>
        <Button
          size="toolbar"
          variant={status === "live" ? "selected" : "outline"}
          onClick={status === "off" ? () => void listen() : stop}
        >
          {status === "off" ? "Listen" : "Stop"}
        </Button>
      </div>
      <div className="audio-monitor-signal" data-status={status}>
        <span className="field-label">Input level</span>
        <span className="audio-monitor-status" role="status">{statusLabels[status]}</span>
        <div
          className="audio-monitor-spectrum"
          role="meter"
          aria-label="Audio input level"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          {reading.bands.map((value, index) => (
            <span key={index} aria-hidden="true">
              <i style={{ transform: `scaleY(${value})` }} />
            </span>
          ))}
        </div>
        <span className="readout" aria-hidden="true">{percent}%</span>
      </div>
      <p className="audio-monitor-message" role="status">
        {message || (status === "connecting" ? "Waiting for audio access…" : status === "live"
          ? "Listening continues across tabs. Stop or leave the editor to end capture."
          : "Set a layer knob to Follows → Audio level, then click Listen to drive it with sound.")}
      </p>
    </div>
  );
}
