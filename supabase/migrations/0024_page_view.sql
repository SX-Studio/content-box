-- First-party, cookieless pageview counts — the numbers behind "how many visitors".
--
-- Privacy model unchanged: a row holds a route pattern (never an id or an invite token),
-- the external referrer's HOST, a coarse country and a random per-tab session id that is
-- not linked to any account. No IP, no user agent, no account id.
create table if not exists public.page_view (
  id            bigint generated always as identity primary key,
  path          text not null,
  referrer_host text,
  country       text,
  session_id    text,
  created_at    timestamptz not null default now()
);

create index if not exists page_view_created_idx on public.page_view (created_at desc);

-- Deny-by-default like every other table: written and read by the service role only.
alter table public.page_view enable row level security;
revoke all on public.page_view from anon, authenticated;
grant select, insert, delete on public.page_view to service_role;

-- The one aggregate the stats endpoint returns: 30 days, Europe/Brussels days.
create or replace function public.visitor_stats()
returns jsonb
language sql
stable
set search_path = public
as $$
with today as (
  select (now() at time zone 'Europe/Brussels')::date as t
),
ev as (
  select e.path, e.referrer_host, e.country, e.session_id,
         (e.created_at at time zone 'Europe/Brussels')::date as d
    from page_view e, today
   where e.created_at >= ((today.t - 29)::timestamp at time zone 'Europe/Brussels')
),
days as (
  select generate_series(today.t - 29, today.t, interval '1 day')::date as d from today
),
daily as (
  select d, count(distinct session_id) as visitors, count(*) as views from ev group by d
)
select jsonb_build_object(
  'today', (select jsonb_build_object('visitors', count(distinct session_id), 'views', count(*)) from ev, today where ev.d = today.t),
  'd7',    (select jsonb_build_object('visitors', count(distinct session_id), 'views', count(*)) from ev, today where ev.d > today.t - 7),
  'd30',   (select jsonb_build_object('visitors', count(distinct session_id), 'views', count(*)) from ev),
  'series', (select jsonb_agg(jsonb_build_object(
               'd', to_char(days.d, 'YYYY-MM-DD'),
               'visitors', coalesce(daily.visitors, 0),
               'views', coalesce(daily.views, 0)) order by days.d)
               from days left join daily on daily.d = days.d),
  'pages', coalesce((select jsonb_agg(jsonb_build_object('path', p.path, 'views', p.views, 'visitors', p.visitors) order by p.views desc)
               from (select path, count(*) as views, count(distinct session_id) as visitors
                       from ev group by path order by count(*) desc limit 8) p), '[]'::jsonb),
  'referrers', coalesce((select jsonb_agg(jsonb_build_object('host', r.referrer_host, 'visitors', r.visitors) order by r.visitors desc)
               from (select referrer_host, count(distinct session_id) as visitors
                       from ev where referrer_host is not null
                      group by referrer_host order by count(distinct session_id) desc limit 6) r), '[]'::jsonb),
  'countries', coalesce((select jsonb_agg(jsonb_build_object('country', c.country, 'visitors', c.visitors) order by c.visitors desc)
               from (select country, count(distinct session_id) as visitors
                       from ev where country is not null
                      group by country order by count(distinct session_id) desc limit 6) c), '[]'::jsonb)
);
$$;

-- PUBLIC must be revoked explicitly (see 0017): anon/authenticated inherit EXECUTE from it.
revoke all on function public.visitor_stats() from public, anon, authenticated;
grant execute on function public.visitor_stats() to service_role;
