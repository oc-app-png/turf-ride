-- Turf Ride: Jede Person sucht sich eine Farbe aus, jede Farbe gibt es in der Gruppe nur einmal.
-- Einmal komplett im SQL Editor ausführen. Mehrfach ausführen schadet nicht. Vorhandene Daten bleiben unverändert.
-- Leer (null) heißt: noch keine Wahl, Turf Ride zeigt dann automatisch eine freie Farbe.
begin;

alter table public.profiles add column if not exists color text;
alter table public.profiles drop constraint if exists profiles_color_check;
alter table public.profiles add constraint profiles_color_check check (color in
  ('blau', 'tuerkis', 'gruen', 'limette', 'gelb', 'koralle', 'pink', 'flieder', 'violett', 'weinrot', 'braun', 'graphit'));
create unique index if not exists profiles_color_unique on public.profiles (color);
grant update (color) on public.profiles to authenticated;

commit;
notify pgrst, 'reload schema';

-- Kontrolle: zeigt „fertig“ und die Anzahl der Personen, die schon eine Farbe ausgesucht haben (am Anfang 0).
select 'fertig' as ergebnis, count(color) as farben from public.profiles;
