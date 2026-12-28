"use client";

import { useCallback, useState } from "react";
import { Sheet } from "@/components/oa/Sheet";
import { useActions } from "@/components/oa/useActions";
import { useEventCounts, useEvents, useRsvps } from "@/lib/data-context";
import { todayMadridISO } from "@/lib/dates";
import { eventImage, fullPhoto, isTall } from "@/lib/owners";
import type { EventRow } from "@/lib/types";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (e: EventRow) => `${Number(e.date.slice(8))} ${MON[Number(e.date.slice(5, 7)) - 1]}`;

/** The year at a glance: wide photos over the full width, tall photos side by side, nothing cropped. */
export default function EventsPage() {
  const events = useEvents();
  const rsvps = useRsvps();
  const counts = useEventCounts();
  const { reserve, unreserve, busy } = useActions();
  const [open, setOpen] = useState<string | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const today = todayMadridISO();
  const list = events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const sel = list.find((e) => e.id === open);
  const mine = (e: EventRow) => rsvps.find((r) => r.event_id === e.id);
  const left = (e: EventRow) => Math.max(e.capacity - (counts[e.id] ?? 0), 0);
  const button = (e: EventRow) => {
    const r = mine(e);
    return r ? (
      <button className="ty-btn big on" onClick={() => unreserve(r.id)} disabled={busy === r.id}>You are going</button>
    ) : (
      <button className="ty-btn big" onClick={() => reserve(e.id)} disabled={left(e) === 0 || busy === e.id}>{left(e) === 0 ? "Full" : "Join"}</button>
    );
  };

  return (
    <main className="oa">
      <div>
        <h1 className="oa-h1">Events</h1>
        <p className="oa-sub" style={{ marginTop: 6 }}>One a month, with your neighbours.</p>
      </div>
      <div className="ty-year">
        {list.map((e) => {
          const src = eventImage(e);
          return (
            <button key={e.id} className={`ty-ev ${isTall(src) ? "tall" : "wide"}`} onClick={() => setOpen(e.id)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img decoding="async" src={fullPhoto(src)} alt="" />
              <span className="d">{day(e)}{mine(e) ? " · You are going" : ""}</span>
              <span className="n">{e.title}</span>
            </button>
          );
        })}
      </div>
      {sel && (
        <Sheet image={fullPhoto(eventImage(sel))} onClose={close}>
          <div className="oa-eyebrow">{day(sel)} · {sel.time}</div>
          <h2>{sel.title}</h2>
          <p>{sel.description}</p>
          <div className="ty-facts"><span>{sel.venue}</span><span>{left(sel)} places left</span>{sel.kind === "signature" && <span>Guests welcome</span>}</div>
          {button(sel)}
        </Sheet>
      )}
    </main>
  );
}
