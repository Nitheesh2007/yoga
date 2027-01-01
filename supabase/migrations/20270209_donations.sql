-- Namma Uzhavargal Foundation – Benevolent Donations Migration
-- Safe, idempotent migration preserving all existing tables and records.

create extension if not exists pgcrypto;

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

notify pgrst, 'reload schema';
