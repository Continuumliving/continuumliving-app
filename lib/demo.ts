/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Design Hills demo build.
 *
 * On this branch the app runs without Supabase: every query goes to an
 * in-memory store seeded with Design Hills classes, events and one demo owner.
 * Nothing is read from or written to the live database.
 */
import { madridDateOffsetISO, todayMadridISO } from "./dates";

export const DEMO = true;

type Row = Record<string, any>;

const OWNER_ID = "demo-owner";
const COACH_ID = "demo-coach";
const A = (n: string) => `/img/dh/${n}.webp`;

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

/** Earlier dates this month on the given weekday. */
function pastOn(day: number): string[] {
  const out: string[] = [];
  for (let i = 1; i <= 31; i++) {
    const iso = madridDateOffsetISO(-i);
    if (iso.slice(0, 7) !== todayMadridISO().slice(0, 7)) break;
    if (isoWeekday(iso) === day) out.push(iso);
  }
  return out;
}

function seed(): Record<string, Row[]> {
  const now = new Date().toISOString();
  const cls = (id: string, day: number, time: string, title: string, venue: string, intensity: "high" | "low", image: string, description: string, category: string | null = null): Row => ({
    id, day, time, title, venue, intensity, coach: "Tomash Marko", duration_min: 50, description, active: true, capacity: 6, image, category,
  });
  const STRENGTH = "Compound lifts and power work in small groups of six, every set heart-rate monitored.";
  const PILATES = "Core strength, posture and control on the reformer, in small groups.";
  const YOGA = "Joint mobility, flexibility and breathing. The perfect start of the day.";
  const CIRCUIT = "Intervals on bike, rower and kettlebells. Fitness you feel on the padel court.";
  const BOXING = "Technique, footwork and conditioning in the ring. For beginners and experienced owners.";
  const classes: Row[] = [
    cls("c-mon-am", 1, "07:30", "Strength & Power", "Gym", "high", A("gym_marble"), STRENGTH, "Push"),
    cls("c-mon-pm", 1, "18:30", "Reformer Pilates", "Pilates studio", "low", A("pilates_brunch_w"), PILATES, "Restore"),
    cls("c-tue-am", 2, "07:30", "Yoga & Mobility", "Yoga studio", "low", A("yoga"), YOGA, "Restore"),
    cls("c-tue-pm", 2, "18:30", "Boxing", "Boxing ring", "high", A("boxing"), BOXING, "Push"),
    cls("c-wed-am", 3, "07:30", "Conditioning Circuit", "Gym", "high", A("gym_light"), CIRCUIT, "Push"),
    cls("c-wed-pm", 3, "18:30", "Padel Performance", "Padel courts", "high", A("padel_w"), "Speed, reaction and rotation work on court, then coached play.", "Push"),
    cls("c-thu-am", 4, "07:30", "Reformer Pilates", "Pilates studio", "low", A("pilates_brunch_w"), PILATES, "Restore"),
    cls("c-thu-pm", 4, "18:30", "Strength & Power", "Gym", "high", A("gym_marble"), STRENGTH, "Push"),
    cls("c-fri-am", 5, "07:30", "Boxing", "Boxing ring", "high", A("boxing"), BOXING, "Push"),
    cls("c-fri-pm", 5, "17:30", "Golf Mobility", "Golf simulator", "low", A("golf_w"), "Hip and shoulder mobility for a freer, longer swing.", "Restore"),
    cls("c-sat-am", 6, "08:30", "Trail Run", "La Concha trails", "high", A("trail"), "A guided trail run in the hills above Marbella, at your own pace, coffee after.", "Explore"),
    cls("c-sun-am", 7, "10:00", "Pool Recovery", "Indoor pool", "low", A("pool"), "Easy movement and breathing in the water, followed by the sauna.", "Restore"),
  ];
  const byId = new Map(classes.map((c) => [c.id, c]));

  const events: Row[] = [
    { id: "e-opening", date: "2027-09-18", time: "09:00", title: "Owners Season Opening", venue: "The gardens", host: "Hosted by Design Hills", capacity: 40, kind: "signature", description: "The start of the owners’ event season: a sunrise session in the gardens and a private breakfast.", image: A("front") },
    { id: "e-mtb", date: "2027-10-16", time: "09:00", title: "Mountain Bike Tour", venue: "Sierra de las Nieves", host: "Hosted by Design Hills", capacity: 12, kind: "excursion", description: "Trails through the pines, with views down to the coast.", image: A("mtb_w") },
    { id: "e-olive", date: "2027-11-20", time: "17:00", title: "Olive Oil Tasting", venue: "A family finca", host: "Hosted by Design Hills", capacity: 20, kind: "dining", description: "The new harvest, tasted among the olive trees with bread and local produce.", image: A("olive_w") },
    { id: "e-xmas", date: "2027-12-18", time: "19:30", title: "Christmas Dinner", venue: "Private dining room", host: "Hosted by Design Hills", capacity: 60, kind: "signature", description: "A festive dinner with every owner to celebrate the year together.", image: A("christmas_dinner_dh") },
    { id: "e-padel", date: "2028-01-22", time: "11:00", title: "Padel Tournament", venue: "The owners’ cup", host: "Hosted by Design Hills", capacity: 16, kind: "social", description: "Friendly doubles for every level, lunch after.", image: A("padel_w") },
    { id: "e-ski", date: "2028-02-11", time: "10:00", title: "The Ski Weekend", venue: "Two nights · Sierra Nevada", host: "Hosted by Design Hills", capacity: 16, kind: "signature", description: "Two nights in Sierra Nevada: guided skiing, morning mobility and dinners together.", image: A("ski_w") },
    { id: "e-brunch", date: "2028-03-11", time: "10:00", title: "Pilates & Brunch", venue: "Pilates studio and terrace", host: "Hosted by Design Hills", capacity: 16, kind: "dining", description: "A Pilates class, then a long brunch together on the terrace.", image: A("pilates_brunch_w") },
    { id: "e-bike", date: "2028-04-08", time: "08:30", title: "Road Bike Tour", venue: "Ronda road climb", host: "Hosted by Design Hills", capacity: 12, kind: "excursion", description: "A guided ride into the hills above Marbella, coffee at the top.", image: A("bike_w") },
    { id: "e-dinner", date: "2028-05-19", time: "20:00", title: "Longevity Dinner", venue: "The terrace", host: "Hosted by Design Hills", capacity: 24, kind: "dining", description: "A guest expert and a menu built around recovery and longevity.", image: A("longevity_w") },
    { id: "e-getaway", date: "2028-06-16", time: "10:00", title: "Performance Getaway", venue: "Two nights · Andalusian hills", host: "Hosted by Design Hills", capacity: 14, kind: "signature", description: "Two nights away: daily training, recovery and long dinners in the hills.", image: A("getaway_w") },
    { id: "e-cinema", date: "2028-07-21", time: "20:00", title: "Cinema Evening", venue: "Open-air cinema", host: "Hosted by Design Hills", capacity: 14, kind: "social", description: "A film under the stars for owners, with drinks and a light dinner.", image: A("open_cinema") },
    { id: "e-golf", date: "2028-08-19", time: "07:30", title: "Golf Mobility Morning", venue: "On the course", host: "Hosted by Design Hills", capacity: 12, kind: "workshop", description: "Mobility and rotation work on the course, before the first tee.", image: A("golf_w") },
  ];




  const bookings: Row[] = [];
  let n = 0;
  const book = (classId: string, date: string, attended: boolean | null) =>
    bookings.push({ id: `b-${++n}`, profile_id: OWNER_ID, class_id: classId, session_date: date, created_at: now, attended });
  for (const d of pastOn(1)) book("c-mon-am", d, true);
  for (const d of pastOn(3)) book("c-wed-pm", d, true);
  for (const d of pastOn(4)) book("c-thu-am", d, true);
  book("c-wed-am", nextOn(3, 1), null);
  book("c-fri-pm", nextOn(5, 1), null);
  book("c-sat-am", nextOn(6, 1), null);

  const session_history: Row[] = bookings
    .filter((b) => b.attended)
    .map((b, i) => {
      const c = byId.get(b.class_id)!;
      return { id: `h-${i}`, profile_id: OWNER_ID, class_id: c.id, title: c.title, venue: c.venue, intensity: c.intensity, session_date: b.session_date, completed_at: `${b.session_date}T09:00:00Z` };
    });

  const event_rsvps: Row[] = [{ id: "r-1", profile_id: OWNER_ID, event_id: "e-opening", created_at: now }];

  const profiles: Row[] = [
    { id: OWNER_ID, first_name: "Alexander", last_name: "Whitmore", email: "owner@design-hills-demo.com", development: "designhills", unit_number: "B-12", joined_at: "2026-10-01T10:00:00Z", role: "user" },
  ];

  const m0 = todayMadridISO().slice(0, 7);
  const monthsBack = (k: number) => madridDateOffsetISO(-30 * k).slice(0, 7) + "-05";
  const health_metrics: Row[] = [];
  const series: Array<[string, number[]]> = [
    ["weight", [81.2, 80.1, 79.0, 78.4]],
    ["body_fat", [19.4, 18.3, 17.5, 16.8]],
    ["avg_hr", [134, 131, 129, 128]],
    ["max_hr", [176, 174, 172, 171]],
  ];
  for (const [kind, vals] of series) {
    vals.forEach((v, i) => health_metrics.push({ id: `m-${kind}-${i}`, resident_id: OWNER_ID, kind, value: v, measured_on: monthsBack(3 - i), note: null }));
  }

  const weekly_briefs: Row[] = [
    { id: "wb-1", resident_id: OWNER_ID, week_start: `${m0}-01`, note: "Strong month, Alexander. Your squat is up and your recovery between sets is faster. Body fat is down again, steady and sustainable. Next month we add a second power day and keep Pilates on Wednesday for your back.", focus: "Power · hip mobility for golf", published: true, published_at: now, updated_at: now },
  ];

  const coach_messages: Row[] = [
    { id: "cm-1", resident_id: OWNER_ID, sender_id: COACH_ID, body: "Welcome to Design Hills, Alexander. Your VO₂ max test is booked for Wednesday at 07:30 at the test centre. I will meet you there. Bring water and training clothes.", created_at: madridDateOffsetISO(-12) + "T08:10:00Z", read_at: now },
    { id: "cm-2", resident_id: OWNER_ID, sender_id: OWNER_ID, body: "Perfect, see you there. Could we look at my lower back as well?", created_at: madridDateOffsetISO(-12) + "T09:02:00Z", read_at: now },
    { id: "cm-3", resident_id: OWNER_ID, sender_id: COACH_ID, body: "Great retest this week. Your new plan is in the app, and I added Reformer Pilates on Monday for your back.", created_at: madridDateOffsetISO(-1) + "T17:40:00Z", read_at: null },
  ];

  return { classes, events, bookings, session_history, event_rsvps, profiles, health_metrics, weekly_briefs, coach_messages, health_profiles: [], push_subscriptions: [] };
}

let DB: Record<string, Row[]> | null = null;
const db = () => (DB ??= seed());
let seq = 1000;

const USER = {
  id: OWNER_ID,
  email: "owner@design-hills-demo.com",
  user_metadata: { first_name: "Alexander", last_name: "Whitmore", unit_number: "B-12", development: "designhills" },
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
      data = [{ resident_id: OWNER_ID, consent_at: "2026-10-02T10:00:00Z", goal: "Stronger and leaner, and a pain-free golf season.", intake_date: "2026-10-02", next_review: madridDateOffsetISO(20), coach_notes: null }];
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
