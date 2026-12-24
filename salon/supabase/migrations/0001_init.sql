-- Plateforme de réservation — schéma initial (Postgres 15+, compatible Supabase)
create extension if not exists btree_gist;

create table salons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text,
  tagline text not null default '',
  about text not null default '',
  address text not null default '',
  postal_code text not null default '',
  city text not null default '',
  phone text not null default '',
  email text not null default '',
  instagram text not null default '',
  timezone text not null default 'Europe/Paris',
  buffer_min int not null default 0 check (buffer_min between 0 and 120),
  lead_min int not null default 120 check (lead_min between 0 and 20160),
  max_days int not null default 60 check (max_days between 1 and 365),
  slot_step int not null default 15 check (slot_step in (5, 10, 15, 20, 30, 60)),
  cancel_hours int not null default 24 check (cancel_hours between 0 and 336),
  cancel_policy text not null default '',
  reminder_hours int not null default 24 check (reminder_hours between 1 and 168),
  auto_confirm boolean not null default true,
  -- Incrémenté à chaque changement touchant le planning : sert à la synchronisation des écrans ouverts.
  revision bigint not null default 0,
  created_at timestamptz not null default now()
);

-- Horaires d'ouverture affichés sur le site (information). Les créneaux viennent de working_hours.
create table opening_hours (
  salon_id uuid not null references salons on delete cascade,
  weekday int not null check (weekday between 1 and 7),
  is_open boolean not null default false,
  opens time not null default '09:00',
  closes time not null default '18:00',
  primary key (salon_id, weekday),
  check (opens < closes)
);

create table users (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  email text not null,
  name text not null default '',
  password_hash text not null,
  created_at timestamptz not null default now()
);
create unique index users_email_key on users (lower(email));

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table rate_limits (
  key text primary key,
  hits int not null default 1,
  reset_at timestamptz not null
);

create table stylists (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  name text not null,
  role text not null default '',
  bio text not null default '',
  photo_url text,
  active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  name text not null,
  description text not null default '',
  price_cents int not null check (price_cents >= 0),
  duration_min int not null check (duration_min between 5 and 600),
  photo_url text,
  active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table stylist_services (
  stylist_id uuid not null references stylists on delete cascade,
  service_id uuid not null references services on delete cascade,
  salon_id uuid not null references salons on delete cascade,
  primary key (stylist_id, service_id)
);

-- Semaine type de chaque coiffeur (weekday ISO : 1 = lundi … 7 = dimanche)
create table working_hours (
  stylist_id uuid not null references stylists on delete cascade,
  salon_id uuid not null references salons on delete cascade,
  weekday int not null check (weekday between 1 and 7),
  is_open boolean not null default false,
  starts time not null default '09:00',
  ends time not null default '18:00',
  break_start time,
  break_end time,
  primary key (stylist_id, weekday),
  check (starts < ends),
  check ((break_start is null) = (break_end is null)),
  check (break_start is null or (break_start < break_end and break_start >= starts and break_end <= ends))
);

-- Horaires exceptionnels : remplacent la semaine type pour une date
create table special_hours (
  id uuid primary key default gen_random_uuid(),
  stylist_id uuid not null references stylists on delete cascade,
  salon_id uuid not null references salons on delete cascade,
  day date not null,
  starts time not null,
  ends time not null,
  break_start time,
  break_end time,
  unique (stylist_id, day),
  check (starts < ends),
  check ((break_start is null) = (break_end is null)),
  check (break_start is null or (break_start < break_end and break_start >= starts and break_end <= ends))
);

-- Congés et jours de repos : prioritaires sur tout le reste
create table time_off (
  id uuid primary key default gen_random_uuid(),
  stylist_id uuid not null references stylists on delete cascade,
  salon_id uuid not null references salons on delete cascade,
  first_day date not null,
  last_day date not null,
  reason text not null default '',
  check (first_day <= last_day)
);

-- Indisponibilités ponctuelles : créneaux bloqués à la main
create table blocks (
  id uuid primary key default gen_random_uuid(),
  stylist_id uuid not null references stylists on delete cascade,
  salon_id uuid not null references salons on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text not null default '',
  created_at timestamptz not null default now(),
  check (starts_at < ends_at)
);
create index blocks_range on blocks using gist (stylist_id, tstzrange(starts_at, ends_at));

create table clients (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  first_name text not null,
  last_name text not null default '',
  phone text not null default '',
  email text,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create unique index clients_email_key on clients (salon_id, lower(email)) where email is not null;

create table appointments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  stylist_id uuid not null references stylists,
  service_id uuid references services on delete set null,
  client_id uuid not null references clients on delete cascade,
  service_name text not null,          -- figé à la réservation
  price_cents int not null,            -- figé à la réservation
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  busy_until timestamptz not null,     -- fin + battement entre deux rendez-vous
  status text not null default 'confirmed'
    check (status in ('pending', 'confirmed', 'completed', 'cancelled', 'no_show')),
  comment text not null default '',
  booked_name text not null default '',  -- nom et téléphone saisis lors de cette réservation
  booked_phone text not null default '',
  source text not null default 'online' check (source in ('online', 'admin')),
  manage_token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  request_id uuid unique,              -- idempotence : un double envoi ne crée qu'un rendez-vous
  reminder_sent_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by text check (cancelled_by in ('client', 'salon')),
  created_at timestamptz not null default now(),
  check (starts_at < ends_at and ends_at <= busy_until),
  -- LA garantie anti-double réservation : Postgres refuse deux rendez-vous actifs qui se chevauchent.
  constraint appointments_no_overlap exclude using gist (
    stylist_id with =, tstzrange(starts_at, busy_until) with &&
  ) where (status <> 'cancelled')
);
create index appointments_by_day on appointments (salon_id, starts_at);
create index appointments_by_client on appointments (client_id, starts_at);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  author text not null,
  body text not null,
  rating int not null default 5 check (rating between 1 and 5),
  created_at timestamptz not null default now()
);

create table gallery_photos (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  url text not null,
  alt text not null default '',
  position int not null default 0
);

create table media (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  mime text not null,
  bytes bytea not null,
  created_at timestamptz not null default now()
);

-- Boîte d'envoi : l'e-mail est écrit dans la même transaction que le rendez-vous, puis expédié.
create table emails (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  appointment_id uuid references appointments on delete cascade,
  kind text not null,
  to_email text not null,
  subject text not null,
  html text not null,
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'simulated', 'failed')),
  attempts int not null default 0,
  error text,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index emails_queue on emails (status, created_at);

-- Un rendez-vous et un créneau bloqué ne peuvent pas se chevaucher. Les deux gardes verrouillent
-- la ligne du coiffeur : deux écritures simultanées passent donc l'une après l'autre.
create function guard_appointment() returns trigger language plpgsql as $$
begin
  if new.status = 'cancelled' then return new; end if;
  if tg_op = 'UPDATE' and old.status <> 'cancelled' and new.stylist_id = old.stylist_id
     and new.starts_at = old.starts_at and new.ends_at = old.ends_at then
    return new;
  end if;
  perform 1 from stylists where id = new.stylist_id for update;
  if exists (select 1 from blocks b where b.stylist_id = new.stylist_id
             and tstzrange(b.starts_at, b.ends_at) && tstzrange(new.starts_at, new.ends_at)) then
    raise exception 'slot is blocked' using errcode = 'BLK01';
  end if;
  return new;
end $$;
create trigger guard_appointment before insert or update on appointments
  for each row execute function guard_appointment();

create function guard_block() returns trigger language plpgsql as $$
begin
  perform 1 from stylists where id = new.stylist_id for update;
  if exists (select 1 from appointments a where a.stylist_id = new.stylist_id and a.status <> 'cancelled'
             and tstzrange(a.starts_at, a.ends_at) && tstzrange(new.starts_at, new.ends_at)) then
    raise exception 'block overlaps an appointment' using errcode = 'BLK02';
  end if;
  return new;
end $$;
create trigger guard_block before insert or update on blocks
  for each row execute function guard_block();

create function bump_revision() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    update salons set revision = revision + 1 where id = old.salon_id;
    return old;
  end if;
  update salons set revision = revision + 1 where id = new.salon_id;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['appointments', 'blocks', 'working_hours', 'special_hours', 'time_off', 'services', 'stylists', 'stylist_services'] loop
    execute format('create trigger bump_revision after insert or update or delete on %I for each row execute function bump_revision()', t);
  end loop;
  -- Supabase expose les tables par son API publique : RLS sans aucune politique = accès refusé.
  -- Seul le serveur de l'application, connecté en propriétaire, lit et écrit.
  foreach t in array array['salons', 'opening_hours', 'users', 'sessions', 'rate_limits', 'stylists', 'services',
    'stylist_services', 'working_hours', 'special_hours', 'time_off', 'blocks', 'clients', 'appointments',
    'reviews', 'gallery_photos', 'media', 'emails'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
