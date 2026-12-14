-- De-duplicate activities across sources (Garmin CSV export has no activity id,
-- the Personal API does) by the local wall-clock start time.
alter table public.activities add column start_local timestamp;
update public.activities set start_local = start_time at time zone 'UTC' where start_local is null;
alter table public.activities alter column start_local set not null;
alter table public.activities add constraint activities_user_start_local_key unique (user_id, start_local);

-- local_date follows start_local, so callers don't have to send it.
alter table public.activities alter column local_date drop not null;
create function public.set_activity_local_date() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.local_date := new.start_local::date;
  return new;
end;
$$;
create trigger activities_set_local_date
  before insert or update of start_local on public.activities
  for each row execute function public.set_activity_local_date();

-- Re-importing a plan replaces it instead of duplicating it.
alter table public.training_plans add constraint training_plans_user_name_key unique (user_id, name);
