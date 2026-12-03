/** 前端 Supabase client（anon key，浏览器可见）。A0b。 */
import { createClient } from '@supabase/supabase-js'
import { publicConfig } from '../config/public'

export const supabase = createClient(
  publicConfig.supabaseUrl,
  publicConfig.supabaseAnonKey,
)

/** 是否走 http 模式（打 /api ＋真实 Supabase Auth）；预设 mock。 */
export { isHttpMode } from '../config/public'
