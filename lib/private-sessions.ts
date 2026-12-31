import type { SupabaseClient } from "@supabase/supabase-js";
import type { PrivateSessionRow } from "./types";
import { formatLongDate } from "./dates";

export const PRIVATE_KEY = "continuum:private";

export type PrivateRequestInput = Pick<
  PrivateSessionRow,
  "resident_id" | "kind" | "missed_title" | "missed_date" | "preferred_date" | "part_of_day" | "place" | "focus"
>;

export async function fetchPrivateSessions(sb: SupabaseClient, residentId?: string): Promise<PrivateSessionRow[]> {
  let q = sb.from("private_sessions").select("*");
  if (residentId) q = q.eq("resident_id", residentId);
  const { data, error } = await q.order("created_at", { ascending: false }).limit(200);
  if (error) throw error;
  return (data ?? []) as PrivateSessionRow[];
}

/** The database writes the matching message in the coach conversation. */
export async function requestPrivateSession(sb: SupabaseClient, input: PrivateRequestInput): Promise<void> {
  const { error } = await sb.from("private_sessions").insert(input).select("id").single();
  if (error) throw error;
}

export function privateWhen(p: PrivateSessionRow): string {
  return p.status === "confirmed" && p.session_date
    ? `${formatLongDate(p.session_date)} · ${p.session_time}`
    : `${formatLongDate(p.preferred_date)} · ${p.part_of_day.toLowerCase()}`;
}
