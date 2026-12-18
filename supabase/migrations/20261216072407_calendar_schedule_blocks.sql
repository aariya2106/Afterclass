-- AFTERCLASS: WEEKLY CALENDAR SCHEDULE BLOCKS

create table public.schedule_blocks (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    subject_id uuid,

    weekday integer not null
        check (weekday between 1 and 7),

    start_time time not null,
    end_time time not null,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    check (end_time > start_time),

    foreign key (subject_id, user_id)
        references public.subjects(id, user_id)
        on delete set null (subject_id)
);

create index schedule_blocks_user_weekday_idx
on public.schedule_blocks(user_id, weekday, start_time);

create trigger schedule_blocks_updated_at
before update on public.schedule_blocks
for each row execute procedure public.set_updated_at();

alter table public.schedule_blocks enable row level security;

create policy "Users can manage their own schedule blocks"
on public.schedule_blocks
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

grant select, insert, update, delete
on public.schedule_blocks
to authenticated;
