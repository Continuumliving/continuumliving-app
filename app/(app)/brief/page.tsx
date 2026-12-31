"use client";

import { useState } from "react";
import useSWR from "swr";
import { Sparkline } from "@/components/oa/Sparkline";
import { useBookings, useClasses, useProfile } from "@/lib/data-context";
import { madridDateOffsetISO } from "@/lib/dates";
import { addMonthsISO, fetchMyBrief, fmtDate, fmtValue, monthLabel, summarise, thisQuarterStart, quarterLabel, type Metric } from "@/lib/brief";
import { getBrowserClient } from "@/lib/supabase/client";


/** VO₂ max per scan, over a photo of the coast. Only shown when there are real measurements. */
function FitnessCard({ rows }: { rows: Metric[] }) {
  const last4 = rows.slice(-4);
  const vals = last4.map((r) => Number(r.value));
  const lo = Math.min(...vals), span = Math.max(Math.max(...vals) - lo, 0.1);
  const step = last4.length > 1 ? 273 / (last4.length - 1) : 0;
  const pts = vals.map((v, i) => [last4.length > 1 ? 38 + i * step : 175, 202 - ((v - lo) / span) * 100]);
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) d += ` C${pts[i - 1][0] + step / 2} ${pts[i - 1][1]} ${pts[i][0] - step / 2} ${pts[i][1]} ${pts[i][0]} ${pts[i][1]}`;
  const end = pts.length - 1;
  const now = vals[end];
  const gain = Math.round((now - Number(rows[0].value)) * 10) / 10;
  return (
    <article className="oa-card ty-fit">
      <div className="t">
        <div><div className="k">VO₂ max, estimated</div><b>{fmtValue(now)}</b></div>
        <div className="u">{rows.length > 1 ? `${gain > 0 ? "+" : ""}${fmtValue(gain)} since your first scan` : "Your first scan"}</div>
      </div>
      <div className="g">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img fetchPriority="high" decoding="async" src="/img/tyrian/coast-43.webp" alt="" />
      <svg viewBox="0 0 350 262" role="img" aria-label={`VO₂ max ${fmtValue(now)}, ${last4.length} scans shown`}>
        <defs><linearGradient id="ty-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".32" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient></defs>
        {pts.length > 1 && <path d={`${d} L${pts[end][0]} 262 L${pts[0][0]} 262Z`} fill="url(#ty-g)" />}
        {pts.length > 1 && <path d={d} fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />}
        {pts.map(([x, y], i) => (
          <g key={last4[i].id}>
            <circle cx={x} cy={y} r={i === end ? 7 : 4} fill={i === end ? "#6b5a4c" : "#fff"} stroke="#fff" strokeWidth="2" />
            <text x={x} y={246} fill="#fff" fontSize="13" textAnchor="middle">{quarterLabel(last4[i].measured_on).split(" ")[0]}</text>
          </g>
        ))}
      </svg>
      </div>
    </article>
  );
}

export default function BriefPage() {
  const profile = useProfile();
  const classes = useClasses();
  const bookings = useBookings();
  const { data, error, mutate, isLoading } = useSWR("continuum:brief", () => fetchMyBrief(getBrowserClient()), {
    revalidateOnMount: true,
    revalidateIfStale: true,
  });
  const [busy, setBusy] = useState(false);
  const [openPast, setOpenPast] = useState<string | null>(null);
  if (!profile) return null;

  const ms = thisQuarterStart();
  const today = madridDateOffsetISO(0);
  const byId = new Map(classes.map((c) => [c.id, c]));
  const mine = bookings.filter((b) => b.session_date >= ms && b.session_date <= today && b.attended !== false && byId.has(b.class_id));
  const hi = mine.filter((b) => byId.get(b.class_id)!.intensity === "high").length;
  const lo = mine.length - hi;
  const balance = mine.length === 0 ? "—" : hi > 0 && lo > 0 && Math.abs(hi - lo) <= Math.max(2, mine.length * 0.25) ? "Ideal" : hi > lo ? "Push-heavy" : "Recovery-heavy";
  // sessions per month of the quarter
  const months = [0, 1, 2].map((n) => addMonthsISO(ms, n));
  const shownWeeks = months.map((iso) => {
    const inM = mine.filter((b) => b.session_date.startsWith(iso.slice(0, 7))).map((b) => byId.get(b.class_id)!);
    const h = inM.filter((c) => c.intensity === "high").length;
    return { h, l: inM.length - h };
  });
  const maxW = Math.max(1, ...shownWeeks.map((x) => x.h + x.l));
  const joined = new Date(profile.joined_at);
  const quarterNo = Math.max(1, Math.round(((Number(ms.slice(0, 4)) - joined.getUTCFullYear()) * 12 + Number(ms.slice(5, 7)) - (Math.floor(joined.getUTCMonth() / 3) * 3 + 1)) / 3) + 1);

  const consent = !!data?.profile.consent_at;
  const latest = data?.briefs[0];
  const past = data?.briefs.slice(1) ?? [];
  const summary = data ? summarise(data.metrics) : [];
  const vo2 = (data?.metrics ?? []).filter((m) => m.kind === "vo2max").sort((a, b) => a.measured_on.localeCompare(b.measured_on));
  const three = summary.filter((x) => x.kind === "wellness_age" || x.kind === "grip" || x.kind === "body_fat");

  async function giveConsent() {
    setBusy(true);
    await getBrowserClient().rpc("give_health_consent");
    await mutate();
    setBusy(false);
  }
  async function withdraw() {
    if (!window.confirm("Withdraw consent? Your measurements, goal and Health Briefs will be deleted for good.")) return;
    setBusy(true);
    await getBrowserClient().rpc("withdraw_health_consent");
    await mutate();
    setBusy(false);
  }

  return (
    <main className="oa">
      <div>
        <div className="oa-eyebrow">Personal Health Brief</div>
        <h1 className="oa-h1">{quarterLabel(ms)}</h1>
        <div className="oa-sub" style={{ marginTop: 4 }}>{monthLabel(ms).split(" ")[0]} to {monthLabel(addMonthsISO(ms, 2)).split(" ")[0]} · quarter {quarterNo} of your programme</div>
      </div>

      {vo2.length > 0 && <FitnessCard rows={vo2} />}

      {data && !consent && (
        <div className="oa-card oa-empty" style={{ gap: 12 }}>
          <div className="oa-eyebrow">Your consent</div>
          <p>
            To personalise your programme, your coach records the results of your health scan (such as your Wellness Age,
            estimated VO₂ max, strength and body composition), your heart rate during sessions and your quarterly brief.
            Only you and your coach can see them. They are never shared with the building or the developer, and you can
            withdraw and delete everything here at any time.
          </p>
          <button className="oa-pill gold" style={{ alignSelf: "flex-start", padding: "11px 18px" }} onClick={giveConsent} disabled={busy}>
            {busy ? "…" : "I agree"}
          </button>
        </div>
      )}

      <article className="oa-card" style={{ padding: 18 }}>
        <div style={{ display: "flex", gap: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" decoding="async" className="oa-av" src="/img/coach.webp" alt="" />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="oa-eyebrow">Coach&rsquo;s note{latest ? ` · ${quarterLabel(latest.week_start)}` : ""}</div>
            <p className="oa-note">
              {isLoading ? "…" : latest?.note || "Every quarter your coach writes how it went and what to improve. Your first brief follows your first quarter."}
            </p>
            {latest?.focus && (
              <div className="oa-focus">
                <div className="oa-eyebrow" style={{ color: "var(--mute)" }}>Points to improve</div>
                <p className="oa-note" style={{ marginTop: 6 }}>{latest.focus}</p>
              </div>
            )}
          </div>
        </div>
      </article>

      {three.length > 0 && (
        <div className="oa-card ty-three" style={{ gridTemplateColumns: `repeat(${three.length}, 1fr)` }}>
          {three.map((x) => <div key={x.kind}><span>{x.def.label}</span><b>{fmtValue(Number(x.last.value))}{x.kind === "wellness_age" ? "" : x.def.unit === "%" ? "%" : ` ${x.def.unit}`}</b></div>)}
        </div>
      )}
      <div className="oa-sub" style={{ textAlign: "center", fontSize: 13 }}>Only you and your coach can see this.</div>

      <article className="oa-card" style={{ padding: "22px 20px", display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="oa-eyebrow" style={{ color: "var(--mute)" }}>This quarter</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, borderBottom: "1px solid var(--line)", paddingBottom: 16, marginTop: -8 }}>
          <div><div className="oa-k">SESSIONS</div><div className="oa-kv-big">{mine.length}</div></div>
          <div><div className="oa-k">HIGH · LOW</div><div className="oa-kv-big">{hi}<small> · {lo}</small></div></div>
          <div><div className="oa-k">BALANCE</div><div className="oa-kv-big" style={{ fontSize: balance.length > 6 ? 20 : 30, marginTop: balance.length > 6 ? 10 : 4, lineHeight: 1.15 }}>{balance}</div></div>
        </div>
        <div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 14, height: 110, borderBottom: "1px solid var(--line)" }}>
            {shownWeeks.map((x, i) => {
              const t = x.h + x.l;
              return (
                <div key={i} style={{ flex: 1, height: `${t === 0 ? 3 : Math.max(14, (t / maxW) * 100)}%`, display: "flex", flexDirection: "column", borderRadius: "4px 4px 0 0", overflow: "hidden", background: "var(--line)" }}>
                  {t > 0 && <div style={{ flex: x.h, background: "var(--gold)" }} />}
                  {t > 0 && <div style={{ flex: x.l, background: "var(--lo)" }} />}
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: 14, fontSize: 11, letterSpacing: ".08em", color: "var(--mute)", marginTop: 6 }}>
            {shownWeeks.map((_, i) => <span key={i} style={{ flex: 1, textAlign: "center" }}>{monthLabel(months[i]).slice(0, 3).toUpperCase()}</span>)}
          </div>
        </div>
      </article>

      {consent && summary.length > 0 && (
        <>
          <div className="oa-sec"><h2 className="oa-h2">Your measurements</h2><span className="oa-sub">since your first scan</span></div>
          <div className="oa-card oa-list">
            {summary.map((s) => (
              <div className="oa-li" key={s.kind}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500 }}>{s.def.label}</div>
                  <div className="oa-meta">{s.count > 1 ? `from ${fmtValue(Number(s.first.value))} on ${fmtDate(s.first.measured_on)}` : `measured ${fmtDate(s.last.measured_on)}`}</div>
                </div>
                <Sparkline values={s.series} good={s.good} />
                <div style={{ textAlign: "right", minWidth: 78 }}>
                  <div style={{ fontFamily: "var(--serif)", fontSize: 24, lineHeight: 1 }}>{fmtValue(Number(s.last.value))}<small style={{ fontFamily: "var(--sans)", fontSize: 12, color: "var(--mute)" }}> {s.def.unit}</small></div>
                  {s.count > 1 && s.delta !== 0 && (
                    <div style={{ fontSize: 12, marginTop: 3, color: s.good === null ? "var(--mute)" : s.good ? "var(--gold-d)" : "#9a5b4e" }}>
                      {s.delta > 0 ? "▲" : "▼"} {fmtValue(Math.abs(s.delta))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {data && (data.profile.goal || data.profile.next_review || data.profile.intake_date) && (
        <div className="oa-card oa-list">
          {data.profile.goal && <div className="oa-kv"><span>Your goal</span><span>{data.profile.goal}</span></div>}
          {data.profile.intake_date && <div className="oa-kv"><span>Intake</span><span>{fmtDate(data.profile.intake_date)}</span></div>}
          {data.profile.next_review && <div className="oa-kv"><span>Next review</span><span style={{ color: "var(--gold-d)" }}>{fmtDate(data.profile.next_review)}</span></div>}
        </div>
      )}

      {past.length > 0 && (
        <>
          <div className="oa-sec"><h2 className="oa-h2">Earlier briefs</h2></div>
          <div className="oa-card oa-list">
            {past.map((b) => (
              <div key={b.id} className="oa-li" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
                <button className="oa-row" onClick={() => setOpenPast(openPast === b.id ? null : b.id)} aria-expanded={openPast === b.id}>
                  <span style={{ fontWeight: 500 }}>{quarterLabel(b.week_start)}</span>
                  <span className="oa-meta">{openPast === b.id ? "Close" : "Read"}</span>
                </button>
                {openPast === b.id && (
                  <>
                    <p className="oa-note" style={{ margin: 0 }}>{b.note}</p>
                    {b.focus && <p className="oa-note" style={{ margin: 0, color: "var(--mute)" }}>To improve: {b.focus}</p>}
                  </>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {error && <div className="oa-sub" style={{ textAlign: "center" }}>Your brief could not be loaded just now.</div>}

      {consent && (
        <button className="oa-withdraw" onClick={withdraw} disabled={busy}>
          Withdraw consent and delete my health data
        </button>
      )}
    </main>
  );
}
