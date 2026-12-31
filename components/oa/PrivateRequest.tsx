"use client";

import { useCallback, useMemo, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { Sheet } from "@/components/oa/Sheet";
import { useToast } from "@/components/Toast";
import { useProfile } from "@/lib/data-context";
import { formatLongDate, madridDateOffsetISO, todayMadridISO } from "@/lib/dates";
import { fetchPrivateSessions, PRIVATE_KEY, privateWhen, requestPrivateSession } from "@/lib/private-sessions";
import { notifyThread } from "@/lib/push";
import { getBrowserClient } from "@/lib/supabase/client";
import type { PrivateSessionRow } from "@/lib/types";

const IMG = "/img/tyrian/gym-43.webp";
const TIMES = ["Morning", "Afternoon", "Evening"] as const;
const PLACES = ["Gym", "Studio", "At home"] as const;
const GOALS = ["Strength", "Fitness", "Mobility"] as const;
const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function day(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { w: SHORT[new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay()], n: d };
}

export function Choice<T extends string>({ label, options, value, onPick }: { label: string; options: readonly T[]; value: T; onPick: (v: T) => void }) {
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

/** The class an owner cannot make, or missed. */
export interface CatchUp { title: string; date: string; image: string; focus?: (typeof GOALS)[number] }

/** Choose a day and time for a private session; the coach confirms it. */
export function RequestSheet({ catchUp, onClose, onSent }: { catchUp?: CatchUp; onClose: () => void; onSent?: () => void | Promise<void> }) {
  const profile = useProfile();
  const toast = useToast();
  const { mutate } = useSWRConfig();
  const days = useMemo(() => [1, 2, 3, 4, 5, 6, 7].map((i) => madridDateOffsetISO(i)), []);
  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState(days[1]);
  const [time, setTime] = useState<(typeof TIMES)[number]>("Morning");
  const [place, setPlace] = useState<(typeof PLACES)[number]>("Gym");
  const [goal, setGoal] = useState<(typeof GOALS)[number]>(catchUp?.focus ?? "Strength");

  async function send() {
    if (!profile || busy) return;
    setBusy(true);
    try {
      await requestPrivateSession(getBrowserClient(), {
        resident_id: profile.id,
        kind: catchUp ? "catch_up" : "private",
        missed_title: catchUp?.title ?? null,
        missed_date: catchUp?.date ?? null,
        preferred_date: date,
        part_of_day: time,
        place,
        focus: goal,
      });
      await onSent?.();
      mutate(PRIVATE_KEY);
      notifyThread(profile.id, catchUp ? `Catch up on ${catchUp.title}` : "Private session requested");
      toast("Request sent to your coach");
      onClose();
    } catch (e) {
      toast(/too many/i.test((e as Error).message || "") ? "You already have three open requests" : "Could not send just now");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet image={catchUp?.image ?? IMG} onClose={onClose}>
      <h2>{catchUp ? "Catch up privately" : "Private 1:1 class"}</h2>
      <p>{catchUp ? `Instead of ${catchUp.title} on ${formatLongDate(catchUp.date)}. Choose what suits you, and your coach confirms the exact time.` : "Choose what suits you. Your coach confirms the exact time."}</p>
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
  );
}

const LABEL = { requested: "Request sent", confirmed: "Confirmed", declined: "Not possible", cancelled: "Cancelled" } as const;

/** Private 1:1 class on request, with the owner's open and confirmed sessions. */
export function PrivateRequest() {
  const profile = useProfile();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const { data, mutate } = useSWR(profile ? PRIVATE_KEY : null, () => fetchPrivateSessions(getBrowserClient(), profile!.id), {
    revalidateOnMount: true, revalidateIfStale: true, revalidateOnFocus: true, dedupingInterval: 5000,
  });
  const today = todayMadridISO();
  const shown = (data ?? []).filter((p) => (p.status === "requested" && p.preferred_date >= today) || (p.status === "confirmed" && (p.session_date ?? "") >= today));

  async function cancel(p: PrivateSessionRow) {
    if (!window.confirm("Cancel this private session?")) return;
    setBusy(p.id);
    const { error } = await getBrowserClient().rpc("cancel_private_session", { p_id: p.id });
    setBusy(null);
    if (error) return toast("Could not cancel just now");
    await mutate();
    if (profile) notifyThread(profile.id, "Private session cancelled");
    toast("Cancelled");
  }

  return (
    <>
      <div className="oa-card ty-week">
        <div className="ty-row">
          <button className="ty-open" onClick={() => setOpen(true)} aria-label="Private 1:1 class, details">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img decoding="async" src={IMG} alt="" />
            <span className="ty-txt">
              <span className="d">On request</span>
              <span className="n">Private 1:1 class</span>
              <span className="p">Only you and your coach</span>
            </span>
          </button>
          <button className="ty-btn" onClick={() => setOpen(true)}>Request</button>
        </div>
        {shown.map((p) => (
          <div className="ty-row" key={p.id}>
            <span className="ty-txt" style={{ flex: 1 }}>
              <span className="d">{LABEL[p.status]}</span>
              <span className="n">{p.kind === "catch_up" && p.missed_title ? `Catch up: ${p.missed_title}` : "Private session"}</span>
              <span className="p">{privateWhen(p)} · {p.place}</span>
            </span>
            <button className="ty-btn" onClick={() => cancel(p)} disabled={busy === p.id}>Cancel</button>
          </div>
        ))}
      </div>
      {open && <RequestSheet onClose={close} />}
    </>
  );
}
