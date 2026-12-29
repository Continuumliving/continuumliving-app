"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Sheet } from "@/components/oa/Sheet";
import { useToast } from "@/components/Toast";
import { useProfile } from "@/lib/data-context";
import { formatLongDate, madridDateOffsetISO } from "@/lib/dates";
import { sendMessage } from "@/lib/messages";
import { getBrowserClient } from "@/lib/supabase/client";

const IMG = "/img/tyrian/gym-43.webp";
const TIMES = ["Morning", "Afternoon", "Evening"];
const PLACES = ["Gym", "Studio", "At home"];
const GOALS = ["Strength", "Fitness", "Mobility"];
const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Kept while the app is open, so the row still shows the request after a visit to another tab. */
let lastSent = "";

function day(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { w: SHORT[new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay()], n: d };
}

function Choice({ label, options, value, onPick }: { label: string; options: string[]; value: string; onPick: (v: string) => void }) {
  return (
    <div className="ty-pick" role="group" aria-label={label}>
      <span className="l">{label}</span>
      <div className="c">
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={o === value} onClick={() => onPick(o)}>{o}</button>
        ))}
      </div>
    </div>
  );
}

/** Private 1:1 class on request. The request arrives as a message in the coach conversation. */
export function PrivateRequest() {
  const profile = useProfile();
  const toast = useToast();
  const days = useMemo(() => [1, 2, 3, 4, 5, 6, 7].map((i) => madridDateOffsetISO(i)), []);
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(lastSent);
  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState(days[1]);
  const [time, setTime] = useState(TIMES[0]);
  const [place, setPlace] = useState(PLACES[0]);
  const [goal, setGoal] = useState(GOALS[0]);
  const close = useCallback(() => setOpen(false), []);

  async function send() {
    if (!profile || busy) return;
    setBusy(true);
    const where = place === "At home" ? "at home" : `in the ${place.toLowerCase()}`;
    try {
      await sendMessage(getBrowserClient(), profile.id, profile.id, `I would like a private 1:1 class on ${formatLongDate(date)}, in the ${time.toLowerCase()}, ${where}. Focus: ${goal.toLowerCase()}.`);
      const d = day(date);
      lastSent = `${d.w} ${d.n} · ${time.toLowerCase()} · ${place.toLowerCase()}`;
      setSent(lastSent);
      setOpen(false);
      toast("Request sent to your coach");
    } catch {
      toast("Could not send just now");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="oa-card ty-week">
        <div className="ty-row">
          <button className="ty-open" onClick={() => setOpen(true)} aria-label="Private 1:1 class, details">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img decoding="async" src={IMG} alt="" />
            <span className="ty-txt">
              <span className="d">{sent ? "Request sent" : "On request"}</span>
              <span className="n">Private 1:1 class</span>
              <span className="p">{sent || "Only you and your coach"}</span>
            </span>
          </button>
          {sent ? (
            <Link href="/coach" className="ty-btn on">View</Link>
          ) : (
            <button className="ty-btn" onClick={() => setOpen(true)}>Request</button>
          )}
        </div>
      </div>
      {open && (
        <Sheet image={IMG} onClose={close}>
          <h2>Private 1:1 class</h2>
          <p>Choose what suits you. Your coach confirms the exact time.</p>
          <div className="ty-dates" role="group" aria-label="Day">
            {days.map((iso) => {
              const d = day(iso);
              return (
                <button key={iso} type="button" aria-pressed={iso === date} aria-label={formatLongDate(iso)} onClick={() => setDate(iso)}><span>{d.w}</span>{d.n}</button>
              );
            })}
          </div>
          <Choice label="Time" options={TIMES} value={time} onPick={setTime} />
          <Choice label="Place" options={PLACES} value={place} onPick={setPlace} />
          <Choice label="Focus" options={GOALS} value={goal} onPick={setGoal} />
          <button className="ty-btn big" onClick={send} disabled={busy}>Send request</button>
        </Sheet>
      )}
    </>
  );
}
