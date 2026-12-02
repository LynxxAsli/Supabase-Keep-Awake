#!/usr/bin/env node
// Records the README screenshots and the narrated tutorial video by driving the real site in Chrome.
//
//   npm run build && node scripts/tutorial/record.mjs            # screenshots + video
//   node scripts/tutorial/record.mjs screenshots                 # screenshots only
//   node scripts/tutorial/record.mjs video [--no-voice]          # video only (voice needs Windows' built-in TTS)
//
// Needs: Chrome or Edge (or CHROME_PATH), ffmpeg on PATH for the video. Writes to docs/screenshots and docs/media.
// The site's calls to Supabase are answered by a small in-page mock, so no real project or key is involved.
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import puppeteer from "puppeteer-core"
import { preview } from "vite"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const SHOTS = path.join(ROOT, "docs/screenshots")
const MEDIA = path.join(ROOT, "docs/media")
const PORT = 4319
const BASE = `http://localhost:${PORT}`
const mode = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "all"
const VOICE = !process.argv.includes("--no-voice") && process.platform === "win32"
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const PROJECTS = [
  { name: "thesis-app", url: "https://kqzthesis7hd2mxpa9lw.supabase.co", key: "sb_publishable_demo_thesis" },
  { name: "portfolio", url: "https://pfl0rt5wq8vnc3jxe2ka.supabase.co", key: "sb_publishable_demo_portfolio" },
  { name: "hackathon", url: "https://hck4thn9zr6ybq1mdu7s.supabase.co", key: "sb_publishable_demo_hackathon" },
]
const IMPORT_TEXT = PROJECTS.map((p) => `${p.name}, ${p.url}, ${p.key}`).join("\n")

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ]
  const found = candidates.find((p) => p && fs.existsSync(p))
  if (!found) throw new Error("Chrome not found. Set CHROME_PATH.")
  return found
}

// ------------------------------------------------------------------ injected into every page
// A mock Supabase (status per project, pings update it), a fake cursor, captions, chapter label, title cards, zoom.
function pageKit(seed) {
  const now = Date.now()
  const h = 3600_000
  const state = JSON.parse(localStorage.getItem("demo:mock") || "null") || {
    [seed[0]]: { last: now - 3 * h, source: "relay", count: 27 },
    [seed[1]]: { last: now - 26 * h, source: "github-actions", count: 24 },
    [seed[2]]: { last: now - 150 * h, source: "cli", count: 9 },
  }
  const save = () => localStorage.setItem("demo:mock", JSON.stringify(state))
  const realFetch = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url
    const m = url.match(/^(https:\/\/[^/]+\.supabase\.co)\/rest\/v1\/rpc\/(keep_alive_ping|keep_alive_status)/)
    if (!m) return realFetch(input, init)
    await new Promise((r) => setTimeout(r, 350 + Math.random() * 300))
    const s = (state[m[1]] ||= { last: null, source: null, count: 0 })
    let body
    if (m[2] === "keep_alive_ping") {
      Object.assign(s, { last: Date.now(), source: "website", count: s.count + 1 })
      save()
      body = { ok: true, stored: true, id: s.count, pinged_at: new Date().toISOString() }
    } else {
      body = { last_ping: s.last ? new Date(s.last).toISOString() : null, last_source: s.source, pings_30d: s.count }
    }
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } })
  }
  // Headless Chrome may refuse the clipboard; the demo only needs the "Copied" toast.
  try {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {} }, configurable: true })
  } catch {}

  const css = `
    #demo-cursor { position: fixed; left: 0; top: 0; z-index: 2147483646; pointer-events: none; width: 26px; height: 26px;
      transform: translate(-200px, -200px); transition: transform .75s cubic-bezier(.65,0,.35,1); filter: drop-shadow(0 3px 6px rgba(0,0,0,.35)); }
    #demo-ripple { position: fixed; z-index: 2147483645; pointer-events: none; width: 44px; height: 44px; margin: -22px 0 0 -22px;
      border-radius: 99px; background: rgba(17,17,17,.25); opacity: 0; }
    #demo-ripple.go { animation: demo-ripple .55s ease-out; }
    @keyframes demo-ripple { from { transform: scale(.3); opacity: 1; } to { transform: scale(1.4); opacity: 0; } }
    #demo-caption { position: fixed; left: 50%; bottom: 34px; z-index: 2147483644; transform: translate(-50%, 16px); opacity: 0;
      max-width: 880px; width: max-content; padding: 14px 26px; border-radius: 20px; background: rgba(14,14,14,.9); color: #fff;
      font: 600 19px/1.4 Manrope, system-ui, sans-serif; text-align: center; box-shadow: 0 18px 40px -12px rgba(0,0,0,.45);
      transition: opacity .4s ease, transform .5s cubic-bezier(.16,1,.3,1); backdrop-filter: blur(8px); }
    #demo-caption.on { opacity: 1; transform: translate(-50%, 0); }
    #demo-chapter { position: fixed; left: 24px; top: 84px; z-index: 2147483644; display: flex; align-items: center; gap: 10px;
      padding: 8px 16px 8px 8px; border-radius: 99px; background: #111; color: #fff; font: 700 14px Manrope, sans-serif;
      opacity: 0; transform: translateX(-12px); transition: opacity .4s ease, transform .5s cubic-bezier(.16,1,.3,1); }
    #demo-chapter.on { opacity: 1; transform: none; }
    #demo-chapter b { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 99px; background: #fff; color: #111; font-size: 13px; }
    #demo-card { position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center; background: #0f0f0f; color: #f1f1ee;
      opacity: 0; pointer-events: none; transition: opacity .6s ease; text-align: center; }
    #demo-card.on { opacity: 1; }
    #demo-card h1 { font: 600 64px/1.05 Sora, sans-serif; letter-spacing: -.04em; margin: 22px 0 0; }
    #demo-card p { font: 500 22px/1.5 Manrope, sans-serif; color: rgba(241,241,238,.6); margin: 16px auto 0; max-width: 760px; }
    #demo-card .mark { margin: 0 auto; width: 76px; height: 76px; border-radius: 24px; background: #f1f1ee; display: grid; place-items: center; position: relative; }
    #demo-card .mark::before { content: ""; position: absolute; width: 46px; height: 46px; border-radius: 99px; border: 3px solid rgba(15,15,15,.3); }
    #demo-card .mark::after { content: ""; width: 20px; height: 20px; border-radius: 99px; background: #0f0f0f; }
    #demo-card .steps { display: flex; gap: 12px; justify-content: center; margin-top: 30px; flex-wrap: wrap; }
    #demo-card .steps span { padding: 10px 18px; border-radius: 99px; background: #1e1e1e; font: 700 17px Manrope, sans-serif; }
    #demo-card .steps i { font-style: normal; color: rgba(241,241,238,.35); align-self: center; }
    #root.demo-zoom { transform-origin: 0 0; transition: transform 1.1s cubic-bezier(.65,0,.35,1); will-change: transform; }`

  const build = () => {
    if (document.getElementById("demo-cursor")) return
    const style = document.createElement("style")
    style.textContent = css
    document.head.append(style)
    const html = document.documentElement
    html.insertAdjacentHTML(
      "beforeend",
      `<svg id="demo-cursor" viewBox="0 0 24 24"><path d="M4 2l15 9.5-6.6 1.4L9.2 20z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>
       <div id="demo-ripple"></div><div id="demo-caption"></div><div id="demo-chapter"><b></b><span></span></div>
       <div id="demo-card"><div></div></div>`,
    )
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", build) : build()

  let cx = -200
  let cy = -200
  window.__demo = {
    cursor(x, y) {
      cx = x
      cy = y
      document.getElementById("demo-cursor").style.transform = `translate(${x - 4}px, ${y - 3}px)`
    },
    ripple() {
      const r = document.getElementById("demo-ripple")
      r.style.left = cx + "px"
      r.style.top = cy + "px"
      r.classList.remove("go")
      void r.offsetWidth
      r.classList.add("go")
    },
    caption(text) {
      const c = document.getElementById("demo-caption")
      if (!text) return c.classList.remove("on")
      c.classList.remove("on")
      setTimeout(() => {
        c.textContent = text
        c.classList.add("on")
      }, c.textContent ? 250 : 0)
    },
    chapter(n, text) {
      const c = document.getElementById("demo-chapter")
      if (!text) return c.classList.remove("on")
      c.querySelector("b").textContent = n
      c.querySelector("span").textContent = text
      c.classList.add("on")
    },
    card(htmlContent) {
      const c = document.getElementById("demo-card")
      if (!htmlContent) return c.classList.remove("on")
      c.firstElementChild.innerHTML = htmlContent
      c.classList.add("on")
    },
    zoom(el, s) {
      const root = document.getElementById("root")
      root.classList.add("demo-zoom")
      if (!el || s === 1) return void (root.style.transform = "")
      const R = root.getBoundingClientRect()
      const cur = R.width / root.offsetWidth || 1
      const r = el.getBoundingClientRect()
      const x = (r.left - R.left) / cur + r.width / cur / 2
      const y = (r.top - R.top) / cur + r.height / cur / 2
      const vw = innerWidth
      const vh = innerHeight
      const sy = scrollY
      let tx = vw / 2 - s * x
      let ty = vh / 2 + sy - s * y
      tx = Math.min(0, Math.max(vw - s * root.offsetWidth, tx))
      ty = Math.min(sy, Math.max(vh + sy - s * root.offsetHeight, ty))
      root.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`
    },
  }
}

// ------------------------------------------------------------------ helpers for driving the page
function director(page) {
  const $ = async (sel) => {
    const el = await page.waitForSelector(sel, { visible: true, timeout: 10_000 })
    if (!el) throw new Error(`Not found: ${sel}`)
    return el
  }
  const center = async (el) => {
    const b = await el.boundingBox()
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }
  const into = async (el) => {
    const visible = await el.evaluate((e) => {
      const r = e.getBoundingClientRect()
      return r.top > 70 && r.bottom < innerHeight - 110
    })
    if (!visible) {
      await el.evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "center" }))
      await sleep(900)
    }
  }
  const d = {
    $,
    async move(sel) {
      const el = typeof sel === "string" ? await $(sel) : sel
      await into(el)
      const { x, y } = await center(el)
      await page.evaluate((x, y) => window.__demo.cursor(x, y), x, y)
      await sleep(800)
      return el
    },
    async click(sel) {
      const el = await d.move(sel)
      const { x, y } = await center(el)
      await page.evaluate(() => window.__demo.ripple())
      await page.mouse.click(x, y)
      await sleep(450)
      return el
    },
    async type(sel, text, delay = 14) {
      const el = await d.click(sel)
      await el.type(text, { delay })
    },
    async zoom(sel, s = 1.6) {
      const el = sel ? (typeof sel === "string" ? await $(sel) : sel) : null
      if (el) await into(el)
      await page.evaluate((e, s) => window.__demo.zoom(e, s), el, s)
      await sleep(1200)
    },
    unzoom: () => d.zoom(null, 1),
    async scrollTo(sel) {
      const el = await $(sel)
      await el.evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "start" }))
      await sleep(1000)
    },
    async top() {
      await page.evaluate(() => scrollTo({ top: 0, behavior: "smooth" }))
      await sleep(700)
    },
    caption: (t) => page.evaluate((t) => window.__demo.caption(t), t),
    chapter: (n, t) => page.evaluate((n, t) => window.__demo.chapter(n, t), n, t),
    card: (h) => page.evaluate((h) => window.__demo.card(h), h),
  }
  return d
}

async function openBrowser(viewport) {
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: true,
    args: ["--hide-scrollbars", "--force-color-profile=srgb", "--font-render-hinting=none"],
  })
  const page = await browser.newPage()
  await page.setViewport(viewport)
  await page.evaluateOnNewDocument(pageKit, PROJECTS.map((p) => p.url))
  page.on("pageerror", (e) => console.error("  page error:", e.message))
  return { browser, page }
}

async function fresh(page, { theme = "light", projects = false } = {}) {
  await page.goto(BASE + "/404-reset", { waitUntil: "networkidle0" })
  await sleep(300)
  await page.evaluate(
    (theme, projects) => {
      localStorage.clear()
      localStorage.setItem("sld:theme", theme)
      if (projects) localStorage.setItem("sld:projects", JSON.stringify(projects.map((p, i) => ({ ...p, id: String(i + 1) }))))
    },
    theme,
    projects ? PROJECTS : null,
  )
}

// ------------------------------------------------------------------ screenshots
async function screenshots() {
  console.log("Screenshots →", path.relative(ROOT, SHOTS))
  const { browser, page } = await openBrowser({ width: 1440, height: 900, deviceScaleFactor: 1 })
  const shot = async (name, url, opts = {}) => {
    await fresh(page, opts)
    await page.goto(BASE + url, { waitUntil: "networkidle0" })
    await sleep(opts.wait ?? 1800)
    if (opts.before) await opts.before()
    await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: !!opts.full })
    console.log("  ✓", name)
  }
  await shot("home", "/")
  await shot("home-dark", "/", { theme: "dark" })
  await shot("guide", "/guide")
  await shot("ping", "/ping", { projects: true, wait: 2600 })
  await shot("relay", "/setup?tab=relay", { projects: true })
  await shot("workflow", "/setup?tab=workflow")
  await shot("claude", "/guide?track=claude")
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true })
  await shot("mobile", "/")
  await browser.close()
}

// ------------------------------------------------------------------ narration (Windows SAPI)
function speak(clips, dir) {
  if (!VOICE) return clips.map(() => null)
  const list = path.join(dir, "voice.json")
  fs.writeFileSync(list, JSON.stringify(clips.map((text, i) => ({ text, file: path.join(dir, `voice-${i}.wav`) }))))
  const ps = `
    Add-Type -AssemblyName System.Speech
    $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
    try { $s.SelectVoice('Microsoft Zira Desktop') } catch {}
    $s.Rate = 0
    foreach ($c in (Get-Content -Raw '${list.replace(/'/g, "''")}' | ConvertFrom-Json)) {
      $s.SetOutputToWaveFile($c.file); $s.Speak($c.text); $s.SetOutputToNull()
    }`
  execFileSync("powershell", ["-NoProfile", "-Command", ps], { stdio: "inherit" })
  return clips.map((_, i) => {
    const file = path.join(dir, `voice-${i}.wav`)
    const buf = fs.readFileSync(file)
    const byteRate = buf.readUInt32LE(28)
    const dataIdx = buf.indexOf("data")
    const seconds = buf.readUInt32LE(dataIdx + 4) / byteRate
    return { file, seconds }
  })
}

// ------------------------------------------------------------------ the tutorial
const SCENES = [
  {
    id: "intro",
    say: "This is Sending Little Data: a free, open source way to keep your Supabase projects from pausing.",
    async run(d) {
      await d.card(`<div class="mark"></div><h1>Keep your free<br/>Supabase awake.</h1><p>A 90-second tour of Sending Little Data</p>`)
    },
  },
  {
    id: "why",
    say: "On the free plan, Supabase pauses a project after about a week with no activity. This tool sends one tiny row, a single dot, to each database every day, so your projects stay awake.",
    async run(d) {
      await d.card(null)
      await sleep(700)
      await d.caption("Free Supabase projects pause after about a week of inactivity.")
      await d.move("h1")
      await sleep(1600)
      await d.zoom(".panel", 1.45)
      await d.caption("This sends one tiny row, a single “.”, to each database every day.")
      await sleep(3200)
      await d.unzoom()
    },
  },
  {
    id: "ways",
    say: "There are six ways to send it. If you have many projects, the Domino relay is the best one: your projects wake each other up, from inside Supabase. No GitHub needed.",
    async run(d) {
      await d.caption("Six ways to send it. Mix and match.")
      await d.scrollTo("section:nth-of-type(2)")
      await sleep(1500)
      await d.caption("Many projects? The Domino relay wakes them all from inside Supabase.")
      await d.move("a[href='/setup?tab=relay']")
      await d.zoom("a[href='/setup?tab=relay']", 1.8)
      await sleep(3000)
      await d.unzoom()
    },
  },
  {
    id: "guide",
    say: "New here? The Guide walks you through it, step by step. Let's follow the path for many projects.",
    async run(d) {
      await d.caption("New here? Open the Guide.")
      await d.top()
      await d.click("header a[href='/guide']")
      await sleep(1200)
      await d.chapter("★", "Guide · I have many projects")
      await d.move("button::-p-text(I have many projects)")
      await d.zoom("ol", 1.35)
      await d.caption("Pick your path and tick off each step as you go.")
      await sleep(2600)
      await d.unzoom()
    },
  },
  {
    id: "import",
    say: "Step one. Open Ping now, and import all your projects at once: a name, the project URL, and the public key, one per line. Your keys never leave your browser.",
    async run(d, page) {
      await d.chapter("1", "Import your projects")
      await d.caption("Step 1 · Open Ping now and import all your projects at once.")
      await d.click("header a[href='/ping']")
      await sleep(1000)
      await d.click("button::-p-text(Import many)")
      await d.zoom("textarea", 1.5)
      await d.caption("name, URL, public key: one per line. Keys stay in your browser.")
      await d.type("textarea", IMPORT_TEXT, 10)
      await sleep(900)
      await d.unzoom()
      await d.click("button::-p-text(Import 3)")
      await sleep(1800)
      void page
    },
  },
  {
    id: "status",
    say: "Each card shows when the project was last pinged, from any source. This one has been quiet for six days, so it's at risk. Press Ping all, and every project is awake again.",
    async run(d) {
      await d.chapter("2", "Check and ping")
      await d.caption("Each card shows the last ping, from any source.")
      const risky = await d.$("div.soft-card:has(.text-bad)")
      await d.zoom(risky, 1.7)
      await d.move(risky)
      await d.caption("This one has been quiet for 6 days: at risk.")
      await sleep(2400)
      await d.unzoom()
      await d.caption("Press Ping all: every project is awake again.")
      await d.click("button::-p-text(Ping all)")
      await sleep(2600)
    },
  },
  {
    id: "relay",
    say: "Step three. Open the Domino relay, and keep Mesh selected. Every project pings every other project each day, so as long as one is awake, they all stay awake. Copy the SQL.",
    async run(d) {
      await d.chapter("3", "Make it automatic")
      await d.caption("Step 3 · Set up → Domino relay, Mesh.")
      await d.click("header a[href='/setup']")
      await sleep(900)
      await d.click("button[role='tab']::-p-text(Domino relay)")
      await sleep(900)
      await d.zoom("[role='tabpanel'] div:has(> svg.mx-auto)", 1.5)
      await d.caption("Every project pings every other project, every day.")
      await sleep(3200)
      await d.unzoom()
      await d.caption("Copy the SQL.")
      await d.click("[role='tabpanel'] button::-p-text(Copy)")
      await sleep(1200)
    },
  },
  {
    id: "paste",
    say: "Paste it into each project's SQL editor, and press Run. That is the only step per project. From now on, it is fully automatic.",
    async run(d) {
      await d.caption(null)
      await d.chapter(null)
      await d.card(
        `<h1 style="font-size:48px">Paste it in each project</h1><div class="steps"><span>Supabase dashboard</span><i>→</i><span>SQL Editor</span><i>→</i><span>New query</span><i>→</i><span>Paste</span><i>→</i><span>Run ▶</span></div><p>The only step per project. After that, it's fully automatic.</p>`,
      )
    },
  },
  {
    id: "claude",
    say: "Prefer to let Claude do it? Copy this prompt into Claude Code or Claude dot A I. Or install the MCP server, and just ask: ping all my Supabase projects.",
    async run(d) {
      await d.card(null)
      await d.chapter("✦", "Or let Claude do it")
      await d.caption("Prefer Claude? Copy this prompt into Claude Code or claude.ai…")
      await d.click("header a[href='/guide']")
      await sleep(900)
      await d.click("button::-p-text(Let Claude do it)")
      await sleep(900)
      await d.zoom("ol pre", 1.35)
      await sleep(2600)
      await d.unzoom()
      await d.caption("…or install the MCP server and just ask.")
      const say = await d.$("button::-p-text(Ping all my Supabase projects now)")
      await d.zoom(say, 1.6)
      await d.click(say)
      await sleep(1800)
      await d.unzoom()
    },
  },
  {
    id: "actions",
    say: "Want a safety net from outside Supabase? Add the GitHub Actions workflow for just one project. Its daily ping cascades to all the others.",
    async run(d) {
      await d.chapter("+", "Optional safety net")
      await d.caption("Optional: a daily GitHub Actions ping to one project cascades to the rest.")
      await d.click("header a[href='/setup']")
      await sleep(900)
      await d.click("button[role='tab']::-p-text(GitHub Actions)")
      await sleep(900)
      await d.zoom("[role='tabpanel'] table", 1.5)
      await sleep(3000)
      await d.unzoom()
    },
  },
  {
    id: "outro",
    say: "That's it. Free, open source, and made for students. Happy building!",
    async run(d) {
      await d.caption(null)
      await d.chapter(null)
      await d.card(
        `<div class="mark"></div><h1>That's it.</h1><p>Free &amp; open source · made for students<br/><b style="color:#f1f1ee">github.com/LynxxAsli/supabase-keep-awake</b></p>`,
      )
    },
  },
]

async function video() {
  console.log(`Video → ${path.relative(ROOT, MEDIA)} (voice: ${VOICE ? "on" : "off"})`)
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "sld-tutorial-"))
  const voices = speak(SCENES.map((s) => s.say), work)

  const { browser, page } = await openBrowser({ width: 1280, height: 720, deviceScaleFactor: 1.5 })
  await fresh(page)
  await page.goto(BASE + "/", { waitUntil: "networkidle0" })
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => window.__demo.card(`<div class="mark"></div>`))
  await sleep(1200)

  // Record with the DevTools screencast: every frame comes with its own timestamp.
  const cdp = await page.createCDPSession()
  const frames = []
  cdp.on("Page.screencastFrame", async (f) => {
    const file = path.join(work, `f${String(frames.length).padStart(5, "0")}.jpg`)
    fs.writeFileSync(file, Buffer.from(f.data, "base64"))
    frames.push({ file, t: f.metadata.timestamp })
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {})
  })
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 })
  // Keep frames flowing even on still screens (the screencast only sends a frame when something changes).
  await page.evaluate(() => {
    const dot = Object.assign(document.createElement("div"), { style: "position:fixed;right:0;bottom:0;width:1px;height:1px;z-index:2147483647" })
    document.documentElement.append(dot)
    let i = 0
    setInterval(() => (dot.style.opacity = String(0.01 + (i++ % 2) * 0.01)), 33)
  })

  const d = director(page)
  const t0 = Date.now() / 1000
  const marks = []
  for (const [i, scene] of SCENES.entries()) {
    const start = Date.now() / 1000
    marks.push({ id: scene.id, start: start - t0 })
    console.log(`  ▶ ${scene.id}`)
    const minEnd = start + (voices[i] ? voices[i].seconds + 0.9 : 3)
    await scene.run(d, page)
    const left = minEnd - Date.now() / 1000
    if (left > 0) await sleep(left * 1000)
  }
  await sleep(1500)
  const tEnd = Date.now() / 1000
  await cdp.send("Page.stopScreencast")
  await browser.close()

  // Video: each frame lasts until the next one.
  const first = frames[0].t
  const concat = frames
    .map((f, i) => `file '${f.file.replace(/\\/g, "/")}'\nduration ${Math.max(0.001, (frames[i + 1]?.t ?? first + (tEnd - t0)) - f.t).toFixed(4)}`)
    .join("\n")
  fs.writeFileSync(path.join(work, "frames.txt"), concat + `\nfile '${frames.at(-1).file.replace(/\\/g, "/")}'\n`)
  const total = tEnd - t0
  const offset = t0 - first // frames started slightly before the first scene

  const args = ["-y", "-f", "concat", "-safe", "0", "-i", path.join(work, "frames.txt")]
  const voiced = voices.map((v, i) => (v ? { ...v, at: marks[i].start + offset + 0.25 } : null)).filter(Boolean)
  voiced.forEach((v) => args.push("-i", v.file))
  const filters = [`[0:v]fps=30,scale=1920:1080:flags=lanczos,format=yuv420p[v]`]
  if (voiced.length) {
    voiced.forEach((v, i) => filters.push(`[${i + 1}:a]aresample=48000,adelay=${Math.round(v.at * 1000)}:all=1[a${i}]`))
    filters.push(`${voiced.map((_, i) => `[a${i}]`).join("")}amix=inputs=${voiced.length}:normalize=0,volume=1.3,alimiter=limit=0.89:level=false,apad[a]`)
  }
  args.push("-filter_complex", filters.join(";"), "-map", "[v]")
  if (voiced.length) args.push("-map", "[a]", "-c:a", "aac", "-b:a", "160k")
  args.push("-t", (total + offset).toFixed(2), "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-movflags", "+faststart", path.join(MEDIA, "tutorial.mp4"))
  execFileSync("ffmpeg", args, { stdio: ["ignore", "ignore", "inherit"] })
  console.log("  ✓ tutorial.mp4", `${total.toFixed(1)}s`)

  // A smaller copy (< 10 MB) that can be dropped into a GitHub README or issue to play inline.
  execFileSync(
    "ffmpeg",
    ["-y", "-i", path.join(MEDIA, "tutorial.mp4"), "-vf", "scale=1280:-2:flags=lanczos", "-c:v", "libx264", "-preset", "slow", "-crf", "27",
      "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", path.join(MEDIA, "tutorial-720p.mp4")],
    { stdio: ["ignore", "ignore", "inherit"] },
  )
  console.log("  ✓ tutorial-720p.mp4")

  // A short, silent GIF preview of the import → ping all part, for the README.
  const a = marks.find((m) => m.id === "import").start + offset
  const b = marks.find((m) => m.id === "relay").start + offset
  const mp4 = path.join(MEDIA, "tutorial.mp4")
  execFileSync(
    "ffmpeg",
    ["-y", "-ss", a.toFixed(2), "-t", Math.min(18, b - a).toFixed(2), "-i", mp4, "-vf",
      "fps=12,scale=880:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=96:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle",
      path.join(MEDIA, "tutorial-preview.gif")],
    { stdio: ["ignore", "ignore", "inherit"] },
  )
  console.log("  ✓ tutorial-preview.gif")
  fs.writeFileSync(path.join(MEDIA, "chapters.json"), JSON.stringify(marks.map((m) => ({ ...m, start: +(m.start + offset).toFixed(1) })), null, 2))
  fs.rmSync(work, { recursive: true, force: true })
}

// ------------------------------------------------------------------ main
fs.mkdirSync(SHOTS, { recursive: true })
fs.mkdirSync(MEDIA, { recursive: true })
if (!fs.existsSync(path.join(ROOT, "dist/index.html"))) throw new Error("Run `npm run build` first.")
const server = await preview({ root: ROOT, logLevel: "silent", preview: { port: PORT, strictPort: true } })
try {
  if (mode === "all" || mode === "screenshots") await screenshots()
  if (mode === "all" || mode === "video") await video()
} finally {
  await server.close()
}
