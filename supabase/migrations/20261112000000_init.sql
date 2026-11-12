-- AstroAgri initial schema
-- NOTE: RLS policies below allow anonymous access for the prototype phase.
-- Replace them with auth.uid()-based policies before real users sign up.

create table if not exists public.plots (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  farm_name text not null default '',
  area_rai numeric not null default 0,
  lat numeric not null,
  lng numeric not null,
  polygon jsonb,
  crops text[] not null default '{}',
  soil_type text,
  goals text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Latest satellite + soil snapshot per plot (payload matches SatelliteSnapshot in src/data/types.ts)
create table if not exists public.satellite_snapshots (
  id bigint generated always as identity primary key,
  plot_id uuid references public.plots(id) on delete cascade,
  observed_at timestamptz not null default now(),
  payload jsonb not null
);

create table if not exists public.rotation_plans (
  id bigint generated always as identity primary key,
  plot_id uuid references public.plots(id) on delete cascade,
  code text not null check (code in ('A','B','C')),
  match_pct int not null,
  steps jsonb not null,          -- [{crop, period, start, length}]
  tagline text not null default '',
  reason text not null default '',
  created_at timestamptz not null default now()
);

-- Simulation results per plan (payload matches Simulation in src/data/types.ts)
create table if not exists public.simulations (
  id bigint generated always as identity primary key,
  plan_code text not null check (plan_code in ('A','B','C')),
  plot_id uuid references public.plots(id) on delete cascade,
  payload jsonb not null
);

create table if not exists public.calendar_tasks (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid references public.plots(id) on delete cascade,
  plan_code text,
  title text not null,
  due_label text not null default '',
  done boolean not null default false,
  sort int not null default 0
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  plot_id uuid references public.plots(id) on delete cascade,
  tone text not null default 'info' check (tone in ('warn','info','ok')),
  title text not null,
  body text not null default '',
  time_label text not null default '',
  created_at timestamptz not null default now()
);

alter table public.plots enable row level security;
alter table public.satellite_snapshots enable row level security;
alter table public.rotation_plans enable row level security;
alter table public.simulations enable row level security;
alter table public.calendar_tasks enable row level security;
alter table public.notifications enable row level security;

-- Prototype policies (anon read; anon write only where the UI writes)
create policy "prototype read plots" on public.plots for select using (true);
create policy "prototype insert plots" on public.plots for insert with check (true);
create policy "prototype update plots" on public.plots for update using (true);
create policy "prototype read satellite" on public.satellite_snapshots for select using (true);
create policy "prototype read plans" on public.rotation_plans for select using (true);
create policy "prototype read simulations" on public.simulations for select using (true);
create policy "prototype read tasks" on public.calendar_tasks for select using (true);
create policy "prototype update tasks" on public.calendar_tasks for update using (true);
create policy "prototype read notifications" on public.notifications for select using (true);
