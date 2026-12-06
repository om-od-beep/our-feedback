-- Выполнить один раз в Supabase SQL Editor после обновления файлов.
alter table public.entries add column if not exists rating_score integer not null default 3 check (rating_score between 1 and 5);
alter table public.entries add column if not exists initiative_author text check (initiative_author in ('Олег','Рита','Вместе'));
alter table public.profiles add column if not exists avatar_url text;

create table if not exists public.entry_reactions (
  entry_id uuid not null references public.entries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('up','down')),
  created_at timestamptz not null default now(),
  primary key(entry_id,user_id)
);
alter table public.entry_reactions enable row level security;
drop policy if exists "members can read entry reactions" on public.entry_reactions;
create policy "members can read entry reactions" on public.entry_reactions
for select to authenticated using (public.is_active_member());
drop policy if exists "members manage own entry reactions" on public.entry_reactions;
create policy "members manage own entry reactions" on public.entry_reactions
for all to authenticated using (user_id=auth.uid() and public.is_active_member())
with check (user_id=auth.uid() and public.is_active_member());

grant select, insert, update, delete on public.entry_reactions to authenticated;
