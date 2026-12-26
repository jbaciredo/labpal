-- Server copy of the data the app keeps on the device. Each row belongs to one user.

-- Tables

create table public.protocols (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  title text not null check (title <> ''),
  area text not null check (area <> ''),
  status text not null check (status in ('pending_review', 'ready', 'in_progress')),
  file_name text not null check (file_name <> ''),
  pages integer not null check (pages >= 1),
  extraction_version integer not null check (extraction_version >= 1),
  created_at timestamptz not null,
  approved_at timestamptz,
  updated_at timestamptz not null,
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  -- Two users may hold their own copy of the same protocol id.
  primary key (user_id, id)
);

create table public.executions (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  protocol_id uuid not null,
  prepared_material_ids uuid[] not null,
  done_step_ids uuid[] not null,
  current_step_id uuid,
  started_at timestamptz not null,
  updated_at timestamptz not null,
  timers jsonb not null check (jsonb_typeof(timers) = 'array'),
  -- One execution per protocol, and only for a protocol of the same user.
  primary key (user_id, protocol_id),
  foreign key (user_id, protocol_id) references public.protocols (user_id, id) on delete cascade
);

create table public.preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  gloves_mode boolean not null,
  updated_at timestamptz not null
);

-- Table privileges: remove whatever is granted by default, then grant only what is needed.
-- The app never deletes. The secret key only reads, to check results in tests.

revoke all on table public.protocols, public.executions, public.preferences
  from anon, authenticated, service_role;

grant select, insert, update on table public.protocols, public.executions, public.preferences
  to authenticated;

grant select on table public.protocols, public.executions, public.preferences
  to service_role;

-- Row level security: a signed-in user only reaches their own rows.

alter table public.protocols enable row level security;
alter table public.executions enable row level security;
alter table public.preferences enable row level security;

create policy "Users read their own protocols" on public.protocols
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own protocols" on public.protocols
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users change their own protocols" on public.protocols
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users read their own executions" on public.executions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own executions" on public.executions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users change their own executions" on public.executions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users read their own preferences" on public.preferences
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own preferences" on public.preferences
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users change their own preferences" on public.preferences
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
