import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ArrowRight, Bot, Check, Layers, MessageSquareQuote, RotateCcw, Wrench } from "lucide-react"

import { CodeBlock, CommandLine, copyText } from "@/components/code-block"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { loadSetupNames, useProjects } from "@/lib/projects"
import { REPO_URL } from "@/lib/site"
import { cn } from "@/lib/utils"
import { buildPrompt } from "@shared/keepalive.js"

type TrackId = "many" | "claude" | "single"

const TRACKS: { id: TrackId; icon: typeof Layers; title: string; who: string; time: string; tag?: string }[] = [
  { id: "many", icon: Layers, title: "I have many projects", who: "Several Supabase projects, fully automatic, no GitHub needed", time: "≈ 2 min per project", tag: "Best for most" },
  { id: "claude", icon: Bot, title: "Let Claude do it", who: "Paste one prompt, or install the MCP server and just ask", time: "≈ 3 min" },
  { id: "single", icon: Wrench, title: "One project, by hand", who: "One SQL snippet and one GitHub workflow", time: "≈ 3 min" },
]

/** One tutorial step with a tick box. Ticks are remembered in this browser. */
function Step({ n, title, done, onToggle, children }: { n: number; title: string; done: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <li className="group relative flex gap-4 pb-8 last:pb-0">
      <span className="absolute top-9 bottom-0 left-[17px] w-px bg-border group-last:hidden" aria-hidden />
      <button
        onClick={onToggle}
        aria-pressed={done}
        aria-label={done ? `Mark step ${n} as not done` : `Mark step ${n} as done`}
        className={cn(
          "relative z-10 grid size-9 shrink-0 place-items-center rounded-full border-2 text-sm font-bold transition-all duration-300",
          done ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground",
        )}
      >
        {done ? <Check className="size-4" /> : n}
      </button>
      <div className={cn("min-w-0 flex-1 pt-1.5 transition-opacity", done && "opacity-75")}>
        <h3 className="text-lg font-semibold">{title}</h3>
        <div className="mt-2 flex flex-col gap-3 text-sm text-muted-foreground [&_b]:text-foreground [&_:not(pre)>code]:rounded-md [&_:not(pre)>code]:bg-secondary [&_:not(pre)>code]:px-1.5 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.75rem] [&_:not(pre)>code]:text-foreground">
          {children}
        </div>
      </div>
    </li>
  )
}

/** Something to say to Claude, with a copy button. */
function Say({ text }: { text: string }) {
  return (
    <button
      onClick={() => copyText(text, "Copied. Paste it to Claude")}
      className="group flex w-full items-start gap-3 rounded-[14px] bg-secondary px-4 py-3 text-left text-sm text-foreground transition-colors hover:bg-foreground/10"
    >
      <MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span className="flex-1">“{text}”</span>
      <span className="text-xs font-semibold text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">Copy</span>
    </button>
  )
}

function useTicks(track: TrackId) {
  const key = `sld:guide:${track}`
  const [ticks, setTicks] = useState<number[]>(() => JSON.parse(localStorage.getItem(key) || "[]"))
  useEffect(() => setTicks(JSON.parse(localStorage.getItem(key) || "[]")), [key])
  const toggle = (n: number) =>
    setTicks((t) => {
      const next = t.includes(n) ? t.filter((x) => x !== n) : [...t, n]
      localStorage.setItem(key, JSON.stringify(next))
      return next
    })
  const reset = () => {
    localStorage.removeItem(key)
    setTicks([])
  }
  return { ticks, toggle, reset }
}

export default function GuidePage() {
  const [params, setParams] = useSearchParams()
  const track: TrackId = (["many", "claude", "single"] as const).includes(params.get("track") as TrackId) ? (params.get("track") as TrackId) : "many"
  const { ticks, toggle, reset } = useTicks(track)
  const { projects } = useProjects()

  const names = projects.length ? projects.map((p) => ({ name: p.name })) : loadSetupNames().map((name) => ({ name }))
  const nameKey = names.map((n) => n.name).join("\n")
  const prompt = useMemo(() => buildPrompt(nameKey.split("\n").map((name) => ({ name }))), [nameKey])
  const repoName = REPO_URL.split("/").filter(Boolean).pop() || "sending-little-data"
  const total = { many: 5, claude: 4, single: 4 }[track]
  const done = ticks.filter((t) => t <= total).length

  const s = (n: number) => ({ n, done: ticks.includes(n), onToggle: () => toggle(n) })

  return (
    <div className="mx-auto max-w-6xl px-5 pt-8">
      <div className="rise mb-8">
        <p className="eyebrow" style={{ "--i": 0 } as CSSProperties}>
          Guide
        </p>
        <h1 className="mt-2 text-4xl font-semibold sm:text-5xl" style={{ "--i": 1 } as CSSProperties}>
          Which one sounds like you?
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground" style={{ "--i": 2 } as CSSProperties}>
          Pick a path and follow the steps. Tick each one off as you go; your progress stays in this browser.
        </p>
      </div>

      {/* Track picker */}
      <div className="panel rise grid gap-3 p-3 md:grid-cols-3">
        {TRACKS.map((t, i) => (
          <button
            key={t.id}
            onClick={() => setParams(t.id === "many" ? {} : { track: t.id }, { replace: true })}
            style={{ "--i": i } as CSSProperties}
            className={cn(
              "flex flex-col rounded-[22px] p-5 text-left transition-all duration-300",
              track === t.id ? "bg-foreground text-background shadow-xl" : "soft-card hover:-translate-y-0.5",
            )}
          >
            <span className="flex items-center justify-between">
              <span className={cn("grid size-10 place-items-center rounded-full", track === t.id ? "bg-background/15" : "bg-secondary")}>
                <t.icon className="size-[18px]" />
              </span>
              {t.tag && (
                <Badge variant={track === t.id ? "secondary" : "default"} className={cn(track === t.id && "bg-background text-foreground")}>
                  {t.tag}
                </Badge>
              )}
            </span>
            <span className="mt-4 font-heading text-lg font-semibold">{t.title}</span>
            <span className={cn("mt-1 text-sm", track === t.id ? "text-background/70" : "text-muted-foreground")}>{t.who}</span>
            <span className={cn("mt-3 text-xs font-semibold", track === t.id ? "text-background/60" : "text-muted-foreground")}>{t.time}</span>
          </button>
        ))}
      </div>

      {/* Progress */}
      <div className="mt-8 flex items-center gap-4">
        <div className="hatch h-2 flex-1 overflow-hidden rounded-full">
          <div className="h-full rounded-full bg-foreground transition-[width] duration-700 [transition-timing-function:var(--spring)]" style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <span className="text-sm font-semibold">
          {done}/{total}
        </span>
        {done > 0 && (
          <Button variant="ghost" size="sm" onClick={reset}>
            <RotateCcw /> Reset
          </Button>
        )}
      </div>

      <div className="soft-card mt-4 p-6 sm:p-10">
        {track === "many" && (
          <ol key="many" className="rise">
            <Step {...s(1)} title="Add all your projects at once">
              <p>
                On <b>Ping now</b>, use <b>Import many</b> and paste one project per line: <code>name, url, key</code>. Use each project's{" "}
                <b>public</b> key (anon or <code>sb_publishable_…</code>) from <b>Project Settings → API Keys</b>. They stay in this browser only.
              </p>
              <CodeBlock title="Example" code={"thesis-app, https://abcd.supabase.co, eyJhbGci...\nportfolio, https://efgh.supabase.co, sb_publishable_...\nhackathon, https://ijkl.supabase.co, eyJhbGci..."} />
              <Button asChild size="sm" className="w-fit">
                <Link to="/ping">
                  Open Ping now <ArrowRight />
                </Link>
              </Button>
            </Step>
            <Step {...s(2)} title="Copy the Domino relay SQL (Mesh)">
              <p>
                Go to <b>Set up → 2b · Domino relay</b> and keep <b>Mesh</b> selected. You get one SQL script. It adds the{" "}
                <code>keep_alive</code> table, a list of your projects, and a daily job where <b>every project pings every other project</b>.
              </p>
              <Button asChild size="sm" className="w-fit">
                <Link to="/setup?tab=relay">
                  Open Domino relay <ArrowRight />
                </Link>
              </Button>
            </Step>
            <Step {...s(3)} title="Paste it into every project">
              <p>
                For each project: Supabase dashboard → <b>SQL Editor → New query</b> → paste → <b>Run</b>. That's the only thing you do per
                project. From now on they keep each other awake: while one is up, all of them get pinged.
              </p>
              <p>
                Adding a project later? Import it, copy the new SQL, and run it again everywhere. It's safe to re-run, and the list is
                replaced.
              </p>
            </Step>
            <Step {...s(4)} title="Check it worked">
              <p>
                Back on <b>Ping now</b>, press <b>Ping all</b> once. Each card should go to <b>Awake</b>. Tomorrow the “Last ping” line
                should say <code>via relay</code>, which means the projects are now pinging each other on their own.
              </p>
            </Step>
            <Step {...s(5)} title="Optional: a safety net from outside">
              <p>
                If all your projects ever pause at the same moment (say, you paused them by hand), nothing inside Supabase can wake them.
                Add the <b>GitHub Actions</b> workflow for <b>just one</b> project: its daily ping lands there and cascades to all the
                others.
              </p>
              <Button asChild size="sm" variant="outline" className="w-fit">
                <Link to="/setup?tab=workflow">GitHub Actions step</Link>
              </Button>
            </Step>
          </ol>
        )}

        {track === "claude" && (
          <ol key="claude" className="rise">
            <Step {...s(1)} title="No install: paste the prompt (claude.ai, Claude Code, Cursor …)">
              <p>
                Open your project's repo in <b>Claude Code</b> (or a chat on <b>claude.ai</b>) and paste this. It already lists your projects
                {projects.length ? ` (${projects.length} from Ping now)` : ""}. Claude adds the SQL as a migration or gives it to you, writes
                the workflow and tells you which secrets to add.
              </p>
              <CodeBlock code={prompt} title="Prompt" filename="paste-into-claude.md" maxHeight="18rem" />
            </Step>
            <Step {...s(2)} title="Or install the MCP server, once">
              <p>Then Claude can make the SQL, ping your projects and check them whenever you ask. In a terminal:</p>
              <CommandLine command={`git clone ${REPO_URL}.git`} />
              <CommandLine command={`claude mcp add sending-little-data -- node /absolute/path/to/${repoName}/mcp/server.mjs`} />
              <p>
                For Claude Desktop, Cursor or VS Code, copy the JSON config from{" "}
                <Link to="/setup?tab=mcp" className="font-semibold text-foreground underline underline-offset-4">
                  Set up → MCP
                </Link>
                . Put your projects in its <code>KEEPALIVE_TARGETS</code> so your keys never appear in the chat. On Ping now,{" "}
                <b>Copy as KEEPALIVE_TARGETS</b> gives you that value.
              </p>
            </Step>
            <Step {...s(3)} title="Just ask">
              <p>Click any line to copy it, then paste it to Claude:</p>
              <div className="flex flex-col gap-2">
                <Say text="Set up Supabase keep-alive for this repo using sending-little-data." />
                <Say text="Make a mesh domino relay SQL for all my projects in KEEPALIVE_TARGETS." />
                <Say text="Ping all my Supabase projects now." />
                <Say text="When was each of my Supabase projects last active?" />
              </div>
            </Step>
            <Step {...s(4)} title="Run what Claude gives you">
              <p>
                Paste the SQL into each project's SQL Editor (unless Claude added a migration that you deploy), add the GitHub secrets if
                you chose Actions, then ask <i>“check status of all my projects”</i> to confirm.
              </p>
            </Step>
          </ol>
        )}

        {track === "single" && (
          <ol key="single" className="rise">
            <Step {...s(1)} title="Run the SQL">
              <p>
                <b>Set up → 1 · Database</b>: copy, then in Supabase open <b>SQL Editor → New query → Run</b>.
              </p>
              <Button asChild size="sm" className="w-fit">
                <Link to="/setup">
                  Open step 1 <ArrowRight />
                </Link>
              </Button>
            </Step>
            <Step {...s(2)} title="Add the workflow to your repo">
              <p>
                <b>Set up → 2 · GitHub Actions</b>: save the file as <code>.github/workflows/keep-supabase-awake.yml</code> and push it.
              </p>
            </Step>
            <Step {...s(3)} title="Add two secrets">
              <p>
                Repo → <b>Settings → Secrets and variables → Actions</b>: the project URL and the <b>public</b> key, using the exact names shown
                on the Set up page.
              </p>
            </Step>
            <Step {...s(4)} title="Run it once">
              <p>
                <b>Actions → Keep Supabase awake → Run workflow</b>. A green run means you're done; it repeats every day by itself.
              </p>
            </Step>
          </ol>
        )}

        {done === total && (
          <div className="rise mt-10 flex items-center gap-4 rounded-[18px] bg-ok/10 p-5">
            <span className="grid size-10 place-items-center rounded-full bg-ok text-white">
              <Check className="size-5" />
            </span>
            <div>
              <p className="font-heading font-semibold">All set. Your projects will stay awake.</p>
              <p className="text-sm text-muted-foreground">Look in on the Ping page now and then; nothing else to do.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
