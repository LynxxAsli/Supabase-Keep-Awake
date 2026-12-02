// Renders docs/social-preview.png (1280x640), the image GitHub shows when the repo link is shared.
// Run: node scripts/social-preview.mjs   (needs Chrome or Edge, or CHROME_PATH)
// Then upload it in GitHub: Settings → General → Social preview.
import fs from "node:fs"
import path from "node:path"
import puppeteer from "puppeteer-core"

const root = path.resolve(import.meta.dirname, "..")
// Fonts are inlined: a page set with setContent() may not load file:// URLs.
const font = (pkg, file) =>
  "data:font/woff2;base64," + fs.readFileSync(path.join(root, "node_modules/@fontsource", pkg, "files", file)).toString("base64")
const out = path.join(root, "docs/social-preview.png")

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

// Four projects in a mesh: every node pings every other.
const nodes = [
  { x: 150, y: 70, name: "thesis" },
  { x: 380, y: 150, name: "portfolio" },
  { x: 120, y: 330, name: "hackathon" },
  { x: 360, y: 390, name: "capstone" },
]
const lines = []
for (let i = 0; i < nodes.length; i++)
  for (let j = i + 1; j < nodes.length; j++)
    lines.push(`<line x1="${nodes[i].x}" y1="${nodes[i].y}" x2="${nodes[j].x}" y2="${nodes[j].y}" />`)
const dots = nodes
  .map(
    (n, i) => `
  <g transform="translate(${n.x} ${n.y})">
    <circle r="34" class="halo" />
    <circle r="22" class="${i === 0 ? "node hot" : "node"}" />
    <circle r="6" class="core ${i === 0 ? "hot" : ""}" />
    <text y="${n.y > 300 ? 62 : -46}" text-anchor="middle">${n.name}</text>
  </g>`,
  )
  .join("")

const html = `<!doctype html><html><head><style>
@font-face { font-family: Sora; font-weight: 700; src: url(${font("sora", "sora-latin-700-normal.woff2")}); }
@font-face { font-family: Sora; font-weight: 800; src: url(${font("sora", "sora-latin-800-normal.woff2")}); }
@font-face { font-family: Manrope; font-weight: 500; src: url(${font("manrope", "manrope-latin-500-normal.woff2")}); }
@font-face { font-family: Manrope; font-weight: 600; src: url(${font("manrope", "manrope-latin-600-normal.woff2")}); }
* { box-sizing: border-box; margin: 0; }
body { width: 1280px; height: 640px; overflow: hidden; background: #ebebe8; color: #111; font-family: Manrope, sans-serif;
  background-image: radial-gradient(#11111114 1.2px, transparent 1.2px); background-size: 22px 22px; }
.wrap { position: absolute; inset: 40px; border-radius: 36px; background: #f8f8f6; border: 1px solid #11111118;
  box-shadow: 0 30px 60px -30px #0000003a; display: flex; overflow: hidden; }
.left { flex: 1; padding: 56px 40px 52px 64px; display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: 14px; font-family: Sora; font-weight: 700; font-size: 22px; }
.brand svg { width: 44px; height: 44px; }
h1 { font-family: Sora; font-weight: 800; font-size: 60px; line-height: 1.04; letter-spacing: -0.035em; margin-top: 40px; }
h1 span { color: #11111166; }
p { font-size: 22px; line-height: 1.45; color: #111111b0; margin-top: 18px; max-width: 520px; font-weight: 500; }
.chips { display: flex; flex-wrap: wrap; gap: 10px; margin-top: auto; }
.chip { font-weight: 600; font-size: 16px; padding: 8px 15px; border-radius: 999px; border: 1px solid #1111111f; background: #fff; }
.chip.dark { background: #111; color: #f8f8f6; border-color: #111; }
.right { width: 470px; background: #111; position: relative; }
.right svg { position: absolute; left: 0; top: 16px; }
line { stroke: #ebebe8; stroke-opacity: .28; stroke-width: 2; stroke-dasharray: 5 7; }
.halo { fill: #ebebe8; fill-opacity: .06; }
.node { fill: #1d1d1d; stroke: #ebebe8; stroke-opacity: .45; stroke-width: 2; }
.node.hot { fill: #ebebe8; stroke-opacity: 1; }
.core { fill: #ebebe8; } .core.hot { fill: #111; }
text { fill: #ebebe8b8; font: 600 17px Manrope; }
.tag { position: absolute; left: 0; right: 0; bottom: 30px; text-align: center; color: #ebebe8; }
.tag span { display: block; font: 600 15px Manrope; opacity: .55; letter-spacing: .08em; text-transform: uppercase; }
.tag b { display: block; margin-top: 6px; font: 700 19px Sora; }
</style></head><body>
<div class="wrap">
  <div class="left">
    <div class="brand">
      <svg viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#111"/><circle cx="16" cy="16" r="4.5" fill="#ebebe8"/><circle cx="16" cy="16" r="9.5" fill="none" stroke="#ebebe8" stroke-opacity=".35" stroke-width="1.6"/></svg>
      Sending Little Data
    </div>
    <h1>Keep your free<br/>Supabase projects<br/><span>awake.</span></h1>
    <p>One tiny row a day, so your demo is still up when someone opens it.</p>
    <div class="chips">
      <span class="chip dark">Domino relay</span><span class="chip">GitHub Actions</span>
      <span class="chip">MCP · Claude</span><span class="chip">Free &amp; MIT</span>
    </div>
  </div>
  <div class="right">
    <svg width="470" height="440" viewBox="0 10 470 450">${lines.join("")}${dots}</svg>
    <div class="tag"><span>one awake → all awake</span><b>supabasekeepawake.vercel.app</b></div>
  </div>
</div>
</body></html>`

const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 640, deviceScaleFactor: 1 })
  await page.setContent(html, { waitUntil: "load" })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: out, type: "png" })
  console.log(`Wrote ${path.relative(root, out)}`)
} finally {
  await browser.close()
}
