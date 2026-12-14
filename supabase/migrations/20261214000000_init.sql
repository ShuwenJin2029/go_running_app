-- Initial schema: profiles, shoes, activities, training plans, planned workouts.
-- Distances in meters, durations in seconds. Every table is private to its owner via RLS.

create extension if not exists pgcrypto;

-- Profiles ------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  distance_unit text not null default 'mi' check (distance_unit in ('mi', 'km')),
  timezone text not null default 'America/Los_Angeles',
  created_at timestamptz not null default now()
);

-- Create a profile row automatically when a user signs up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Shoes ---------------------------------------------------------------------
create table public.shoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  brand text not null,
  model text not null,
  nickname text,
  roles text[] not null default '{daily}',
  status text not null default 'active' check (status in ('active', 'retired')),
  starting_distance_m double precision not null default 0 check (starting_distance_m >= 0),
  retire_at_m double precision not null default 800000 check (retire_at_m > 0),
  purchased_on date,
  retired_on date,
  garmin_gear_id text,
  created_at timestamptz not null default now(),
  unique (user_id, garmin_gear_id)
);
create index shoes_user_idx on public.shoes (user_id);

-- Activities ----------------------------------------------------------------
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source text not null check (source in ('manual', 'garmin_export', 'garmin_api')),
  external_id text,
  start_time timestamptz not null,
  local_date date not null,
  activity_type text not null,
  name text,
  distance_m double precision not null default 0 check (distance_m >= 0),
  duration_s double precision not null default 0 check (duration_s >= 0),
  elevation_gain_m double precision,
  avg_hr smallint,
  shoe_id uuid references public.shoes (id) on delete set null,
  raw jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, source, external_id)
);
create index activities_user_date_idx on public.activities (user_id, local_date desc);
create index activities_shoe_idx on public.activities (shoe_id);

-- Training plans ------------------------------------------------------------
create table public.training_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  race_name text,
  race_date date,
  goal_time_s integer,
  source_url text,
  created_at timestamptz not null default now()
);

create table public.planned_workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.training_plans (id) on delete cascade,
  date date not null,
  workout_type text not null,
  title text not null,
  description text,
  planned_distance_m double precision,
  completed_activity_id uuid references public.activities (id) on delete set null,
  created_at timestamptz not null default now()
);
create index planned_workouts_plan_date_idx on public.planned_workouts (plan_id, date);

-- Shoe mileage view (security_invoker so RLS of the caller applies) ----------
create view public.shoe_mileage with (security_invoker = true) as
select
  s.id as shoe_id,
  s.user_id,
  s.starting_distance_m + coalesce(sum(a.distance_m), 0) as total_distance_m,
  count(a.id) as run_count,
  max(a.start_time) as last_used_at
from public.shoes s
left join public.activities a on a.shoe_id = s.id
group by s.id;

-- Row level security --------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.shoes enable row level security;
alter table public.activities enable row level security;
alter table public.training_plans enable row level security;
alter table public.planned_workouts enable row level security;

create policy "own profile" on public.profiles
  for all using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "own shoes" on public.shoes
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own activities" on public.activities
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own plans" on public.training_plans
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own planned workouts" on public.planned_workouts
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
