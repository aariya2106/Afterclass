-- =========================================================
-- AFTERCLASS: PHASE 1 DATABASE FOUNDATION
-- Based on Study App PRD v0.3
-- =========================================================

create extension if not exists pgcrypto;

-- =========================================================
-- 1. STUDENT PROFILES
-- =========================================================

create table public.profiles (
    user_id uuid primary key references auth.users(id) on delete cascade,
    display_name text,
    nickname text,
    education_level text check (
        education_level in ('high_school', 'university')
    ),
    birth_date date,
    time_zone text not null default 'UTC',
    daily_goal_minutes integer not null default 60
        check (daily_goal_minutes between 1 and 1440),
    onboarding_completed boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- =========================================================
-- 2. SUBJECTS
-- =========================================================

create table public.subjects (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    name text not null check (char_length(trim(name)) between 1 and 100),
    color text not null default '#6366F1',
    strength text not null default 'mediocre'
        check (strength in ('weak', 'mediocre', 'strong')),
    goal_percentage numeric(5,2)
        check (goal_percentage between 0 and 100),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    unique (id, user_id)
);

create index subjects_user_id_idx
on public.subjects(user_id);

-- =========================================================
-- 3. FOLDERS
-- =========================================================

create table public.folders (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    subject_id uuid not null,
    name text not null check (char_length(trim(name)) between 1 and 100),
    is_default boolean not null default false,
    created_at timestamptz not null default now(),

    unique (id, subject_id, user_id),
    unique (subject_id, user_id, name),

    foreign key (subject_id, user_id)
        references public.subjects(id, user_id)
        on delete cascade
);

create index folders_user_subject_idx
on public.folders(user_id, subject_id);

-- =========================================================
-- 4. AUTOMATIC PROFILE CREATION
-- =========================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (
        user_id,
        display_name,
        nickname
    )
    values (
        new.id,
        nullif(new.raw_user_meta_data ->> 'display_name', ''),
        nullif(new.raw_user_meta_data ->> 'nickname', '')
    );

    return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- =========================================================
-- 5. AUTOMATIC DEFAULT FOLDERS
-- =========================================================

create or replace function public.create_default_folders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.folders (
        user_id,
        subject_id,
        name,
        is_default
    )
    values
        (new.user_id, new.id, 'Notes', true),
        (new.user_id, new.id, 'Past papers', true),
        (new.user_id, new.id, 'Assignments', true);

    return new;
end;
$$;

create trigger on_subject_created
after insert on public.subjects
for each row execute procedure public.create_default_folders();

-- =========================================================
-- 6. FILES
-- =========================================================

create table public.files (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    subject_id uuid not null,
    folder_id uuid not null,
    original_name text not null check (char_length(original_name) between 1 and 255),
    storage_path text not null unique,
    mime_type text not null,
    size_bytes bigint not null check (
        size_bytes > 0 and size_bytes <= 20971520
    ),
    processing_status text not null default 'pending'
        check (
            processing_status in (
                'pending',
                'processing',
                'completed',
                'failed'
            )
        ),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    foreign key (subject_id, user_id)
        references public.subjects(id, user_id)
        on delete cascade,

    foreign key (folder_id, subject_id, user_id)
        references public.folders(id, subject_id, user_id)
        on delete cascade
);

create index files_user_subject_idx
on public.files(user_id, subject_id);

create index files_folder_idx
on public.files(folder_id);

-- =========================================================
-- 7. UPDATED_AT TRIGGER
-- =========================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create trigger profiles_updated_at
before update on public.profiles
for each row execute procedure public.set_updated_at();

create trigger subjects_updated_at
before update on public.subjects
for each row execute procedure public.set_updated_at();

create trigger files_updated_at
before update on public.files
for each row execute procedure public.set_updated_at();

-- =========================================================
-- 8. ENABLE ROW LEVEL SECURITY
-- =========================================================

alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.folders enable row level security;
alter table public.files enable row level security;

-- Profiles

create policy "Users can view their own profile"
on public.profiles for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can insert their own profile"
on public.profiles for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their own profile"
on public.profiles for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Subjects

create policy "Users can view their own subjects"
on public.subjects for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can create their own subjects"
on public.subjects for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their own subjects"
on public.subjects for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their own subjects"
on public.subjects for delete
to authenticated
using (auth.uid() = user_id);

-- Folders

create policy "Users can view their own folders"
on public.folders for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can create their own folders"
on public.folders for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their own folders"
on public.folders for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their own folders"
on public.folders for delete
to authenticated
using (auth.uid() = user_id);

-- Files

create policy "Users can view their own files"
on public.files for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can upload their own file records"
on public.files for insert
to authenticated
with check (
    auth.uid() = user_id
    and storage_path like (
        user_id::text || '/' || subject_id::text || '/' || folder_id::text || '/%'
    )
);

create policy "Users can update their own file records"
on public.files for update
to authenticated
using (auth.uid() = user_id)
with check (
    auth.uid() = user_id
    and storage_path like (
        user_id::text || '/' || subject_id::text || '/' || folder_id::text || '/%'
    )
);

create policy "Users can delete their own file records"
on public.files for delete
to authenticated
using (auth.uid() = user_id);

-- =========================================================
-- 9. DATABASE PERMISSIONS
-- =========================================================

grant usage on schema public to authenticated;

grant select, insert, update, delete
on public.profiles,
   public.subjects,
   public.folders,
   public.files
to authenticated;

-- =========================================================
-- 10. PRIVATE STORAGE BUCKET
-- =========================================================

insert into storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
values (
    'student-files',
    'student-files',
    false,
    20971520,
    array[
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'text/plain',
        'image/jpeg',
        'image/png',
        'image/webp'
    ]
)
on conflict (id) do update set
    public = false,
    file_size_limit = 20971520,
    allowed_mime_types = excluded.allowed_mime_types;

-- Storage paths must start with the authenticated user's UUID.
-- Example: user-id/subject-id/folder-id/document.pdf

create policy "Users can view their own stored files"
on storage.objects for select
to authenticated
using (
    bucket_id = 'student-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users can upload their own stored files"
on storage.objects for insert
to authenticated
with check (
    bucket_id = 'student-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users can update their own stored files"
on storage.objects for update
to authenticated
using (
    bucket_id = 'student-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
    bucket_id = 'student-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users can delete their own stored files"
on storage.objects for delete
to authenticated
using (
    bucket_id = 'student-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- =========================================================
-- END OF PHASE 1 MIGRATION
-- =========================================================
