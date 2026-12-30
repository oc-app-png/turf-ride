-- Turf Ride: Datenbank-Schema für Supabase
-- Einmal komplett im SQL-Editor des Supabase-Projekts ausführen (Dashboard → SQL Editor → New query → Run).
--
-- Grundsätze:
-- * Mitmachen nur mit Einladungscode. Mitglied ist, wer ein Profil hat.
-- * Originale GPX-Dateien werden NICHT gespeichert. Der Browser kürzt die Fahrt um die Privatzone,
--   bevor sie hochgeladen wird. Gespeichert werden nur die sichtbaren Abschnitte und die Werte.
-- * Der geheime Zufallswert für die Privatzone liegt in private_settings und ist nur für die Person selbst lesbar.
-- * Jede*r darf nur die eigenen Fahrten anlegen, ändern und löschen. Alle Mitglieder sehen alle Fahrten.

create extension if not exists pgcrypto;

-- ---------- Tabellen ----------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 2 and 30),
  created_at timestamptz not null default now(),
  -- ausgesuchte Farbe (dieselben Kürzel wie FARBEN in js/state.js); leer = automatisch eine freie
  color text constraint profiles_color_check check (color in
    ('blau', 'tuerkis', 'gruen', 'limette', 'gelb', 'koralle', 'pink', 'flieder', 'violett', 'weinrot', 'braun', 'graphit'))
);
create unique index profiles_display_name_unique on public.profiles (lower(display_name));
-- Jede Farbe nur einmal. Vor einer Veröffentlichung für viele Leute muss das weg.
create unique index profiles_color_unique on public.profiles (color);

create table public.private_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  salt text not null default encode(gen_random_bytes(16), 'hex'),
  privacy_m integer not null default 500 check (privacy_m in (0, 500, 1000))
);

create table public.invites (
  code text primary key default encode(gen_random_bytes(6), 'hex'),
  created_by uuid references public.profiles (id) on delete set null,
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.rides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  bike text not null check (bike in ('road', 'gravel', 'mtb', 'ebike', 'city')),
  started_at timestamptz not null,
  km real not null check (km >= 0),
  gain_m real not null check (gain_m >= 0),
  moving_s integer,
  avg_kmh real,
  has_time boolean not null default true,
  -- Ergebnis der Tempo-Prüfung beim Hochladen: [{"bad": true, "text": "…"}, …] (E-Bike wird aus bike abgeleitet)
  flags jsonb not null default '[]'::jsonb,
  -- sichtbare Abschnitte nach der Privatzone, ohne Uhrzeiten: [[[lat, lon], ...], ...]
  track jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- dieselbe Fahrt (gleiche Startzeit) ersetzt beim erneuten Hochladen die alte Version
  unique (user_id, started_at)
);
create index rides_started_at on public.rides (started_at);

-- Uhrzeiten an einzelnen Streckenpunkten werden nie gespeichert, auch wenn ein Browser sie mitschickt.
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
create trigger rides_strip_track_times before insert or update of track on public.rides
  for each row execute function public.strip_track_times();

-- Zustimmung zu den Nutzungsregeln: welche Fassung, wann (Zeitpunkt und Person setzt die Datenbank)
create table public.rule_consents (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  version text not null check (char_length(version) between 1 and 20),
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);

-- ---------- Zugriffsrechte ----------
-- Ausdrücklich vergeben, damit das Schema auch ohne „Grant API access to new tables automatically“ funktioniert.
-- Nicht angemeldete Besucher*innen (anon) bekommen gar nichts, angemeldete nur, was die Regeln unten erlauben.

revoke all on public.profiles, public.private_settings, public.invites, public.rides, public.rule_consents from anon, authenticated;
grant select, update (display_name, color) on public.profiles to authenticated;
grant select, update (privacy_m) on public.private_settings to authenticated;
grant select, insert (code, created_by) on public.invites to authenticated;
grant select, insert, update, delete on public.rides to authenticated;
grant select, insert (version) on public.rule_consents to authenticated;

-- ---------- Hilfsfunktion ----------

create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;

-- ---------- Zugriffsregeln (Row Level Security) ----------

alter table public.profiles enable row level security;
alter table public.private_settings enable row level security;
alter table public.invites enable row level security;
alter table public.rides enable row level security;
alter table public.rule_consents enable row level security;

create policy "Mitglieder sehen alle Profile" on public.profiles
  for select to authenticated using (public.is_member());
create policy "Eigenen Anzeigenamen ändern" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "Eigene Einstellungen lesen" on public.private_settings
  for select to authenticated using (user_id = auth.uid());
create policy "Eigene Einstellungen ändern" on public.private_settings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Eigene Einladungen sehen" on public.invites
  for select to authenticated using (created_by = auth.uid());
create policy "Mitglieder laden ein" on public.invites
  for insert to authenticated with check (created_by = auth.uid() and public.is_member());

create policy "Mitglieder sehen alle Fahrten" on public.rides
  for select to authenticated using (public.is_member());
create policy "Eigene Fahrten anlegen" on public.rides
  for insert to authenticated with check (user_id = auth.uid() and public.is_member());
create policy "Eigene Fahrten ändern" on public.rides
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Eigene Fahrten löschen" on public.rides
  for delete to authenticated using (user_id = auth.uid());

create policy "Eigene Zustimmungen lesen" on public.rule_consents
  for select to authenticated using (user_id = auth.uid());
create policy "Selbst zustimmen" on public.rule_consents
  for insert to authenticated with check (user_id = auth.uid() and public.is_member());

-- ---------- Beitreten mit Einladungscode ----------

create or replace function public.join_with_invite(invite_code text, name text)
returns void language plpgsql security definer set search_path = public as $$
declare
  inv public.invites;
begin
  if auth.uid() is null then
    raise exception 'Bitte zuerst anmelden.';
  end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Du bist schon dabei.';
  end if;
  select * into inv from public.invites
    where code = lower(trim(invite_code)) and used_by is null
    for update;
  if not found then
    raise exception 'Dieser Einladungscode ist ungültig oder wurde schon benutzt.';
  end if;
  insert into public.profiles (id, display_name) values (auth.uid(), trim(name));
  insert into public.private_settings (user_id) values (auth.uid());
  update public.invites set used_by = auth.uid(), used_at = now() where code = inv.code;
end;
$$;
revoke all on function public.join_with_invite(text, text) from public, anon;
grant execute on function public.join_with_invite(text, text) to authenticated;

-- ---------- Eigenes Konto samt allen Daten löschen ----------

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Bitte zuerst anmelden.';
  end if;
  -- löscht über "on delete cascade" auch Profil, Einstellungen und Fahrten
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------- Erste Einladung ----------
-- Für dich selbst einen ersten Code anlegen (Code frei wählbar, nur Kleinbuchstaben, Zahlen, Bindestrich):
-- insert into public.invites (code) values ('start-turf-ride');
