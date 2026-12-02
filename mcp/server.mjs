#!/usr/bin/env node
// Sending Little Data: MCP server (stdio, no dependencies, Node 18+).
//
// Add it to Claude Code:   claude mcp add sending-little-data -- node /absolute/path/to/mcp/server.mjs
// Or any MCP client (Cursor, Claude Desktop, Windsurf …):
//   { "mcpServers": { "sending-little-data": { "command": "node", "args": ["/absolute/path/to/mcp/server.mjs"] } } }
//
// Optional env so the AI doesn't need the key in chat: KEEPALIVE_TARGETS (same JSON as scripts/ping.mjs).
import { createInterface } from "node:readline"
import { buildPrompt, buildRelaySql, buildSql, buildWorkflow, inspectKey, ping, status } from "../shared/keepalive.js"

const SERVER = { name: "sending-little-data", version: "1.0.0" }
const PROTOCOL = "2025-06-18"

const projectsSchema = {
  type: "array",
  description: "The Supabase projects to include, by display name (used for GitHub secret names).",
  items: { type: "object", properties: { name: { type: "string" } }, required: ["name"] },
}
const targetSchema = {
  url: { type: "string", description: "Project URL, e.g. https://abcd.supabase.co (or just the project ref)." },
  key: { type: "string", description: "The PUBLIC anon or sb_publishable_ key. Never service_role / sb_secret_." },
  name: { type: "string", description: "Or: the name of a project configured in KEEPALIVE_TARGETS." },
}

const TOOLS = [
  {
    name: "keepalive_setup_sql",
    description: "Returns the SQL to run once in a Supabase project. It creates a locked keep_alive table and two functions (keep_alive_ping, keep_alive_status).",
    inputSchema: { type: "object", properties: {} },
    run: () => text(buildSql()),
  },
  {
    name: "keepalive_github_workflow",
    description: "Returns a GitHub Actions workflow (YAML) that pings the given Supabase projects every day, plus the repository secrets it needs.",
    inputSchema: {
      type: "object",
      properties: { projects: projectsSchema, cron: { type: "string", description: "Cron in UTC. Default: 17 3 * * *" } },
      required: ["projects"],
    },
    run: (a) => text(buildWorkflow(a.projects || [], { cron: a.cron })),
  },
  {
    name: "keepalive_setup_prompt",
    description: "Returns full step-by-step setup instructions (SQL, workflow, secrets, test) for the given projects.",
    inputSchema: { type: "object", properties: { projects: projectsSchema, cron: { type: "string" } }, required: ["projects"] },
    run: (a) => text(buildPrompt(a.projects || [], { cron: a.cron })),
  },
  {
    name: "keepalive_relay_sql",
    description:
      "Returns SQL for the automatic 'domino' relay: run in one Supabase project (the hub) and it pings every target daily with pg_cron + pg_net, and cascades any ping it receives to all targets. No GitHub needed. For a mesh, call once per project with the others as targets.",
    inputSchema: {
      type: "object",
      properties: {
        targets: {
          type: "array",
          description: "Projects to wake (PUBLIC keys only). Include the hub itself. Omit to use KEEPALIVE_TARGETS.",
          items: { type: "object", properties: { name: { type: "string" }, url: { type: "string" }, key: { type: "string" } }, required: ["url", "key"] },
        },
        cron: { type: "string", description: "Cron in UTC. Default: 17 3 * * *" },
        include_base: { type: "boolean", description: "Also include the base keep-alive SQL. Default true." },
      },
    },
    run: (a) => text(buildRelaySql(a.targets?.length ? a.targets : envTargets(), { cron: a.cron, includeBase: a.include_base })),
  },
  {
    name: "keepalive_ping",
    description: "Sends a little data (\".\") to a Supabase project right now, so it counts as active.",
    inputSchema: { type: "object", properties: { ...targetSchema, note: { type: "string", description: "Up to 10 characters. Default \".\"" } } },
    run: async (a) => {
      const t = resolveTarget(a)
      const res = await ping(t.url, t.key, { source: "mcp", note: a.note })
      return res.ok ? text(`Pinged ${t.name}: ${JSON.stringify(res.data)} (${res.ms} ms)`) : error(`Ping to ${t.name} failed: ${res.error}`)
    },
  },
  {
    name: "keepalive_status",
    description: "Shows when a Supabase project was last pinged (from any source: GitHub Actions, CLI, website, MCP) and how many pings in 30 days.",
    inputSchema: { type: "object", properties: targetSchema },
    run: async (a) => {
      const t = resolveTarget(a)
      const res = await status(t.url, t.key)
      return res.ok ? text(`${t.name}: ${JSON.stringify(res.data)}`) : error(`Status for ${t.name} failed: ${res.error}`)
    },
  },
  {
    name: "keepalive_ping_all",
    description: "Pings every project listed in the KEEPALIVE_TARGETS environment variable of this server.",
    inputSchema: { type: "object", properties: {} },
    run: async () => {
      const list = envTargets()
      if (!list.length) return error("KEEPALIVE_TARGETS is not set for this MCP server.")
      const lines = []
      for (const t of list) {
        const res = await ping(t.url, t.key, { source: "mcp" })
        lines.push(res.ok ? `✔ ${t.name}` : `✖ ${t.name}: ${res.error}`)
      }
      return text(lines.join("\n"))
    },
  },
]

function envTargets() {
  try {
    const list = JSON.parse(process.env.KEEPALIVE_TARGETS || "[]")
    return Array.isArray(list) ? list.map((t, i) => ({ name: t.name || `project-${i + 1}`, url: t.url, key: t.key })) : []
  } catch {
    return []
  }
}

function resolveTarget(a) {
  if (a.url && a.key) {
    const check = inspectKey(a.key)
    if (!check.ok) throw new Error(check.message)
    return { name: a.name || a.url, url: a.url, key: a.key }
  }
  const list = envTargets()
  const found = a.name ? list.find((t) => t.name === a.name) : list.length === 1 ? list[0] : undefined
  if (found) return found
  throw new Error(
    list.length
      ? `Give url + key, or one of these names: ${list.map((t) => t.name).join(", ")}`
      : "Give url and key (the public anon / publishable key), or set KEEPALIVE_TARGETS for this server.",
  )
}

const text = (t) => ({ content: [{ type: "text", text: t }] })
const error = (t) => ({ content: [{ type: "text", text: t }], isError: true })

// ---------------------------------------------------------------- JSON-RPC over stdio (newline-delimited)
const send = (msg) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...msg }) + "\n")

async function handle(msg) {
  const { id, method, params } = msg
  const isRequest = id !== undefined && id !== null
  try {
    let result
    switch (method) {
      case "initialize":
        result = {
          protocolVersion: params?.protocolVersion || PROTOCOL,
          capabilities: { tools: {} },
          serverInfo: SERVER,
          instructions:
            "Keeps free Supabase projects from pausing. Use keepalive_setup_prompt to set a project up, keepalive_ping to send a ping now, keepalive_status to check the last ping.",
        }
        break
      case "ping":
        result = {}
        break
      case "tools/list":
        result = { tools: TOOLS.map(({ run: _run, ...t }) => t) }
        break
      case "tools/call": {
        const tool = TOOLS.find((t) => t.name === params?.name)
        if (!tool) throw Object.assign(new Error(`Unknown tool: ${params?.name}`), { code: -32602 })
        try {
          result = await tool.run(params.arguments || {})
        } catch (e) {
          result = error(e.message || String(e))
        }
        break
      }
      default:
        if (!isRequest) return // notifications (initialized, cancelled …) need no answer
        throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 })
    }
    if (isRequest) send({ id, result })
  } catch (e) {
    if (isRequest) send({ id, error: { code: e.code || -32603, message: e.message || String(e) } })
  }
}

const rl = createInterface({ input: process.stdin })
rl.on("line", (line) => {
  if (!line.trim()) return
  let msg
  try {
    msg = JSON.parse(line)
  } catch {
    return send({ id: null, error: { code: -32700, message: "Parse error" } })
  }
  for (const m of Array.isArray(msg) ? msg : [msg]) handle(m)
})
