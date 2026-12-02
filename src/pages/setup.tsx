import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Bot, Copy, Database, ExternalLink, FlaskConical, Network, Plug, Plus, Terminal, Workflow, X } from "lucide-react"

import { CodeBlock, CommandLine, copyText } from "@/components/code-block"
import { RelayPanel } from "@/components/relay-panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { loadSetupNames, saveSetupNames } from "@/lib/projects"
import { REPO_URL } from "@/lib/site"
import { cn } from "@/lib/utils"
import { buildPrompt, buildSql, buildWorkflow, projectSecrets, RPC_PING } from "@shared/keepalive.js"

const TABS = ["sql", "workflow", "relay", "test", "prompt", "mcp", "cli"] as const
type Tab = (typeof TABS)[number]

function Step({ n, title, children }: { n: number | string; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-4">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-foreground text-xs font-bold text-background">{n}</span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="font-semibold">{title}</p>
        <div className="mt-1 text-sm text-muted-foreground [&_:not(pre)>code]:rounded-md [&_:not(pre)>code]:bg-secondary [&_:not(pre)>code]:px-1.5 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.75rem] [&_:not(pre)>code]:text-foreground">
          {children}
        </div>
      </div>
    </div>
  )
}

function Section({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <div className="soft-card rise flex flex-col gap-6 p-6 sm:p-7">
      <div>
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{lead}</p>
      </div>
      {children}
    </div>
  )
}

export default function SetupPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = TABS.includes(params.get("tab") as Tab) ? (params.get("tab") as Tab) : "sql"
  const setTab = (t: string) => setParams(t === "sql" ? {} : { tab: t }, { replace: true })

  const [names, setNames] = useState<string[]>(loadSetupNames)
  const [draft, setDraft] = useState("")
  const [hour, setHour] = useState(3)
  const [twice, setTwice] = useState(false)

  useEffect(() => saveSetupNames(names), [names])

  const projects = useMemo(() => names.map((name) => ({ name })), [names])
  const cron = twice ? `17 ${hour},${(hour + 12) % 24} * * *` : `17 ${hour} * * *`
  const sql = useMemo(() => buildSql(), [])
  const workflow = useMemo(() => buildWorkflow(projects, { cron }), [projects, cron])
  const prompt = useMemo(() => buildPrompt(projects, { cron }), [projects, cron])
  const secrets = useMemo(() => projectSecrets(projects), [projects])

  const addName = () => {
    const n = draft.trim()
    if (!n) return
    setNames((list) => (list.length === 1 && list[0] === "my-project" ? [n] : [...list, n]))
    setDraft("")
  }
  const removeName = (idx: number) => setNames((list) => (list.length === 1 ? ["my-project"] : list.filter((_, i) => i !== idx)))

  const repoName = REPO_URL.split("/").filter(Boolean).pop() || "sending-little-data"
  const mcpJson = JSON.stringify(
    {
      mcpServers: {
        "sending-little-data": {
          command: "node",
          args: [`/absolute/path/to/${repoName}/mcp/server.mjs`],
          env: { KEEPALIVE_TARGETS: '[{"name":"my-app","url":"https://xxxx.supabase.co","key":"<anon or publishable key>"}]' },
        },
      },
    },
    null,
    2,
  )

  return (
    <div className="mx-auto max-w-6xl px-5 pt-8">
      <div className="rise mb-8">
        <p className="eyebrow" style={{ "--i": 0 } as CSSProperties}>
          Setup
        </p>
        <h1 className="mt-2 text-4xl font-semibold sm:text-5xl" style={{ "--i": 1 } as CSSProperties}>
          Wire up your projects.
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground" style={{ "--i": 2 } as CSSProperties}>
          Add the names of your Supabase projects (any label you like). Everything below updates as you type, with no keys and
          no sign-up. Keys only go into GitHub secrets, or the Ping page in your own browser.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[300px_1fr]">
        {/* Left: projects and schedule */}
        <aside className="panel flex flex-col gap-3 p-3 lg:sticky lg:top-20">
          <div className="soft-card p-5">
            <Label htmlFor="project-name">Your projects</Label>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                addName()
              }}
            >
              <Input id="project-name" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. thesis-app" maxLength={40} />
              <Button type="submit" size="icon" aria-label="Add project" disabled={!draft.trim()}>
                <Plus />
              </Button>
            </form>
            <ul className="mt-4 flex flex-col gap-1.5">
              {secrets.map((s, idx) => (
                <li key={`${s.url}-${idx}`} className="flex items-center gap-2 rounded-[14px] bg-secondary py-1.5 pr-1.5 pl-3">
                  <span className="size-1.5 rounded-full bg-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{s.name}</span>
                    <span className="block truncate font-mono text-[10px] text-muted-foreground">{s.url.replace(/_SUPABASE_URL$/, "_…")}</span>
                  </span>
                  <Button size="icon-sm" variant="ghost" onClick={() => removeName(idx)} aria-label={`Remove ${s.name}`}>
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
          </div>

          <div className="soft-card p-5">
            <Label htmlFor="hour">Ping time (UTC)</Label>
            <select
              id="hour"
              value={hour}
              onChange={(e) => setHour(Number(e.target.value))}
              className="h-11 w-full rounded-[14px] border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring"
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:17 UTC
                </option>
              ))}
            </select>
            <div className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-secondary p-1">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  onClick={() => setTwice(v)}
                  className={cn(
                    "rounded-full py-1.5 text-xs font-semibold transition-colors",
                    twice === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {v ? "Twice a day" : "Once a day"}
                </button>
              ))}
            </div>
            <p className="mt-3 font-mono text-xs text-muted-foreground">cron: “{cron}”</p>
          </div>
        </aside>

        {/* Right: the steps */}
        <Tabs value={tab} onValueChange={setTab} className="min-w-0">
          <TabsList>
            <TabsTrigger value="sql">
              <Database /> 1 · Database
            </TabsTrigger>
            <TabsTrigger value="workflow">
              <Workflow /> 2 · GitHub Actions
            </TabsTrigger>
            <TabsTrigger value="relay">
              <Network /> 2b · Domino relay
            </TabsTrigger>
            <TabsTrigger value="test">
              <FlaskConical /> 3 · Test
            </TabsTrigger>
            <TabsTrigger value="prompt">
              <Bot /> AI prompt
            </TabsTrigger>
            <TabsTrigger value="mcp">
              <Plug /> MCP
            </TabsTrigger>
            <TabsTrigger value="cli">
              <Terminal /> CLI
            </TabsTrigger>
          </TabsList>

          <TabsContent value="sql">
            <Section title="Add the keep-alive table" lead="Do this once in every project you listed. It's safe to run again.">
              <div className="flex flex-col gap-4">
                <Step n={1} title="Open the SQL Editor">
                  In the Supabase dashboard, pick your project, then <b>SQL Editor → New query</b>.
                </Step>
                <Step n={2} title="Paste and run">
                  It creates <code>keep_alive</code> (locked: no policies, so the API can't read it) and two functions:{" "}
                  <code>keep_alive_ping</code> and <code>keep_alive_status</code>.
                </Step>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <a href="https://supabase.com/dashboard/project/_/sql/new" target="_blank" rel="noreferrer">
                    Open SQL Editor <ExternalLink />
                  </a>
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setTab("workflow")}>
                  Done, next step →
                </Button>
              </div>
              <CodeBlock code={sql} title="SQL" filename="keep-alive.sql" />
            </Section>
          </TabsContent>

          <TabsContent value="workflow">
            <Section title="Schedule the daily ping" lead="Any GitHub repo works: your project's own repo, or a small separate one just for this.">
              <div className="flex flex-col gap-4">
                <Step n={1} title="Add the workflow file">
                  Save it as <code>.github/workflows/keep-supabase-awake.yml</code> and push it to the default branch.
                </Step>
                <Step n={2} title="Add the secrets">
                  Repo → <b>Settings → Secrets and variables → Actions → New repository secret</b>. The URL is under{" "}
                  <b>Project Settings → Data API</b>. The key is the <b>public</b> one: <code>anon</code> or{" "}
                  <code>sb_publishable_…</code>, never <code>service_role</code> or <code>sb_secret_…</code>.
                </Step>
              </div>

              <div className="overflow-hidden rounded-[18px] border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-secondary text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Project</th>
                      <th className="px-4 py-2.5 font-semibold">Secret name</th>
                      <th className="hidden px-4 py-2.5 font-semibold sm:table-cell">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {secrets.flatMap((s, idx) =>
                      [
                        [s.url, "https://xxxx.supabase.co"],
                        [s.key, "anon / sb_publishable_ key"],
                      ].map(([secret, value], j) => (
                        <tr key={`${idx}-${j}`} className="border-t">
                          <td className="px-4 py-2 font-semibold">{j === 0 ? s.name : ""}</td>
                          <td className="px-4 py-2">
                            <button
                              onClick={() => copyText(secret, `${secret} copied`)}
                              className="group inline-flex items-center gap-1.5 rounded-md font-mono text-xs hover:underline"
                            >
                              {secret} <Copy className="size-3 opacity-40 group-hover:opacity-100" />
                            </button>
                          </td>
                          <td className="hidden px-4 py-2 text-xs text-muted-foreground sm:table-cell">{value}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>

              <CodeBlock code={workflow} title="Workflow" filename=".github/workflows/keep-supabase-awake.yml" />

              <p className="rounded-[14px] bg-secondary px-4 py-3 text-sm text-muted-foreground">
                <b className="text-foreground">Heads-up:</b> GitHub turns off scheduled workflows in a repo with no activity for 60 days.
                If that happens you get an email; press <b>Enable workflow</b> in the Actions tab. Or fork our repo: its workflow commits a
                tiny heartbeat twice a month so this doesn't happen.
              </p>
            </Section>
          </TabsContent>

          <TabsContent value="relay">
            <Section
              title="Domino relay: fully automatic, no GitHub"
              lead="Your projects keep each other awake from inside Supabase (pg_cron + pg_net, both on the free plan). Every day each one sends a ping to the others, and any ping that arrives cascades to the rest. Relayed pings never relay again, so nothing loops."
            >
              <RelayPanel cron={cron} />
            </Section>
          </TabsContent>

          <TabsContent value="test">
            <Section title="Check that it works" lead="Pick any one. Each should answer with {&quot;ok&quot;: true}.">
              <div className="flex flex-col gap-5">
                <Step n="A" title="Run the workflow by hand">
                  Repo → <b>Actions → Keep Supabase awake → Run workflow</b>. Open the run: each step prints{" "}
                  <code>{`{"ok":true,"stored":true,…}`}</code>.
                </Step>
                <Step n="B" title="Press the button on this site">
                  <Link to="/ping" className="font-semibold text-foreground underline underline-offset-4">
                    Ping now
                  </Link>{" "}
                  sends a “.” from your browser and shows when the project was last pinged by anything, Actions included.
                </Step>
                <Step n="C" title="From your terminal">
                  <span className="mb-2 block">Set the two variables, then:</span>
                  <CommandLine
                    command={`curl -X POST "$SUPABASE_URL/rest/v1/rpc/${RPC_PING}" -H "apikey: $SUPABASE_KEY" -H "Content-Type: application/json" -d '{"p_source":"manual"}'`}
                  />
                </Step>
              </div>
            </Section>
          </TabsContent>

          <TabsContent value="prompt">
            <Section
              title="Let your AI assistant do it"
              lead="Paste this into Claude, ChatGPT, Cursor, Copilot or Windsurf, inside your project. It includes the SQL, the workflow for your projects and the steps."
            >
              <CodeBlock code={prompt} title="Prompt" filename="keep-alive-prompt.md" maxHeight="34rem" />
            </Section>
          </TabsContent>

          <TabsContent value="mcp">
            <Section
              title="Install the MCP server"
              lead="One Node file with no dependencies. Your assistant gets tools to generate the setup, ping a project and read its status."
            >
              <div className="flex flex-col gap-5">
                <Step n={1} title="Get the code">
                  <CommandLine command={`git clone ${REPO_URL}.git`} className="mt-2" />
                </Step>
                <Step n={2} title="Claude Code">
                  <CommandLine command={`claude mcp add sending-little-data -- node /absolute/path/to/${repoName}/mcp/server.mjs`} className="mt-2" />
                </Step>
                <Step n={3} title="Cursor, Claude Desktop, Windsurf, VS Code …">
                  Add this to the client's MCP config. <code>env</code> is optional: with it, the assistant can ping your projects by name
                  without seeing keys in the chat.
                </Step>
              </div>
              <CodeBlock code={mcpJson} title="MCP config" filename="mcp.json" />
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  ["keepalive_setup_prompt", "Full setup steps for your projects"],
                  ["keepalive_setup_sql", "The SQL to run once"],
                  ["keepalive_github_workflow", "The workflow YAML"],
                  ["keepalive_ping", "Send a “.” now"],
                  ["keepalive_status", "Last ping, from any source"],
                  ["keepalive_ping_all", "Ping everything in KEEPALIVE_TARGETS"],
                ].map(([name, text]) => (
                  <div key={name} className="rounded-[14px] bg-secondary px-4 py-3">
                    <p className="font-mono text-xs font-semibold">{name}</p>
                    <p className="text-xs text-muted-foreground">{text}</p>
                  </div>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">
                Then just ask: <i>“Set up Supabase keep-alive for this repo”</i> or <i>“Ping my-app and tell me when it was last active.”</i>
              </p>
            </Section>
          </TabsContent>

          <TabsContent value="cli">
            <Section title="Use the CLI script" lead="scripts/ping.mjs: Node 18+, no npm install needed. Exits with 1 if any project fails.">
              <div className="flex flex-col gap-5">
                <Step n={1} title="One project">
                  <CommandLine command='SUPABASE_URL="https://xxxx.supabase.co" SUPABASE_KEY="<anon key>" node scripts/ping.mjs' className="mt-2" />
                </Step>
                <Step n={2} title="Many projects">
                  <CommandLine
                    command={`KEEPALIVE_TARGETS='[{"name":"app","url":"https://xxxx.supabase.co","key":"<anon key>"}]' node scripts/ping.mjs`}
                    className="mt-2"
                  />
                </Step>
                <Step n={3} title="Extras">
                  <code>--status</code> shows the last ping without sending one. <code>--sql</code> prints the setup SQL. Works from a crontab,
                  a Raspberry Pi, GitLab CI or anywhere else Node runs.
                </Step>
              </div>
            </Section>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
