// ── 原始設定（QMuse 打包時只替換這一塊，換成寫死的公開值）──
const RAW_ENV = {
  VITE_API_MODE: import.meta.env.VITE_API_MODE,
  VITE_API_BASE: import.meta.env.VITE_API_BASE,
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
  VITE_ROUTER_MODE: import.meta.env.VITE_ROUTER_MODE,
}
// ── 原始設定結束 ──

type RawPublicConfig = Partial<Record<keyof typeof RAW_ENV, string | undefined>>

export function parsePublicConfig(raw: RawPublicConfig) {
  let apiBase = raw.VITE_API_BASE ?? ''
  if (apiBase) {
    try {
      const url = new URL(apiBase)
      if (!/^https?:\/\//.test(apiBase) || !['http:', 'https:'].includes(url.protocol) || /[?#]/.test(apiBase)) {
        throw new Error('invalid URL')
      }
    } catch {
      throw new Error('VITE_API_BASE 格式不对：必须是有效的 HTTP(S) 网址，且不能包含查询参数或片段')
    }
    apiBase = apiBase.replace(/\/+$/, '')
  }
  return {
    apiMode: raw.VITE_API_MODE === 'http' ? 'http' as const : 'mock' as const,
    apiBase,
    supabaseUrl: raw.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321',
    supabaseAnonKey: raw.VITE_SUPABASE_ANON_KEY ?? 'PUBLIC_ANON_KEY_MISSING',
    routerMode: raw.VITE_ROUTER_MODE === 'hash' ? 'hash' as const : 'browser' as const,
  }
}

export const publicConfig = parsePublicConfig(RAW_ENV)
export const isHttpMode = publicConfig.apiMode === 'http'

export function buildApiUrl(base: string, path: string): string {
  if (!path.startsWith('/api/')) throw new Error('API 路径必须以 /api/ 开头')
  return base + path
}

export function apiUrl(path: string): string {
  return buildApiUrl(publicConfig.apiBase, path)
}

export function currentRoutePath(): string {
  return publicConfig.routerMode === 'hash' ? location.hash.replace(/^#/, '') || '/' : location.pathname
}
