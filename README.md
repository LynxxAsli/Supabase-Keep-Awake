<div align="center">

# Sending Little Data

### Keep your free Supabase projects awake.

One tiny row, a single `.`, sent to each of your databases every day, so your thesis demo, portfolio piece
or hackathon project is still up when someone finally opens it.

**Free · open source · no sign-up · no server of ours**

[![License: MIT](https://img.shields.io/github/license/LynxxAsli/Supabase-Keep-Awake?color=blue)](LICENSE)
[![CI](https://github.com/LynxxAsli/Supabase-Keep-Awake/actions/workflows/ci.yml/badge.svg)](https://github.com/LynxxAsli/Supabase-Keep-Awake/actions/workflows/ci.yml)
[![Website](https://img.shields.io/website?url=https%3A%2F%2Fsupabasekeepawake.vercel.app&label=website)](https://supabasekeepawake.vercel.app)
[![GitHub stars](https://img.shields.io/github/stars/LynxxAsli/Supabase-Keep-Awake?style=social)](https://github.com/LynxxAsli/Supabase-Keep-Awake/stargazers)

[**🌐 Open the website**](https://supabasekeepawake.vercel.app) · [**▶ Watch the tutorial**](docs/media/tutorial.mp4) · [Guide](#-quick-start) · [Domino relay](#-the-domino-relay-fully-automatic) · [Claude & MCP](#-let-claude-do-it) · [FAQ](#-faq)

<a href="docs/media/tutorial.mp4"><img src="docs/media/tutorial-preview.gif" alt="Importing three Supabase projects and pinging them all" width="820" /></a>

<sub>Click the preview for the full narrated tutorial, with captions.</sub>

</div>

---

## 🤔 Why?

On the Supabase **Free plan**, a project with no activity for a while (about a week at the time of writing; check
Supabase's pricing page for the current rule) gets **paused**. Your app breaks until you press *Restore* in
the dashboard, usually right before a demo or right after you sent the link to a recruiter.

One small request a day stops that. This project gives you **six ways** to send it, from fully automatic to one button.

<img src="docs/screenshots/home.png" alt="Sending Little Data home page" width="100%" />

## 🧭 Six ways to send it

| | Way | Automatic? | Best for |
| --- | --- | :---: | --- |
| 🔗 | **Domino relay**: your projects wake each other from inside Supabase (`pg_cron` + `pg_net`) | ✅ | **Many projects**, no GitHub at all |
| ⚙️ | **GitHub Actions**: a scheduled workflow, generated for your projects | ✅ | Any repo you already have |
| 🍴 | **Fork this repo**: the included workflow plus one secret | ✅ | Zero-code setup |
| 🤖 | **Claude / AI prompt / MCP server**: your assistant sets it up and pings on request | 🤖 | People who live in Claude Code or Cursor |
| ⌨️ | **CLI**: `node scripts/ping.mjs`, for cron, a Raspberry Pi or any CI | ✅ | Self-hosters |
| 👆 | **One button**: the website's *Ping now* page | ✋ | Quick checks |

Every way calls the same small database function, so you can mix them.

## 🚀 Quick start

The website has a **Guide** page with three step-by-step paths and tick boxes: *I have many projects*,
*Let Claude do it* and *One project, by hand*. The short version:

### I have many projects (recommended)

1. **Ping now → Import many.** Paste your projects, one per line: `name, url, public key`. Keys stay in your browser.
2. **Set up → 2b · Domino relay → Mesh → Copy.**
3. In **each** project: Supabase dashboard → **SQL Editor → New query → paste → Run**. That's the only step per project.
4. Done. Every day each project pings the others; while one is awake, they all stay awake.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/ping.png" alt="Ping now page: projects with their last ping and status" /></td>
    <td width="50%"><img src="docs/screenshots/relay.png" alt="Domino relay setup in Mesh mode" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Ping now</b>: last ping from any source; “At risk” after 5 quiet days</sub></td>
    <td align="center"><sub><b>Domino relay</b>: one SQL script for every project</sub></td>
  </tr>
</table>

### One project, with GitHub Actions

1. Run [`supabase/keep-alive.sql`](supabase/keep-alive.sql) in the project's SQL Editor.
2. On **Set up → 2 · GitHub Actions**, copy the workflow into `.github/workflows/keep-supabase-awake.yml`.
3. Add the two repository secrets it shows you (project URL and **public** key).
4. **Actions → Keep Supabase awake → Run workflow** to test. Then it repeats every day.

<img src="docs/screenshots/workflow.png" alt="GitHub Actions setup with generated secret names" width="100%" />

### Or fork this repo

Fork it, then add **one** repository secret named `KEEPALIVE_TARGETS`. *Ping now → Copy as KEEPALIVE_TARGETS*
builds it for you:

```json
[
  { "name": "thesis-app", "url": "https://abcd.supabase.co", "key": "eyJhbGci...anon" },
  { "name": "portfolio",  "url": "https://wxyz.supabase.co", "key": "sb_publishable_..." }
]
```

[`.github/workflows/keep-alive.yml`](.github/workflows/keep-alive.yml) pings them every day. On the 1st and 15th of each
month it also commits a one-line heartbeat file, so GitHub doesn't switch the schedule off after 60 quiet days.
(Each project still needs the SQL from step 1.)

## 🔗 The Domino relay (fully automatic)

```
        GitHub Actions / CLI / MCP / button   (optional)
                         │
                         ▼
   ┌──────────┐  relay  ┌──────────┐  relay  ┌──────────┐
   │ thesis   │◀───────▶│ portfolio│◀───────▶│ hackathon│     every project pings every project, daily
   └──────────┘         └──────────┘         └──────────┘     (pg_cron + pg_net, inside Supabase)
        ▲                                         │
        └──────────────────── relay ──────────────┘
```

The relay SQL adds to each project:

- **`keep_alive_targets`**: the projects to wake (public keys only, in a locked table).
- **A daily `pg_cron` job** that calls `keep_alive_relay()`, which sends each target a ping with `pg_net`.
- **A cascade trigger**: any ping that reaches the project (Actions, CLI, MCP, the button) fans out to every target straight away.
- **A loop guard**: relayed pings are tagged `relay` and never relay again, and a cascade happens at most once a minute.

**Mesh** (every project pings every project) means one awake project is enough to wake all the others.
**Hub** mode (one core pings the rest) is simpler, but everything depends on the hub. For a belt-and-braces setup,
also point GitHub Actions at one project.

Check it in the SQL Editor:

```sql
select * from cron.job_run_details order by start_time desc limit 5;                 -- did the job run?
select status_code, content from net._http_response order by id desc limit 5;     -- did the pings succeed?
```

## 🤖 Let Claude do it

<img src="docs/screenshots/claude.png" alt="Guide: Let Claude do it" width="100%" />

**No install.** On the website, open **Guide → Let Claude do it** (or **Set up → AI prompt**) and copy the prompt.
It already lists your projects. Paste it into **Claude Code**, **claude.ai**, Cursor or Copilot. Claude adds the
SQL (as a migration if your repo has `supabase/migrations`), writes the workflow, and tells you which secrets to add.

**MCP server.** Install it once and just ask:

```bash
git clone https://github.com/LynxxAsli/Supabase-Keep-Awake.git
claude mcp add sending-little-data -- node /absolute/path/to/Supabase-Keep-Awake/mcp/server.mjs
```

Claude Desktop, Cursor, Windsurf or VS Code: add this to the client's MCP config. The `env` is optional: with it,
your keys never appear in the chat.

```json
{
  "mcpServers": {
    "sending-little-data": {
      "command": "node",
      "args": ["/absolute/path/to/Supabase-Keep-Awake/mcp/server.mjs"],
      "env": { "KEEPALIVE_TARGETS": "[{\"name\":\"my-app\",\"url\":\"https://xxxx.supabase.co\",\"key\":\"<anon key>\"}]" }
    }
  }
}
```

Then try:

> *“Set up Supabase keep-alive for this repo using sending-little-data.”*
> *“Make a mesh domino relay SQL for all my projects in KEEPALIVE_TARGETS.”*
> *“Ping all my Supabase projects now.”*
> *“When was each of my Supabase projects last active?”*

| Tool | What it does |
| --- | --- |
| `keepalive_setup_prompt` | Full setup steps for your projects |
| `keepalive_setup_sql` | The base SQL |
| `keepalive_relay_sql` | Domino relay SQL (hub or mesh) |
| `keepalive_github_workflow` | The workflow YAML |
| `keepalive_ping` | Send a `.` now |
| `keepalive_status` | Last ping, from any source |
| `keepalive_ping_all` | Ping everything in `KEEPALIVE_TARGETS` |

## ⌨️ CLI

No `npm install` needed, Node 18+. Exits with code 1 if any project fails, so CI turns red and emails you.

```bash
SUPABASE_URL="https://xxxx.supabase.co" SUPABASE_KEY="<anon key>" node scripts/ping.mjs
KEEPALIVE_TARGETS='[{"name":"app","url":"https://xxxx.supabase.co","key":"<anon key>"}]' node scripts/ping.mjs
node scripts/ping.mjs --status   # last ping, without sending one
node scripts/ping.mjs --sql      # print the setup SQL
```

## 🔒 Is it safe?

- **Locked table.** `keep_alive` has Row Level Security on and **no policies**: the API can neither read nor write it directly.
- **Nothing else exposed.** Only `EXECUTE` on `keep_alive_ping()` and `keep_alive_status()` is granted. Your other tables and policies are untouched.
- **Public key only.** Use the `anon` JWT or an `sb_publishable_…` key, the same one your frontend already ships. The website, CLI and MCP server **refuse** `service_role` and `sb_secret_…` keys.
- **Can't be spammed into a big table.** At most one row per minute is stored, and rows older than 30 days are deleted on every ping.
- **No middleman.** The website is static. *Ping now* talks from your browser straight to your project, and keys stay in `localStorage`.

## ❓ FAQ

<details>
<summary><b>Which key do I use, and where is it?</b></summary>

Project Settings → **API Keys**: the `anon` key (starts with `eyJ`) or a `sb_publishable_…` key. The project URL is under **Data API**.
</details>

<details>
<summary><b>It says “The keep-alive functions aren't installed”.</b></summary>

Run the setup SQL in **that** project. It's easy to paste it into the wrong one.
</details>

<details>
<summary><b>My project is already paused.</b></summary>

Restore it in the Supabase dashboard first (nothing can reach a paused database), then ping.
</details>

<details>
<summary><b>GitHub stopped running my workflow.</b></summary>

GitHub turns off scheduled workflows after 60 days without repo activity. Press **Enable workflow** in the Actions tab, use the forkable workflow (it commits a heartbeat), or switch to the Domino relay, which doesn't need GitHub.
</details>

<details>
<summary><b>How do I remove it?</b></summary>

```sql
select cron.unschedule('keep-alive-relay');          -- only if you used the relay
drop trigger if exists keep_alive_cascade on public.keep_alive;
drop function if exists public.keep_alive_cascade(), public.keep_alive_relay();
drop table if exists public.keep_alive_targets;
drop function if exists public.keep_alive_ping(text, text);
drop function if exists public.keep_alive_status();
drop table if exists public.keep_alive;
```
</details>

## 🛠 Run the website yourself

Vite · React · TypeScript · React Router · shadcn/ui · Tailwind CSS v4 · supabase-js

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/ (Vercel, Netlify, Cloudflare Pages, GitHub Pages)
npm run media      # re-record docs/screenshots and the tutorial video (needs Chrome + ffmpeg; voice on Windows)
```

```
shared/keepalive.js       one source of truth: SQL, relay SQL, workflow, AI prompt, ping (used by everything below)
src/                      the website: home, guide, set up, ping now, docs
scripts/ping.mjs          CLI, no dependencies
mcp/server.mjs            MCP server over stdio, no dependencies
scripts/tutorial/         records the README screenshots and the narrated tutorial
supabase/keep-alive.sql   the base SQL  (regenerate: node scripts/ping.mjs --sql > supabase/keep-alive.sql)
.github/workflows/        the fork-and-go workflow
```

<table>
  <tr>
    <td width="70%"><img src="docs/screenshots/home-dark.png" alt="Dark mode" /></td>
    <td width="30%"><img src="docs/screenshots/mobile.png" alt="Mobile" /></td>
  </tr>
</table>

## 🤝 Contributing

Issues and pull requests are welcome, especially new ways to send the ping, translations, and docs fixes.
Read [CONTRIBUTING.md](CONTRIBUTING.md) first, and please follow the [Code of Conduct](CODE_OF_CONDUCT.md).
Found a security problem? See [SECURITY.md](SECURITY.md) instead of opening a public issue.
Release notes are in [CHANGELOG.md](CHANGELOG.md).

If this saved your demo, a ⭐ on the repo helps other students find it.

## 👤 Author

**John Astley Acer** · [@LynxxAsli](https://github.com/LynxxAsli)

Created and maintained by John Astley Acer.

## ⚖️ Fair use

This keeps *your own* small projects reachable. Please don't use it to keep large numbers of idle projects alive;
that costs Supabase real resources, and it's why the limits exist. Not affiliated with Supabase.

[MIT](LICENSE) © 2026 John Astley Acer
