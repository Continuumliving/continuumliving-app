"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { useToast } from "@/components/Toast";
import { formatLongDate } from "@/lib/dates";
import { fetchPrivateSessions, privateWhen } from "@/lib/private-sessions";
import { notifyThread } from "@/lib/push";
import { getBrowserClient } from "@/lib/supabase/client";
import type { PrivateSessionRow } from "@/lib/types";

const START = { Morning: "09:00", Afternoon: "14:00", Evening: "18:00" } as const;

function Request({ p, name, reload }: { p: PrivateSessionRow; name: string; reload: () => Promise<unknown> }) {
  const toast = useToast();
  const [date, setDate] = useState(p.preferred_date);
  const [time, setTime] = useState<string>(START[p.part_of_day]);
  const [busy, setBusy] = useState(false);

  async function save(status: "confirmed" | "declined") {
    if (status === "declined" && !window.confirm(`Decline the request from ${name}?`)) return;
    setBusy(true);
    const patch = status === "confirmed" ? { status, session_date: date, session_time: time } : { status };
    const { error } = await getBrowserClient().from("private_sessions").update(patch).eq("id", p.id);
    setBusy(false);
    if (error) return toast("Could not save just now");
    notifyThread(p.resident_id, status === "confirmed" ? `Your private session is confirmed: ${formatLongDate(date)} at ${time}.` : "About your private session request");
    toast(status === "confirmed" ? `Confirmed for ${name}` : "Declined");
    await reload();
  }

  return (
    <section className="oa-card oa-form">
      <div>
        <div className="oa-eyebrow">{p.kind === "catch_up" ? `Catch up: ${p.missed_title ?? "a class"}` : "Private session"}</div>
        <div style={{ fontSize: 18, fontWeight: 500, marginTop: 4 }}>{name}</div>
        <div className="oa-meta" style={{ marginTop: 2 }}>{privateWhen(p)} · {p.place} · {p.focus}</div>
      </div>
      <div className="oa-duo">
        <label className="oa-label">Date
          <input className="oa-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="oa-label">Time
          <input className="oa-input" type="time" value={time} onChange={(e) => setTime(e.target.value.slice(0, 5))} />
        </label>
      </div>
      <div className="oa-row" style={{ justifyContent: "flex-start", gap: 10 }}>
        <button className="oa-pill gold" onClick={() => save("confirmed")} disabled={busy || !date || !time}>Confirm</button>
        <button className="oa-pill line" onClick={() => save("declined")} disabled={busy}>Decline</button>
        <Link href={`/admin/messages/${p.resident_id}`} className="oa-pill line">Message</Link>
      </div>
    </section>
  );
}

export default function AdminRequests() {
  const { data, mutate, error } = useSWR("admin:requests", async () => {
    const sb = getBrowserClient();
    const [rows, people] = await Promise.all([fetchPrivateSessions(sb), sb.from("profiles").select("id, first_name, last_name, unit_number")]);
    if (people.error) throw people.error;
    const names = new Map((people.data ?? []).map((x) => [x.id as string, `${x.first_name} ${x.last_name}`.trim() + (x.unit_number && x.unit_number !== "—" ? ` · ${x.unit_number}` : "")]));
    return { rows, names };
  }, { revalidateOnMount: true, revalidateIfStale: true, revalidateOnFocus: true, dedupingInterval: 2000 });
  const open = data?.rows.filter((p) => p.status === "requested").reverse() ?? [];
  const planned = (data?.rows.filter((p) => p.status === "confirmed") ?? []).sort((a, b) => `${b.session_date}${b.session_time}`.localeCompare(`${a.session_date}${a.session_time}`)).slice(0, 20);
  const nameOf = (p: PrivateSessionRow) => data?.names.get(p.resident_id) ?? "Owner";

  return (
    <main className="oa">
      <Link href="/admin" className="oa-back">‹ Admin</Link>
      <div>
        <div className="oa-eyebrow">Private sessions</div>
        <h1 className="oa-h1">Requests</h1>
        <div className="oa-sub" style={{ marginTop: 4 }}>{open.length ? `${open.length} to answer` : "All answered"}</div>
      </div>
      {error && <div className="oa-card oa-empty"><p>Requests could not be loaded just now.</p></div>}
      {open.map((p) => <Request key={p.id} p={p} name={nameOf(p)} reload={mutate} />)}
      {planned.length > 0 && (
        <>
          <div className="oa-sec"><h2 className="oa-h2">Confirmed</h2></div>
          <div className="oa-card oa-list">
            {planned.map((p) => (
              <div key={p.id} className="oa-li">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500 }}>{nameOf(p)}</div>
                  <div className="oa-meta">{privateWhen(p)} · {p.place}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
