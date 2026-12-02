export const RPC_PING: string
export const RPC_STATUS: string
export const TABLE: string
export const DEFAULT_CRON: string

export interface ProjectRef { name: string }
export interface BuildOptions { cron?: string }
export interface KeyCheck { ok: boolean; kind: "empty" | "secret" | "service_role" | "publishable" | "anon" | "unknown"; message: string }
export interface RpcResult<T = unknown> { ok: boolean; status: number; data?: T; error?: string; ms: number }
export interface PingData { ok: boolean; stored: boolean; id?: number; pinged_at?: string; reason?: string; last_ping?: string }
export interface StatusData { last_ping: string | null; last_source: string | null; pings_30d: number }

export function buildSql(): string
export function toSecretPrefix(name: string): string
export function secretNames(name: string): { url: string; key: string }
export function buildWorkflow(projects: ProjectRef[], options?: BuildOptions): string
export function buildPrompt(projects: ProjectRef[], options?: BuildOptions): string
export function inspectKey(key: string): KeyCheck
export function normalizeUrl(input: string): string | null
export function ping(url: string, key: string, options?: { source?: string; note?: string; signal?: AbortSignal }): Promise<RpcResult<PingData>>
export function status(url: string, key: string, options?: { signal?: AbortSignal }): Promise<RpcResult<StatusData>>
export function projectSecrets(projects: ProjectRef[]): { name: string; url: string; key: string }[]
export function explainError(status: number, data: unknown): string
export interface RelayTarget { name: string; url: string; key: string }
export function buildRelaySql(targets: RelayTarget[], options?: BuildOptions & { includeBase?: boolean }): string
export function parseTargets(text: string): { targets: RelayTarget[]; errors: string[] }
