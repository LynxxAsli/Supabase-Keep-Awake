# Contributing to Sending Little Data

Thanks for helping! This project exists so students and hobby builders can keep their free Supabase projects
awake, so small, clear improvements are very welcome.

## Good first contributions

- A new way to send the ping (another CI, a scheduler, an editor extension)
- Docs fixes, clearer wording, translations
- Bug reports with steps to reproduce

## Before you start

- For anything bigger than a small fix, **open an issue first** so we can agree on the approach.
- Be kind. This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).
- Never paste a `service_role` / `sb_secret_…` key, a database password or an access token into an issue or PR.

## Local setup

Node 18+ (22 recommended).

```bash
git clone https://github.com/LynxxAsli/Supabase-Keep-Awake.git
cd Supabase-Keep-Awake
npm install
npm run dev          # http://localhost:5173
```

## Where things live

| Path | What it is |
| --- | --- |
| `shared/keepalive.js` | **Single source of truth**: setup SQL, relay SQL, workflow YAML, AI prompt, ping. Change behaviour here. |
| `src/` | The website (Vite, React, TypeScript, shadcn/ui, Tailwind v4) |
| `scripts/ping.mjs` | CLI, no dependencies |
| `mcp/server.mjs` | MCP server over stdio, no dependencies |
| `supabase/keep-alive.sql` | Generated: `node scripts/ping.mjs --sql > supabase/keep-alive.sql` |
| `scripts/tutorial/` | Records the README screenshots and tutorial video |

## Before opening a pull request

```bash
npm run build                     # type-checks and builds; CI runs the same
node scripts/ping.mjs --sql > supabase/keep-alive.sql   # if you changed the SQL
```

- Keep the CLI and MCP server **dependency-free**.
- If you change the SQL, keep it safe to run twice (idempotent) and keep the table locked (RLS, no policies).
- If you change the UI, run `npm run media` (needs Chrome + ffmpeg) so the screenshots stay current, or say in
  the PR that they need updating.
- One topic per PR, with a short description of what and why.

## Commit messages

Short and in the imperative: `Add Bitbucket Pipelines example`, `Fix status for sb_publishable keys`.

By contributing, you agree that your contribution is licensed under the [MIT License](LICENSE).
