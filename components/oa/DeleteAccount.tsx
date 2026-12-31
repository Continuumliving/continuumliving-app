"use client";

import { useState } from "react";
import { useToast } from "@/components/Toast";
import { getBrowserClient } from "@/lib/supabase/client";

/** Removes the account with every booking, message and measurement. */
export function DeleteAccount() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!window.confirm("Delete your account? Your bookings, messages and health data are removed for good.")) return;
    setBusy(true);
    const sb = getBrowserClient();
    const { error } = await sb.rpc("delete_my_account");
    if (error) {
      setBusy(false);
      return toast("Could not delete your account just now");
    }
    await sb.auth.signOut({ scope: "local" }).catch(() => {});
    window.location.assign("/signin");
  }
  return <button className="oa-withdraw" onClick={remove} disabled={busy}>Delete my account</button>;
}
