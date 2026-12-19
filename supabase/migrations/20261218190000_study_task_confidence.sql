alter table public.study_sessions
add column task_id uuid,
add column confidence_rating integer
    check (confidence_rating between 1 and 5);

alter table public.tasks
add constraint tasks_id_user_id_key unique (id, user_id);

alter table public.study_sessions
add constraint study_sessions_task_user_fkey
foreign key (task_id, user_id)
references public.tasks(id, user_id)
on delete set null (task_id);