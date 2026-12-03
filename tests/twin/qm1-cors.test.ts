import { readFileSync } from 'node:fs'
import { Hono } from 'hono'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { corsMiddleware, parseCorsOrigins } from '../../server/lib/cors'
import { RATE_RULES, createLimiter, rateLimitMiddleware } from '../../server/lib/rateLimit'

afterEach(() => vi.unstubAllEnvs())

const origin = 'https://a.app.qmuse.pub'
const headers = {
  Origin: origin,
  'Access-Control-Request-Method': 'POST',
  'Access-Control-Request-Headers': 'authorization,content-type',
  'x-forwarded-for': '192.0.2.1',
}

function testApp() {
  const app = new Hono()
  const limiter = createLimiter()
  const hit = vi.spyOn(limiter, 'hit')
  app.use('*', corsMiddleware())
  app.use('*', rateLimitMiddleware(RATE_RULES, limiter))
  app.get('/api/health', (c) => c.json({ ok: true, data: { status: 'ok' } }))
  return { app, hit }
}

describe('QM1 CORS', () => {
  it.each([undefined, '', ' , '])('未啟用時不加任何 CORS 標頭：%s', async (raw) => {
    vi.stubEnv('CORS_ORIGINS', raw)
    const response = await testApp().app.request('/api/health', { headers })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, data: { status: 'ok' } })
    expect([...response.headers.keys()].filter((key) => key.startsWith('access-control-'))).toEqual([])
  })

  it('允許名單的預檢回應包含明確授權', async () => {
    vi.stubEnv('CORS_ORIGINS', origin)
    const response = await testApp().app.request('/api/friend/chat', { method: 'OPTIONS', headers })
    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe(origin)
    expect(response.headers.get('access-control-allow-headers')?.toLowerCase()).toBe('authorization,content-type')
    expect(response.headers.get('access-control-allow-methods')).toBe('GET,POST,PUT,PATCH,DELETE,OPTIONS')
    expect(response.headers.get('access-control-max-age')).toBe('600')
    expect(response.headers.has('access-control-allow-credentials')).toBe(false)
  })

  it('拒絕不在名單的 Origin', async () => {
    vi.stubEnv('CORS_ORIGINS', origin)
    const { app } = testApp()
    for (const method of ['GET', 'OPTIONS']) {
      const response = await app.request('/api/health', { method, headers: { ...headers, Origin: 'https://evil.app.qmuse.pub' } })
      expect(response.headers.has('access-control-allow-origin')).toBe(false)
    }
  })

  it('每次請求重新讀取設定', async () => {
    const { app } = testApp()
    vi.stubEnv('CORS_ORIGINS', origin)
    expect((await app.request('/api/health', { headers })).headers.get('access-control-allow-origin')).toBe(origin)
    vi.stubEnv('CORS_ORIGINS', '')
    expect((await app.request('/api/health', { headers })).headers.has('access-control-allow-origin')).toBe(false)
  })

  it('解析逗號清單並允許本機 HTTP', () => {
    expect(parseCorsOrigins(` ${origin}, , https://b.example.com `)).toEqual([origin, 'https://b.example.com'])
    expect(parseCorsOrigins('http://localhost:5173,http://127.0.0.1:8787')).toEqual(['http://localhost:5173', 'http://127.0.0.1:8787'])
  })

  it.each(['*', 'https://a.com/', 'http://a.com', 'https://a.com/path', 'https://a.com?q=1', 'https://a.com#x', 'ftp://a.com'])('拒絕無效 Origin 並指出項目：%s', (raw) => {
    expect(() => parseCorsOrigins(raw)).toThrow(raw)
  })

  it('超過聊天限額的預檢仍為 204 且完全不進入計數器', async () => {
    vi.stubEnv('CORS_ORIGINS', origin)
    const { app, hit } = testApp()
    const limit = RATE_RULES.find((rule) => rule.name === 'friend-chat')!.limit
    for (let i = 0; i < limit + 1; i++) {
      expect((await app.request('/api/friend/chat', { method: 'OPTIONS', headers })).status).toBe(204)
    }
    expect(hit).not.toHaveBeenCalled()
    const source = readFileSync(new URL('../../server/app.ts', import.meta.url), 'utf-8')
    expect(source.indexOf("app.use('*', corsMiddleware())")).toBeGreaterThan(-1)
    expect(source.indexOf("app.use('*', corsMiddleware())")).toBeLessThan(source.indexOf("app.use('*', rateLimitMiddleware())"))
  })
})
