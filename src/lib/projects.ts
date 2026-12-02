import { useCallback, useEffect, useState } from "react"

/** A project saved in this browser only (localStorage). Nothing is sent anywhere except to the project itself. */
export interface SavedProject {
  id: string
  name: string
  url: string
  key: string
  lastPingAt?: string
  lastResult?: { ok: boolean; message: string; at: string }
  remoteLastPing?: string | null
  remoteLastSource?: string | null
  remotePings30d?: number
}

const KEY = "sld:projects"

function load(): SavedProject[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]")
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function useProjects() {
  const [projects, setProjects] = useState<SavedProject[]>(load)

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(projects))
  }, [projects])

  // Keep two open tabs in step.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === KEY && setProjects(load())
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  const add = useCallback((p: Omit<SavedProject, "id">) => {
    const project = { ...p, id: crypto.randomUUID() }
    setProjects((list) => [...list, project])
    return project
  }, [])
  const update = useCallback((id: string, patch: Partial<SavedProject>) => {
    setProjects((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  }, [])
  const remove = useCallback((id: string) => setProjects((list) => list.filter((p) => p.id !== id)), [])
  const restore = useCallback((p: SavedProject, index: number) => {
    setProjects((list) => [...list.slice(0, index), p, ...list.slice(index)])
  }, [])

  return { projects, add, update, remove, restore }
}

/** Names used on the setup page (no keys), kept separately so the setup page works without any keys. */
const NAMES_KEY = "sld:setup-names"
export function loadSetupNames(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(NAMES_KEY) || "null")
    if (Array.isArray(list) && list.length) return list
    const saved = load().map((p) => p.name)
    return saved.length ? saved : ["my-project"]
  } catch {
    return ["my-project"]
  }
}
export function saveSetupNames(names: string[]) {
  localStorage.setItem(NAMES_KEY, JSON.stringify(names))
}

/** "3 hours ago", "2 days ago". */
export function timeAgo(iso?: string | null): string {
  if (!iso) return "never"
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 45) return "just now"
  const units: [number, string][] = [[60, "minute"], [3600, "hour"], [86400, "day"]]
  for (let i = units.length - 1; i >= 0; i--) {
    const [size, label] = units[i]
    if (s >= size) {
      const n = Math.floor(s / size)
      return `${n} ${label}${n === 1 ? "" : "s"} ago`
    }
  }
  return "just now"
}

/** Health from the last ping (any source). Free projects pause after about a week without activity. */
export function health(iso?: string | null): { label: string; tone: "ok" | "warn" | "bad" | "secondary" } {
  if (!iso) return { label: "No pings yet", tone: "secondary" }
  const days = (Date.now() - new Date(iso).getTime()) / 86_400_000
  if (days < 2) return { label: "Awake", tone: "ok" }
  if (days < 5) return { label: "Ping soon", tone: "warn" }
  return { label: "At risk", tone: "bad" }
}
