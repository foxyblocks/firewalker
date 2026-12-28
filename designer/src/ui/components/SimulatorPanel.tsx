/**
 * The simulator owns playback, motion and output for the lifetime of one
 * recipe. The control tabs change which settings are visible while the
 * Simulation keeps drawing the same three canvases. AudioMonitor owns the
 * capture session and feeds levels directly to the engine.
 */
import { Activity, AudioLines, Footprints, Pause, Play, RotateCcw, Sun } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Badge } from "@/ui/components/primitives/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/primitives/tabs";
import { AudioMonitor, type AudioStatus } from "./AudioMonitor";
import { Button } from "@/ui/components/primitives/button";
import { Input } from "@/ui/components/primitives/input";
import { Kbd } from "@/ui/components/primitives/kbd";
import { NativeSelect, NativeSelectOption } from "@/ui/components/primitives/native-select";
import { Slider } from "@/ui/components/primitives/slider";
import { Segmented } from "@/ui/components/Segmented";
import { NumberSlider } from "./NumberSlider";
import { BOOT_BRIGHTNESS, brightnessPercent, channelSteps, overCap } from "../../engine/output";
import { STRIP_PRESETS } from "../../engine/strip";
import { Simulation, type Readout } from "../../sim/simulation";
import type { Recipe } from "../../recipe/types";

const STRIPS = Object.fromEntries(STRIP_PRESETS.map((preset) => [preset.key, preset]));
// The firmware's dead zone reads exactly 0 near level, so the slider snaps there too.
const TILT_SNAP = 0.04;
const BPM_MIN = 30;
const BPM_MAX = 240;
// Keep the last simulated brightness across recipes for this browser.
const BRIGHTNESS_KEY = "firewalker-designer:boot-brightness-v3";

// The brightness last used in this browser, so it carries from one pattern to the next.
function readStoredBrightness(): number {
  try {
    const stored = Number(localStorage.getItem(BRIGHTNESS_KEY));
    if (Number.isInteger(stored) && stored >= BOOT_BRIGHTNESS.min && stored <= BOOT_BRIGHTNESS.max) return stored;
  } catch {
    // Storage can be blocked. The setting still works until the page closes.
  }
  return BOOT_BRIGHTNESS.default;
}

function storeBrightness(brightness: number): void {
  try {
    localStorage.setItem(BRIGHTNESS_KEY, String(brightness));
  } catch {
    // Storage can be blocked or full, and this is only a convenience.
  }
}

export function SimulatorPanel({ recipe }: { recipe: Recipe }) {
  const topRef = useRef<HTMLCanvasElement>(null);
  const sideRef = useRef<HTMLCanvasElement>(null);
  const stripRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<Simulation | null>(null);
  const recipeRef = useRef(recipe);
  recipeRef.current = recipe;

  const [tilt, setTilt] = useState(0);
  const [strength, setStrength] = useState(0.7);
  const [walking, setWalking] = useState(false);
  const [beating, setBeating] = useState(false);
  const [bpm, setBpm] = useState(100);
  // What's typed in the BPM box, which can be part way to a number in range.
  const [bpmText, setBpmText] = useState("100");
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState("1");
  const [strip, setStrip] = useState(STRIP_PRESETS[0]!.key);
  const [brightness, setBrightness] = useState(readStoredBrightness);
  const [readout, setReadout] = useState<Readout>({ tilt: 0, lastStomp: null, stomps: 0, timeMs: 0 });
  const [audioStatus, setAudioStatus] = useState<AudioStatus>("Off");
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    const sim = new Simulation(recipeRef.current, STRIPS[strip]!.layout);
    simRef.current = sim;
    sim.start({ top: topRef.current!, side: sideRef.current!, strip: stripRef.current! }, setReadout);
    return () => sim.stop();
  }, []);

  useEffect(() => simRef.current?.setRecipe(recipe), [recipe]);
  useEffect(() => simRef.current?.setTilt(tilt), [tilt]);
  useEffect(() => simRef.current?.setWalking(walking), [walking]);
  useEffect(() => simRef.current?.setBeat(beating ? bpm : null, strength), [beating, bpm, strength]);
  useEffect(() => simRef.current?.setPaused(paused), [paused]);
  useEffect(() => simRef.current?.setSpeed(Number(speed)), [speed]);
  useEffect(() => simRef.current?.setLayout(recipeRef.current, STRIPS[strip]!.layout), [strip]);
  useEffect(() => simRef.current?.setBootBrightness(brightness), [brightness]);

  const stomp = useCallback(() => simRef.current?.stomp(strength), [strength]);
  const setAudioLevel = useCallback((level: number) => simRef.current?.setAudioLevel(level), []);

  // The button lights when a stomp lands, whatever started it.
  useEffect(() => {
    if (readout.stomps === 0) return;
    setFlash(true);
    const timer = window.setTimeout(() => setFlash(false), 120);
    return () => window.clearTimeout(timer);
  }, [readout.stomps]);

  // Keep Space available for activating buttons and editing controls.
  // Radix dialogs portal to the document, outside the simulator panel.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, select, button, [contenteditable], [role=dialog], [role=alertdialog], [role=slider]")) return;
      event.preventDefault();
      stomp();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stomp]);

  const shownTilt = walking ? readout.tilt : tilt;

  const level = `${brightnessPercent(brightness)}%`;
  const gait = walking ? "Walk" : beating ? "Beat" : null;

  return (
    <section className="simulator" aria-label="Simulator">
      <div className="sim-preview">
        <div className="sim-toolbar">
          <NativeSelect aria-label="Strip" value={strip} onChange={(event) => setStrip(event.target.value)}>
            {STRIP_PRESETS.map(({ key, label }) => (
              <NativeSelectOption key={key} value={key}>{label}</NativeSelectOption>
            ))}
          </NativeSelect>
          <div className="sim-transport">
            <Button size="toolbar" variant="outline" onClick={() => setPaused(!paused)}>
              {paused ? <Play data-icon="inline-start" /> : <Pause data-icon="inline-start" />}
              {paused ? "Play" : "Pause"}
            </Button>
            <Button size="toolbar" variant="outline" onClick={() => simRef.current?.reset()}>
              <RotateCcw data-icon="inline-start" /> Restart
            </Button>
          </div>
          <Segmented
            kind="choice"
            appearance="joined"
            size="dense"
            label="Speed"
            value={speed}
            options={[
              { value: "0.25", label: "¼×" },
              { value: "0.5", label: "½×" },
              { value: "1", label: "1×" },
            ]}
            onChange={setSpeed}
          />
        </div>

        <div className="views">
          <figure className="view view-side">
            <figcaption>Outer side</figcaption>
            <canvas ref={sideRef} aria-label="The boot from the outer side" />
          </figure>
          <figure className="view view-top">
            <figcaption>Top</figcaption>
            <canvas ref={topRef} aria-label="The boot from above" />
          </figure>
        </div>
        <figure className="view-strip">
          <canvas ref={stripRef} aria-label="The strip in index order" />
        </figure>
      </div>

      <Tabs defaultValue="motion" className="sim-controls">
        <TabsList variant="toolbar" aria-label="Simulator controls">
          <TabsTrigger value="motion">
            <Activity /> Motion
            {gait && <Badge variant="readout">{gait}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="brightness">
            <Sun /> Brightness <Badge variant="readout">{level}</Badge>
          </TabsTrigger>
          <TabsTrigger value="audio">
            <AudioLines /> Audio <Badge variant="readout">{audioStatus}</Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="motion">
          <div className="motion-sliders">
            <div className="motion-tilt">
              <div className="field-head">
                <span className="field-label">Tilt</span>
                <span className="readout">{describeTilt(shownTilt)}</span>
              </div>
              <Slider
                aria-label="Tilt"
                min={-1}
                max={1}
                step={0.01}
                value={[shownTilt]}
                style={{ "--tilt": `${(shownTilt + 1) * 50}%` } as CSSProperties}
                disabled={walking}
                onValueChange={([value]) => {
                  if (value !== undefined) setTilt(Math.abs(value) < TILT_SNAP ? 0 : value);
                }}
                onDoubleClick={() => setTilt(0)}
              />
              <div className="tilt-scale" aria-hidden="true">
                <span>Heel down</span><span>Flat</span><span>Toe down</span>
              </div>
            </div>
            <div className="motion-strength">
              <NumberSlider label="Stomp strength" showHeading value={strength} min={0} max={1} step={0.05} onChange={setStrength} />
              <span className="quiet small">
                {readout.lastStomp === null ? "No stomp yet" : `Last stomp ${readout.lastStomp.toFixed(2)}`}
              </span>
            </div>
          </div>

          <div className="motion-actions">
            <Button
              size="toolbar"
              variant={walking ? "selected" : "outline"}
              aria-pressed={walking}
              onClick={() => {
                setWalking(!walking);
                setBeating(false);
              }}
            >
              <Footprints data-icon="inline-start" /> Walk
            </Button>
            <Button
              size="toolbar"
              variant={beating ? "selected" : "outline"}
              aria-pressed={beating}
              title="Stomp on every beat at the selected strength"
              onClick={() => {
                setBeating(!beating);
                setWalking(false);
              }}
            >
              <Activity data-icon="inline-start" /> Beat
            </Button>
            <div className="beat">
              <Input
                density="number"
                type="number"
                aria-label="Beats per minute"
                min={BPM_MIN}
                max={BPM_MAX}
                step={1}
                value={bpmText}
                onChange={(event) => {
                  setBpmText(event.target.value);
                  const value = Number(event.target.value);
                  if (value >= BPM_MIN && value <= BPM_MAX) setBpm(Math.round(value));
                }}
                onBlur={() => setBpmText(String(bpm))}
              />
              <span className="quiet small">BPM</span>
            </div>
            <Button size="toolbar" className="stomp-button" data-hit={flash} aria-keyshortcuts="Space" onClick={stomp}>
              Stomp <Kbd aria-hidden="true">Space</Kbd>
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="brightness">
          <div className="sim-brightness">
            <div className="field-head">
              <span className="field-label">Boot brightness</span>
              <span className="readout">{level} · {channelSteps(brightness)} steps per color</span>
            </div>
            <NumberSlider
              label="Boot brightness"
              value={brightness}
              min={BOOT_BRIGHTNESS.min}
              max={BOOT_BRIGHTNESS.max}
              step={1}
              integer
              onChange={(value) => {
                setBrightness(value);
                storeBrightness(value);
              }}
            />
            <div className="field-head">
              <span className="field-label">Brightness cap</span>
              <span className="readout">
                {overCap(brightness) ? `Off · ${BOOT_BRIGHTNESS.max} max` : `On · ${BOOT_BRIGHTNESS.cap} max`}
              </span>
            </div>
          </div>
        </TabsContent>

        {/* Radix normally unmounts inactive panels. Keep the capture alive so
            an audio-bound layer still reacts while the user adjusts motion. */}
        <TabsContent value="audio" forceMount>
          <AudioMonitor onLevel={setAudioLevel} onStatus={setAudioStatus} />
        </TabsContent>
      </Tabs>
    </section>
  );
}

function describeTilt(tilt: number): string {
  if (tilt === 0) return "0.00 flat";
  return `${tilt > 0 ? "+" : ""}${tilt.toFixed(2)} ${tilt > 0 ? "toe down" : "heel down"}`;
}
