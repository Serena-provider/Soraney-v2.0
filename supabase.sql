begin;

create table if not exists public.learning (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(display_name) <= 200),
  state jsonb not null default '{}'::jsonb
);

alter table public.learning add column if not exists revision bigint not null default 0;
alter table public.learning enable row level security;
drop policy if exists "own read" on public.learning;
drop policy if exists "own insert" on public.learning;
drop policy if exists "own update" on public.learning;
create policy "own read" on public.learning for select to authenticated using (auth.uid() = id);
revoke all on public.learning from public, anon, authenticated;
grant select on public.learning to authenticated;

create or replace function public.soraney_save_progress(
  expected_revision bigint, new_state jsonb, new_display_name text
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  result_revision bigint;
begin
  if owner_id is null then
    raise exception 'Authentication required';
  end if;
  if jsonb_typeof(new_state) is distinct from 'object'
     or jsonb_typeof(new_state->'events') is distinct from 'array'
     or length(new_display_name) > 200
     or length(coalesce(new_state->>'group', '')) > 100 then
    raise exception 'Invalid learning state';
  end if;

  if expected_revision = 0 then
    insert into public.learning(id, state, display_name, revision)
    values(owner_id, new_state, new_display_name, 1)
    on conflict(id) do nothing
    returning revision into result_revision;
    if found then return result_revision; end if;
  end if;

  update public.learning
  set state = new_state, display_name = new_display_name, revision = revision + 1
  where id = owner_id and revision = expected_revision
  returning revision into result_revision;
  return result_revision;
end;
$$;

create or replace function public.soraney_scores(requested_group text default null)
returns table(name text, total_xp numeric, weekly_xp numeric, monthly_xp numeric)
language sql stable security definer set search_path = ''
as $$
  with dates as (
    select (now() at time zone 'Asia/Ho_Chi_Minh')::date as today
  )
  select l.display_name,
         coalesce(points.total, 0),
         coalesce(points.weekly, 0),
         coalesce(points.monthly, 0)
  from public.learning l
  cross join dates
  cross join lateral (
    select sum(xp) as total,
           sum(xp) filter (where event_day >= date_trunc('week', today::timestamp)::date::text and event_day <= today::text) as weekly,
           sum(xp) filter (where event_day >= date_trunc('month', today::timestamp)::date::text and event_day <= today::text) as monthly
    from (
      select e->>'date' as event_day,
             case when jsonb_typeof(e->'xp') = 'number' then greatest(0, least(100000, (e->>'xp')::numeric)) else 0 end as xp
      from jsonb_array_elements(case when jsonb_typeof(l.state->'events') = 'array' then l.state->'events' else '[]'::jsonb end) as events(e)
    ) entries
  ) points
  where auth.uid() is not null
    and (requested_group is null or (
      requested_group <> ''
      and l.state->>'group' = requested_group
      and exists (
        select 1 from public.learning mine
        where mine.id = auth.uid() and mine.state->>'group' = requested_group
      )
    ));
$$;

drop function if exists public.community_scores(text);
revoke all on function public.soraney_save_progress(bigint, jsonb, text) from public, anon;
revoke all on function public.soraney_scores(text) from public, anon;
grant execute on function public.soraney_save_progress(bigint, jsonb, text) to authenticated;
grant execute on function public.soraney_scores(text) to authenticated;

commit;
