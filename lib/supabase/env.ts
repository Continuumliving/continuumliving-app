/**
 * The Tyrian database has its own setting names on purpose: the hosting
 * project also holds the settings of the general Continuum app, and the
 * Tyrian app must never read or write that database.
 * Both values are public by design (they ship to every browser); the
 * database rules decide what each person can see.
 */
function clean(v: string | undefined): string {
  return (v ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

export function supabaseUrl(): string {
  let u = clean(process.env.NEXT_PUBLIC_TYRIAN_SUPABASE_URL);
  if (!u) return "";
  if (!/^https?:\/\//.test(u)) u = `https://${u}`;
  return u.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
}

export function supabaseAnonKey(): string {
  return clean(process.env.NEXT_PUBLIC_TYRIAN_SUPABASE_KEY).replace(/\s+/g, "");
}
