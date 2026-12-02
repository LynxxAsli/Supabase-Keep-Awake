import type { CSSProperties } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, BookOpen, Bot, Database, Network, Plug, Send, ShieldCheck, Terminal, Workflow } from "lucide-react"

import { GithubIcon } from "@/components/github-icon"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { REPO_URL } from "@/lib/site"

const i = (n: number) => ({ "--i": n }) as CSSProperties

/** The hero picture: two weeks of daily pings, and a "." travelling from GitHub Actions into the database. */
function HeartbeatCard() {
  const days = ["M", "T", "W", "T", "F", "S", "S", "M", "T", "W", "T", "F", "S", "S"]
  const heights = [62, 48, 70, 55, 66, 44, 58, 72, 50, 64, 46, 68, 60, 76]
  return (
    <div className="panel p-3 sm:p-4">
      <div className="soft-card p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-secondary">
            <Database className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-heading text-sm font-semibold">my-thesis-app</p>
            <p className="truncate font-mono text-xs text-muted-foreground">abcdefgh.supabase.co</p>
          </div>
          <Badge variant="ok" className="ml-auto">
            <span className="beat size-1.5 rounded-full bg-current" /> Awake
          </Badge>
        </div>

        <div className="mt-6 flex h-28 items-end gap-1.5">
          {heights.map((h, n) => (
            <div key={n} className="flex flex-1 flex-col items-center gap-1.5">
              <div className="hatch relative flex h-24 w-full items-end overflow-hidden rounded-full">
                <div className="grow w-full rounded-full bg-foreground" style={{ height: `${h}%`, ...i(n) }} />
              </div>
              <span className="text-[10px] font-semibold text-muted-foreground">{days[n]}</span>
            </div>
          ))}
        </div>

        <div className="mt-6 flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 font-semibold">
            <GithubIcon className="size-3.5" /> Actions
          </span>
          <span className="relative h-px flex-1 bg-border">
            <span className="travel text-foreground" />
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 font-semibold">
            <Database className="size-3.5" /> keep_alive
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-3">
        {[
          ["1 row", "a day"],
          ["$0", "forever"],
          ["3 min", "to set up"],
        ].map(([big, small], n) => (
          <div key={n} className="rounded-[18px] bg-card/60 px-4 py-3">
            <p className="font-heading text-lg font-semibold">{big}</p>
            <p className="text-xs text-muted-foreground">{small}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

const WAYS = [
  {
    icon: Workflow,
    title: "GitHub Actions",
    tag: "Recommended",
    text: "A free scheduled workflow sends a ping every day. Set it once, then forget it.",
    to: "/setup",
    cta: "Generate workflow",
  },
  {
    icon: Network,
    title: "Domino relay",
    tag: "No GitHub",
    text: "Your projects wake each other from inside Supabase with pg_cron. One ping cascades to all of them.",
    to: "/setup?tab=relay",
    cta: "Build the relay",
  },
  {
    icon: Send,
    title: "One button",
    text: "Paste your project URL and public key, press Send. Your keys stay in your browser.",
    to: "/ping",
    cta: "Ping now",
  },
  {
    icon: Bot,
    title: "AI prompt",
    text: "Copy one prompt into Claude, ChatGPT, Cursor or Copilot and let it wire everything up.",
    to: "/setup?tab=prompt",
    cta: "Get the prompt",
  },
  {
    icon: Plug,
    title: "MCP server",
    text: "Add it to Claude Code, Cursor or Claude Desktop. Your assistant can then set up, ping and check status.",
    to: "/setup?tab=mcp",
    cta: "Install MCP",
  },
  {
    icon: Terminal,
    title: "CLI script",
    text: "One Node file with no dependencies. Run it from cron, a Raspberry Pi or any CI.",
    to: "/setup?tab=cli",
    cta: "See the command",
  },
]

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-20 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
        <div className="rise">
          <p className="eyebrow" style={i(0)}>
            For students and hobby projects
          </p>
          <h1 className="mt-4 text-[2.6rem] leading-[1.02] font-semibold sm:text-6xl" style={i(1)}>
            Keep your free Supabase awake.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground" style={i(2)}>
            Supabase pauses free projects that sit idle. Sending Little Data sends one tiny row, a single “.”, to each of your
            databases every day, so your demo, thesis or side project is up when someone opens it.
          </p>
          <div className="mt-8 flex flex-wrap gap-3" style={i(3)}>
            <Button asChild size="lg">
              <Link to="/setup">
                Set it up in 3 minutes <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/guide">
                <BookOpen /> Show me how
              </Link>
            </Button>
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground" style={i(4)}>
            <ShieldCheck className="size-4" /> Open source · no sign-up · nothing stored on our side
          </p>
        </div>
        <div className="rise">
          <div style={i(2)}>
            <HeartbeatCard />
          </div>
        </div>
      </section>

      {/* Ways */}
      <section className="mx-auto max-w-6xl px-5 py-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Six ways to send it</p>
            <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Pick whatever fits how you work.</h2>
          </div>
          <p className="max-w-sm text-muted-foreground">
            Every way calls the same small database function, so you can mix them: Actions every day, a button press when you're worried.
          </p>
        </div>
        <div className="panel grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3">
          {WAYS.map((w) => (
            <Link key={w.title} to={w.to} className="soft-card group flex flex-col p-6 transition-transform duration-300 hover:-translate-y-0.5">
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-full bg-secondary transition-colors group-hover:bg-foreground group-hover:text-background">
                  <w.icon className="size-[18px]" />
                </span>
                {w.tag && <Badge>{w.tag}</Badge>}
              </div>
              <h3 className="mt-5 text-lg font-semibold">{w.title}</h3>
              <p className="mt-1.5 flex-1 text-sm text-muted-foreground">{w.text}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold">
                {w.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="hatch group flex flex-col gap-4 rounded-[22px] p-6 sm:col-span-2 sm:flex-row sm:items-center lg:col-span-3">
            <span className="grid size-11 place-items-center rounded-full bg-card">
              <GithubIcon className="size-[18px]" />
            </span>
            <div className="flex-1">
              <h3 className="text-lg font-semibold">Or fork the repo</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">Add one secret listing your projects and the included workflow does the rest.</p>
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                Open on GitHub <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </a>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-5 py-12">
        <p className="eyebrow">How it works</p>
        <h2 className="mt-2 max-w-xl text-3xl font-semibold sm:text-4xl">Three steps, then you never think about it again.</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            [
              "Run one SQL snippet",
              "It makes a tiny keep_alive table that is locked to everyone, plus a ping function that keeps only 30 days of rows.",
            ],
            [
              "Schedule the ping",
              "Paste the generated workflow into any GitHub repo and add two secrets per project. GitHub runs it for free every day.",
            ],
            [
              "Check it now and then",
              "Open Ping now to see when each project was last pinged, by Actions, the CLI, MCP or you.",
            ],
          ].map(([title, text], n) => (
            <li key={title} className="relative border-t pt-6">
              <span className="font-heading text-5xl font-semibold text-foreground/12">0{n + 1}</span>
              <h3 className="mt-3 text-lg font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* CTA band */}
      <section className="mx-auto max-w-6xl px-5 py-12">
        <div className="relative overflow-hidden rounded-[30px] bg-foreground px-8 py-12 text-background sm:px-12">
          <div className="absolute -top-24 -right-24 size-72 rounded-full border border-background/10" aria-hidden />
          <div className="absolute -top-8 -right-8 size-40 rounded-full border border-background/15" aria-hidden />
          <h2 className="max-w-lg text-3xl font-semibold sm:text-4xl">No more “project paused” right before your demo.</h2>
          <p className="mt-3 max-w-md text-background/70">It's free, it's open source, and setting it up takes less time than restoring a paused project.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" variant="secondary" className="bg-background text-foreground hover:bg-background/90">
              <Link to="/setup">
                Start setup <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="text-background hover:bg-background/10">
              <Link to="/docs">Read the docs</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  )
}
