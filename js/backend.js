/* Turf Ride · backend.js — Alles, was mit dem Server (Supabase) spricht. Nur diese Datei kennt Supabase;
   bei einem Anbieterwechsel wird nur sie ausgetauscht.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";

const SUPABASE_URL = "https://kmxrxdeqmlgajoscsbzw.supabase.co";
// Öffentlicher Schlüssel: darf in der Seite stehen. Geschützt wird über die Zugriffsregeln in supabase/schema.sql.
const SUPABASE_KEY = "sb_publishable_qeY6OvNdbJJH2fi1qQDd1A_u3Go6UF6";

/* Fehlermeldungen des Servers in verständliches Deutsch übersetzen */
function backendError(e) {
  const m = (e && (e.message || e.error_description || e.msg)) || String(e);
  if (/rate limit|too many/i.test(m)) return new Error("Zu viele Versuche. Bitte warte ein paar Minuten und probier es dann noch einmal.");
  if (/invalid.*email|email.*invalid/i.test(m)) return new Error("Diese E-Mail-Adresse sieht nicht gültig aus.");
  if (/profiles_display_name_unique|duplicate key.*display_name/i.test(m)) return new Error("Diesen Anzeigenamen gibt es schon. Bitte wähle einen anderen.");
  if (/profiles_color_unique/i.test(m)) return Object.assign(new Error("Diese Farbe hat sich gerade jemand anderes ausgesucht. Bitte nimm eine andere."), { taken: true });
  if (/display_name.*check|violates check constraint "profiles/i.test(m)) return new Error("Der Anzeigename muss 2 bis 30 Zeichen lang sein.");
  if (/Failed to fetch|NetworkError|network/i.test(m)) return new Error("Keine Verbindung zum Server. Prüfe deine Internetverbindung.");
  return new Error(m);
}

const backend = window.TR_MOCK_BACKEND || (() => {
  if (!window.supabase || !window.supabase.createClient) return null;
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const here = () => location.origin + location.pathname;
  const must = ({ data, error }) => { if (error) throw backendError(error); return data; };
  return {
    async session() { const { data } = await sb.auth.getSession(); return data.session ? { id: data.session.user.id, email: data.session.user.email } : null; },
    onChange(cb) { sb.auth.onAuthStateChange((_ev, s) => cb(s ? { id: s.user.id, email: s.user.email } : null)); },
    async providers() {
      // null = Server nicht erreichbar (z. B. pausiert). Zwei Versuche, je höchstens 8 Sekunden.
      for (let i = 0; i < 2; i++) {
        const stop = new AbortController(), t = setTimeout(() => stop.abort(), 8000);
        try {
          const r = await fetch(SUPABASE_URL + "/auth/v1/settings", { headers: { apikey: SUPABASE_KEY }, signal: stop.signal });
          if (r.ok) return (await r.json()).external || {};
        } catch {} finally { clearTimeout(t); }
        if (!i) await new Promise(ok => setTimeout(ok, 1500));
      }
      return null;
    },
    async signInEmail(email) { must(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: here(), shouldCreateUser: true } })); },
    async signInGoogle() { must(await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: here() } })); },
    async signOut() { await sb.auth.signOut(); },
    async profile(uid) { const d = must(await sb.from("profiles").select("id, display_name").eq("id", uid).maybeSingle()); return d; },
    async settings(uid) { return must(await sb.from("private_settings").select("salt, privacy_m").eq("user_id", uid).maybeSingle()); },
    async setPrivacy(uid, m) { must(await sb.from("private_settings").update({ privacy_m: m }).eq("user_id", uid)); },
    async rename(uid, name) { must(await sb.from("profiles").update({ display_name: name }).eq("id", uid)); },
    async setColor(uid, color) { must(await sb.from("profiles").update({ color }).eq("id", uid)); },
    async join(code, name) { must(await sb.rpc("join_with_invite", { invite_code: code, name })); },
    /* Zustimmung zu den Nutzungsregeln: welche Fassungen schon bestätigt sind, und eine neue bestätigen */
    async agreements(uid) { return must(await sb.from("rule_consents").select("version").eq("user_id", uid)).map(r => r.version); },
    async agree(version) { const r = await sb.from("rule_consents").insert({ version }); if (r.error && r.error.code !== "23505") throw backendError(r.error); },
    async createInvite(uid) { const d = must(await sb.from("invites").insert({ created_by: uid }).select("code").single()); return d.code; },
    async myInvites(uid) { return must(await sb.from("invites").select("code, used_by, created_at").eq("created_by", uid).order("created_at", { ascending: false })); },
    async loadAll() {
      // Alle Spalten: "color" fehlt, solange die Migration 005 nicht ausgeführt ist, und darf das Laden nicht verhindern
      const profiles = must(await sb.from("profiles").select("*").order("created_at").order("id"));
      const rides = [];
      for (let from = 0; ; from += 1000) {
        const page = must(await sb.from("rides").select("id, user_id, name, bike, started_at, km, gain_m, moving_s, avg_kmh, has_time, flags, track").order("started_at").range(from, from + 999));
        rides.push(...page); if (page.length < 1000) break;
      }
      return { profiles, rides };
    },
    async upsertRide(row) { must(await sb.from("rides").upsert(row, { onConflict: "user_id,started_at" })); },
    async upsertRides(rows) { must(await sb.from("rides").upsert(rows, { onConflict: "user_id,started_at" })); },
    async updateRide(id, fields) { must(await sb.from("rides").update(Object.assign({ updated_at: new Date().toISOString() }, fields)).eq("id", id)); },
    async deleteRide(id) { must(await sb.from("rides").delete().eq("id", id)); },
    async deleteAccount() { must(await sb.rpc("delete_my_account")); await sb.auth.signOut(); }
  };
})();
