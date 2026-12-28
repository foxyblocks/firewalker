/**
 * The shared app frame gives the active screen a matching tabpanel. Boot
 * details belong to Boots, so tapping the already active Boots pill returns
 * to the list. The preview adds Designer between the two permanent tabs.
 * Radix handles switching tabs and moving focus with the keyboard.
 */
import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./primitives/tabs";

export type MainTab = "remote" | "designer" | "boots";

export function AppNavigation({ value, onChange, onBootsReselect, disabled = false, showDesigner, children }: {
  value: MainTab;
  onChange: (tab: MainTab) => void;
  onBootsReselect?: () => void;
  disabled?: boolean;
  showDesigner?: boolean;
  children?: ReactNode;
}) {
  return (
    <Tabs value={value} onValueChange={(tab) => onChange(tab as MainTab)} className="flex-1">
      <header className="app-header">
        <h1 className="wordmark">Firewalker</h1>
        <TabsList variant="pills" aria-label="Main navigation">
          <TabsTrigger value="remote" disabled={disabled}>
            <Icon name="remote" size={16} />
            Remote
          </TabsTrigger>
          {showDesigner && <TabsTrigger value="designer" disabled={disabled}>Designer</TabsTrigger>}
          <TabsTrigger value="boots" disabled={disabled} onClick={onBootsReselect}>
            <Icon name="boots" size={16} />
            Boots
          </TabsTrigger>
        </TabsList>
      </header>
      <TabsContent value={value} className="flex flex-col">{children}</TabsContent>
    </Tabs>
  );
}
