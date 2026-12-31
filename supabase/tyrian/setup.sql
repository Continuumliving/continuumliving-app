-- ============================================================
-- Tyrian owners' app: complete database setup.
-- Run ONCE, in the SQL editor of a NEW, EMPTY Supabase project.
-- The last result shows the coach's personal sign-up code.
--
-- Who may do what (enforced by the database, not by the app):
--   * an account can only be made with a personal invitation code
--   * owners see and change only their own data
--   * the coach (role = admin) runs classes, events, requests, briefs
--   * health data needs the owner's own consent, which only the
--     owner can give, and withdrawing it deletes the data
-- ============================================================
begin;

create type intensity  as enum ('high', 'low');
create type event_kind as enum ('dining', 'social', 'workshop', 'excursion', 'signature');
create type app_role   as enum ('user', 'admin');

-- ------------------------------------------------------------ people
create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  first_name  text not null default '' check (char_length(first_name) <= 80),
  last_name   text not null default '' check (char_length(last_name) <= 80),
  email       text not null,
  development text not null default 'tyrian',
  unit_number text not null default '—',
  joined_at   timestamptz not null default now(),
  role        app_role not null default 'user'
);

create function is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create table invitations (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique check (email = lower(trim(email)) and position('@' in email) > 1),
  code        text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  first_name  text not null default '' check (char_length(first_name) <= 80),
  last_name   text not null default '' check (char_length(last_name) <= 80),
  unit_number text not null default '—' check (char_length(unit_number) <= 40),
  role        app_role not null default 'user',
  created_at  timestamptz not null default now(),
  used_at     timestamptz
);

-- No valid invitation, no account. Name, home and role come from the
-- invitation, never from what the visitor typed.
create function handle_new_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv invitations%rowtype;
begin
  select * into inv from invitations
   where email = lower(trim(new.email))
     and code = upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')))
     and used_at is null
   for update;
  if not found then
    raise exception 'invitation required';
  end if;
  insert into profiles (id, first_name, last_name, email, unit_number, role)
  values (
    new.id,
    coalesce(nullif(inv.first_name, ''), left(trim(coalesce(new.raw_user_meta_data ->> 'first_name', '')), 80)),
    coalesce(nullif(inv.last_name, ''),  left(trim(coalesce(new.raw_user_meta_data ->> 'last_name', '')), 80)),
    inv.email, inv.unit_number, inv.role
  );
  update invitations set used_at = now() where id = inv.id;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_auth_user();

-- ------------------------------------------------------------ classes
create table classes (
  id           uuid primary key default gen_random_uuid(),
  day          smallint not null check (day between 1 and 7),   -- 1 = Monday, 7 = Sunday
  "time"       text not null check ("time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  title        text not null,
  venue        text not null,
  intensity    intensity not null,
  coach        text not null,
  duration_min integer not null check (duration_min > 0),
  description  text not null default '',
  active       boolean not null default true,
  capacity     integer not null default 6 check (capacity > 0),
  max_guests   integer not null default 0 check (max_guests between 0 and 10),
  image        text,
  category     text,
  created_at   timestamptz not null default now()
);
create index classes_day_time_idx on classes (day, "time");

create table bookings (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references profiles(id) on delete cascade,
  class_id     uuid not null references classes(id) on delete cascade,
  session_date date not null,
  guests       integer not null default 0 check (guests >= 0),
  attended     boolean,
  attended_at  timestamptz,
  created_at   timestamptz not null default now(),
  unique (profile_id, class_id, session_date)
);
create index bookings_session_idx on bookings (class_id, session_date);

create function session_start(p_date date, p_time text) returns timestamptz
language sql immutable as $$ select (p_date + p_time::time) at time zone 'Europe/Madrid' $$;

-- One place per person; the class row is locked so that two people
-- can never take the last place at the same moment.
create function guard_booking() returns trigger
language plpgsql security definer set search_path = public as $$
declare c classes%rowtype; taken int;
begin
  select * into c from classes where id = new.class_id for update;
  if not found or not c.active then raise exception 'class not available'; end if;
  if extract(isodow from new.session_date) <> c.day then raise exception 'class is not on this day'; end if;
  if new.guests > c.max_guests then raise exception 'too many guests'; end if;
  if not is_admin() then
    if session_start(new.session_date, c."time") <= now() then raise exception 'class has started'; end if;
    if new.session_date > (now() at time zone 'Europe/Madrid')::date + 14 then raise exception 'too far ahead'; end if;
    new.attended := null; new.attended_at := null;
  end if;
  select coalesce(sum(1 + guests), 0) into taken from bookings
   where class_id = new.class_id and session_date = new.session_date;
  if taken + 1 + new.guests > c.capacity then raise exception 'class at capacity'; end if;
  return new;
end $$;
create trigger bookings_guard before insert on bookings for each row execute function guard_booking();

create table session_history (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid unique references bookings(id) on delete set null,
  profile_id   uuid not null references profiles(id) on delete cascade,
  class_id     uuid references classes(id) on delete set null,
  title        text not null,
  venue        text not null,
  intensity    intensity not null,
  session_date date not null,
  completed_at timestamptz not null default now()
);

-- history holds only sessions the coach marked as attended
create function log_attendance() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.attended is true and old.attended is distinct from true then
    insert into session_history (booking_id, profile_id, class_id, title, venue, intensity, session_date)
    select new.id, new.profile_id, c.id, c.title, c.venue, c.intensity, new.session_date from classes c where c.id = new.class_id
    on conflict (booking_id) do nothing;
  elsif new.attended is distinct from true and old.attended is true then
    delete from session_history where booking_id = new.id;
  end if;
  return new;
end $$;
create trigger bookings_attendance after update of attended on bookings for each row execute function log_attendance();

-- totals only, never who
create function class_booking_counts(p_from date, p_to date)
returns table (class_id uuid, session_date date, n integer)
language sql security definer set search_path = public stable as $$
  select b.class_id, b.session_date, sum(1 + b.guests)::int from bookings b
   where auth.uid() is not null and b.session_date between p_from and p_to
   group by b.class_id, b.session_date;
$$;

-- ------------------------------------------------------------ private sessions
create table private_sessions (
  id             uuid primary key default gen_random_uuid(),
  resident_id    uuid not null references profiles(id) on delete cascade,
  kind           text not null default 'private' check (kind in ('private', 'catch_up')),
  missed_title   text check (char_length(missed_title) <= 120),
  missed_date    date,
  preferred_date date not null,
  part_of_day    text not null check (part_of_day in ('Morning', 'Afternoon', 'Evening')),
  place          text not null check (char_length(place) between 1 and 60),
  focus          text not null check (char_length(focus) between 1 and 60),
  status         text not null default 'requested' check (status in ('requested', 'confirmed', 'declined', 'cancelled')),
  session_date   date,
  session_time   text check (session_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (status <> 'confirmed' or (session_date is not null and session_time is not null))
);
create index private_sessions_resident_idx on private_sessions (resident_id, created_at desc);

-- ------------------------------------------------------------ events
create table events (
  id          uuid primary key default gen_random_uuid(),
  date        date not null,
  "time"      text not null check ("time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  title       text not null,
  venue       text not null,
  host        text not null,
  capacity    integer not null check (capacity > 0),
  kind        event_kind not null,
  description text not null default '',
  image       text,
  created_at  timestamptz not null default now()
);
create index events_date_idx on events (date);

create table event_rsvps (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  event_id   uuid not null references events(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (profile_id, event_id)
);
create index event_rsvps_event_idx on event_rsvps (event_id);

create function guard_rsvp() returns trigger
language plpgsql security definer set search_path = public as $$
declare e events%rowtype;
begin
  select * into e from events where id = new.event_id for update;
  if not found then raise exception 'event not available'; end if;
  if session_start(e.date, e."time") <= now() then raise exception 'event has started'; end if;
  if (select count(*) from event_rsvps where event_id = new.event_id) >= e.capacity then raise exception 'event at capacity'; end if;
  return new;
end $$;
create trigger event_rsvps_guard before insert on event_rsvps for each row execute function guard_rsvp();

create function event_rsvp_counts() returns table (event_id uuid, n integer)
language sql security definer set search_path = public stable as $$
  select r.event_id, count(*)::int from event_rsvps r where auth.uid() is not null group by r.event_id;
$$;

-- ------------------------------------------------------------ messages
create table coach_messages (
  id          uuid primary key default gen_random_uuid(),
  resident_id uuid not null references profiles(id) on delete cascade,
  sender_id   uuid not null references profiles(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
create index coach_messages_thread_idx on coach_messages (resident_id, created_at);

create function stamp_message() returns trigger language plpgsql as $$
begin new.created_at := clock_timestamp(); new.read_at := null; return new; end $$;
create trigger coach_messages_stamp before insert on coach_messages for each row execute function stamp_message();

create function mark_thread_read(p_resident uuid) returns void
language sql security definer set search_path = public as $$
  update coach_messages set read_at = now()
   where resident_id = p_resident and read_at is null and sender_id <> auth.uid()
     and (p_resident = auth.uid() or is_admin());
$$;

create function my_unread_count() returns integer
language sql security definer set search_path = public stable as $$
  select case when is_admin()
    then (select count(*)::int from coach_messages where read_at is null and sender_id = resident_id)
    else (select count(*)::int from coach_messages where resident_id = auth.uid() and read_at is null and sender_id <> auth.uid())
  end;
$$;

-- A request, a confirmation and a refusal all land in the conversation.
create function guard_private_session() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.resident_id is distinct from auth.uid() and not is_admin() then raise exception 'not allowed'; end if;
    if new.preferred_date < (now() at time zone 'Europe/Madrid')::date then raise exception 'date has passed'; end if;
    if (select count(*) from private_sessions where resident_id = new.resident_id and status = 'requested') >= 3 then
      raise exception 'too many open requests';
    end if;
    new.status := 'requested'; new.session_date := null; new.session_time := null;
    new.created_at := now();
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger private_sessions_guard before insert or update on private_sessions for each row execute function guard_private_session();

create function announce_private_session() returns trigger
language plpgsql security definer set search_path = public as $$
declare who uuid := auth.uid(); msg text;
begin
  if tg_op = 'INSERT' then
    msg := case when new.kind = 'catch_up'
      then format('I %s %s%s. Could I catch up', case when new.missed_date >= (now() at time zone 'Europe/Madrid')::date then 'cannot make' else 'missed' end, coalesce(new.missed_title, 'a class'), coalesce(' on ' || to_char(new.missed_date, 'FMDD FMMonth'), ''))
      else 'I would like a private session' end
      || format(' on %s, in the %s? Place: %s. Focus: %s.', to_char(new.preferred_date, 'FMDay FMDD FMMonth'), lower(new.part_of_day), lower(new.place), lower(new.focus));
    who := new.resident_id;
  elsif new.status = 'confirmed' and (old.status <> 'confirmed' or old.session_date <> new.session_date or old.session_time <> new.session_time) then
    msg := format('Your private session is confirmed: %s at %s. Place: %s.', to_char(new.session_date, 'FMDay FMDD FMMonth'), new.session_time, lower(new.place));
  elsif new.status = 'declined' and old.status <> 'declined' then
    msg := format('I cannot make %s. Send me a message and we will find another time.', to_char(new.preferred_date, 'FMDay FMDD FMMonth'));
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then
    msg := 'The private session is cancelled.';
  end if;
  if msg is not null and who is not null then
    insert into coach_messages (resident_id, sender_id, body) values (new.resident_id, who, msg);
  end if;
  return new;
end $$;
create trigger private_sessions_announce after insert or update on private_sessions for each row execute function announce_private_session();

create function cancel_private_session(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update private_sessions set status = 'cancelled'
   where id = p_id and resident_id = auth.uid() and status in ('requested', 'confirmed');
$$;

-- ------------------------------------------------------------ notifications
create table push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  -- only the browsers' own push services, so the server never calls another address
  endpoint   text not null unique check (endpoint ~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);

create function push_targets_for_thread(p_resident uuid) returns table (endpoint text, p256dh text, auth text)
language sql security definer set search_path = public stable as $$
  select s.endpoint, s.p256dh, s.auth from push_subscriptions s join profiles p on p.id = s.profile_id
   where (auth.uid() = p_resident and p.role = 'admin' and s.profile_id <> auth.uid())
      or (is_admin() and auth.uid() <> p_resident and s.profile_id = p_resident);
$$;

create function drop_push_endpoint(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint and auth.uid() is not null;
$$;

-- ------------------------------------------------------------ health
create table health_profiles (
  resident_id uuid primary key references profiles(id) on delete cascade,
  consent_at  timestamptz,
  goal        text check (char_length(goal) <= 300),
  intake_date date,
  next_review date,
  coach_notes text check (char_length(coach_notes) <= 4000),
  updated_at  timestamptz not null default now()
);

create table health_metrics (
  id          uuid primary key default gen_random_uuid(),
  resident_id uuid not null references profiles(id) on delete cascade,
  kind        text not null check (kind in ('wellness_age','vo2max','grip','muscle','body_fat','weight','avg_hr','max_hr')),
  value       numeric not null check (value > 0 and value < 1000),
  measured_on date not null default current_date,
  note        text check (char_length(note) <= 300),
  created_at  timestamptz not null default now()
);
create index health_metrics_resident_idx on health_metrics (resident_id, kind, measured_on);

-- one Health Brief per quarter; week_start is the first day of that quarter
create table weekly_briefs (
  id           uuid primary key default gen_random_uuid(),
  resident_id  uuid not null references profiles(id) on delete cascade,
  week_start   date not null,
  note         text not null default '' check (char_length(note) <= 4000),
  focus        text not null default '' check (char_length(focus) <= 1000),
  published    boolean not null default false,
  published_at timestamptz,
  updated_at   timestamptz not null default now(),
  unique (resident_id, week_start)
);

create function has_consent(p_resident uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from health_profiles where resident_id = p_resident and consent_at is not null)
     and (p_resident = auth.uid() or is_admin());
$$;

-- nobody can give consent for somebody else, not even the coach
create function guard_consent() returns trigger language plpgsql as $$
begin
  if auth.uid() is distinct from new.resident_id then
    new.consent_at := case when tg_op = 'UPDATE' then old.consent_at else null end;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger health_profiles_consent before insert or update on health_profiles for each row execute function guard_consent();

create function give_health_consent() returns void
language sql security definer set search_path = public as $$
  insert into health_profiles (resident_id, consent_at) values (auth.uid(), now())
  on conflict (resident_id) do update set consent_at = coalesce(health_profiles.consent_at, now());
$$;

create function withdraw_health_consent() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from health_metrics  where resident_id = auth.uid();
  delete from weekly_briefs   where resident_id = auth.uid();
  delete from health_profiles where resident_id = auth.uid();
end $$;

create function my_health_profile() returns table (consent_at timestamptz, goal text, intake_date date, next_review date)
language sql security definer set search_path = public stable as $$
  select consent_at, goal, intake_date, next_review from health_profiles where resident_id = auth.uid();
$$;

-- an owner can remove the account and everything that belongs to it
create function delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or is_admin() then raise exception 'not allowed'; end if;
  delete from invitations where email = (select email from profiles where id = auth.uid());
  delete from auth.users where id = auth.uid();
end $$;

-- ------------------------------------------------------------ access rules
do $$ declare t text; begin
  foreach t in array array['profiles','invitations','classes','bookings','session_history','private_sessions','events',
                           'event_rsvps','coach_messages','push_subscriptions','health_profiles','health_metrics','weekly_briefs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
end $$;

grant select on profiles, classes, bookings, session_history, private_sessions, events, event_rsvps,
  coach_messages, push_subscriptions, health_profiles, health_metrics, weekly_briefs, invitations to authenticated;
grant update (first_name, last_name) on profiles to authenticated;
grant insert, delete on invitations to authenticated;
grant insert, update, delete on classes, events, health_profiles, weekly_briefs to authenticated;
grant insert, delete on bookings, event_rsvps, health_metrics, push_subscriptions to authenticated;
grant update (attended, attended_at) on bookings to authenticated;
grant insert on private_sessions, coach_messages to authenticated;
grant update (status, session_date, session_time) on private_sessions to authenticated;

create policy p_read   on profiles for select to authenticated using (id = auth.uid() or is_admin());
create policy p_update on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy inv_read   on invitations for select to authenticated using (is_admin());
create policy inv_insert on invitations for insert to authenticated with check (is_admin() and role = 'user' and used_at is null);
create policy inv_delete on invitations for delete to authenticated using (is_admin() and role = 'user');

create policy c_read  on classes for select to authenticated using (active or is_admin());
create policy c_write on classes for all to authenticated using (is_admin()) with check (is_admin());

create policy b_read   on bookings for select to authenticated using (profile_id = auth.uid() or is_admin());
create policy b_insert on bookings for insert to authenticated with check (profile_id = auth.uid());
create policy b_update on bookings for update to authenticated using (is_admin()) with check (is_admin());
create policy b_delete on bookings for delete to authenticated using (
  is_admin() or (profile_id = auth.uid() and attended is null
    and exists (select 1 from classes c where c.id = class_id and session_start(session_date, c."time") > now())));

create policy h_read on session_history for select to authenticated using (profile_id = auth.uid() or is_admin());

create policy ps_read   on private_sessions for select to authenticated using (resident_id = auth.uid() or is_admin());
create policy ps_insert on private_sessions for insert to authenticated with check (resident_id = auth.uid());
create policy ps_update on private_sessions for update to authenticated using (is_admin()) with check (is_admin());

create policy e_read  on events for select to authenticated using (true);
create policy e_write on events for all to authenticated using (is_admin()) with check (is_admin());

create policy r_read   on event_rsvps for select to authenticated using (profile_id = auth.uid() or is_admin());
create policy r_insert on event_rsvps for insert to authenticated with check (profile_id = auth.uid());
create policy r_delete on event_rsvps for delete to authenticated using (profile_id = auth.uid() or is_admin());

create policy m_read   on coach_messages for select to authenticated using (resident_id = auth.uid() or is_admin());
create policy m_insert on coach_messages for insert to authenticated with check (sender_id = auth.uid() and (resident_id = auth.uid() or is_admin()));

create policy push_read   on push_subscriptions for select to authenticated using (profile_id = auth.uid());
create policy push_insert on push_subscriptions for insert to authenticated with check (profile_id = auth.uid());
create policy push_delete on push_subscriptions for delete to authenticated using (profile_id = auth.uid());

create policy hp_all on health_profiles for all to authenticated using (is_admin()) with check (is_admin());

create policy hm_read   on health_metrics for select to authenticated using (resident_id = auth.uid() or is_admin());
create policy hm_insert on health_metrics for insert to authenticated with check (is_admin() and has_consent(resident_id));
create policy hm_delete on health_metrics for delete to authenticated using (is_admin());

create policy wb_read   on weekly_briefs for select to authenticated using ((resident_id = auth.uid() and published) or is_admin());
create policy wb_insert on weekly_briefs for insert to authenticated with check (is_admin() and has_consent(resident_id));
create policy wb_update on weekly_briefs for update to authenticated using (is_admin()) with check (is_admin() and has_consent(resident_id));
create policy wb_delete on weekly_briefs for delete to authenticated using (is_admin());

-- functions: nothing for visitors who are not signed in
do $$ declare f text; begin
  foreach f in array array[
    'is_admin()', 'handle_new_auth_user()', 'session_start(date,text)', 'guard_booking()', 'log_attendance()', 'guard_rsvp()',
    'guard_private_session()', 'announce_private_session()', 'stamp_message()', 'guard_consent()',
    'class_booking_counts(date,date)', 'event_rsvp_counts()', 'mark_thread_read(uuid)', 'my_unread_count()',
    'cancel_private_session(uuid)', 'push_targets_for_thread(uuid)', 'drop_push_endpoint(text)', 'has_consent(uuid)',
    'give_health_consent()', 'withdraw_health_consent()', 'my_health_profile()', 'delete_my_account()'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    'is_admin()', 'session_start(date,text)', 'class_booking_counts(date,date)', 'event_rsvp_counts()', 'mark_thread_read(uuid)',
    'my_unread_count()', 'cancel_private_session(uuid)', 'push_targets_for_thread(uuid)', 'drop_push_endpoint(text)',
    'has_consent(uuid)', 'give_health_consent()', 'withdraw_health_consent()', 'my_health_profile()', 'delete_my_account()'] loop
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- ------------------------------------------------------------ programme
insert into classes (day, "time", title, venue, intensity, coach, duration_min, capacity, max_guests, category, image, description) values
  (1, '08:30', 'Conditioning',         'Gym',             'high', 'Tomash Marko', 50,  6, 0, 'Heart',    '/img/tyrian/runner-43.webp',  'Intervals and steady work on the rower, bike and treadmill. Trains the heart and raises VO₂ max.'),
  (2, '08:30', 'Strength, lower body', 'Gym',             'high', 'Tomash Marko', 50,  6, 0, 'Strength', '/img/tyrian/lower-43.webp',   'Squats, lunges and step-ups. Strong legs keep you active and steady on your feet.'),
  (3, '08:30', 'Yoga',                 'Garden terrace',  'low',  'Specialist',   50,  6, 0, 'Mobility', '/img/tyrian/terrace-43.webp', 'Mobility, balance and breathing. The recovery day of the week.'),
  (4, '08:30', 'Strength, upper body', 'Gym',             'high', 'Tomash Marko', 50,  6, 0, 'Strength', '/img/tyrian/upper-43.webp',   'Pushing, pulling and carrying. For the back, shoulders and grip.'),
  (5, '08:30', 'Pilates',              'Pilates studio',  'low',  'Specialist',   50,  6, 0, 'Core',     '/img/tyrian/pilates-43.webp', 'Slow, controlled work for the core, the spine and posture.'),
  (7, '09:30', 'Social Run',           'Along the coast', 'low',  'Tomash Marko', 45, 20, 3, 'Together', '/img/tyrian/coast-43.webp',   'An easy 5K with your neighbours and guests. We start and end at Tyrian, with coffee and smoothies in the lobby.');

insert into events (date, "time", title, venue, host, capacity, kind, image, description) values
  ('2027-09-18', '08:30', 'Road Bike Tour',          'Ronda road',      'Continuum Living', 12, 'excursion', '/img/tyrian/road-43.webp',      'A guided ride into the hills, with coffee at the top.'),
  ('2027-10-16', '10:00', 'Heat & Cold Therapy',     'Thermal area',    'Continuum Living', 12, 'workshop',  '/img/tyrian/coldwater-43.webp', 'A workshop on sauna and cold water: how long, how often, and what it does for sleep and recovery.'),
  ('2027-11-20', '10:00', 'Rowing Challenge',        'Gym',             'Continuum Living', 12, 'social',    '/img/tyrian/rowers-43.webp',    'Teams of two on the rowers. Short distances, for every level.'),
  ('2027-12-17', '19:30', 'Christmas Cinema Night',  'Private cinema',  'Continuum Living', 24, 'social',    '/img/tyrian/cinema-43.webp',    'A Christmas film with your neighbours, with drinks and small bites.'),
  ('2028-01-22', '09:30', 'Hyrox Team Day',          'Gym',             'Continuum Living', 16, 'social',    '/img/tyrian/gym-43.webp',       'Run and train in teams of two, station by station. Every level can join.'),
  ('2028-02-12', '09:00', 'La Concha Hike',          'Sierra Blanca',   'Continuum Living', 16, 'social',    '/img/tyrian/laconcha-43.webp',  'To the top of La Concha with a mountain guide, with the whole coast below you. For owners with a good basic fitness.'),
  ('2028-03-18', '10:00', 'Swim Technique Morning',  'Indoor pool',     'Continuum Living', 10, 'workshop',  '/img/tyrian/pool-43.webp',      'A coach in the water and small groups. Swim easier, breathe better and feel the difference in one morning.'),
  ('2028-04-08', '10:00', 'Golf Mobility Morning',   'Golf simulator',  'Continuum Living',  8, 'workshop',  '/img/tyrian/golfsim-43.webp',   'Hip and back mobility for a freer swing, then straight into the simulator to feel the difference.'),
  ('2028-05-19', '20:00', 'Floating Sound Bath',     'Indoor pool',     'Continuum Living', 12, 'workshop',  '/img/tyrian/water-43.webp',     'You lie on a floating mat in the warm pool, while live singing bowls fill the room.'),
  ('2028-06-17', '10:00', 'Gym Challenge Day',       'Gym',             'Continuum Living', 20, 'social',    '/img/tyrian/challenge-43.webp', 'Six stations, small teams and a coach at every step. You start with neighbours and finish as a team.'),
  ('2028-07-14', '19:00', 'Longevity Workshop',      'Lobby lounge',    'Continuum Living', 20, 'workshop',  '/img/tyrian/lobby-43.webp',     'A relaxed evening with your coach: what VO₂ max, heart rate and muscle mass say about how you age.'),
  ('2028-08-19', '10:00', 'Pilates & Brunch',        'Garden terrace',  'Continuum Living', 16, 'dining',    '/img/tyrian/garden-43.webp',    'A Pilates class in the garden, then a long brunch together.');

-- ------------------------------------------------------------ the coach
insert into invitations (email, first_name, last_name, role) values ('tomash@continuumliving.eu', 'Tomash', 'Marko', 'admin');

commit;

select 'Your personal sign-up code (keep it private)' as note, email, code from invitations where role = 'admin';
