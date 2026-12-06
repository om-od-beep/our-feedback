# Наша обратная связь

Приватное веб-приложение для двух пользователей. Стек: HTML, CSS, JavaScript ES modules, Supabase, Chart.js, GitHub Pages.

## 1. Что уже реализовано в исходниках

- Экран входа по email и паролю.
- Проверка членства в allowlist `app_members`.
- Общий просмотр записей.
- Создание, редактирование и удаление собственных записей.
- Фильтры архива по тексту, категории, типу, автору и датам.
- Главная статистика и график Chart.js.
- Внутренние уведомления через Supabase Realtime.
- Подписка на браузерные push-уведомления.
- SQL-схема и RLS-политики.
- Базовые ограничения случайного копирования.

## 2. Настройка Supabase

1. Создайте проект Supabase.
2. Откройте SQL Editor и выполните `supabase/schema.sql`.
3. В Authentication -> Users создайте ровно два аккаунта с email и паролями.
4. Скопируйте UUID обоих пользователей.
5. В SQL Editor выполните запрос, заменив UUID и отображаемые имена:

```sql
insert into public.app_members(user_id, display_name) values
('UUID-ПЕРВОГО-ПОЛЬЗОВАТЕЛЯ', 'Первый пользователь'),
('UUID-ВТОРОГО-ПОЛЬЗОВАТЕЛЯ', 'Второй пользователь');

insert into public.profiles(id, display_name) values
('UUID-ПЕРВОГО-ПОЛЬЗОВАТЕЛЯ', 'Первый пользователь'),
('UUID-ВТОРОГО-ПОЛЬЗОВАТЕЛЯ', 'Второй пользователь');
```

6. В Project Settings -> API скопируйте Project URL и publishable/anon key в `js/config.js`.
7. В Authentication -> URL Configuration укажите адрес опубликованного сайта в Site URL и Redirect URLs.
8. В Database -> Publications включите `entries` и `notifications` в `supabase_realtime`.

**Не помещайте service_role key в клиентские файлы.** Он имеет расширенные права и должен оставаться только на сервере.

## 3. Локальный запуск

ES modules и Service Worker требуют HTTP(S), поэтому не открывайте `index.html` двойным кликом. Запустите локальный сервер, например:

```bash
python -m http.server 8000
```

Откройте `http://localhost:8000`.

## 4. GitHub Pages

1. Создайте GitHub-репозиторий.
2. Загрузите содержимое этой папки в корень репозитория.
3. В Settings -> Pages выберите Deploy from a branch, ветку `main`, папку `/ (root)`.
4. Скопируйте опубликованный URL в Supabase Authentication -> URL Configuration.

GitHub Pages предоставляет HTTPS для стандартного домена `github.io`, что нужно для Service Worker и Web Push.

## 5. Push-уведомления

Внутренние уведомления Realtime работают после включения публикации таблиц. Для push при закрытой вкладке:

1. Сгенерируйте VAPID key pair.
2. Публичный ключ внесите в `VAPID_PUBLIC_KEY` в `js/config.js`.
3. Разверните `supabase/functions/push` через Supabase CLI.
4. Установите Edge Function secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (например, `mailto:admin@example.com`).
5. Создайте Database Webhook на `public.notifications`, событие INSERT, URL развернутой Edge Function.
6. Убедитесь, что браузер разрешил уведомления.

Не добавляйте приватный VAPID key и service role key в GitHub.

## 6. Важные ограничения и дальнейшая проверка

- Блокировка копирования, контекстного меню и некоторых горячих клавиш является лишь сдерживающей мерой. Она не защищает от DevTools, снимков экрана ОС, второго устройства или ручного переписывания.
- Клиентский код на GitHub Pages публичен. Приватность обеспечивается авторизацией и RLS, а не сокрытием исходников.
- Уведомления браузера требуют разрешения пользователя. Доставка зависит от браузера, ОС и настроек энергосбережения.
- Перед реальным использованием проверьте оба аккаунта в отдельных браузерах: каждый должен читать все записи, но изменять и удалять только свои.
- Рекомендуется включить MFA для обоих аккаунтов и настроить резервное копирование проекта Supabase.

## 7. Перед первой публикацией

Проверьте `js/config.js`, allowlist из двух аккаунтов, RLS и Redirect URLs. Не публикуйте проект до выполнения этих шагов.
