"use client";

import { useEffect, useState } from "react";

export function StatusBar() {
  const [time, setTime] = useState<string>("9:41");

  useEffect(() => {
    const update = () => {
      const d = new Date();
      const h = d.getHours();
      const m = d.getMinutes().toString().padStart(2, "0");
      setTime(`${h}:${m}`);
    };
    update();
    const id = setInterval(update, 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="status-bar">
      <span>{time}</span>
      <span className="center" style={{ display: "flex", flexDirection: "column", alignItems: "center", lineHeight: 1.15 }}>
        <span>DESIGN HILLS</span>
        <small style={{ fontSize: "7.5px", letterSpacing: ".32em", opacity: 0.7, marginTop: 2 }}>BY SIERRA BLANCA ESTATES</small>
      </span>
      <span aria-hidden />
    </div>
  );
}
