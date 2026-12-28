-- ============================================================================
-- DayNest — Complete Supabase PostgreSQL Schema & Row Level Security (RLS)
-- ============================================================================
-- How to run:
--   1. Open your Supabase Dashboard -> SQL Editor -> New query
--   2. Paste this entire file and click "Run"
--   3. Verify every table has RLS enabled (shield icon) in Table Editor
--
-- Security model:
--   Every user-owned table has Row Level Security (RLS) enabled and strict
--   SELECT / INSERT / UPDATE / DELETE policies checking `auth.uid() = user_id`
--   (or `auth.uid() = id` on `profiles`). No user can read, modify, or delete
--   another user's data, even with a modified frontend or direct API request.
-- ============================================================================

-- Enable UUID generation (available by default on Supabase, safe to repeat)
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Helper: auto-update `updated_at` timestamp on row updates
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (1:1 with auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text not null default 'Friend',
  theme text not null default 'cozy'
    check (theme in ('cozy')),
  color_mode text not null default 'light'
    check (color_mode in ('light', 'dark')),
  accent_color text default null,
  show_stickers boolean not null default true,
  dashboard_widgets jsonb not null default '{
    "resolutions": true,
    "dailyHabits": true,
    "quickNotes": true,
    "completionIndicators": true
  }'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles for delete
  using (auth.uid() = id);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. CATEGORIES (custom task categories & color labels)
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(trim(name)) between 1 and 40),
  color text not null default '#8B6FE3',
  icon text not null default 'tag',
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

alter table public.categories enable row level security;

drop policy if exists "Users manage own categories" on public.categories;
create policy "Users manage own categories"
  on public.categories for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_categories_user_id on public.categories(user_id);

-- ----------------------------------------------------------------------------
-- 3. TASKS (tasks + calendar events + recurring rules + reminders)
-- ----------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  category_id uuid references public.categories(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 180),
  description text not null default '',
  due_date date not null,
  due_time text, -- local HH:MM (nullable)
  deadline_date date, -- optional harder deadline date
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  is_top_priority boolean not null default false,
  is_event boolean not null default false,
  is_completed boolean not null default false,
  completed_at timestamptz,
  recurrence text not null default 'none'
    check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  reminder_minutes integer check (reminder_minutes is null or reminder_minutes between 0 and 10080),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tasks enable row level security;

drop policy if exists "Users manage own tasks" on public.tasks;
create policy "Users manage own tasks"
  on public.tasks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_tasks_user_due_date on public.tasks(user_id, due_date);
create index if not exists idx_tasks_user_completed on public.tasks(user_id, is_completed);
create index if not exists idx_tasks_category_id on public.tasks(category_id);

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. SUBTASKS (checklist items inside a task)
-- ----------------------------------------------------------------------------
create table if not exists public.subtasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 140),
  is_completed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.subtasks enable row level security;

drop policy if exists "Users manage own subtasks" on public.subtasks;
create policy "Users manage own subtasks"
  on public.subtasks for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.tasks t
      where t.id = task_id and t.user_id = auth.uid()
    )
  );

create index if not exists idx_subtasks_task_id on public.subtasks(task_id);
create index if not exists idx_subtasks_user_id on public.subtasks(user_id);

-- ----------------------------------------------------------------------------
-- 5. HABITS
-- ----------------------------------------------------------------------------
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(trim(name)) between 1 and 100),
  description text not null default '',
  frequency text not null default 'daily'
    check (frequency in ('daily', 'weekly')),
  target_per_week integer not null default 7 check (target_per_week between 1 and 7),
  icon text not null default 'sparkles',
  color text not null default '#8B6FE3',
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.habits enable row level security;

drop policy if exists "Users manage own habits" on public.habits;
create policy "Users manage own habits"
  on public.habits for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_habits_user_id on public.habits(user_id);

drop trigger if exists habits_set_updated_at on public.habits;
create trigger habits_set_updated_at
  before update on public.habits
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. HABIT LOGS (daily completion records)
-- ----------------------------------------------------------------------------
create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  completed_date date not null,
  created_at timestamptz not null default now(),
  unique (habit_id, completed_date)
);

alter table public.habit_logs enable row level security;

drop policy if exists "Users manage own habit logs" on public.habit_logs;
create policy "Users manage own habit logs"
  on public.habit_logs for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    )
  );

create index if not exists idx_habit_logs_user_date on public.habit_logs(user_id, completed_date);
create index if not exists idx_habit_logs_habit_id on public.habit_logs(habit_id);

-- ----------------------------------------------------------------------------
-- 7. NOTES (notes, colorful sticky notes, and personal journal entries)
-- ----------------------------------------------------------------------------
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null default '',
  content text not null default '',
  note_type text not null default 'note'
    check (note_type in ('note', 'sticky', 'journal')),
  color text not null default 'default',
  category text not null default 'General',
  tags text[] not null default '{}',
  is_pinned boolean not null default false,
  entry_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notes enable row level security;

drop policy if exists "Users manage own notes" on public.notes;
create policy "Users manage own notes"
  on public.notes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_notes_user_updated on public.notes(user_id, updated_at desc);
create index if not exists idx_notes_user_pinned on public.notes(user_id, is_pinned desc);

drop trigger if exists notes_set_updated_at on public.notes;
create trigger notes_set_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. GOALS
-- ----------------------------------------------------------------------------
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null check (char_length(trim(title)) between 1 and 140),
  description text not null default '',
  horizon text not null default 'short'
    check (horizon in ('short', 'long')),
  target_date date,
  progress integer not null default 0 check (progress between 0 and 100),
  is_completed boolean not null default false,
  completed_at timestamptz,
  color text not null default '#8B6FE3',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.goals enable row level security;

drop policy if exists "Users manage own goals" on public.goals;
create policy "Users manage own goals"
  on public.goals for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_goals_user_id on public.goals(user_id);

drop trigger if exists goals_set_updated_at on public.goals;
create trigger goals_set_updated_at
  before update on public.goals
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. GOAL MILESTONES
-- ----------------------------------------------------------------------------
create table if not exists public.goal_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  goal_id uuid not null references public.goals(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 140),
  is_completed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.goal_milestones enable row level security;

drop policy if exists "Users manage own milestones" on public.goal_milestones;
create policy "Users manage own milestones"
  on public.goal_milestones for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.user_id = auth.uid()
    )
  );

create index if not exists idx_goal_milestones_goal_id on public.goal_milestones(goal_id);
create index if not exists idx_goal_milestones_user_id on public.goal_milestones(user_id);

-- ----------------------------------------------------------------------------
-- 10. RESOLUTIONS (Yearly resolutions checklist)
-- ----------------------------------------------------------------------------
create table if not exists public.resolutions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  year integer not null default extract(year from now())::integer,
  title text not null check (char_length(trim(title)) between 1 and 180),
  is_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.resolutions enable row level security;

drop policy if exists "Users manage own resolutions" on public.resolutions;
create policy "Users manage own resolutions"
  on public.resolutions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_resolutions_user_year on public.resolutions(user_id, year);

drop trigger if exists resolutions_set_updated_at on public.resolutions;
create trigger resolutions_set_updated_at
  before update on public.resolutions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 11. AUTO-CREATE PROFILE & DEFAULT CATEGORIES ON SIGNUP
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  initial_name text;
begin
  initial_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'Friend'), '@', 1)
  );

  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, initial_name)
  on conflict (id) do nothing;

  insert into public.categories (user_id, name, color, icon)
  values
    (new.id, 'Personal', '#8B6FE3', 'heart'),
    (new.id, 'Study',    '#3B82F6', 'book-open'),
    (new.id, 'Work',     '#0EA5E9', 'briefcase'),
    (new.id, 'Health',   '#10B981', 'activity'),
    (new.id, 'Shopping', '#F59E0B', 'shopping-bag')
  on conflict (user_id, name) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
