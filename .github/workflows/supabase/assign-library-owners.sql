-- Run after schema.sql, kats-library-schema.sql, and seed-book-titles.sql.
-- Replace both email placeholders with the existing Supabase Auth account emails.
-- This assigns each account to one personal library and copies the original
-- 48-book inventory into KK's private library without deleting shared records.
-- Missing profile rows for these existing Auth users are created automatically.
begin;

alter table public.profiles
  add column if not exists library_key text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_library_key_check'
  ) then
    alter table public.profiles
      add constraint profiles_library_key_check
      check (library_key in ('kass','kats'));
  end if;
end;
$$;

do $$
declare
  kass_user_id uuid;
  kats_user_id uuid;
  kass_matches integer;
  kats_matches integer;
  missing_titles integer;
begin
  select count(*) into kass_matches
  from auth.users
  where lower(email) = lower('KASS_ACCOUNT_EMAIL');

  select count(*) into kats_matches
  from auth.users
  where lower(email) = lower('KATS_ACCOUNT_EMAIL');

  if kass_matches <> 1 or kats_matches <> 1 then
    raise exception
      'KASS_ACCOUNT_EMAIL and KATS_ACCOUNT_EMAIL must each match exactly one Auth user';
  end if;

  select id into kass_user_id
  from auth.users
  where lower(email) = lower('KASS_ACCOUNT_EMAIL');

  select id into kats_user_id
  from auth.users
  where lower(email) = lower('KATS_ACCOUNT_EMAIL');

  if kass_user_id = kats_user_id then
    raise exception 'KK and Kat must use different Auth accounts';
  end if;

  insert into public.profiles (id, display_name)
  select u.id,
         coalesce(
           nullif(u.raw_user_meta_data->>'display_name', ''),
           split_part(u.email, '@', 1)
         )
  from auth.users u
  where u.id in (kass_user_id, kats_user_id)
  on conflict (id) do nothing;

  if not exists (select 1 from public.profiles where id = kass_user_id)
     or not exists (select 1 from public.profiles where id = kats_user_id) then
    raise exception 'Unable to create profiles for both Auth accounts';
  end if;

  update public.profiles set library_key = 'kass' where id = kass_user_id;
  update public.profiles set library_key = 'kats' where id = kats_user_id;

  with expected(book_title, book_author) as (values
    ('Shatter Me', 'Tahereh Mafi'),
    ('Unravel Me', 'Tahereh Mafi'),
    ('Ignite Me', 'Tahereh Mafi'),
    ('Restore Me', 'Tahereh Mafi'),
    ('Defy Me', 'Tahereh Mafi'),
    ('Imagine Me', 'Tahereh Mafi'),
    ('Unite Me', 'Tahereh Mafi'),
    ('Believe Me', 'Tahereh Mafi'),
    ('Shut Up and Write the Book', 'Jenna Moreci'),
    ('P.S. I Still Love You', 'Jenny Han'),
    ('Always and Forever, Lara Jean', 'Jenny Han'),
    ('Not If I Save You First', 'Ally Carter'),
    ('All Fall Down', 'Ally Carter'),
    ('See How They Run', 'Ally Carter'),
    ('Take the Key and Lock Her Up', 'Ally Carter'),
    ('The Blonde Who Came in from the Cold', 'Ally Carter'),
    ('Blonde Identity', 'Ally Carter'),
    ('Caraval', 'Stephanie Garber'),
    ('Legendary', 'Stephanie Garber'),
    ('Finale', 'Stephanie Garber'),
    ('House of Earth and Blood', 'Sarah J. Maas'),
    ('House of Sky and Breath', 'Sarah J. Maas'),
    ('House of Flame and Shadow', 'Sarah J. Maas'),
    ('Throne of Glass', 'Sarah J. Maas'),
    ('Crown of Midnight', 'Sarah J. Maas'),
    ('Heir of Fire', 'Sarah J. Maas'),
    ('Queen of Shadows', 'Sarah J. Maas'),
    ('Empire of Storms', 'Sarah J. Maas'),
    ('Tower of Dawn', 'Sarah J. Maas'),
    ('Kingdom of Ash', 'Sarah J. Maas'),
    ('Peculiar Stars', 'Rebecca Yarros'),
    ('Captivating', ''),
    ('A Darker Shade of Magic', 'V. E. Schwab'),
    ('The Invisible Life of Addie LaRue', 'V. E. Schwab'),
    ('Isles of the Emberdark', 'Brandon Sanderson'),
    ('Heavenbreaker', 'Sara Wolf'),
    ('The Ex Hex', 'Erin Sterling'),
    ('The Bridge Kingdom', 'Danielle L. Jensen'),
    ('The Traitor Queen', 'Danielle L. Jensen'),
    ('The Inadequate Heir', 'Danielle L. Jensen'),
    ('The Endless War', 'Danielle L. Jensen'),
    ('The Twisted Throne', 'Danielle L. Jensen'),
    ('Twilight', 'Stephenie Meyer'),
    ('New Moon', 'Stephenie Meyer'),
    ('Eclipse', 'Stephenie Meyer'),
    ('Breaking Dawn', 'Stephenie Meyer'),
    ('Midnight Sun', 'Stephenie Meyer'),
    ('An Ember in the Ashes', 'Sabaa Tahir')
  )
  select count(*) into missing_titles
  from expected e
  where not exists (
    select 1
    from public.books b
    where lower(btrim(b.title)) = lower(btrim(e.book_title))
      and coalesce(lower(btrim(b.author)), '') =
          coalesce(lower(btrim(nullif(e.book_author, ''))), '')
  );

  if missing_titles <> 0 then
    raise exception
      '% of the original 48 titles are missing from public.books; run seed-book-titles.sql first',
      missing_titles;
  end if;

  with expected(book_title, book_author) as (values
    ('Shatter Me', 'Tahereh Mafi'),
    ('Unravel Me', 'Tahereh Mafi'),
    ('Ignite Me', 'Tahereh Mafi'),
    ('Restore Me', 'Tahereh Mafi'),
    ('Defy Me', 'Tahereh Mafi'),
    ('Imagine Me', 'Tahereh Mafi'),
    ('Unite Me', 'Tahereh Mafi'),
    ('Believe Me', 'Tahereh Mafi'),
    ('Shut Up and Write the Book', 'Jenna Moreci'),
    ('P.S. I Still Love You', 'Jenny Han'),
    ('Always and Forever, Lara Jean', 'Jenny Han'),
    ('Not If I Save You First', 'Ally Carter'),
    ('All Fall Down', 'Ally Carter'),
    ('See How They Run', 'Ally Carter'),
    ('Take the Key and Lock Her Up', 'Ally Carter'),
    ('The Blonde Who Came in from the Cold', 'Ally Carter'),
    ('Blonde Identity', 'Ally Carter'),
    ('Caraval', 'Stephanie Garber'),
    ('Legendary', 'Stephanie Garber'),
    ('Finale', 'Stephanie Garber'),
    ('House of Earth and Blood', 'Sarah J. Maas'),
    ('House of Sky and Breath', 'Sarah J. Maas'),
    ('House of Flame and Shadow', 'Sarah J. Maas'),
    ('Throne of Glass', 'Sarah J. Maas'),
    ('Crown of Midnight', 'Sarah J. Maas'),
    ('Heir of Fire', 'Sarah J. Maas'),
    ('Queen of Shadows', 'Sarah J. Maas'),
    ('Empire of Storms', 'Sarah J. Maas'),
    ('Tower of Dawn', 'Sarah J. Maas'),
    ('Kingdom of Ash', 'Sarah J. Maas'),
    ('Peculiar Stars', 'Rebecca Yarros'),
    ('Captivating', ''),
    ('A Darker Shade of Magic', 'V. E. Schwab'),
    ('The Invisible Life of Addie LaRue', 'V. E. Schwab'),
    ('Isles of the Emberdark', 'Brandon Sanderson'),
    ('Heavenbreaker', 'Sara Wolf'),
    ('The Ex Hex', 'Erin Sterling'),
    ('The Bridge Kingdom', 'Danielle L. Jensen'),
    ('The Traitor Queen', 'Danielle L. Jensen'),
    ('The Inadequate Heir', 'Danielle L. Jensen'),
    ('The Endless War', 'Danielle L. Jensen'),
    ('The Twisted Throne', 'Danielle L. Jensen'),
    ('Twilight', 'Stephenie Meyer'),
    ('New Moon', 'Stephenie Meyer'),
    ('Eclipse', 'Stephenie Meyer'),
    ('Breaking Dawn', 'Stephenie Meyer'),
    ('Midnight Sun', 'Stephenie Meyer'),
    ('An Ember in the Ashes', 'Sabaa Tahir')
  )
  update public.kass_library existing
  set user_id = kass_user_id
  from expected e
  where lower(btrim(existing.book_title)) = lower(btrim(e.book_title))
    and coalesce(lower(btrim(existing.book_author)), '') =
        coalesce(lower(btrim(nullif(e.book_author, ''))), '');

  with expected(book_title, book_author) as (values
    ('Shatter Me', 'Tahereh Mafi'),
    ('Unravel Me', 'Tahereh Mafi'),
    ('Ignite Me', 'Tahereh Mafi'),
    ('Restore Me', 'Tahereh Mafi'),
    ('Defy Me', 'Tahereh Mafi'),
    ('Imagine Me', 'Tahereh Mafi'),
    ('Unite Me', 'Tahereh Mafi'),
    ('Believe Me', 'Tahereh Mafi'),
    ('Shut Up and Write the Book', 'Jenna Moreci'),
    ('P.S. I Still Love You', 'Jenny Han'),
    ('Always and Forever, Lara Jean', 'Jenny Han'),
    ('Not If I Save You First', 'Ally Carter'),
    ('All Fall Down', 'Ally Carter'),
    ('See How They Run', 'Ally Carter'),
    ('Take the Key and Lock Her Up', 'Ally Carter'),
    ('The Blonde Who Came in from the Cold', 'Ally Carter'),
    ('Blonde Identity', 'Ally Carter'),
    ('Caraval', 'Stephanie Garber'),
    ('Legendary', 'Stephanie Garber'),
    ('Finale', 'Stephanie Garber'),
    ('House of Earth and Blood', 'Sarah J. Maas'),
    ('House of Sky and Breath', 'Sarah J. Maas'),
    ('House of Flame and Shadow', 'Sarah J. Maas'),
    ('Throne of Glass', 'Sarah J. Maas'),
    ('Crown of Midnight', 'Sarah J. Maas'),
    ('Heir of Fire', 'Sarah J. Maas'),
    ('Queen of Shadows', 'Sarah J. Maas'),
    ('Empire of Storms', 'Sarah J. Maas'),
    ('Tower of Dawn', 'Sarah J. Maas'),
    ('Kingdom of Ash', 'Sarah J. Maas'),
    ('Peculiar Stars', 'Rebecca Yarros'),
    ('Captivating', ''),
    ('A Darker Shade of Magic', 'V. E. Schwab'),
    ('The Invisible Life of Addie LaRue', 'V. E. Schwab'),
    ('Isles of the Emberdark', 'Brandon Sanderson'),
    ('Heavenbreaker', 'Sara Wolf'),
    ('The Ex Hex', 'Erin Sterling'),
    ('The Bridge Kingdom', 'Danielle L. Jensen'),
    ('The Traitor Queen', 'Danielle L. Jensen'),
    ('The Inadequate Heir', 'Danielle L. Jensen'),
    ('The Endless War', 'Danielle L. Jensen'),
    ('The Twisted Throne', 'Danielle L. Jensen'),
    ('Twilight', 'Stephenie Meyer'),
    ('New Moon', 'Stephenie Meyer'),
    ('Eclipse', 'Stephenie Meyer'),
    ('Breaking Dawn', 'Stephenie Meyer'),
    ('Midnight Sun', 'Stephenie Meyer'),
    ('An Ember in the Ashes', 'Sabaa Tahir')
  )
  insert into public.kass_library
    (user_id, source_book_id, book_title, book_author, book_summary, isbn, cover_url, status)
  select kass_user_id, matched.id, matched.title, matched.author,
         matched.summary, matched.isbn, matched.cover_url, 'unread'
  from expected e
  cross join lateral (
    select b.id, b.title, b.author, b.summary, b.isbn, b.cover_url
    from public.books b
    where lower(btrim(b.title)) = lower(btrim(e.book_title))
      and coalesce(lower(btrim(b.author)), '') =
          coalesce(lower(btrim(nullif(e.book_author, ''))), '')
    order by b.created_at, b.id
    limit 1
  ) matched
  where not exists (
    select 1
    from public.kass_library existing
    where existing.user_id = kass_user_id
      and lower(btrim(existing.book_title)) = lower(btrim(e.book_title))
      and coalesce(lower(btrim(existing.book_author)), '') =
          coalesce(lower(btrim(nullif(e.book_author, ''))), '')
  )
  on conflict (source_book_id) do update
    set user_id = excluded.user_id,
        book_title = excluded.book_title,
        book_author = excluded.book_author,
        book_summary = excluded.book_summary,
        isbn = excluded.isbn,
        cover_url = excluded.cover_url;
end;
$$;

commit;
