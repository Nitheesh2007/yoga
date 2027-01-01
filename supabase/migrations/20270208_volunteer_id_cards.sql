-- GRAND MARATHON 2027 – Volunteer ID Card & Approval Lookup Migration
-- Safe, non-destructive upgrade to public.volunteers.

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

-- Public lookup for Volunteer Approval Status & ID Card Download (only unlocked after Admin approval)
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

-- Public QR verification for Volunteer ID Cards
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

notify pgrst, 'reload schema';
