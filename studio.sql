begin;

create table if not exists public.studio_roles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'teacher'))
);
alter table public.studio_roles enable row level security;
drop policy if exists studio_own_role on public.studio_roles;
create policy studio_own_role on public.studio_roles for select to authenticated using (id = auth.uid());
revoke all on public.studio_roles from public, anon, authenticated;
grant select on public.studio_roles to authenticated;

create table if not exists public.studio_lessons (
  id text primary key,
  draft jsonb not null,
  published jsonb,
  updated_at timestamptz default now()
);
alter table public.studio_lessons add column if not exists revision bigint not null default 1;
alter table public.studio_lessons enable row level security;
drop policy if exists studio_read on public.studio_lessons;
drop policy if exists studio_insert on public.studio_lessons;
drop policy if exists studio_update on public.studio_lessons;
create policy studio_read on public.studio_lessons for select to authenticated
  using (exists (select 1 from public.studio_roles where id = auth.uid()));
revoke all on public.studio_lessons from public, anon, authenticated;
grant select on public.studio_lessons to authenticated;

create or replace function public.studio_catalog() returns setof jsonb
language sql stable security definer set search_path = ''
as $$
  select published from public.studio_lessons
  where published is not null and auth.uid() is not null
  order by id;
$$;

create or replace function public.soraney_save_lesson(
  lesson jsonb, publish_now boolean, expected_revision bigint
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  lesson_id text := lesson->>'id';
  result_revision bigint;
begin
  if not exists (select 1 from public.studio_roles where id = auth.uid() and role = 'admin') then
    raise exception 'Tài khoản chưa có quyền sửa bài học';
  end if;

  if lesson_id is null or lesson_id !~ '^[a-zA-Z0-9_-]{1,100}$'
     or jsonb_typeof(lesson->'v') is distinct from 'string'
     or length(btrim(lesson->>'v')) = 0
     or coalesce(lesson->>'g', '') not in ('1','6','7','8','9','10','11')
     or jsonb_typeof(lesson->'p') is distinct from 'array'
     or jsonb_typeof(lesson->'q') is distinct from 'array' then
    raise exception 'Bài học không đúng cấu trúc';
  end if;

  if jsonb_array_length(lesson->'q') = 0 or exists (
    select 1 from jsonb_array_elements(lesson->'q') as items(q)
    where coalesce(q->>'id', '') = ''
       or jsonb_typeof(q->'q') is distinct from 'string'
       or length(btrim(q->>'q')) = 0
       or case when jsonb_typeof(q->'o') = 'array' then jsonb_array_length(q->'o') < 2 else true end
  ) or exists (
    select 1 from jsonb_array_elements(lesson->'q') as items(q)
    group by q->>'id' having count(*) > 1
  ) then
    raise exception 'Danh sách câu hỏi không hợp lệ';
  end if;

  if expected_revision = 0 then
    insert into public.studio_lessons(id, draft, published, revision)
    values(lesson_id, lesson, case when publish_now then lesson end, 1)
    on conflict(id) do nothing
    returning revision into result_revision;
    return result_revision;
  end if;

  update public.studio_lessons
  set draft = lesson,
      published = case when publish_now then lesson else published end,
      updated_at = now(),
      revision = revision + 1
  where id = lesson_id and revision = expected_revision
  returning revision into result_revision;
  return result_revision;
end;
$$;

revoke all on function public.studio_catalog() from public, anon;
revoke all on function public.soraney_save_lesson(jsonb, boolean, bigint) from public, anon;
grant execute on function public.studio_catalog() to authenticated;
grant execute on function public.soraney_save_lesson(jsonb, boolean, bigint) to authenticated;

commit;
