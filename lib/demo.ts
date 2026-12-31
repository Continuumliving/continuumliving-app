/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Without its own database settings (NEXT_PUBLIC_TYRIAN_SUPABASE_URL) the app
 * runs as a demo: every query goes to an in-memory store seeded with Tyrian
 * classes, events and one demo owner. With the settings it is the real app.
 */
import { madridDateOffsetISO, todayMadridISO } from "./dates";
import { supabaseUrl } from "./supabase/env";

export const DEMO = supabaseUrl() === "";

type Row = Record<string, any>;

const OWNER_ID = "demo-owner";
const COACH_ID = "demo-coach";
const A = (n: string) => `/img/tyrian/${n}-43.webp`;

function isoWeekday(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
  return wd === 0 ? 7 : wd;
}

/** Next date (today included) that falls on the given weekday 1..7. */
function nextOn(day: number, skip = 0): string {
  for (let i = skip; i < skip + 14; i++) {
    const iso = madridDateOffsetISO(i);
    if (isoWeekday(iso) === day) return iso;
  }
  return madridDateOffsetISO(0);
}

/** Earlier dates this quarter on the given weekday, newest first. Now and then a class is missed. */
function pastOn(day: number): string[] {
  const out: string[] = [];
  const [y, m] = todayMadridISO().split("-").map(Number);
  const start = `${y}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, "0")}-01`;
  let n = 0;
  for (let i = 1; i <= 92; i++) {
    const iso = madridDateOffsetISO(-i);
    if (iso < start) break;
    if (isoWeekday(iso) === day && (n++ + day) % 5 !== 4) out.push(iso);
  }
  return out;
}

function seed(): Record<string, Row[]> {
  const now = new Date().toISOString();
  const cls = (id: string, day: number, time: string, title: string, venue: string, intensity: "high" | "low", image: string, description: string, category: string | null = null): Row => ({
    id, day, time, title, venue, intensity, coach: "Tomash Marko", duration_min: 50, description, active: true, capacity: 6, image, category,
  });
  const classes: Row[] = [
    cls("c-mon", 1, "08:30", "Conditioning", "Gym", "high", A("runner"), "Intervals and steady work on the rower, bike and treadmill. Trains the heart and raises VO₂ max.", "Heart"),
    cls("c-tue", 2, "08:30", "Strength, lower body", "Gym", "high", A("lower"), "Squats, lunges and step-ups. Strong legs keep you active and steady on your feet.", "Strength"),
    cls("c-wed", 3, "08:30", "Yoga", "Garden terrace", "low", A("terrace"), "Mobility, balance and breathing. The recovery day of the week.", "Mobility"),
    cls("c-thu", 4, "08:30", "Strength, upper body", "Gym", "high", A("upper"), "Pushing, pulling and carrying. For the back, shoulders and grip.", "Strength"),
    cls("c-fri", 5, "08:30", "Pilates", "Pilates studio", "low", A("pilates"), "Slow, controlled work for the core, the spine and posture.", "Core"),
    { max_guests: 3, ...cls("c-sun", 7, "09:30", "Social Run", "Along the coast", "low", A("coast"), "Run or walk at an easy pace, with your neighbours and guests. We start and end at Tyrian, with time for coffee.", "Together"), capacity: 20, duration_min: 45 },
  ];
  const byId = new Map(classes.map((c) => [c.id, c]));

  const events: Row[] = [
    { id: "e-road", date: "2027-09-18", time: "08:30", title: "Road Bike Tour", venue: "Ronda road", host: "Continuum Living", capacity: 12, kind: "excursion", description: "A guided ride into the hills, with coffee at the top.", image: A("road") },
    { id: "e-heat", date: "2027-10-16", time: "10:00", title: "Heat & Cold Therapy", venue: "Thermal area", host: "Continuum Living", capacity: 12, kind: "workshop", description: "A workshop on sauna and cold water: how long, how often, and what it does for sleep and recovery.", image: A("coldwater") },
    { id: "e-row", date: "2027-11-20", time: "10:00", title: "Rowing Challenge", venue: "Gym", host: "Continuum Living", capacity: 12, kind: "social", description: "Teams of two on the rowers. Short distances, for every level.", image: A("rowers") },
    { id: "e-xmas", date: "2027-12-17", time: "19:30", title: "Christmas Cinema Night", venue: "Private cinema", host: "Continuum Living", capacity: 24, kind: "social", description: "A Christmas film with your neighbours, with drinks and small bites.", image: A("cinema") },
    { id: "e-hyrox", date: "2028-01-22", time: "09:30", title: "Hyrox Team Day", venue: "Gym", host: "Continuum Living", capacity: 16, kind: "social", description: "Run and train in teams of two, station by station. Every level can join.", image: A("gym") },
    { id: "e-laconcha", date: "2028-02-12", time: "09:00", title: "La Concha Hike", venue: "Sierra Blanca", host: "Continuum Living", capacity: 16, kind: "social", description: "To the top of La Concha with a mountain guide, with the whole coast below you. For owners with a good basic fitness.", image: A("laconcha") },
    { id: "e-brunch", date: "2028-08-19", time: "10:00", title: "Pilates & Brunch", venue: "Garden terrace", host: "Continuum Living", capacity: 16, kind: "dining", description: "A Pilates class in the garden, then a long brunch together.", image: A("garden") },
    { id: "e-sound", date: "2028-05-19", time: "20:00", title: "Floating Sound Bath", venue: "Indoor pool", host: "Continuum Living", capacity: 12, kind: "workshop", description: "You lie on a floating mat in the warm pool, while live singing bowls fill the room.", image: A("water") },
    { id: "e-challenge", date: "2028-06-17", time: "10:00", title: "Gym Challenge Day", venue: "Gym", host: "Continuum Living", capacity: 20, kind: "social", description: "Six stations, small teams and a coach at every step. You start with neighbours and finish as a team.", image: A("challenge") },
    { id: "e-longevity", date: "2028-07-14", time: "19:00", title: "Longevity Workshop", venue: "Lobby lounge", host: "Continuum Living", capacity: 20, kind: "workshop", description: "A relaxed evening with your coach: what VO₂ max, heart rate and muscle mass say about how you age.", image: A("lobby") },
    { id: "e-swim", date: "2028-03-18", time: "10:00", title: "Swim Technique Morning", venue: "Indoor pool", host: "Continuum Living", capacity: 10, kind: "workshop", description: "A coach in the water and small groups. Swim easier, breathe better and feel the difference in one morning.", image: A("pool") },
    { id: "e-golf", date: "2028-04-08", time: "10:00", title: "Golf Mobility Morning", venue: "Golf simulator", host: "Continuum Living", capacity: 8, kind: "workshop", description: "Hip and back mobility for a freer swing, then straight into the simulator to feel the difference.", image: A("golfsim") },
  ];

  const bookings: Row[] = [];
  let n = 0;
  const book = (classId: string, date: string, attended: boolean | null) =>
    bookings.push({ id: `b-${++n}`, profile_id: OWNER_ID, class_id: classId, session_date: date, created_at: now, attended });
  for (const [k, id] of [[1, "c-mon"], [3, "c-wed"], [4, "c-thu"], [7, "c-sun"]] as Array<[number, string]>) for (const d of pastOn(k)) book(id, d, true);
  book("c-wed", nextOn(3, 1), null);
  book("c-thu", nextOn(4, 1), null);
  book("c-sun", nextOn(7, 1), null);

  const session_history: Row[] = bookings
    .filter((b) => b.attended)
    .map((b, i) => {
      const c = byId.get(b.class_id)!;
      return { id: `h-${i}`, profile_id: OWNER_ID, class_id: c.id, title: c.title, venue: c.venue, intensity: c.intensity, session_date: b.session_date, completed_at: `${b.session_date}T09:00:00Z` };
    });

  const event_rsvps: Row[] = [{ id: "r-1", profile_id: OWNER_ID, event_id: "e-road", created_at: now }];

  const profiles: Row[] = [
    { id: OWNER_ID, first_name: "Alexander", last_name: "Whitmore", email: "owner@tyrian-demo.com", development: "tyrian", unit_number: "B-12", joined_at: "2026-01-12T10:00:00Z", role: "user" },
  ];

  const q0 = (() => { const [y, m] = todayMadridISO().split("-").map(Number); return `${y}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, "0")}-01`; })();
  const monthsBack = (k: number) => madridDateOffsetISO(-91 * k).slice(0, 7) + "-05";
  const health_metrics: Row[] = [];
  const series: Array<[string, number[]]> = [
    ["wellness_age", [54, 52, 50, 48]],
    ["vo2max", [40.6, 41.8, 44.1, 45.7]],
    ["grip", [35, 37, 39, 41]],
    ["weight", [81.2, 80.1, 79.0, 78.4]],
    ["body_fat", [19.4, 18.3, 17.5, 16.8]],
    ["avg_hr", [134, 131, 129, 128]],
    ["max_hr", [176, 174, 172, 171]],
  ];
  for (const [kind, vals] of series) {
    vals.forEach((v, i) => health_metrics.push({ id: `m-${kind}-${i}`, resident_id: OWNER_ID, kind, value: v, measured_on: monthsBack(3 - i), note: null }));
  }

  const weekly_briefs: Row[] = [
    { id: "wb-1", resident_id: OWNER_ID, week_start: q0, note: "Your fitness is up and you recover faster, Alexander. The yoga helps: your hips move better than in your first test. Next quarter we build leg strength.", focus: "Leg strength on Tuesday, and Pilates on Friday for your back.", published: true, published_at: now, updated_at: now },
  ];

  const coach_messages: Row[] = [
    { id: "cm-1", resident_id: OWNER_ID, sender_id: COACH_ID, body: "Good morning, Alexander. Your new VO₂ max test is booked for Wednesday at 09:00 at the test centre. I will meet you there. Bring water and training clothes.", created_at: madridDateOffsetISO(-12) + "T08:10:00Z", read_at: now },
    { id: "cm-2", resident_id: OWNER_ID, sender_id: OWNER_ID, body: "Perfect, see you there. Could we look at my lower back as well?", created_at: madridDateOffsetISO(-12) + "T09:02:00Z", read_at: now },
    { id: "cm-3", resident_id: OWNER_ID, sender_id: COACH_ID, body: "Your new Health Brief is ready. Try Pilates on Friday, it will help your back.", created_at: madridDateOffsetISO(-1) + "T17:40:00Z", read_at: null },
  ];

  return { classes, events, bookings, session_history, event_rsvps, profiles, health_metrics, weekly_briefs, coach_messages, health_profiles: [], private_sessions: [], push_subscriptions: [] };
}

let DB: Record<string, Row[]> | null = null;
const db = () => (DB ??= seed());
let seq = 1000;

const USER = {
  id: OWNER_ID,
  email: "owner@tyrian-demo.com",
  user_metadata: { first_name: "Alexander", last_name: "Whitmore", unit_number: "B-12", development: "tyrian" },
};

class Query implements PromiseLike<any> {
  private filters: Array<(r: Row) => boolean> = [];
  private sort: { col: string; asc: boolean } | null = null;
  private max: number | null = null;
  private mode: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private payload: any = null;
  private one: "single" | "maybe" | null = null;
  private join = false;

  constructor(private table: string) {}

  select(cols?: string) { if (cols && /class:classes/.test(cols)) this.join = true; return this; }
  eq(c: string, v: any) { this.filters.push((r) => r[c] === v); return this; }
  neq(c: string, v: any) { this.filters.push((r) => r[c] !== v); return this; }
  gte(c: string, v: any) { this.filters.push((r) => r[c] >= v); return this; }
  lte(c: string, v: any) { this.filters.push((r) => r[c] <= v); return this; }
  gt(c: string, v: any) { this.filters.push((r) => r[c] > v); return this; }
  lt(c: string, v: any) { this.filters.push((r) => r[c] < v); return this; }
  in(c: string, vs: any[]) { this.filters.push((r) => vs.includes(r[c])); return this; }
  is(c: string, v: any) { this.filters.push((r) => (r[c] ?? null) === v); return this; }
  filter() { return this; }
  order(c: string, o?: { ascending?: boolean }) { this.sort = { col: c, asc: o?.ascending !== false }; return this; }
  limit(n: number) { this.max = n; return this; }
  range(_a: number, b: number) { this.max = b + 1; return this; }
  single() { this.one = "single"; return this; }
  maybeSingle() { this.one = "maybe"; return this; }
  insert(p: any) { this.mode = "insert"; this.payload = p; return this; }
  update(p: any) { this.mode = "update"; this.payload = p; return this; }
  upsert(p: any) { this.mode = "upsert"; this.payload = p; return this; }
  delete() { this.mode = "delete"; return this; }

  then<T1 = any, T2 = never>(ok?: ((v: any) => T1 | PromiseLike<T1>) | null, bad?: ((e: any) => T2 | PromiseLike<T2>) | null) {
    return Promise.resolve(this.run()).then(ok, bad);
  }

  private run(): { data: any; error: any; count?: number } {
    const store = (db()[this.table] ??= []);
    let rows: Row[] = [];
    const now = new Date().toISOString();
    if (this.mode === "insert" || this.mode === "upsert") {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload];
      for (const p of list) {
        const ix = p.id ? store.findIndex((r) => r.id === p.id) : -1;
        if (ix >= 0) { store[ix] = { ...store[ix], ...p }; rows.push(store[ix]); continue; }
        const row = { id: `x-${++seq}`, created_at: now, ...p };
        if (this.table === "bookings") row.attended = null;
        if (this.table === "coach_messages") row.read_at = null;
        if (this.table === "private_sessions") row.status = "requested";
        store.push(row);
        rows.push(row);
      }
    } else if (this.mode === "update") {
      for (const r of store) if (this.filters.every((f) => f(r))) { Object.assign(r, this.payload); rows.push(r); }
    } else if (this.mode === "delete") {
      for (let i = store.length - 1; i >= 0; i--) if (this.filters.every((f) => f(store[i]))) rows.push(...store.splice(i, 1));
    } else {
      rows = store.filter((r) => this.filters.every((f) => f(r)));
      if (this.sort) {
        const { col, asc } = this.sort;
        rows = rows.slice().sort((a, b) => (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0) * (asc ? 1 : -1));
      }
      if (this.max != null) rows = rows.slice(0, this.max);
      if (this.join) {
        const cls = db().classes;
        rows = rows.map((r) => ({ ...r, class: cls.find((c) => c.id === r.class_id) ?? null }));
      }
    }
    const out = rows.map((r) => ({ ...r }));
    if (this.one) {
      if (!out.length && this.one === "single") return { data: null, error: { message: "No rows" } };
      return { data: out[0] ?? null, error: null };
    }
    return { data: out, error: null, count: out.length };
  }
}

function rpc(name: string, args: Record<string, any> = {}): Promise<{ data: any; error: any }> {
  const d = db();
  let data: any = null;
  switch (name) {
    case "class_booking_counts": {
      const out: Array<{ class_id: string; session_date: string; n: number }> = [];
      for (let i = 0; i <= 13; i++) {
        const iso = madridDateOffsetISO(i);
        for (const c of d.classes.filter((c) => c.day === isoWeekday(iso))) {
          const base = (c.id.length + i) % 4 + 1;
          const mine = d.bookings.filter((b) => b.class_id === c.id && b.session_date === iso).length;
          out.push({ class_id: c.id, session_date: iso, n: Math.min(c.capacity, base + mine) });
        }
      }
      data = out.filter((r) => (!args.p_from || r.session_date >= args.p_from) && (!args.p_to || r.session_date <= args.p_to));
      break;
    }
    case "event_rsvp_counts":
      data = d.events.map((e, i) => ({ event_id: e.id, n: Math.min(e.capacity - 1, Math.round(e.capacity * [0.2, 0.5, 0.4, 0.35, 0.55, 0.3, 0.45, 0.25, 0.4, 0.3, 0.5, 0.2][i % 12]) + d.event_rsvps.filter((r) => r.event_id === e.id).length) }));
      break;
    case "my_health_profile":
      data = [{ resident_id: OWNER_ID, consent_at: "2026-01-13T10:00:00Z", goal: "Fit, strong and free of back pain.", intake_date: "2026-01-13", next_review: madridDateOffsetISO(20), coach_notes: null }];
      break;
    case "my_unread_count":
      data = d.coach_messages.filter((m) => m.resident_id === OWNER_ID && m.sender_id !== OWNER_ID && !m.read_at).length;
      break;
    case "mark_thread_read":
      for (const m of d.coach_messages) if (m.sender_id !== OWNER_ID) m.read_at = m.read_at ?? new Date().toISOString();
      data = null;
      break;
    default:
      data = null;
  }
  return Promise.resolve({ data, error: null });
}

const ok = (data: any = {}) => Promise.resolve({ data, error: null });

/** A stand-in for the Supabase client, covering what this app uses. */
export function demoClient(): any {
  return {
    from: (t: string) => new Query(t),
    rpc,
    auth: {
      getUser: () => ok({ user: USER }),
      getSession: () => ok({ session: { user: USER } }),
      signInWithPassword: () => ok({ user: USER, session: { user: USER } }),
      signUp: () => ok({ user: USER, session: { user: USER } }),
      signOut: () => ok(),
      resetPasswordForEmail: () => ok(),
      updateUser: () => ok({ user: USER }),
      verifyOtp: () => ok({ user: USER }),
      exchangeCodeForSession: () => ok({ session: { user: USER } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    channel: () => ({ on() { return this; }, subscribe() { return this; }, unsubscribe() {} }),
    removeChannel: () => {},
  };
}
