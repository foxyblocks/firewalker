/**
 * A live sample of the tokens in base.css beside the remote controls that use
 * them. Storybook's theme toolbar also changes the portaled sheet. All state
 * here is local, so testing the controls never sends a command to a boot.
 */
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Button, Notice, PixelSlider, Segmented, Sheet, StompHistory, TextField, Toggle } from "./components";
import { Badge } from "./components/primitives/badge";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "./components/primitives/card";
import { FieldGroup } from "./components/primitives/field";

const samples = Array.from({ length: 76 }, (_, i) => {
  const stomp = i === 16 || i === 39 || i === 56;
  return { time: i * 200, peak: stomp ? 35 - i / 8 : 10 + Math.sin(i) + Math.cos(i * 0.3), stomp };
});

const colors = [
  "background", "card", "muted", "border", "muted-foreground", "foreground",
  "primary", "success", "warning", "destructive", "chart-4", "chart-5",
];

function ThemePreview() {
  const [target, setTarget] = useState("Both");
  const [level, setLevel] = useState(72);
  const [on, setOn] = useState(true);
  const [name, setName] = useState("Ember");
  const [preview, setPreview] = useState(false);

  return (
    <main className="mx-auto grid max-w-3xl gap-4 py-2">
      <header className="flex items-center justify-between">
        <h1 className="wordmark">Firewalker</h1>
        <span className="section-label">Theme</span>
      </header>
      <div className="grid gap-4 min-[680px]:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Lights</CardTitle>
              <CardAction><Toggle label="Lights" on={on} onChange={setOn} /></CardAction>
            </CardHeader>
            <CardContent className="grid gap-3">
              <Segmented
                kind="choice"
                label="Target"
                options={["Both", "Left", "Right"].map((value) => ({ value, label: value }))}
                value={target}
                onChange={setTarget}
              />
              <div>
                <div className="signal-heading">
                  <span className="section-label">Brightness</span>
                  <span className="readout">{level}%</span>
                </div>
                <PixelSlider
                  label="Brightness" min={1} max={100} value={level} disabled={!on}
                  onStart={() => {}} onChange={setLevel} onEnd={() => {}}
                />
              </div>
              <FieldGroup>
                <TextField label="Boot name" value={name} onChange={setName} maxLength={12} placeholder="Left" />
              </FieldGroup>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => { setName("Ember"); setLevel(72); setOn(true); setTarget("Both"); }}>
                  Reset
                </Button>
                <Button onClick={() => setPreview(true)}>Open sheet</Button>
              </div>
            </CardContent>
          </Card>
          <div className="grid flex-1 content-between gap-2">
            <Notice>Choose a boot to get started.</Notice>
            <Notice tone="warn">Reconnecting to Right.</Notice>
            <Notice tone="bad" role="status">Couldn't save the new name.</Notice>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <Card className="flex-1">
            <CardHeader><CardTitle>Palette</CardTitle></CardHeader>
            <CardContent className="grid flex-1 grid-cols-3 gap-x-2 gap-y-3">
              {colors.map((token) => (
                <div key={token} className="grid gap-1">
                  <span className="h-6 rounded-xs border" style={{ background: `var(--${token})` }} />
                  <code className="text-[10px] text-muted-foreground">{token}</code>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Stomp history</CardTitle>
              <CardAction><Badge variant="side">Left</Badge></CardAction>
            </CardHeader>
            <CardContent><StompHistory samples={samples} /></CardContent>
          </Card>
        </div>
      </div>
      {preview && (
        <Sheet title={name.trim() || "Left"} onClose={() => setPreview(false)}>
          <div className="stack">
            <p>{target} · {on ? `Lights on at ${level}%` : "Lights off"}</p>
            <Button variant="destructive" onClick={() => { setName(""); setPreview(false); }}>Clear name</Button>
          </div>
        </Sheet>
      )}
    </main>
  );
}

export default { title: "Theme/Firewalker", component: ThemePreview } satisfies Meta<typeof ThemePreview>;
export const Overview: StoryObj<typeof ThemePreview> = {};
