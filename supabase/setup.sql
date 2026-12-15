-- 같이 해요, 설거지 — 어디서든 연결(클라우드) 버전용 표
-- Supabase > SQL Editor > New query 에 전부 붙여 넣고 [Run]을 누르세요. 여러 번 실행해도 괜찮아요.
-- '반 열쇠'(링크 안의 긴 글자)를 아는 사람만 그 반의 명단 · 기록 · 메모를 읽고 쓸 수 있어요.

create table if not exists public.itda_people (
  room text not null,
  id text not null,
  name text not null,
  c int not null default 0,
  ord int not null default 0,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (room, id)
);

create table if not exists public.itda_runs (
  room text not null,
  who text not null,
  t bigint not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (room, who, t)
);

create table if not exists public.itda_memos (
  room text not null,
  id text not null,
  who text not null,
  t bigint not null,
  text text not null default '',
  arch boolean not null default false,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (room, id)
);

-- 앱이 보내는 반 열쇠(x-itda-room 머리글)
create or replace function public.itda_room() returns text
language sql stable as $$
  select coalesce(current_setting('request.headers', true)::json ->> 'x-itda-room', '')
$$;

alter table public.itda_people enable row level security;
alter table public.itda_runs enable row level security;
alter table public.itda_memos enable row level security;

drop policy if exists "itda room people" on public.itda_people;
drop policy if exists "itda room runs" on public.itda_runs;
drop policy if exists "itda room memos" on public.itda_memos;

create policy "itda room people" on public.itda_people for all to anon, authenticated
  using (length(room) >= 16 and room = public.itda_room())
  with check (length(room) >= 16 and room = public.itda_room());
create policy "itda room runs" on public.itda_runs for all to anon, authenticated
  using (length(room) >= 16 and room = public.itda_room())
  with check (length(room) >= 16 and room = public.itda_room());
create policy "itda room memos" on public.itda_memos for all to anon, authenticated
  using (length(room) >= 16 and room = public.itda_room())
  with check (length(room) >= 16 and room = public.itda_room());

grant select, insert, update, delete on public.itda_people, public.itda_runs, public.itda_memos to anon, authenticated;
