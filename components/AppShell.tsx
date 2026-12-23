import type { ReactNode } from "react";
import { TabBar } from "./TabBar";
import { InstallPrompt } from "./oa/InstallPrompt";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <header className="dev-brand" aria-label="Almina Residences by Edelburg">
        <div className="a">ALMINA</div>
        <div className="b">RESIDENCES · BY EDELBURG</div>
      </header>
      {children}
      <TabBar />
      <InstallPrompt />
    </div>
  );
}
