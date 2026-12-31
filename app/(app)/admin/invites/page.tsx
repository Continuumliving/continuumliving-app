"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { useToast } from "@/components/Toast";
import { getBrowserClient } from "@/lib/supabase/client";

interface Invite { id: string; email: string; code: string; first_name: string; last_name: string; unit_number: string; role: string; used_at: string | null }

/** Only invited people can make an account. One personal code per email address. */
export default function AdminInvites() {
  const toast = useToast();
  const { data, mutate, error } = useSWR("admin:invites", async () => {
    const { data, error } = await getBrowserClient().from("invitations").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as Invite[];
  }, { revalidateOnMount: true, revalidateIfStale: true, dedupingInterval: 2000 });
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [email, setEmail] = useState("");
  const [unit, setUnit] = useState("");
  const [busy, setBusy] = useState(false);
  const open = (data ?? []).filter((i) => !i.used_at && i.role === "user");
  const used = (data ?? []).filter((i) => i.used_at && i.role === "user");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const mail = email.trim().toLowerCase();
    if (!first.trim() || !/^\S+@\S+\.\S+$/.test(mail)) return toast("Add a first name and an email address");
    setBusy(true);
    const { error } = await getBrowserClient().from("invitations").insert({ email: mail, first_name: first.trim(), last_name: last.trim(), unit_number: unit.trim() || "—" });
    setBusy(false);
    if (error) return toast(/duplicate|unique/i.test(error.message) ? "This email is already invited" : "Could not add the invitation");
    setFirst(""); setLast(""); setEmail(""); setUnit("");
    await mutate();
    toast("Invitation ready to share");
  }

  async function share(i: Invite) {
    const url = `${window.location.origin}/signup?code=${i.code}`;
    const text = `Dear ${i.first_name}, here is your personal access to the Tyrian owners' app: ${url}\nPlease use this email address: ${i.email}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); toast("Invitation copied"); }
    } catch { /* sharing was closed */ }
  }

  async function remove(i: Invite) {
    if (!window.confirm(`Withdraw the invitation for ${i.first_name || i.email}?`)) return;
    const { error } = await getBrowserClient().from("invitations").delete().eq("id", i.id);
    if (error) return toast("Could not withdraw just now");
    await mutate();
  }

  return (
    <main className="oa">
      <Link href="/admin" className="oa-back">‹ Admin</Link>
      <div>
        <div className="oa-eyebrow">Owners</div>
        <h1 className="oa-h1">Invitations</h1>
        <div className="oa-sub" style={{ marginTop: 4 }}>Only people you invite can make an account.</div>
      </div>
      <form className="oa-card oa-form" onSubmit={add}>
        <div className="oa-duo">
          <label className="oa-label">First name<input className="oa-input" value={first} maxLength={80} onChange={(e) => setFirst(e.target.value)} /></label>
          <label className="oa-label">Last name<input className="oa-input" value={last} maxLength={80} onChange={(e) => setLast(e.target.value)} /></label>
        </div>
        <label className="oa-label">Email<input className="oa-input" type="email" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="oa-label">Residence<input className="oa-input" value={unit} maxLength={40} onChange={(e) => setUnit(e.target.value)} placeholder="e.g. B-12" /></label>
        <button className="oa-pill gold" style={{ alignSelf: "flex-start" }} disabled={busy}>{busy ? "Adding…" : "Add invitation"}</button>
      </form>
      {error && <div className="oa-card oa-empty"><p>Invitations could not be loaded just now.</p></div>}
      {open.length > 0 && (
        <>
          <div className="oa-sec"><h2 className="oa-h2">Waiting</h2><span className="oa-sub">{open.length}</span></div>
          <div className="oa-card oa-list">
            {open.map((i) => (
              <div key={i.id} className="oa-li">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500 }}>{`${i.first_name} ${i.last_name}`.trim()}{i.unit_number !== "—" ? ` · ${i.unit_number}` : ""}</div>
                  <div className="oa-meta" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{i.email}</div>
                  <div className="oa-code">{i.code}</div>
                </div>
                <button className="oa-pill gold" onClick={() => share(i)}>Share</button>
                <button className="oa-del" onClick={() => remove(i)} aria-label={`Withdraw invitation for ${i.email}`}>×</button>
              </div>
            ))}
          </div>
        </>
      )}
      {used.length > 0 && <div className="oa-footnote">{used.length} {used.length === 1 ? "invitation" : "invitations"} accepted</div>}
    </main>
  );
}
