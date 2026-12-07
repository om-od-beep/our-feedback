-- Выполнить ОДИН РАЗ в Supabase SQL Editor после создания двух пользователей
-- в Authentication -> Users. UUID должны принадлежать пользователям ЭТОГО проекта.

insert into public.app_members(user_id, display_name) values
('838a6474-9405-4ffe-a004-f75ce10e785d', 'Олег'),
('1af0c551-4c7b-496b-bbd9-b9e1f97ef413', 'Рита')
on conflict (user_id) do update
set display_name = excluded.display_name,
    active = true;

insert into public.profiles(id, display_name) values
('838a6474-9405-4ffe-a004-f75ce10e785d', 'Олег'),
('1af0c551-4c7b-496b-bbd9-b9e1f97ef413', 'Рита')
on conflict (id) do update
set display_name = excluded.display_name;
