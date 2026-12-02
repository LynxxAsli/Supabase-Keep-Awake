import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { Link } from "react-router-dom"
import { Braces, Database, Eye, EyeOff, KeyRound, Loader2, Lock, Plus, RefreshCw, Send, Trash2, Upload, Zap } from "lucide-react"
import { toast } from "sonner"

import { copyText } from "@/components/code-block"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { health, timeAgo, useProjects, type SavedProject } from "@/lib/projects"
import { readStatus, sendPing } from "@/lib/supabase"
import { cn } from "@/lib/utils"
import { inspectKey, normalizeUrl, parseTargets, type RelayTarget } from "@shared/keepalive.js"

/** Paste many projects at once: one per line (name, url, key) or a KEEPALIVE_TARGETS JSON array. */
function ImportMany({ onImport }: { onImport: (targets: RelayTarget[]) => number }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const parsed = useMemo(() => parseTargets(text), [text])

  if (!open)
    return (
      <Button variant="secondary" className="w-full" onClick={() => setOpen(true)}>
        <Upload /> Import many
      </Button>
    )

  const submit = () => {
    const added = onImport(parsed.targets)
    const skipped = parsed.targets.length - added
    toast.success(`${added} project${added === 1 ? "" : "s"} imported${skipped ? ` (${skipped} already there)` : ""}`)
    setText("")
    setOpen(false)
  }

  return (
    <div className="soft-card rise flex flex-col gap-3 p-5">
      <div className="flex items-center gap-2">
        <span className="grid size-9 place-items-center rounded-full bg-secondary">
          <Upload className="size-4" />
        </span>
        <h2 className="font-heading font-semibold">Import many</h2>
      </div>
      <p className="text-xs text-muted-foreground">
        One per line: <code className="font-mono">name, url, key</code>. Or paste a KEEPALIVE_TARGETS JSON array.
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        spellCheck={false}
        aria-label="Projects to import"
        placeholder={"thesis-app, https://abcd.supabase.co, eyJhbGci...\nportfolio, https://efgh.supabase.co, sb_publishable_..."}
        className="w-full resize-y rounded-[14px] border border-input bg-card p-3 font-mono text-xs outline-none placeholder:text-muted-foreground/60 focus-visible:border-ring"
      />
      {text.trim() && (
        <div className="flex flex-col gap-1 text-xs font-semibold">
          <span className="text-ok">{parsed.targets.length} ready to import</span>
          {parsed.errors.map((e) => (
            <span key={e} className="text-bad">
              {e}
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Button className="flex-1" disabled={!parsed.targets.length} onClick={submit}>
          Import {parsed.targets.length || ""}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

function AddProject({ onAdd }: { onAdd: (p: { name: string; url: string; key: string }) => void }) {
  const [name, setName] = useState("")
  const [url, setUrl] = useState("")
  const [key, setKey] = useState("")
  const [show, setShow] = useState(false)

  const cleanUrl = normalizeUrl(url)
  const keyCheck = key ? inspectKey(key) : null
  const ready = !!cleanUrl && !!keyCheck?.ok

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!ready || !cleanUrl) return
    onAdd({ name: name.trim() || new URL(cleanUrl).hostname.split(".")[0], url: cleanUrl, key: key.trim() })
    setName("")
    setUrl("")
    setKey("")
  }

  return (
    <form onSubmit={submit} className="soft-card flex flex-col gap-4 p-5">
      <div className="flex items-center gap-2">
        <span className="grid size-9 place-items-center rounded-full bg-secondary">
          <Plus className="size-4" />
        </span>
        <h2 className="font-heading font-semibold">Add a project</h2>
      </div>
      <div>
        <Label htmlFor="p-name">Name (optional)</Label>
        <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="thesis-app" maxLength={40} />
      </div>
      <div>
        <Label htmlFor="p-url">Project URL or ref</Label>
        <Input
          id="p-url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://abcdefgh.supabase.co"
          aria-invalid={!!url && !cleanUrl}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <div>
        <Label htmlFor="p-key">Anon or publishable key</Label>
        <div className="relative">
          <Input
            id="p-key"
            type={show ? "text" : "password"}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="eyJhbGci… or sb_publishable_…"
            aria-invalid={!!keyCheck && !keyCheck.ok}
            autoComplete="off"
            spellCheck={false}
            className="pr-11 font-mono"
          />
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="absolute top-1.5 right-1.5"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide key" : "Show key"}
          >
            {show ? <EyeOff /> : <Eye />}
          </Button>
        </div>
        {keyCheck && <p className={cn("mt-1.5 text-xs font-semibold", keyCheck.ok ? "text-ok" : "text-bad")}>{keyCheck.message}</p>}
      </div>
      <Button type="submit" disabled={!ready}>
        <Plus /> Add project
      </Button>
      <p className="flex gap-2 text-xs text-muted-foreground">
        <Lock className="mt-0.5 size-3.5 shrink-0" />
        Saved only in this browser (localStorage). Requests go straight from your browser to your project, never to us.
      </p>
    </form>
  )
}

function ProjectCard({
  project,
  busy,
  onPing,
  onRefresh,
  onRemove,
  index,
}: {
  project: SavedProject
  busy: "ping" | "status" | null
  onPing: () => void
  onRefresh: () => void
  onRemove: () => void
  index: number
}) {
  const h = health(project.remoteLastPing ?? project.lastPingAt)
  return (
    <div className="soft-card flex flex-col gap-5 p-5" style={{ "--i": index } as CSSProperties}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary">
          <Database className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading font-semibold">{project.name}</p>
          <p className="truncate font-mono text-xs text-muted-foreground">{project.url.replace(/^https?:\/\//, "")}</p>
        </div>
        <Badge variant={h.tone}>
          {h.tone === "ok" && <span className="beat size-1.5 rounded-full bg-current" />}
          {h.label}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-[14px] bg-secondary px-3.5 py-2.5">
          <p className="text-[11px] font-semibold text-muted-foreground">Last ping</p>
          <p className="truncate text-sm font-semibold">{timeAgo(project.remoteLastPing ?? project.lastPingAt)}</p>
          <p className="truncate text-[11px] text-muted-foreground">{project.remoteLastSource ? `via ${project.remoteLastSource}` : " "}</p>
        </div>
        <div className="rounded-[14px] bg-secondary px-3.5 py-2.5">
          <p className="text-[11px] font-semibold text-muted-foreground">Pings, 30 days</p>
          <p className="text-sm font-semibold">{project.remotePings30d ?? "–"}</p>
          <p className="text-[11px] text-muted-foreground">from every source</p>
        </div>
      </div>

      {project.lastResult && !project.lastResult.ok && (
        <p className="rounded-[14px] bg-bad/10 px-3.5 py-2.5 text-xs font-semibold text-bad">{project.lastResult.message}</p>
      )}

      <div className="flex items-center gap-2">
        <Button className="flex-1" onClick={onPing} disabled={!!busy}>
          {busy === "ping" ? <Loader2 className="animate-spin" /> : <Send />} Send “.”
        </Button>
        <Button variant="secondary" size="icon" onClick={onRefresh} disabled={!!busy} aria-label={`Refresh status of ${project.name}`}>
          <RefreshCw className={cn(busy === "status" && "animate-spin")} />
        </Button>
        <Button variant="ghost" size="icon" onClick={onRemove} aria-label={`Remove ${project.name}`}>
          <Trash2 />
        </Button>
      </div>
    </div>
  )
}

export default function PingPage() {
  const { projects, add, update, remove, restore } = useProjects()
  const [busy, setBusy] = useState<Record<string, "ping" | "status" | null>>({})
  const setBusyFor = (id: string, v: "ping" | "status" | null) => setBusy((b) => ({ ...b, [id]: v }))

  const refresh = useCallback(
    async (p: SavedProject, quiet = false) => {
      setBusyFor(p.id, "status")
      const res = await readStatus(p.url, p.key)
      setBusyFor(p.id, null)
      if (res.ok) {
        update(p.id, {
          remoteLastPing: res.data.last_ping,
          remoteLastSource: res.data.last_source,
          remotePings30d: res.data.pings_30d,
          lastResult: undefined,
        })
      } else {
        update(p.id, { lastResult: { ok: false, message: res.error, at: new Date().toISOString() } })
        if (!quiet) toast.error(`${p.name}: ${res.error}`)
      }
    },
    [update],
  )

  const pingOne = useCallback(
    async (p: SavedProject) => {
      setBusyFor(p.id, "ping")
      const res = await sendPing(p.url, p.key)
      setBusyFor(p.id, null)
      const at = new Date().toISOString()
      if (res.ok) {
        update(p.id, { lastPingAt: at, lastResult: { ok: true, message: "Sent", at } })
        toast.success(res.data.stored === false ? `${p.name}: already pinged this minute, still counts` : `${p.name}: sent “.” in ${res.ms} ms`)
        refresh({ ...p }, true)
        return true
      }
      update(p.id, { lastResult: { ok: false, message: res.error, at } })
      toast.error(`${p.name}: ${res.error}`)
      return false
    },
    [update, refresh],
  )

  // Read the real status (including GitHub Actions pings) once when the page opens.
  const loaded = useRef(false)
  useEffect(() => {
    if (loaded.current) return
    loaded.current = true
    projects.forEach((p) => refresh(p, true))
  }, [projects, refresh])

  const [all, setAll] = useState(false)
  const pingAll = async () => {
    setAll(true)
    const results = await Promise.all(projects.map(pingOne))
    setAll(false)
    const ok = results.filter(Boolean).length
    toast(`${ok} of ${results.length} project${results.length === 1 ? "" : "s"} pinged`)
  }

  const onRemove = (p: SavedProject) => {
    const index = projects.findIndex((x) => x.id === p.id)
    remove(p.id)
    toast(`${p.name} removed`, { action: { label: "Undo", onClick: () => restore(p, index) } })
  }

  const atRisk = useMemo(() => projects.filter((p) => health(p.remoteLastPing ?? p.lastPingAt).tone === "bad").length, [projects])

  return (
    <div className="mx-auto max-w-6xl px-5 pt-8">
      <div className="rise mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow" style={{ "--i": 0 } as CSSProperties}>
            Ping now
          </p>
          <h1 className="mt-2 text-4xl font-semibold sm:text-5xl" style={{ "--i": 1 } as CSSProperties}>
            Send a little data.
          </h1>
          <p className="mt-3 max-w-xl text-muted-foreground" style={{ "--i": 2 } as CSSProperties}>
            One press writes a single “.” to the project's <code className="font-mono text-sm">keep_alive</code> table. Haven't run the
            SQL yet?{" "}
            <Link to="/setup" className="font-semibold text-foreground underline underline-offset-4">
              Do step 1 first
            </Link>
            .
          </p>
        </div>
        {projects.length > 0 && (
          <div style={{ "--i": 3 } as CSSProperties} className="flex items-center gap-3">
            {atRisk > 0 && <Badge variant="bad">{atRisk} at risk</Badge>}
            <Button
              size="lg"
              variant="outline"
              onClick={() =>
                copyText(
                  JSON.stringify(projects.map((p) => ({ name: p.name, url: p.url, key: p.key }))),
                  "Copied. Paste it as the KEEPALIVE_TARGETS secret or MCP env",
                )
              }
            >
              <Braces /> <span className="hidden sm:inline">Copy as</span> KEEPALIVE_TARGETS
            </Button>
            <Button size="lg" onClick={pingAll} disabled={all}>
              {all ? <Loader2 className="animate-spin" /> : <Zap />} Ping all ({projects.length})
            </Button>
          </div>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
        <div className="panel p-3 lg:sticky lg:top-20">
          <div className="flex flex-col gap-3">
            <AddProject
              onAdd={(p) => {
                const created = add(p)
                toast.success(`${created.name} added`)
                refresh(created, true)
              }}
            />
            <ImportMany
              onImport={(targets) => {
                const known = new Set(projects.map((p) => p.url))
                const fresh = targets.filter((t) => !known.has(t.url) && !!known.add(t.url))
                fresh.forEach((t) => refresh(add(t), true))
                return fresh.length
              }}
            />
          </div>
        </div>

        {projects.length === 0 ? (
          <div className="hatch grid min-h-80 place-items-center rounded-[28px] p-8 text-center">
            <div>
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-card">
                <KeyRound className="size-5" />
              </span>
              <p className="mt-4 font-heading text-lg font-semibold">No projects yet</p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
                Add one on the left. You'll find the URL and public key under Project Settings → Data API / API Keys.
              </p>
            </div>
          </div>
        ) : (
          <div className="panel rise grid gap-3 p-3 md:grid-cols-2">
            {projects.map((p, idx) => (
              <ProjectCard
                key={p.id}
                index={idx}
                project={p}
                busy={busy[p.id] ?? null}
                onPing={() => pingOne(p)}
                onRefresh={() => refresh(p)}
                onRemove={() => onRemove(p)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
