"use client";

import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";
import { PrivateRequest, RequestSheet, type CatchUp } from "@/components/oa/PrivateRequest";
import { Sheet } from "@/components/oa/Sheet";
import { useActions } from "@/components/oa/useActions";
import { useBookings, useClassCounts, useClasses, useProfile } from "@/lib/data-context";
import { formatLongDate, madridDateOffsetISO } from "@/lib/dates";
import { classImage, countKey } from "@/lib/owners";
import { fetchPrivateSessions, PRIVATE_KEY } from "@/lib/private-sessions";
import { getBrowserClient } from "@/lib/supabase/client";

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
  const [guests, setGuests] = useState(0);
  const [move, setMove] = useState<(CatchUp & { bookingId?: string }) | null>(null);
  const close = useCallback(() => { setOpen(null); setGuests(0); }, []);
  const closeMove = useCallback(() => setMove(null), []);
  const profile = useProfile();
  const { data: requests } = useSWR(profile ? PRIVATE_KEY : null, () => fetchPrivateSessions(getBrowserClient(), profile!.id));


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
      <button className={cl} onClick={() => book(c.id, iso, big ? guests : 0)} disabled={left === 0 || busy === c.id + iso}>{left === 0 ? "Full" : "Book"}</button>
    );
  };
  const sel = week.find((x) => x.c.id === open);
  const selInfo = sel ? info(sel.c, sel.iso) : null;
  const maxGuests = sel && selInfo ? Math.min(sel.c.max_guests ?? 0, Math.max(selInfo.left - 1, 0)) : 0;
  const focusOf = (c: (typeof classes)[number]): CatchUp["focus"] => (/strength/i.test(c.title) ? "Strength" : c.intensity === "high" ? "Fitness" : "Mobility");
  const from = madridDateOffsetISO(-14);
  const missed = bookings
    .filter((b) => b.attended === false && b.session_date >= from)
    .map((b) => ({ b, c: classes.find((x) => x.id === b.class_id) }))
    .filter((x) => x.c && !(requests ?? []).some((r) => r.kind === "catch_up" && r.missed_date === x.b.session_date && r.missed_title === x.c!.title))
    .slice(0, 2);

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
      {missed.length > 0 && (
        <div className="oa-card ty-week">
          {missed.map(({ b, c }) => (
            <div className="ty-row" key={b.id}>
              <span className="ty-txt" style={{ flex: 1 }}>
                <span className="d">You missed</span>
                <span className="n">{c!.title}</span>
                <span className="p">{formatLongDate(b.session_date)}</span>
              </span>
              <button className="ty-btn" onClick={() => setMove({ title: c!.title, date: b.session_date, image: classImage(c!), focus: focusOf(c!) })}>Catch up</button>
            </div>
          ))}
        </div>
      )}
      <PrivateRequest />
      {sel && (
        <Sheet image={classImage(sel.c)} onClose={close}>
          <div className="oa-eyebrow">{formatLongDate(sel.iso)} · {sel.c.time}</div>
          <h2>{sel.c.title}</h2>
          <p>{sel.c.description}</p>
          <div className="ty-facts"><span>{sel.c.venue}</span><span>{sel.c.duration_min} minutes</span><span>{info(sel.c, sel.iso).left} of {sel.c.capacity} places left</span></div>
          {!selInfo!.booking && maxGuests > 0 && (
            <div className="ty-pick" role="group" aria-label="Guests">
              <span className="l">Guests</span>
              <div className="c" style={{ gridTemplateColumns: `repeat(${maxGuests + 1}, 1fr)` }}>
                {Array.from({ length: maxGuests + 1 }, (_, n) => (
                  <button key={n} type="button" aria-pressed={n === guests} onClick={() => setGuests(n)}>{n === 0 ? "Just me" : `+ ${n}`}</button>
                ))}
              </div>
            </div>
          )}
          {selInfo!.booking && (selInfo!.booking.guests ?? 0) > 0 && <p>You bring {selInfo!.booking.guests} {selInfo!.booking.guests === 1 ? "guest" : "guests"}.</p>}
          {button(sel.c, sel.iso, true)}
          {selInfo!.booking && (sel.c.max_guests ?? 0) === 0 && (
            <button className="ty-link" onClick={() => { setMove({ title: sel.c.title, date: sel.iso, image: classImage(sel.c), focus: focusOf(sel.c), bookingId: selInfo!.booking!.id }); close(); }}>
              Can&rsquo;t make it? Move it to a private session
            </button>
          )}
        </Sheet>
      )}
      {move && <RequestSheet catchUp={move} onClose={closeMove} onSent={move.bookingId ? () => unbook(move.bookingId!) : undefined} />}
    </main>
  );
}
