-- Turf Ride: neue Art der Fahrt „Alltag“ (city) erlauben.
-- Einmal im SQL Editor ausführen, wenn das Schema vor dieser Änderung eingespielt wurde.
alter table public.rides drop constraint if exists rides_bike_check;
alter table public.rides add constraint rides_bike_check check (bike in ('road', 'gravel', 'mtb', 'ebike', 'city'));
