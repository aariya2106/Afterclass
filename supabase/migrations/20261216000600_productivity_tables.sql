-- AFTERCLASS: PRODUCTIVITY TABLES

-- 1. STUDY TASKS
create table public.tasks (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    subject_id uuid,
    title text not null check (char_length(trim(title)) between 1 and 200),
    estimate integer not null default 25 check (estimate between 1 and 1440),
    due_date date,
    status text not null default 'pending'
        check (status in ('pending', 'done')),
    completed_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    foreign key (subject_id, user_id)
        references public.subjects(id, user_id)
        on delete set null (subject_id)
);

create index tasks_user_due_idx
on public.tasks(user_id, due_date);

-- 2. DEADLINES
create table public.deadlines (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    subject_id uuid,
    title text not null check (char_length(trim(title)) between 1 and 200),
    type text not null default 'assignment'
        check (type in ('exam', 'assignment', 'project', 'other')),
    due_time timestamptz not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    foreign key (subject_id, user_id)
        references public.subjects(id, user_id)
        on delete set null (subject_id)
);

create index deadlines_user_due_idx
on public.deadlines(user_id, due_time);

-- 3. COMPLETED STUDY SESSIONS
create table public.study_sessions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    subject_id uuid,
    duration_minutes integer not null
        check (duration_minutes between 1 and 1440),
    started_at timestamptz not null,
    completed_at timestamptz not null default now(),
    created_at timestamptz not null default now(),

    foreign key (subject_id, user_id)
        references public.subjects(id, user_id)
        on delete set null (subject_id)
);

create index study_sessions_user_completed_idx
on public.study_sessions(user_id, completed_at);

-- 4. DAILY ACTIVITY AGGREGATES
create table public.activity_days (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    date date not null,
    app_opened boolean not null default false,
    tasks integer not null default 0 check (tasks >= 0),
    study_minutes integer not null default 0 check (study_minutes >= 0),
    cards integer not null default 0 check (cards >= 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    unique (user_id, date)
);

create index activity_days_user_date_idx
on public.activity_days(user_id, date desc);

-- UPDATED_AT TRIGGERS
create trigger tasks_updated_at
before update on public.tasks
for each row execute procedure public.set_updated_at();

create trigger deadlines_updated_at
before update on public.deadlines
for each row execute procedure public.set_updated_at();

create trigger activity_days_updated_at
before update on public.activity_days
for each row execute procedure public.set_updated_at();

-- ROW LEVEL SECURITY
alter table public.tasks enable row level security;
alter table public.deadlines enable row level security;
alter table public.study_sessions enable row level security;
alter table public.activity_days enable row level security;

-- Tasks
create policy "Users can manage their own tasks"
on public.tasks for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Deadlines
create policy "Users can manage their own deadlines"
on public.deadlines for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Study sessions
create policy "Users can view their own study sessions"
on public.study_sessions for select to authenticated
using (auth.uid() = user_id);

create policy "Users can create their own study sessions"
on public.study_sessions for insert to authenticated
with check (auth.uid() = user_id);

-- Activity days
create policy "Users can view their own activity"
on public.activity_days for select to authenticated
using (auth.uid() = user_id);

create policy "Users can manage their own activity"
on public.activity_days for insert to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their own activity"
on public.activity_days for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- PERMISSIONS
grant select, insert, update, delete
on public.tasks, public.deadlines, public.study_sessions, public.activity_days
to authenticated;
