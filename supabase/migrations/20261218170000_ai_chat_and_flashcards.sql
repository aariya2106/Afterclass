-- AFTERCLASS: AI CHAT HISTORY & FLASHCARDS

-- 1. AI CHAT MESSAGES
create table public.ai_messages (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    subject_id uuid,
    role text not null check (role in ('user', 'assistant')),
    content text not null check (char_length(trim(content)) between 1 and 20000),
    plan_blocks jsonb,
    sources jsonb,
    created_at timestamptz not null default now(),

    foreign key (subject_id, user_id)
        references public.subjects(id, user_id)
        on delete set null (subject_id)
);

create index ai_messages_user_created_idx
on public.ai_messages(user_id, created_at asc);

-- 2. FLASHCARD SETS
create table public.flashcard_sets (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    subject_id uuid not null,
    title text not null check (char_length(trim(title)) between 1 and 200),
    source_summary text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    unique (id, user_id),

    foreign key (subject_id, user_id)
        references public.subjects(id, user_id)
        on delete cascade
);

create index flashcard_sets_user_subject_idx
on public.flashcard_sets(user_id, subject_id, created_at desc);

-- 3. FLASHCARDS
create table public.flashcards (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    set_id uuid not null,
    subject_id uuid not null,
    front text not null check (char_length(trim(front)) between 1 and 1000),
    back text not null check (char_length(trim(back)) between 1 and 4000),
    position integer not null default 0 check (position >= 0),
    mastered boolean not null default false,
    last_reviewed_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    foreign key (set_id, user_id)
        references public.flashcard_sets(id, user_id)
        on delete cascade,

    foreign key (subject_id, user_id)
        references public.subjects(id, user_id)
        on delete cascade
);

create index flashcards_set_position_idx
on public.flashcards(set_id, position);

create index flashcards_user_subject_idx
on public.flashcards(user_id, subject_id);

-- UPDATED_AT TRIGGERS
create trigger flashcard_sets_updated_at
before update on public.flashcard_sets
for each row execute procedure public.set_updated_at();

create trigger flashcards_updated_at
before update on public.flashcards
for each row execute procedure public.set_updated_at();

-- ROW LEVEL SECURITY
alter table public.ai_messages enable row level security;
alter table public.flashcard_sets enable row level security;
alter table public.flashcards enable row level security;

create policy "Users can manage their own AI messages"
on public.ai_messages for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can manage their own flashcard sets"
on public.flashcard_sets for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can manage their own flashcards"
on public.flashcards for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- PERMISSIONS
grant select, insert, update, delete
on public.ai_messages, public.flashcard_sets, public.flashcards
to authenticated;
