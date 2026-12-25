import type { ReactNode } from "react";
import { TabBar } from "./TabBar";
import { InstallPrompt } from "./oa/InstallPrompt";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <header className="dev-brand" aria-label="Design Hills by Sierra Blanca Estates">
        <div className="a">DESIGN HILLS</div>
        <div className="b">BY SIERRA BLANCA ESTATES</div>
      </header>
      {children}
      <TabBar />
      <InstallPrompt />
    </div>
  );
}
