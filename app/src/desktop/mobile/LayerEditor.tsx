/**
 * The mobile editor keeps motion, audio and stomp beside the boot so the
 * selected layer can stay open below it. PhonePreview owns drafts across
 * navigation. This component mounts the simulator and live uploads only
 * while that recipe is open. All numeric controls share the tick slider.
 * Layer indices follow recipe order even though the stack renders in reverse.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "cn";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Footprints,
  Orbit,
  AudioLines,
  Maximize2,
  Pause,
  Play,
  Plus,
  Redo2,
  Send,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  Waves,
  Zap,
} from "lucide-react";
import { Button } from "@/ui/components/primitives/button";
import { Input } from "@/ui/components/primitives/input";
import { RadioGroup, RadioGroupItem } from "@/ui/components/primitives/radio-group";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/ui/components/primitives/alert-dialog";
import { TickSlider } from "./TickSlider";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/components/primitives/dialog";
import { Simulation } from "../../../../designer/src/sim/simulation";
import { DEFAULT_STRIP } from "../../../../designer/src/engine/strip";
import {
  PALETTE_PRESETS,
  LAYER_SPECS,
  LAYER_TYPES,
  newLayer,
  fieldsFor,
  getField,
  SOURCE_LABELS,
  type NumberField,
  type KnobField,
} from "../../../../designer/src/recipe/spec";
import {
  isBinding,
  MAX_LAYERS,
  requiredRecipeVersion,
  type LayerType,
  type Layer,
  type Recipe,
  type Knob,
} from "../../../../designer/src/recipe/types";
import { NativeSelect, NativeSelectOption } from "@/ui/components/primitives/native-select";
import type { SharedBootConnections } from "../bootConnections";
import type { PatternSync } from "../../core/patternSync";
import { patternDisplay } from "../../core/patternNames";
import { LiveStatus, SendOptions, useDemoBoot } from "./DemoBoot";
import { ModeTabs } from "./ModePicker";
import { AudioControls, AudioLink, reviseBinding, usePreviewAudio } from "./AudioControls";

type Direction = -1 | 1;
type Panel = "palette" | "preview" | "send" | "live" | "audio" | "add" | null;
type NumericField = KnobField | NumberField;

interface DraftState {
  recipe: Recipe;
  selected: number;
}

export interface PatternDraft {
  name: string;
  upload: string;
  original: Recipe;
  state: DraftState;
  past: DraftState[];
  future: DraftState[];
  lastAction: string;
  lastTime: number;
}

interface EditorProps {
  doc: PatternDraft;
  update: (next: PatternDraft) => void;
  back: () => void;
  connections: SharedBootConnections;
  sync: PatternSync;
}

function colorStops(layer: Layer) {
  return "palette" in layer ? layer.palette : [];
}

function typeIcon(type: LayerType) {
  return { chase: Orbit, flash: Zap, sparkle: Sparkles, pool: Waves, band: AudioLines, trail: Activity, fill: Sun }[type];
}

/** Keep a bound knob attached to its source while editing its upper endpoint. */
function setting(layer: Layer, field: NumericField) {
  const raw = getField(layer, field.key) as Knob;
  const binding = isBinding(raw) ? raw : undefined;
  const value = binding?.max ?? Number(raw);
  const percent = field.key === "brightness" || field.key === "opacity";
  const unit = percent ? "%" : field.unit ?? "";
  const name = field.key === "count" ? "Count" : field.label;
  const label = binding ? "Max " + name.toLowerCase() : name;
  const shown = percent ? Number((value * 100).toFixed(2)) : value;
  return { ...field, unit, value, shown, label, binding, percent };
}

/**
 * Keep reversible recipe changes in the parent draft. Sensor input, playback
 * and the live target are temporary and reset on leaving the editor.
 */
function useDraft({ doc, update, back, connections, sync }: EditorProps) {
  const { recipe, selected } = doc.state;
  const layer = recipe.layers[selected]!;
  const boot = useDemoBoot(connections, sync, recipe, doc.upload);
  const preview = !boot.live.length;
  const [panel, open] = useState<Panel>(null);
  const [removing, setRemoving] = useState<number>();
  const stack = useRef<HTMLDivElement>(null);
  const [view, changeView] = useState<"side" | "top" | "strip">("top");
  const [paused, pause] = useState(false);
  const [tilt, lean] = useState(0);
  const [walking, walk] = useState(false);
  const [strength, setStrength] = useState(0.7);
  const [sim] = useState(() => new Simulation(recipe, DEFAULT_STRIP));
  const audio = usePreviewAudio(sim, preview);
  useEffect(() => {
    sim.setRecipe(recipe);
  }, [recipe, sim]);
  useEffect(() => sim.setTilt(tilt), [sim, tilt]);
  useEffect(() => sim.setWalking(walking), [sim, walking]);
  useEffect(() => sim.setPaused(paused), [sim, paused]);

  function select(index: number) {
    update({ ...doc, state: { recipe, selected: index }, lastAction: "" });
  }

  // A drag is one undo step. Store the selection with the recipe so undoing
  // a move also restores the correct inspector, even with duplicate labels.
  function commit(layers: Layer[], action = "", index = selected) {
    const now = performance.now();
    const merge = action && action === doc.lastAction && now - doc.lastTime <= 500;
    update({
      ...doc,
      past: merge ? doc.past : [...doc.past, doc.state].slice(-100),
      future: [],
      lastAction: action,
      lastTime: now,
      state: { recipe: { ...recipe, layers, version: requiredRecipeVersion(layers) }, selected: index },
    });
  }

  function replace(target: Layer, patch: object, action?: string) {
    commit(
      recipe.layers.map((item) => (item === target ? { ...item, ...patch } : item)),
      action
    );
  }

  function adjust(field: NumericField, value: number) {
    const { binding } = setting(layer, field);
    replace(layer, { [field.key]: binding ? reviseBinding(binding, { max: value }) : value }, selected + field.key);
  }

  // Recipe order starts at the bottom. Append to put a new layer at the
  // top of the list and show its controls immediately, even on a short phone.
  function add(type: LayerType) {
    if (recipe.layers.length >= MAX_LAYERS) return;
    commit([...recipe.layers, newLayer(type)], "", recipe.layers.length);
    open(null);
    stack.current?.scrollTo(0, 0);
    stack.current?.parentElement?.scrollTo(0, 0);
  }

  function remove(index: number) {
    if (recipe.layers.length === 1) return;
    const layers = recipe.layers.filter((_, i) => i !== index);
    const next = index === selected ? Math.min(index, layers.length - 1) : layers.indexOf(layer);
    commit(layers, "", next);
    setRemoving(undefined);
  }

  function reorder(target: Layer, by: Direction) {
    const next = [...recipe.layers];
    const index = next.indexOf(target);
    next.splice(index, 1);
    next.splice(index + by, 0, target);
    commit(next, "", next.indexOf(layer));
  }

  function travel(undo: boolean) {
    const state = (undo ? doc.past : doc.future).at(-1);
    if (!state) return;
    update({
      ...doc,
      state,
      lastAction: "",
      past: undo ? doc.past.slice(0, -1) : [...doc.past, doc.state],
      future: undo ? [...doc.future, doc.state] : doc.future.slice(0, -1),
    });
  }

  return {
    recipe,
    back,
    selected,
    select,
    layer,
    adjust,
    replace,
    reorder,
    travel,
    canUndo: !!doc.past.length,
    canRedo: !!doc.future.length,
    audio,
    stack,
    add,
    removing,
    setRemoving,
    remove,
    panel,
    open,
    preview,
    boot,
    view,
    changeView,
    paused,
    pause,
    tilt,
    lean,
    walking,
    walk,
    strength,
    setStrength,
    sim,
    stomp: () => sim.stomp(strength),
  };
}

type Draft = ReturnType<typeof useDraft>;
type WithDraft = { d: Draft };

function Tool({
  label,
  onClick,
  children,
  disabled,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <Button size="icon" variant="ghost" disabled={disabled} aria-label={label} title={label} onClick={onClick}>
      {children}
    </Button>
  );
}

function Header({ d }: WithDraft) {
  const name = patternDisplay(d.recipe.name).name;
  return (
    <header className="mp-header">
      <Tool label="Back to patterns" onClick={d.back}>
        <ChevronLeft />
      </Tool>
      <h2 title={name} data-long={name.length > 9}>
        {name}
      </h2>
      <Tool label="Undo" disabled={!d.canUndo} onClick={() => d.travel(true)}>
        <Undo2 />
      </Tool>
      <Tool label="Redo" disabled={!d.canRedo} onClick={() => d.travel(false)}>
        <Redo2 />
      </Tool>
      {d.preview && (
        <Button variant="outline" size="toolbar" disabled={d.boot.sending} onClick={() => d.open("send")}>
          <Send data-icon="inline-start" />
          Send once
        </Button>
      )}
    </header>
  );
}

/** Only one preview drives the frame loop at once, even when a sheet is open. */
function LiveBoot({ d, expanded = false }: WithDraft & { expanded?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const visible = expanded || (d.panel !== "preview" && d.panel !== "audio");
  const { sim } = d;
  useEffect(() => {
    if (!visible) return;
    const canvases = root.current!.querySelectorAll("canvas");
    sim.start({ side: canvases[0]!, top: canvases[1]!, strip: canvases[2]! }, () => undefined);
    return () => sim.stop();
  }, [sim, visible]);

  return (
    <div className="mp-boot" data-view={d.view} ref={root}>
      <canvas aria-label="Outer side of boot" />
      <canvas aria-label="Sole seen from above" />
      <canvas aria-label="Live LED strip" />
    </div>
  );
}

function PauseButton({ d }: WithDraft) {
  return (
    <Tool label={d.paused ? "Play" : "Pause"} onClick={() => d.pause(!d.paused)}>
      {d.paused ? <Play /> : <Pause />}
    </Tool>
  );
}

function Stomp({ d }: WithDraft) {
  return (
    <Button size="sm" variant="outline" onClick={d.stomp}>
      <Activity data-icon="inline-start" /> Stomp
    </Button>
  );
}

function BootCard({ d }: WithDraft) {
  return (
    <section className="mp-stage">
      <div className="mp-bar">
        <span className="mp-live">{d.paused ? "Paused" : "Preview"}</span>
        <ViewChoice d={d} />
        <PauseButton d={d} />
      </div>
      <LiveBoot d={d} expanded />
    </section>
  );
}

function TestControls({ d }: WithDraft) {
  return (
    <div>
      <div className="mp-line">
        <span>Tilt</span>
        <b>
          {d.walking
            ? "Walking"
            : d.tilt === 0
            ? "Flat"
            : Math.abs(d.tilt).toFixed(2) + (d.tilt > 0 ? " toe down" : " heel down")}
        </b>
      </div>
      <TickSlider
        label="Tilt"
        value={d.tilt}
        min={-1}
        max={1}
        step={0.05}
        disabled={d.walking}
        onChange={d.lean}
        reset={() => d.lean(0)}
      />
      <div className="mp-scale">
        <span>Heel down</span>
        <span>Flat</span>
        <span>Toe down</span>
      </div>
      <div className="mp-line">
        <span>Stomp strength</span>
        <b>{d.strength.toFixed(2)}</b>
      </div>
      <TickSlider label="Stomp strength" value={d.strength} min={0} max={1} step={0.05} onChange={d.setStrength} />
      <div className="mp-line mp-actions">
        <Button size="sm" variant={d.walking ? "selected" : "outline"} onClick={() => d.walk(!d.walking)}>
          <Footprints data-icon="inline-start" />
          Walk
        </Button>
        <Stomp d={d} />
      </div>
    </div>
  );
}

function Colors({ layer }: { layer: Layer }) {
  return (
    <span className="mp-swatches">
      {colorStops(layer).map((color, i) => (
        <i key={i} style={{ background: color }} />
      ))}
    </span>
  );
}

function PaletteButton({ d }: WithDraft) {
  return (
    <button className="mp-line mp-color-row" onClick={() => d.open("palette")}>
      <span>Palette</span>
      <Colors layer={d.layer} />
      <ChevronRight size={16} />
    </button>
  );
}

function Amount({ d, field }: WithDraft & { field: NumericField }) {
  const s = setting(d.layer, field);
  const [typed, setTyped] = useState<string | null>(null);
  const editing = typed !== null;

  // Accept partial numbers while typing. Confirm with Enter or blur. Keep
  // the previous value if the field is cleared or the user presses Escape.
  function commitValue() {
    setTyped(null);
    if (!typed?.trim() || !Number.isFinite(Number(typed))) return;
    const raw = Number(typed) / (s.percent ? 100 : 1);
    const rounded = s.min + Math.round((raw - s.min) / s.step) * s.step;
    const value = Number(Math.max(s.min, Math.min(s.max, rounded)).toFixed(4));
    if (value !== s.value) d.adjust(field, value);
  }

  return (
    <div className="mp-amount">
      <span>
        {s.label}
        {s.binding && <small>{SOURCE_LABELS[s.binding.source]}</small>}
      </span>
      <TickSlider
        label={s.label}
        value={s.value}
        min={s.min}
        max={s.max}
        step={s.step}
        onChange={(v) => d.adjust(field, v)}
      />
      <label className="mp-value">
        <Input
          aria-label={s.label + " value"}
          density="readout"
          inputMode="decimal"
          value={typed ?? s.shown}
          onChange={(event) => setTyped(event.target.value)}
          onFocus={(event) => event.target.select()}
          onBlur={commitValue}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape") setTyped(null);
          }}
        />
        {!editing && s.unit && <em>{s.unit}</em>}
      </label>
    </div>
  );
}

/** Render the recipe's own fields, including types without a palette.
 * Keep the numeric controls together before the less frequently used choices. */
function Fields({ d }: WithDraft) {
  const fields = fieldsFor(d.layer.type).filter(
    (f) => !f.shownWhen || getField(d.layer, f.shownWhen.key) === f.shownWhen.value
  );
  return (
    <div className="mp-fields">
      {"palette" in d.layer && <PaletteButton d={d} />}
      <AudioLink layer={d.layer} onClick={() => d.open("audio")} />
      {fields.map((f) =>
        (f.kind === "number" || f.kind === "knob") && f.key !== "opacity" ? <Amount key={f.key} d={d} field={f} /> : null
      )}
      <details className="mp-more">
        <summary>More layer settings</summary>
        {fields.map((f) => {
          if (f.kind === "knob" && f.key === "opacity") return <Amount key={f.key} d={d} field={f} />;
          if (f.kind !== "enum") return null;
          return (
            <div key={f.key} className="mp-line mp-enum">
              <span>{f.label}</span>
              <NativeSelect
                aria-label={f.label}
                value={String(getField(d.layer, f.key))}
                onChange={(event) => d.replace(d.layer, { [f.key]: event.target.value })}
              >
                {f.options.map((option) => (
                  <NativeSelectOption value={option.value} key={option.value}>
                    {option.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          );
        })}
      </details>
    </div>
  );
}

/** Display the top effect first. Use its original index for selection
 * and reordering so two layers with the same label stay independent. */
function LayerRows({ d }: WithDraft) {
  return (
    <div className="mp-stack">
      {[...d.recipe.layers].reverse().map((item, row) => {
        const Icon = typeIcon(item.type);
        const index = d.recipe.layers.length - 1 - row;
        const active = d.selected === index;
        const title = item.label || LAYER_SPECS[item.type].title;
        return (
          <section className={cn("mp-layer", active && "mp-current")} key={index}>
            <div className="mp-layer-head">
              <button className="mp-pick" aria-pressed={active} onClick={() => d.select(index)}>
                <i style={{ color: colorStops(item)[0] ?? "var(--primary)" }}>
                  <Icon size={19} />
                </i>
                <span>
                  <strong>{title}</strong>
                  <small>
                    {item.label ? LAYER_SPECS[item.type].title : "Layer " + (index + 1)} · {item.blend}
                  </small>
                </span>
              </button>
              <Tool
                label={item.enabled ? "Hide " + title : "Show " + title}
                onClick={() => d.replace(item, { enabled: !item.enabled })}
              >
                {item.enabled ? <Eye /> : <EyeOff />}
              </Tool>
              <Tool label={"Move " + title + " up"} disabled={!row} onClick={() => d.reorder(item, 1)}>
                <ArrowUp />
              </Tool>
              <Tool
                label={"Move " + title + " down"}
                disabled={row === d.recipe.layers.length - 1}
                onClick={() => d.reorder(item, -1)}
              >
                <ArrowDown />
              </Tool>
              <Tool label={"Remove " + title} disabled={d.recipe.layers.length === 1} onClick={() => d.setRemoving(index)}>
                <Trash2 />
              </Tool>
            </div>
            {active && <Fields d={d} />}
          </section>
        );
      })}
    </div>
  );
}

function ViewChoice({ d }: WithDraft) {
  return (
    <RadioGroup
      className="mp-choice"
      aria-label="Boot view"
      value={d.view}
      onValueChange={(next) => d.changeView(next === "strip" ? "strip" : next === "top" ? "top" : "side")}
    >
      {(["side", "top", "strip"] as const).map((view) => (
        <RadioGroupItem key={view} variant="joined" size="dense" value={view}>
          {view}
        </RadioGroupItem>
      ))}
    </RadioGroup>
  );
}

function SimulationActions({ d }: WithDraft) {
  return (
    <div className="mp-sim-actions">
      <Button size="toolbar" variant={d.walking || d.tilt !== 0 ? "selected" : "ghost"} onClick={() => d.open("preview")}>
        <SlidersHorizontal data-icon="inline-start" />
        {d.walking ? "Walking" : "Motion"}
      </Button>
      <Button size="toolbar" variant={d.audio.source === "off" ? "ghost" : "selected"} onClick={() => d.open("audio")}>
        <AudioLines data-icon="inline-start" />
        Audio <span>{d.audio.label}</span>
      </Button>
      <Button size="toolbar" onClick={d.stomp}>
        <Activity data-icon="inline-start" />
        Stomp
      </Button>
    </div>
  );
}

/** The preview and Motion both open the expanded view. Audio uses the
 * same simulation in its own sheet, keeping the selected angle and playback. */
function SideControls({ d }: WithDraft) {
  return (
    <section className="mp-sim" aria-label="Pattern output">
      <div className="mp-mode-row">
        <ModeTabs boot={d.boot} requestLive={() => d.open("live")} />
        {d.preview && (
          <>
            <NativeSelect
              aria-label="Boot view"
              value={d.view}
              onChange={(e) => d.changeView(e.target.value as Draft["view"])}
            >
              <NativeSelectOption value="side">Side</NativeSelectOption>
              <NativeSelectOption value="top">Top</NativeSelectOption>
              <NativeSelectOption value="strip">Strip</NativeSelectOption>
            </NativeSelect>
            <PauseButton d={d} />
          </>
        )}
      </div>
      {d.preview && (
        <div className="mp-split">
          <button type="button" className="mp-expand" aria-label="Expand boot preview" onClick={() => d.open("preview")}>
            <LiveBoot d={d} />
            <Maximize2 size={14} />
          </button>
          <SimulationActions d={d} />
        </div>
      )}
      <LiveStatus boot={d.boot} />
    </section>
  );
}

function LayerStack({ d }: WithDraft) {
  return (
    <div className="mp-editor-body">
      <SideControls d={d} />
      <div className="mp-stack-title">
        <h2>Layers</h2>
        <small>
          {d.recipe.layers.length} of {MAX_LAYERS}
        </small>
        <Button
          size="toolbar"
          variant="outline"
          disabled={d.recipe.layers.length >= MAX_LAYERS}
          onClick={() => d.open("add")}
        >
          <Plus data-icon="inline-start" />
          Add layer
        </Button>
      </div>
      <div className="mp-scroll" ref={d.stack}>
        <LayerRows d={d} />
      </div>
    </div>
  );
}

function LayerPicker({ d }: WithDraft) {
  return (
    <div className="mp-layer-picker">
      {LAYER_TYPES.map((type) => {
        const Icon = typeIcon(type);
        const { title, summary } = LAYER_SPECS[type];
        return (
          <Button key={type} size="row" variant="outline" onClick={() => d.add(type)}>
            <Icon data-icon="inline-start" />
            <span>
              <strong>{title}</strong>
              <small>{summary}</small>
            </span>
          </Button>
        );
      })}
    </div>
  );
}

function ConfirmRemoval({ d, index }: WithDraft & { index: number }) {
  const item = d.recipe.layers[index]!;
  return (
    <AlertDialog
      open
      onOpenChange={(show) => {
        if (!show) d.setRemoving(undefined);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {item.label || LAYER_SPECS[item.type].title}?</AlertDialogTitle>
          <AlertDialogDescription>
            Remove layer {index + 1} from this draft. You can undo this change.
            {d.preview ? "" : " Live edits will update the selected boots."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="toolbar">Cancel</AlertDialogCancel>
          <AlertDialogAction size="toolbar" variant="destructive" onClick={() => d.remove(index)}>
            Remove layer
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Dialogs share the selected layer and preview session. Destructive
 * changes use a separate confirmation with an explicit cancel action. */
function ExtraPanel({ d }: WithDraft) {
  const { panel } = d;
  if (d.removing !== undefined) return <ConfirmRemoval d={d} index={d.removing} />;
  if (!panel) return null;
  const title = d.layer.label || LAYER_SPECS[d.layer.type].title;
  const headings = {
    palette: ["Choose palette", "Change the colors of " + title + "."],
    add: ["Add layer", "Choose an effect to place on top of the stack."],
    audio: ["Audio · " + title, "Choose which settings follow the sound level."],
    live: ["Go live", "Choose which simulated boots receive your edits."],
    send: ["Send once", "Choose which simulated boots receive this copy."],
    preview: ["Boot preview", "Tilt, walk or stomp to test the combined pattern."],
  };
  const close = () => d.open(null);
  return (
    <Dialog
      open
      onOpenChange={(show) => {
        if (!show) close();
      }}
    >
      <DialogContent className="mp-dialog">
        <DialogHeader>
          <DialogTitle>{headings[panel][0]}</DialogTitle>
          <DialogDescription>{headings[panel][1]}</DialogDescription>
        </DialogHeader>
        {panel === "palette" && (
          <div className="mp-presets">
            {PALETTE_PRESETS.map((p) => (
              <button
                key={p.name}
                onClick={() => {
                  d.replace(d.layer, { palette: [...p.colors] });
                  close();
                }}
              >
                <span
                  style={{
                    background: p.colors.length === 1 ? p.colors[0] : "linear-gradient(90deg," + p.colors.join(",") + ")",
                  }}
                />
                {p.name}
              </button>
            ))}
          </div>
        )}
        {panel === "add" && <LayerPicker d={d} />}
        {panel === "preview" && (
          <>
            <BootCard d={d} />
            <TestControls d={d} />
          </>
        )}
        {panel === "audio" && (
          <>
            {d.preview && <BootCard d={d} />}
            <AudioControls
              audio={d.audio}
              layer={d.layer}
              simulating={d.preview}
              update={(field, value, action) =>
                d.replace(d.layer, { [field.key]: value }, action ? d.selected + field.key + action : "")
              }
            />
            <Button variant="outline" size="toolbar" onClick={close}>
              Done
            </Button>
          </>
        )}
        {(panel === "send" || panel === "live") && (
          <SendOptions recipe={d.recipe} boot={d.boot} close={close} continuous={panel === "live"} />
        )}
      </DialogContent>
    </Dialog>
  );
}

export function LayerEditor(props: EditorProps) {
  const draft = useDraft(props);
  return (
    <div className="mp-phone" aria-label="Mobile designer">
      <Header d={draft} />
      <LayerStack d={draft} />
      <ExtraPanel d={draft} />
    </div>
  );
}
