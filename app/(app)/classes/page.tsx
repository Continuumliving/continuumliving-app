"use client";

import { useCallback, useMemo, useState } from "react";
import { PrivateRequest } from "@/components/oa/PrivateRequest";
import { Sheet } from "@/components/oa/Sheet";
import { useActions } from "@/components/oa/useActions";
import { useBookings, useClassCounts, useClasses } from "@/lib/data-context";
import { formatLongDate, madridDateOffsetISO } from "@/lib/dates";
import { classImage, countKey } from "@/lib/owners";

const DAY = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function nowHM(): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
}
function weekday(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay() || 7;
}

/** One class a day: the whole week on one screen. */
export default function ClassesPage() {
  const classes = useClasses();
  const bookings = useBookings();
  const counts = useClassCounts();
  const { book, unbook, busy } = useActions();
  const [open, setOpen] = useState<string | null>(null);
  const close = useCallback(() => setOpen(null), []);

  const week = useMemo(() => {
    const hm = nowHM();
    const out: Array<{ c: (typeof classes)[number]; iso: string }> = [];
    for (let i = 0; i < 8; i++) {
      const iso = madridDateOffsetISO(i);
      for (const c of classes) {
        if (c.day !== weekday(iso) || (i === 0 && c.time <= hm) || out.some((x) => x.c.id === c.id)) continue;
        out.push({ c, iso });
      }
    }
    return out;
  }, [classes]);

  const info = (c: (typeof classes)[number], iso: string) => {
    const booking = bookings.find((b) => b.class_id === c.id && b.session_date === iso);
    const taken = counts[countKey(c.id, iso)] ?? 0;
    return { booking, left: Math.max(c.capacity - taken, 0) };
  };
  const button = (c: (typeof classes)[number], iso: string, big = false) => {
    const { booking, left } = info(c, iso);
    const cl = `ty-btn${big ? " big" : ""}`;
    return booking ? (
      <button className={`${cl} on`} onClick={() => unbook(booking.id)} disabled={busy === booking.id} aria-pressed="true">Booked</button>
    ) : (
      <button className={cl} onClick={() => book(c.id, iso)} disabled={left === 0 || busy === c.id + iso}>{left === 0 ? "Full" : "Book"}</button>
    );
  };
  const sel = week.find((x) => x.c.id === open);

  return (
    <main className="oa">
      <div>
        <h1 className="oa-h1">Your longevity week</h1>
        <p className="oa-sub" style={{ marginTop: 6 }}>One class a day, and a run on Sunday.</p>
      </div>
      <div className="oa-card ty-week">
        {week.map(({ c, iso }) => {
          const { booking, left } = info(c, iso);
          return (
            <div className="ty-row" key={c.id}>
              <button className="ty-open" onClick={() => setOpen(c.id)} aria-label={`${c.title}, details`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img decoding="async" src={classImage(c)} alt="" />
                <span className="ty-txt">
                  <span className="d">{DAY[weekday(iso)]} {Number(iso.slice(8))} · {c.time}</span>
                  <span className="n">{c.title}</span>
                  <span className="p">{booking ? c.venue : left === 0 ? `${c.venue} · full` : `${c.venue} · ${left} left`}</span>
                </span>
              </button>
              {button(c, iso)}
            </div>
          );
        })}
      </div>
      <PrivateRequest />
      {sel && (
        <Sheet image={classImage(sel.c)} onClose={close}>
          <div className="oa-eyebrow">{formatLongDate(sel.iso)} · {sel.c.time}</div>
          <h2>{sel.c.title}</h2>
          <p>{sel.c.description}</p>
          <div className="ty-facts"><span>{sel.c.venue}</span><span>{sel.c.duration_min} minutes</span><span>{info(sel.c, sel.iso).left} of {sel.c.capacity} places left</span></div>
          {button(sel.c, sel.iso, true)}
        </Sheet>
      )}
    </main>
  );
}
