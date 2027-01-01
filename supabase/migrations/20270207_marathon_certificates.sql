-- GRAND MARATHON 2027 – Admin-Only Digital Certificate Management Migration
-- Safe, idempotent migration for existing Supabase projects.
-- Creates public.marathon_certificates, attendance verification fields on public.registrations,
-- private storage bucket "marathon-certificates", strict Admin-only RLS, and server-side RPCs.

create extension if not exists pgcrypto;

-- Ensure core admin helper exists if migration is run standalone
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin'); $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 1. Attendance verification tracking on existing registrations (preserves all existing records)
alter table public.registrations add column if not exists attendance_verified boolean not null default false;
alter table public.registrations add column if not exists attendance_verified_at timestamptz;
alter table public.registrations add column if not exists attendance_verified_by uuid references auth.users(id);

create index if not exists registrations_attendance_verified_idx
  on public.registrations (attendance_verified);

-- 2. Certificate metadata table linked to public.registrations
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

-- 3. Strict permissions & Admin-only RLS on public.marathon_certificates (NO public/anon access)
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

-- 4. Private Storage bucket "marathon-certificates" (NEVER public)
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

-- 5. Server-side Administrator RPCs (always verify auth.uid() & public.is_admin() on Postgres server)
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

notify pgrst, 'reload schema';
