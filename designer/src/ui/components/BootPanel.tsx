// The Send to boot panel: connect to boots over USB or Bluetooth, send the pattern you're looking at to
// one, and manage the recipes it holds. Sending uses the recipe as it is right now, so a change can be
// tried on a real boot before it's saved. Connections stay up while you move between patterns.

import { useEffect, useSyncExternalStore } from "react";

import { Button } from "@/ui/components/primitives/button";
import { Badge } from "@/ui/components/primitives/badge";
import { Notice } from "@/ui/components/Notice";
import { X } from "lucide-react";
import type { ConnectedBoot, DesignerBoots } from "../../boot/connections";
import { describeHolder } from "../../boot/portHolders";
import type { Recipe } from "../../recipe/types";

const METHOD_LABEL = { usb: "Connect over USB", bluetooth: "Connect over Bluetooth" } as const;

export function BootPanel({ boots, recipe, canSend, onClose }: { boots: DesignerBoots; recipe: Recipe; canSend: boolean; onClose: () => void }) {
  const state = useSyncExternalStore(boots.subscribe, boots.getSnapshot);

  useEffect(() => {
    void boots.prepare();
  }, [boots]);

  return (
    <section className="boot-panel" aria-label="Send to boot">
      <div className="boot-panel-head">
        <strong>Send to boot</strong>
        <div className="boot-panel-actions">
          {state.pickers.map((method) => (
            <Button key={method} variant="outline" size="compact" disabled={state.connecting} onClick={() => void boots.connect(method)}>
              {METHOD_LABEL[method]}
            </Button>
          ))}
          <Button variant="link" size="compact" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      {state.error && <Notice tone="bad">{state.error}</Notice>}
      {state.hint && <Notice>{state.hint}</Notice>}
      {state.holders.map((holder) => (
        <p key={`${holder.pid} ${holder.port}`} className="boot-holder small">
          <span>{describeHolder(holder)}</span>
          {holder.canFree && (
            <Button variant="outline" size="compact" disabled={state.freeing !== null} onClick={() => void boots.free(holder)}>
              {state.freeing === holder.pid ? "Closing…" : "Free it"}
            </Button>
          )}
        </p>
      ))}
      {state.connecting && <p className="quiet small">Connecting…</p>}
      {state.ready && state.boots.length === 0 && !state.connecting && (
        <p className="quiet small">Connect a boot to try this pattern on the real strip. A boot takes one connection at a time.</p>
      )}

      <ul className="boot-list">
        {state.boots.map((boot) => (
          <BootRow boots={boots} key={boot.deviceId} boot={boot} recipe={recipe} canSend={canSend} />
        ))}
      </ul>
    </section>
  );
}

function BootRow({ boots, boot, recipe, canSend }: { boots: DesignerBoots; boot: ConnectedBoot; recipe: Recipe; canSend: boolean }) {
  return (
    <li className="boot-row">
      <div className="boot-row-main">
        <strong>{boot.name}</strong>
        <Button
          size="compact"
          disabled={boot.sending || !canSend}
          title={canSend ? undefined : "Fix the problems above first"}
          onClick={() => void boots.send(boot.deviceId, recipe)}
        >
          {boot.sending ? "Sending…" : `Send ${recipe.name}`}
        </Button>
        <Button variant="outline" size="compact" disabled={boot.sending} onClick={() => void (boot.paused ? boots.reconnect(boot.deviceId) : boots.disconnect(boot.deviceId)).catch(() => undefined)}>
          {boot.paused ? "Reconnect" : "Disconnect"}
        </Button>
        {boot.activity && <span className={boot.failed ? "small bad" : "quiet small"}>{boot.activity}</span>}
      </div>
      {boot.uploads && boot.slots !== null && (
        <div className="boot-row-uploads quiet small">
          <span>
            {boot.uploads.length} of {boot.slots} recipe slots used
            {boot.uploads.length > 0 ? ":" : ""}
          </span>
          {boot.uploads.map((name) => (
            <Badge key={name} variant="layer">
              {name}{" "}
              <Button
                size="swatch"
                variant="subtle"
                aria-label={`Delete ${name} from ${boot.name}`}
                onClick={() => void boots.deleteUpload(boot.deviceId, name)}
              >
                <X />
              </Button>
            </Badge>
          ))}
        </div>
      )}
    </li>
  );
}
