import type { CSSProperties, ReactNode } from "react"
import { Link } from "react-router-dom"

import { CodeBlock } from "@/components/code-block"
import { RPC_PING, RPC_STATUS, TABLE } from "@shared/keepalive.js"

const SECTIONS = [
  { id: "why", title: "Why projects pause" },
  { id: "how", title: "What gets sent" },
  { id: "relay", title: "Domino relay" },
  { id: "safety", title: "Is it safe?" },
  { id: "keys", title: "Which key do I use?" },
  { id: "github", title: "The GitHub 60-day rule" },
  { id: "trouble", title: "Troubleshooting" },
  { id: "remove", title: "Removing it" },
  { id: "contribute", title: "Self-host & contribute" },
]

function Doc({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t py-8 first:border-t-0 first:pt-0">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <div className="mt-3 flex flex-col gap-3 text-muted-foreground [&_b]:text-foreground [&_:not(pre)>code]:rounded-md [&_:not(pre)>code]:bg-secondary [&_:not(pre)>code]:px-1.5 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.75rem] [&_:not(pre)>code]:text-foreground [&_li]:ml-5 [&_ul]:list-disc [&_ul]:space-y-1.5">
        {children}
      </div>
    </section>
  )
}

export default function DocsPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-8">
      <div className="rise mb-10">
        <p className="eyebrow" style={{ "--i": 0 } as CSSProperties}>
          Docs
        </p>
        <h1 className="mt-2 text-4xl font-semibold sm:text-5xl" style={{ "--i": 1 } as CSSProperties}>
          Everything, briefly.
        </h1>
      </div>

      <div className="grid items-start gap-10 lg:grid-cols-[220px_1fr]">
        <nav className="hidden flex-col gap-0.5 lg:sticky lg:top-24 lg:flex" aria-label="On this page">
          {SECTIONS.map((s) => (
            <Link key={s.id} to={`#${s.id}`} className="rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground">
              {s.title}
            </Link>
          ))}
        </nav>

        <article className="soft-card max-w-3xl p-6 sm:p-10">
          <Doc id="why" title="Why projects pause">
            <p>
              On the Supabase <b>Free plan</b>, a project with no activity for a while (about a week at the time of writing; check
              Supabase's pricing page for the current rule) is <b>paused</b>. Your app then fails until you press <b>Restore</b>{" "}
              in the dashboard, which takes a few minutes, and a project left paused for a long time may no longer be restorable.
            </p>
            <p>
              For a thesis demo, a portfolio piece or a hackathon project, that usually happens just as someone finally opens it. One
              tiny request a day stops it.
            </p>
          </Doc>

          <Doc id="how" title="What gets sent">
            <p>
              Each ping is one <code>POST</code> to <code>/rest/v1/rpc/{RPC_PING}</code>. The function inserts one row into{" "}
              <code>public.{TABLE}</code>: a <code>source</code> (github-actions, cli, website, mcp) and a <code>note</code>, which defaults to{" "}
              <code>.</code>. That's the “little data”.
            </p>
            <ul>
              <li>At most one row per minute is stored; extra calls in the same minute still count as activity.</li>
              <li>Rows older than 30 days are deleted on every ping, so the table never holds more than a few dozen rows.</li>
              <li>
                <code>{RPC_STATUS}()</code> returns only the last ping time, its source and the 30-day count. That powers the Ping page.
              </li>
            </ul>
          </Doc>

          <Doc id="relay" title="Domino relay (fully automatic)">
            <p>
              The relay keeps projects awake <b>from inside Supabase</b>, so you don't need GitHub at all. It uses <code>pg_cron</code> (schedules)
              and <code>pg_net</code> (HTTP from SQL), both on the free plan.
            </p>
            <ul>
              <li>
                <code>keep_alive_targets</code> lists the projects to wake. Every day, <code>keep_alive_relay()</code> sends each one a ping.
              </li>
              <li>
                <b>Domino:</b> any ping that reaches a relay project (Actions, CLI, MCP, the button) fans out to every target right away.
              </li>
              <li>
                <b>No loops:</b> relayed pings are tagged <code>relay</code> and never relay again. Fan-out happens at most once a minute.
              </li>
              <li>
                <b>Mesh</b> (every project pings every project) is the safest choice: one awake project is enough to wake the rest.
                <b> Hub</b> is simpler, but everything depends on the hub.
              </li>
            </ul>
            <p>
              Check it in the SQL Editor with <code>select * from cron.job_run_details order by start_time desc limit 5;</code> and{" "}
              <code>select status_code, content from net._http_response order by id desc limit 5;</code>.
            </p>
          </Doc>

          <Doc id="safety" title="Is it safe?">
            <ul>
              <li>
                <b>No server of ours.</b> This site is static. The Ping page talks from your browser straight to your project, and keys
                stay in your browser's localStorage.
              </li>
              <li>
                <b>Locked table.</b> Row Level Security is on and there are no policies, so nobody can read or change{" "}
                <code>{TABLE}</code> through the API. Only the two <code>security definer</code> functions touch it.
              </li>
              <li>
                <b>Nothing else is exposed.</b> The SQL grants <code>EXECUTE</code> on those two functions and nothing more. Your other tables
                and policies stay as they are.
              </li>
              <li>
                <b>Spam-proof.</b> Someone holding your public key could call the ping function, but at most one row a minute is stored and old
                rows are pruned, so the table stays tiny.
              </li>
            </ul>
          </Doc>

          <Doc id="keys" title="Which key do I use?">
            <p>
              The <b>public</b> one, the same key your frontend already ships: the legacy <code>anon</code> key (a JWT starting with{" "}
              <code>eyJ</code>) or a new <code>sb_publishable_…</code> key. Find it under <b>Project Settings → API Keys</b>.
            </p>
            <p>
              Never use <code>service_role</code> or <code>sb_secret_…</code>. They bypass all security. The website, the CLI and the MCP
              server refuse them.
            </p>
          </Doc>

          <Doc id="github" title="The GitHub 60-day rule">
            <p>
              GitHub turns off <code>schedule</code> workflows in a public repo with no activity for 60 days, and emails you first. Three ways
              to deal with it:
            </p>
            <ul>
              <li>Put the workflow in a repo you push to anyway.</li>
              <li>
                Press <b>Enable workflow</b> in the Actions tab when the email arrives.
              </li>
              <li>
                Fork this repo and use its workflow. It commits a one-line <code>.github/heartbeat.txt</code> on the 1st and 15th of each
                month, which keeps the repo active.
              </li>
            </ul>
            <p>
              Also note: scheduled runs can be late by minutes or more when GitHub is busy. With a daily ping and a pause window of several
              days, that doesn't matter.
            </p>
          </Doc>

          <Doc id="trouble" title="Troubleshooting">
            <ul>
              <li>
                <b>“The keep-alive functions aren't installed”</b> (404): run the setup SQL in that project. Check you're in the right project.
              </li>
              <li>
                <b>401 / 403</b>: wrong key, or the key belongs to another project.
              </li>
              <li>
                <b>Network error</b>: the URL is wrong, or the project is already paused. Restore it in the dashboard, then ping.
              </li>
              <li>
                <b>Workflow says “Missing secrets”</b>: the secret names must match the workflow exactly (they're case-sensitive).
              </li>
            </ul>
          </Doc>

          <Doc id="remove" title="Removing it">
            <p>Delete the workflow file and run this in the SQL Editor:</p>
            <CodeBlock
              title="Uninstall"
              code={`drop function if exists public.${RPC_PING}(text, text);\ndrop function if exists public.${RPC_STATUS}();\ndrop table if exists public.${TABLE};`}
            />
          </Doc>

          <Doc id="contribute" title="Self-host & contribute">
            <p>
              The whole thing is a static Vite + React app. The SQL, the workflow and the prompt all come from one file,{" "}
              <code>shared/keepalive.js</code>, which the website, <code>scripts/ping.mjs</code> and <code>mcp/server.mjs</code> share.
            </p>
            <CodeBlock title="Run locally" code={`npm install\nnpm run dev      # the website\nnpm run ping     # the CLI\nnpm run mcp      # the MCP server (stdio)`} />
            <p>Deploys anywhere static files go: Vercel, Netlify, Cloudflare Pages, GitHub Pages. Pull requests are welcome.</p>
          </Doc>
        </article>
      </div>
    </div>
  )
}
