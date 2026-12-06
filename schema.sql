-- Выполнить в Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.app_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete restrict,
  category text not null check (category in ('Быт','Общение','Свидания','Близость','Планы на будущее')),
  sentiment text not null check (sentiment in ('positive','negative')),
  title varchar(120) not null,
  content varchar(10000) not null,
  mood_score integer not null check (mood_score between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists entries_created_at_idx on public.entries(created_at desc);
create index if not exists entries_author_id_idx on public.entries(author_id);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  entry_id uuid references public.entries(id) on delete cascade,
  event_type text not null check(event_type in ('entry_created','entry_updated')),
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_recipient_created_idx on public.notifications(recipient_id,created_at desc);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  subscription jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  browser_notifications boolean not null default false,
  updated_at timestamptz not null default now()
);

create or replace function public.is_active_member()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.app_members m where m.user_id=auth.uid() and m.active=true); $$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at=now(); return new; end; $$;
drop trigger if exists entries_set_updated_at on public.entries;
create trigger entries_set_updated_at before update on public.entries for each row execute function public.set_updated_at();

-- Не доверяем author_id, переданному браузером.
create or replace function public.enforce_entry_author()
returns trigger language plpgsql as $$
begin
  if tg_op='INSERT' then new.author_id=auth.uid();
  else
    if old.author_id<>auth.uid() then raise exception 'You can only edit your own entries'; end if;
    new.author_id=old.author_id;
  end if;
  return new;
end; $$;
drop trigger if exists entries_author_guard on public.entries;
create trigger entries_author_guard before insert or update on public.entries for each row execute function public.enforce_entry_author();

-- Уведомление второму участнику. Доставка браузерного push настраивается отдельно через Database Webhook.
create or replace function public.notify_other_member()
returns trigger language plpgsql security definer set search_path=public
as $$
declare member_row record; event_name text; event_title text;
begin
  if tg_op='INSERT' then event_name='entry_created'; event_title='Новая запись: '||new.title;
  else event_name='entry_updated'; event_title='Запись изменена: '||new.title;
  end if;
  for member_row in select user_id from public.app_members where active=true and user_id<>new.author_id loop
    insert into public.notifications(recipient_id,actor_id,entry_id,event_type,title,body)
    values(member_row.user_id,new.author_id,new.id,event_name,event_title,left(new.content,180));
  end loop;
  return new;
end; $$;
drop trigger if exists entries_notify_other on public.entries;
create trigger entries_notify_other after insert or update on public.entries for each row execute function public.notify_other_member();

alter table public.app_members enable row level security;
alter table public.profiles enable row level security;
alter table public.entries enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.user_settings enable row level security;

-- Состав участников виден только авторизованным участникам пары.
create policy "members can read members" on public.app_members for select to authenticated using (public.is_active_member());
create policy "members can read profiles" on public.profiles for select to authenticated using (public.is_active_member());
create policy "members can update own profile" on public.profiles for update to authenticated using (id=auth.uid() and public.is_active_member()) with check (id=auth.uid() and public.is_active_member());

create policy "members can read all entries" on public.entries for select to authenticated using (public.is_active_member());
create policy "members can create entries" on public.entries for insert to authenticated with check (public.is_active_member() and author_id=auth.uid());
create policy "authors can update own entries" on public.entries for update to authenticated using (public.is_active_member() and author_id=auth.uid()) with check (public.is_active_member() and author_id=auth.uid());
create policy "authors can delete own entries" on public.entries for delete to authenticated using (public.is_active_member() and author_id=auth.uid());

create policy "members read own notifications" on public.notifications for select to authenticated using (recipient_id=auth.uid() and public.is_active_member());
create policy "members mark own notifications read" on public.notifications for update to authenticated using (recipient_id=auth.uid() and public.is_active_member()) with check (recipient_id=auth.uid() and public.is_active_member());

create policy "members manage own push subscriptions" on public.push_subscriptions for select to authenticated using (user_id=auth.uid() and public.is_active_member());
create policy "members add own push subscriptions" on public.push_subscriptions for insert to authenticated with check (user_id=auth.uid() and public.is_active_member());
create policy "members update own push subscriptions" on public.push_subscriptions for update to authenticated using (user_id=auth.uid() and public.is_active_member()) with check (user_id=auth.uid() and public.is_active_member());
create policy "members delete own push subscriptions" on public.push_subscriptions for delete to authenticated using (user_id=auth.uid() and public.is_active_member());

create policy "members manage own settings" on public.user_settings for all to authenticated using (user_id=auth.uid() and public.is_active_member()) with check (user_id=auth.uid() and public.is_active_member());

-- Realtime: включить таблицы entries и notifications в Supabase -> Database -> Publications -> supabase_realtime.
