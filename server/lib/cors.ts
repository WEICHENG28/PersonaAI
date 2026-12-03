import type { MiddlewareHandler } from 'hono'
import { cors } from 'hono/cors'

export function parseCorsOrigins(raw: string | undefined): string[] {
  return (raw ?? '').split(',').map((item) => item.trim()).filter(Boolean).map((origin) => {
    try {
      const url = new URL(origin)
      const allowedProtocol = url.protocol === 'https:' ||
        (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
      if (!allowedProtocol || url.origin !== origin) throw new Error('invalid origin')
    } catch {
      throw new Error(`CORS_ORIGINS 格式不对：${origin}；只允许 HTTPS 来源或本机 HTTP，不能包含路径或结尾斜线`)
    }
    return origin
  })
}

export function corsMiddleware(): MiddlewareHandler {
  return async (c, next) => {
    const origins = parseCorsOrigins(process.env.CORS_ORIGINS)
    if (!origins.length) return next()
    return cors({
      origin: (origin) => origins.includes(origin) ? origin : undefined,
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Authorization', 'Content-Type'],
      maxAge: 600,
      credentials: false,
    })(c, next)
  }
}
