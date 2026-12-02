// Sending Little Data: the one source of truth for the SQL, the GitHub workflow, the AI prompt and the ping.
// Plain ESM JavaScript with no dependencies, so the web app (Vite), the CLI script (Node) and the
// MCP server (Node) all import the same file. Types live in keepalive.d.ts.

export const RPC_PING = "keep_alive_ping"
export const RPC_STATUS = "keep_alive_status"
export const TABLE = "keep_alive"
export const DEFAULT_CRON = "17 3 * * *" // every day at 03:17 UTC (off the hour, when GitHub's queue is quieter)

/** The SQL each person runs once in their Supabase project (SQL Editor → New query → Run). Safe to run again. */
export function buildSql() {
  return `-- Sending Little Data: keep this Supabase project awake.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run. Safe to run again.

-- 1. A tiny table that only holds the pings ("." by default).
create table if not exists public.${TABLE} (
  id         bigint generated always as identity primary key,
  source     text        not null default 'unknown',
  note       text        not null default '.',
  pinged_at  timestamptz not null default now()
);

-- 2. Lock the table. No policies = nobody can read or write it directly through the API.
--    Only the two functions below (security definer) touch it.
alter table public.${TABLE} enable row level security;

-- 3. The ping. Inserts one row, then keeps the table small:
--    - at most one row per minute (repeated calls in the same minute are counted but not stored)
--    - rows older than 30 days are deleted
create or replace function public.${RPC_PING}(p_source text default 'unknown', p_note text default '.')
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last timestamptz;
  v_id   bigint;
begin
  select max(pinged_at) into v_last from public.${TABLE};

  if v_last is not null and v_last > now() - interval '1 minute' then
    return json_build_object('ok', true, 'stored', false, 'reason', 'throttled', 'last_ping', v_last);
  end if;

  insert into public.${TABLE} (source, note)
  values (left(coalesce(nullif(p_source, ''), 'unknown'), 40), left(coalesce(nullif(p_note, ''), '.'), 10))
  returning id into v_id;

  delete from public.${TABLE} where pinged_at < now() - interval '30 days';

  return json_build_object('ok', true, 'stored', true, 'id', v_id, 'pinged_at', now());
end;
$$;

-- 4. Read-only status: when was the last ping, from where, and how many in 30 days. No other data.
create or replace function public.${RPC_STATUS}()
returns json
language sql
security definer
set search_path = public
stable
as $$
  select json_build_object(
    'last_ping',   (select max(pinged_at) from public.${TABLE}),
    'last_source', (select source from public.${TABLE} order by pinged_at desc limit 1),
    'pings_30d',   (select count(*) from public.${TABLE})
  );
$$;

-- 5. Only these two functions are callable with the public (anon / publishable) key.
revoke all on function public.${RPC_PING}(text, text) from public;
revoke all on function public.${RPC_STATUS}() from public;
grant execute on function public.${RPC_PING}(text, text) to anon, authenticated;
grant execute on function public.${RPC_STATUS}() to anon, authenticated;

-- Want to remove it later?
--   drop function if exists public.${RPC_PING}(text, text);
--   drop function if exists public.${RPC_STATUS}();
--   drop table if exists public.${TABLE};
`
}

/** "My Cool App!" -> "MY_COOL_APP". Used for GitHub secret names (letters, digits, _; no leading digit; no GITHUB_ prefix). */
export function toSecretPrefix(name) {
  let s = String(name || "")
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "_")
    .replace(/_+/g, "_")
    .toUpperCase()
  if (!s) s = "PROJECT"
  if (/^\d/.test(s)) s = `P_${s}`
  if (s.startsWith("GITHUB_")) s = `X_${s}`
  return s.slice(0, 40)
}

/** The two secret names one project needs. */
export function secretNames(name) {
  const p = toSecretPrefix(name)
  return { url: `${p}_SUPABASE_URL`, key: `${p}_SUPABASE_KEY` }
}

/** Keeps project names unique once they become secret prefixes ("app", "App" -> APP, APP_2). */
export function projectSecrets(projects) {
  const seen = new Map()
  return projects.map((p) => {
    const base = toSecretPrefix(p.name)
    const n = (seen.get(base) || 0) + 1
    seen.set(base, n)
    const prefix = n === 1 ? base : `${base}_${n}`
    return { name: p.name || prefix, url: `${prefix}_SUPABASE_URL`, key: `${prefix}_SUPABASE_KEY` }
  })
}

/**
 * A GitHub Actions workflow that pings every project once a day. Each project reads its URL and key from
 * repository secrets, so nothing secret is in the file. `projects` is [{ name }]; at least one.
 */
export function buildWorkflow(projects, options = {}) {
  const cron = options.cron || DEFAULT_CRON
  const list = projectSecrets(projects && projects.length ? projects : [{ name: "my-project" }])
  const steps = list
    .map(
      (p) => `      - name: ${yamlSafe(`Send a little data to ${p.name}`)}
        env:
          SUPABASE_URL: \${{ secrets.${p.url} }}
          SUPABASE_KEY: \${{ secrets.${p.key} }}
        run: |
          if [ -z "$SUPABASE_URL" ] || [ -z "$SUPABASE_KEY" ]; then
            echo "::error::Missing secrets ${p.url} / ${p.key}"; exit 1
          fi
          curl --fail-with-body -sS --retry 3 --retry-delay 10 \\
            -X POST "\${SUPABASE_URL%/}/rest/v1/rpc/${RPC_PING}" \\
            -H "apikey: $SUPABASE_KEY" \\
            -H "Content-Type: application/json" \\
            -d '{"p_source":"github-actions","p_note":"."}'
          echo`,
    )
    .join("\n\n")

  return `# Sending Little Data: keeps free Supabase projects from pausing.
# Save as .github/workflows/keep-supabase-awake.yml and add the secrets listed below
# (repo -> Settings -> Secrets and variables -> Actions -> New repository secret):
${list.map((p) => `#   ${p.url}  and  ${p.key}`).join("\n")}

name: Keep Supabase awake

on:
  schedule:
    - cron: "${cron}" # minute hour day month weekday, in UTC
  workflow_dispatch: # adds a "Run workflow" button for a manual test

jobs:
  ping:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
${steps}
`
}

/**
 * The "domino" relay: fully automatic, runs inside Supabase itself (pg_cron + pg_net), no GitHub needed.
 * Run this in a project (the "hub"). Every day its own cron job pings each target, and any ping that reaches the
 * hub (GitHub Actions, CLI, MCP, the website) also cascades to every target. Relayed pings are tagged
 * source = 'relay' and never cascade again, so hubs can point at each other (a mesh) without looping.
 *
 * `targets` is [{ name, url, key }] with PUBLIC keys only. Include the hub itself so its own cron produces a real
 * API request to it too. Options: { cron, includeBase = true }.
 */
export function buildRelaySql(targets, options = {}) {
  const cron = options.cron || DEFAULT_CRON
  const includeBase = options.includeBase !== false
  const list = (targets || []).filter((t) => t && t.url && t.key)
  for (const t of list) {
    const check = inspectKey(t.key)
    if (!check.ok) throw new Error(`${t.name || t.url}: ${check.message}`)
  }
  const values = list
    .map((t) => `  (${sqlText(String(t.name || t.url).slice(0, 60))}, ${sqlText(normalizeUrl(t.url) || t.url)}, ${sqlText(String(t.key).trim())})`)
    .join(",\n")

  return `${includeBase ? buildSql() + "\n" : "-- Needs keep-alive.sql (the base setup) to have been run in this project first.\n\n"}-- ============================================================================================
-- Sending Little Data: DOMINO RELAY (automatic, inside Supabase, no GitHub needed)
-- This project pings the targets below every day with pg_cron + pg_net, and also whenever it
-- receives a ping itself. Relayed pings never relay again, so projects can safely point at each other.
-- Run in: SQL Editor -> New query -> Run. Safe to run again (the target list is replaced).
-- ============================================================================================

-- Supabase has both extensions. A plain Postgres (local tests, CI) may not: then everything else is still
-- installed and the relay simply stays inactive there, instead of the whole script failing.
do $ext$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create schema if not exists extensions;
    create extension if not exists pg_net with schema extensions;
  else
    raise notice 'pg_net is not available here: the relay is installed but cannot send pings';
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
  else
    raise notice 'pg_cron is not available here: no daily schedule';
  end if;
end
$ext$;

-- The projects to wake. Locked like keep_alive: RLS on, no policies, so the API can't read the keys.
create table if not exists public.${TABLE}_targets (
  id      bigint generated always as identity primary key,
  name    text not null,
  url     text not null,
  key     text not null,
  enabled boolean not null default true
);
alter table public.${TABLE}_targets enable row level security;
revoke all on table public.${TABLE}_targets from anon, authenticated;

delete from public.${TABLE}_targets;
${list.length ? `insert into public.${TABLE}_targets (name, url, key) values\n${values};` : "-- (no targets yet: insert into public.keep_alive_targets (name, url, key) values ('my-app', 'https://xxxx.supabase.co', '<anon key>');)"}

-- Sends one ping to every enabled target. pg_net queues the HTTP calls and sends them in the background.
create or replace function public.keep_alive_relay()
returns int
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  t record;
  n int := 0;
begin
  if to_regnamespace('net') is null then
    return 0; -- pg_net isn't installed here (e.g. a local test database): nothing to send with
  end if;
  for t in select * from public.${TABLE}_targets where enabled loop
    perform net.http_post(
      url := rtrim(t.url, '/') || '/rest/v1/rpc/${RPC_PING}',
      body := jsonb_build_object('p_source', 'relay', 'p_note', '.'),
      headers := jsonb_build_object('apikey', t.key, 'Content-Type', 'application/json'),
      timeout_milliseconds := 10000
    );
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.keep_alive_relay() from public, anon, authenticated;

-- The domino: any stored ping that didn't come from a relay fans out to every target.
-- (keep_alive_ping stores at most one row a minute, so this fires at most once a minute.)
create or replace function public.keep_alive_cascade()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.source <> 'relay' then
    perform public.keep_alive_relay();
  end if;
  return new;
end;
$$;
revoke all on function public.keep_alive_cascade() from public, anon, authenticated;

drop trigger if exists keep_alive_cascade on public.${TABLE};
create trigger keep_alive_cascade
  after insert on public.${TABLE}
  for each row execute function public.keep_alive_cascade();

-- The schedule (UTC). Replaces any earlier copy of the job. Skipped where pg_cron isn't installed.
do $sched$
begin
  if to_regnamespace('cron') is not null then
    perform cron.unschedule(jobid) from cron.job where jobname = 'keep-alive-relay';
    perform cron.schedule('keep-alive-relay', '${cron}', $job$ select public.keep_alive_relay(); $job$);
  end if;
end
$sched$;

-- Check it:   select * from cron.job_run_details order by start_time desc limit 5;
--             select id, status_code, content from net._http_response order by id desc limit 5;
-- Run now:    select public.keep_alive_relay();
-- Remove:     select cron.unschedule('keep-alive-relay');
--             drop trigger if exists keep_alive_cascade on public.${TABLE};
--             drop function if exists public.keep_alive_cascade(), public.keep_alive_relay();
--             drop table if exists public.${TABLE}_targets;
`
}

/**
 * Reads many projects at once. Accepts a JSON array ([{ name, url, key }], the KEEPALIVE_TARGETS format) or one
 * project per line: "name, url, key" or "url, key" (commas, tabs or spaces). Returns { targets, errors }.
 */
export function parseTargets(text) {
  const raw = String(text || "").trim()
  const targets = []
  const errors = []
  if (!raw) return { targets, errors }

  let rows
  if (raw.startsWith("[")) {
    try {
      rows = JSON.parse(raw).map((t) => [t.name || "", t.url || "", t.key || ""])
    } catch {
      return { targets, errors: ["That looks like JSON but doesn't parse."] }
    }
  } else {
    rows = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"))
      .map((l) => {
        const parts = l.split(/\s*[,\t]\s*|\s+/).filter(Boolean)
        return parts.length >= 3 ? [parts.slice(0, parts.length - 2).join(" "), parts[parts.length - 2], parts[parts.length - 1]] : ["", parts[0] || "", parts[1] || ""]
      })
  }

  rows.forEach(([name, url, key], i) => {
    const clean = normalizeUrl(url)
    const check = inspectKey(key)
    const label = name || url || `line ${i + 1}`
    if (!clean) errors.push(`${label}: the URL doesn't look right.`)
    else if (!check.ok) errors.push(`${label}: ${check.message}`)
    else targets.push({ name: name || new URL(clean).hostname.split(".")[0], url: clean, key: String(key).trim() })
  })
  return { targets, errors }
}

function sqlText(s) {
  return `'${String(s).replace(/'/g, "''")}'`
}

/** A prompt to paste into Claude, ChatGPT, Cursor, Copilot … so an AI assistant sets it all up in the person's repo. */
export function buildPrompt(projects, options = {}) {
  const list = projectSecrets(projects && projects.length ? projects : [{ name: "my-project" }])
  const cron = options.cron || DEFAULT_CRON
  return `I use Supabase on the free plan, which pauses a project after a stretch of inactivity. Please set up a daily
"keep-alive" ping for me, the way the open-source "Sending Little Data" project does it. Do exactly this:

1. Database (once per Supabase project). Give me the SQL below so I can run it in the Supabase SQL Editor, or, if
   this repo uses Supabase migrations (a supabase/migrations folder), add it as a new migration file instead.
   It creates a locked table public.${TABLE} and two functions: ${RPC_PING}(p_source, p_note) and ${RPC_STATUS}().
   Don't weaken it: no RLS policies on the table, and no grants beyond EXECUTE on the two functions.

\`\`\`sql
${buildSql().trim()}
\`\`\`

2. GitHub Actions. Create .github/workflows/keep-supabase-awake.yml with this content (schedule: "${cron}" UTC):

\`\`\`yaml
${buildWorkflow(projects, options).trim()}
\`\`\`

3. Secrets. Tell me to add these repository secrets (Settings -> Secrets and variables -> Actions). The URL is
   Project Settings -> Data API -> Project URL. The key is the PUBLIC one: the "anon" key or a "sb_publishable_..."
   key. Never the service_role key or a "sb_secret_..." key.
${list.map((p) => `   - ${p.url}, ${p.key}  (project: ${p.name})`).join("\n")}

4. Test. Tell me to open the Actions tab, choose "Keep Supabase awake", press "Run workflow", and check that
   each step prints {"ok":true,...}. Also give me this curl command to test from my own terminal:

   curl -X POST "$SUPABASE_URL/rest/v1/rpc/${RPC_PING}" -H "apikey: $SUPABASE_KEY" \\
        -H "Content-Type: application/json" -d '{"p_source":"manual","p_note":"."}'

5. Remind me: GitHub turns off scheduled workflows in a repo with no activity for 60 days. Show me where the
   "Enable workflow" button is, and suggest a small commit now and then (or a second, active repo) to avoid it.

Do not touch any other tables, policies or settings. Keep the change to these files only.`
}

/**
 * Checks a key before it is used. Returns { ok, kind, message }. Refuses keys that must never leave a server.
 * Handles the new "sb_publishable_" / "sb_secret_" keys and the legacy JWT "anon" / "service_role" keys.
 */
export function inspectKey(key) {
  const k = String(key || "").trim()
  if (!k) return { ok: false, kind: "empty", message: "Paste the project's anon or publishable key." }
  if (k.startsWith("sb_secret_"))
    return { ok: false, kind: "secret", message: "That is a SECRET key. Use the publishable key (sb_publishable_…) instead." }
  if (k.startsWith("sb_publishable_")) return { ok: true, kind: "publishable", message: "Publishable key: safe to use here." }
  const parts = k.split(".")
  if (parts.length === 3) {
    try {
      const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/")
      const json = JSON.parse(decodeBase64(b64 + "===".slice((b64.length + 3) % 4)))
      if (json.role === "service_role")
        return { ok: false, kind: "service_role", message: "That is the service_role key. It bypasses all security. Use the anon key." }
      if (json.role === "anon") return { ok: true, kind: "anon", message: "Anon key: safe to use here." }
      return { ok: false, kind: "unknown", message: `This key has role "${json.role}". Use the anon key.` }
    } catch {
      return { ok: false, kind: "unknown", message: "That doesn't look like a Supabase key." }
    }
  }
  return { ok: false, kind: "unknown", message: "That doesn't look like a Supabase key." }
}

/** Accepts "https://abc.supabase.co", "abc.supabase.co" or "abc" (the project ref). Returns a clean URL or null. */
export function normalizeUrl(input) {
  let s = String(input || "").trim()
  if (!s) return null
  if (/^[a-z0-9]{20}$/i.test(s)) s = `https://${s}.supabase.co`
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`
  try {
    const u = new URL(s)
    return `${u.protocol}//${u.host}`
  } catch {
    return null
  }
}

/**
 * Sends one ping. Works in the browser and in Node 18+ (global fetch). Never throws:
 * resolves { ok, status, data?, error?, ms }.
 */
export async function ping(url, key, options = {}) {
  return callRpc(url, key, RPC_PING, { p_source: options.source || "manual", p_note: options.note || "." }, options)
}

/** Reads the last-ping status (from any source). Same shape as ping(). */
export async function status(url, key, options = {}) {
  return callRpc(url, key, RPC_STATUS, {}, options)
}

async function callRpc(url, key, fn, body, options) {
  const started = Date.now()
  const base = normalizeUrl(url)
  if (!base) return { ok: false, status: 0, error: "Invalid project URL", ms: 0 }
  const check = inspectKey(key)
  if (!check.ok) return { ok: false, status: 0, error: check.message, ms: 0 }
  try {
    const res = await fetch(`${base}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: String(key).trim(), "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: options.signal,
    })
    const text = await res.text()
    let data
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = text
    }
    if (!res.ok) return { ok: false, status: res.status, error: explainError(res.status, data), data, ms: Date.now() - started }
    return { ok: true, status: res.status, data, ms: Date.now() - started }
  } catch (e) {
    const msg = e && e.message ? e.message : String(e)
    return { ok: false, status: 0, error: `Network error: ${msg}. Is the project paused or the URL wrong?`, ms: Date.now() - started }
  }
}

export function explainError(status, data) {
  const m = data && typeof data === "object" ? data.message || data.hint || "" : String(data || "")
  if (status === 404 || /could not find the function/i.test(m))
    return "The keep-alive functions aren't installed. Run the setup SQL in this project first."
  if (status === 401 || status === 403) return "The key was refused. Check it is this project's anon / publishable key."
  if (status === 540 || /paused/i.test(m)) return "The project is paused. Restore it in the Supabase dashboard, then ping again."
  return m ? `${status}: ${m}` : `Request failed with status ${status}`
}

function decodeBase64(s) {
  if (typeof atob === "function") return atob(s)
  return Buffer.from(s, "base64").toString("utf8")
}

function yamlSafe(s) {
  // A JSON string is a valid YAML double-quoted scalar. Drop anything GitHub would read as an expression.
  return JSON.stringify(String(s).replace(/[\r\n]/g, " ").replace(/\$\{\{|\}\}/g, "").slice(0, 80))
}
