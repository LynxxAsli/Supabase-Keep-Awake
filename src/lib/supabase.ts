import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { RPC_PING, RPC_STATUS, explainError, inspectKey, normalizeUrl, type PingData, type StatusData } from "@shared/keepalive.js"

// The website talks to each person's own project straight from their browser with supabase-js.
// There is no server in between, and keys never leave this device except in the request to that project.
const clients = new Map<string, SupabaseClient>()

function client(url: string, key: string) {
  const id = `${url}|${key}`
  let c = clients.get(id)
  if (!c) {
    c = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
    clients.set(id, c)
  }
  return c
}

export type Result<T> = { ok: true; data: T; ms: number } | { ok: false; error: string; ms: number }

async function call<T>(rawUrl: string, key: string, fn: string, args?: Record<string, unknown>): Promise<Result<T>> {
  const started = performance.now()
  const ms = () => Math.round(performance.now() - started)
  const url = normalizeUrl(rawUrl)
  if (!url) return { ok: false, error: "That project URL doesn't look right.", ms: 0 }
  const check = inspectKey(key)
  if (!check.ok) return { ok: false, error: check.message, ms: 0 }
  try {
    const { data, error, status } = await client(url, key.trim()).rpc(fn, args)
    if (error) return { ok: false, error: status ? explainError(status, error) : `Network error: ${error.message}. Is the project paused or the URL wrong?`, ms: ms() }
    return { ok: true, data: data as T, ms: ms() }
  } catch (e) {
    return { ok: false, error: `Network error: ${(e as Error).message}`, ms: ms() }
  }
}

/** Sends "." (or a short note) to the project. */
export const sendPing = (url: string, key: string, note = ".") => call<PingData>(url, key, RPC_PING, { p_source: "website", p_note: note })

/** Last ping from any source (GitHub Actions, CLI, MCP, this site). */
export const readStatus = (url: string, key: string) => call<StatusData>(url, key, RPC_STATUS)
