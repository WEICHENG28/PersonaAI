import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildApiUrl, currentRoutePath, parsePublicConfig } from '../../src/config/public'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('QM1 公開設定', () => {
  it('未設定時保留原本預設值', () => {
    expect(parsePublicConfig({})).toEqual({
      apiMode: 'mock', apiBase: '', routerMode: 'browser',
      supabaseUrl: 'http://127.0.0.1:54321', supabaseAnonKey: 'PUBLIC_ANON_KEY_MISSING',
    })
  })

  it.each(['http', 'HTTP', 'yes', undefined])('只有 http 啟用 HTTP：%s', (mode) => {
    expect(parsePublicConfig({ VITE_API_MODE: mode }).apiMode).toBe(mode === 'http' ? 'http' : 'mock')
  })

  it('移除網址尾斜線並保留路徑前綴', () => {
    expect(parsePublicConfig({ VITE_API_BASE: 'https://api.example.com/' }).apiBase).toBe('https://api.example.com')
    expect(parsePublicConfig({ VITE_API_BASE: 'http://localhost:8787/backend///' }).apiBase).toBe('http://localhost:8787/backend')
    expect(parsePublicConfig({ VITE_API_BASE: '' }).apiBase).toBe('')
  })

  it.each(['api.example.com', 'ftp://x', 'https://x.com?a=1', 'https://x.com#x', 'https://', 'https://x.com?', 'https://x.com#'])('拒絕無效網址：%s', (base) => {
    expect(() => parsePublicConfig({ VITE_API_BASE: base })).toThrow('VITE_API_BASE 格式不对')
  })

  it.each(['hash', 'browser', 'HASH', undefined])('只有 hash 啟用 hash 路由：%s', (mode) => {
    expect(parsePublicConfig({ VITE_ROUTER_MODE: mode }).routerMode).toBe(mode === 'hash' ? 'hash' : 'browser')
  })

  it('保留指定的 Supabase 公開設定', () => {
    expect(parsePublicConfig({ VITE_SUPABASE_URL: 'https://api.example.com/sb', VITE_SUPABASE_ANON_KEY: 'dummy' }))
      .toMatchObject({ supabaseUrl: 'https://api.example.com/sb', supabaseAnonKey: 'dummy' })
  })

  it('組合 API 網址並拒絕非 API 路徑', () => {
    expect(buildApiUrl('', '/api/x')).toBe('/api/x')
    expect(buildApiUrl('https://api.example.com', '/api/x')).toBe('https://api.example.com/api/x')
    for (const path of ['api/x', '/other']) expect(() => buildApiUrl('', path)).toThrow()
  })

  it('browser 路由回報 pathname', () => {
    vi.stubGlobal('location', { pathname: '/friend', hash: '#/chat/123' })
    expect(currentRoutePath()).toBe('/friend')
  })

  it('hash 路由回報 hash 路徑與空路徑預設值', async () => {
    vi.stubEnv('VITE_ROUTER_MODE', 'hash')
    vi.resetModules()
    const config = await import('../../src/config/public')
    vi.stubGlobal('location', { pathname: '/', hash: '#/chat/123' })
    expect(config.currentRoutePath()).toBe('/chat/123')
    vi.stubGlobal('location', { pathname: '/', hash: '' })
    expect(config.currentRoutePath()).toBe('/')
    expect(config.apiUrl('/api/x')).toBe(config.publicConfig.apiBase + '/api/x')
  })
})
