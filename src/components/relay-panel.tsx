import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Database, KeyRound } from "lucide-react"

import { CodeBlock } from "@/components/code-block"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { useProjects, type SavedProject } from "@/lib/projects"
import { cn } from "@/lib/utils"
import { buildRelaySql } from "@shared/keepalive.js"

type Mode = "hub" | "mesh"

/** A small picture of the dominoes: the hub with lines out to every project, or every project linked to every other. */
function Diagram({ mode, names, hub }: { mode: Mode; names: string[]; hub: number }) {
  const n = Math.max(names.length, 1)
  const size = 220
  const c = size / 2
  const r = 78
  const pts = names.map((_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2
    return { x: c + Math.cos(a) * r, y: c + Math.sin(a) * r }
  })
  const center = mode === "hub" ? { x: c, y: c } : null
  const lines: [number, number, number, number][] = []
  if (mode === "hub") pts.forEach((p, i) => i !== hub && lines.push([c, c, p.x, p.y]))
  else pts.forEach((a, i) => pts.forEach((b, j) => j > i && lines.push([a.x, a.y, b.x, b.y])))

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto w-full max-w-[220px]" aria-hidden>
      {lines.map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeOpacity={0.25} strokeWidth={1.5} strokeDasharray="3 4">
          <animate attributeName="stroke-dashoffset" from="14" to="0" dur="1.2s" repeatCount="indefinite" />
        </line>
      ))}
      {pts.map((p, i) =>
        mode === "hub" && i === hub ? null : (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={13} className="fill-card stroke-foreground" strokeWidth={1.5} />
            <circle cx={p.x} cy={p.y} r={3.5} className="fill-foreground" />
          </g>
        ),
      )}
      {center && (
        <g>
          <circle cx={center.x} cy={center.y} r={24} className="fill-foreground" />
          <circle cx={center.x} cy={center.y} r={6} className="fill-background" />
        </g>
      )}
    </svg>
  )
}

export function RelayPanel({ cron }: { cron: string }) {
  const { projects } = useProjects()
  const [mode, setMode] = useState<Mode>("mesh")
  const [hubId, setHubId] = useState<string | null>(null)
  const hubIndex = Math.max(0, projects.findIndex((p) => p.id === hubId))
  const hub: SavedProject | undefined = projects[hubIndex]

  const blocks = useMemo(() => {
    const targets = projects.map((p) => ({ name: p.name, url: p.url, key: p.key }))
    try {
      if (mode === "hub") return hub ? [{ runIn: hub, sql: buildRelaySql(targets, { cron }) }] : []
      return [{ runIn: undefined, sql: buildRelaySql(targets, { cron }) }]
    } catch (e) {
      return [{ runIn: undefined, sql: `-- ${(e as Error).message}` }]
    }
  }, [projects, mode, hub, cron])

  if (projects.length === 0) {
    return (
      <div className="hatch grid min-h-64 place-items-center rounded-[22px] p-8 text-center">
        <div>
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-card">
            <KeyRound className="size-5" />
          </span>
          <p className="mt-4 font-heading font-semibold">Add your projects first</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            The relay needs each project's URL and public key. Add them once on the Ping page. They stay in this browser, and the SQL
            is built right here.
          </p>
          <Button asChild className="mt-5" size="sm">
            <Link to="/ping">Add projects</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-center gap-6 rounded-[22px] bg-secondary p-5 sm:grid-cols-[1fr_220px]">
        <div className="flex flex-col gap-4">
          <div className="grid w-full max-w-sm grid-cols-2 gap-1 rounded-full bg-background/60 p-1">
            {(["mesh", "hub"] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={cn(
                  "rounded-full py-1.5 text-xs font-semibold transition-colors",
                  mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m === "mesh" ? "Mesh (recommended)" : "One hub"}
              </button>
            ))}
          </div>
          {mode === "mesh" ? (
            <p className="text-sm text-muted-foreground">
              <b className="text-foreground">Every project wakes every project.</b> Run the same SQL in each one. While any single project
              is awake, it keeps all the others awake. No single point of failure.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              <b className="text-foreground">One core pings the rest.</b> Its daily cron wakes every project, itself included, and any
              ping that reaches the hub (Actions, CLI, MCP) cascades to all of them. Simple, but if the hub goes down, everything waits.
            </p>
          )}
          {mode === "hub" && (
            <div className="max-w-sm">
              <Label htmlFor="hub">Hub project</Label>
              <select
                id="hub"
                value={hub?.id}
                onChange={(e) => setHubId(e.target.value)}
                className="h-10 w-full rounded-[14px] border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <Diagram mode={mode} names={projects.map((p) => p.name)} hub={hubIndex} />
      </div>

      {blocks.map((b, i) => (
        <div key={b.runIn?.id ?? i} className="flex flex-col gap-2">
          {mode === "mesh" && (
            <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
              <Database className="size-4" /> Run this same SQL in each of:
              {projects.map((p) => (
                <span key={p.id} className="rounded-full bg-secondary px-2.5 py-0.5">
                  {p.name}
                </span>
              ))}
            </p>
          )}
          {b.runIn && (
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Database className="size-4" /> Run in <span className="rounded-full bg-secondary px-2.5 py-0.5">{b.runIn.name}</span>
              <span className="truncate font-mono text-xs font-normal text-muted-foreground">{b.runIn.url.replace(/^https?:\/\//, "")}</span>
            </p>
          )}
          <CodeBlock code={b.sql} title="Relay SQL" filename={`keep-alive-relay-${(b.runIn?.name || mode).replace(/[^\w-]/g, "_")}.sql`} maxHeight="20rem" />
        </div>
      ))}

      <p className="rounded-[14px] bg-secondary px-4 py-3 text-sm text-muted-foreground">
        Each block already includes the base setup, so this is the only SQL you need. The public keys are stored in{" "}
        <code className="font-mono text-xs text-foreground">keep_alive_targets</code>, a locked table the API can't read. For an extra
        safety net, keep the GitHub Actions workflow pointed at one of the projects too.
      </p>
    </div>
  )
}
