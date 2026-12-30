-- Turf Ride: Zustimmung zu den Nutzungsregeln speichern (wer, welche Fassung, wann).
-- Einmal komplett im SQL Editor ausführen. Mehrfach ausführen schadet nicht. Vorhandene Daten bleiben unverändert.
-- Jede Person sieht nur die eigene Zustimmung. Zeitpunkt und Person setzt die Datenbank selbst.
begin;

create table if not exists public.rule_consents (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  version text not null check (char_length(version) between 1 and 20),
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);

revoke all on public.rule_consents from anon, authenticated;
grant select, insert (version) on public.rule_consents to authenticated;
alter table public.rule_consents enable row level security;
drop policy if exists "Eigene Zustimmungen lesen" on public.rule_consents;
drop policy if exists "Selbst zustimmen" on public.rule_consents;
create policy "Eigene Zustimmungen lesen" on public.rule_consents
  for select to authenticated using (user_id = auth.uid());
create policy "Selbst zustimmen" on public.rule_consents
  for insert to authenticated with check (user_id = auth.uid() and public.is_member());

commit;
notify pgrst, 'reload schema';

-- Kontrolle: zeigt „fertig“ und die Anzahl der Zustimmungen (am Anfang 0).
select 'fertig' as ergebnis, count(*) as zustimmungen from public.rule_consents;
