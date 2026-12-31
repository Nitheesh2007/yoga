-- Run this entire file in Supabase Dashboard > SQL Editor > New query.
create extension if not exists pgcrypto;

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
  category text not null default 'Supporting Sponsor',
  amount numeric(12,2) not null default 0,
  contact_name text default '',
  phone text default '',
  email text default '',
  status text not null default 'Prospective',
  notes text default '',
  logo_url text not null default '',
  show_on_site boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  dob date,
  gender text default '',
  phone text not null,
  email text default '',
  institution_type text not null default 'School',
  institution text not null,
  course text not null,
  district text not null,
  guardian text default '',
  emergency text default '',
  payment_ref text default '',
  upi_paid boolean not null default false,
  payment_status text not null default 'pending' check (payment_status in ('pending','confirmed','failed')),
  reservation_expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- Safe column upgrades for existing projects BEFORE creating policies/indexes/functions.
alter table public.sponsors add column if not exists category text not null default 'Supporting Sponsor';
alter table public.sponsors add column if not exists amount numeric(12,2) not null default 0;
alter table public.sponsors add column if not exists contact_name text default '';
alter table public.sponsors add column if not exists phone text default '';
alter table public.sponsors add column if not exists email text default '';
alter table public.sponsors add column if not exists status text not null default 'Prospective';
alter table public.sponsors add column if not exists notes text default '';
alter table public.sponsors add column if not exists logo_url text not null default '';
alter table public.sponsors add column if not exists show_on_site boolean not null default false;

alter table public.registrations add column if not exists registration_code text;
alter table public.registrations add column if not exists t_shirt_size text not null default '';
alter table public.registrations add column if not exists parent_consent boolean not null default false;
alter table public.registrations add column if not exists t_shirt_distributed boolean not null default false;
alter table public.registrations add column if not exists certificate_issued boolean not null default false;
alter table public.registrations add column if not exists institution_type text not null default 'School';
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

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin'); $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.profiles enable row level security;
alter table public.site_settings enable row level security;
alter table public.sponsors enable row level security;
alter table public.registrations enable row level security;

drop policy if exists "profile self read" on public.profiles;
drop policy if exists "public read site settings" on public.site_settings;
drop policy if exists "admin manage site settings" on public.site_settings;
drop policy if exists "public read confirmed sponsors" on public.sponsors;
drop policy if exists "admin manage sponsors" on public.sponsors;
drop policy if exists "public submit registration" on public.registrations;
drop policy if exists "admin read registrations" on public.registrations;
drop policy if exists "admin update registrations" on public.registrations;
drop policy if exists "admin delete registrations" on public.registrations;

create policy "profile self read" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "public read site settings" on public.site_settings for select to anon, authenticated using (true);
create policy "admin manage site settings" on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "public read confirmed sponsors" on public.sponsors for select to anon, authenticated using (show_on_site = true or public.is_admin());
create policy "admin manage sponsors" on public.sponsors for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin read registrations" on public.registrations for select to authenticated using (public.is_admin());
create policy "admin update registrations" on public.registrations for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete registrations" on public.registrations for delete to authenticated using (public.is_admin());

insert into public.site_settings(id,data) values (1, '{"logo_url":"/logo.jpg","title":"GRAND MASS YOGA EVENT – ERODE","tagline":"Together for a healthier, happier and stronger tomorrow.","organiser":"Namma Uzhavargal Foundation","date":"Sunday, 7 February 2027","time":"7:00 AM – 9:30 AM","venue":"Sri Amman Kalaiarangam, Near Kombanai Pudur Bus Stop, Kolathupalayam, Erode District, Tamil Nadu – 638152","district":"Erode District, Tamil Nadu","fee":"450","target":"1000","about":"Join 1,000 participants from across the community—students, families, youth, and general public—for a collective morning of yoga, wellness, and disciplined living hosted by Namma Uzhavargal Foundation.","inclusions":"Official Event T-Shirt • Yoga Mat • Participation Certificate • Food Provided","eligibility":"Open for all! School & College Students, Families, Youth, Working Professionals, and General Public. Parent/guardian consent is required for minors.","contact_email":"contact@nammauzhavargalfoundation.org","contact_phone":"+91 93448 28072","founder_name":"Founder – Namma Uzhavargal Foundation","founder_contact":"+91 93448 28072","lead_coordinator_name":"Lead Coordinator – Grand Mass Yoga Event 2027","lead_coordinator_contact":"+91 93448 28072","upi_id":"nitheeshyuvaraj0@okhdfcbank","qr_url":"/upi-qr.png","registration_open":"true","tshirt_deadline":"2027-01-20"}'::jsonb) on conflict (id) do nothing;

-- Ensure official venue, open-for-all eligibility, contact number & strict 1,000 target on existing site_settings row.
update public.site_settings
set data = data
  || jsonb_build_object(
    'target', '1000',
    'fee', '450',
    'venue', 'Sri Amman Kalaiarangam, Near Kombanai Pudur Bus Stop, Kolathupalayam, Erode District, Tamil Nadu – 638152',
    'about', 'Join 1,000 participants from across the community—students, families, youth, and general public—for a collective morning of yoga, wellness, and disciplined living hosted by Namma Uzhavargal Foundation.',
    'eligibility', 'Open for all! School & College Students, Families, Youth, Working Professionals, and General Public. Parent/guardian consent is required for minors.',
    'contact_phone', '+91 93448 28072',
    'founder_contact', '+91 93448 28072',
    'lead_coordinator_contact', '+91 93448 28072'
  )
where id = 1;

-- Ensure constraints & existing confirmed payment_status sync (preserves all existing records).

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

update public.registrations
set payment_status = 'confirmed'
where upi_paid = true and payment_status <> 'confirmed';

-- Prevent duplicate UTR / payment references on active or confirmed registrations.
do $$
begin
  create unique index if not exists registrations_unique_payment_ref_idx
  on public.registrations (lower(trim(payment_ref)))
  where coalesce(trim(payment_ref), '') <> '' and payment_status <> 'failed';
exception
  when unique_violation then
    raise notice 'Skipped creating unique payment_ref index because legacy duplicate payment_ref rows exist; submit_registration still blocks new duplicates.';
end $$;

-- Drop any stale column default or NOT NULL constraint so pending/failed rows hold NULL registration_code
-- until payment is verified & confirmed, preserving all existing valid Registration IDs.
alter table public.registrations alter column registration_code drop not null;
alter table public.registrations alter column registration_code drop default;

create sequence if not exists public.registration_code_seq minvalue 1 start 1;
alter sequence public.registration_code_seq minvalue 1;

with max_existing as (
  select coalesce(max(substring(registration_code from 6)::bigint), 0) as base_num
  from public.registrations
  where registration_code ~ '^MY27-[0-9]+$'
),
numbered as (
  select id, row_number() over (order by created_at, id) as rn
  from public.registrations
  where registration_code is null
    and (payment_status = 'confirmed' or upi_paid = true)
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

-- Atomic database-side Registration ID generator (strictly 1,000 slots: MY27-000001 .. MY27-001000):
-- 1) First registration stays pending (NULL registration_code) until confirmed by Admin.
-- 2) Once at least one confirmed registration exists, subsequent submissions receive an ID immediately on INSERT.
-- 3) Always picks the lowest unused slot in 1..1000 (so deleting MY27-000003 reuses MY27-000003 next).
-- 4) Failed payments release any assigned ID (registration_code = NULL).
-- 5) When all records are deleted, restarts cleanly from MY27-000001 (requiring 1st confirmation again).
create or replace function public.assign_registration_code()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  has_confirmed_base boolean;
  is_confirmed boolean;
  is_failed boolean;
  next_num integer;
begin
  is_confirmed := (coalesce(new.upi_paid, false) = true or coalesce(new.payment_status, 'pending') = 'confirmed');
  is_failed := (coalesce(new.payment_status, 'pending') = 'failed' and coalesce(new.upi_paid, false) = false);

  if is_failed then
    new.registration_code := null;
    return new;
  end if;

  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(20270207);
    select exists(
      select 1 from public.registrations
      where (payment_status = 'confirmed' or upi_paid = true)
        and coalesce(trim(registration_code), '') <> ''
    ) into has_confirmed_base;

    if not is_confirmed and not has_confirmed_base then
      new.registration_code := null;
      return new;
    end if;
  end if;

  if is_confirmed or tg_op = 'INSERT' then
    if new.registration_code is null or trim(new.registration_code) = '' then
      perform pg_advisory_xact_lock(20270207);
      select gs.n
        into next_num
        from generate_series(1, 1000) as gs(n)
        where not exists (
          select 1
          from public.registrations r
          where r.registration_code = 'MY27-' || lpad(gs.n::text, 6, '0')
        )
        order by gs.n
        limit 1;

      if next_num is null then
        raise exception 'REGISTRATION CLOSED – ALL 1000 SLOTS HAVE BEEN FILLED.';
      end if;

      perform setval('public.registration_code_seq', next_num, true);
      new.registration_code := 'MY27-' || lpad(next_num::text, 6, '0');
    end if;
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

-- Public capacity & confirmed registration counter (never counts failed/pending as confirmed).
create or replace function public.get_registration_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  confirmed_cnt bigint;
  reserved_cnt bigint;
  max_cap integer := 1000;
  next_reg_code text;
begin
  -- Release any expired unpaid slot holds automatically
  update public.registrations
  set payment_status = 'failed'
  where payment_status = 'pending'
    and upi_paid = false
    and reservation_expires_at is not null
    and reservation_expires_at <= now();

  select
    count(*) filter (where payment_status = 'confirmed' or upi_paid = true),
    count(*) filter (
      where payment_status = 'pending'
        and upi_paid = false
        and (reservation_expires_at is null or reservation_expires_at > now())
    )
  into confirmed_cnt, reserved_cnt
  from public.registrations;

  select 'MY27-' || lpad(gs.n::text, 6, '0')
    into next_reg_code
    from generate_series(1, 1000) as gs(n)
    where not exists (
      select 1
      from public.registrations r
      where r.registration_code = 'MY27-' || lpad(gs.n::text, 6, '0')
    )
    order by gs.n
    limit 1;

  return jsonb_build_object(
    'confirmed_count', confirmed_cnt,
    'reserved_count', reserved_cnt,
    'max_capacity', max_cap,
    'available_slots', greatest(0, max_cap - confirmed_cnt - reserved_cnt),
    'next_registration_code', coalesce(next_reg_code, 'FULL')
  );
end;
$$;
revoke all on function public.get_registration_stats() from public;
grant execute on function public.get_registration_stats() to anon, authenticated;

-- Drop any old submit_registration overloads so only the unified 14-arg signature exists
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
  p_institution_type text default 'School'
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  new_code text;
  is_open text;
  deadline_date date;
  confirmed_cnt bigint;
  active_cnt bigint;
  phone_tail text;
  clean_utr text;
begin
  perform pg_advisory_xact_lock(20270207);

  -- Release expired unpaid reservations before checking capacity
  update public.registrations
  set payment_status = 'failed'
  where payment_status = 'pending'
    and upi_paid = false
    and reservation_expires_at is not null
    and reservation_expires_at <= now();

  select data->>'registration_open', coalesce((data->>'tshirt_deadline')::date, date '2027-01-20')
    into is_open, deadline_date from public.site_settings where id = 1;
  if coalesce(is_open, 'true') <> 'true' then
    raise exception 'Registrations are currently closed.';
  end if;
  if current_date > coalesce(deadline_date, date '2027-01-20') then
    raise exception 'The registration deadline has passed.';
  end if;

  select
    count(*) filter (where payment_status = 'confirmed' or upi_paid = true),
    count(*) filter (
      where payment_status = 'pending'
        and upi_paid = false
        and (reservation_expires_at is null or reservation_expires_at > now())
    )
  into confirmed_cnt, active_cnt
  from public.registrations;

  if (confirmed_cnt + active_cnt) >= 1000 then
    raise exception 'REGISTRATION CLOSED – ALL 1000 SLOTS HAVE BEEN FILLED.';
  end if;

  if coalesce(trim(p_course), '') = '' then
    raise exception 'Select a valid class or enter your college department.';
  end if;
  if p_t_shirt_size not in ('S','M','L','XL','XXL') then
    raise exception 'Select a valid T-shirt size (S, M, L, XL, XXL).';
  end if;
  if coalesce(trim(p_name),'') = '' or coalesce(trim(p_phone),'') = '' or coalesce(trim(p_guardian),'') = '' or coalesce(trim(p_emergency),'') = '' or coalesce(trim(p_payment_ref),'') = '' then
    raise exception 'Please complete all required participant, contact and UPI payment reference details.';
  end if;
  if coalesce(p_institution_type, 'Public') in ('School', 'College') and coalesce(trim(p_institution), '') = '' then
    raise exception 'Please enter your School or College name.';
  end if;
  if coalesce(p_parent_consent, false) is not true then
    raise exception 'Parent/guardian consent is required to submit registration.';
  end if;

  clean_utr := lower(trim(p_payment_ref));
  if exists (
    select 1 from public.registrations
    where lower(trim(payment_ref)) = clean_utr
      and payment_status <> 'failed'
  ) then
    raise exception 'This UPI transaction reference / UTR has already been submitted.';
  end if;

  phone_tail := right(regexp_replace(p_phone, '[^0-9]', '', 'g'), 10);
  if exists (
    select 1 from public.registrations
    where lower(trim(name)) = lower(trim(p_name))
      and right(regexp_replace(phone, '[^0-9]', '', 'g'), 10) = phone_tail
      and (p_dob is null or dob = p_dob)
      and payment_status <> 'failed'
  ) then
    raise exception 'A registration with this participant name, mobile number, and date of birth already exists.';
  end if;

  insert into public.registrations(
    name,dob,gender,phone,email,institution_type,institution,course,district,guardian,emergency,
    payment_ref,upi_paid,payment_status,t_shirt_size,parent_consent,t_shirt_distributed,certificate_issued
  ) values (
    trim(p_name),p_dob,coalesce(p_gender,''),trim(p_phone),coalesce(p_email,''),
    case when coalesce(p_institution_type,'Public') in ('School','College','Public') then coalesce(p_institution_type,'Public') else 'Public' end,
    coalesce(nullif(trim(p_institution), ''), 'General Public'),p_course,coalesce(p_district,''),trim(p_guardian),trim(p_emergency),trim(p_payment_ref),
    false,'pending',p_t_shirt_size,true,false,false
  ) returning coalesce(registration_code, '') into new_code;

  return new_code;
end;
$$;
revoke all on function public.submit_registration(text,date,text,text,text,text,text,text,text,text,text,text,boolean,text) from public;
grant execute on function public.submit_registration(text,date,text,text,text,text,text,text,text,text,text,text,boolean,text) to anon, authenticated;

-- UPI QR defaults and existing-project upgrade. Safe to run again.
update public.site_settings
set data = jsonb_set(
  jsonb_set(coalesce(data, '{}'::jsonb), '{upi_id}', to_jsonb('nitheeshyuvaraj0@okhdfcbank'::text), true),
  '{qr_url}', to_jsonb('/upi-qr.png'::text), true
)
where id = 1 and (coalesce(data->>'upi_id','') = '' or coalesce(data->>'qr_url','') = '');

-- Public pass lookup by mobile number and/or date of birth.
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
  gender text,
  phone text,
  institution_type text,
  institution text,
  course text,
  district text,
  guardian text,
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
    r.gender,
    r.phone,
    r.institution_type,
    r.institution,
    r.course,
    r.district,
    r.guardian,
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

-- Public QR registration ID verification endpoint (exposes verification status and non-sensitive pass details only).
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
    institution_type,
    institution,
    course,
    district,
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
    'institution_type', rec.institution_type,
    'institution', rec.institution,
    'course', rec.course,
    'district', rec.district,
    't_shirt_size', rec.t_shirt_size,
    'upi_paid', rec.upi_paid,
    'payment_status', rec.payment_status,
    'created_at', rec.created_at
  );
end;
$$;
revoke all on function public.verify_registration_code(text) from public;
grant execute on function public.verify_registration_code(text) to anon, authenticated;

-- Force PostgREST API schema cache to reload immediately so new RPC signatures work right away.
notify pgrst, 'reload schema';
