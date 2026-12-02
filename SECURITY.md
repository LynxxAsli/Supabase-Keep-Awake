# Security Policy

## Supported versions

Only the latest release and the `main` branch get fixes.

## Reporting a vulnerability

**Please don't open a public issue.** Use GitHub's private reporting instead:

1. Go to the repository's **Security** tab.
2. Click **Report a vulnerability**.
3. Describe the problem and how to reproduce it.

Only the maintainer can see the report. You can expect a first reply within a week. Once it's fixed, you'll be
credited in the release notes if you'd like.

**Never include real secrets** (`service_role` / `sb_secret_…` keys, database passwords, access tokens) in a
report. Use placeholders.

## What's in scope

- The setup and relay SQL (`shared/keepalive.js`, `supabase/keep-alive.sql`): anything that exposes table data,
  lets callers grow the table beyond the throttle, or grants more than `EXECUTE` on the two functions
- The CLI and MCP server: anything that leaks keys or accepts secret keys
- The website: anything that sends keys anywhere other than the user's own Supabase project

## Design notes

- `keep_alive` and `keep_alive_targets` have Row Level Security on and no policies, so the API can't read or write them.
- Only public keys (`anon`, `sb_publishable_…`) are used. The website, CLI and MCP server refuse secret keys.
- The website is static; keys stay in the browser's `localStorage`.
