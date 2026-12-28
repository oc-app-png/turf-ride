#!/usr/bin/env bash
# Kleine Abfrage an die Datenbank (siehe .github/workflows/datenbank-wach.yml). Endet mit Fehler, wenn sie nicht antwortet.
set -u
cd "$(dirname "$0")/.."
url=$(grep -oE 'https://[a-z0-9]+\.supabase\.co' js/backend.js | head -1)
key=$(grep -oE 'sb_publishable_[A-Za-z0-9_-]+' js/backend.js | head -1)
pause=${PAUSE:-20}
for i in 1 2 3; do
  antwort=$(curl -sS -m 30 -w ' HTTP %{http_code}' -H "apikey: $key" "$url/rest/v1/profiles?select=id&limit=1" 2>&1)
  case "$antwort" in
    *'"42501"'*|*'HTTP 200') echo "Datenbank läuft."; exit 0 ;;
  esac
  echo "Versuch $i: $antwort"
  [ "$i" -lt 3 ] && sleep "$pause"
done
echo "::error::Die Datenbank antwortet nicht. Vermutlich ist sie pausiert: supabase.com/dashboard öffnen, Projekt Turf-Ride, Resume project."
exit 1
