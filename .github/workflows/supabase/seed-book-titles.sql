begin;

insert into public.books (title, author)
select seed.title, nullif(seed.author, '')
from (values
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
) as seed(title, author)
where not exists (
  select 1
  from public.books b
  where lower(btrim(b.title)) = lower(btrim(seed.title))
    and coalesce(lower(btrim(b.author)), '') =
        coalesce(lower(btrim(seed.author)), '')
);

commit;
