# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2026-12-02

First public release.

### Added

- Setup SQL: a locked `keep_alive` table, `keep_alive_ping()` (one row a minute at most, 30-day cleanup) and
  `keep_alive_status()`
- **Domino relay**: projects wake each other from inside Supabase with `pg_cron` + `pg_net`, in mesh or hub mode,
  with a cascade trigger and a loop guard
- GitHub Actions workflow generator, plus a fork-and-go workflow with a heartbeat commit against the 60-day disable
- AI setup prompt for Claude, Cursor and Copilot
- MCP server (stdio, no dependencies) with setup, relay, ping and status tools
- CLI (`scripts/ping.mjs`, no dependencies) for any cron or CI
- Website: Home, Guide (three step-by-step tracks), Set up, Ping now (many projects, import, status) and Docs,
  with light and dark themes
- README screenshots and a narrated tutorial video

[Unreleased]: https://github.com/LynxxAsli/Supabase-Keep-Awake/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/LynxxAsli/Supabase-Keep-Awake/releases/tag/v1.0.0
