import type { ReactNode } from "react";
import { TabBar } from "./TabBar";
import { InstallPrompt } from "./oa/InstallPrompt";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <header className="dev-brand" aria-label="Tyrian, owners’ health">
        <div className="a">TYRIAN</div>
        <div className="b">OWNERS’ HEALTH</div>
      </header>
      {children}
      <TabBar />
      <InstallPrompt />
    </div>
  );
}
