-- Apply the selected Google Books cover URLs to KK's original 48 Kass records.
-- This updates only cover_url in public.kass_library; it does not change shared
-- catalogue entries, Kat's library, or any other book fields.
-- 47 selections have high metadata match confidence; Blonde Identity is medium
-- confidence because Google Books returned The Blonde Identity by Ally Carter.
-- Google supplied only thumbnail image variants. Review editions in the app.
-- The transaction aborts if a title is missing or if the mapping is not one-to-one.
begin;

create temporary table kass_google_books_cover_updates (
  book_title text not null,
  book_author text not null,
  candidate_title text not null,
  candidate_author text not null,
  candidate_isbn text not null,
  selection_confidence text not null check (selection_confidence in ('high', 'medium')),
  image_field text not null,
  title_similarity numeric not null,
  author_similarity numeric,
  selection_score numeric not null,
  cover_url text not null
) on commit drop;

insert into kass_google_books_cover_updates (
  book_title, book_author, candidate_title, candidate_author, candidate_isbn,
  selection_confidence, image_field, title_similarity, author_similarity,
  selection_score, cover_url
) values
  ('Shatter Me', 'Tahereh Mafi', 'Shatter Me (Shatter Me)', 'Tahereh Mafi', '9781780318684; 1780318685', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=MuCiEAAAQBAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('Unravel Me', 'Tahereh Mafi', 'Unravel Me', 'Tahereh Mafi', '1405291761; 9781405291767', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=l6NYtAEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('Ignite Me', 'Tahereh Mafi', 'Ignite Me', 'Tahereh Mafi', '9780062085597; 006208559X', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=kU5sAAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Restore Me', 'Tahereh Mafi', 'Restore Me (Shatter Me)', 'Tahereh Mafi', '9781780318554; 1780318553', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=BkbMEAAAQBAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('Defy Me', 'Tahereh Mafi', 'Defy Me', 'Tahereh Mafi', '1405291796; 9781405291798', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=a8zvuwEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('Imagine Me', 'Tahereh Mafi', 'Imagine Me', 'Tahereh Mafi', '1405297042; 9781405297042', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=yQ7RyAEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('Unite Me', 'Tahereh Mafi', 'Unite Me (Shatter Me)', 'Tahereh Mafi', '9781405296250; 1405296259', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=AEbMEAAAQBAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('Believe Me', 'Tahereh Mafi', 'Believe Me', 'Tahereh Mafi', '9780063228320; 0063228327', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=rII1EAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Shut Up and Write the Book', 'Jenna Moreci', 'Shut Up and Write the Book', 'Jenna Moreci', '9780999735299; 0999735292', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=5aOYEAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('P.S. I Still Love You', 'Jenny Han', 'P.S. I Still Love You', 'Jenny Han', '9781442426757; 1442426756', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=TZidBAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Always and Forever, Lara Jean', 'Jenny Han', 'Always and Forever, Lara Jean', 'Jenny Han', '9781481430487; 1481430483', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=3V-9DgAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Not If I Save You First', 'Ally Carter', 'Not If I Save You First', 'Ally Carter', '9781338134162; 1338134167', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=exkrDwAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('All Fall Down', 'Ally Carter', 'All Fall Down', 'Ally Carter', '1484477006; 9781484477007', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=_kZszQEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('See How They Run', 'Ally Carter', 'See How They Run (Embassy Row, Book 2)', 'Ally Carter', '9780545654883; 0545654882', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=HOr3CAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Take the Key and Lock Her Up', 'Ally Carter', 'Take the Key and Lock Her Up (Embassy Row, Book 3)', 'Ally Carter', '9780545654982; 054565498X', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=10B8DAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('The Blonde Who Came in from the Cold', 'Ally Carter', 'The Blonde Who Came In from the Cold', 'Ally Carter', '9780063386990; 0063386992', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=S1cvEQAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Blonde Identity', 'Ally Carter', 'The Blonde Identity', 'Ally Carter', '9781035038374; 1035038374', 'medium', 'thumbnail', 0.882, 1.0, 87.76, 'https://books.google.com/books/content?id=8A_IEAAAQBAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('Caraval', 'Stephanie Garber', 'Caraval', 'Stephanie Garber', '9781250095275; 1250095271', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=2ywKDAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Legendary', 'Stephanie Garber', 'Legendary', 'Stephanie Garber', '9781250095336; 1250095336', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=wrc3DwAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Finale', 'Stephanie Garber', 'Finale', 'Stephanie Garber', '9781250157669; 1250157668', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=O1J0DwAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('House of Earth and Blood', 'Sarah J. Maas', 'House of Earth and Blood', 'Sarah J. Maas', '9781635574050; 1635574056', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=LUmQDwAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('House of Sky and Breath', 'Sarah J. Maas', 'House of Sky and Breath', 'Sarah J. Maas', '9781635574081; 1635574080', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=8RMsEAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('House of Flame and Shadow', 'Sarah J. Maas', 'House of Flame and Shadow', 'Sarah J. Maas', '9781681193090; 1681193094', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=gZGzEAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Throne of Glass', 'Sarah J. Maas', 'Throne of Glass', 'Sarah J. Maas', '9781526634450; 1526634457', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=hswAEAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Crown of Midnight', 'Sarah J. Maas', 'Crown of Midnight', 'Sarah J. Maas', '9781619630628; 1619630621', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=uZEkAAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Heir of Fire', 'Sarah J. Maas', 'Heir of Fire', 'Sarah J. Maas', '9781619630673; 1619630672', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=uex1CgAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Queen of Shadows', 'Sarah J. Maas', 'Queen of Shadows', 'Sarah J. Maas', '9781619636040; 1619636042', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=RiVUCgAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Empire of Storms', 'Sarah J. Maas', 'Empire of Storms', 'Sarah J. Maas', '9781619636088; 1619636085', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=ZhZjCwAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Tower of Dawn', 'Sarah J. Maas', 'Tower of Dawn', 'Sarah J. Maas', '9781408887967; 1408887967', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=HzJyDQAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Kingdom of Ash', 'Sarah J. Maas', 'Kingdom of Ash', 'Sarah J. Maas', '9781619636118; 1619636115', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=BjpKDwAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Peculiar Stars', 'Rebecca Yarros', 'Peculiar Stars', 'Rebecca Yarros', '1662523297; 9781662523298', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=n4r70QEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('Captivating', '', 'Captivating', 'John Eldredge; Stasi Eldredge', '9781400200382; 1400200385', 'high', 'thumbnail', 1.0, null, 96.0, 'https://books.google.com/books/content?id=6pWWYFeiQbkC&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('A Darker Shade of Magic', 'V. E. Schwab', 'A Darker Shade of Magic', 'V. E. Schwab', '9780765376459; 0765376458', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=NHImBgAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('The Invisible Life of Addie LaRue', 'V. E. Schwab', 'The Invisible Life of Addie LaRue', 'V. E. Schwab', '9780765387585; 0765387581', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=vH3LDwAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Isles of the Emberdark', 'Brandon Sanderson', 'Isles of the Emberdark', 'Brandon Sanderson', '9781938570513; 1938570510', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=39xUEQAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('Heavenbreaker', 'Sara Wolf', 'Heavenbreaker', 'Sara Wolf', '9781649375469; 1649375468', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=x7nQEAAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('The Ex Hex', 'Erin Sterling', 'The Ex Hex', 'Erin Sterling', '0063449331; 9780063449336', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=ECMN0QEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('The Bridge Kingdom', 'Danielle L. Jensen', 'The Bridge Kingdom', 'Danielle L. Jensen', '9780593975183; 0593975189', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=mF8AEQAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('The Traitor Queen', 'Danielle L. Jensen', 'The Traitor Queen', 'Danielle L. Jensen', '9781733090339; 1733090339', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=GcsJEQAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('The Inadequate Heir', 'Danielle L. Jensen', 'The Inadequate Heir', 'Danielle L. Jensen', '9780593975244; 0593975243', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=nF8AEQAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('The Endless War', 'Danielle L. Jensen', 'The Endless War', 'Danielle L. Jensen', '9798986139333', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=HcsJEQAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('The Twisted Throne', 'Danielle L. Jensen', 'The Twisted Throne (Deluxe Edition)', 'Danielle L. Jensen', '9780593975329; 0593975324', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=rHL-EQAAQBAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('Twilight', 'Stephenie Meyer', 'Twilight', 'Stephenie Meyer', '9780316007443; 0316007447', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=ZfjzX7M8zt0C&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('New Moon', 'Stephenie Meyer', 'New Moon', 'Stephenie Meyer', '1435244877; 9781435244870', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=LfLujwEACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('Eclipse', 'Stephenie Meyer', 'Eclipse', 'Stephenie Meyer', '1905654731; 9781905654734', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=MUPUPwAACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('Breaking Dawn', 'Stephenie Meyer', 'Breaking Dawn', 'Stephenie Meyer', '190741035X; 9781907410352', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=ZS_-RwAACAAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api'),
  ('Midnight Sun', 'Stephenie Meyer', 'Midnight Sun', 'Stephenie Meyer', '9780316592253; 0316592250', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=F6bgDwAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'),
  ('An Ember in the Ashes', 'Sabaa Tahir', 'An Ember in the Ashes', 'Sabaa Tahir', '9781595148049; 1595148043', 'high', 'thumbnail', 1.0, 1.0, 96.0, 'https://books.google.com/books/content?id=v8RwDQAAQBAJ&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api');

do $$
declare
  expected_count integer;
  missing_count integer;
  updated_count integer;
begin
  select count(*) into expected_count from pg_temp.kass_google_books_cover_updates;

  select count(*) into missing_count
  from pg_temp.kass_google_books_cover_updates selected
  where not exists (
    select 1 from public.kass_library existing
    where lower(btrim(existing.book_title)) = lower(btrim(selected.book_title))
      and coalesce(lower(btrim(existing.book_author)), '') =
          coalesce(lower(btrim(selected.book_author)), '')
  );

  if missing_count <> 0 then
    raise exception '% Kass book title/author matches are missing; no covers were applied', missing_count;
  end if;

  update public.kass_library existing
  set cover_url = selected.cover_url
  from pg_temp.kass_google_books_cover_updates selected
  where lower(btrim(existing.book_title)) = lower(btrim(selected.book_title))
    and coalesce(lower(btrim(existing.book_author)), '') =
        coalesce(lower(btrim(selected.book_author)), '');

  get diagnostics updated_count = row_count;
  if updated_count <> expected_count then
    raise exception 'Expected to update % Kass books, but matched % rows; no covers were applied', expected_count, updated_count;
  end if;
end;
$$;

commit;
