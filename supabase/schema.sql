-- GRAND MARATHON 2027 – Namma Uzhavargal Foundation
-- Safe upgrade script for existing Supabase project.
-- Preserves all existing tables and registration records.
-- Run this entire file in Supabase Dashboard > SQL Editor > New query.

create extension if not exists pgcrypto;

-- 1. Core tables (created only if missing)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.sponsors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Supporting Partners',
  tier text not null default 'Supporting Partners',
  website_url text default '',
  amount numeric(12,2) not null default 0,
  contact_name text default '',
  phone text default '',
  email text default '',
  status text not null default 'Confirmed',
  notes text default '',
  logo_url text not null default '',
  show_on_site boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  registration_code text unique,
  name text not null,
  dob date,
  age integer,
  gender text default '',
  phone text not null,
  email text default '',
  institution_type text not null default 'Individual / Public',
  institution text not null default '',
  course text not null default '',
  district text not null,
  state text not null default 'Tamil Nadu',
  pincode text default '',
  address text not null default '',
  guardian text default '',
  emergency text default '',
  emergency_person text default '',
  blood_group text default '',
  marathon_category text not null default '5 KM Marathon',
  t_shirt_size text not null default '',
  payment_ref text default '',
  upi_paid boolean not null default false,
  payment_status text not null default 'pending' check (payment_status in ('pending','confirmed','failed')),
  parent_consent boolean not null default false,
  t_shirt_distributed boolean not null default false,
  certificate_issued boolean not null default false,
  reservation_expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.volunteers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  mobile text not null,
  email text default '',
  district text not null,
  interest text not null,
  availability text not null,
  status text not null default 'pending' check (status in ('pending','approved','assigned')),
  notes text default '',
  created_at timestamptz not null default now()
);

-- 2. Non-destructive column upgrades for existing databases
alter table public.sponsors add column if not exists category text not null default 'Supporting Partners';
alter table public.sponsors add column if not exists tier text not null default 'Supporting Partners';
alter table public.sponsors add column if not exists website_url text default '';
alter table public.sponsors add column if not exists amount numeric(12,2) not null default 0;
alter table public.sponsors add column if not exists contact_name text default '';
alter table public.sponsors add column if not exists phone text default '';
alter table public.sponsors add column if not exists email text default '';
alter table public.sponsors add column if not exists status text not null default 'Confirmed';
alter table public.sponsors add column if not exists notes text default '';
alter table public.sponsors add column if not exists logo_url text not null default '';
alter table public.sponsors add column if not exists show_on_site boolean not null default false;

alter table public.registrations add column if not exists registration_code text;
alter table public.registrations add column if not exists age integer;
alter table public.registrations add column if not exists gender text default '';
alter table public.registrations add column if not exists institution_type text not null default 'Individual / Public';
alter table public.registrations add column if not exists institution text not null default '';
alter table public.registrations add column if not exists course text not null default '';
alter table public.registrations add column if not exists state text not null default 'Tamil Nadu';
alter table public.registrations add column if not exists pincode text default '';
alter table public.registrations add column if not exists address text not null default '';
alter table public.registrations add column if not exists emergency text default '';
alter table public.registrations add column if not exists emergency_person text default '';
alter table public.registrations add column if not exists blood_group text default '';
alter table public.registrations add column if not exists marathon_category text not null default '5 KM Marathon';
alter table public.registrations add column if not exists t_shirt_size text not null default '';
alter table public.registrations add column if not exists parent_consent boolean not null default false;
alter table public.registrations add column if not exists t_shirt_distributed boolean not null default false;
alter table public.registrations add column if not exists certificate_issued boolean not null default false;
alter table public.registrations add column if not exists payment_status text not null default 'pending';
alter table public.registrations add column if not exists reservation_expires_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'registrations_registration_code_key'
  ) and not exists (
    select 1 from pg_indexes where schemaname = 'public' and tablename = 'registrations' and indexdef ilike '%unique%registration_code%'
  ) then
    alter table public.registrations add constraint registrations_registration_code_key unique (registration_code);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'registrations_payment_status_check'
  ) then
    alter table public.registrations
      add constraint registrations_payment_status_check
      check (payment_status in ('pending','confirmed','failed'));
  end if;
end $$;

-- Helpful indexes for filtering & sorting in Admin Dashboard
create index if not exists registrations_category_idx on public.registrations (marathon_category);
create index if not exists registrations_district_idx on public.registrations (district);
create index if not exists registrations_created_at_idx on public.registrations (created_at desc);

-- 3. Role helper
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin'); $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 4. Explicit Data API grants & Row Level Security
grant select on table public.site_settings, public.sponsors to anon, authenticated;
grant select, insert, update, delete on table public.site_settings, public.sponsors, public.registrations, public.volunteers to authenticated;
grant select on table public.profiles to authenticated;

alter table public.profiles enable row level security;
alter table public.site_settings enable row level security;
alter table public.sponsors enable row level security;
alter table public.registrations enable row level security;
alter table public.volunteers enable row level security;

drop policy if exists "profile self read" on public.profiles;
drop policy if exists "public read site settings" on public.site_settings;
drop policy if exists "admin manage site settings" on public.site_settings;
drop policy if exists "public read confirmed sponsors" on public.sponsors;
drop policy if exists "admin manage sponsors" on public.sponsors;
drop policy if exists "public submit registration" on public.registrations;
drop policy if exists "admin read registrations" on public.registrations;
drop policy if exists "admin update registrations" on public.registrations;
drop policy if exists "admin delete registrations" on public.registrations;
drop policy if exists "admin read volunteers" on public.volunteers;
drop policy if exists "admin update volunteers" on public.volunteers;
drop policy if exists "admin delete volunteers" on public.volunteers;

create policy "profile self read" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "public read site settings" on public.site_settings for select to anon, authenticated using (true);
create policy "admin manage site settings" on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public read confirmed sponsors" on public.sponsors for select to anon, authenticated using (show_on_site = true or public.is_admin());
create policy "admin manage sponsors" on public.sponsors for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin read registrations" on public.registrations for select to authenticated using (public.is_admin());
create policy "admin update registrations" on public.registrations for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete registrations" on public.registrations for delete to authenticated using (public.is_admin());
create policy "admin read volunteers" on public.volunteers for select to authenticated using (public.is_admin());
create policy "admin update volunteers" on public.volunteers for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete volunteers" on public.volunteers for delete to authenticated using (public.is_admin());

-- 5. Seed & cleanly upgrade site_settings to GRAND MARATHON 2027 (without overwriting custom marathon edits)
insert into public.site_settings(id,data) values (
  1,
  jsonb_build_object(
    'logo_url', '/logo.jpg',
    'hero_image_url', '/hero-marathon.jpg',
    'title', 'GRAND MARATHON 2027',
    'tagline', 'RUN FOR FITNESS. RUN FOR UNITY. RUN FOR A BETTER TOMORROW.',
    'organiser', 'Namma Uzhavargal Foundation',
    'date', 'Monday, 7 June 2027',
    'reporting_time', 'To be announced by Organiser',
    'flagoff_time', 'To be announced by Organiser',
    'time', 'To be announced by Organiser',
    'venue', 'Sri Amman Kalaiarangam, Near Kombanai Pudur Bus Stop, Kolathupalayam, Erode – 638152, Tamil Nadu',
    'district', 'Erode District, Tamil Nadu',
    'fee', '499',
    'target', '1000',
    'about', 'Organized by Namma Uzhavargal Foundation in celebration of World Environment Day 2027 (6 June 2027), GRAND MARATHON 2027 on 7 June 2027 brings men, women, boys, girls, students, working professionals, and senior citizens together — 1.5 KM Awareness Walk (₹299), 3 KM Awareness Run (₹499), 5 KM Marathon Run (₹499) & 10 KM Cash Prize Pro (₹599) with Top 3 Cash Prizes!',
    'inclusions', 'Official Event T-Shirt • Finisher Certificate • Refreshments / Food • Marathon Participation Benefits',
    'eligibility', 'Open to EVERYONE! Men, women, boys, girls, school & college students, working professionals, senior citizens, beginners and experienced runners. Parent/guardian consent is required for participants under 18 years.',
    'contact_email', 'contact@nammauzhavargalfoundation.org',
    'contact_phone', '+91 93448 28072',
    'whatsapp_number', '+91 93448 28072',
    'instagram_url', '',
    'maps_url', 'https://www.google.com/search?kgmid=%2Fg%2F1q62gzt3j',
    'founder_name', 'Founder – Namma Uzhavargal Foundation',
    'founder_contact', '+91 93448 28072',
    'lead_coordinator_name', 'Lead Coordinator – Grand Marathon 2027',
    'lead_coordinator_contact', '+91 93448 28072',
    'event_organizer_name', 'Vidhyakar S',
    'event_organizer_contact', '+91 88078 07243',
    'upi_id', 'nitheeshyuvaraj0@okhdfcbank',
    'qr_url', '/upi-qr.png',
    'registration_open', 'true',
    'payment_enabled', 'true',
    'tshirt_deadline', '2027-05-01'
  )
) on conflict (id) do nothing;

update public.site_settings
set data = data
  || case
    when coalesce(data->>'title', '') ilike '%YOGA%'
      or coalesce(data->>'venue', '') ilike '%Thamarai%'
      or coalesce(data->>'venue', '') ilike '%GRK Mahal%'
      or coalesce(data->>'date', '') ilike '%February%'
      or coalesce(data->>'title', '') = ''
    then jsonb_build_object(
      'title', 'GRAND MARATHON 2027',
      'tagline', 'RUN FOR FITNESS. RUN FOR UNITY. RUN FOR A BETTER TOMORROW.',
      'hero_image_url', '/hero-marathon.jpg',
      'date', 'Monday, 7 June 2027',
      'venue', 'Sri Amman Kalaiarangam, Near Kombanai Pudur Bus Stop, Kolathupalayam, Erode – 638152, Tamil Nadu',
      'maps_url', 'https://www.google.com/search?kgmid=%2Fg%2F1q62gzt3j',
      'reporting_time', 'To be announced by Organiser',
      'flagoff_time', 'To be announced by Organiser',
      'time', 'To be announced by Organiser',
      'target', '1000',
      'about', 'Organized by Namma Uzhavargal Foundation in celebration of World Environment Day 2027 (6 June 2027), GRAND MARATHON 2027 on 7 June 2027 brings men, women, boys, girls, students, working professionals, and senior citizens together — 1.5 KM Awareness Walk (₹299), 3 KM Awareness Run (₹499), 5 KM Marathon Run (₹499) & 10 KM Cash Prize Pro (₹599) with Top 3 Cash Prizes!',
      'inclusions', 'Official Event T-Shirt • Finisher Certificate • Refreshments / Food • Marathon Participation Benefits',
      'eligibility', 'Open to EVERYONE! Men, women, boys, girls, school & college students, working professionals, senior citizens, beginners and experienced runners. Parent/guardian consent is required for participants under 18 years.',
      'lead_coordinator_name', 'Lead Coordinator – Grand Marathon 2027',
      'tshirt_deadline', '2027-05-01'
    )
    else '{}'::jsonb
  end
where id = 1;

-- Sync legacy confirmed rows
update public.registrations
set payment_status = 'confirmed'
where upi_paid = true and payment_status <> 'confirmed';

-- Prevent duplicate UTR / payment references on active/confirmed registrations
do $$
begin
  create unique index if not exists registrations_unique_payment_ref_idx
  on public.registrations (lower(trim(payment_ref)))
  where coalesce(trim(payment_ref), '') <> '' and payment_status <> 'failed';
exception
  when unique_violation then
    raise notice 'Skipped unique payment_ref index due to legacy duplicates; submit_registration still blocks new duplicates.';
end $$;

-- 6. Atomic database-side Registration ID sequence & reset logic
-- Format: MY27-000001, MY27-000002, MY27-000003...
-- Rule: When 0 registrations (or 0 assigned MY27 codes) remain, next ID resets automatically to MY27-000001.
alter table public.registrations alter column registration_code drop not null;
alter table public.registrations alter column registration_code drop default;

create sequence if not exists public.registration_code_seq minvalue 1 start 1;
alter sequence public.registration_code_seq minvalue 1;

-- Backfill any existing rows missing a registration_code while preserving all existing valid IDs
with max_existing as (
  select coalesce(max(substring(registration_code from 6)::bigint), 0) as base_num
  from public.registrations
  where registration_code ~ '^MY27-[0-9]+$'
),
numbered as (
  select id, row_number() over (order by created_at, id) as rn
  from public.registrations
  where registration_code is null
    and coalesce(payment_status, 'pending') <> 'failed'
)
update public.registrations r
set registration_code = 'MY27-' || lpad((max_existing.base_num + numbered.rn)::text, 6, '0')
from numbered, max_existing
where r.id = numbered.id;

select setval(
  'public.registration_code_seq',
  greatest(coalesce((select max(substring(registration_code from 6)::bigint) from public.registrations where registration_code ~ '^MY27-[0-9]+$'), 0), 1),
  exists(select 1 from public.registrations where registration_code ~ '^MY27-[0-9]+$')
);

create or replace function public.assign_registration_code()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  is_failed boolean;
  next_num bigint;
begin
  is_failed := (coalesce(new.payment_status, 'pending') = 'failed' and coalesce(new.upi_paid, false) = false);

  -- Failed payments do not consume an active registration ID
  if is_failed then
    new.registration_code := null;
    return new;
  end if;

  if new.registration_code is null or trim(new.registration_code) = '' then
    perform pg_advisory_xact_lock(20270207);

    -- If no registrations with MY27-* exist, restart cleanly from 1 (MY27-000001).
    -- Otherwise increment sequentially from max existing code so simultaneous inserts never collide.
    select coalesce(max(substring(registration_code from 6)::bigint), 0) + 1
      into next_num
      from public.registrations
      where registration_code ~ '^MY27-[0-9]+$';

    perform setval('public.registration_code_seq', next_num, true);
    new.registration_code := 'MY27-' || lpad(next_num::text, 6, '0');
  end if;

  return new;
end;
$$;

drop trigger if exists registrations_assign_code on public.registrations;
create trigger registrations_assign_code
before insert or update on public.registrations
for each row execute function public.assign_registration_code();

create or replace function public.sync_registration_code_seq_on_delete()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  max_num bigint;
begin
  select coalesce(max(substring(registration_code from 6)::bigint), 0)
    into max_num
    from public.registrations
    where registration_code ~ '^MY27-[0-9]+$';
  perform setval('public.registration_code_seq', greatest(max_num, 1), max_num > 0);
  return null;
end;
$$;

drop trigger if exists registrations_sync_code_on_delete on public.registrations;
create trigger registrations_sync_code_on_delete
after delete on public.registrations
for each statement execute function public.sync_registration_code_seq_on_delete();

-- 7. Public stats & live ID preview RPC
create or replace function public.get_registration_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  total_cnt bigint;
  confirmed_cnt bigint;
  reserved_cnt bigint;
  max_cap integer := 0;
  highest_num bigint;
  next_reg_code text;
begin
  select
    case
      when coalesce(data->>'target', '') ~ '^[0-9]+$' then (data->>'target')::integer
      else 0
    end
  into max_cap
  from public.site_settings
  where id = 1;

  select
    count(*) filter (where payment_status <> 'failed'),
    count(*) filter (where payment_status = 'confirmed' or upi_paid = true),
    count(*) filter (where payment_status = 'pending' and upi_paid = false)
  into total_cnt, confirmed_cnt, reserved_cnt
  from public.registrations;

  select coalesce(max(substring(registration_code from 6)::bigint), 0)
    into highest_num
    from public.registrations
    where registration_code ~ '^MY27-[0-9]+$';

  next_reg_code := 'MY27-' || lpad((highest_num + 1)::text, 6, '0');

  return jsonb_build_object(
    'total_count', total_cnt,
    'confirmed_count', confirmed_cnt,
    'reserved_count', reserved_cnt,
    'max_capacity', coalesce(max_cap, 0),
    'available_slots', case when coalesce(max_cap, 0) > 0 then greatest(0, max_cap - total_cnt) else -1 end,
    'highest_registration_code', case when highest_num > 0 then 'MY27-' || lpad(highest_num::text, 6, '0') else 'NONE' end,
    'next_registration_code', next_reg_code
  );
end;
$$;
revoke all on function public.get_registration_stats() from public;
grant execute on function public.get_registration_stats() to anon, authenticated;

-- 8. Secure public registration RPC
do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'submit_registration'
  loop
    execute 'drop function if exists ' || fn.sig;
  end loop;
end $$;

create or replace function public.submit_registration(
  p_name text,
  p_dob date,
  p_gender text,
  p_phone text,
  p_email text,
  p_institution text,
  p_course text,
  p_district text,
  p_guardian text,
  p_emergency text,
  p_payment_ref text,
  p_t_shirt_size text,
  p_parent_consent boolean,
  p_institution_type text default 'Individual / Public',
  p_age integer default null,
  p_state text default 'Tamil Nadu',
  p_address text default '',
  p_emergency_person text default '',
  p_blood_group text default '',
  p_category text default '5 KM Marathon Run',
  p_pincode text default ''
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  new_code text;
  is_open text;
  pay_on text;
  deadline_date date;
  max_cap integer := 0;
  active_cnt bigint;
  phone_tail text;
  clean_utr text;
  calc_age integer;
begin
  perform pg_advisory_xact_lock(20270207);

  select
    data->>'registration_open',
    coalesce(data->>'payment_enabled', 'true'),
    coalesce((data->>'tshirt_deadline')::date, date '2027-05-01'),
    case when coalesce(data->>'target', '') ~ '^[0-9]+$' then (data->>'target')::integer else 0 end
  into is_open, pay_on, deadline_date, max_cap
  from public.site_settings where id = 1;

  if coalesce(is_open, 'true') <> 'true' then
    raise exception 'Registrations are currently closed.';
  end if;
  if current_date > coalesce(deadline_date, date '2027-05-01') then
    raise exception 'The registration deadline has passed.';
  end if;

  if coalesce(max_cap, 0) > 0 then
    select count(*) into active_cnt from public.registrations where payment_status <> 'failed';
    if active_cnt >= max_cap then
      raise exception 'Registration capacity has been reached.';
    end if;
  end if;

  if p_t_shirt_size not in ('XS','S','M','L','XL','XXL') then
    raise exception 'Select a valid T-shirt size (XS, S, M, L, XL, XXL).';
  end if;
  if coalesce(trim(p_name),'') = '' or coalesce(trim(p_phone),'') = '' or coalesce(trim(p_emergency),'') = '' or coalesce(trim(p_category),'') = '' then
    raise exception 'Please complete all required participant, category, and emergency contact details.';
  end if;
  if pay_on = 'true' and coalesce(trim(p_payment_ref),'') = '' then
    raise exception 'Please complete payment and enter your payment reference / UTR.';
  end if;

  calc_age := coalesce(p_age, case when p_dob is not null then extract(year from age(date '2027-06-07', p_dob))::integer else null end);
  if calc_age is not null and calc_age < 18 and coalesce(p_parent_consent, false) is not true then
    raise exception 'Parent or guardian consent is required for participants under 18 years.';
  end if;
  if coalesce(p_parent_consent, false) is not true then
    raise exception 'Please confirm the marathon declaration and waiver.';
  end if;

  clean_utr := lower(trim(coalesce(p_payment_ref, '')));
  if clean_utr <> '' and clean_utr not like 'free-%' and exists (
    select 1 from public.registrations
    where lower(trim(payment_ref)) = clean_utr
      and payment_status <> 'failed'
  ) then
    raise exception 'This payment reference / UTR has already been submitted.';
  end if;

  phone_tail := right(regexp_replace(p_phone, '[^0-9]', '', 'g'), 10);
  if exists (
    select 1 from public.registrations
    where lower(trim(name)) = lower(trim(p_name))
      and right(regexp_replace(phone, '[^0-9]', '', 'g'), 10) = phone_tail
      and lower(trim(marathon_category)) = lower(trim(p_category))
      and payment_status <> 'failed'
  ) then
    raise exception 'This participant is already registered for the selected marathon category.';
  end if;

  insert into public.registrations(
    name, dob, age, gender, phone, email,
    institution_type, institution, course,
    district, state, pincode, address,
    guardian, emergency, emergency_person, blood_group,
    marathon_category, payment_ref, upi_paid, payment_status,
    t_shirt_size, parent_consent, t_shirt_distributed, certificate_issued
  ) values (
    trim(p_name),
    p_dob,
    calc_age,
    coalesce(nullif(trim(p_gender), ''), 'Male'),
    trim(p_phone),
    coalesce(trim(p_email), ''),
    coalesce(nullif(trim(p_institution_type), ''), 'Individual / Public'),
    coalesce(trim(p_institution), ''),
    coalesce(nullif(trim(p_course), ''), trim(p_category)),
    coalesce(trim(p_district), ''),
    coalesce(nullif(trim(p_state), ''), 'Tamil Nadu'),
    coalesce(trim(p_pincode), ''),
    coalesce(trim(p_address), ''),
    coalesce(nullif(trim(p_guardian), ''), nullif(trim(p_emergency_person), ''), trim(p_emergency)),
    trim(p_emergency),
    coalesce(nullif(trim(p_emergency_person), ''), nullif(trim(p_guardian), ''), ''),
    coalesce(trim(p_blood_group), ''),
    trim(p_category),
    coalesce(nullif(trim(p_payment_ref), ''), 'DIRECT-' || upper(substr(gen_random_uuid()::text, 1, 8))),
    false,
    case when pay_on = 'true' then 'pending' else 'confirmed' end,
    p_t_shirt_size,
    true,
    false,
    false
  ) returning coalesce(registration_code, '') into new_code;

  return new_code;
end;
$$;
revoke all on function public.submit_registration(text,date,text,text,text,text,text,text,text,text,text,text,boolean,text,integer,text,text,text,text,text,text) from public;
grant execute on function public.submit_registration(text,date,text,text,text,text,text,text,text,text,text,text,boolean,text,integer,text,text,text,text,text,text) to anon, authenticated;

-- 9. Public volunteer registration RPC
do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'submit_volunteer'
  loop
    execute 'drop function if exists ' || fn.sig;
  end loop;
end $$;

create or replace function public.submit_volunteer(
  p_full_name text,
  p_mobile text,
  p_email text default '',
  p_district text default '',
  p_interest text default '',
  p_availability text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
  phone_tail text;
begin
  if coalesce(trim(p_full_name), '') = '' or coalesce(trim(p_mobile), '') = '' or coalesce(trim(p_district), '') = '' then
    raise exception 'Please enter your full name, mobile number, and district.';
  end if;

  phone_tail := right(regexp_replace(p_mobile, '[^0-9]', '', 'g'), 10);
  if length(phone_tail) < 10 then
    raise exception 'Please enter a valid 10-digit mobile number.';
  end if;

  if exists (
    select 1 from public.volunteers
    where right(regexp_replace(mobile, '[^0-9]', '', 'g'), 10) = phone_tail
  ) then
    raise exception 'A volunteer application with this mobile number already exists.';
  end if;

  insert into public.volunteers(full_name, mobile, email, district, interest, availability, status)
  values (
    trim(p_full_name),
    trim(p_mobile),
    coalesce(trim(p_email), ''),
    trim(p_district),
    coalesce(nullif(trim(p_interest), ''), 'Route & Runner Support'),
    coalesce(nullif(trim(p_availability), ''), 'Race Day'),
    'pending'
  ) returning id into new_id;

  return new_id;
end;
$$;
revoke all on function public.submit_volunteer(text,text,text,text,text,text) from public;
grant execute on function public.submit_volunteer(text,text,text,text,text,text) to anon, authenticated;

-- 10. Public pass lookup by mobile number and/or DOB
do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'lookup_registration_passes'
  loop
    execute 'drop function if exists ' || fn.sig;
  end loop;
end $$;

create or replace function public.lookup_registration_passes(
  p_phone text default '',
  p_dob date default null
)
returns table (
  registration_code text,
  name text,
  dob date,
  age integer,
  gender text,
  phone text,
  institution_type text,
  institution text,
  course text,
  district text,
  state text,
  pincode text,
  address text,
  guardian text,
  emergency text,
  emergency_person text,
  blood_group text,
  marathon_category text,
  t_shirt_size text,
  payment_ref text,
  upi_paid boolean,
  payment_status text,
  t_shirt_distributed boolean,
  certificate_issued boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  digits text;
  phone_tail text;
begin
  digits := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if digits <> '' and length(digits) < 10 then
    raise exception 'Enter a valid 10-digit mobile number.';
  end if;
  if digits = '' and p_dob is null then
    raise exception 'Enter your mobile number or date of birth.';
  end if;
  phone_tail := case when digits = '' then '' else right(digits, 10) end;

  return query
  select
    coalesce(r.registration_code, '')::text,
    r.name,
    r.dob,
    r.age,
    r.gender,
    r.phone,
    r.institution_type,
    r.institution,
    r.course,
    r.district,
    r.state,
    r.pincode,
    r.address,
    r.guardian,
    r.emergency,
    r.emergency_person,
    r.blood_group,
    r.marathon_category,
    r.t_shirt_size,
    r.payment_ref,
    r.upi_paid,
    r.payment_status,
    r.t_shirt_distributed,
    r.certificate_issued,
    r.created_at
  from public.registrations r
  where (phone_tail = '' or right(regexp_replace(r.phone, '[^0-9]', '', 'g'), 10) = phone_tail)
    and (p_dob is null or r.dob = p_dob)
  order by r.created_at desc;
end;
$$;
revoke all on function public.lookup_registration_passes(text,date) from public;
grant execute on function public.lookup_registration_passes(text,date) to anon, authenticated;

-- 11. Public QR verification endpoint
create or replace function public.verify_registration_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec record;
  clean_code text := upper(trim(coalesce(p_code, '')));
begin
  if clean_code = '' then
    return jsonb_build_object('valid', false);
  end if;

  select
    registration_code,
    name,
    age,
    gender,
    institution_type,
    institution,
    marathon_category,
    district,
    state,
    blood_group,
    t_shirt_size,
    upi_paid,
    payment_status,
    created_at
  into rec
  from public.registrations
  where upper(trim(coalesce(registration_code, ''))) = clean_code
    and coalesce(trim(registration_code), '') <> ''
  limit 1;

  if not found then
    return jsonb_build_object('valid', false, 'registration_code', clean_code);
  end if;

  return jsonb_build_object(
    'valid', true,
    'registration_code', rec.registration_code,
    'name', rec.name,
    'age', rec.age,
    'gender', rec.gender,
    'institution_type', rec.institution_type,
    'institution', rec.institution,
    'marathon_category', rec.marathon_category,
    'district', rec.district,
    'state', rec.state,
    'blood_group', rec.blood_group,
    't_shirt_size', rec.t_shirt_size,
    'upi_paid', rec.upi_paid,
    'payment_status', rec.payment_status,
    'created_at', rec.created_at
  );
end;
$$;
revoke all on function public.verify_registration_code(text) from public;
grant execute on function public.verify_registration_code(text) to anon, authenticated;

-- 12. Admin-only Digital Certificate Management & Private Storage
alter table public.registrations add column if not exists attendance_verified boolean not null default false;
alter table public.registrations add column if not exists attendance_verified_at timestamptz;
alter table public.registrations add column if not exists attendance_verified_by uuid references auth.users(id);

create index if not exists registrations_attendance_verified_idx
  on public.registrations (attendance_verified);

create table if not exists public.marathon_certificates (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null unique references public.registrations(id) on delete cascade,
  registration_code text not null unique,
  participant_name text not null,
  race_category text not null,
  certificate_number text not null unique,
  attendance_verified boolean not null default false,
  attendance_verified_at timestamptz,
  attendance_verified_by uuid references auth.users(id),
  generated_at timestamptz,
  storage_path text not null default '',
  generated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Upgrade columns non-destructively if marathon_certificates already existed previously
alter table public.marathon_certificates add column if not exists registration_id uuid references public.registrations(id) on delete cascade;
alter table public.marathon_certificates add column if not exists registration_code text;
alter table public.marathon_certificates add column if not exists participant_name text not null default '';
alter table public.marathon_certificates add column if not exists race_category text not null default '5 KM Marathon';
alter table public.marathon_certificates add column if not exists certificate_number text;
alter table public.marathon_certificates add column if not exists attendance_verified boolean not null default false;
alter table public.marathon_certificates add column if not exists attendance_verified_at timestamptz;
alter table public.marathon_certificates add column if not exists attendance_verified_by uuid references auth.users(id);
alter table public.marathon_certificates add column if not exists generated_at timestamptz;
alter table public.marathon_certificates add column if not exists storage_path text not null default '';
alter table public.marathon_certificates add column if not exists generated_by uuid references auth.users(id);
alter table public.marathon_certificates add column if not exists created_at timestamptz not null default now();
alter table public.marathon_certificates add column if not exists updated_at timestamptz not null default now();

create index if not exists marathon_certificates_category_idx
  on public.marathon_certificates (race_category);
create index if not exists marathon_certificates_attendance_idx
  on public.marathon_certificates (attendance_verified);

-- Clean up orphaned or stale certificate rows whose registration was deleted or reassigned
delete from public.marathon_certificates mc
where mc.registration_id is null
   or not exists (
     select 1
     from public.registrations r
     where r.id::text = mc.registration_id::text
   )
   or exists (
     select 1
     from public.registrations r
     where r.id::text = mc.registration_id::text
       and upper(trim(coalesce(r.registration_code, ''))) <> ''
       and upper(trim(coalesce(mc.registration_code, ''))) <> upper(trim(r.registration_code))
   );

revoke all on table public.marathon_certificates from anon, public;
grant select, insert, update, delete on table public.marathon_certificates to authenticated;

alter table public.marathon_certificates enable row level security;

drop policy if exists "admin select marathon certificates" on public.marathon_certificates;
drop policy if exists "admin insert marathon certificates" on public.marathon_certificates;
drop policy if exists "admin update marathon certificates" on public.marathon_certificates;
drop policy if exists "admin delete marathon certificates" on public.marathon_certificates;

create policy "admin select marathon certificates"
  on public.marathon_certificates for select
  to authenticated
  using (public.is_admin());

create policy "admin insert marathon certificates"
  on public.marathon_certificates for insert
  to authenticated
  with check (public.is_admin());

create policy "admin update marathon certificates"
  on public.marathon_certificates for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "admin delete marathon certificates"
  on public.marathon_certificates for delete
  to authenticated
  using (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'marathon-certificates',
  'marathon-certificates',
  false,
  10485760,
  array['application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760,
      allowed_mime_types = array['application/pdf'];

drop policy if exists "admin select marathon certificates objects" on storage.objects;
drop policy if exists "admin insert marathon certificates objects" on storage.objects;
drop policy if exists "admin update marathon certificates objects" on storage.objects;
drop policy if exists "admin delete marathon certificates objects" on storage.objects;

create policy "admin select marathon certificates objects"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'marathon-certificates' and public.is_admin());

create policy "admin insert marathon certificates objects"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'marathon-certificates' and public.is_admin());

create policy "admin update marathon certificates objects"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'marathon-certificates' and public.is_admin())
  with check (bucket_id = 'marathon-certificates' and public.is_admin());

create policy "admin delete marathon certificates objects"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'marathon-certificates' and public.is_admin());

create or replace function public.admin_set_attendance_verified(
  p_registration_id uuid,
  p_verified boolean
)
returns public.marathon_certificates
language plpgsql
security definer
set search_path = public
as $$
declare
  reg_rec public.registrations%rowtype;
  cert_rec public.marathon_certificates%rowtype;
  cert_no text;
  cat_name text;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Unauthorized: Administrator role required.';
  end if;

  select * into reg_rec
  from public.registrations
  where id = p_registration_id;

  if not found then
    raise exception 'Participant registration not found.';
  end if;

  if coalesce(reg_rec.payment_status, 'pending') <> 'confirmed' and coalesce(reg_rec.upi_paid, false) = false then
    raise exception 'Only confirmed registrations can be verified for attendance.';
  end if;

  if coalesce(trim(reg_rec.registration_code), '') = '' then
    raise exception 'Registration ID is not assigned yet.';
  end if;

  update public.registrations
  set
    attendance_verified = coalesce(p_verified, false),
    attendance_verified_at = case when coalesce(p_verified, false) then now() else null end,
    attendance_verified_by = case when coalesce(p_verified, false) then auth.uid() else null end
  where id = p_registration_id;

  cert_no := 'CERT-' || upper(trim(reg_rec.registration_code));
  cat_name := coalesce(nullif(trim(reg_rec.marathon_category), ''), nullif(trim(reg_rec.course), ''), '5 KM Marathon');

  -- Clear any stale certificate row holding a recycled registration_code or certificate_number
  delete from public.marathon_certificates mc
  where mc.registration_id::text is distinct from reg_rec.id::text
    and (
      upper(trim(coalesce(mc.certificate_number, ''))) = cert_no
      or upper(trim(coalesce(mc.registration_code, ''))) = upper(trim(reg_rec.registration_code))
    );

  insert into public.marathon_certificates (
    registration_id,
    registration_code,
    participant_name,
    race_category,
    certificate_number,
    attendance_verified,
    attendance_verified_at,
    attendance_verified_by,
    updated_at
  ) values (
    reg_rec.id,
    upper(trim(reg_rec.registration_code)),
    trim(reg_rec.name),
    cat_name,
    cert_no,
    coalesce(p_verified, false),
    case when coalesce(p_verified, false) then now() else null end,
    case when coalesce(p_verified, false) then auth.uid() else null end,
    now()
  )
  on conflict (registration_id) do update
    set registration_code = excluded.registration_code,
        participant_name = excluded.participant_name,
        race_category = excluded.race_category,
        certificate_number = excluded.certificate_number,
        attendance_verified = excluded.attendance_verified,
        attendance_verified_at = excluded.attendance_verified_at,
        attendance_verified_by = excluded.attendance_verified_by,
        updated_at = now()
  returning * into cert_rec;

  return cert_rec;
end;
$$;

revoke all on function public.admin_set_attendance_verified(uuid, boolean) from public, anon;
grant execute on function public.admin_set_attendance_verified(uuid, boolean) to authenticated;

create or replace function public.admin_record_certificate_generation(
  p_registration_id uuid,
  p_storage_path text
)
returns public.marathon_certificates
language plpgsql
security definer
set search_path = public
as $$
declare
  reg_rec public.registrations%rowtype;
  cert_rec public.marathon_certificates%rowtype;
  clean_path text;
  cert_no text;
  cat_name text;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Unauthorized: Administrator role required.';
  end if;

  clean_path := trim(coalesce(p_storage_path, ''));
  if clean_path = '' or clean_path like '%..%' or lower(clean_path) not like '%.pdf' then
    raise exception 'Invalid private certificate storage path.';
  end if;

  select * into reg_rec
  from public.registrations
  where id = p_registration_id;

  if not found then
    raise exception 'Participant registration not found or has been deleted.';
  end if;

  if coalesce(reg_rec.payment_status, 'pending') <> 'confirmed' and coalesce(reg_rec.upi_paid, false) = false then
    raise exception 'Excluded: Registration payment is not confirmed or was cancelled/failed.';
  end if;

  if coalesce(reg_rec.attendance_verified, false) is not true then
    raise exception 'Attendance verification is required before generating a certificate.';
  end if;

  if coalesce(trim(reg_rec.registration_code), '') = '' then
    raise exception 'Registration ID is required before generating a certificate.';
  end if;

  cert_no := 'CERT-' || upper(trim(reg_rec.registration_code));
  cat_name := coalesce(nullif(trim(reg_rec.marathon_category), ''), nullif(trim(reg_rec.course), ''), '5 KM Marathon');

  -- Clear any stale certificate row holding a recycled registration_code or certificate_number
  delete from public.marathon_certificates mc
  where mc.registration_id::text is distinct from reg_rec.id::text
    and (
      upper(trim(coalesce(mc.certificate_number, ''))) = cert_no
      or upper(trim(coalesce(mc.registration_code, ''))) = upper(trim(reg_rec.registration_code))
    );

  insert into public.marathon_certificates (
    registration_id,
    registration_code,
    participant_name,
    race_category,
    certificate_number,
    attendance_verified,
    attendance_verified_at,
    attendance_verified_by,
    generated_at,
    storage_path,
    generated_by,
    updated_at
  ) values (
    reg_rec.id,
    upper(trim(reg_rec.registration_code)),
    trim(reg_rec.name),
    cat_name,
    cert_no,
    true,
    coalesce(reg_rec.attendance_verified_at, now()),
    coalesce(reg_rec.attendance_verified_by, auth.uid()),
    now(),
    clean_path,
    auth.uid(),
    now()
  )
  on conflict (registration_id) do update
    set registration_code = excluded.registration_code,
        participant_name = excluded.participant_name,
        race_category = excluded.race_category,
        certificate_number = excluded.certificate_number,
        attendance_verified = true,
        generated_at = now(),
        storage_path = excluded.storage_path,
        generated_by = auth.uid(),
        updated_at = now()
  returning * into cert_rec;

  update public.registrations
  set certificate_issued = true
  where id = reg_rec.id;

  return cert_rec;
end;
$$;

revoke all on function public.admin_record_certificate_generation(uuid, text) from public, anon;
grant execute on function public.admin_record_certificate_generation(uuid, text) to authenticated;

-- 13. Volunteer Sequential IDs & Admin-Approved ID Card Lookup / QR Verification
alter table public.volunteers add column if not exists volunteer_code text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'volunteers_volunteer_code_key'
  ) and not exists (
    select 1 from pg_indexes where schemaname = 'public' and tablename = 'volunteers' and indexdef ilike '%unique%volunteer_code%'
  ) then
    alter table public.volunteers add constraint volunteers_volunteer_code_key unique (volunteer_code);
  end if;
end $$;

with max_v as (
  select coalesce(max(substring(volunteer_code from 7)::bigint), 0) as base_num
  from public.volunteers
  where volunteer_code ~ '^VOL27-[0-9]+$'
),
numbered as (
  select id, row_number() over (order by created_at, id) as rn
  from public.volunteers
  where volunteer_code is null
)
update public.volunteers v
set volunteer_code = 'VOL27-' || lpad((max_v.base_num + numbered.rn)::text, 4, '0')
from numbered, max_v
where v.id = numbered.id;

create or replace function public.assign_volunteer_code()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  next_num bigint;
begin
  if new.volunteer_code is null or trim(new.volunteer_code) = '' then
    perform pg_advisory_xact_lock(20270607);
    select coalesce(max(substring(volunteer_code from 7)::bigint), 0) + 1
      into next_num
      from public.volunteers
      where volunteer_code ~ '^VOL27-[0-9]+$';
    new.volunteer_code := 'VOL27-' || lpad(next_num::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists volunteers_assign_code on public.volunteers;
create trigger volunteers_assign_code
before insert or update on public.volunteers
for each row execute function public.assign_volunteer_code();

create or replace function public.lookup_volunteer_card(p_mobile text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  digits text := regexp_replace(coalesce(p_mobile, ''), '[^0-9]', '', 'g');
  phone_tail text;
  rec public.volunteers%rowtype;
begin
  if length(digits) < 10 then
    raise exception 'Please enter a valid 10-digit mobile number.';
  end if;
  phone_tail := right(digits, 10);

  select * into rec
  from public.volunteers
  where right(regexp_replace(mobile, '[^0-9]', '', 'g'), 10) = phone_tail
  order by created_at desc
  limit 1;

  if not found then
    return jsonb_build_object('found', false);
  end if;

  return jsonb_build_object(
    'found', true,
    'id', rec.id,
    'volunteer_code', coalesce(rec.volunteer_code, 'VOL27-' || upper(substr(replace(rec.id::text, '-', ''), 1, 6))),
    'full_name', rec.full_name,
    'mobile', rec.mobile,
    'email', rec.email,
    'district', rec.district,
    'interest', rec.interest,
    'availability', rec.availability,
    'status', rec.status,
    'created_at', rec.created_at
  );
end;
$$;

revoke all on function public.lookup_volunteer_card(text) from public;
grant execute on function public.lookup_volunteer_card(text) to anon, authenticated;

create or replace function public.verify_volunteer_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_code text := upper(trim(coalesce(p_code, '')));
  rec public.volunteers%rowtype;
begin
  if clean_code = '' then
    return jsonb_build_object('found', false);
  end if;

  select * into rec
  from public.volunteers
  where upper(trim(coalesce(volunteer_code, ''))) = clean_code
     or ('VOL27-' || upper(substr(replace(id::text, '-', ''), 1, 6))) = clean_code
  limit 1;

  if not found then
    return jsonb_build_object('found', false, 'volunteer_code', clean_code);
  end if;

  return jsonb_build_object(
    'found', true,
    'id', rec.id,
    'volunteer_code', coalesce(rec.volunteer_code, clean_code),
    'full_name', rec.full_name,
    'mobile', rec.mobile,
    'email', rec.email,
    'district', rec.district,
    'interest', rec.interest,
    'availability', rec.availability,
    'status', rec.status,
    'created_at', rec.created_at
  );
end;
$$;

revoke all on function public.verify_volunteer_code(text) from public;
grant execute on function public.verify_volunteer_code(text) to anon, authenticated;

-- 14. Benevolent Donations Table, Sequential IDs & Server-Validated Submission RPC
create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  donation_code text unique,
  donor_name text not null,
  email text not null default '',
  mobile text not null,
  pan_number text not null default '',
  city_address text not null default '',
  amount numeric(12,2) not null check (amount >= 10),
  frequency text not null default 'One-Time',
  payment_mode text not null default 'UPI (Google Pay, PhonePe, Paytm)',
  project_allocation text not null default 'General Allocation',
  campaign text not null default 'General Support',
  payment_ref text not null default '',
  status text not null default 'pending' check (status in ('pending','confirmed','failed')),
  created_at timestamptz not null default now()
);

create index if not exists donations_created_at_idx on public.donations (created_at desc);
create index if not exists donations_status_idx on public.donations (status);

revoke all on table public.donations from anon, public;
grant select, insert, update, delete on table public.donations to authenticated;

alter table public.donations enable row level security;

drop policy if exists "admin read donations" on public.donations;
drop policy if exists "admin update donations" on public.donations;
drop policy if exists "admin delete donations" on public.donations;

create policy "admin read donations"
  on public.donations for select
  to authenticated
  using (public.is_admin());

create policy "admin update donations"
  on public.donations for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "admin delete donations"
  on public.donations for delete
  to authenticated
  using (public.is_admin());

create or replace function public.assign_donation_code()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  next_num bigint;
begin
  if new.donation_code is null or trim(new.donation_code) = '' then
    perform pg_advisory_xact_lock(20270608);
    select coalesce(max(substring(donation_code from 7)::bigint), 0) + 1
      into next_num
      from public.donations
      where donation_code ~ '^DON27-[0-9]+$';
    new.donation_code := 'DON27-' || lpad(next_num::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists donations_assign_code on public.donations;
create trigger donations_assign_code
before insert or update on public.donations
for each row execute function public.assign_donation_code();

create or replace function public.submit_donation(
  p_donor_name text,
  p_email text default '',
  p_mobile text default '',
  p_pan_number text default '',
  p_city_address text default '',
  p_amount numeric default 0,
  p_frequency text default 'One-Time',
  p_payment_mode text default 'UPI (Google Pay, PhonePe, Paytm)',
  p_project_allocation text default 'General Allocation',
  p_campaign text default 'General Support',
  p_payment_ref text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_name text := trim(coalesce(p_donor_name, ''));
  clean_email text := trim(coalesce(p_email, ''));
  clean_mobile text := regexp_replace(coalesce(p_mobile, ''), '[^0-9]', '', 'g');
  clean_pan text := upper(trim(coalesce(p_pan_number, '')));
  clean_city text := trim(coalesce(p_city_address, ''));
  clean_freq text := coalesce(nullif(trim(p_frequency), ''), 'One-Time');
  clean_mode text := coalesce(nullif(trim(p_payment_mode), ''), 'UPI (Google Pay, PhonePe, Paytm)');
  clean_proj text := coalesce(nullif(trim(p_project_allocation), ''), 'General Allocation');
  clean_camp text := coalesce(nullif(trim(p_campaign), ''), 'General Support');
  clean_ref text := upper(trim(coalesce(p_payment_ref, '')));
  new_rec public.donations%rowtype;
begin
  if clean_name = '' then
    raise exception 'Donor full name is required.';
  end if;
  if length(clean_mobile) < 10 then
    raise exception 'Valid 10-digit mobile number is required.';
  end if;
  if clean_email <> '' and clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email address.';
  end if;
  if coalesce(p_amount, 0) < 10 then
    raise exception 'Minimum donation amount is ₹10.';
  end if;
  if clean_pan <> '' and clean_pan !~ '^[A-Z]{5}[0-9]{4}[A-Z]$' then
    raise exception 'Invalid PAN format (example: ABCDE1234F).';
  end if;
  if clean_ref = '' or length(clean_ref) < 6 then
    raise exception 'Please enter a valid UPI / transaction reference (UTR).';
  end if;

  insert into public.donations (
    donor_name,
    email,
    mobile,
    pan_number,
    city_address,
    amount,
    frequency,
    payment_mode,
    project_allocation,
    campaign,
    payment_ref,
    status
  ) values (
    clean_name,
    clean_email,
    right(clean_mobile, 10),
    clean_pan,
    clean_city,
    round(p_amount::numeric, 2),
    clean_freq,
    clean_mode,
    clean_proj,
    clean_camp,
    clean_ref,
    'pending'
  )
  returning * into new_rec;

  return jsonb_build_object(
    'id', new_rec.id,
    'donation_code', new_rec.donation_code,
    'donor_name', new_rec.donor_name,
    'amount', new_rec.amount,
    'frequency', new_rec.frequency,
    'payment_mode', new_rec.payment_mode,
    'project_allocation', new_rec.project_allocation,
    'campaign', new_rec.campaign,
    'payment_ref', new_rec.payment_ref,
    'status', new_rec.status,
    'created_at', new_rec.created_at
  );
end;
$$;

revoke all on function public.submit_donation(text, text, text, text, text, numeric, text, text, text, text, text) from public;
grant execute on function public.submit_donation(text, text, text, text, text, numeric, text, text, text, text, text) to anon, authenticated;

-- Refresh PostgREST schema cache
notify pgrst, 'reload schema';
