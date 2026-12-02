#!/usr/bin/env node
// Sends a little data to one or more Supabase projects. No dependencies; Node 18+.
//
//   One project:   SUPABASE_URL=https://xxx.supabase.co SUPABASE_KEY=<anon key> node scripts/ping.mjs
//   Many projects: KEEPALIVE_TARGETS='[{"name":"app","url":"https://xxx.supabase.co","key":"<anon key>"}]' node scripts/ping.mjs
//   Status only:   add --status
//   Setup SQL:     node scripts/ping.mjs --sql > keep-alive.sql
//
// Exits with code 1 if any project fails, so a GitHub Actions run turns red and emails you.
import { buildSql, ping, status } from "../shared/keepalive.js"

const args = new Set(process.argv.slice(2))

if (args.has("--sql")) {
  process.stdout.write(buildSql())
  process.exit(0)
}
if (args.has("--help") || args.has("-h")) {
  console.log(`Usage: node scripts/ping.mjs [--status] [--sql]
Env: SUPABASE_URL + SUPABASE_KEY, or KEEPALIVE_TARGETS (JSON array of {name,url,key}).`)
  process.exit(0)
}

function readTargets() {
  const raw = process.env.KEEPALIVE_TARGETS?.trim()
  if (raw) {
    let list
    try {
      list = JSON.parse(raw)
    } catch {
      fail("KEEPALIVE_TARGETS is not valid JSON. Expected: [{\"name\":\"app\",\"url\":\"https://…\",\"key\":\"…\"}]")
    }
    if (!Array.isArray(list) || list.length === 0) fail("KEEPALIVE_TARGETS must be a non-empty JSON array.")
    return list.map((t, i) => ({ name: t.name || `project-${i + 1}`, url: t.url, key: t.key }))
  }
  if (process.env.SUPABASE_URL && process.env.SUPABASE_KEY)
    return [{ name: process.env.SUPABASE_NAME || "project", url: process.env.SUPABASE_URL, key: process.env.SUPABASE_KEY }]
  fail("Nothing to ping. Set SUPABASE_URL and SUPABASE_KEY, or KEEPALIVE_TARGETS. Run with --help.")
}

function fail(msg) {
  console.error(`✖ ${msg}`)
  process.exit(1)
}

const targets = readTargets()
const source = process.env.GITHUB_ACTIONS ? "github-actions" : "cli"
const onlyStatus = args.has("--status")
let failed = 0

for (const t of targets) {
  const res = onlyStatus ? await status(t.url, t.key) : await ping(t.url, t.key, { source })
  if (res.ok) {
    const d = res.data || {}
    const detail = onlyStatus
      ? `last ping ${d.last_ping ?? "never"} (${d.last_source ?? "–"}), ${d.pings_30d ?? 0} in 30 days`
      : d.stored === false
        ? "already pinged this minute (counted)"
        : `stored "." at ${d.pinged_at}`
    console.log(`✔ ${t.name}: ${detail} · ${res.ms} ms`)
  } else {
    failed++
    console.error(`✖ ${t.name}: ${res.error}`)
  }
}

console.log(`\n${targets.length - failed}/${targets.length} project(s) OK`)
process.exitCode = failed ? 1 : 0 // not process.exit(): on Windows that can crash while fetch is still closing
