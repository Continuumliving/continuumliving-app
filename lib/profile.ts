import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { ProfileRow } from "./types";

async function selectProfileById(
  supabase: SupabaseClient,
  uid: string,
): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", uid)
    .maybeSingle();
  if (error) throw error;
  return (data ?? null) as ProfileRow | null;
}

export async function fetchMyProfile(
  supabase: SupabaseClient,
): Promise<ProfileRow | null> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return null;
  return selectProfileById(supabase, uid);
}

/** The profile of the signed-in user. The database makes it at sign-up, from the invitation. */
export async function ensureMyProfile(
  supabase: SupabaseClient,
  prefetchedUser?: User | null,
): Promise<ProfileRow | null> {
  if (!prefetchedUser) return fetchMyProfile(supabase);
  return selectProfileById(supabase, prefetchedUser.id);
}

export function isAdmin(profile: ProfileRow | null): boolean {
  return profile?.role === "admin";
}
