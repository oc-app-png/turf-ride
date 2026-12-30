-- Turf Ride: Uhrzeiten an den einzelnen Streckenpunkten entfernen (Entscheidung des Besitzers, 30.12.2026).
-- Einmal komplett im SQL Editor ausführen. Mehrfach ausführen schadet nicht.
-- Bleibt erhalten: Strecke, Datum, Startzeit, Fahrzeit, Tempo und alle anderen Werte.
begin;

create or replace function public.strip_track_times()
returns trigger language plpgsql set search_path = '' as $$
begin
  if jsonb_typeof(new.track) = 'array' then
    new.track := (
      select coalesce(jsonb_agg(
        case when jsonb_typeof(seg.v) = 'array' then
          (select coalesce(jsonb_agg(case when jsonb_typeof(p.v) = 'array' then jsonb_build_array(p.v -> 0, p.v -> 1) else p.v end order by p.n), '[]'::jsonb)
             from jsonb_array_elements(seg.v) with ordinality as p(v, n))
        else seg.v end order by seg.n), '[]'::jsonb)
      from jsonb_array_elements(new.track) with ordinality as seg(v, n));
  end if;
  return new;
end;
$$;
revoke all on function public.strip_track_times() from public, anon, authenticated;

-- Ab jetzt entfernt die Datenbank die Punktzeiten auch dann, wenn ein Browser noch eine alte Version benutzt.
drop trigger if exists rides_strip_track_times on public.rides;
create trigger rides_strip_track_times before insert or update of track on public.rides
  for each row execute function public.strip_track_times();

-- Schon gespeicherte Fahrten bereinigen
update public.rides set track = track;

commit;

-- Kontrolle: "noch_mit_punktzeiten" muss 0 sein.
select count(*) as fahrten,
  count(*) filter (where jsonb_path_exists(track, '$[*][*][2]')) as noch_mit_punktzeiten
from public.rides;
