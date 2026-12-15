-- 같이 해요, 설거지 — 어디서든 연결(클라우드) 버전 서버 설정
-- Supabase > SQL Editor > New query 에 전부 붙여 넣고 [Run]을 누르세요. 여러 번 실행해도 괜찮아요.
-- 로그인한 사람(Supabase > Authentication > Users 에 있는 계정)만 명단 · 기록 · 메모를 읽고 쓰고,
-- 실시간 화면(비공개 채널 itda:main)을 주고받을 수 있어요.

create table if not exists public.itda_people (
  room text not null default 'main',
  id text not null,
  name text not null,
  c int not null default 0,
  ord int not null default 0,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (room, id)
);

create table if not exists public.itda_runs (
  room text not null default 'main',
  who text not null,
  t bigint not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (room, who, t)
);

create table if not exists public.itda_memos (
  room text not null default 'main',
  id text not null,
  who text not null,
  t bigint not null,
  text text not null default '',
  arch boolean not null default false,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (room, id)
);

alter table public.itda_people alter column room set default 'main';
-- 손잡이(R 오른손잡이 · L 왼손잡이) — 12-16 추가
alter table public.itda_people add column if not exists hand text not null default 'R';
alter table public.itda_runs alter column room set default 'main';
alter table public.itda_memos alter column room set default 'main';

alter table public.itda_people enable row level security;
alter table public.itda_runs enable row level security;
alter table public.itda_memos enable row level security;

-- 예전 '반 열쇠' 규칙은 지운다
drop policy if exists "itda room people" on public.itda_people;
drop policy if exists "itda room runs" on public.itda_runs;
drop policy if exists "itda room memos" on public.itda_memos;
drop function if exists public.itda_room();

-- 로그인한 사람만
drop policy if exists "itda signed in people" on public.itda_people;
drop policy if exists "itda signed in runs" on public.itda_runs;
drop policy if exists "itda signed in memos" on public.itda_memos;
create policy "itda signed in people" on public.itda_people for all to authenticated using (true) with check (true);
create policy "itda signed in runs" on public.itda_runs for all to authenticated using (true) with check (true);
create policy "itda signed in memos" on public.itda_memos for all to authenticated using (true) with check (true);

revoke all on public.itda_people, public.itda_runs, public.itda_memos from anon;
grant select, insert, update, delete on public.itda_people, public.itda_runs, public.itda_memos to authenticated;

-- 실시간(화면 · 카메라 · 선생님 명령): 로그인한 사람만 비공개 채널 itda:main 을 듣고 보낼 수 있다
drop policy if exists "itda realtime receive" on realtime.messages;
drop policy if exists "itda realtime send" on realtime.messages;
create policy "itda realtime receive" on realtime.messages for select to authenticated
  using ((select realtime.topic()) = 'itda:main' and realtime.messages.extension in ('broadcast'));
create policy "itda realtime send" on realtime.messages for insert to authenticated
  with check ((select realtime.topic()) = 'itda:main' and realtime.messages.extension in ('broadcast'));
